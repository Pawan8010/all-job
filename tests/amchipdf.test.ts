import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';
import {
  detectFileMagic,
  generateJobToken,
  inspectZipSafety,
  isValidUuidV4,
  resolveConfinedPath,
  sanitizeDownloadFilename,
  verifyTokenConstantTime,
} from '../server/security.ts';
import {
  applyAnnotationsToPdf,
  createSamplePdf,
  inspectPdf,
  mergePdfs,
  organizePdf,
  parsePageRanges,
  rotatePdf,
  splitPdf,
} from '../src/lib/pdfEngine.ts';
import {
  addPageNumbersPdf,
  addWatermarkPdf,
  cropPdf,
  csvTextToXlsxBlob,
  removePagesPdf,
  textToDocxBlob,
  textToPdf,
  xlsxBytesToCsv,
} from '../src/lib/pdfToolsExtra.ts';
import { hasPdfMagic, sanitizeClientFilename, sanitizeWinAnsi } from '../src/lib/files.ts';
import { TOOL_CATALOG } from '../src/data/catalog.ts';
import QRCode from 'qrcode';
import {
  computeLineDiff,
  flattenPdf,
  generateQrPdfBytes,
  htmlToPdfBytes,
  markdownToPdfBytes,
  readPdfMetadata,
  stripPdfMetadata,
  updatePdfMetadata,
} from '../src/lib/trendingEngine.ts';
import {
  analyzeTextStats,
  buildInvoicePdf,
  buildResumePdf,
  buildTemplateResumePdf,
  calculateInvoiceTotals,
  estimatePasswordEntropy,
  generatePassphrase,
  jsonArrayToCsv,
  sortJsonKeys,
} from '../src/lib/globalPdfBuilders.ts';
import {
  evaluateAtsReadiness,
  RESUME_STARTER_PROFILES,
  RESUME_TEMPLATES,
} from '../src/lib/resumeTemplates.ts';
import {
  computeAspectFitSize,
  computeSavingsPercent,
  computeSheetLayout,
  convertPhysicalToPixels,
  convertPixelsToPhysical,
  formatBase64Output,
  IMAGE_RESIZE_PRESETS,
  inferImageMimeFromFile,
  KB_TARGET_PRESETS,
  mimeToExtension,
  PASSPORT_PRESETS,
} from '../src/lib/imageEngine.ts';
import { GUIDES } from '../src/data/guides.ts';
import { PRODUCT_PAGES } from '../src/data/productPages.ts';
import { suggestRoutesForPath } from '../src/components/ErrorPage.tsx';
import {
  evaluatePasswordStrength,
  mergeRecentToolLists,
  normalizePhoneE164,
} from '../src/components/FirebaseAuthContext.tsx';
import {
  AI_DIRECTORY_TOOLS,
  AI_TASK_RECOMMENDATIONS,
  AI_TOOL_BY_ID,
  CODING_CLI_COMPARISON,
  FRONTIER_CHAT_COMPARISON,
} from '../src/data/aiDirectory.ts';
import {
  localAskDocument,
  localResumeCoach,
  localRewriteText,
  localSummarize,
} from '../src/lib/localDocAnalyzer.ts';

