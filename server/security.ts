import { isIP } from 'node:net';
import crypto from 'node:crypto';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';

export type MagicKind = 'pdf' | 'png' | 'jpeg' | 'webp' | 'zip' | 'ole' | 'unknown';

export function detectFileMagic(buffer: Buffer): MagicKind {
  if (!buffer || buffer.length < 4) return 'unknown';

  // %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  // ZIP / OOXML / ODT: PK 03 04
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
  ) {
    return 'zip';
  }

  // Legacy MS Office OLE compound binary: D0 CF 11 E0 A1 B1 1A E1
  if (
    buffer.length >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0
  ) {
    return 'ole';
  }

  return 'unknown';
}

export function sanitizeDownloadFilename(rawName: string, fallbackExt: string): string {
  const base = path.basename(rawName || 'document');
  const withoutExt = base.replace(/\.[a-z0-9]{1,8}$/i, '');
  const cleaned = withoutExt
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  const safeExt = fallbackExt.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const stem = cleaned || 'document';
  const prefixed = stem.toLowerCase().startsWith('amchipdf-') ? stem : `amchipdf-${stem}`;
  return `${prefixed}.${safeExt}`;
}

export function resolveConfinedPath(baseDir: string, relativeName: string): string {
  const normalizedBase = path.resolve(baseDir);
  if (!relativeName || relativeName.includes('\0') || path.isAbsolute(relativeName)) {
    throw new Error('Invalid file path segment.');
  }
  const safeBaseName = path.basename(relativeName);
  const resolved = path.resolve(normalizedBase, safeBaseName);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    throw new Error('Path traversal attempt blocked.');
  }
  return resolved;
}

export function generateJobToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  return { token, tokenHash };
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function verifyTokenConstantTime(providedToken: string, expectedHashHex: string): boolean {
  if (!providedToken || !expectedHashHex) return false;
  const providedHash = Buffer.from(hashToken(providedToken), 'hex');
  const expectedHash = Buffer.from(expectedHashHex, 'hex');
  if (providedHash.length !== expectedHash.length) return false;
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

export function isValidUuidV4(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token.length >= 16 ? token : null;
  }
  const headerToken = req.headers['x-job-token'];
  if (typeof headerToken === 'string' && headerToken.trim().length >= 16) {
    return headerToken.trim();
  }
  return null;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

/**
 * The visitor's address for rate limits. Render is always behind Cloudflare, which sets
 * CF-Connecting-IP itself; req.ip there can be a proxy shared by many visitors.
 * Anywhere else a visitor could send that header, so it is ignored.
 */
export function getClientIp(req: Request): string {
  const cf = process.env.RENDER === 'true' ? req.headers['cf-connecting-ip'] : undefined;
  if (typeof cf === 'string' && isIP(cf)) return cf;
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  maxKeys?: number;
}) {
  const maxKeys = Math.max(100, options.maxKeys ?? 25_000);
  const buckets = new Map<string, RateBucket>();

  const sweep = () => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  };

  const timer = setInterval(sweep, Math.max(options.windowMs, 30_000));
  if (typeof timer.unref === 'function') timer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = getClientIp(req);
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      if (!existing && buckets.size >= maxKeys) {
        sweep();
        if (buckets.size >= maxKeys) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) buckets.delete(oldestKey);
        }
      }
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Limit', String(options.max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.max - 1)));
      return next();
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.max - existing.count)));
    if (existing.count > options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: 'Too many conversion requests. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: retryAfterSec,
      });
    }

    return next();
  };
}

/**
 * Lightweight ZIP central-directory guard to reject decompression bombs before parsing OOXML files.
 */
export function inspectZipSafety(
  buffer: Buffer,
  options: { maxEntries?: number; maxUncompressedBytes?: number; maxRatio?: number } = {}
): { safe: boolean; reason?: string } {
  const maxEntries = options.maxEntries ?? 2500;
  const maxUncompressed = options.maxUncompressedBytes ?? 150 * 1024 * 1024; // 150 MB
  const maxRatio = options.maxRatio ?? 100;

  // Local headers may carry zero sizes (data descriptors), so read the central directory.
  let eocd = buffer.length - 22;
  const stop = Math.max(0, buffer.length - 22 - 0xffff);
  while (eocd >= stop && buffer.readUInt32LE(eocd) !== 0x06054b50) eocd -= 1;
  if (eocd < stop) return { safe: false, reason: 'Archive directory is missing or damaged.' };

  const entries = buffer.readUInt16LE(eocd + 10);
  if (entries > maxEntries) return { safe: false, reason: 'Archive contains too many entries.' };

  let offset = buffer.readUInt32LE(eocd + 16);
  let totalUncompressed = 0;
  let totalCompressed = 0;

  for (let i = 0; i < entries; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) {
      return { safe: false, reason: 'Archive directory is missing or damaged.' };
    }
    totalCompressed += buffer.readUInt32LE(offset + 20);
    totalUncompressed += buffer.readUInt32LE(offset + 24);
    if (totalUncompressed > maxUncompressed) {
      return { safe: false, reason: 'Archive expands beyond allowed safety limit.' };
    }
    offset += 46 + buffer.readUInt16LE(offset + 28) + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
  }

  if (totalCompressed > 0 && totalUncompressed / totalCompressed > maxRatio) {
    return { safe: false, reason: 'Archive compression ratio exceeds safe threshold.' };
  }

  return { safe: true };
}

