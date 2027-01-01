import fs from 'node:fs';
import JSZip from 'jszip';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertAdminConfigured, claimFirstRunAdmin } from '../server/auth.ts';
import {
  DependencyMissingError,
  DocumentProcessingError,
  InvalidPasswordError,
  protectPdfWithQpdf,
  unlockPdfWithQpdf,
} from '../server/converters.ts';
import { inspectZipSafety } from '../server/security.ts';
import { AD_SLOTS, canShowAd, isAdTestHost } from '../src/config/adsConfig.ts';
import { createSamplePdf } from '../src/lib/pdfEngine.ts';

describe('admin setup in production', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('refuses to start, and refuses first-run claims, without ADMIN_PASSWORD', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ADMIN_PASSWORD', '  ');
    expect(() => assertAdminConfigured()).toThrow(/ADMIN_PASSWORD/);
    expect(claimFirstRunAdmin('AttackerPassword!2026').ok).toBe(false);

    vi.stubEnv('ADMIN_PASSWORD', 'OwnerStrongPassword!2026');
    expect(() => assertAdminConfigured()).not.toThrow();
  });
});

describe('ZIP safety', () => {
  const build = (data: string, streamFiles: boolean) => {
    const zip = new JSZip();
    zip.file('word/document.xml', data);
    return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', streamFiles });
  };

  it('accepts normal archives with and without data descriptors', async () => {
    const text = Array.from({ length: 500 }, (_, i) => `row ${i * 7919}`).join('\n');
    expect(inspectZipSafety(await build(text, false)).safe).toBe(true);
    expect(inspectZipSafety(await build(text, true)).safe).toBe(true);
  });

  it('rejects a bomb whose local header hides its size in a data descriptor', async () => {
    const bomb = await build('0'.repeat(5_000_000), true);
    expect(bomb.readUInt32LE(22)).toBe(0);
    expect(inspectZipSafety(bomb)).toEqual({
      safe: false,
      reason: 'Archive compression ratio exceeds safe threshold.',
    });
  });

  it('rejects an archive with no central directory', () => {
    expect(inspectZipSafety(Buffer.from([0x50, 0x4b, 3, 4])).safe).toBe(false);
  });
});

describe('ads', () => {
  const ok = {
    enabled: true,
    consent: 'granted' as const,
    clientId: 'ca-pub-1234567890123456',
    slotId: '1234567890',
    pathname: '/merge-pdf',
  };

  it('shows only when enabled, consented, fully configured and on an allowed page', () => {
    expect(canShowAd(ok)).toBe(true);
    expect(canShowAd({ ...ok, consent: 'non_personalized' })).toBe(true);
    expect(canShowAd({ ...ok, enabled: false })).toBe(false);
    expect(canShowAd({ ...ok, consent: 'unset' })).toBe(false);
    expect(canShowAd({ ...ok, slotId: '' })).toBe(false);
    expect(canShowAd({ ...ok, slotId: 'XXXXXXXXXX' })).toBe(false);
    expect(canShowAd({ ...ok, pathname: '/edit-pdf' })).toBe(false);
  });

  it('uses AdSense test mode everywhere except the live domain', () => {
    const live = 'amchi.novesta.online';
    expect(isAdTestHost(live, live)).toBe(false);
    expect(isAdTestHost(`www.${live}`, live)).toBe(false);
    expect(isAdTestHost('localhost', live)).toBe(true);
    expect(isAdTestHost(`staging.${live}`, live)).toBe(true);
    expect(isAdTestHost(live, undefined)).toBe(true);
  });

  it('has no placeholder slots, and index.html never loads the ad script itself', () => {
    expect(Object.values(AD_SLOTS)).not.toContain('XXXXXXXXXX');
    expect(fs.readFileSync('index.html', 'utf8')).not.toContain('googlesyndication.com');
    expect(fs.readFileSync('src/components/AdBanner.tsx', 'utf8')).toContain('canShowAd(');
  });
});

// Needs qpdf: runs in the Docker image, reported as skipped where qpdf is missing.
describe('qpdf failures', () => {
  it('rejects bad input cleanly and never exposes the password', async (ctx) => {
    const secret = 'S3cret-Do-Not-Log';
    const corrupt = Buffer.from('%PDF-1.7\nthis-is-corrupt-garbage');
    const err = await protectPdfWithQpdf(corrupt, secret).catch((e: unknown) => e);
    if (err instanceof DependencyMissingError) return ctx.skip();
    expect(err).toBeInstanceOf(DocumentProcessingError);
    expect(String((err as Error).stack)).not.toContain(secret);

    const locked = await protectPdfWithQpdf(Buffer.from(await createSamplePdf('Lock')), 'right-password');
    await expect(protectPdfWithQpdf(locked, secret)).rejects.toBeInstanceOf(DocumentProcessingError);
    const wrong = await unlockPdfWithQpdf(locked, secret).catch((e: unknown) => e);
    expect(wrong).toBeInstanceOf(InvalidPasswordError);
    expect(String((wrong as Error).stack)).not.toContain(secret);
    expect((await unlockPdfWithQpdf(locked, 'right-password')).subarray(0, 5).toString()).toBe('%PDF-');
  });
});