async function readSitemapPaths(): Promise<string[]> {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const xml = await (await fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}/sitemap.xml`)).text();
    return [...xml.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((match) => match[1]);
  } finally {
    server.close();
  }
}

describe('AmchiPDF core PDF engine & extra utilities', () => {
  it('merges multiple PDFs into a combined document with accurate page count', async () => {
    const a = await createSamplePdf('Doc A');
    const b = await createSamplePdf('Doc B');
    const merged = await mergePdfs([
      { bytes: a, name: 'a.pdf' },
      { bytes: b, name: 'b.pdf' },
    ]);
    expect(hasPdfMagic(merged.bytes)).toBe(true);
    const meta = await inspectPdf(merged.bytes);
    expect(meta.pageCount).toBe(6);
  });

  it('parses valid page ranges and rejects out-of-range inputs', () => {
    expect(parsePageRanges('1-3, 5', 6)).toEqual([0, 1, 2, 4]);
    expect(parsePageRanges('3-1', 4)).toEqual([2, 1, 0]);
    expect(() => parsePageRanges('9', 3)).toThrow();
    expect(() => parsePageRanges('abc', 3)).toThrow();
  });

  it('splits PDFs into extracted PDF, individual ZIP, and range ZIP', async () => {
    const src = await createSamplePdf('Split Source');

    const single = await splitPdf(src, '1, 3', 'extract-single', 'report.pdf');
    expect(single.pageCount).toBe(2);
    expect(single.filename).toBe('amchipdf-report-extracted.pdf');
    const singleBytes = new Uint8Array(await single.blob.arrayBuffer());
    expect((await inspectPdf(singleBytes)).pageCount).toBe(2);

    const individual = await splitPdf(src, '1-2', 'individual-zip', 'report.pdf');
    expect(individual.outputCount).toBe(2);
    expect(individual.filename.endsWith('.zip')).toBe(true);
    const zipBytes = new Uint8Array(await individual.blob.arrayBuffer());
    expect(zipBytes[0]).toBe(0x50);
    expect(zipBytes[1]).toBe(0x4b);

    const ranged = await splitPdf(src, '1-2, 3', 'ranges-zip', 'report.pdf');
    expect(ranged.outputCount).toBe(2);
    expect(ranged.pageCount).toBe(3);
  });

  it('rotates, crops, removes pages, numbers pages, and adds watermarks', async () => {
    const src = await createSamplePdf('Transform Source');

    const rotated = await rotatePdf(src, { 0: 90, 1: 180, 2: -90 });
    const rotMeta = await inspectPdf(rotated);
    expect(rotMeta.pages[0].rotation).toBe(90);
    expect(rotMeta.pages[1].rotation).toBe(180);
    expect(rotMeta.pages[2].rotation).toBe(270);

    const cropped = await cropPdf(src, { top: 20, right: 20, bottom: 20, left: 20 });
    const origMeta = await inspectPdf(src);
    const cropMeta = await inspectPdf(cropped);
    expect(cropMeta.pages[0].widthPt).toBeLessThan(origMeta.pages[0].widthPt);
    expect(cropMeta.pages[0].heightPt).toBeLessThan(origMeta.pages[0].heightPt);

    const trimmed = await removePagesPdf(src, '2');
    expect(trimmed.remainingCount).toBe(2);
    await expect(removePagesPdf(src, '1-3')).rejects.toThrow();

    const numbered = await addPageNumbersPdf(src, {
      position: 'bottom-center',
      startAt: 1,
      format: 'page-of-total',
      fontSize: 10,
    });
    expect(numbered.byteLength).toBeGreaterThan(src.byteLength);

    const watermarked = await addWatermarkPdf(src, {
      text: 'DRAFT COPY',
      opacity: 0.25,
      fontSize: 36,
      angle: -35,
      colorHex: '#C23824',
    });
    expect(watermarked.byteLength).toBeGreaterThan(src.byteLength);
  });

  it('organizes pages with reorder, duplicate, blank page, and rotation', async () => {
    const src = await createSamplePdf('Organize Source');
    const out = await organizePdf(src, [
      { uid: '1', kind: 'source', sourcePageIndex: 2, label: 'P3', rotation: 0, widthPt: 595, heightPt: 842 },
      { uid: '2', kind: 'blank', sourcePageIndex: -1, label: 'Blank', rotation: 0, widthPt: 595, heightPt: 842 },
      { uid: '3', kind: 'source', sourcePageIndex: 0, label: 'P1', rotation: 90, widthPt: 595, heightPt: 842 },
      { uid: '4', kind: 'source', sourcePageIndex: 0, label: 'P1 copy', rotation: 0, widthPt: 595, heightPt: 842 },
    ]);
    const meta = await inspectPdf(out.bytes);
    expect(meta.pageCount).toBe(4);
    expect(meta.pages[2].rotation).toBe(90);
  });

  it('burns text, highlight, underline, strike, rect, circle, arrow, and freehand annotations', async () => {
    const src = await createSamplePdf('Editor Source');
    const edited = await applyAnnotationsToPdf(src, [
      {
        id: 't1',
        pageIndex: 0,
        kind: 'text',
        x: 0.1,
        y: 0.1,
        text: 'AmchiPDF Approved',
        font: 'TimesRoman',
        align: 'center',
        fontSize: 16,
        color: '#c23824',
      },
      { id: 'h1', pageIndex: 0, kind: 'highlight', x: 0.1, y: 0.2, width: 0.35, height: 0.05, color: '#eab308', opacity: 0.3 },
      { id: 'u1', pageIndex: 0, kind: 'underline', x: 0.1, y: 0.3, width: 0.3, height: 0.02, color: '#2563EB' },
      { id: 's1', pageIndex: 0, kind: 'strike', x: 0.1, y: 0.36, width: 0.3, height: 0.02, color: '#C23824' },
      { id: 'r1', pageIndex: 1, kind: 'rect', x: 0.2, y: 0.25, width: 0.4, height: 0.15, color: '#1d4ed8', strokeWidth: 2 },
      { id: 'c1', pageIndex: 1, kind: 'circle', x: 0.2, y: 0.5, width: 0.25, height: 0.12, color: '#15803D', strokeWidth: 2 },
      { id: 'a1', pageIndex: 1, kind: 'arrow', x: 0.1, y: 0.7, width: 0.3, height: 0.08, color: '#C23824', strokeWidth: 2 },
      {
        id: 'd1',
        pageIndex: 2,
        kind: 'draw',
        x: 0.1,
        y: 0.1,
        points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.15 }, { x: 0.3, y: 0.12 }],
        color: '#141413',
        strokeWidth: 2.5,
      },
    ]);
    expect(hasPdfMagic(edited)).toBe(true);
    expect(edited.byteLength).toBeGreaterThan(src.byteLength);
  });

  it('generates genuine PDF, DOCX, and round-trips CSV <-> Excel XLSX', async () => {
    const pdfBytes = await textToPdf('AmchiWord Test', 'Line one of exported PDF content.\n\nSecond paragraph.');
    expect(hasPdfMagic(pdfBytes)).toBe(true);
    expect((await inspectPdf(pdfBytes)).pageCount).toBe(1);

    const docxBlob = await textToDocxBlob('Notes', 'Hello AmchiWord DOCX export.');
    const docxBytes = new Uint8Array(await docxBlob.arrayBuffer());
    expect(docxBytes[0]).toBe(0x50);
    expect(docxBytes[1]).toBe(0x4b);

    const xlsxBlob = csvTextToXlsxBlob('Name,Role\nAsha,Engineer\nRohan,Designer', 'Team');
    const xlsxBytes = new Uint8Array(await xlsxBlob.arrayBuffer());
    expect(xlsxBytes[0]).toBe(0x50);
    const { csv, sheetName } = xlsxBytesToCsv(xlsxBytes);
    expect(sheetName).toBe('Team');
    expect(csv).toContain('Asha,Engineer');
    expect(csv).toContain('Rohan,Designer');
  });

  it('sanitizes download filenames with consistent AmchiPDF branding', () => {
    expect(sanitizeClientFilename('../../Evil Report!.pdf', 'pdf')).toBe('amchipdf-Evil-Report.pdf');
    expect(sanitizeDownloadFilename('invoice_2026.pdf', 'docx')).toBe('amchipdf-invoice_2026.docx');
    expect(sanitizeDownloadFilename('amchipdf-ready.pdf', 'pdf')).toBe('amchipdf-ready.pdf');
  });
});

describe('AmchiPDF security utilities', () => {
  it('validates file magic bytes accurately', () => {
    expect(detectFileMagic(Buffer.from('%PDF-1.7\n'))).toBe('pdf');
    expect(detectFileMagic(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png');
    expect(detectFileMagic(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(detectFileMagic(Buffer.from([0x50, 0x4b, 0x03, 0x04]))).toBe('zip');
    expect(detectFileMagic(Buffer.from('<html><script>alert(1)</script></html>'))).toBe('unknown');
  });

  it('rejects ZIP bombs with extreme compression ratios or excessive uncompressed bytes', () => {
    const header = Buffer.alloc(34);
    header.writeUInt32LE(0x04034b50, 0); // local file header
    header.writeUInt32LE(100, 18); // compressed size: 100 B
    header.writeUInt32LE(50_000_000, 22); // uncompressed size: 50 MB (500,000x ratio)
    header.writeUInt16LE(4, 26); // filename length
    header.writeUInt16LE(0, 28); // extra length
    const result = inspectZipSafety(header);
    expect(result.safe).toBe(false);
  });

  it('blocks path traversal attempts inside confined base directories', () => {
    const base = '/tmp/amchipdf-test-root';
    expect(resolveConfinedPath(base, 'safe.bin')).toBe(path.resolve(base, 'safe.bin'));
    expect(resolveConfinedPath(base, '../../etc/passwd')).toBe(path.resolve(base, 'passwd'));
    expect(() => resolveConfinedPath(base, '/etc/passwd')).toThrow();
    expect(() => resolveConfinedPath(base, 'bad\0name.pdf')).toThrow();
  });

  it('verifies CSPRNG job tokens in constant time', () => {
    const { token, tokenHash } = generateJobToken();
    expect(verifyTokenConstantTime(token, tokenHash)).toBe(true);
    expect(verifyTokenConstantTime('wrong-token', tokenHash)).toBe(false);
    expect(isValidUuidV4('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isValidUuidV4('../bad-id')).toBe(false);
  });
});

describe('AmchiPDF Express API, SEO endpoints, access control & admin console', () => {
  let server: http.Server;
  let baseUrl: string;
  const configPath = path.resolve(process.cwd(), 'data', 'amchi-config.json');
  let priorConfig: string | null = null;
  let priorAdminEnv: string | undefined;

  beforeAll(async () => {
    priorAdminEnv = process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD;
    if (fs.existsSync(configPath)) {
      priorConfig = fs.readFileSync(configPath, 'utf8');
      fs.unlinkSync(configPath);
    }

    const app = createApp();
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Server failed to bind');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (priorAdminEnv !== undefined) {
      process.env.ADMIN_PASSWORD = priorAdminEnv;
    }
    if (priorConfig !== null) {
      fs.mkdirSync(path.dirname(configPath), { recursive: true });
      fs.writeFileSync(configPath, priorConfig, 'utf8');
    } else if (fs.existsSync(configPath)) {
      fs.unlinkSync(configPath);
    }
  });

  it('serves health, capabilities, robots.txt, sitemap.xml, and 404 ads.txt when unconfigured', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const health = await healthRes.json();
    expect(health.service).toBe('AmchiPDF');
    expect(health.ok).toBe(true);

    const capsRes = await fetch(`${baseUrl}/api/capabilities`);
    expect(capsRes.status).toBe(200);
    const caps = await capsRes.json();
    expect(caps.pdfToDocx.available).toBe(true);
    expect(caps.pdfToExcel.available).toBe(true);
    expect(caps.pdfToPptx.available).toBe(true);
    expect(typeof caps.qpdf.available).toBe('boolean');
    expect(typeof caps.ocrmypdf.available).toBe('boolean');

    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    expect(robotsRes.status).toBe(200);
    expect(await robotsRes.text()).toContain('Disallow: /admin');

    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    expect(sitemapRes.status).toBe(200);
    const xml = await sitemapRes.text();
    expect(xml).toContain('https://amchipdf.novesta.online/');
    expect(xml).toContain('/word-editor');
    expect(xml).toContain('/tools');
    expect(xml).toContain('/ai-summarizer');

    const adsRes = await fetch(`${baseUrl}/ads.txt`);
    expect(adsRes.status).toBe(404);
  });

  it('rejects spoofed PDF files with HTTP 415', async () => {
    const form = new FormData();
    form.append('file', new Blob(['<script>alert(1)</script>'], { type: 'application/pdf' }), 'fake.pdf');
    const res = await fetch(`${baseUrl}/api/convert/pdf-to-docx`, { method: 'POST', body: form });
    expect(res.status).toBe(415);
  });

  it('exposes AI status metadata and validates summarize payloads', async () => {
    const statusRes = await fetch(`${baseUrl}/api/ai/status`);
    expect(statusRes.status).toBe(200);
    const status = await statusRes.json();
    expect(typeof status.available).toBe('boolean');
    expect(status.model).toBe('gemini-3.5-flash-lite');

    const badRes = await fetch(`${baseUrl}/api/ai/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'tiny' }),
    });
    expect([400, 503]).toContain(badRes.status);
  });

  it('converts a real PDF to DOCX, Excel XLSX, and PowerPoint PPTX with bearer download protection', async () => {
    const samplePdf = await createSamplePdf('API Test Document');

    // PDF -> DOCX
    const docxForm = new FormData();
    docxForm.append('file', new Blob([samplePdf as BlobPart], { type: 'application/pdf' }), 'contract.pdf');
    const createRes = await fetch(`${baseUrl}/api/convert/pdf-to-docx`, { method: 'POST', body: docxForm });
    expect(createRes.status).toBe(201);
    const job = await createRes.json();
    expect(job.outputFilename).toBe('amchipdf-contract.docx');
    expect(job.pageCount).toBe(3);

    expect((await fetch(`${baseUrl}${job.downloadUrl}`)).status).toBe(401);
    expect(
      (await fetch(`${baseUrl}${job.downloadUrl}`, { headers: { Authorization: 'Bearer invalid-token-value-123456' } })).status
    ).toBe(401);
    expect((await fetch(`${baseUrl}/api/jobs/${job.jobId}`, { method: 'DELETE' })).status).toBe(401);

    const okRes = await fetch(`${baseUrl}${job.downloadUrl}`, {
      headers: { Authorization: `Bearer ${job.accessToken}` },
    });
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('x-content-type-options')).toBe('nosniff');
    const docxBytes = new Uint8Array(await okRes.arrayBuffer());
    expect(docxBytes[0]).toBe(0x50);
    expect(docxBytes[1]).toBe(0x4b);

    expect(
      (await fetch(`${baseUrl}/api/jobs/${job.jobId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${job.accessToken}` },
      })).status
    ).toBe(200);
    expect(
      (await fetch(`${baseUrl}${job.downloadUrl}`, {
        headers: { Authorization: `Bearer ${job.accessToken}` },
      })).status
    ).toBe(404);

    // PDF -> Excel
    const xlForm = new FormData();
    xlForm.append('file', new Blob([samplePdf as BlobPart], { type: 'application/pdf' }), 'ledger.pdf');
    const xlRes = await fetch(`${baseUrl}/api/convert/pdf-to-excel`, { method: 'POST', body: xlForm });
    expect(xlRes.status).toBe(201);
    const xlJob = await xlRes.json();
    expect(xlJob.outputFilename).toBe('amchipdf-ledger.xlsx');
    const xlDl = await fetch(`${baseUrl}${xlJob.downloadUrl}`, {
      headers: { Authorization: `Bearer ${xlJob.accessToken}` },
    });
    expect(xlDl.status).toBe(200);
    const xlBytes = new Uint8Array(await xlDl.arrayBuffer());
    expect(xlBytes[0]).toBe(0x50);
    await fetch(`${baseUrl}/api/jobs/${xlJob.jobId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${xlJob.accessToken}` },
    });

    // PDF -> PPTX
    const pptForm = new FormData();
    pptForm.append('file', new Blob([samplePdf as BlobPart], { type: 'application/pdf' }), 'deck.pdf');
    const pptRes = await fetch(`${baseUrl}/api/convert/pdf-to-pptx`, { method: 'POST', body: pptForm });
    expect(pptRes.status).toBe(201);
    const pptJob = await pptRes.json();
    expect(pptJob.outputFilename).toBe('amchipdf-deck.pptx');
    const pptDl = await fetch(`${baseUrl}${pptJob.downloadUrl}`, {
      headers: { Authorization: `Bearer ${pptJob.accessToken}` },
    });
    expect(pptDl.status).toBe(200);
    const pptBytes = new Uint8Array(await pptDl.arrayBuffer());
    expect(pptBytes[0]).toBe(0x50);
    await fetch(`${baseUrl}/api/jobs/${pptJob.jobId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${pptJob.accessToken}` },
    });
  });

  it('compresses with Ghostscript when available and returns honest 503 when optional binaries are missing', async () => {
    const samplePdf = await createSamplePdf('Binary Check');

    const compForm = new FormData();
    compForm.append('file', new Blob([samplePdf as BlobPart], { type: 'application/pdf' }), 'big.pdf');
    compForm.append('quality', 'ebook');
    const compRes = await fetch(`${baseUrl}/api/convert/compress`, { method: 'POST', body: compForm });
    expect([201, 503]).toContain(compRes.status);
    if (compRes.status === 201) {
      const job = await compRes.json();
      await fetch(`${baseUrl}/api/jobs/${job.jobId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${job.accessToken}` },
      });
    }

    const ocrForm = new FormData();
    ocrForm.append('file', new Blob([samplePdf as BlobPart], { type: 'application/pdf' }), 'scan.pdf');
    const ocrRes = await fetch(`${baseUrl}/api/convert/ocr`, { method: 'POST', body: ocrForm });
    expect([201, 503]).toContain(ocrRes.status);

    const protectForm = new FormData();
    protectForm.append('file', new Blob([samplePdf as BlobPart], { type: 'application/pdf' }), 'sec.pdf');
    protectForm.append('password', 'StrongPass123!');
    const protectRes = await fetch(`${baseUrl}/api/convert/protect`, { method: 'POST', body: protectForm });
    expect([201, 503]).toContain(protectRes.status);

    const unlockForm = new FormData();
    unlockForm.append('file', new Blob([samplePdf as BlobPart], { type: 'application/pdf' }), 'sec.pdf');
    unlockForm.append('password', 'StrongPass123!');
    const unlockRes = await fetch(`${baseUrl}/api/convert/unlock`, { method: 'POST', body: unlockForm });
    expect([201, 503]).toContain(unlockRes.status);

    const officeForm = new FormData();
    officeForm.append(
      'file',
      new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
      'sample.docx'
    );
    const officeRes = await fetch(`${baseUrl}/api/convert/office-to-pdf`, { method: 'POST', body: officeForm });
    // A 6-byte ZIP header with no archive directory is rejected before any converter runs
    expect(officeRes.status).toBe(400);
  });

  it('enforces owner-only admin first-run setup, login, CSRF Origin defense, config patch, and RPM math', async () => {
    const statusRes = await fetch(`${baseUrl}/api/admin/status`);
    expect(statusRes.status).toBe(200);
    const statusBody = await statusRes.json();
    expect(statusBody.requiresSetup).toBe(true);

    // Unauthenticated overview blocked
    expect((await fetch(`${baseUrl}/api/admin/overview`)).status).toBe(401);

    // Claim first-run password (min 10 chars)
    const shortRes = await fetch(`${baseUrl}/api/admin/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'short' }),
    });
    expect(shortRes.status).toBe(400);

    const setupRes = await fetch(`${baseUrl}/api/admin/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'OwnerStrongPassword!2026' }),
    });
    expect(setupRes.status).toBe(201);
    const { token } = await setupRes.json();
    expect(token).toBeTruthy();

    // Wrong password rejected
    const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'WrongPassword!' }),
    });
    expect(badLogin.status).toBe(401);

    // Cross-origin CSRF mutation blocked
    const csrfRes = await fetch(`${baseUrl}/api/admin/config`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        Origin: 'https://evil.example.com',
      },
      body: JSON.stringify({ branding: { siteName: 'Hijacked' } }),
    });
    expect(csrfRes.status).toBe(403);

    // Track 2 pageviews then log $10 verified revenue & $4 cost => Page RPM = $5000, profit = $6
    await fetch(`${baseUrl}/api/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'pageview', page: '/' }),
    });
    await fetch(`${baseUrl}/api/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'pageview', page: '/merge-pdf', toolId: 'merge-pdf' }),
    });

    const revRes = await fetch(`${baseUrl}/api/admin/revenue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind: 'revenue', period: '2026-12', amountUsd: 10, label: 'AdSense test', verified: true }),
    });
    expect(revRes.status).toBe(201);

    const costRes = await fetch(`${baseUrl}/api/admin/revenue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind: 'cost', period: '2026-12', amountUsd: 4, label: 'VPS test' }),
    });
    expect(costRes.status).toBe(201);

    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(overviewRes.status).toBe(200);
    const overview = await overviewRes.json();
    expect(overview.finance.totalRevenue).toBe(10);
    expect(overview.finance.verifiedRevenue).toBe(10);
    expect(overview.finance.totalCosts).toBe(4);
    expect(overview.finance.estimatedProfit).toBe(6);
    expect(overview.finance.pageRpm).toBe(5000);
  });
});

