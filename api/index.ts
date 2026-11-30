import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

export const apiApp = express();

// Never cache API responses on Vercel Edge / CDN / browser (prevents stale auth & bootstrap state)
apiApp.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Guard against serverless runtimes (e.g. Vercel) that pre-parse req.body before Express runs
apiApp.use((req, _res, next) => {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string' && req.body.trim().startsWith('{')) {
      try {
        req.body = JSON.parse(req.body);
      } catch {
        // Ignore malformed string body; let route handlers validate
      }
    }
    if (typeof req.body === 'object') {
      (req as unknown as { _body?: boolean })._body = true;
    }
  }
  next();
});
apiApp.use(express.json({ limit: '5mb' }));

// ============================================================================
// PERSISTENT CLOUD STORAGE ADAPTER (UPSTASH/KV REST, TCP REDIS, POSTGRES, DISK)
// ============================================================================
type StorageMode = 'redis' | 'redis-tcp' | 'postgres' | 'local-disk' | 'ephemeral-tmp';

function detectCloudStorageConfig(): {
  redisRestUrl: string;
  redisRestToken: string;
  redisTcpUrl: string;
  postgresUrl: string;
} {
  const env = process.env;

  // 1. Upstash Redis / Vercel KV REST (exact names + custom Marketplace prefixes)
  let redisRestUrl = (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || '').trim();
  let redisRestToken = (env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || '').trim();

  if (!redisRestUrl || !redisRestToken) {
    for (const [key, rawVal] of Object.entries(env)) {
      const val = (rawVal || '').trim();
      if (!val || !/^https?:\/\//i.test(val)) continue;
      if (key.endsWith('_KV_REST_API_URL')) {
        const prefix = key.slice(0, -'_KV_REST_API_URL'.length);
        const token = (env[`${prefix}_KV_REST_API_TOKEN`] || '').trim();
        if (token) {
          redisRestUrl = val;
          redisRestToken = token;
          break;
        }
      } else if (key.endsWith('_REDIS_REST_URL')) {
        const prefix = key.slice(0, -'_REDIS_REST_URL'.length);
        const token = (env[`${prefix}_REDIS_REST_TOKEN`] || '').trim();
        if (token) {
          redisRestUrl = val;
          redisRestToken = token;
          break;
        }
      }
    }
  }
  redisRestUrl = redisRestUrl.replace(/\/+$/, '');

  // 2. TCP Redis (Vercel Marketplace Redis Labs / Redis Cloud / Upstash TCP URL, exact + custom prefixes)
  let redisTcpUrl = (env.REDIS_URL || env.KV_URL || env.UPSTASH_REDIS_URL || '').trim();
  if (!/^rediss?:\/\//i.test(redisTcpUrl)) {
    redisTcpUrl = '';
    for (const [key, rawVal] of Object.entries(env)) {
      const val = (rawVal || '').trim();
      if (
        val &&
        /^rediss?:\/\//i.test(val) &&
        (key.endsWith('_REDIS_URL') || key.endsWith('_KV_URL'))
      ) {
        redisTcpUrl = val;
        break;
      }
    }
  }

  // 3. PostgreSQL (Neon / Supabase / Vercel Postgres, exact + custom prefixes)
  let postgresUrl = (
    env.POSTGRES_URL ||
    env.DATABASE_URL ||
    env.POSTGRES_PRISMA_URL ||
    env.POSTGRES_URL_NON_POOLING ||
    ''
  ).trim();
  if (!/^postgres(ql)?:\/\//i.test(postgresUrl)) {
    postgresUrl = '';
    for (const [key, rawVal] of Object.entries(env)) {
      const val = (rawVal || '').trim();
      if (
        val &&
        /^postgres(ql)?:\/\//i.test(val) &&
        (key.endsWith('_POSTGRES_URL') ||
          key.endsWith('_DATABASE_URL') ||
          key.endsWith('_POSTGRES_PRISMA_URL') ||
          key.endsWith('_POSTGRES_URL_NON_POOLING'))
      ) {
        postgresUrl = val;
        break;
      }
    }
  }

  return { redisRestUrl, redisRestToken, redisTcpUrl, postgresUrl };
}

const IS_VERCEL = Boolean(process.env.VERCEL);
const CLOUD_STORAGE_CFG = detectCloudStorageConfig();
const REDIS_REST_URL = CLOUD_STORAGE_CFG.redisRestUrl;
const REDIS_REST_TOKEN = CLOUD_STORAGE_CFG.redisRestToken;
const REDIS_TCP_URL = CLOUD_STORAGE_CFG.redisTcpUrl;
const POSTGRES_CONN_URL = CLOUD_STORAGE_CFG.postgresUrl;

const STORAGE_MODE: StorageMode =
  REDIS_REST_URL && REDIS_REST_TOKEN
    ? 'redis'
    : REDIS_TCP_URL
      ? 'redis-tcp'
      : POSTGRES_CONN_URL
        ? 'postgres'
        : IS_VERCEL
          ? 'ephemeral-tmp'
          : 'local-disk';

const IS_PERSISTENT_STORAGE = STORAGE_MODE !== 'ephemeral-tmp';
const IS_CLOUD_STORAGE =
  STORAGE_MODE === 'redis' || STORAGE_MODE === 'redis-tcp' || STORAGE_MODE === 'postgres';

const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'edubehavior360')
  : path.resolve(process.cwd(), '.data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const DATASTORE_FILE = path.join(DATA_DIR, 'datastore.json');

const KEY_SESSION_SECRET = 'edubehavior360:session_secret';
const KEY_ACCOUNTS = 'edubehavior360:accounts';
const KEY_META = 'edubehavior360:meta';
const KEY_SETTINGS = 'edubehavior360:settings';
const KEY_TT22 = 'edubehavior360:tt22';

// Per-key in-process write mutex to prevent concurrent mutations from interleaving
const keyLocks = new Map<string, Promise<unknown>>();
function withKeyLock<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
  const previous = keyLocks.get(lockKey) ?? Promise.resolve();
  const next = previous.then(task, task);
  const cleanup = next.then(
    () => {
      if (keyLocks.get(lockKey) === cleanup) keyLocks.delete(lockKey);
    },
    () => {
      if (keyLocks.get(lockKey) === cleanup) keyLocks.delete(lockKey);
    },
  );
  keyLocks.set(lockKey, cleanup);
  return next;
}

// Upstash Redis / Vercel KV REST transport (zero extra npm dependencies)
async function redisCommand<T = unknown>(command: unknown[]): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(REDIS_REST_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${REDIS_REST_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Redis storage HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as { result?: T; error?: string };
    if (data.error) {
      throw new Error(`Redis storage error: ${data.error}`);
    }
    return data.result as T;
  } finally {
    clearTimeout(timer);
  }
}

// PostgreSQL (Neon / Supabase / Vercel Postgres) transport via lazy-loaded pg Pool
interface PgPoolLike {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
}

let pgPoolInstance: PgPoolLike | null = null;
let pgTableReadyPromise: Promise<void> | null = null;

async function getPgPool(): Promise<PgPoolLike> {
  if (!pgPoolInstance) {
    const pgMod = await import('pg');
    const PoolCtor = pgMod.Pool ?? pgMod.default?.Pool;
    const disableSsl =
      /localhost|127\.0\.0\.1/i.test(POSTGRES_CONN_URL) ||
      /sslmode=disable/i.test(POSTGRES_CONN_URL);
    pgPoolInstance = new PoolCtor({
      connectionString: POSTGRES_CONN_URL,
      max: 3,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 8000,
      ...(disableSsl ? {} : { ssl: { rejectUnauthorized: false } }),
    }) as PgPoolLike;
  }
  if (!pgTableReadyPromise) {
    pgTableReadyPromise = (async () => {
      const pool = pgPoolInstance!;
      await pool.query(`
        CREATE TABLE IF NOT EXISTS edubehavior_kv (
          store_key TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS edubehavior_accounts (
          id TEXT PRIMARY KEY,
          username_lower TEXT NOT NULL UNIQUE,
          email_lower TEXT,
          role TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'ACTIVE',
          payload JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_edubehavior_accounts_email_lower
        ON edubehavior_accounts (email_lower)
      `);
      // One-time seamless migration of any legacy accounts stored in edubehavior_kv
      const countRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM edubehavior_accounts');
      const existingCount = Number(countRes.rows[0]?.cnt ?? 0);
      if (existingCount === 0) {
        const legacyRes = await pool.query(
          'SELECT payload FROM edubehavior_kv WHERE store_key = $1',
          [KEY_ACCOUNTS],
        );
        const legacyList = legacyRes.rows[0]?.payload;
        if (Array.isArray(legacyList)) {
          for (const rawAcc of legacyList) {
            if (
              rawAcc &&
              typeof rawAcc === 'object' &&
              typeof (rawAcc as ServerAccount).id === 'string' &&
              typeof (rawAcc as ServerAccount).username === 'string' &&
              typeof (rawAcc as ServerAccount).passwordHash === 'string'
            ) {
              const acc = rawAcc as ServerAccount;
              const nowIso = new Date().toISOString();
              await pool.query(
                `INSERT INTO edubehavior_accounts
                   (id, username_lower, email_lower, role, status, payload, created_at, updated_at)
                 VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::timestamptz, $8::timestamptz)
                 ON CONFLICT DO NOTHING`,
                [
                  acc.id,
                  acc.username.trim().toLowerCase(),
                  acc.email ? acc.email.trim().toLowerCase() : null,
                  acc.role || 'GVBM',
                  acc.status || 'ACTIVE',
                  JSON.stringify(acc),
                  acc.createdAt || nowIso,
                  acc.updatedAt || nowIso,
                ],
              );
            }
          }
        }
      }
    })().catch((err) => {
      pgTableReadyPromise = null;
      throw err;
    });
  }
  await pgTableReadyPromise;
  return pgPoolInstance;
}

// TCP Redis transport (Vercel Marketplace Redis / Redis Labs) via lazy-loaded ioredis
interface TcpRedisLike {
  get: (key: string) => Promise<string | null>;
  mget: (...keys: string[]) => Promise<(string | null)[]>;
  set: (...args: unknown[]) => Promise<string | null>;
  mset: (...args: string[]) => Promise<string>;
}

let tcpRedisClient: TcpRedisLike | null = null;

async function getTcpRedisClient(): Promise<TcpRedisLike> {
  if (!tcpRedisClient) {
    const mod = await import('ioredis');
    const RedisCtor = (mod.default ?? mod) as unknown as new (
      url: string,
      opts: Record<string, unknown>,
    ) => TcpRedisLike;
    tcpRedisClient = new RedisCtor(REDIS_TCP_URL, {
      maxRetriesPerRequest: 2,
      connectTimeout: 8000,
      enableReadyCheck: true,
    });
  }
  return tcpRedisClient;
}

function parseStoredJson<T>(raw: unknown): T | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  return raw as T;
}

async function kvGet<T>(key: string): Promise<T | null> {
  if (STORAGE_MODE === 'redis') {
    const raw = await redisCommand<unknown>(['GET', key]);
    return parseStoredJson<T>(raw);
  }
  if (STORAGE_MODE === 'redis-tcp') {
    const client = await getTcpRedisClient();
    const raw = await client.get(key);
    return parseStoredJson<T>(raw);
  }
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      'SELECT payload FROM edubehavior_kv WHERE store_key = $1',
      [key],
    );
    if (rows.length === 0) return null;
    // node-postgres automatically deserializes JSONB columns into native JS values
    // (objects, arrays, strings, numbers, booleans). Do NOT JSON.parse again.
    return (rows[0].payload ?? null) as T | null;
  }
  return null;
}

