import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getConfig, saveConfig, appendAuditLog } from './configStore.ts';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

interface AdminSession {
  tokenHash: string;
  createdAt: number;
  expiresAt: number;
}

const sessions = new Map<string, AdminSession>();

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val, 'utf8').digest('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function isEnvPasswordConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}

/** In production the first visitor must never be able to claim the admin account. */
export function assertAdminConfigured(): void {
  if (process.env.NODE_ENV === 'production' && !isEnvPasswordConfigured()) {
    throw new Error('ADMIN_PASSWORD must be set in production. Refusing to start.');
  }
}

export function getAdminAuthStatus() {
  const envConfigured = isEnvPasswordConfigured();
  const claimed = Boolean(getConfig().adminCredentialHash);
  return {
    envConfigured,
    claimed,
    requiresSetup: !envConfigured && !claimed,
  };
}

export function verifyAdminPassword(password: string): boolean {
  if (!password) return false;
  // Configured process.env password ALWAYS overrides any claimed fallback hash
  if (isEnvPasswordConfigured()) {
    const a = Buffer.from(sha256(password), 'hex');
    const b = Buffer.from(sha256(process.env.ADMIN_PASSWORD!.trim()), 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const stored = getConfig().adminCredentialHash;
  if (!stored) return false;
  return verifyPasswordHash(password, stored);
}

export function claimFirstRunAdmin(password: string): { ok: true; token: string } | { ok: false; error: string } {
  if (isEnvPasswordConfigured()) {
    return { ok: false, error: 'ADMIN_PASSWORD is already configured via environment variables.' };
  }
  if (process.env.NODE_ENV === 'production') {
    return { ok: false, error: 'First-run setup is disabled in production. Set ADMIN_PASSWORD on the server.' };
  }
  const cfg = getConfig();
  if (cfg.adminCredentialHash) {
    return { ok: false, error: 'Admin password has already been claimed. Please sign in.' };
  }
  if (!password || password.length < 10) {
    return { ok: false, error: 'Choose a password with at least 10 characters.' };
  }

  cfg.adminCredentialHash = hashPassword(password);
  saveConfig(cfg);
  appendAuditLog('admin_claimed', 'Initial owner admin password claimed via first-run setup.');

  const token = issueAdminSession();
  return { ok: true, token };
}

export function issueAdminSession(): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const hash = sha256(token);
  const now = Date.now();
  sessions.set(hash, {
    tokenHash: hash,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  return token;
}

export function revokeAdminSession(token: string | null): void {
  if (!token) return;
  sessions.delete(sha256(token));
}

export function extractAdminToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const t = header.slice(7).trim();
    return t.length >= 24 ? t : null;
  }
  return null;
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractAdminToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Admin authentication required.', code: 'ADMIN_UNAUTHORIZED' });
  }
  const hash = sha256(token);
  const session = sessions.get(hash);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) sessions.delete(hash);
    return res.status(401).json({ error: 'Admin session expired or invalid.', code: 'ADMIN_SESSION_INVALID' });
  }

  // Same-origin / CSRF defense on mutating admin routes
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        const allowedRaw = process.env.AMCHIPDF_ALLOWED_ORIGINS || '';
        const allowed = allowedRaw.split(',').map((s) => s.trim()).filter(Boolean);
        if (originHost !== host && !allowed.includes(origin)) {
          return res.status(403).json({ error: 'Cross-origin admin mutation blocked.', code: 'CSRF_BLOCKED' });
        }
      } catch {
        return res.status(403).json({ error: 'Invalid Origin header.', code: 'CSRF_BLOCKED' });
      }
    }
  }

  return next();
}

const sessionSweep = setInterval(() => {
  const now = Date.now();
  for (const [k, s] of sessions.entries()) {
    if (s.expiresAt <= now) sessions.delete(k);
  }
}, 5 * 60_000);
if (typeof sessionSweep.unref === 'function') sessionSweep.unref();