describe('AmchiPDF globally trending browser tools', () => {
  it('reads, updates, and strips PDF metadata cleanly', async () => {
    const sample = await createSamplePdf('Metadata Test');
    const updated = await updatePdfMetadata(sample, {
      title: 'Annual Global Report',
      author: 'Amchi Team',
      subject: 'Operations',
      keywords: 'pdf, global, report',
      creator: 'AmchiPDF',
      producer: 'AmchiPDF',
    });
    const info = await readPdfMetadata(updated);
    expect(info.title).toBe('Annual Global Report');
    expect(info.author).toBe('Amchi Team');
    expect(info.keywords).toContain('global');

    const stripped = await stripPdfMetadata(updated);
    const cleaned = await readPdfMetadata(stripped);
    expect(cleaned.title).toBe('');
    expect(cleaned.author).toBe('');
    expect(cleaned.subject).toBe('');
    expect(cleaned.keywords).toBe('');
  });

  it('flattens PDFs cleanly in vector form-field mode', async () => {
    const sample = await createSamplePdf('Flatten Test');
    const result = await flattenPdf(sample, 'forms');
    expect(hasPdfMagic(result.bytes)).toBe(true);
    expect(result.pageCount).toBeGreaterThan(0);
    expect(result.flattenedFields).toBe(0);
  });

  it('computes accurate LCS line-by-line diff for Compare PDF', () => {
    const diff = computeLineDiff(
      'Client: Meridian\nFee: $2,400\nNotice: 30 days',
      'Client: Meridian\nFee: $2,650\nNotice: 30 days\nPrivacy: Local'
    );
    expect(diff.same).toBe(2);
    expect(diff.removed).toBe(1);
    expect(diff.added).toBe(2);
  });

  it('generates real valid PDFs from Markdown, HTML, and QR Code PNGs', async () => {
    const mdPdf = await markdownToPdfBytes('# Launch Plan\n\n- Check desktop\n- Check mobile\n\n> Ready to ship.');
    expect(hasPdfMagic(mdPdf)).toBe(true);
    expect((await inspectPdf(mdPdf)).pageCount).toBe(1);

    const htmlPdf = await htmlToPdfBytes('<h1>Invoice #42</h1><p>Total: $1,200 USD</p><script>alert(1)</script>');
    expect(hasPdfMagic(htmlPdf)).toBe(true);
    expect((await inspectPdf(htmlPdf)).pageCount).toBe(1);

    const qrPng = await QRCode.toDataURL('https://amchipdf.novesta.online', { width: 256 });
    const qrPdf = await generateQrPdfBytes(qrPng, { caption: 'AmchiPDF', subtext: 'Free Tools' });
    expect(hasPdfMagic(qrPdf)).toBe(true);
    expect((await inspectPdf(qrPdf)).pageCount).toBe(1);
  });

  it('builds real Invoice and Resume PDFs with accurate totals and handles global utilities', async () => {
    const totals = calculateInvoiceTotals({
      items: [{ description: 'Design', quantity: 2, rate: 100 }],
      taxPercent: 10,
      discountAmount: 20,
    });
    expect(totals.subtotal).toBe(200);
    expect(totals.tax).toBe(18);
    expect(totals.total).toBe(198);

    const invBytes = await buildInvoicePdf({
      invoiceNumber: 'INV-1',
      issueDate: '2026-12-29',
      dueDate: '2027-01-12',
      currency: 'USD',
      fromName: 'Studio A',
      fromAddress: 'London',
      toName: 'Client B',
      toAddress: 'Tokyo',
      items: [{ description: 'Consulting', quantity: 3, rate: 150 }],
      taxPercent: 5,
      discountAmount: 0,
      notes: 'Thank you.',
    });
    expect(hasPdfMagic(invBytes)).toBe(true);
    expect((await inspectPdf(invBytes)).pageCount).toBe(1);

    const cvBytes = await buildResumePdf({
      fullName: 'Maya Patel',
      headline: 'Product Manager',
      contact: 'maya@example.com',
      summary: 'Experienced product leader.',
      experience: [{ role: 'Lead PM', company: 'Northbridge', period: '2023-2026', bullets: 'Shipped global tools' }],
      education: [{ degree: 'B.Sc. CS', school: 'Manchester', year: '2019' }],
      skills: 'Strategy, SEO, React',
    });
    expect(hasPdfMagic(cvBytes)).toBe(true);
    expect((await inspectPdf(cvBytes)).pageCount).toBe(1);

    const stats = analyzeTextStats('AmchiPDF builds fast tools. Fast tools help everyone worldwide!');
    expect(stats.words).toBe(9);
    expect(stats.sentences).toBe(2);
    expect(stats.topKeywords[0].word).toBe('fast');

    expect(estimatePasswordEntropy('a'.repeat(16), 64)).toBe(96);
    expect(Object.keys(sortJsonKeys({ z: 1, a: 2 }) as Record<string, number>)).toEqual(['a', 'z']);
  });

  it('builds valid PDFs for all 6 resume templates and scores ATS readiness', async () => {
    const baseProfile = RESUME_STARTER_PROFILES.pm.data;
    const atsFull = evaluateAtsReadiness(baseProfile);
    expect(atsFull.score).toBeGreaterThanOrEqual(80);
    expect(atsFull.checks.length).toBeGreaterThan(0);

    const atsBlank = evaluateAtsReadiness(RESUME_STARTER_PROFILES.blank.data);
    expect(atsBlank.score).toBeLessThan(atsFull.score);

    for (const tpl of RESUME_TEMPLATES) {
      const pdfBytes = await buildTemplateResumePdf({
        ...baseProfile,
        templateId: tpl.id,
      });
      expect(hasPdfMagic(pdfBytes)).toBe(true);
      const meta = await inspectPdf(pdfBytes);
      expect(meta.pageCount).toBeGreaterThanOrEqual(1);
    }
  });

  it('supports invoice shipping totals, memorable passphrases, and JSON-to-CSV export', () => {
    const totals = calculateInvoiceTotals({
      items: [{ description: 'Hardware Kit', quantity: 2, rate: 50 }],
      taxPercent: 10,
      discountAmount: 10,
      shippingAmount: 15,
    });
    expect(totals.subtotal).toBe(100);
    expect(totals.tax).toBe(9);
    expect(totals.shipping).toBe(15);
    expect(totals.total).toBe(114);

    const phrase = generatePassphrase({ wordCount: 5, separator: '-', capitalize: true, includeNumber: true });
    expect(phrase.split('-').length).toBeGreaterThanOrEqual(5);

    const csv = jsonArrayToCsv([
      { name: 'Alice', role: 'Lead, Design', score: 98 },
      { name: 'Bob', role: 'Engineer', score: 91 },
    ]);
    expect(csv).toContain('name,role,score');
    expect(csv).toContain('"Lead, Design"');
    expect(csv).toContain('Bob,Engineer,91');
  });
});

