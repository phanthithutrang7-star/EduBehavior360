import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

export const apiApp = express();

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
// SECURE SERVER-SIDE AUTHENTICATION & ADMIN-CREATED ACCOUNTS
// ============================================================================
export type UserRole = 'ADMIN' | 'BGH' | 'GVCN' | 'GVBM' | 'PARENT';
export type TeacherMode = 'GVCN' | 'GVBM';
export type LoginRoleGroup = 'BGH' | 'TEACHER' | 'ADMIN' | 'PARENT';
const VALID_ROLES: UserRole[] = ['ADMIN', 'BGH', 'GVCN', 'GVBM', 'PARENT'];
const VALID_LOGIN_GROUPS: (LoginRoleGroup | UserRole)[] = ['ADMIN', 'BGH', 'TEACHER', 'GVCN', 'GVBM', 'PARENT'];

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

function resolveTeacherModes(acc: Pick<ServerAccount, 'role' | 'teacherRoles' | 'homeroomClassId' | 'assignedClassIds'>): TeacherMode[] {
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
  // Legacy compatibility: existing GVCN accounts can also work in GVBM mode; existing GVBM accounts stay GVBM unless assigned a homeroom class
  return normalizeTeacherModesInput(undefined, acc.role, acc.homeroomClassId, acc.assignedClassIds);
}

function hasGvcnPermission(acc: ServerAccount): boolean {
  return resolveTeacherModes(acc).includes('GVCN');
}

function hasGvbmPermission(acc: ServerAccount): boolean {
  return resolveTeacherModes(acc).includes('GVBM');
}

const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'edubehavior360')
  : path.resolve(process.cwd(), '.data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const DATASTORE_FILE = path.join(DATA_DIR, 'datastore.json');

// Session signing secret: process.env.SESSION_SECRET or in-memory random fallback
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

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

// In-memory account store persisted with ONLY scrypt hashes
const accounts = new Map<string, ServerAccount>();

function loadAccountsFromDisk(): void {
  try {
    if (!fs.existsSync(ACCOUNTS_FILE)) return;
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as ServerAccount[];
    if (!Array.isArray(parsed)) return;
    parsed.forEach((acc) => {
      if (
        acc &&
        typeof acc.id === 'string' &&
        typeof acc.username === 'string' &&
        typeof acc.passwordHash === 'string'
      ) {
        accounts.set(acc.id, acc);
      }
    });
  } catch (err) {
    console.warn('[Auth Store] Could not load persisted accounts:', err);
  }
}

function saveAccountsToDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    const list = Array.from(accounts.values());
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(list, null, 2), { encoding: 'utf8', mode: 0o600 });
  } catch (err) {
    console.warn('[Auth Store] Could not save accounts:', err);
  }
}

function ensureAccountsLoaded(): void {
  if (accounts.size === 0) {
    loadAccountsFromDisk();
  }
}

loadAccountsFromDisk();

function getEnvAdminPassword(): string {
  const val = process.env.ADMIN_INITIAL_PASSWORD;
  return typeof val === 'string' ? val.trim() : '';
}

function getEnvTeacherPassword(): string {
  const val = process.env.TEACHER_INITIAL_PASSWORD;
  return typeof val === 'string' ? val.trim() : '';
}

function hasAnyAdminAccount(): boolean {
  ensureAccountsLoaded();
  for (const acc of accounts.values()) {
    if (acc.role === 'ADMIN') return true;
  }
  return false;
}

function isAdminClaimed(): boolean {
  return Boolean(getEnvAdminPassword()) || hasAnyAdminAccount();
}

function findAccountByLogin(identifier: string): ServerAccount | undefined {
  ensureAccountsLoaded();
  const clean = identifier.trim().toLowerCase();
  if (!clean) return undefined;
  for (const acc of accounts.values()) {
    if (acc.username.toLowerCase() === clean || (acc.email && acc.email.toLowerCase() === clean)) {
      return acc;
    }
  }
  return undefined;
}

interface TokenPayload {
  uid: string;
  username: string;
  displayName: string;
  role: UserRole;
  teacherRoles?: TeacherMode[];
  exp: number;
}

