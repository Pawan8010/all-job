import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import JSZip from 'jszip';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../server.ts';
import { assertAdminConfigured, claimFirstRunAdmin } from '../server/auth.ts';
import {
  DependencyMissingError,
  DocumentProcessingError,
  InvalidPasswordError,
  compressPdfWithGhostscript,
  ocrPdfWithOcrmypdf,
  protectPdfWithQpdf,
  unlockPdfWithQpdf,
} from '../server/converters.ts';
import { getActiveProcessingCount, runWithConcurrencyLimit } from '../server/jobs.ts';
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

describe('conversion queue', () => {
  afterEach(() => vi.useRealTimers());
  const start = (count: number) => {
    const finish: Array<() => void> = [];
    const order: number[] = [];
    const results = Array.from({ length: count }, (_, i) =>
      runWithConcurrencyLimit(() => {
        order.push(i);
        return new Promise<number>((resolve) => finish.push(() => resolve(i)));
      }).catch((err: { code: string }) => err.code)
    );
    return { finish, order, results };
  };

  it('runs 3 at once, queues 12 in order and refuses the rest', async () => {
    const { finish, order, results } = start(16);
    expect(await results[15]).toBe('QUEUE_BUSY');
    expect(order).toEqual([0, 1, 2]);
    for (let i = 0; i < 15; i += 1) {
      expect(getActiveProcessingCount()).toBeLessThanOrEqual(3);
      finish[i]();
      await results[i];
      await new Promise((resolve) => setImmediate(resolve));
    }
    expect(order).toEqual(Array.from({ length: 15 }, (_, i) => i));
    expect(getActiveProcessingCount()).toBe(0);
  });

  it('stops waiting after 25 seconds and frees every slot', async () => {
    vi.useFakeTimers();
    const { finish, results } = start(4);
    await vi.advanceTimersByTimeAsync(25_000);
    expect(await results[3]).toBe('QUEUE_BUSY');
    finish.forEach((done) => done());
    await Promise.all(results);
    expect(getActiveProcessingCount()).toBe(0);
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
    const live = 'amchipdf.novesta.online';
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

// Need Ghostscript, OCRmyPDF and qpdf: run in the Docker image, skipped where they are missing.
describe('damaged and locked files', () => {
  const corrupt = Buffer.from('%PDF-1.7\nthis-is-corrupt-garbage');

  it('compress rejects a damaged PDF instead of returning a blank page', async (ctx) => {
    const err = await compressPdfWithGhostscript(corrupt, 'ebook').catch((e: unknown) => e);
    if (err instanceof DependencyMissingError) return ctx.skip();
    expect(err).toBeInstanceOf(DocumentProcessingError);
    const good = await compressPdfWithGhostscript(Buffer.from(await createSamplePdf('Good')), 'ebook');
    expect(good.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('OCR explains damaged and locked PDFs', async (ctx) => {
    const err = await ocrPdfWithOcrmypdf(corrupt).catch((e: unknown) => e);
    if (err instanceof DependencyMissingError) return ctx.skip();
    expect(err).toBeInstanceOf(DocumentProcessingError);
    const locked = await protectPdfWithQpdf(Buffer.from(await createSamplePdf('Lock')), 'right-password');
    await expect(ocrPdfWithOcrmypdf(locked)).rejects.toThrow(/password-protected/);
  }, 30_000);
});

// Needs at least one converter to be missing: skipped in the Docker image, which has them all.
describe('missing converters', () => {
  it('tells visitors the tool is unavailable without exposing server install details', async (ctx) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const server = createApp().listen(0, '127.0.0.1');
    try {
      await new Promise((resolve) => server.once('listening', resolve));
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const pdf = new Blob([new Uint8Array(await createSamplePdf('Missing'))], { type: 'application/pdf' });
      let missing = 0;
      for (const route of ['compress', 'protect', 'unlock', 'ocr']) {
        const form = new FormData();
        form.append('file', pdf, 'a.pdf');
        form.append('password', 'LongEnough!2026');
        const res = await fetch(`${base}/api/convert/${route}`, { method: 'POST', body: form });
        expect(res.status, route).not.toBe(404);
        if (res.status !== 503) continue;
        missing += 1;
        const body = await res.json();
        expect(Object.keys(body).sort(), route).toEqual(['code', 'error']);
        expect(body.error, route).toMatch(/temporarily unavailable/);
      }
      if (missing === 0) return ctx.skip();
      expect(log.mock.calls.flat().join(' ')).toContain('apt-get');
    } finally {
      log.mockRestore();
      server.close();
    }
  });
});

describe('Render deployment', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const req = (headers: Record<string, string>) => ({ headers, ip: '10.0.0.1', socket: {} }) as never;

  it('counts visitors by the Cloudflare address on Render only', async () => {
    const { getClientIp } = await import('../server/security');
    vi.stubEnv('RENDER', '');
    expect(getClientIp(req({ 'cf-connecting-ip': '203.0.113.7' }))).toBe('10.0.0.1');
    vi.stubEnv('RENDER', 'true');
    expect(getClientIp(req({ 'cf-connecting-ip': '203.0.113.7' }))).toBe('203.0.113.7');
    expect(getClientIp(req({ 'cf-connecting-ip': 'not an address' }))).toBe('10.0.0.1');
  });

  it('keeps secrets out of render.yaml', () => {
    const yaml = fs.readFileSync('render.yaml', 'utf8').replace(/\r/g, '');
    expect(yaml).toMatch(/ADMIN_PASSWORD\n\s+generateValue: true/);
    for (const key of ['GEMINI_API_KEY', 'GIPHY_API_KEY']) expect(yaml).toMatch(new RegExp(`${key}\\n\\s+sync: false`));
  });
});