describe('AmchiPDF production QA regressions & full-suite integration checks', () => {
  it('maps every TOOL_CATALOG slug in src/App.tsx and server sitemap', async () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src', 'App.tsx'), 'utf8');
    const sitemap = await readSitemapPaths();
    expect(TOOL_CATALOG.length).toBeGreaterThanOrEqual(64);

    const missingInApp = TOOL_CATALOG.filter((t) => !appSource.includes(`'${t.slug}'`)).map((t) => t.slug);
    const missingInServer = TOOL_CATALOG.filter((t) => !sitemap.includes(t.slug)).map((t) => t.slug);

    expect(missingInApp).toEqual([]);
    expect(missingInServer).toEqual([]);
  });

  it('handles smart quotes, em-dashes, tabs, emojis, and non-Latin scripts without throwing in PDF exports', async () => {
    const tricky = '“Quoted” — dash\tbullet • ellipsis… हिन्दी 日本語 🚀';
    const cleaned = sanitizeWinAnsi(tricky);
    expect(cleaned).not.toContain('🚀');
    expect(cleaned).toContain('"Quoted"');

    const sample = await createSamplePdf('WinAnsi Check');
    const annotated = await applyAnnotationsToPdf(sample, [
      {
        id: 'ann-winansi',
        pageIndex: 0,
        kind: 'text',
        x: 0.1,
        y: 0.2,
        text: tricky,
        font: 'Helvetica',
        fontSize: 12,
        color: '#not-a-hex',
      },
    ]);
    expect(hasPdfMagic(annotated)).toBe(true);

    const watermarked = await addWatermarkPdf(sample, {
      text: tricky,
      opacity: 0.2,
      fontSize: 28,
      angle: -30,
      colorHex: 'invalid',
    });
    expect(hasPdfMagic(watermarked)).toBe(true);

    const plainPdf = await textToPdf(tricky, tricky);
    expect(hasPdfMagic(plainPdf)).toBe(true);
    expect((await inspectPdf(plainPdf)).pageCount).toBe(1);
  });

  it('paginates 25 invoice line items across multiple pages without dropping rows', async () => {
    const items = Array.from({ length: 25 }, (_, i) => ({
      description: `Line item #${i + 1} — deliverable milestone description`,
      quantity: 1,
      rate: 100,
    }));
    const invBytes = await buildInvoicePdf({
      invoiceNumber: 'INV-MULTI-25',
      issueDate: '2026-12-29',
      dueDate: '2027-01-28',
      currency: 'USD',
      fromName: 'Amchi Studio',
      fromAddress: '100 Market St\nSan Francisco',
      toName: 'Global Client',
      toAddress: '200 Bishopsgate\nLondon',
      items,
      taxPercent: 10,
      discountAmount: 0,
      notes: 'All 25 line items should appear across paginated pages.',
      paymentLink: 'https://amchipdf.novesta.online/pay/inv-25',
    });
    expect(hasPdfMagic(invBytes)).toBe(true);
    expect((await inspectPdf(invBytes)).pageCount).toBeGreaterThanOrEqual(2);
  });

  it('paginates very long code blocks and breaks oversized unbroken URLs in Markdown -> PDF', async () => {
    const longCode = Array.from({ length: 95 }, (_, i) => `const line_${i + 1} = ${i + 1};`).join('\n');
    const longUrl = `https://example.com/${'segment/'.repeat(30)}final-resource`;
    const mdBytes = await markdownToPdfBytes(`# Technical Spec\n\nLink: ${longUrl}\n\n\`\`\`ts\n${longCode}\n\`\`\`\n\nEnd of spec.`);
    expect(hasPdfMagic(mdBytes)).toBe(true);
    expect((await inspectPdf(mdBytes)).pageCount).toBeGreaterThanOrEqual(2);
  });

  it('paginates overflow multi-page resumes cleanly across templates', async () => {
    const manyExp = Array.from({ length: 10 }, (_, i) => ({
      role: `Senior Role ${i + 1}`,
      company: `Company ${i + 1}`,
      period: `20${15 + i}–20${16 + i}`,
      bullets:
        'Delivered measurable cross-functional product outcomes across web and mobile surfaces.\nImproved reliability, automated testing coverage, and global accessibility compliance.',
    }));
    for (const templateId of ['executive-sidebar', 'classic-ats'] as const) {
      const pdfBytes = await buildTemplateResumePdf({
        ...RESUME_STARTER_PROFILES.pm.data,
        templateId,
        experience: manyExp,
        awards: 'Winner Global Award 2024. '.repeat(25),
      });
      expect(hasPdfMagic(pdfBytes)).toBe(true);
      expect((await inspectPdf(pdfBytes)).pageCount).toBeGreaterThanOrEqual(2);
    }
  });

  it('sanitizes unsafe and >31-char Excel sheet names during CSV -> XLSX export', async () => {
    const blob = csvTextToXlsxBlob('Name,Amount\nMaya,420', 'Q1/2026: Sales*Report?VeryLongSheetNameOver31Chars');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const { sheetName, csv } = xlsxBytesToCsv(bytes);
    expect(sheetName.length).toBeLessThanOrEqual(31);
    expect(sheetName).not.toMatch(/[:\\/?*[\]]/);
    expect(csv).toContain('Maya,420');
  });

  it('returns 400 on malformed JSON, accepts .ods/.odp past extension filter, strips uppercase .PDF, and validates all AI endpoints', async () => {
    const app = createApp();
    const srv = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => srv.once('listening', resolve));
    const addr = srv.address();
    if (!addr || typeof addr === 'string') throw new Error('Server failed to bind');
    const url = `http://127.0.0.1:${addr.port}`;

    try {
      // Malformed JSON should return 400 (not 500)
      const badJsonRes = await fetch(`${url}/api/analytics/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{not-valid-json',
      });
      expect(badJsonRes.status).toBe(400);

      // .ods and .odp must NOT fail with UNSUPPORTED_EXTENSION
      for (const ext of ['.ods', '.odp']) {
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])]), `deck${ext}`);
        const res = await fetch(`${url}/api/convert/office-to-pdf`, { method: 'POST', body: form });
        const body = await res.json().catch(() => ({}));
        expect(body.code).not.toBe('UNSUPPORTED_EXTENSION');
      }

      // Uppercase .PDF filename stripped cleanly on pdf-to-docx
      const sample = await createSamplePdf('Uppercase Extension');
      const upperForm = new FormData();
      upperForm.append('file', new Blob([sample as BlobPart], { type: 'application/pdf' }), 'REPORT.PDF');
      const upperRes = await fetch(`${url}/api/convert/pdf-to-docx`, { method: 'POST', body: upperForm });
      expect(upperRes.status).toBe(201);
      const upperJob = await upperRes.json();
      expect(upperJob.outputFilename).toBe('amchipdf-REPORT.docx');
      await fetch(`${url}/api/jobs/${upperJob.jobId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${upperJob.accessToken}` },
      });

      // Null byte password rejected cleanly (400 or 503 if checked before/after binary)
      const nullPwdForm = new FormData();
      nullPwdForm.append('file', new Blob([sample as BlobPart], { type: 'application/pdf' }), 'test.pdf');
      nullPwdForm.append('password', 'bad\0pass');
      const nullPwdRes = await fetch(`${url}/api/convert/protect`, { method: 'POST', body: nullPwdForm });
      expect(nullPwdRes.status).toBe(400);

      // All 5 AI endpoints reject empty/invalid payloads with 400 or 503 (never 404/500)
      for (const endpoint of ['/summarize', '/ask', '/rewrite', '/resume-assist', '/translate']) {
        const aiRes = await fetch(`${url}/api/ai${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        expect([400, 503]).toContain(aiRes.status);
      }
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });
});

describe('AmchiImage Studio pure image engine helpers', () => {
  it('exposes populated KB target, resize, and passport presets', () => {
    expect(KB_TARGET_PRESETS.length).toBeGreaterThanOrEqual(6);
    expect(KB_TARGET_PRESETS).toContain(20);
    expect(KB_TARGET_PRESETS).toContain(50);
    expect(KB_TARGET_PRESETS).toContain(100);
    expect(IMAGE_RESIZE_PRESETS.length).toBeGreaterThanOrEqual(8);
    expect(PASSPORT_PRESETS.length).toBeGreaterThanOrEqual(5);
  });

  it('converts accurately between physical print units (mm, cm, in) and pixels', () => {
    expect(convertPhysicalToPixels(35, 'mm', 300)).toBe(413);
    expect(convertPhysicalToPixels(2, 'in', 300)).toBe(600);
    expect(convertPhysicalToPixels(2.54, 'cm', 300)).toBe(300);
    expect(convertPhysicalToPixels(1200, 'px', 300)).toBe(1200);

    expect(convertPixelsToPhysical(413, 'mm', 300)).toBeCloseTo(35, 1);
    expect(convertPixelsToPhysical(600, 'in', 300)).toBe(2);
    expect(convertPixelsToPhysical(300, 'cm', 300)).toBe(2.54);
    expect(convertPixelsToPhysical(800, 'px', 300)).toBe(800);
  });

  it('preserves aspect ratio and clamps resized dimensions to 8000px', () => {
    expect(computeAspectFitSize(1600, 800, 'width', 800)).toEqual({ width: 800, height: 400 });
    expect(computeAspectFitSize(1600, 800, 'height', 1000)).toEqual({ width: 2000, height: 1000 });
    expect(computeAspectFitSize(1600, 800, 'width', 12000)).toEqual({ width: 8000, height: 4000 });
    expect(computeAspectFitSize(800, 1600, 'width', 6000)).toEqual({ width: 6000, height: 8000 });
  });

  it('computes savings percentage, printable passport sheet grid, and mime/base64 helpers', () => {
    expect(computeSavingsPercent(1000, 250)).toBe(75);
    expect(computeSavingsPercent(1000, 1200)).toBe(-20);
    expect(computeSavingsPercent(0, 250)).toBe(0);

    const layout = computeSheetLayout(1800, 1200, 413, 531);
    expect(layout.cols).toBeGreaterThanOrEqual(3);
    expect(layout.rows).toBeGreaterThanOrEqual(2);
    expect(layout.total).toBe(layout.cols * layout.rows);
    expect(layout.offsetX).toBeGreaterThanOrEqual(0);
    expect(layout.offsetY).toBeGreaterThanOrEqual(0);

    expect(mimeToExtension('image/jpeg')).toBe('jpg');
    expect(mimeToExtension('image/png')).toBe('png');
    expect(mimeToExtension('image/webp')).toBe('webp');
    expect(inferImageMimeFromFile({ type: '', name: 'scan.PNG' })).toBe('image/png');
    expect(inferImageMimeFromFile({ type: '', name: 'photo.webp' })).toBe('image/webp');
    expect(inferImageMimeFromFile({ type: '', name: 'portrait.jpg' })).toBe('image/jpeg');

    const sampleUrl = 'data:image/png;base64,iVBORw0KGgo=';
    expect(formatBase64Output(sampleUrl, 'dataurl')).toBe(sampleUrl);
    expect(formatBase64Output(sampleUrl, 'raw')).toBe('iVBORw0KGgo=');
    expect(formatBase64Output(sampleUrl, 'html', 'My "Logo"')).toBe(
      '<img src="data:image/png;base64,iVBORw0KGgo=" alt="My &quot;Logo&quot;" />'
    );
    expect(formatBase64Output(sampleUrl, 'css')).toBe(
      'background-image: url("data:image/png;base64,iVBORw0KGgo=");'
    );
  });
});

describe('AmchiPDF full-platform routing, links & 404 error page integrity', () => {
  it('verifies all product suites, guides, and guide relatedToolSlugs resolve to real routes and sitemap entries', async () => {
    const sitemap = await readSitemapPaths();
    const validToolSlugs = new Set(TOOL_CATALOG.map((t) => t.slug));

    for (const suite of PRODUCT_PAGES) {
      expect(sitemap).toContain(suite.slug);
    }

    for (const guide of GUIDES) {
      expect(sitemap).toContain(guide.slug);
      for (const rel of guide.relatedToolSlugs) {
        expect(validToolSlugs.has(rel)).toBe(true);
      }
    }

    const landingSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'components', 'LandingPage.tsx'),
      'utf8'
    );
    const validToolIds = new Set(TOOL_CATALOG.map((t) => t.id));
    for (const t of TOOL_CATALOG) {
      if (t.category === 'image') {
        expect(landingSource).toContain(`'${t.id}'`);
      }
    }
    expect(validToolIds.size).toBe(TOOL_CATALOG.length);
  });

  it('suggests relevant working tools and guides on mistyped 404 paths', () => {
    expect(suggestRoutesForPath('/')).toEqual([]);
    expect(suggestRoutesForPath('/merg-pdf')[0]?.slug).toBe('/merge-pdf');
    expect(suggestRoutesForPath('/compress-kb').some((r) => r.slug === '/compress-image-to-kb')).toBe(true);
    expect(suggestRoutesForPath('/cv').some((r) => r.slug === '/resume-builder')).toBe(true);
    expect(suggestRoutesForPath('/passport').some((r) => r.slug === '/passport-photo-maker')).toBe(true);
    expect(suggestRoutesForPath('/pdf2word').some((r) => r.slug === '/pdf-to-word')).toBe(true);
    expect(suggestRoutesForPath('/guides/merge').some((r) => r.slug === '/guides/how-to-merge-pdf')).toBe(true);
  });

  it('serves all sitemap routes and returns proper JSON 404 on unknown API routes', async () => {
    const app = createApp();
    const srv = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => srv.once('listening', resolve));
    const addr = srv.address();
    if (!addr || typeof addr === 'string') throw new Error('Server failed to bind');
    const url = `http://127.0.0.1:${addr.port}`;

    try {
      const sitemapRes = await fetch(`${url}/sitemap.xml`);
      expect(sitemapRes.status).toBe(200);
      const xml = await sitemapRes.text();
      for (const tool of TOOL_CATALOG) {
        expect(xml).toContain(tool.slug);
      }
      for (const suite of PRODUCT_PAGES) {
        expect(xml).toContain(suite.slug);
      }
      for (const guide of GUIDES) {
        expect(xml).toContain(guide.slug);
      }

      const api404 = await fetch(`${url}/api/does-not-exist`);
      expect(api404.status).toBe(404);
      const body = await api404.json();
      expect(body.code).toBe('NOT_FOUND');
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });

  it('normalizes phone inputs cleanly into E.164 format without duplicating country codes', () => {
    expect(normalizePhoneE164('+91', '8010927311')).toBe('+918010927311');
    expect(normalizePhoneE164('+91', '080109 27311')).toBe('+918010927311');
    expect(normalizePhoneE164('+91', '+91 80109-27311')).toBe('+918010927311');
    expect(normalizePhoneE164('+91', '918010927311')).toBe('+918010927311');
    expect(normalizePhoneE164('+1', '(415) 555-0199')).toBe('+14155550199');
    expect(normalizePhoneE164('+91', '   ')).toBe('');
  });

  it('scores password strength accurately and registers account/auth routes cleanly', () => {
    expect(evaluatePasswordStrength('')).toEqual({ score: 0, label: '' });
    expect(evaluatePasswordStrength('123')).toEqual({ score: 1, label: 'Weak' });
    expect(evaluatePasswordStrength('abcdef')).toEqual({ score: 1, label: 'Weak' });
    expect(evaluatePasswordStrength('abcdef12')).toEqual({ score: 2, label: 'Fair' });
    expect(evaluatePasswordStrength('Abcdef1234')).toEqual({ score: 3, label: 'Good' });
    expect(evaluatePasswordStrength('Abcdef1234!@')).toEqual({ score: 4, label: 'Strong' });

    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src', 'App.tsx'), 'utf8');
    const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    for (const authPath of ['/account', '/signin', '/login', '/signup']) {
      expect(appSource).toContain(`'${authPath}'`);
      expect(serverSource).toContain(`'${authPath}'`);
    }
  });

  it('validates all AI directory tool URLs, task recommendations, and /ai-directory route wiring', () => {
    const validToolSlugs = new Set(TOOL_CATALOG.map((t) => t.slug));
    expect(AI_DIRECTORY_TOOLS.length).toBeGreaterThanOrEqual(35);
    expect(AI_TASK_RECOMMENDATIONS.length).toBeGreaterThanOrEqual(10);

    for (const entry of AI_DIRECTORY_TOOLS) {
      if (entry.isInternal) {
        expect(validToolSlugs.has(entry.url)).toBe(true);
      } else {
        expect(entry.url.startsWith('https://')).toBe(true);
        expect(() => new URL(entry.url)).not.toThrow();
      }
    }

    for (const rec of AI_TASK_RECOMMENDATIONS) {
      expect(AI_TOOL_BY_ID.has(rec.bestToolId)).toBe(true);
      expect(AI_TOOL_BY_ID.has(rec.runnerUpToolId)).toBe(true);
      expect(rec.bestToolId).not.toBe(rec.runnerUpToolId);
    }

    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src', 'App.tsx'), 'utf8');
    const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    expect(appSource).toContain("'/ai-directory'");
    expect(serverSource).toContain("'/ai-directory'");

    for (const id of [
      'chatgpt',
      'claude',
      'gemini',
      'deepseek',
      'openai-codex',
      'claude-code',
      'gemini-cli',
      'opencode',
      'cline',
      'aider',
      'ollama',
    ]) {
      expect(AI_TOOL_BY_ID.has(id)).toBe(true);
    }

    for (const card of [...FRONTIER_CHAT_COMPARISON, ...CODING_CLI_COMPARISON]) {
      expect(AI_TOOL_BY_ID.has(card.toolId)).toBe(true);
    }
  });

  it('merges recent tool lists safely, deduplicates by newest timestamp, and caps at 8 items', () => {
    const cloud = [
      { toolId: 'merge-pdf', title: 'Merge PDF', slug: '/merge-pdf', timestampMs: 1000 },
      { toolId: 'bad id!', title: 'Evil', slug: '/merge-pdf', timestampMs: 99999 },
      { toolId: 'split-pdf', title: 'Split PDF', slug: '/split-pdf', timestampMs: 5000 },
      { toolId: 'rotate-pdf', title: 'Rotate PDF', slug: '/rotate-pdf', timestampMs: 2000 },
      { toolId: 'crop-pdf', title: 'Crop PDF', slug: '/crop-pdf', timestampMs: 2100 },
      { toolId: 'edit-pdf', title: 'Edit PDF', slug: '/edit-pdf', timestampMs: 2200 },
    ];
    const local = [
      { toolId: 'merge-pdf', title: 'Merge PDF', slug: '/merge-pdf', timestampMs: 8000 },
      { toolId: 'compress-pdf', title: 'Compress PDF', slug: '/compress-pdf', timestampMs: 7000 },
      { toolId: 'sign-pdf', title: 'Sign PDF', slug: '/sign-pdf', timestampMs: 6000 },
      { toolId: 'ocr-pdf', title: 'OCR PDF', slug: '/ocr-pdf', timestampMs: 4000 },
      { toolId: 'pdf-to-word', title: 'PDF to Word', slug: '/pdf-to-word', timestampMs: 3000 },
      { toolId: 'evil-slug', title: 'Bad Slug', slug: 'javascript:alert(1)', timestampMs: 99999 },
    ];

    const merged = mergeRecentToolLists(cloud, local);
    expect(merged.length).toBe(8);
    expect(merged[0].toolId).toBe('merge-pdf');
    expect(merged[0].timestampMs).toBe(8000);
    expect(merged.some((m) => m.toolId === 'bad id!' || m.toolId === 'evil-slug')).toBe(false);

    const headerSource = fs.readFileSync(path.resolve(process.cwd(), 'src', 'components', 'Header.tsx'), 'utf8');
    expect(headerSource).toContain('Recent Tools');
    expect(headerSource).toContain("openMenu === 'recent'");
    expect(headerSource).toContain('clearRecentHistory');
  });

  it('exposes production readiness health metrics, cache headers, and analytics rate-limit headers', async () => {
    const app = createApp();
    const srv = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => srv.once('listening', resolve));
    const addr = srv.address();
    if (!addr || typeof addr === 'string') throw new Error('Bind failed');
    const url = `http://127.0.0.1:${addr.port}`;
    try {
      const healthRes = await fetch(`${url}/api/health`);
      expect(healthRes.status).toBe(200);
      expect(healthRes.headers.get('cache-control')).toContain('no-store');
      const health = (await healthRes.json()) as {
        ok: boolean;
        uptimeSeconds: number;
        memoryRssMb: number;
        activeJobs: number;
      };
      expect(health.ok).toBe(true);
      expect(typeof health.uptimeSeconds).toBe('number');
      expect(typeof health.memoryRssMb).toBe('number');

      const pubRes = await fetch(`${url}/api/public-config`);
      expect(pubRes.status).toBe(200);
      expect(pubRes.headers.get('cache-control')).toContain('max-age=30');

      const sitemapRes = await fetch(`${url}/sitemap.xml`);
      expect(sitemapRes.status).toBe(200);
      expect(sitemapRes.headers.get('cache-control')).toContain('max-age=3600');
      const xml = await sitemapRes.text();
      expect(xml).toContain('/google-workspace');

      const evRes = await fetch(`${url}/api/analytics/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'pageview', page: '/' }),
      });
      expect(evRes.status).toBe(204);
      expect(evRes.headers.get('x-ratelimit-limit')).toBe('120');
      expect(Number(evRes.headers.get('x-ratelimit-remaining'))).toBeLessThan(120);
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });

  it('runs deterministic on-device AI fallbacks cleanly and wires Google Drive into AiToolsWorkspace', () => {
    const sample =
      '[Page 1]\nService Agreement effective January 15, 2027. Fees are $4,200 USD per month with 1.5% late interest after 15 days.\n[Page 2]\nBoth parties maintain confidentiality for 3 years after termination.';

    const summary = localSummarize(sample, 'concise');
    expect(summary).toContain('Executive Summary');
    expect(summary).toContain('$4,200');
    expect(localSummarize(sample, 'bullets')).toContain('Key Bullet Points');
    expect(localSummarize(sample, 'detailed')).toContain('Detailed Takeaways');
    expect(localSummarize(sample, 'eli5')).toContain('Plain-Language Overview');

    const hit = localAskDocument(sample, 'What are the monthly fees?');
    expect(hit).toContain('$4,200');
    expect(hit).toContain('Page 1');
    const miss = localAskDocument(sample, 'What is the CEO birthday?');
    expect(miss).toContain('not mentioned');

    const rewritten = localRewriteText('i  am gonna   send it   soon ,please wait .  wait', 'professional');
    expect(rewritten).toContain('I am going to');
    expect(rewritten).toContain('Key changes');

    const resume =
      'Maya Patel maya@example.com\nEducation: B.Tech Computer Science CGPA 8.4\nExperience: Led checkout redesign reducing drop-off by 22%. Built React TypeScript apps.\nSkills: React, SQL, TypeScript\nWinner Hackathon 2026.';
    const review = localResumeCoach('review', resume, 'Frontend Engineer', 'Seeking React, TypeScript, GraphQL, Docker experience');
    expect(review).toContain('ATS & Recruiter Readiness Score');
    expect(review).toContain('Job Description Keyword Match');
    expect(review.toLowerCase()).toContain('graphql');
    expect(localResumeCoach('bullets', resume, 'Frontend Engineer')).toContain('Action-Driven Bullet Upgrades');
    expect(localResumeCoach('summary', resume, 'Frontend Engineer')).toContain('Option A');
    expect(localResumeCoach('cover-letter', resume, 'Frontend Engineer')).toContain('Dear Hiring Manager');

    const wsSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'components', 'tools', 'AiToolsWorkspace.tsx'),
      'utf8'
    );
    expect(wsSource).toContain('GoogleDrivePickerButton');
    expect(wsSource).toContain('localSummarize');
    expect(wsSource).toContain('AI_NOT_CONFIGURED');
  });

  it('returns 422 (never 500) for corrupt PDFs and already-encrypted re-protect requests', async () => {
    const app = createApp();
    const srv = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => srv.once('listening', resolve));
    const addr = srv.address();
    if (!addr || typeof addr === 'string') throw new Error('Bind failed');
    const url = `http://127.0.0.1:${addr.port}`;

    try {
      const corruptPdf = new Uint8Array(Buffer.from('%PDF-1.7\nthis-is-corrupt-garbage', 'ascii'));
      for (const route of ['/api/convert/pdf-to-docx', '/api/convert/pdf-to-excel', '/api/convert/pdf-to-pptx']) {
        const form = new FormData();
        form.append('file', new Blob([corruptPdf as BlobPart], { type: 'application/pdf' }), 'broken.pdf');
        const res = await fetch(`${url}${route}`, { method: 'POST', body: form });
        expect(res.status).toBe(422);
      }

      const sample = await createSamplePdf('Double Protect Check');
      const firstForm = new FormData();
      firstForm.append('file', new Blob([sample as BlobPart], { type: 'application/pdf' }), 'plain.pdf');
      firstForm.append('password', 'FirstPass!2026');
      const firstRes = await fetch(`${url}/api/convert/protect`, { method: 'POST', body: firstForm });
      expect([201, 503]).toContain(firstRes.status);

      if (firstRes.status === 201) {
        const job = (await firstRes.json()) as { jobId: string; downloadUrl: string; accessToken: string };
        const encDl = await fetch(`${url}${job.downloadUrl}`, {
          headers: { Authorization: `Bearer ${job.accessToken}` },
        });
        expect(encDl.status).toBe(200);
        const encBytes = new Uint8Array(await encDl.arrayBuffer());

        const secondForm = new FormData();
        secondForm.append('file', new Blob([encBytes as BlobPart], { type: 'application/pdf' }), 'already-locked.pdf');
        secondForm.append('password', 'SecondPass!2026');
        const secondRes = await fetch(`${url}/api/convert/protect`, { method: 'POST', body: secondForm });
        expect(secondRes.status).toBe(422);

        await fetch(`${url}/api/jobs/${job.jobId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${job.accessToken}` },
        });
      }
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });

  it('guards cropPdf, addPageNumbersPdf, and applyAnnotationsToPdf against NaN, negative values, bad images, and out-of-bounds pages', async () => {
    const sample = await createSamplePdf('Boundary Guard Check');

    const cropped = await cropPdf(sample, { top: Number.NaN, right: -10, bottom: Number.POSITIVE_INFINITY, left: -5 });
    expect(hasPdfMagic(cropped)).toBe(true);
    expect((await inspectPdf(cropped)).pageCount).toBe(3);

    const numbered = await addPageNumbersPdf(sample, {
      position: 'bottom-center',
      startAt: Number.NaN,
      format: 'page-of-total',
      fontSize: Number.NaN,
    });
    expect(hasPdfMagic(numbered)).toBe(true);
    expect((await inspectPdf(numbered)).pageCount).toBe(3);

    const annotated = await applyAnnotationsToPdf(sample, [
      {
        id: 'oob-page',
        pageIndex: 99,
        kind: 'text',
        x: 0.1,
        y: 0.1,
        text: 'Should be skipped safely',
        color: '#111111',
      },
      {
        id: 'bad-image',
        pageIndex: 0,
        kind: 'image',
        x: 0.1,
        y: 0.1,
        width: 0.2,
        height: 0.2,
        color: '#111111',
        imageDataUrl: 'data:image/png;base64,NOT_A_VALID_PNG',
      },
    ]);
    expect(hasPdfMagic(annotated)).toBe(true);
    expect((await inspectPdf(annotated)).pageCount).toBe(3);

    const viteConfig = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    for (const dep of ['react', 'react-dom', 'docx', 'jszip', 'mammoth', 'pdf-lib', 'pdfjs-dist', 'qrcode', 'xlsx']) {
      expect(viteConfig).toContain(`'${dep}'`);
    }
  });
});