function signSessionToken(acc: ServerAccount): string {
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
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!constantTimeStringEqual(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.uid || !payload.role || !VALID_ROLES.includes(payload.role) || typeof payload.exp !== 'number') {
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

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  ensureAccountsLoaded();
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
  }

  let account = accounts.get(payload.uid);
  if (!account && IS_VERCEL && process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    // On stateless serverless cold starts with a shared SESSION_SECRET, trust HMAC-verified token claims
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
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authAccount || req.authAccount.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Chỉ Quản trị hệ thống mới có quyền thực hiện thao tác này.' });
  }
  return next();
}

// 1. Check whether initial Admin account has been set up
apiApp.get('/api/auth/bootstrap-status', (_req, res) => {
  return res.json({
    adminClaimed: isAdminClaimed(),
    hasEnvAdminPassword: Boolean(getEnvAdminPassword()),
    hasEnvTeacherPassword: getEnvTeacherPassword().length >= 6,
  });
});

// 2. One-time first-run Admin setup (locked once claimed or when ADMIN_INITIAL_PASSWORD is set)
apiApp.post('/api/auth/bootstrap-admin', (req, res) => {
  if (isAdminClaimed()) {
    return res.status(409).json({
      error: 'Tài khoản Quản trị hệ thống đã được khởi tạo. Vui lòng đăng nhập bằng tài khoản và mật khẩu.',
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
    return res.status(400).json({ error: 'Mật khẩu Quản trị hệ thống phải có tối thiểu 8 ký tự.' });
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

  accounts.set(id, adminAcc);
  saveAccountsToDisk();

  const token = signSessionToken(adminAcc);
  return res.status(201).json({
    token,
    user: sanitizePublicAccount(adminAcc),
  });
});

// 3. Role + Username/Password Login
apiApp.post('/api/auth/login', (req, res) => {
  const body = (req.body ?? {}) as {
    role?: unknown;
    username?: unknown;
    password?: unknown;
  };

  const requestedRole = typeof body.role === 'string' ? (body.role as LoginRoleGroup | UserRole) : null;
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
    let envAdmin = findAccountByLogin('admin');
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
      accounts.set(envAdmin.id, envAdmin);
      saveAccountsToDisk();
    }
    const token = signSessionToken(envAdmin);
    return res.json({ token, user: sanitizePublicAccount(envAdmin) });
  }

  const acc = findAccountByLogin(rawUsername);
  if (!acc) {
    return res.status(401).json({ error: 'Tài khoản không tồn tại hoặc chưa được Quản trị hệ thống tạo.' });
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
    return res.status(403).json({ error: 'Tài khoản đã bị tạm khóa. Vui lòng liên hệ Quản trị hệ thống.' });
  }
  if (!verifyPassword(password, acc.passwordHash)) {
    return res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu.' });
  }

  const token = signSessionToken(acc);
  return res.json({ token, user: sanitizePublicAccount(acc) });
});

// 4. Current session user
apiApp.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ user: sanitizePublicAccount(req.authAccount!) });
});

// 5. User changes their own password (first login or voluntary)
apiApp.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = (req.body ?? {}) as { newPassword?: unknown };
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' });
  }

  const acc = req.authAccount!;
  if (acc.passwordHash && verifyPassword(newPassword, acc.passwordHash)) {
    return res.status(400).json({
      error: 'Mật khẩu mới phải khác mật khẩu tạm thời ban đầu.',
    });
  }

  acc.passwordHash = hashPassword(newPassword);
  acc.mustChangePassword = false;
  acc.updatedAt = new Date().toISOString();
  accounts.set(acc.id, acc);
  saveAccountsToDisk();

  return res.json({ user: sanitizePublicAccount(acc) });
});