async function kvGetMany(keys: string[]): Promise<Record<string, unknown>> {
  if (keys.length === 0) return {};
  if (STORAGE_MODE === 'redis') {
    const rawList = await redisCommand<unknown[]>(['MGET', ...keys]);
    const out: Record<string, unknown> = {};
    if (Array.isArray(rawList)) {
      keys.forEach((k, idx) => {
        const parsed = parseStoredJson<unknown>(rawList[idx]);
        if (parsed !== null) out[k] = parsed;
      });
    }
    return out;
  }
  if (STORAGE_MODE === 'redis-tcp') {
    const client = await getTcpRedisClient();
    const rawList = await client.mget(...keys);
    const out: Record<string, unknown> = {};
    if (Array.isArray(rawList)) {
      keys.forEach((k, idx) => {
        const parsed = parseStoredJson<unknown>(rawList[idx]);
        if (parsed !== null) out[k] = parsed;
      });
    }
    return out;
  }
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      'SELECT store_key, payload FROM edubehavior_kv WHERE store_key = ANY($1::text[])',
      [keys],
    );
    const out: Record<string, unknown> = {};
    for (const row of rows) {
      if (typeof row.store_key === 'string' && row.payload !== null && row.payload !== undefined) {
        out[row.store_key] = row.payload;
      }
    }
    return out;
  }
  return {};
}

async function kvSet(key: string, value: unknown): Promise<void> {
  if (STORAGE_MODE === 'redis') {
    await redisCommand(['SET', key, JSON.stringify(value)]);
    return;
  }
  if (STORAGE_MODE === 'redis-tcp') {
    const client = await getTcpRedisClient();
    await client.set(key, JSON.stringify(value));
    return;
  }
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    await pool.query(
      `INSERT INTO edubehavior_kv (store_key, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (store_key)
       DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [key, JSON.stringify(value)],
    );
  }
}

async function kvSetMany(entries: Record<string, unknown>): Promise<void> {
  const keys = Object.keys(entries);
  if (keys.length === 0) return;
  if (STORAGE_MODE === 'redis') {
    const args: unknown[] = ['MSET'];
    for (const k of keys) {
      args.push(k, JSON.stringify(entries[k]));
    }
    await redisCommand(args);
    return;
  }
  if (STORAGE_MODE === 'redis-tcp') {
    const client = await getTcpRedisClient();
    const args: string[] = [];
    for (const k of keys) {
      args.push(k, JSON.stringify(entries[k]));
    }
    await client.mset(...args);
    return;
  }
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const payloads = keys.map((k) => JSON.stringify(entries[k]));
    await pool.query(
      `INSERT INTO edubehavior_kv (store_key, payload, updated_at)
       SELECT k, p::jsonb, NOW()
       FROM UNNEST($1::text[], $2::text[]) AS t(k, p)
       ON CONFLICT (store_key)
       DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [keys, payloads],
    );
  }
}

async function kvSetIfAbsent(key: string, value: unknown): Promise<boolean> {
  if (STORAGE_MODE === 'redis') {
    const res = await redisCommand<string | null>(['SET', key, JSON.stringify(value), 'NX']);
    return res === 'OK';
  }
  if (STORAGE_MODE === 'redis-tcp') {
    const client = await getTcpRedisClient();
    const res = await client.set(key, JSON.stringify(value), 'NX');
    return res === 'OK';
  }
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      `INSERT INTO edubehavior_kv (store_key, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (store_key) DO NOTHING
       RETURNING store_key`,
      [key, JSON.stringify(value)],
    );
    return rows.length > 0;
  }
  return false;
}

// ============================================================================
// SECURE SERVER-SIDE AUTHENTICATION & ADMIN-CREATED ACCOUNTS
// ============================================================================
export type UserRole = 'ADMIN' | 'BGH' | 'GVCN' | 'GVBM' | 'PARENT';
export type TeacherMode = 'GVCN' | 'GVBM';
export type LoginRoleGroup = 'BGH' | 'TEACHER' | 'ADMIN' | 'PARENT';
const VALID_ROLES: UserRole[] = ['ADMIN', 'BGH', 'GVCN', 'GVBM', 'PARENT'];
const VALID_LOGIN_GROUPS: (LoginRoleGroup | UserRole)[] = [
  'ADMIN',
  'BGH',
  'TEACHER',
  'GVCN',
  'GVBM',
  'PARENT',
];

interface ServerAccount {
  id: string;
  uid: string;
  username: string;
  displayName: string;
  email: string;
  role: UserRole;
  teacherRoles?: TeacherMode[];
  homeroomClassId?: string;
  assignedClassIds?: string[];
  subject?: string;
  studentIds?: string[];
  status: 'ACTIVE' | 'LOCKED';
  mustChangePassword: boolean;
  passwordResetAt?: string;
  passwordHash: string; // scrypt "saltHex:derivedKeyHex" (NEVER plaintext)
  createdAt: string;
  updatedAt: string;
}

type PublicAccount = Omit<ServerAccount, 'passwordHash'>;

function isTeacherRole(role: UserRole): boolean {
  return role === 'GVCN' || role === 'GVBM';
}

function normalizeTeacherModesInput(
  rawModes: unknown,
  fallbackRole: UserRole | 'TEACHER',
  homeroomClassId?: string,
  assignedClassIds?: string[],
): TeacherMode[] {
  const set = new Set<TeacherMode>();
  if (Array.isArray(rawModes)) {
    for (const m of rawModes) {
      if (m === 'GVCN' || m === 'GVBM') set.add(m);
    }
  }
  if (set.size === 0) {
    if (fallbackRole === 'GVCN') {
      set.add('GVCN');
      set.add('GVBM');
    } else if (fallbackRole === 'GVBM') {
      set.add('GVBM');
      if (homeroomClassId) set.add('GVCN');
    } else if (fallbackRole === 'TEACHER') {
      if (homeroomClassId) set.add('GVCN');
      if ((assignedClassIds && assignedClassIds.length > 0) || !homeroomClassId) set.add('GVBM');
    }
  }
  const ordered: TeacherMode[] = [];
  if (set.has('GVCN')) ordered.push('GVCN');
  if (set.has('GVBM')) ordered.push('GVBM');
  return ordered;
}

function resolveTeacherModes(
  acc: Pick<ServerAccount, 'role' | 'teacherRoles' | 'homeroomClassId' | 'assignedClassIds'>,
): TeacherMode[] {
  if (!isTeacherRole(acc.role)) return [];
  if (Array.isArray(acc.teacherRoles) && acc.teacherRoles.length > 0) {
    const valid = acc.teacherRoles.filter((m): m is TeacherMode => m === 'GVCN' || m === 'GVBM');
    if (valid.length > 0) {
      const ordered: TeacherMode[] = [];
      if (valid.includes('GVCN')) ordered.push('GVCN');
      if (valid.includes('GVBM')) ordered.push('GVBM');
      return ordered;
    }
  }
  return normalizeTeacherModesInput(undefined, acc.role, acc.homeroomClassId, acc.assignedClassIds);
}

function hasGvcnPermission(acc: ServerAccount): boolean {
  return resolveTeacherModes(acc).includes('GVCN');
}

function hasGvbmPermission(acc: ServerAccount): boolean {
  return resolveTeacherModes(acc).includes('GVBM');
}

// Shared session signing secret: prefers env SESSION_SECRET, else persists a generated secret in cloud/disk storage
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
let cachedSessionSecret: string | null =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : null;
let sessionSecretInitPromise: Promise<string> | null = null;

function extractStoredSecret(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.length >= 32) return raw;
  if (raw && typeof raw === 'object' && typeof (raw as { secret?: unknown }).secret === 'string') {
    const s = (raw as { secret: string }).secret;
    if (s.length >= 32) return s;
  }
  return null;
}

async function getSessionSecret(): Promise<string> {
  if (cachedSessionSecret) return cachedSessionSecret;
  if (sessionSecretInitPromise) return sessionSecretInitPromise;

  sessionSecretInitPromise = (async () => {
    if (IS_CLOUD_STORAGE) {
      try {
        const existing = extractStoredSecret(await kvGet<unknown>(KEY_SESSION_SECRET));
        if (existing) {
          cachedSessionSecret = existing;
          return existing;
        }
        const generated = crypto.randomBytes(32).toString('hex');
        const created = await kvSetIfAbsent(KEY_SESSION_SECRET, { secret: generated });
        if (created) {
          cachedSessionSecret = generated;
          return generated;
        }
        const winner = extractStoredSecret(await kvGet<unknown>(KEY_SESSION_SECRET));
        if (winner) {
          cachedSessionSecret = winner;
          return winner;
        }
        // Do not poison cache with an unshared secret if DB returned an unexpected format
        return generated;
      } catch (err) {
        console.warn('[Session Secret] Cloud secret load fallback:', err);
        return crypto.randomBytes(32).toString('hex');
      }
    }
    // Pure in-memory CSPRNG fallback when SESSION_SECRET env var is unset (never written to local disk)
    const fallback = crypto.randomBytes(32).toString('hex');
    cachedSessionSecret = fallback;
    return fallback;
  })().finally(() => {
    sessionSecretInitPromise = null;
  });

  return sessionSecretInitPromise;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizePublicAccount(acc: ServerAccount): PublicAccount {
  const { passwordHash: _ignored, ...pub } = acc;
  if (isTeacherRole(acc.role)) {
    return {
      ...pub,
      teacherRoles: resolveTeacherModes(acc),
    };
  }
  return pub;
}

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '').slice(0, 80);
}

function clampStr(val: unknown, max: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, max);
}

function clampStringArray(val: unknown, maxItems = 50, maxLen = 100): string[] | undefined {
  if (!Array.isArray(val)) return undefined;
  return val
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .slice(0, maxItems)
    .map((x) => x.trim().slice(0, maxLen));
}

// ============================================================================
// ATOMIC, RACE-FREE USER ACCOUNT REPOSITORY (POSTGRES TABLE / REDIS / DISK)
// ============================================================================
function isValidServerAccount(raw: unknown): raw is ServerAccount {
  return Boolean(
    raw &&
      typeof raw === 'object' &&
      typeof (raw as ServerAccount).id === 'string' &&
      typeof (raw as ServerAccount).username === 'string' &&
      typeof (raw as ServerAccount).passwordHash === 'string',
  );
}

function readDiskAccountsMap(): Map<string, ServerAccount> {
  const map = new Map<string, ServerAccount>();
  try {
    if (!fs.existsSync(ACCOUNTS_FILE)) return map;
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      for (const acc of parsed) {
        if (isValidServerAccount(acc)) map.set(acc.id, acc);
      }
    }
  } catch (err) {
    console.warn('[Auth Store] Could not load persisted accounts:', err);
  }
  return map;
}

function writeDiskAccountsMap(map: Map<string, ServerAccount>): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    const tmpFile = `${ACCOUNTS_FILE}.${process.pid}.${Date.now()}.tmp`;
    const list = Array.from(map.values());
    fs.writeFileSync(tmpFile, JSON.stringify(list, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, ACCOUNTS_FILE);
  } catch (err) {
    console.warn('[Auth Store] Could not save accounts:', err);
  }
}

async function readNonPgAccountsMap(): Promise<Map<string, ServerAccount>> {
  if (STORAGE_MODE === 'redis' || STORAGE_MODE === 'redis-tcp') {
    const map = new Map<string, ServerAccount>();
    const cloudList = await kvGet<ServerAccount[]>(KEY_ACCOUNTS);
    if (Array.isArray(cloudList)) {
      for (const acc of cloudList) {
        if (isValidServerAccount(acc)) map.set(acc.id, acc);
      }
    }
    return map;
  }
  return readDiskAccountsMap();
}

