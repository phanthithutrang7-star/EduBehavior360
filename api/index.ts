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
apiApp.use(express.json({ limit: '2mb' }));

// ============================================================================
// SECURE SERVER-SIDE AUTHENTICATION & ADMIN-CREATED ACCOUNTS
// ============================================================================
export type UserRole = 'ADMIN' | 'BGH' | 'GVCN' | 'GVBM' | 'PARENT';
const VALID_ROLES: UserRole[] = ['ADMIN', 'BGH', 'GVCN', 'GVBM', 'PARENT'];

interface ServerAccount {
  id: string;
  uid: string;
  username: string;
  displayName: string;
  email: string;
  role: UserRole;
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

const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'edubehavior360')
  : path.resolve(process.cwd(), '.data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');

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
  exp: number;
}

function signSessionToken(acc: ServerAccount): string {
  const payload: TokenPayload = {
    uid: acc.uid,
    username: acc.username,
    displayName: acc.displayName,
    role: acc.role,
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

  const role = typeof body.role === 'string' ? (body.role as UserRole) : null;
  const rawUsername = clampStr(body.username, 160);
  const password = typeof body.password === 'string' ? body.password : '';

  if (!role || !VALID_ROLES.includes(role)) {
    return res.status(400).json({ error: 'Vai trò đăng nhập không hợp lệ.' });
  }
  if (!rawUsername || !password) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.' });
  }

  // Support env-configured ADMIN_INITIAL_PASSWORD override for Admin role
  const envAdminPass = getEnvAdminPassword();
  if (role === 'ADMIN' && envAdminPass && rawUsername.toLowerCase() === 'admin') {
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
  if (acc.role !== role) {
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
  const role =
    typeof body.role === 'string' && VALID_ROLES.includes(body.role as UserRole)
      ? (body.role as UserRole)
      : null;
  const status = body.status === 'LOCKED' ? 'LOCKED' : 'ACTIVE';

  if (!username || username.length < 3) {
    return res.status(400).json({ error: 'Tên tài khoản (TK) phải có ít nhất 3 ký tự.' });
  }
  if (!displayName) {
    return res.status(400).json({ error: 'Vui lòng nhập họ tên hiển thị.' });
  }
  if (!role) {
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
      role,
      homeroomClassId: role === 'GVCN' ? homeroomClassId : undefined,
      assignedClassIds: role === 'GVBM' ? assignedClassIds : undefined,
      subject: role === 'GVBM' || role === 'GVCN' ? subject : undefined,
      studentIds: role === 'PARENT' ? studentIds : undefined,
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
    role,
    homeroomClassId: role === 'GVCN' ? homeroomClassId : undefined,
    assignedClassIds: role === 'GVBM' ? assignedClassIds : undefined,
    subject: role === 'GVBM' || role === 'GVCN' ? subject : undefined,
    studentIds: role === 'PARENT' ? studentIds : undefined,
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