// 6. Admin: list all created user accounts (NEVER includes password hashes)
apiApp.get('/api/auth/users', requireAuth, requireAdmin, (_req, res) => {
  ensureAccountsLoaded();
  const list = Array.from(accounts.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(sanitizePublicAccount);
  return res.json({ users: list });
});

// 7. Admin: create or update user account
apiApp.post('/api/auth/users', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  ensureAccountsLoaded();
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
  const existing = existingId ? accounts.get(existingId) : undefined;
  const isCreate = !existing;

  const username = normalizeUsername(
    clampStr(body.username, 80) || existing?.username || clampStr(body.email, 80).split('@')[0] || '',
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
  for (const acc of accounts.values()) {
    if (acc.username.toLowerCase() === username.toLowerCase() && acc.id !== existing?.id) {
      return res.status(409).json({ error: `Tên tài khoản "${username}" đã tồn tại.` });
    }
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
    const rawInitialPassword = typeof body.initialPassword === 'string' ? body.initialPassword : '';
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
    accounts.set(id, created);
    saveAccountsToDisk();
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
  accounts.set(updated.id, updated);
  saveAccountsToDisk();
  return res.json({ user: sanitizePublicAccount(updated) });
});

// 8. Admin: reset user password (sets new hashed temporary password + mustChangePassword = true)
apiApp.post('/api/auth/users/:id/reset-password', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  ensureAccountsLoaded();
  const id = req.params.id;
  const target = accounts.get(id);
  if (!target) {
    return res.status(404).json({ error: 'Không tìm thấy tài khoản cần cấp lại mật khẩu.' });
  }
  const body = (req.body ?? {}) as { newTemporaryPassword?: unknown };
  const tempPassword = typeof body.newTemporaryPassword === 'string' ? body.newTemporaryPassword : '';
  if (tempPassword.length < 6) {
    return res.status(400).json({ error: 'Mật khẩu cấp lại phải có tối thiểu 6 ký tự.' });
  }

  const now = new Date().toISOString();
  target.passwordHash = hashPassword(tempPassword);
  target.mustChangePassword = true;
  target.passwordResetAt = now;
  target.updatedAt = now;
  accounts.set(target.id, target);
  saveAccountsToDisk();

  return res.json({ user: sanitizePublicAccount(target) });
});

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

const ALLOWED_COLLECTIONS: ReadonlySet<DataCollectionName> = new Set<DataCollectionName>([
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
]);

const ADMIN_ONLY_COLLECTIONS: ReadonlySet<DataCollectionName> = new Set<DataCollectionName>([
  'schoolYears',
  'classes',
  'teachers',
  'violationCodes',
]);

interface ServerDatastore {
  initialized: boolean;
  version: number;
  updatedAt: string;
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
let datastoreLoaded = false;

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
  datastoreLoaded = true;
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

function ensureDatastoreLoaded(): void {
  if (!datastoreLoaded) {
    loadDatastoreFromDisk();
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

loadDatastoreFromDisk();

function getLinkedParentStudentIds(acc: ServerAccount): Set<string> {
  const ids = new Set<string>(acc.studentIds ?? []);
  for (const s of datastore.students) {
    if (s.parentUserId === acc.uid && typeof s.id === 'string') {
      ids.add(s.id);
    }
  }
  return ids;
}

function getScopedDatastoreForUser(acc: ServerAccount) {
  if (acc.role === 'ADMIN' || acc.role === 'BGH') {
    return {
      schoolYears: datastore.schoolYears,
      classes: datastore.classes,
      teachers: datastore.teachers,
      students: datastore.students,
      violationCodes: datastore.violationCodes,
      violationRecords: datastore.violationRecords,
      alerts: datastore.alerts,
      notifications: datastore.notifications,
      interventions: datastore.interventions,
      commitments: datastore.commitments,
      auditLogs: datastore.auditLogs,
      settings: datastore.settings,
      tt22Evaluations: datastore.tt22Evaluations,
    };
  }

  if (isTeacherRole(acc.role)) {
    const canGvcn = hasGvcnPermission(acc);
    const canGvbm = hasGvbmPermission(acc);

    const homeroomClasses = canGvcn
      ? datastore.classes.filter((c) => c.id === acc.homeroomClassId || c.homeroomTeacherId === acc.uid)
      : [];
    const homeroomClassIds = new Set(homeroomClasses.map((c) => String(c.id || '')));

    const assigned = acc.assignedClassIds && acc.assignedClassIds.length > 0 ? acc.assignedClassIds : null;
    const teachingClasses = canGvbm
      ? assigned
        ? datastore.classes.filter((c) => assigned.includes(String(c.id || '')))
        : datastore.classes
      : [];
    const teachingClassIds = new Set(teachingClasses.map((c) => String(c.id || '')));

    const combinedClassIds = new Set([...homeroomClassIds, ...teachingClassIds]);
    const visibleClasses = datastore.classes.filter((c) => combinedClassIds.has(String(c.id || '')));

    const homeroomStudents = canGvcn
      ? datastore.students.filter(
          (s) =>
            s.classId === acc.homeroomClassId ||
            s.homeroomTeacherId === acc.uid ||
            homeroomClassIds.has(String(s.classId || '')),
        )
      : [];
    const homeroomStudentIds = new Set(homeroomStudents.map((s) => String(s.id || '')));

    const visibleStudents = datastore.students.filter(
      (s) => homeroomStudentIds.has(String(s.id || '')) || combinedClassIds.has(String(s.classId || '')),
    );

    const scopedTt22: Record<string, Record<string, unknown>> = {};
    if (canGvcn) {
      Object.entries(datastore.tt22Evaluations).forEach(([k, val]) => {
        if (homeroomStudentIds.has(String(val?.studentId || ''))) {
          scopedTt22[k] = val;
        }
      });
    }

    return {
      schoolYears: datastore.schoolYears,
      classes: visibleClasses,
      teachers: datastore.teachers,
      students: visibleStudents,
      violationCodes: datastore.violationCodes,
      violationRecords: datastore.violationRecords.filter(
        (v) =>
          (canGvcn &&
            (homeroomStudentIds.has(String(v.studentId || '')) ||
              homeroomClassIds.has(String(v.classId || '')) ||
              v.homeroomTeacherId === acc.uid)) ||
          (canGvbm && (v.reporterId === acc.uid || teachingClassIds.has(String(v.classId || '')))),
      ),
      alerts: canGvcn
        ? datastore.alerts.filter((a) => homeroomStudentIds.has(String(a.studentId || '')))
        : [],
      notifications: datastore.notifications.filter(
        (n) =>
          n.recipientId === acc.uid ||
          (canGvcn && homeroomStudentIds.has(String(n.studentId || '')) && n.recipientRole === 'GVCN'),
      ),
      interventions: canGvcn
        ? datastore.interventions.filter((i) => homeroomStudentIds.has(String(i.studentId || '')))
        : [],
      commitments: canGvcn
        ? datastore.commitments.filter((c) => homeroomStudentIds.has(String(c.studentId || '')))
        : [],
      auditLogs: [],
      settings: datastore.settings,
      tt22Evaluations: scopedTt22,
    };
  }

  // PARENT: strictly scoped to own linked children only
  const childIds = getLinkedParentStudentIds(acc);
  const visibleStudents = datastore.students.filter((s) => childIds.has(String(s.id || '')));
  const classIds = new Set(visibleStudents.map((s) => String(s.classId || '')));
  const scopedTt22: Record<string, Record<string, unknown>> = {};
  Object.entries(datastore.tt22Evaluations).forEach(([k, val]) => {
    if (childIds.has(String(val?.studentId || ''))) {
      scopedTt22[k] = val;
    }
  });

  return {
    schoolYears: datastore.schoolYears,
    classes: datastore.classes.filter((c) => classIds.has(String(c.id || ''))),
    teachers: [],
    students: visibleStudents,
    violationCodes: datastore.violationCodes,
    violationRecords: datastore.violationRecords.filter((v) => childIds.has(String(v.studentId || ''))),
    alerts: datastore.alerts.filter((a) => childIds.has(String(a.studentId || ''))),
    notifications: datastore.notifications.filter(
      (n) =>
        n.recipientId === acc.uid ||
        (childIds.has(String(n.studentId || '')) && n.recipientRole === 'PARENT'),
    ),
    interventions: datastore.interventions.filter((i) => childIds.has(String(i.studentId || ''))),
    commitments: datastore.commitments.filter((c) => childIds.has(String(c.studentId || ''))),
    auditLogs: [],
    settings: datastore.settings,
    tt22Evaluations: scopedTt22,
  };
}

// 9. Get persisted datastore (RBAC-scoped)
apiApp.get('/api/data/state', requireAuth, (req: AuthenticatedRequest, res) => {
  ensureDatastoreLoaded();
  if (!datastore.initialized) {
    return res.json({
      initialized: false,
      version: 0,
      updatedAt: '',
      data: null,
    });
  }
  return res.json({
    initialized: true,
    version: datastore.version,
    updatedAt: datastore.updatedAt,
    data: getScopedDatastoreForUser(req.authAccount!),
  });
});

// 10. One-time datastore initialization (or Admin snapshot restore on serverless cold start)
apiApp.post('/api/data/bootstrap-seed', requireAuth, (req: AuthenticatedRequest, res) => {
  ensureDatastoreLoaded();
  const acc = req.authAccount!;
  if (acc.role === 'PARENT') {
    return res.status(403).json({ error: 'Không có quyền khởi tạo dữ liệu hệ thống.' });
  }

  const body = (req.body ?? {}) as {
    forceRestore?: boolean;
    data?: Partial<ServerDatastore>;
  };

  if (datastore.initialized && !(body.forceRestore && acc.role === 'ADMIN')) {
    return res.json({
      initialized: true,
      skipped: true,
      version: datastore.version,
      data: getScopedDatastoreForUser(acc),
    });
  }

  const incoming = stripUnsafeKeys(body.data ?? {});
  const now = new Date().toISOString();
  datastore = {
    initialized: true,
    version: Math.max(1, datastore.version + 1),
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

  saveDatastoreToDisk();
  return res.status(201).json({
    initialized: true,
    skipped: false,
    version: datastore.version,
    data: getScopedDatastoreForUser(acc),
  });
});

// 11. Upsert single item in a collection (strict RBAC + allowlist)
apiApp.put('/api/data/collections/:collection/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  ensureDatastoreLoaded();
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

  const payload = stripUnsafeKeys(rawBody as Record<string, unknown>);
  const list = datastore[col];
  const existingIdx = list.findIndex((item) => item.id === docId);
  const existing = existingIdx >= 0 ? list[existingIdx] : undefined;

  // Enforce collection-level & role-level authorization
  if (ADMIN_ONLY_COLLECTIONS.has(col) && acc.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Chỉ Quản trị hệ thống mới có quyền cập nhật danh mục này.' });
  }

  if (col === 'students') {
    if (acc.role !== 'ADMIN') {
      const isHomeroomUpdate =
        hasGvcnPermission(acc) &&
        existing &&
        (existing.classId === acc.homeroomClassId || existing.homeroomTeacherId === acc.uid);
      if (!isHomeroomUpdate) {
        return res.status(403).json({ error: 'Không có quyền chỉnh sửa hồ sơ học sinh.' });
      }
      const nextStatus = typeof payload.status === 'string' ? payload.status : existing.status;
      list[existingIdx] = { ...existing, status: nextStatus, updatedAt: new Date().toISOString() };
      datastore.initialized = true;
      datastore.version += 1;
      datastore.updatedAt = new Date().toISOString();
      saveDatastoreToDisk();
      return res.json({ ok: true, item: list[existingIdx], version: datastore.version });
    }
  }

  if (col === 'auditLogs') {
    if (existing) {
      return res.status(403).json({ error: 'Nhật ký kiểm soát (Audit Log) không được phép chỉnh sửa.' });
    }
    const cleanLog: Record<string, unknown> = {
      ...payload,
      id: docId,
      actorId: acc.uid,
      actorRole: acc.role,
      createdAt: typeof payload.createdAt === 'string' ? payload.createdAt : new Date().toISOString(),
    };
    list.unshift(cleanLog);
    if (list.length > 2000) list.length = 2000;
    datastore.initialized = true;
    datastore.version += 1;
    datastore.updatedAt = new Date().toISOString();
    saveDatastoreToDisk();
    return res.json({ ok: true, item: cleanLog, version: datastore.version });
  }

  if (acc.role === 'PARENT') {
    if (!existing) {
      return res.status(403).json({ error: 'Phụ huynh không có quyền tạo mới bản ghi này.' });
    }
    const childIds = getLinkedParentStudentIds(acc);
    const ownsRecord =
      childIds.has(String(existing.studentId || '')) || existing.recipientId === acc.uid;
    if (!ownsRecord) {
      return res.status(403).json({ error: 'Bạn chỉ có thể tương tác với thông tin của con mình.' });
    }

    const updated: Record<string, unknown> = { ...existing, updatedAt: new Date().toISOString() };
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
    datastore.initialized = true;
    datastore.version += 1;
    datastore.updatedAt = new Date().toISOString();
    saveDatastoreToDisk();
    return res.json({ ok: true, item: updated, version: datastore.version });
  }

  // Staff (ADMIN, BGH, GVCN, GVBM) upsert
  if (col === 'violationRecords' && existing && isTeacherRole(acc.role)) {
    const isOwnReport = existing.reporterId === acc.uid;
    const isHomeroomRecord =
      hasGvcnPermission(acc) &&
      (existing.classId === acc.homeroomClassId || existing.homeroomTeacherId === acc.uid);
    if (!isOwnReport && !isHomeroomRecord) {
      return res.status(403).json({
        error: 'Giáo viên chỉ có quyền chỉnh sửa lỗi thuộc lớp chủ nhiệm hoặc do chính mình ghi nhận.',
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

  datastore.initialized = true;
  datastore.version += 1;
  datastore.updatedAt = now;
  saveDatastoreToDisk();
  return res.json({ ok: true, item: nextItem, version: datastore.version });
});

// 12. Bulk upsert (e.g. Excel import of students or violation codes)
apiApp.post('/api/data/collections/:collection/bulk', requireAuth, (req: AuthenticatedRequest, res) => {
  ensureDatastoreLoaded();
  const col = req.params.collection as DataCollectionName;
  const acc = req.authAccount!;

  if (!ALLOWED_COLLECTIONS.has(col) || col === 'auditLogs') {
    return res.status(400).json({ error: 'Danh mục nhập hàng loạt không hợp lệ.' });
  }
  if (
    (ADMIN_ONLY_COLLECTIONS.has(col) || col === 'students') &&
    acc.role !== 'ADMIN'
  ) {
    return res.status(403).json({ error: 'Chỉ Quản trị hệ thống mới có quyền nhập hàng loạt danh mục này.' });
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

  const list = datastore[col];
  const now = new Date().toISOString();
  let count = 0;

  for (const rawItem of body.items) {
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

  datastore.initialized = true;
  datastore.version += 1;
  datastore.updatedAt = now;
  saveDatastoreToDisk();
  return res.json({ ok: true, count, version: datastore.version });
});

// 13. Admin: delete item from a collection (never auditLogs)
apiApp.delete('/api/data/collections/:collection/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  ensureDatastoreLoaded();
  const col = req.params.collection as DataCollectionName;
  const docId = String(req.params.id || '').trim();
  if (!ALLOWED_COLLECTIONS.has(col) || col === 'auditLogs') {
    return res.status(400).json({ error: 'Danh mục không hỗ trợ xóa.' });
  }
  if (!isValidDocId(docId)) {
    return res.status(400).json({ error: 'Mã bản ghi không hợp lệ.' });
  }
  const list = datastore[col];
  const beforeLen = list.length;
  datastore[col] = list.filter((x) => x.id !== docId);
  if (datastore[col].length !== beforeLen) {
    datastore.version += 1;
    datastore.updatedAt = new Date().toISOString();
    saveDatastoreToDisk();
  }
  return res.json({ ok: true, version: datastore.version });
});

// 14. Admin: update system settings
apiApp.put('/api/data/settings', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  ensureDatastoreLoaded();
  const raw = req.body;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return res.status(400).json({ error: 'Cấu hình hệ thống không hợp lệ.' });
  }
  const clean = stripUnsafeKeys(raw as Record<string, unknown>);
  const now = new Date().toISOString();
  datastore.settings = {
    ...(datastore.settings ?? {}),
    ...clean,
    id: 'default',
    monthlyBaseScore: 100,
    updatedAt: now,
    updatedBy: req.authAccount!.uid,
  };
  datastore.initialized = true;
  datastore.version += 1;
  datastore.updatedAt = now;
  saveDatastoreToDisk();
  return res.json({ ok: true, settings: datastore.settings, version: datastore.version });
});

// 15. Staff (ADMIN/BGH/GVCN): save TT22 evaluation
apiApp.put('/api/data/tt22/:key', requireAuth, (req: AuthenticatedRequest, res) => {
  ensureDatastoreLoaded();
  const acc = req.authAccount!;
  const canEditTt22 = acc.role === 'ADMIN' || acc.role === 'BGH' || hasGvcnPermission(acc);
  if (!canEditTt22) {
    return res.status(403).json({ error: 'Chỉ GVCN, BGH hoặc Quản trị mới có quyền đánh giá KQRL Thông tư 22.' });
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
  if (isTeacherRole(acc.role)) {
    const sid = String(clean.studentId || '');
    const stu = datastore.students.find((s) => String(s.id || '') === sid);
    const isOwnHomeroomStudent =
      stu && (stu.classId === acc.homeroomClassId || stu.homeroomTeacherId === acc.uid);
    if (!isOwnHomeroomStudent) {
      return res.status(403).json({ error: 'GVCN chỉ có quyền đánh giá Thông tư 22 cho học sinh lớp chủ nhiệm.' });
    }
  }
  const now = new Date().toISOString();
  datastore.tt22Evaluations[key] = {
    ...clean,
    id: key,
    updatedAt: now,
    updatedBy: acc.displayName || acc.username,
  };
  datastore.initialized = true;
  datastore.version += 1;
  datastore.updatedAt = now;
  saveDatastoreToDisk();
  return res.json({ ok: true, evaluation: datastore.tt22Evaluations[key], version: datastore.version });
});

// 16. Admin: persist monthly score cycle reset across all students
apiApp.post('/api/data/reset-month', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  ensureDatastoreLoaded();
  const body = (req.body ?? {}) as { monthKey?: unknown; studentScores?: Record<string, unknown> };
  const monthKey = clampStr(body.monthKey, 16);
  const scoresMap =
    body.studentScores && typeof body.studentScores === 'object' ? body.studentScores : {};
  const now = new Date().toISOString();

  datastore.students = datastore.students.map((s) => {
    const id = String(s.id || '');
    const rawScore = scoresMap[id];
    const curr =
      typeof rawScore === 'number' && Number.isFinite(rawScore)
        ? Math.max(0, Math.min(100, Math.round(rawScore)))
        : 100;
    const prevHist = Array.isArray(s.monthlyHistory) ? s.monthlyHistory : [];
    const nextHistory = monthKey
      ? [...prevHist, { month: monthKey, score: curr }].slice(-12)
      : prevHist;
    return {
      ...s,
      previousMonthScore: curr,
      monthlyHistory: nextHistory,
      updatedAt: now,
      updatedBy: req.authAccount!.uid,
    };
  });

  datastore.initialized = true;
  datastore.version += 1;
  datastore.updatedAt = now;
  saveDatastoreToDisk();
  return res.json({ ok: true, version: datastore.version });
});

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

apiApp.post('/api/ai/assist', requireAuth, async (req: AuthenticatedRequest, res) => {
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
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra khóa API trong Settings > Secrets.',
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
      contextData ? `Dữ liệu ngữ cảnh thực tế từ hệ thống EduBehavior 360:\n${contextData}` : '',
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
      return res.status(502).json({ error: 'Không nhận được phản hồi từ mô hình AI. Vui lòng thử lại.' });
    }

    return res.json({ text });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ AI.';
    console.error('[AI Assist Error]', message);
    return res.status(500).json({ error: `Không thể xử lý yêu cầu AI: ${message}` });
  }
});

apiApp.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Always return JSON errors instead of HTML error pages
apiApp.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'Lỗi xử lý máy chủ xác thực.';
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