async function listAllAccounts(): Promise<ServerAccount[]> {
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      'SELECT payload FROM edubehavior_accounts ORDER BY created_at DESC',
    );
    const out: ServerAccount[] = [];
    for (const row of rows) {
      if (isValidServerAccount(row.payload)) out.push(row.payload);
    }
    return out;
  }
  const map = await readNonPgAccountsMap();
  return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function findAccountById(id: string): Promise<ServerAccount | null> {
  if (!id) return null;
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      'SELECT payload FROM edubehavior_accounts WHERE id = $1 LIMIT 1',
      [id],
    );
    const raw = rows[0]?.payload;
    return isValidServerAccount(raw) ? raw : null;
  }
  const map = await readNonPgAccountsMap();
  return map.get(id) ?? null;
}

async function findAccountByLogin(identifier: string): Promise<ServerAccount | null> {
  const clean = identifier.trim().toLowerCase();
  const normalized = normalizeUsername(identifier);
  if (!clean && !normalized) return null;

  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      `SELECT payload FROM edubehavior_accounts
       WHERE username_lower = $1 OR email_lower = $1 OR username_lower = $2
       LIMIT 1`,
      [clean, normalized || clean],
    );
    const raw = rows[0]?.payload;
    return isValidServerAccount(raw) ? raw : null;
  }

  const map = await readNonPgAccountsMap();
  for (const acc of map.values()) {
    const accUser = acc.username.toLowerCase();
    const accEmail = acc.email ? acc.email.toLowerCase() : '';
    if (
      (clean && (accUser === clean || accEmail === clean)) ||
      (normalized && accUser === normalized)
    ) {
      return acc;
    }
  }
  return null;
}

async function findAccountByUsername(username: string): Promise<ServerAccount | null> {
  const lower = username.trim().toLowerCase();
  if (!lower) return null;
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      'SELECT payload FROM edubehavior_accounts WHERE username_lower = $1 LIMIT 1',
      [lower],
    );
    const raw = rows[0]?.payload;
    return isValidServerAccount(raw) ? raw : null;
  }
  const map = await readNonPgAccountsMap();
  for (const acc of map.values()) {
    if (acc.username.toLowerCase() === lower) return acc;
  }
  return null;
}

async function hasAnyAdminAccount(): Promise<boolean> {
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const { rows } = await pool.query(
      "SELECT 1 FROM edubehavior_accounts WHERE role = 'ADMIN' LIMIT 1",
    );
    return rows.length > 0;
  }
  const map = await readNonPgAccountsMap();
  for (const acc of map.values()) {
    if (acc.role === 'ADMIN') return true;
  }
  return false;
}

async function upsertAccount(acc: ServerAccount): Promise<void> {
  if (STORAGE_MODE === 'postgres') {
    const pool = await getPgPool();
    const nowIso = new Date().toISOString();
    await pool.query(
      `INSERT INTO edubehavior_accounts
         (id, username_lower, email_lower, role, status, payload, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::timestamptz, $8::timestamptz)
       ON CONFLICT (id) DO UPDATE SET
         username_lower = EXCLUDED.username_lower,
         email_lower = EXCLUDED.email_lower,
         role = EXCLUDED.role,
         status = EXCLUDED.status,
         payload = EXCLUDED.payload,
         updated_at = EXCLUDED.updated_at`,
      [
        acc.id,
        acc.username.trim().toLowerCase(),
        acc.email ? acc.email.trim().toLowerCase() : null,
        acc.role,
        acc.status,
        JSON.stringify(acc),
        acc.createdAt || nowIso,
        acc.updatedAt || nowIso,
      ],
    );
    return;
  }

  const map = await readNonPgAccountsMap();
  map.set(acc.id, acc);
  if (STORAGE_MODE === 'redis' || STORAGE_MODE === 'redis-tcp') {
    await kvSet(KEY_ACCOUNTS, Array.from(map.values()));
    return;
  }
  writeDiskAccountsMap(map);
}

function getEnvAdminPassword(): string {
  const val = process.env.ADMIN_INITIAL_PASSWORD;
  return typeof val === 'string' ? val.trim() : '';
}

function getEnvTeacherPassword(): string {
  const val = process.env.TEACHER_INITIAL_PASSWORD;
  return typeof val === 'string' ? val.trim() : '';
}

async function isAdminClaimed(): Promise<boolean> {
  if (getEnvAdminPassword()) return true;
  return hasAnyAdminAccount();
}

interface TokenPayload {
  uid: string;
  username: string;
  displayName: string;
  role: UserRole;
  teacherRoles?: TeacherMode[];
  exp: number;
}

async function signSessionToken(acc: ServerAccount): Promise<string> {
  const secret = await getSessionSecret();
  const teacherRoles = resolveTeacherModes(acc);
  const payload: TokenPayload = {
    uid: acc.uid,
    username: acc.username,
    displayName: acc.displayName,
    role: acc.role,
    ...(teacherRoles.length > 0 ? { teacherRoles } : {}),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

async function verifySessionToken(token: string): Promise<TokenPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const secret = await getSessionSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!constantTimeStringEqual(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (
      !payload.uid ||
      !payload.role ||
      !VALID_ROLES.includes(payload.role) ||
      typeof payload.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends Request {
  authAccount?: ServerAccount;
}

type AsyncRouteHandler = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => Promise<unknown> | unknown;

function asyncHandler(fn: AsyncRouteHandler) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = await verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
  }

  let account = (await findAccountById(payload.uid)) ?? undefined;
  if (
    !account &&
    IS_VERCEL &&
    !IS_CLOUD_STORAGE &&
    process.env.SESSION_SECRET &&
    process.env.SESSION_SECRET.trim().length >= 16
  ) {
    // Fallback for stateless Vercel deployments without a connected cloud DB
    const now = new Date().toISOString();
    account = {
      id: payload.uid,
      uid: payload.uid,
      username: payload.username || 'admin',
      displayName: payload.displayName || 'Người dùng',
      email: `${payload.username || 'user'}@edubehavior360.edu.vn`,
      role: payload.role,
      teacherRoles: Array.isArray(payload.teacherRoles)
        ? payload.teacherRoles.filter((m): m is TeacherMode => m === 'GVCN' || m === 'GVBM')
        : undefined,
      status: 'ACTIVE',
      mustChangePassword: false,
      passwordHash: '',
      createdAt: now,
      updatedAt: now,
    };
  }

  if (!account || account.status !== 'ACTIVE') {
    return res.status(401).json({ error: 'Tài khoản không tồn tại hoặc đã bị khóa.' });
  }
  req.authAccount = account;
  return next();
});

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authAccount || req.authAccount.role !== 'ADMIN') {
    return res
      .status(403)
      .json({ error: 'Chỉ Quản trị hệ thống mới có quyền thực hiện thao tác này.' });
  }
  return next();
}

// 1. Check whether initial Admin account has been set up + report storage persistence status
apiApp.get(
  '/api/auth/bootstrap-status',
  asyncHandler(async (_req, res) => {
    const claimed = await isAdminClaimed();
    return res.json({
      adminClaimed: claimed,
      hasEnvAdminPassword: Boolean(getEnvAdminPassword()),
      hasEnvTeacherPassword: getEnvTeacherPassword().length >= 6,
      hasSessionSecret: Boolean(
        process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16,
      ),
      storageMode: STORAGE_MODE,
      isPersistentStorage: IS_PERSISTENT_STORAGE,
    });
  }),
);

// 2. One-time first-run Admin setup (locked once claimed or when ADMIN_INITIAL_PASSWORD is set)
apiApp.post(
  '/api/auth/bootstrap-admin',
  asyncHandler(async (req, res) => {
    return withKeyLock(KEY_ACCOUNTS, async () => {
      if (await isAdminClaimed()) {
        return res.status(409).json({
          error:
            'Tài khoản Quản trị hệ thống đã được khởi tạo. Vui lòng đăng nhập bằng tài khoản và mật khẩu.',
        });
      }

      const body = (req.body ?? {}) as {
        username?: unknown;
        displayName?: unknown;
        email?: unknown;
        password?: unknown;
      };

      const username = normalizeUsername(clampStr(body.username, 60) || 'admin');
      const displayName = clampStr(body.displayName, 120) || 'Quản trị hệ thống';
      const email = clampStr(body.email, 160) || `${username}@edubehavior360.edu.vn`;
      const password = typeof body.password === 'string' ? body.password : '';

      if (username.length < 3) {
        return res.status(400).json({ error: 'Tên tài khoản phải có ít nhất 3 ký tự.' });
      }
      if (password.length < 8) {
        return res
          .status(400)
          .json({ error: 'Mật khẩu Quản trị hệ thống phải có tối thiểu 8 ký tự.' });
      }

      const now = new Date().toISOString();
      const id = `usr-admin-${Date.now()}`;
      const adminAcc: ServerAccount = {
        id,
        uid: id,
        username,
        displayName,
        email,
        role: 'ADMIN',
        subject: 'Quản trị hệ thống',
        status: 'ACTIVE',
        mustChangePassword: false,
        passwordHash: hashPassword(password),
        createdAt: now,
        updatedAt: now,
      };

      await upsertAccount(adminAcc);

      const token = await signSessionToken(adminAcc);
      return res.status(201).json({
        token,
        user: sanitizePublicAccount(adminAcc),
      });
    });
  }),
);

// 3. Role + Username/Password Login
apiApp.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as {
      role?: unknown;
      username?: unknown;
      password?: unknown;
    };

    const requestedRole =
      typeof body.role === 'string' ? (body.role as LoginRoleGroup | UserRole) : null;
    const rawUsername = clampStr(body.username, 160);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!requestedRole || !VALID_LOGIN_GROUPS.includes(requestedRole)) {
      return res.status(400).json({ error: 'Vai trò đăng nhập không hợp lệ.' });
    }
    if (!rawUsername || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.' });
    }

    // Support env-configured ADMIN_INITIAL_PASSWORD override for Admin role
    const envAdminPass = getEnvAdminPassword();
    if (requestedRole === 'ADMIN' && envAdminPass && rawUsername.toLowerCase() === 'admin') {
      if (!constantTimeStringEqual(password, envAdminPass)) {
        return res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu.' });
      }
      let envAdmin = await findAccountByLogin('admin');
      if (!envAdmin) {
        const now = new Date().toISOString();
        envAdmin = {
          id: 'usr-admin-env',
          uid: 'usr-admin-env',
          username: 'admin',
          displayName: 'Quản trị hệ thống',
          email: 'admin@edubehavior360.edu.vn',
          role: 'ADMIN',
          subject: 'Quản trị hệ thống',
          status: 'ACTIVE',
          mustChangePassword: false,
          passwordHash: hashPassword(envAdminPass),
          createdAt: now,
          updatedAt: now,
        };
        await withKeyLock(KEY_ACCOUNTS, () => upsertAccount(envAdmin!));
      }
      const token = await signSessionToken(envAdmin);
      return res.json({ token, user: sanitizePublicAccount(envAdmin) });
    }

    const acc = await findAccountByLogin(rawUsername);
    if (!acc) {
      const claimedNow = (await hasAnyAdminAccount()) || Boolean(envAdminPass);
      if (!IS_PERSISTENT_STORAGE) {
        return res.status(401).json({
          error:
            'Tài khoản không còn tồn tại vì Vercel chưa kết nối cơ sở dữ liệu lưu trữ bền vững (Storage). Khi máy chủ Vercel khởi động lại giữa các lần đăng nhập, tài khoản tạo ở lần 1 sẽ bị xóa. Vui lòng vào Vercel → Storage kết nối Redis hoặc Neon Postgres rồi bấm Redeploy.',
          adminClaimed: claimedNow,
          isPersistentStorage: false,
          storageMode: STORAGE_MODE,
        });
      }
      return res.status(401).json({
        error: 'Tài khoản không tồn tại hoặc chưa được Quản trị hệ thống tạo.',
        adminClaimed: claimedNow,
        isPersistentStorage: IS_PERSISTENT_STORAGE,
        storageMode: STORAGE_MODE,
      });
    }

    const roleMatches =
      requestedRole === 'TEACHER'
        ? isTeacherRole(acc.role)
        : requestedRole === 'GVCN'
          ? hasGvcnPermission(acc)
          : requestedRole === 'GVBM'
            ? hasGvbmPermission(acc)
            : acc.role === requestedRole;

    if (!roleMatches) {
      return res.status(403).json({ error: 'Tài khoản này không thuộc vai trò bạn vừa chọn.' });
    }
    if (acc.status !== 'ACTIVE') {
      return res
        .status(403)
        .json({ error: 'Tài khoản đã bị tạm khóa. Vui lòng liên hệ Quản trị hệ thống.' });
    }
    if (!verifyPassword(password, acc.passwordHash)) {
      return res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu.' });
    }

    const token = await signSessionToken(acc);
    return res.json({ token, user: sanitizePublicAccount(acc) });
  }),
);

// 4. Current session user
apiApp.get(
  '/api/auth/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    return res.json({ user: sanitizePublicAccount(req.authAccount!) });
  }),
);

// 5. User changes their own password (first login or voluntary)
apiApp.post(
  '/api/auth/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    return withKeyLock(KEY_ACCOUNTS, async () => {
      const body = (req.body ?? {}) as { newPassword?: unknown };
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (newPassword.length < 8) {
        return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' });
      }

      const acc = (await findAccountById(req.authAccount!.id)) ?? req.authAccount!;
      if (acc.passwordHash && verifyPassword(newPassword, acc.passwordHash)) {
        return res.status(400).json({
          error: 'Mật khẩu mới phải khác mật khẩu tạm thời ban đầu.',
        });
      }

      const updated: ServerAccount = {
        ...acc,
        passwordHash: hashPassword(newPassword),
        mustChangePassword: false,
        updatedAt: new Date().toISOString(),
      };
      await upsertAccount(updated);

      return res.json({ user: sanitizePublicAccount(updated) });
    });
  }),
);

// 6. Admin: list all created user accounts (NEVER includes password hashes)
apiApp.get(
  '/api/auth/users',
  requireAuth,
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const all = await listAllAccounts();
    const list = all.map(sanitizePublicAccount);
    return res.json({ users: list });
  }),
);

// 7. Admin: create or update user account
apiApp.post(
  '/api/auth/users',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    return withKeyLock(KEY_ACCOUNTS, async () => {
      const body = (req.body ?? {}) as {
        id?: unknown;
        username?: unknown;
        displayName?: unknown;
        email?: unknown;
        role?: unknown;
        teacherRoles?: unknown;
        homeroomClassId?: unknown;
        assignedClassIds?: unknown;
        subject?: unknown;
        studentIds?: unknown;
        status?: unknown;
        initialPassword?: unknown;
      };

      const existingId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : '';
      const existing = existingId ? await findAccountById(existingId) : null;
      const isCreate = !existing;

      const username = normalizeUsername(
        clampStr(body.username, 80) ||
          existing?.username ||
          clampStr(body.email, 80).split('@')[0] ||
          '',
      );
      const displayName = clampStr(body.displayName, 120);
      const email = clampStr(body.email, 160) || `${username}@edubehavior360.edu.vn`;
      const rawRole = typeof body.role === 'string' ? body.role : '';
      const isTeacherInput = rawRole === 'TEACHER' || rawRole === 'GVCN' || rawRole === 'GVBM';
      const status = body.status === 'LOCKED' ? 'LOCKED' : 'ACTIVE';

      if (!username || username.length < 3) {
        return res.status(400).json({ error: 'Tên tài khoản (TK) phải có ít nhất 3 ký tự.' });
      }
      if (!displayName) {
        return res.status(400).json({ error: 'Vui lòng nhập họ tên hiển thị.' });
      }
      if (!isTeacherInput && !VALID_ROLES.includes(rawRole as UserRole)) {
        return res.status(400).json({ error: 'Vai trò phân quyền không hợp lệ.' });
      }

      // Ensure username uniqueness
      const duplicateByUsername = await findAccountByUsername(username);
      if (duplicateByUsername && duplicateByUsername.id !== existing?.id) {
        return res.status(409).json({ error: `Tên tài khoản "${username}" đã tồn tại.` });
      }

      const now = new Date().toISOString();
      const homeroomClassId = clampStr(body.homeroomClassId, 80) || undefined;
      const assignedClassIds = clampStringArray(body.assignedClassIds);
      const subject = clampStr(body.subject, 100) || undefined;
      const studentIds = clampStringArray(body.studentIds);

      const teacherRoles: TeacherMode[] | undefined = isTeacherInput
        ? normalizeTeacherModesInput(
            body.teacherRoles,
            rawRole as UserRole | 'TEACHER',
            homeroomClassId,
            assignedClassIds,
          )
        : undefined;

      const resolvedRole: UserRole = isTeacherInput
        ? teacherRoles?.includes('GVCN')
          ? 'GVCN'
          : 'GVBM'
        : (rawRole as UserRole);

      const effectiveHomeroomId =
        isTeacherInput && teacherRoles?.includes('GVCN') ? homeroomClassId : undefined;
      const effectiveAssignedIds =
        isTeacherInput && teacherRoles?.includes('GVBM') ? assignedClassIds ?? [] : undefined;

      if (isCreate) {
        const rawInitialPassword =
          typeof body.initialPassword === 'string' ? body.initialPassword : '';
        const initialPassword = rawInitialPassword || getEnvTeacherPassword();
        if (initialPassword.length < 6) {
          return res.status(400).json({ error: 'Mật khẩu khởi tạo phải có tối thiểu 6 ký tự.' });
        }
        const id = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
        const created: ServerAccount = {
          id,
          uid: id,
          username,
          displayName,
          email,
          role: resolvedRole,
          teacherRoles,
          homeroomClassId: effectiveHomeroomId,
          assignedClassIds: effectiveAssignedIds,
          subject: isTeacherInput ? subject : undefined,
          studentIds: resolvedRole === 'PARENT' ? studentIds : undefined,
          status,
          mustChangePassword: true,
          passwordHash: hashPassword(initialPassword),
          createdAt: now,
          updatedAt: now,
        };
        try {
          await upsertAccount(created);
        } catch (err) {
          if ((err as { code?: string })?.code === '23505') {
            return res.status(409).json({ error: `Tên tài khoản "${username}" đã tồn tại.` });
          }
          throw err;
        }
        return res.status(201).json({ user: sanitizePublicAccount(created) });
      }

      // Update existing account
      const updated: ServerAccount = {
        ...existing,
        username,
        displayName,
        email,
        role: resolvedRole,
        teacherRoles,
        homeroomClassId: effectiveHomeroomId,
        assignedClassIds: effectiveAssignedIds,
        subject: isTeacherInput ? subject : undefined,
        studentIds: resolvedRole === 'PARENT' ? studentIds : undefined,
        status,
        updatedAt: now,
      };
      try {
        await upsertAccount(updated);
      } catch (err) {
        if ((err as { code?: string })?.code === '23505') {
          return res.status(409).json({ error: `Tên tài khoản "${username}" đã tồn tại.` });
        }
        throw err;
      }
      return res.json({ user: sanitizePublicAccount(updated) });
    });
  }),
);

// 8. Admin: reset user password (sets new hashed temporary password + mustChangePassword = true)
apiApp.post(
  '/api/auth/users/:id/reset-password',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    return withKeyLock(KEY_ACCOUNTS, async () => {
      const id = req.params.id;
      const target = await findAccountById(id);
      if (!target) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản cần cấp lại mật khẩu.' });
      }
      const body = (req.body ?? {}) as { newTemporaryPassword?: unknown };
      const tempPassword =
        typeof body.newTemporaryPassword === 'string' ? body.newTemporaryPassword : '';
      if (tempPassword.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu cấp lại phải có tối thiểu 6 ký tự.' });
      }

      const now = new Date().toISOString();
      const updated: ServerAccount = {
        ...target,
        passwordHash: hashPassword(tempPassword),
        mustChangePassword: true,
        passwordResetAt: now,
        updatedAt: now,
      };
      await upsertAccount(updated);

      return res.json({ user: sanitizePublicAccount(updated) });
    });
  }),
);

// ============================================================================
// PERSISTENT UNIFIED DATASTORE (STUDENTS, TEACHERS, CLASSES, VIOLATIONS, ETC.)
// ============================================================================
type DataCollectionName =
  | 'schoolYears'
  | 'classes'
  | 'teachers'
  | 'students'
  | 'violationCodes'
  | 'violationRecords'
  | 'alerts'
  | 'notifications'
  | 'interventions'
  | 'commitments'
  | 'auditLogs';

const ALL_COLLECTION_NAMES: DataCollectionName[] = [
  'schoolYears',
  'classes',
  'teachers',
  'students',
  'violationCodes',
  'violationRecords',
  'alerts',
  'notifications',
  'interventions',
  'commitments',
  'auditLogs',
];

const ALLOWED_COLLECTIONS: ReadonlySet<DataCollectionName> = new Set<DataCollectionName>(
  ALL_COLLECTION_NAMES,
);

const ADMIN_ONLY_COLLECTIONS: ReadonlySet<DataCollectionName> = new Set<DataCollectionName>([
  'schoolYears',
  'classes',
  'teachers',
  'violationCodes',
]);

interface DatastoreMeta {
  initialized: boolean;
  version: number;
  updatedAt: string;
}

interface ServerDatastore extends DatastoreMeta {
  schoolYears: Record<string, unknown>[];
  classes: Record<string, unknown>[];
  teachers: Record<string, unknown>[];
  students: Record<string, unknown>[];
  violationCodes: Record<string, unknown>[];
  violationRecords: Record<string, unknown>[];
  alerts: Record<string, unknown>[];
  notifications: Record<string, unknown>[];
  interventions: Record<string, unknown>[];
  commitments: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
  settings: Record<string, unknown> | null;
  tt22Evaluations: Record<string, Record<string, unknown>>;
}

function colKey(col: DataCollectionName): string {
  return `edubehavior360:col:${col}`;
}

function createEmptyDatastore(): ServerDatastore {
  return {
    initialized: false,
    version: 0,
    updatedAt: '',
    schoolYears: [],
    classes: [],
    teachers: [],
    students: [],
    violationCodes: [],
    violationRecords: [],
    alerts: [],
    notifications: [],
    interventions: [],
    commitments: [],
    auditLogs: [],
    settings: null,
    tt22Evaluations: {},
  };
}

let datastore: ServerDatastore = createEmptyDatastore();
let diskDatastoreLoaded = false;

function isValidDocId(id: string): boolean {
  return /^[a-zA-Z0-9._-]{1,128}$/.test(id);
}

function stripUnsafeKeys<T>(input: T, depth = 0): T {
  if (depth > 10 || input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.map((item) => stripUnsafeKeys(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (val === undefined) continue;
    clean[key] = stripUnsafeKeys(val, depth + 1);
  }
  return clean as T;
}

function loadDatastoreFromDisk(): void {
  diskDatastoreLoaded = true;
  try {
    if (!fs.existsSync(DATASTORE_FILE)) return;
    const raw = fs.readFileSync(DATASTORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDatastore>;
    if (!parsed || typeof parsed !== 'object') return;
    datastore = {
      initialized: Boolean(parsed.initialized),
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      schoolYears: Array.isArray(parsed.schoolYears) ? parsed.schoolYears : [],
      classes: Array.isArray(parsed.classes) ? parsed.classes : [],
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
      students: Array.isArray(parsed.students) ? parsed.students : [],
      violationCodes: Array.isArray(parsed.violationCodes) ? parsed.violationCodes : [],
      violationRecords: Array.isArray(parsed.violationRecords) ? parsed.violationRecords : [],
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      interventions: Array.isArray(parsed.interventions) ? parsed.interventions : [],
      commitments: Array.isArray(parsed.commitments) ? parsed.commitments : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : null,
      tt22Evaluations:
        parsed.tt22Evaluations && typeof parsed.tt22Evaluations === 'object'
          ? (parsed.tt22Evaluations as Record<string, Record<string, unknown>>)
          : {},
    };
  } catch (err) {
    console.warn('[Data Store] Could not load persisted datastore:', err);
  }
}

function saveDatastoreToDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    const tmpFile = `${DATASTORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(datastore, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, DATASTORE_FILE);
  } catch (err) {
    console.warn('[Data Store] Could not save datastore:', err);
  }
}

if (!IS_CLOUD_STORAGE) {
  loadDatastoreFromDisk();
}

function parseMeta(raw: unknown): DatastoreMeta {
  if (raw && typeof raw === 'object') {
    const obj = raw as Partial<DatastoreMeta>;
    return {
      initialized: Boolean(obj.initialized),
      version: typeof obj.version === 'number' ? obj.version : 0,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
    };
  }
  return { initialized: false, version: 0, updatedAt: '' };
}

async function loadFullDatastoreFresh(): Promise<ServerDatastore> {
  if (!IS_CLOUD_STORAGE) {
    if (!diskDatastoreLoaded) loadDatastoreFromDisk();
    return datastore;
  }

  const allKeys = [KEY_META, KEY_SETTINGS, KEY_TT22, ...ALL_COLLECTION_NAMES.map(colKey)];
  const map = await kvGetMany(allKeys);
  const meta = parseMeta(map[KEY_META]);

  const next = createEmptyDatastore();
  next.initialized = meta.initialized;
  next.version = meta.version;
  next.updatedAt = meta.updatedAt;
  for (const col of ALL_COLLECTION_NAMES) {
    const arr = map[colKey(col)];
    next[col] = Array.isArray(arr) ? (arr as Record<string, unknown>[]) : [];
  }
  const rawSettings = map[KEY_SETTINGS];
  next.settings =
    rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings)
      ? (rawSettings as Record<string, unknown>)
      : null;
  const rawTt22 = map[KEY_TT22];
  next.tt22Evaluations =
    rawTt22 && typeof rawTt22 === 'object' && !Array.isArray(rawTt22)
      ? (rawTt22 as Record<string, Record<string, unknown>>)
      : {};

  datastore = next;
  return datastore;
}

async function saveFullDatastore(next: ServerDatastore): Promise<void> {
  datastore = next;
  if (!IS_CLOUD_STORAGE) {
    saveDatastoreToDisk();
    return;
  }
  const entries: Record<string, unknown> = {
    [KEY_META]: {
      initialized: next.initialized,
      version: next.version,
      updatedAt: next.updatedAt,
    },
    [KEY_SETTINGS]: next.settings,
    [KEY_TT22]: next.tt22Evaluations,
  };
  for (const col of ALL_COLLECTION_NAMES) {
    entries[colKey(col)] = next[col];
  }
  await kvSetMany(entries);
}

async function loadCollectionForMutation(
  col: DataCollectionName,
  needStudentsForParentCheck = false,
): Promise<{ meta: DatastoreMeta; list: Record<string, unknown>[]; studentsList: Record<string, unknown>[] }> {
  if (!IS_CLOUD_STORAGE) {
    if (!diskDatastoreLoaded) loadDatastoreFromDisk();
    return {
      meta: {
        initialized: datastore.initialized,
        version: datastore.version,
        updatedAt: datastore.updatedAt,
      },
      list: datastore[col],
      studentsList: datastore.students,
    };
  }

  const keys = [KEY_META, colKey(col)];
  if (needStudentsForParentCheck && col !== 'students') {
    keys.push(colKey('students'));
  }
  const map = await kvGetMany(keys);
  const meta = parseMeta(map[KEY_META]);
  const rawList = map[colKey(col)];
  const list = Array.isArray(rawList) ? (rawList as Record<string, unknown>[]) : [];
  const rawStudents = col === 'students' ? rawList : map[colKey('students')];
  const studentsList = Array.isArray(rawStudents) ? (rawStudents as Record<string, unknown>[]) : [];

  return { meta, list, studentsList };
}

async function saveCollectionMutation(
  col: DataCollectionName,
  list: Record<string, unknown>[],
  prevMeta: DatastoreMeta,
  now: string,
): Promise<number> {
  const nextVersion = prevMeta.version + 1;
  const nextMeta: DatastoreMeta = {
    initialized: true,
    version: nextVersion,
    updatedAt: now,
  };
  datastore[col] = list;
  datastore.initialized = true;
  datastore.version = nextVersion;
  datastore.updatedAt = now;

  if (!IS_CLOUD_STORAGE) {
    saveDatastoreToDisk();
    return nextVersion;
  }

  await kvSetMany({
    [colKey(col)]: list,
    [KEY_META]: nextMeta,
  });
  return nextVersion;
}

function getLinkedParentStudentIds(
  acc: ServerAccount,
  studentsList: Record<string, unknown>[],
): Set<string> {
  const ids = new Set<string>(acc.studentIds ?? []);
  for (const s of studentsList) {
    if (s.parentUserId === acc.uid && typeof s.id === 'string') {
      ids.add(s.id);
    }
  }
  return ids;
}

function getScopedDatastoreForUser(acc: ServerAccount, store: ServerDatastore) {
  if (acc.role === 'ADMIN' || acc.role === 'BGH') {
    return {
      schoolYears: store.schoolYears,
      classes: store.classes,
      teachers: store.teachers,
      students: store.students,
      violationCodes: store.violationCodes,
      violationRecords: store.violationRecords,
      alerts: store.alerts,
      notifications: store.notifications,
      interventions: store.interventions,
      commitments: store.commitments,
      auditLogs: store.auditLogs,
      settings: store.settings,
      tt22Evaluations: store.tt22Evaluations,
    };
  }

  if (isTeacherRole(acc.role)) {
    const canGvcn = hasGvcnPermission(acc);
    const canGvbm = hasGvbmPermission(acc);

    const homeroomClasses = canGvcn
      ? store.classes.filter((c) => c.id === acc.homeroomClassId || c.homeroomTeacherId === acc.uid)
      : [];
    const homeroomClassIds = new Set(homeroomClasses.map((c) => String(c.id || '')));

    const assigned =
      acc.assignedClassIds && acc.assignedClassIds.length > 0 ? acc.assignedClassIds : null;
    const teachingClasses = canGvbm
      ? assigned
        ? store.classes.filter((c) => assigned.includes(String(c.id || '')))
        : store.classes
      : [];
    const teachingClassIds = new Set(teachingClasses.map((c) => String(c.id || '')));

    const combinedClassIds = new Set([...homeroomClassIds, ...teachingClassIds]);
    const visibleClasses = store.classes.filter((c) => combinedClassIds.has(String(c.id || '')));

    const homeroomStudents = canGvcn
      ? store.students.filter(
          (s) =>
            s.classId === acc.homeroomClassId ||
            s.homeroomTeacherId === acc.uid ||
            homeroomClassIds.has(String(s.classId || '')),
        )
      : [];
    const homeroomStudentIds = new Set(homeroomStudents.map((s) => String(s.id || '')));

    const visibleStudents = store.students.filter(
      (s) =>
        homeroomStudentIds.has(String(s.id || '')) || combinedClassIds.has(String(s.classId || '')),
    );

    const scopedTt22: Record<string, Record<string, unknown>> = {};
    if (canGvcn) {
      Object.entries(store.tt22Evaluations).forEach(([k, val]) => {
        if (homeroomStudentIds.has(String(val?.studentId || ''))) {
          scopedTt22[k] = val;
        }
      });
    }

    return {
      schoolYears: store.schoolYears,
      classes: visibleClasses,
      teachers: store.teachers,
      students: visibleStudents,
      violationCodes: store.violationCodes,
      violationRecords: store.violationRecords.filter(
        (v) =>
          (canGvcn &&
            (homeroomStudentIds.has(String(v.studentId || '')) ||
              homeroomClassIds.has(String(v.classId || '')) ||
              v.homeroomTeacherId === acc.uid)) ||
          (canGvbm && (v.reporterId === acc.uid || teachingClassIds.has(String(v.classId || '')))),
      ),
      alerts: canGvcn
        ? store.alerts.filter((a) => homeroomStudentIds.has(String(a.studentId || '')))
        : [],
      notifications: store.notifications.filter(
        (n) =>
          n.recipientId === acc.uid ||
          (canGvcn && homeroomStudentIds.has(String(n.studentId || '')) && n.recipientRole === 'GVCN'),
      ),
      interventions: canGvcn
        ? store.interventions.filter((i) => homeroomStudentIds.has(String(i.studentId || '')))
        : [],
      commitments: canGvcn
        ? store.commitments.filter((c) => homeroomStudentIds.has(String(c.studentId || '')))
        : [],
      auditLogs: [],
      settings: store.settings,
      tt22Evaluations: scopedTt22,
    };
  }

  // PARENT: strictly scoped to own linked children only
  const childIds = getLinkedParentStudentIds(acc, store.students);
  const visibleStudents = store.students.filter((s) => childIds.has(String(s.id || '')));
  const classIds = new Set(visibleStudents.map((s) => String(s.classId || '')));
  const scopedTt22: Record<string, Record<string, unknown>> = {};
  Object.entries(store.tt22Evaluations).forEach(([k, val]) => {
    if (childIds.has(String(val?.studentId || ''))) {
      scopedTt22[k] = val;
    }
  });

  return {
    schoolYears: store.schoolYears,
    classes: store.classes.filter((c) => classIds.has(String(c.id || ''))),
    teachers: [],
    students: visibleStudents,
    violationCodes: store.violationCodes,
    violationRecords: store.violationRecords.filter((v) => childIds.has(String(v.studentId || ''))),
    alerts: store.alerts.filter((a) => childIds.has(String(a.studentId || ''))),
    notifications: store.notifications.filter(
      (n) =>
        n.recipientId === acc.uid ||
        (childIds.has(String(n.studentId || '')) && n.recipientRole === 'PARENT'),
    ),
    interventions: store.interventions.filter((i) => childIds.has(String(i.studentId || ''))),
    commitments: store.commitments.filter((c) => childIds.has(String(c.studentId || ''))),
    auditLogs: [],
    settings: store.settings,
    tt22Evaluations: scopedTt22,
  };
}

// ============================================================================
// AUTOMATIC MONTHLY ROLLOVER (00:00 ON THE 1ST OF EVERY MONTH, VIETNAM UTC+7)
// ============================================================================
interface MonthlyHistoryRecord {
  month: string;
  score: number;
  deductedPoints?: number;
  violationCount?: number;
  rankLabel?: string;
  archivedAt?: string;
  resetType?: 'AUTO_MONTHLY' | 'MANUAL';
}

function getVietnamMonthKey(date: Date = new Date()): string {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return `${vnTime.getUTCFullYear()}-${String(vnTime.getUTCMonth() + 1).padStart(2, '0')}`;
}

function isValidMonthKey(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(val);
}

function enumerateMonthsBetween(fromMonth: string, toMonthExclusive: string): string[] {
  if (!isValidMonthKey(fromMonth) || !isValidMonthKey(toMonthExclusive)) return [];
  if (fromMonth >= toMonthExclusive) return [];
  const months: string[] = [];
  let [y, m] = fromMonth.split('-').map(Number);
  const [endY, endM] = toMonthExclusive.split('-').map(Number);
  let guard = 0;
  while ((y < endY || (y === endY && m < endM)) && guard < 12) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return months;
}

function getRankLabelForScore(score: number): string {
  if (score >= 90) return 'Duy trì, phát huy';
  if (score >= 80) return 'Nhắc nhở, cải thiện';
  if (score >= 70) return 'Cảnh báo, phối hợp';
  return 'Theo dõi đặc biệt';
}

function upsertMonthlyHistory(
  prevHist: unknown,
  entry: MonthlyHistoryRecord,
): MonthlyHistoryRecord[] {
  const existing: MonthlyHistoryRecord[] = Array.isArray(prevHist)
    ? prevHist
        .filter(
          (item): item is MonthlyHistoryRecord =>
            Boolean(item && typeof item === 'object' && typeof (item as MonthlyHistoryRecord).month === 'string'),
        )
        .map((item) => ({ ...item }))
    : [];
  const idx = existing.findIndex((h) => h.month === entry.month);
  if (idx >= 0) {
    existing[idx] = { ...existing[idx], ...entry };
  } else {
    existing.push(entry);
  }
  existing.sort((a, b) => a.month.localeCompare(b.month));
  return existing.slice(-36);
}

function computeStudentMonthlySummary(
  studentId: string,
  monthKey: string,
  violationRecords: Record<string, unknown>[],
): { score: number; deductedPoints: number; violationCount: number; rankLabel: string } {
  let deductedPoints = 0;
  let violationCount = 0;
  for (const v of violationRecords) {
    if (
      String(v.studentId || '') === studentId &&
      String(v.monthKey || '') === monthKey &&
      v.status !== 'CANCELLED'
    ) {
      const pts = typeof v.pointsDeducted === 'number' && Number.isFinite(v.pointsDeducted) && v.pointsDeducted > 0
        ? v.pointsDeducted
        : 0;
      deductedPoints += pts;
      violationCount += 1;
    }
  }
  const score = Math.max(0, Math.min(100, Math.round(100 - deductedPoints)));
  return {
    score,
    deductedPoints: Math.round(deductedPoints),
    violationCount,
    rankLabel: getRankLabelForScore(score),
  };
}

async function checkAndRunAutoMonthlyReset(
  store: ServerDatastore,
): Promise<{ store: ServerDatastore; rolledOver: boolean; archivedMonths: string[] }> {
  if (!store.initialized) {
    return { store, rolledOver: false, archivedMonths: [] };
  }
  const currentVnMonth = getVietnamMonthKey();
  const autoEnabled = store.settings?.autoResetMonthlyEnabled !== false;
  if (!autoEnabled) {
    return { store, rolledOver: false, archivedMonths: [] };
  }

  const lastMonth = isValidMonthKey(store.settings?.lastAutoResetMonth)
    ? (store.settings?.lastAutoResetMonth as string)
    : '';

  if (lastMonth === currentVnMonth || (lastMonth && lastMonth > currentVnMonth)) {
    return { store, rolledOver: false, archivedMonths: [] };
  }

  return withKeyLock('monthly-rollover', async () => {
    const fresh = await loadFullDatastoreFresh();
    if (!fresh.initialized || fresh.settings?.autoResetMonthlyEnabled === false) {
      return { store: fresh, rolledOver: false, archivedMonths: [] };
    }
    const freshLastMonth = isValidMonthKey(fresh.settings?.lastAutoResetMonth)
      ? (fresh.settings?.lastAutoResetMonth as string)
      : '';

    const now = new Date().toISOString();

    // First-time baseline marker: record current active month without wiping mid-month scores
    if (!freshLastMonth) {
      const nextSettings: Record<string, unknown> = {
        ...(fresh.settings ?? { id: 'default', monthlyBaseScore: 100 }),
        id: 'default',
        monthlyBaseScore: 100,
        autoResetMonthlyEnabled: true,
        lastAutoResetMonth: currentVnMonth,
        updatedAt: now,
      };
      const nextVersion = fresh.version + 1;
      fresh.settings = nextSettings;
      fresh.version = nextVersion;
      fresh.updatedAt = now;
      datastore = fresh;
      if (IS_CLOUD_STORAGE) {
        await kvSetMany({
          [KEY_SETTINGS]: nextSettings,
          [KEY_META]: { initialized: true, version: nextVersion, updatedAt: now },
        });
      } else {
        saveDatastoreToDisk();
      }
      return { store: fresh, rolledOver: false, archivedMonths: [] };
    }

    if (freshLastMonth >= currentVnMonth) {
      return { store: fresh, rolledOver: false, archivedMonths: [] };
    }

    // Crossed the 1st of a new month (00:00 Vietnam UTC+7): archive completed month(s) and reset to 100
    const monthsToArchive = enumerateMonthsBetween(freshLastMonth, currentVnMonth);
    if (monthsToArchive.length === 0) {
      return { store: fresh, rolledOver: false, archivedMonths: [] };
    }

    const updatedStudents = fresh.students.map((s) => {
      const sid = String(s.id || '');
      let hist: unknown = s.monthlyHistory;
      let latestScore = typeof s.previousMonthScore === 'number' ? s.previousMonthScore : 100;
      for (const mKey of monthsToArchive) {
        const summary = computeStudentMonthlySummary(sid, mKey, fresh.violationRecords);
        latestScore = summary.score;
        hist = upsertMonthlyHistory(hist, {
          month: mKey,
          score: summary.score,
          deductedPoints: summary.deductedPoints,
          violationCount: summary.violationCount,
          rankLabel: summary.rankLabel,
          archivedAt: now,
          resetType: 'AUTO_MONTHLY',
        });
      }
      return {
        ...s,
        previousMonthScore: latestScore,
        monthlyHistory: hist,
        updatedAt: now,
        updatedBy: 'system-auto-reset',
      };
    });

    const nextSettings: Record<string, unknown> = {
      ...(fresh.settings ?? { id: 'default', monthlyBaseScore: 100 }),
      id: 'default',
      monthlyBaseScore: 100,
      autoResetMonthlyEnabled: true,
      lastAutoResetMonth: currentVnMonth,
      lastResetAt: now,
      lastResetType: 'AUTO_MONTHLY',
      updatedAt: now,
      updatedBy: 'system-auto-reset',
    };

    const auditEntry: Record<string, unknown> = {
      id: `aud-auto-reset-${currentVnMonth}-${Date.now()}`,
      actorId: 'system-auto-reset',
      actorName: 'Hệ thống tự động (Mùng 01)',
      actorRole: 'SYSTEM',
      action: 'AUTO_MONTHLY_SCORE_RESET',
      objectType: 'system',
      objectId: currentVnMonth,
      objectLabel: `Tự động chốt điểm ${monthsToArchive.join(', ')} & mở chu kỳ ${currentVnMonth}`,
      afterSummary: `Đã lưu lịch sử tháng ${monthsToArchive.join(', ')} và đặt lại ${updatedStudents.length} học sinh về 100 điểm đầu tháng ${currentVnMonth}.`,
      reason: 'Quy tắc tự động chốt sổ và khởi tạo 100 điểm vào ngày 01 hàng tháng',
      isDemo: false,
      createdAt: now,
      createdBy: 'system-auto-reset',
    };

    const nextAuditLogs = [auditEntry, ...fresh.auditLogs].slice(0, 2000);
    const nextVersion = fresh.version + 1;
    fresh.students = updatedStudents;
    fresh.settings = nextSettings;
    fresh.auditLogs = nextAuditLogs;
    fresh.version = nextVersion;
    fresh.updatedAt = now;
    datastore = fresh;

    if (IS_CLOUD_STORAGE) {
      await kvSetMany({
        [colKey('students')]: updatedStudents,
        [KEY_SETTINGS]: nextSettings,
        [colKey('auditLogs')]: nextAuditLogs,
        [KEY_META]: { initialized: true, version: nextVersion, updatedAt: now },
      });
    } else {
      saveDatastoreToDisk();
    }

    return { store: fresh, rolledOver: true, archivedMonths: monthsToArchive };
  });
}

// 9. Get persisted datastore (RBAC-scoped) + auto-check 1st-of-month rollover
apiApp.get(
  '/api/data/state',
  requireAuth,
  asyncHandler(async (req, res) => {
    const initialStore = await loadFullDatastoreFresh();
    if (!initialStore.initialized) {
      return res.json({
        initialized: false,
        version: 0,
        updatedAt: '',
        storageMode: STORAGE_MODE,
        isPersistentStorage: IS_PERSISTENT_STORAGE,
        data: null,
      });
    }
    const { store, rolledOver, archivedMonths } = await checkAndRunAutoMonthlyReset(initialStore);
    return res.json({
      initialized: true,
      version: store.version,
      updatedAt: store.updatedAt,
      storageMode: STORAGE_MODE,
      isPersistentStorage: IS_PERSISTENT_STORAGE,
      autoRolledOver: rolledOver,
      archivedMonths,
      data: getScopedDatastoreForUser(req.authAccount!, store),
    });
  }),
);

// 10. One-time datastore initialization (or Admin snapshot restore)
apiApp.post(
  '/api/data/bootstrap-seed',
  requireAuth,
  asyncHandler(async (req, res) => {
    return withKeyLock(KEY_META, async () => {
      const store = await loadFullDatastoreFresh();
      const acc = req.authAccount!;
      if (acc.role === 'PARENT') {
        return res.status(403).json({ error: 'Không có quyền khởi tạo dữ liệu hệ thống.' });
      }

      const body = (req.body ?? {}) as {
        forceRestore?: boolean;
        data?: Partial<ServerDatastore>;
      };

      if (store.initialized && !(body.forceRestore && acc.role === 'ADMIN')) {
        return res.json({
          initialized: true,
          skipped: true,
          version: store.version,
          data: getScopedDatastoreForUser(acc, store),
        });
      }

      const incoming = stripUnsafeKeys(body.data ?? {});
      const now = new Date().toISOString();
      const nextStore: ServerDatastore = {
        initialized: true,
        version: Math.max(1, store.version + 1),
        updatedAt: now,
        schoolYears: Array.isArray(incoming.schoolYears) ? incoming.schoolYears : [],
        classes: Array.isArray(incoming.classes) ? incoming.classes : [],
        teachers: Array.isArray(incoming.teachers) ? incoming.teachers : [],
        students: Array.isArray(incoming.students) ? incoming.students : [],
        violationCodes: Array.isArray(incoming.violationCodes) ? incoming.violationCodes : [],
        violationRecords: Array.isArray(incoming.violationRecords) ? incoming.violationRecords : [],
        alerts: Array.isArray(incoming.alerts) ? incoming.alerts : [],
        notifications: Array.isArray(incoming.notifications) ? incoming.notifications : [],
        interventions: Array.isArray(incoming.interventions) ? incoming.interventions : [],
        commitments: Array.isArray(incoming.commitments) ? incoming.commitments : [],
        auditLogs: Array.isArray(incoming.auditLogs) ? incoming.auditLogs : [],
        settings:
          incoming.settings && typeof incoming.settings === 'object'
            ? (incoming.settings as Record<string, unknown>)
            : null,
        tt22Evaluations:
          incoming.tt22Evaluations && typeof incoming.tt22Evaluations === 'object'
            ? (incoming.tt22Evaluations as Record<string, Record<string, unknown>>)
            : {},
      };

      await saveFullDatastore(nextStore);
      return res.status(201).json({
        initialized: true,
        skipped: false,
        version: nextStore.version,
        data: getScopedDatastoreForUser(acc, nextStore),
      });
    });
  }),
);

// 11. Upsert single item in a collection (strict RBAC + allowlist)
apiApp.put(
  '/api/data/collections/:collection/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const col = req.params.collection as DataCollectionName;
    const docId = String(req.params.id || '').trim();
    const acc = req.authAccount!;

    if (!ALLOWED_COLLECTIONS.has(col)) {
      return res.status(400).json({ error: 'Danh mục dữ liệu không hợp lệ.' });
    }
    if (!isValidDocId(docId)) {
      return res.status(400).json({ error: 'Mã bản ghi không hợp lệ.' });
    }

    const rawBody = req.body;
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return res.status(400).json({ error: 'Dữ liệu gửi lên không hợp lệ.' });
    }

    if (ADMIN_ONLY_COLLECTIONS.has(col) && acc.role !== 'ADMIN') {
      return res
        .status(403)
        .json({ error: 'Chỉ Quản trị hệ thống mới có quyền cập nhật danh mục này.' });
    }

    return withKeyLock(IS_CLOUD_STORAGE ? colKey(col) : 'disk-datastore', async () => {
      const { meta, list, studentsList } = await loadCollectionForMutation(
        col,
        acc.role === 'PARENT',
      );
      const payload = stripUnsafeKeys(rawBody as Record<string, unknown>);
      const existingIdx = list.findIndex((item) => item.id === docId);
      const existing = existingIdx >= 0 ? list[existingIdx] : undefined;

      if (col === 'students' && acc.role !== 'ADMIN') {
        const isHomeroomUpdate =
          hasGvcnPermission(acc) &&
          existing &&
          (existing.classId === acc.homeroomClassId || existing.homeroomTeacherId === acc.uid);
        if (!isHomeroomUpdate) {
          return res.status(403).json({ error: 'Không có quyền chỉnh sửa hồ sơ học sinh.' });
        }
        const now = new Date().toISOString();
        const nextStatus = typeof payload.status === 'string' ? payload.status : existing.status;
        list[existingIdx] = { ...existing, status: nextStatus, updatedAt: now };
        const version = await saveCollectionMutation(col, list, meta, now);
        return res.json({ ok: true, item: list[existingIdx], version });
      }

      if (col === 'auditLogs') {
        if (existing) {
          return res
            .status(403)
            .json({ error: 'Nhật ký kiểm soát (Audit Log) không được phép chỉnh sửa.' });
        }
        const now = new Date().toISOString();
        const cleanLog: Record<string, unknown> = {
          ...payload,
          id: docId,
          actorId: acc.uid,
          actorRole: acc.role,
          createdAt: typeof payload.createdAt === 'string' ? payload.createdAt : now,
        };
        list.unshift(cleanLog);
        if (list.length > 2000) list.length = 2000;
        const version = await saveCollectionMutation(col, list, meta, now);
        return res.json({ ok: true, item: cleanLog, version });
      }

      if (acc.role === 'PARENT') {
        if (!existing) {
          return res.status(403).json({ error: 'Phụ huynh không có quyền tạo mới bản ghi này.' });
        }
        const childIds = getLinkedParentStudentIds(acc, studentsList);
        const ownsRecord =
          childIds.has(String(existing.studentId || '')) || existing.recipientId === acc.uid;
        if (!ownsRecord) {
          return res.status(403).json({ error: 'Bạn chỉ có thể tương tác với thông tin của con mình.' });
        }

        const now = new Date().toISOString();
        const updated: Record<string, unknown> = { ...existing, updatedAt: now };
        if (col === 'violationRecords') {
          if (typeof payload.parentFeedback === 'string') {
            updated.parentFeedback = payload.parentFeedback.slice(0, 800);
          }
          if (typeof payload.studentExplanation === 'string') {
            updated.studentExplanation = payload.studentExplanation.slice(0, 800);
          }
          if (Array.isArray(payload.timeline)) {
            updated.timeline = payload.timeline.slice(-50);
          }
        } else if (col === 'commitments') {
          updated.parentConfirmed = true;
          if (typeof payload.parentComment === 'string') {
            updated.parentComment = payload.parentComment.slice(0, 600);
          }
        } else if (col === 'interventions') {
          if (typeof payload.parentOpinion === 'string') {
            updated.parentOpinion = payload.parentOpinion.slice(0, 600);
          }
        } else if (col === 'notifications') {
          updated.status = 'READ';
          if (typeof payload.parentAcknowledged === 'boolean') {
            updated.parentAcknowledged = payload.parentAcknowledged;
          }
          if (typeof payload.parentReply === 'string') {
            updated.parentReply = payload.parentReply.slice(0, 800);
          }
        } else {
          return res.status(403).json({ error: 'Phụ huynh không có quyền sửa danh mục này.' });
        }

        list[existingIdx] = updated;
        const version = await saveCollectionMutation(col, list, meta, now);
        return res.json({ ok: true, item: updated, version });
      }

      // Staff (ADMIN, BGH, GVCN, GVBM) upsert
      if (col === 'violationRecords' && existing && isTeacherRole(acc.role)) {
        const isOwnReport = existing.reporterId === acc.uid;
        const isHomeroomRecord =
          hasGvcnPermission(acc) &&
          (existing.classId === acc.homeroomClassId || existing.homeroomTeacherId === acc.uid);
        if (!isOwnReport && !isHomeroomRecord) {
          return res.status(403).json({
            error:
              'Giáo viên chỉ có quyền chỉnh sửa lỗi thuộc lớp chủ nhiệm hoặc do chính mình ghi nhận.',
          });
        }
      }

      if (
        (col === 'interventions' || col === 'commitments') &&
        isTeacherRole(acc.role) &&
        !hasGvcnPermission(acc)
      ) {
        return res.status(403).json({
          error: 'Chỉ GVCN, BGH hoặc Quản trị mới có quyền quản lý kế hoạch hỗ trợ và cam kết.',
        });
      }

      if (col === 'alerts' && existing && isTeacherRole(acc.role) && !hasGvcnPermission(acc)) {
        return res.status(403).json({
          error: 'Chỉ GVCN, BGH hoặc Quản trị mới có quyền cập nhật trạng thái cảnh báo.',
        });
      }

      const now = new Date().toISOString();
      const nextItem: Record<string, unknown> = {
        ...(existing ?? {}),
        ...payload,
        id: docId,
        updatedAt: now,
        updatedBy: acc.uid,
        createdAt: existing?.createdAt ?? payload.createdAt ?? now,
        createdBy: existing?.createdBy ?? payload.createdBy ?? acc.uid,
      };

      if (existingIdx >= 0) {
        list[existingIdx] = nextItem;
      } else {
        list.unshift(nextItem);
      }

      const version = await saveCollectionMutation(col, list, meta, now);
      return res.json({ ok: true, item: nextItem, version });
    });
  }),
);

// 12. Bulk upsert (e.g. Excel import of students or violation codes)
apiApp.post(
  '/api/data/collections/:collection/bulk',
  requireAuth,
  asyncHandler(async (req, res) => {
    const col = req.params.collection as DataCollectionName;
    const acc = req.authAccount!;

    if (!ALLOWED_COLLECTIONS.has(col) || col === 'auditLogs') {
      return res.status(400).json({ error: 'Danh mục nhập hàng loạt không hợp lệ.' });
    }
    if ((ADMIN_ONLY_COLLECTIONS.has(col) || col === 'students') && acc.role !== 'ADMIN') {
      return res
        .status(403)
        .json({ error: 'Chỉ Quản trị hệ thống mới có quyền nhập hàng loạt danh mục này.' });
    }
    if (acc.role === 'PARENT') {
      return res.status(403).json({ error: 'Không có quyền thực hiện thao tác này.' });
    }

    const body = (req.body ?? {}) as { items?: unknown };
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return res.status(400).json({ error: 'Danh sách dữ liệu nhập trống.' });
    }
    if (body.items.length > 500) {
      return res.status(400).json({ error: 'Tối đa 500 bản ghi mỗi lần nhập.' });
    }

    return withKeyLock(IS_CLOUD_STORAGE ? colKey(col) : 'disk-datastore', async () => {
      const { meta, list } = await loadCollectionForMutation(col, false);
      const now = new Date().toISOString();
      let count = 0;

      for (const rawItem of body.items as unknown[]) {
        if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
        const item = stripUnsafeKeys(rawItem as Record<string, unknown>);
        const docId = typeof item.id === 'string' && isValidDocId(item.id) ? item.id : '';
        if (!docId) continue;
        const idx = list.findIndex((x) => x.id === docId);
        const merged: Record<string, unknown> = {
          ...(idx >= 0 ? list[idx] : {}),
          ...item,
          id: docId,
          updatedAt: now,
          updatedBy: acc.uid,
          createdAt: (idx >= 0 ? list[idx].createdAt : item.createdAt) ?? now,
          createdBy: (idx >= 0 ? list[idx].createdBy : item.createdBy) ?? acc.uid,
        };
        if (idx >= 0) {
          list[idx] = merged;
        } else {
          list.unshift(merged);
        }
        count += 1;
      }

      const version = await saveCollectionMutation(col, list, meta, now);
      return res.json({ ok: true, count, version });
    });
  }),
);

// 13. Admin: delete item from a collection (never auditLogs)
apiApp.delete(
  '/api/data/collections/:collection/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const col = req.params.collection as DataCollectionName;
    const docId = String(req.params.id || '').trim();
    if (!ALLOWED_COLLECTIONS.has(col) || col === 'auditLogs') {
      return res.status(400).json({ error: 'Danh mục không hỗ trợ xóa.' });
    }
    if (!isValidDocId(docId)) {
      return res.status(400).json({ error: 'Mã bản ghi không hợp lệ.' });
    }

    return withKeyLock(IS_CLOUD_STORAGE ? colKey(col) : 'disk-datastore', async () => {
      const { meta, list } = await loadCollectionForMutation(col, false);
      const filtered = list.filter((x) => x.id !== docId);
      if (filtered.length !== list.length) {
        const version = await saveCollectionMutation(col, filtered, meta, new Date().toISOString());
        return res.json({ ok: true, version });
      }
      return res.json({ ok: true, version: meta.version });
    });
  }),
);

// 14. Admin: update system settings
apiApp.put(
  '/api/data/settings',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const raw = req.body;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return res.status(400).json({ error: 'Cấu hình hệ thống không hợp lệ.' });
    }
    const clean = stripUnsafeKeys(raw as Record<string, unknown>);

    return withKeyLock(IS_CLOUD_STORAGE ? KEY_SETTINGS : 'disk-datastore', async () => {
      let prevSettings: Record<string, unknown> | null = datastore.settings;
      let prevMeta: DatastoreMeta = {
        initialized: datastore.initialized,
        version: datastore.version,
        updatedAt: datastore.updatedAt,
      };

      if (IS_CLOUD_STORAGE) {
        const map = await kvGetMany([KEY_META, KEY_SETTINGS]);
        prevMeta = parseMeta(map[KEY_META]);
        const s = map[KEY_SETTINGS];
        prevSettings =
          s && typeof s === 'object' && !Array.isArray(s) ? (s as Record<string, unknown>) : null;
      } else if (!diskDatastoreLoaded) {
        loadDatastoreFromDisk();
        prevSettings = datastore.settings;
        prevMeta = {
          initialized: datastore.initialized,
          version: datastore.version,
          updatedAt: datastore.updatedAt,
        };
      }

      const now = new Date().toISOString();
      const nextSettings: Record<string, unknown> = {
        ...(prevSettings ?? {}),
        ...clean,
        id: 'default',
        monthlyBaseScore: 100,
        updatedAt: now,
        updatedBy: req.authAccount!.uid,
      };

      const nextVersion = prevMeta.version + 1;
      datastore.settings = nextSettings;
      datastore.initialized = true;
      datastore.version = nextVersion;
      datastore.updatedAt = now;

      if (IS_CLOUD_STORAGE) {
        await kvSetMany({
          [KEY_SETTINGS]: nextSettings,
          [KEY_META]: { initialized: true, version: nextVersion, updatedAt: now },
        });
      } else {
        saveDatastoreToDisk();
      }

      return res.json({ ok: true, settings: nextSettings, version: nextVersion });
    });
  }),
);

// 15. Staff (ADMIN/BGH/GVCN): save TT22 evaluation
apiApp.put(
  '/api/data/tt22/:key',
  requireAuth,
  asyncHandler(async (req, res) => {
    const acc = req.authAccount!;
    const canEditTt22 = acc.role === 'ADMIN' || acc.role === 'BGH' || hasGvcnPermission(acc);
    if (!canEditTt22) {
      return res
        .status(403)
        .json({ error: 'Chỉ GVCN, BGH hoặc Quản trị mới có quyền đánh giá KQRL Thông tư 22.' });
    }
    const key = String(req.params.key || '').trim();
    if (!isValidDocId(key)) {
      return res.status(400).json({ error: 'Khóa đánh giá không hợp lệ.' });
    }
    const raw = req.body;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return res.status(400).json({ error: 'Dữ liệu đánh giá không hợp lệ.' });
    }
    const clean = stripUnsafeKeys(raw as Record<string, unknown>);

    return withKeyLock(IS_CLOUD_STORAGE ? KEY_TT22 : 'disk-datastore', async () => {
      let prevMeta: DatastoreMeta;
      let tt22Map: Record<string, Record<string, unknown>>;
      let studentsList: Record<string, unknown>[];

      if (IS_CLOUD_STORAGE) {
        const keys = [KEY_META, KEY_TT22];
        if (isTeacherRole(acc.role)) keys.push(colKey('students'));
        const map = await kvGetMany(keys);
        prevMeta = parseMeta(map[KEY_META]);
        const rawTt22 = map[KEY_TT22];
        tt22Map =
          rawTt22 && typeof rawTt22 === 'object' && !Array.isArray(rawTt22)
            ? { ...(rawTt22 as Record<string, Record<string, unknown>>) }
            : {};
        const rawStudents = map[colKey('students')];
        studentsList = Array.isArray(rawStudents)
          ? (rawStudents as Record<string, unknown>[])
          : [];
      } else {
        if (!diskDatastoreLoaded) loadDatastoreFromDisk();
        prevMeta = {
          initialized: datastore.initialized,
          version: datastore.version,
          updatedAt: datastore.updatedAt,
        };
        tt22Map = datastore.tt22Evaluations;
        studentsList = datastore.students;
      }

      if (isTeacherRole(acc.role)) {
        const sid = String(clean.studentId || '');
        const stu = studentsList.find((s) => String(s.id || '') === sid);
        const isOwnHomeroomStudent =
          stu && (stu.classId === acc.homeroomClassId || stu.homeroomTeacherId === acc.uid);
        if (!isOwnHomeroomStudent) {
          return res
            .status(403)
            .json({ error: 'GVCN chỉ có quyền đánh giá Thông tư 22 cho học sinh lớp chủ nhiệm.' });
        }
      }

      const now = new Date().toISOString();
      const record: Record<string, unknown> = {
        ...clean,
        id: key,
        updatedAt: now,
        updatedBy: acc.displayName || acc.username,
      };
      tt22Map[key] = record;

      const nextVersion = prevMeta.version + 1;
      datastore.tt22Evaluations = tt22Map;
      datastore.initialized = true;
      datastore.version = nextVersion;
      datastore.updatedAt = now;

      if (IS_CLOUD_STORAGE) {
        await kvSetMany({
          [KEY_TT22]: tt22Map,
          [KEY_META]: { initialized: true, version: nextVersion, updatedAt: now },
        });
      } else {
        saveDatastoreToDisk();
      }

      return res.json({ ok: true, evaluation: record, version: nextVersion });
    });
  }),
);

// 16. Admin: persist monthly score archive & reset across all students
apiApp.post(
  '/api/data/reset-month',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as {
      monthKey?: unknown;
      studentScores?: Record<string, unknown>;
      studentSummaries?: Record<
        string,
        { score?: unknown; deductedPoints?: unknown; violationCount?: unknown; rankLabel?: unknown }
      >;
    };
    const currentVnMonth = getVietnamMonthKey();
    const monthKey = isValidMonthKey(body.monthKey) ? body.monthKey : currentVnMonth;
    const scoresMap =
      body.studentScores && typeof body.studentScores === 'object' ? body.studentScores : {};
    const summariesMap =
      body.studentSummaries && typeof body.studentSummaries === 'object'
        ? body.studentSummaries
        : {};

    return withKeyLock('monthly-rollover', async () => {
      const store = await loadFullDatastoreFresh();
      const now = new Date().toISOString();

      const updatedStudents = store.students.map((s) => {
        const id = String(s.id || '');
        const computed = computeStudentMonthlySummary(id, monthKey, store.violationRecords);
        const clientSummary = summariesMap[id];
        const rawScore = clientSummary?.score ?? scoresMap[id];
        const curr =
          typeof rawScore === 'number' && Number.isFinite(rawScore)
            ? Math.max(0, Math.min(100, Math.round(rawScore)))
            : computed.score;
        const deductedPoints =
          typeof clientSummary?.deductedPoints === 'number' && Number.isFinite(clientSummary.deductedPoints)
            ? Math.max(0, Math.round(clientSummary.deductedPoints))
            : computed.deductedPoints;
        const violationCount =
          typeof clientSummary?.violationCount === 'number' && Number.isFinite(clientSummary.violationCount)
            ? Math.max(0, Math.round(clientSummary.violationCount))
            : computed.violationCount;
        const rankLabel =
          typeof clientSummary?.rankLabel === 'string' && clientSummary.rankLabel.trim()
            ? clientSummary.rankLabel.trim().slice(0, 80)
            : getRankLabelForScore(curr);

        const nextHistory = upsertMonthlyHistory(s.monthlyHistory, {
          month: monthKey,
          score: curr,
          deductedPoints,
          violationCount,
          rankLabel,
          archivedAt: now,
          resetType: 'MANUAL',
        });

        return {
          ...s,
          previousMonthScore: curr,
          monthlyHistory: nextHistory,
          updatedAt: now,
          updatedBy: req.authAccount!.uid,
        };
      });

      const nextSettings: Record<string, unknown> = {
        ...(store.settings ?? { id: 'default', monthlyBaseScore: 100 }),
        id: 'default',
        monthlyBaseScore: 100,
        autoResetMonthlyEnabled: store.settings?.autoResetMonthlyEnabled !== false,
        lastAutoResetMonth: currentVnMonth,
        lastResetAt: now,
        lastResetType: 'MANUAL',
        updatedAt: now,
        updatedBy: req.authAccount!.uid,
      };

      const nextVersion = store.version + 1;
      store.students = updatedStudents;
      store.settings = nextSettings;
      store.initialized = true;
      store.version = nextVersion;
      store.updatedAt = now;
      datastore = store;

      if (IS_CLOUD_STORAGE) {
        await kvSetMany({
          [colKey('students')]: updatedStudents,
          [KEY_SETTINGS]: nextSettings,
          [KEY_META]: { initialized: true, version: nextVersion, updatedAt: now },
        });
      } else {
        saveDatastoreToDisk();
      }

      return res.json({
        ok: true,
        monthKey,
        version: nextVersion,
        students: updatedStudents,
        settings: nextSettings,
      });
    });
  }),
);

// 17. Scheduled Cron endpoint (runs on 1st of every month via Vercel Cron or Admin trigger)
apiApp.get(
  '/api/cron/monthly-reset',
  asyncHandler(async (req, res) => {
    const cronSecret = typeof process.env.CRON_SECRET === 'string' ? process.env.CRON_SECRET.trim() : '';
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';

    let authorized = false;
    if (cronSecret && bearer && constantTimeStringEqual(bearer, cronSecret)) {
      authorized = true;
    } else if (bearer) {
      const payload = await verifySessionToken(bearer);
      if (payload && payload.role === 'ADMIN') {
        authorized = true;
      }
    } else if (!cronSecret && IS_VERCEL && req.headers['x-vercel-cron'] === '1') {
      authorized = true;
    }

    if (!authorized) {
      return res.status(401).json({ error: 'Không có quyền kích hoạt tác vụ chốt điểm định kỳ.' });
    }

    const store = await loadFullDatastoreFresh();
    const result = await checkAndRunAutoMonthlyReset(store);
    return res.json({
      ok: true,
      currentMonth: getVietnamMonthKey(),
      rolledOver: result.rolledOver,
      archivedMonths: result.archivedMonths,
    });
  }),
);

// ============================================================================
// AI ASSISTANT ROUTE (PROTECTED, LAZY-LOADED SDK)
// ============================================================================
const SYSTEM_INSTRUCTION = `Bạn là Trợ lý AI Giáo dục của hệ thống EduBehavior 360 — nền tảng quản lý điểm văn minh và theo dõi hành vi học sinh.

NGUYÊN TẮC BẮT BUỘC:
1. Chỉ đưa ra gợi ý tham khảo cho giáo viên và nhà trường.
2. KHÔNG tự kết luận vi phạm, KHÔNG tự quyết định hình thức kỷ luật.
3. Luôn sử dụng ngôn ngữ tiếng Việt trung lập, tôn trọng, mang tính giáo dục, lịch sự khi trao đổi với học sinh và phụ huynh.
4. Trình bày rõ ràng bằng các tiêu đề và gạch đầu dòng mạch lạc, dễ áp dụng thực tế trong trường học.
5. Cuối mỗi phản hồi luôn có 1 dòng lưu ý ngắn gọn: "Lưu ý: Nội dung trên là gợi ý tham khảo để thầy/cô điều chỉnh phù hợp với thực tế học sinh."`;

apiApp.post(
  '/api/ai/assist',
  requireAuth,
  asyncHandler(async (req, res) => {
    try {
      const { taskType, prompt, contextData } = (req.body ?? {}) as {
        taskType?: string;
        prompt?: string;
        contextData?: string;
      };

      if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
        return res.status(400).json({ error: 'Vui lòng cung cấp nội dung yêu cầu.' });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra khóa API trong Settings > Secrets.',
        });
      }

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const combinedPrompt = [
        taskType ? `Loại hỗ trợ: ${taskType}` : '',
        contextData
          ? `Dữ liệu ngữ cảnh thực tế từ hệ thống EduBehavior 360:\n${contextData}`
          : '',
        `Yêu cầu của giáo viên:\n${prompt.slice(0, 4000)}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: combinedPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
      });

      const text = response.text;
      if (!text) {
        return res
          .status(502)
          .json({ error: 'Không nhận được phản hồi từ mô hình AI. Vui lòng thử lại.' });
      }

      return res.json({ text });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ AI.';
      console.error('[AI Assist Error]', message);
      return res.status(500).json({ error: `Không thể xử lý yêu cầu AI: ${message}` });
    }
  }),
);

apiApp.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    storageMode: STORAGE_MODE,
    isPersistentStorage: IS_PERSISTENT_STORAGE,
    hasSessionSecret: Boolean(
      process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16,
    ),
    hasEnvAdminPassword: Boolean(getEnvAdminPassword()),
  });
});

// Always return JSON errors instead of HTML error pages
apiApp.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'Lỗi xử lý máy chủ dữ liệu.';
  console.error('[API Unhandled Error]', err);
  if (!res.headersSent) {
    res.status(500).json({ error: message });
  }
});

// Vercel Serverless Function default export (self-contained, zero relative imports)
export default function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const rawUrl = req.url || '/';
    const parsed = new URL(rawUrl, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__path');
      const remainingQuery = parsed.searchParams.toString();
      const cleanPath = rewrittenPath.replace(/^\/+/, '');
      req.url = `/api/${cleanPath}${remainingQuery ? `?${remainingQuery}` : ''}`;
    } else if (!parsed.pathname.startsWith('/api/')) {
      req.url = `/api${parsed.pathname.startsWith('/') ? '' : '/'}${parsed.pathname}${parsed.search}`;
    }
    return apiApp(req as Parameters<typeof apiApp>[0], res as Parameters<typeof apiApp>[1]);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi khởi chạy máy chủ API.';
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: message }));
    }
  }
}
