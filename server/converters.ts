import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
// docx, mammoth, xlsx and pptxgenjs are loaded where they are used: together they hold
// a lot of memory that an idle server does not need.
import type { Paragraph as DocxParagraph } from 'docx';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { drawText, graphemes, prepareText, setFontLoader, textWidth } from '../src/lib/pdfText.ts';
import { getConfig } from './configStore.ts';
import { runCommand } from './runCommand.ts';

const execFileAsync = promisify(execFile);

export interface ToolProbe {
  available: boolean;
  binary: string | null;
  version: string | null;
  license: string;
  installHint: string;
}

export interface ServerCapabilities {
  ghostscript: ToolProbe;
  libreoffice: ToolProbe;
  qpdf: ToolProbe;
  tesseract: ToolProbe;
  ocrmypdf: ToolProbe;
  pdftoppm: ToolProbe;
  pdfToDocx: { available: boolean; engine: string; license: string };
  pdfToExcel: { available: boolean; engine: string; license: string };
  pdfToPptx: { available: boolean; engine: string; license: string };
  maxUploadMb: number;
  jobTtlMinutes: number;
  adsenseConfigured: boolean;
}

export class DependencyMissingError extends Error {
  public readonly code = 'DEPENDENCY_MISSING';
  public readonly dependency: string;
  public readonly installHint: string;

  constructor(dependency: string, message: string, installHint: string) {
    super(message);
    this.dependency = dependency;
    this.installHint = installHint;
  }
}

export class InvalidPasswordError extends Error {
  public readonly code = 'INVALID_PASSWORD';
  constructor(message = 'Incorrect PDF password or unable to decrypt this document.') {
    super(message);
  }
}

export class DocumentProcessingError extends Error {
  public readonly code = 'INVALID_DOCUMENT';
  constructor(message = 'This document appears corrupted, damaged, or password-protected and cannot be processed.') {
    super(message);
  }
}

async function probeBinary(candidates: string[], versionArg = '--version'): Promise<{
  available: boolean;
  binary: string | null;
  version: string | null;
}> {
  for (const cmd of candidates) {
    try {
      const { stdout, stderr } = await execFileAsync(cmd, [versionArg], {
        timeout: 4000,
        windowsHide: true,
      });
      const text = `${stdout || ''}\n${stderr || ''}`.trim().split('\n')[0] || 'installed';
      return { available: true, binary: cmd, version: text.slice(0, 80) };
    } catch {
      // Try next candidate
    }
  }
  return { available: false, binary: null, version: null };
}

let cachedCapabilities: { value: ServerCapabilities; checkedAt: number } | null = null;

export async function probeCapabilities(forceRefresh = false): Promise<ServerCapabilities> {
  if (!forceRefresh && cachedCapabilities && Date.now() - cachedCapabilities.checkedAt < 30_000) {
    return cachedCapabilities.value;
  }

  const [gs, lo, qpdf, tesseract, ocrmypdf, pdftoppm] = await Promise.all([
    probeBinary(['gs'], '--version'),
    probeBinary(['soffice', 'libreoffice'], '--version'),
    probeBinary(['qpdf'], '--version'),
    probeBinary(['tesseract'], '--version'),
    probeBinary(['ocrmypdf'], '--version'),
    probeBinary(['pdftoppm'], '-v'),
  ]);

  const cfg = getConfig();

  const value: ServerCapabilities = {
    ghostscript: {
      ...gs,
      license: 'AGPL-3.0 (review commercial obligations for SaaS redistribution)',
      installHint: 'apt-get update && apt-get install -y ghostscript',
    },
    libreoffice: {
      ...lo,
      license: 'MPL-2.0 (commercial SaaS friendly)',
      installHint:
        'apt-get update && apt-get install -y libreoffice-writer libreoffice-calc libreoffice-impress fonts-liberation',
    },
    qpdf: {
      ...qpdf,
      license: 'Apache-2.0 (commercial SaaS friendly)',
      installHint: 'apt-get update && apt-get install -y qpdf',
    },
    tesseract: {
      ...tesseract,
      license: 'Apache-2.0 (commercial SaaS friendly)',
      installHint: 'apt-get update && apt-get install -y tesseract-ocr tesseract-ocr-eng tesseract-ocr-hin tesseract-ocr-mar',
    },
    ocrmypdf: {
      ...ocrmypdf,
      license: 'MPL-2.0 (commercial SaaS friendly)',
      installHint: 'apt-get update && apt-get install -y ocrmypdf',
    },
    pdftoppm: {
      ...pdftoppm,
      license: 'GPL-2.0 / Poppler (run as isolated CLI process)',
      installHint: 'apt-get update && apt-get install -y poppler-utils',
    },
    pdfToDocx: {
      available: true,
      engine: 'pdfjs-dist + docx OOXML builder (Node.js)',
      license: 'Apache-2.0 / MIT',
    },
    pdfToExcel: {
      available: true,
      engine: 'pdfjs-dist row extraction + SheetJS xlsx (Node.js)',
      license: 'Apache-2.0',
    },
    pdfToPptx: {
      available: true,
      engine: 'pdfjs-dist page text + PptxGenJS (Node.js)',
      license: 'MIT',
    },
    maxUploadMb: cfg.limits.maxUploadMb,
    jobTtlMinutes: cfg.limits.jobTtlMinutes,
    adsenseConfigured: Boolean(cfg.ads.enabled && cfg.ads.clientId),
  };

  cachedCapabilities = { value, checkedAt: Date.now() };
  return value;
}

export type CompressionPreset = 'screen' | 'ebook' | 'printer';

const PRESET_MAP: Record<CompressionPreset, string> = {
  screen: '/screen',
  ebook: '/ebook',
  printer: '/printer',
};

/**
 * Runs Ghostscript and throws unless it processed at least one real page. For unreadable
 * input it exits 0 and writes a blank page, which would otherwise look like success.
 */
async function runGhostscript(binary: string, args: string[], timeout: number): Promise<void> {
  const { stdout, stderr } = await runCommand(binary, args, { timeout });
  if (!/Processing pages \d+ through \d+/.test(`${stdout}${stderr}`)) throw new Error('Ghostscript found no pages.');
}

export async function compressPdfWithGhostscript(
  inputPdf: Buffer,
  preset: CompressionPreset
): Promise<Buffer> {
  const caps = await probeCapabilities();
  if (!caps.ghostscript.available || !caps.ghostscript.binary) {
    throw new DependencyMissingError(
      'ghostscript',
      'PDF compression is temporarily unavailable. Please try again later.',
      caps.ghostscript.installHint
    );
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-gs-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'output.pdf');

  try {
    await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
    try {
      await runGhostscript(
        caps.ghostscript.binary,
        [
          '-sDEVICE=pdfwrite',
          '-dCompatibilityLevel=1.4',
          `-dPDFSETTINGS=${PRESET_MAP[preset]}`,
          '-dNOPAUSE',
          '-dBATCH',
          '-dSAFER',
          `-sOutputFile=${outputPath}`,
          inputPath,
        ],
        45_000
      );
    } catch {
      throw new DocumentProcessingError(
        'This PDF appears corrupted or password-protected. Unlock it first before compressing.'
      );
    }

    const compressed = await fs.readFile(outputPath);
    if (compressed.length < 16 || compressed.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new DocumentProcessingError('Compression could not produce a valid PDF from this file.');
    }
    return compressed;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

interface PositionedLine {
  text: string;
  maxHeight: number;
  cells: Array<{ x: number; str: string }>;
}

async function extractPdfStructuredPages(
  inputPdf: Buffer
): Promise<Array<{ pageNum: number; lines: PositionedLine[] }>> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(inputPdf),
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  let pdfDoc;
  try {
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    await loadingTask.destroy().catch(() => {});
    const msg = err instanceof Error ? err.message : '';
    if (/password/i.test(msg)) {
      throw new DocumentProcessingError(
        'This PDF is password-protected. Please unlock it first before converting.'
      );
    }
    throw new DocumentProcessingError(
      'This PDF appears corrupted or unreadable and cannot be converted.'
    );
  }
  const pages: Array<{ pageNum: number; lines: PositionedLine[] }> = [];

  try {
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();

      const items: Array<{ str: string; x: number; y: number; height: number }> = [];
      for (const raw of textContent.items) {
        if ('str' in raw && typeof raw.str === 'string' && raw.str.trim()) {
          const t = Array.isArray(raw.transform) ? raw.transform : [1, 0, 0, 1, 0, 0];
          items.push({
            str: raw.str.trim(),
            x: Number(t[4] || 0),
            y: Number(t[5] || 0),
            height: Math.abs(Number(raw.height || t[3] || 11)) || 11,
          });
        }
      }

      items.sort((a, b) => (Math.abs(a.y - b.y) > 4 ? b.y - a.y : a.x - b.x));

      const grouped: Array<{ y: number; maxHeight: number; cells: Array<{ x: number; str: string }> }> = [];
      for (const item of items) {
        const last = grouped[grouped.length - 1];
        if (!last || Math.abs(last.y - item.y) > Math.max(4, last.maxHeight * 0.45)) {
          grouped.push({ y: item.y, maxHeight: item.height, cells: [{ x: item.x, str: item.str }] });
        } else {
          last.cells.push({ x: item.x, str: item.str });
          last.maxHeight = Math.max(last.maxHeight, item.height);
        }
      }

      pages.push({
        pageNum,
        lines: grouped.map((g) => {
          const sortedCells = g.cells.slice().sort((a, b) => a.x - b.x);
          return {
            text: sortedCells.map((c) => c.str).join(' ').replace(/\s+/g, ' ').trim(),
            maxHeight: g.maxHeight,
            cells: sortedCells,
          };
        }),
      });
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}

export async function convertPdfToDocx(
  inputPdf: Buffer,
  options: { title?: string } = {}
): Promise<{ buffer: Buffer; pageCount: number; paragraphCount: number; extractedChars: number }> {
  const { Document, HeadingLevel, Packer, PageBreak, Paragraph, TextRun } = await import('docx');
  const pages = await extractPdfStructuredPages(inputPdf);
  const children: DocxParagraph[] = [];
  let paragraphCount = 0;
  let extractedChars = 0;

  for (const page of pages) {
    if (page.pageNum > 1) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    if (page.lines.length === 0) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `[Page ${page.pageNum}: No selectable text found. Scanned pages require OCR before editable Word export.]`,
              italics: true,
              color: '666666',
              size: 20,
            }),
          ],
        })
      );
      paragraphCount += 1;
      continue;
    }

    const sizes = page.lines.map((l) => l.maxHeight).sort((a, b) => a - b);
    const median = sizes[Math.floor(sizes.length / 2)] || 11;

    for (const line of page.lines) {
      if (!line.text) continue;
      extractedChars += line.text.length;
      paragraphCount += 1;

      if (line.maxHeight >= median * 1.32 && line.text.length <= 120) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 180, after: 100 },
            children: [new TextRun({ text: line.text, bold: true, size: 30 })],
          })
        );
      } else if (line.maxHeight >= median * 1.14 && line.text.length <= 100) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 140, after: 80 },
            children: [new TextRun({ text: line.text, bold: true, size: 24 })],
          })
        );
      } else {
        children.push(
          new Paragraph({
            spacing: { after: 90, line: 276 },
            children: [new TextRun({ text: line.text, size: 22 })],
          })
        );
      }
    }
  }

  const docx = new Document({
    creator: 'AmchiWord / AmchiPDF',
    title: (options.title || 'AmchiPDF Export').slice(0, 120),
    description: 'Converted from PDF by AmchiPDF',
    sections: [{ properties: {}, children }],
  });

  const buffer = await Packer.toBuffer(docx);
  return { buffer, pageCount: pages.length, paragraphCount, extractedChars };
}

export async function convertPdfToExcel(
  inputPdf: Buffer
): Promise<{ buffer: Buffer; pageCount: number; rowCount: number }> {
  const pages = await extractPdfStructuredPages(inputPdf);
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  let rowCount = 0;

  for (const page of pages) {
    const aoa: string[][] = [];
    for (const line of page.lines) {
      if (line.cells.length > 1) {
        aoa.push(line.cells.map((c) => c.str));
      } else if (line.text) {
        aoa.push(line.text.split(/\s{2,}|\t/).map((s) => s.trim()).filter(Boolean));
      }
    }
    if (aoa.length === 0) {
      aoa.push([`Page ${page.pageNum}: No selectable text or table data found.`]);
    }
    rowCount += aoa.length;
    const sheet = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(workbook, sheet, `Page ${page.pageNum}`.slice(0, 31));
  }

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return { buffer, pageCount: pages.length, rowCount };
}

export async function convertPdfToPptx(
  inputPdf: Buffer,
  title = 'AmchiSlides Export'
): Promise<{ buffer: Buffer; slideCount: number }> {
  const pages = await extractPdfStructuredPages(inputPdf);
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.author = 'AmchiSlides / AmchiPDF';
  pptx.title = title.slice(0, 120);
  pptx.layout = 'LAYOUT_16x9';

  for (const page of pages) {
    const slide = pptx.addSlide();
    const heading = page.lines[0]?.text || `Slide ${page.pageNum}`;
    const bodyLines = page.lines
      .slice(1, 14)
      .map((l) => l.text)
      .filter(Boolean);

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.1,
      fill: { color: 'C23824' },
    });

    slide.addText(heading.slice(0, 110), {
      x: 0.6,
      y: 0.45,
      w: 8.8,
      h: 0.8,
      fontSize: 22,
      bold: true,
      color: '141413',
      valign: 'top',
    });

    const bodyText =
      bodyLines.length > 0
        ? bodyLines.join('\n')
        : '[No selectable body text found on this PDF page.]';

    slide.addText(bodyText.slice(0, 2000), {
      x: 0.6,
      y: 1.4,
      w: 8.8,
      h: 3.6,
      fontSize: 13,
      color: '3F3F3A',
      valign: 'top',
      breakLine: true,
    });

    slide.addText(`AmchiSlides · Page ${page.pageNum} of ${pages.length}`, {
      x: 0.6,
      y: 5.15,
      w: 8.8,
      h: 0.3,
      fontSize: 9,
      color: '767670',
    });
  }

  const rawOut = await pptx.write({ outputType: 'nodebuffer' });
  const buffer = Buffer.isBuffer(rawOut) ? rawOut : Buffer.from(rawOut as ArrayBuffer);
  return { buffer, slideCount: pages.length };
}

export async function convertOfficeToPdf(
  inputBuffer: Buffer,
  extension: '.docx' | '.doc' | '.xlsx' | '.xls' | '.pptx' | '.ppt' | '.odt' | '.ods' | '.odp'
): Promise<Buffer> {
  const caps = await probeCapabilities();
  if (!caps.libreoffice.available || !caps.libreoffice.binary) {
    throw new DependencyMissingError(
      'libreoffice',
      'Office to PDF conversion is temporarily unavailable. Please try again later.',
      caps.libreoffice.installHint
    );
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-lo-'));
  const profileDir = path.join(tempDir, 'profile');
  const inputPath = path.join(tempDir, `source${extension}`);
  const expectedOutput = path.join(tempDir, 'source.pdf');

  try {
    await fs.mkdir(profileDir, { recursive: true, mode: 0o700 });
    await fs.writeFile(inputPath, inputBuffer, { mode: 0o600 });

    await runCommand(
      caps.libreoffice.binary,
      [
        `-env:UserInstallation=file://${profileDir}`,
        '--headless',
        '--nologo',
        '--nolockcheck',
        '--norestore',
        '--convert-to',
        'pdf',
        '--outdir',
        tempDir,
        inputPath,
      ],
      { timeout: 60_000 }
    );

    const pdfBytes = await fs.readFile(expectedOutput);
    if (pdfBytes.length < 16 || pdfBytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new Error('Office conversion produced an invalid PDF file.');
    }
    return pdfBytes;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

export async function ocrPdfWithOcrmypdf(inputPdf: Buffer, lang = 'eng'): Promise<Buffer> {
  const caps = await probeCapabilities();
  if (!caps.ocrmypdf.available || !caps.ocrmypdf.binary) {
    throw new DependencyMissingError(
      'ocrmypdf',
      'Text recognition (OCR) is temporarily unavailable. Please try again later.',
      `${caps.tesseract.installHint} && ${caps.ocrmypdf.installHint}`
    );
  }

  const safeLang = /^[a-z]{3}(\+[a-z]{3}){0,2}$/.test(lang) ? lang : 'eng';
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-ocr-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'output.pdf');

  try {
    await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
    try {
      await runCommand(
        caps.ocrmypdf.binary,
        // One page at a time: by default it starts a worker per CPU it can see, which on shared
        // hosting is the whole machine and runs out of memory.
        ['--jobs', '1', '--skip-text', '--language', safeLang, inputPath, outputPath],
        { timeout: 90_000, env: { ...process.env, OMP_THREAD_LIMIT: '1' } }
      );
    } catch (err) {
      // OCRmyPDF exit codes: 2 = unreadable input, 8 = encrypted input.
      const { code } = err as { code?: number | string };
      if (code === 8) throw new DocumentProcessingError('This PDF is password-protected. Unlock it first, then try again.');
      if (code === 2) throw new DocumentProcessingError('This PDF appears damaged and could not be read.');
      throw err;
    }
    const out = await fs.readFile(outputPath);
    if (out.length < 16 || out.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new Error('OCR produced an invalid PDF output.');
    }
    return out;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

/**
 * Runs qpdf. Returns false when qpdf rejects the input (exit 2: damaged file or wrong password).
 * Exit 3 means it succeeded with warnings. Other failures are rethrown without the original
 * error, because execFile errors contain the full command line, including the password.
 */
async function runQpdf(binary: string, args: string[]): Promise<boolean> {
  try {
    await runCommand(binary, args, { timeout: 30_000 });
    return true;
  } catch (err) {
    const { code, killed } = err as { code?: number | string; killed?: boolean };
    if (code === 3) return true;
    if (code === 2) return false;
    throw new Error(`qpdf failed (${killed ? 'timed out' : `exit ${code ?? 'unknown'}`}).`);
  }
}

export async function protectPdfWithQpdf(inputPdf: Buffer, password: string): Promise<Buffer> {
  const caps = await probeCapabilities();
  if (!caps.qpdf.available || !caps.qpdf.binary) {
    throw new DependencyMissingError(
      'qpdf',
      'PDF password protection is temporarily unavailable. Please try again later.',
      caps.qpdf.installHint
    );
  }
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-qpdf-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'protected.pdf');

  try {
    await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
    const ok = await runQpdf(caps.qpdf.binary, [
      '--encrypt', password, password, '256', '--', inputPath, outputPath,
    ]);
    if (!ok) {
      throw new DocumentProcessingError(
        'This PDF is already password-protected or damaged. Unlock it first before applying a new password.'
      );
    }
    return await fs.readFile(outputPath);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

export async function unlockPdfWithQpdf(inputPdf: Buffer, password: string): Promise<Buffer> {
  const caps = await probeCapabilities();
  if (!caps.qpdf.available || !caps.qpdf.binary) {
    throw new DependencyMissingError(
      'qpdf',
      'PDF unlocking is temporarily unavailable. Please try again later.',
      caps.qpdf.installHint
    );
  }
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-qpdf-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'unlocked.pdf');

  try {
    await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
    const ok = await runQpdf(caps.qpdf.binary, [
      `--password=${password}`, '--decrypt', inputPath, outputPath,
    ]);
    if (!ok) throw new InvalidPasswordError('Incorrect password or this PDF could not be unlocked.');
    return await fs.readFile(outputPath);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

setFontLoader((weight) =>
  fs.readFile(new URL(`../public/fonts/NotoSansDevanagari-${weight}.ttf`, import.meta.url))
);

function toWinAnsi(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '    ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF\n\u0900-\u097F\u200C\u200D\u20B9]/g, '');
}

function wrapTextToWidth(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const clean = toWinAnsi(text);
  const out: string[] = [];
  for (const para of clean.split('\n')) {
    if (!para.trim()) {
      out.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (textWidth(font, candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        if (current) out.push(current);
        if (textWidth(font, word, size) <= maxWidth) {
          current = word;
        } else {
          // Break very long tokens safely
          let chunk = '';
          for (const ch of graphemes(word)) {
            if (textWidth(font, chunk + ch, size) > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    });
}

async function renderTextLinesToPdf(
  sections: Array<{ heading?: string; lines: string[]; pageBreakBefore?: boolean }>,
  options: { width?: number; height?: number; landscape?: boolean; docTitle?: string } = {}
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  if (options.docTitle) pdfDoc.setTitle(toWinAnsi(options.docTitle).slice(0, 120));
  pdfDoc.setProducer('AmchiPDF Office Converter');
  await prepareText(pdfDoc, sections);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = options.width ?? (options.landscape ? 792 : 612);
  const pageHeight = options.height ?? (options.landscape ? 445.5 : 792);
  const marginX = 48;
  const marginTop = 52;
  const marginBottom = 46;
  const maxWidth = pageWidth - marginX * 2;
  const bodySize = options.landscape ? 12 : 10.5;
  const lineHeight = options.landscape ? 18 : 15.5;
  const headingSize = options.landscape ? 20 : 14;
  const headingLineHeight = options.landscape ? 26 : 20;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - marginTop;

  const drawAccentBar = () => {
    if (options.landscape) {
      page.drawRectangle({ x: 0, y: pageHeight - 6, width: pageWidth, height: 6, color: rgb(0.76, 0.22, 0.14) });
    }
  };
  drawAccentBar();

  const ensureSpace = (needed: number) => {
    if (y - needed < marginBottom) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - marginTop;
      drawAccentBar();
    }
  };

  for (const section of sections) {
    if (section.pageBreakBefore && pdfDoc.getPageCount() >= 1 && y < pageHeight - marginTop - 4) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - marginTop;
      drawAccentBar();
    }

    if (section.heading) {
      const hLines = wrapTextToWidth(section.heading, bold, headingSize, maxWidth);
      for (const hl of hLines) {
        ensureSpace(headingLineHeight);
        if (hl) {
          drawText(page, hl, { x: marginX, y, size: headingSize, font: bold, color: rgb(0.08, 0.08, 0.07) });
        }
        y -= headingLineHeight;
      }
      y -= 6;
    }

    const bodyLines = section.lines.length > 0 ? section.lines : ['(Empty)'];
    for (const rawLine of bodyLines) {
      const wrapped = wrapTextToWidth(rawLine, font, bodySize, maxWidth);
      for (const wl of wrapped) {
        ensureSpace(lineHeight);
        if (wl) {
          drawText(page, wl, { x: marginX, y, size: bodySize, font, color: rgb(0.18, 0.18, 0.16) });
        }
        y -= lineHeight;
      }
    }
    y -= 8;
  }

  // Footer page numbers
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    const label = `AmchiPDF · Page ${idx + 1} of ${pages.length}`;
    drawText(p, label, {
      x: marginX,
      y: 22,
      size: 8.5,
      font,
      color: rgb(0.46, 0.46, 0.44),
    });
  });

  const out = await pdfDoc.save();
  return Buffer.from(out);
}

/**
 * Converts Office documents to PDF using LibreOffice when installed,
 * falling back to native Node.js parsers (mammoth, xlsx, jszip + pdf-lib)
 * for DOCX, XLSX/XLS/ODS, and PPTX so conversion works out-of-the-box.
 */
export async function convertOfficeToPdfWithFallback(
  inputBuffer: Buffer,
  extension: '.docx' | '.doc' | '.xlsx' | '.xls' | '.pptx' | '.ppt' | '.odt' | '.ods' | '.odp'
): Promise<{ buffer: Buffer; engine: 'libreoffice' | 'node' }> {
  try {
    const buffer = await convertOfficeToPdf(inputBuffer, extension);
    return { buffer, engine: 'libreoffice' };
  } catch (err) {
    if (!(err instanceof DependencyMissingError)) throw err;

    try {
      if (extension === '.docx') {
        const { default: mammoth } = await import('mammoth');
        const extracted = await mammoth.extractRawText({ buffer: inputBuffer });
        const text = (extracted.value || '').trim();
        const lines = text ? text.split(/\r?\n/) : ['(This Word document contains no selectable text.)'];
        const buffer = await renderTextLinesToPdf([{ lines }], { docTitle: 'Word to PDF Export' });
        return { buffer, engine: 'node' };
      }

      if (extension === '.xlsx' || extension === '.xls' || extension === '.ods') {
        const XLSX = await import('xlsx');
        const wb = XLSX.read(inputBuffer, { type: 'buffer' });
        if (!wb.SheetNames.length) {
          throw new Error('Spreadsheet contains no sheets.');
        }
        const sections = wb.SheetNames.slice(0, 20).map((name, idx) => {
          const sheet = wb.Sheets[name];
          const aoa = XLSX.utils.sheet_to_json<Array<string | number | boolean | null>>(sheet, {
            header: 1,
            defval: '',
          });
          const lines = aoa
            .slice(0, 400)
            .map((row) =>
              row
                .slice(0, 14)
                .map((cell) => String(cell ?? '').trim())
                .join('  |  ')
                .replace(/\s+\|\s+$/g, '')
            )
            .filter((line) => line.replace(/\|/g, '').trim().length > 0);
          return {
            heading: `Sheet: ${name}`,
            lines: lines.length > 0 ? lines : ['(No data rows in this sheet.)'],
            pageBreakBefore: idx > 0,
          };
        });
        const buffer = await renderTextLinesToPdf(sections, {
          landscape: true,
          width: 792,
          height: 612,
          docTitle: 'Excel to PDF Export',
        });
        return { buffer, engine: 'node' };
      }

      if (extension === '.pptx') {
        const zip = await JSZip.loadAsync(inputBuffer);
        const slideFiles = Object.keys(zip.files)
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
          .sort((a, b) => {
            const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
            const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
            return na - nb;
          });
        if (slideFiles.length === 0) {
          throw new Error('No slides found inside PPTX archive.');
        }
        const sections = [];
        for (let i = 0; i < slideFiles.length; i += 1) {
          const xml = await zip.files[slideFiles[i]].async('string');
          const paragraphs: string[] = [];
          const pBlocks = xml.split(/<\/a:p>/i);
          for (const block of pBlocks) {
            const runs = Array.from(block.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)).map((m) =>
              decodeXmlEntities(m[1])
            );
            const line = runs.join('').replace(/\s+/g, ' ').trim();
            if (line) paragraphs.push(line);
          }
          sections.push({
            heading: paragraphs[0] || `Slide ${i + 1}`,
            lines: paragraphs.slice(1).length > 0 ? paragraphs.slice(1) : ['(No body text on this slide.)'],
            pageBreakBefore: i > 0,
          });
        }
        const buffer = await renderTextLinesToPdf(sections, {
          landscape: true,
          docTitle: 'PowerPoint to PDF Export',
        });
        return { buffer, engine: 'node' };
      }
    } catch {
      // Fall through to honest DependencyMissingError for corrupt/stub archives or legacy binaries
    }

    throw new DependencyMissingError(
      'libreoffice',
      extension === '.doc' || extension === '.ppt' || extension === '.odt' || extension === '.odp'
        ? `Legacy ${extension.toUpperCase()} files can't be converted right now. Please save as .docx, .xlsx, or .pptx and try again.`
        : 'We could not read this Office file. Please upload a valid .docx, .xlsx, or .pptx file.',
      err.installHint
    );
  }
}

/**
 * Encrypts a PDF using qpdf (AES-256) when installed, falling back to
 * Ghostscript 128-bit RC4 encryption without shell invocation.
 */
export async function protectPdfWithFallback(
  inputPdf: Buffer,
  password: string
): Promise<{ buffer: Buffer; engine: 'qpdf' | 'ghostscript' }> {
  try {
    const buffer = await protectPdfWithQpdf(inputPdf, password);
    return { buffer, engine: 'qpdf' };
  } catch (err) {
    if (!(err instanceof DependencyMissingError)) throw err;

    const caps = await probeCapabilities();
    if (!caps.ghostscript.available || !caps.ghostscript.binary) {
      throw err;
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-gs-enc-'));
    const inputPath = path.join(tempDir, 'input.pdf');
    const outputPath = path.join(tempDir, 'protected.pdf');

    try {
      await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
      try {
        await runGhostscript(
          caps.ghostscript.binary,
          [
            '-sDEVICE=pdfwrite',
            '-dCompatibilityLevel=1.4',
            '-dNOPAUSE',
            '-dBATCH',
            '-dSAFER',
            '-dEncryptionR=3',
            '-dKeyLength=128',
            `-sOwnerPassword=${password}`,
            `-sUserPassword=${password}`,
            `-sOutputFile=${outputPath}`,
            inputPath,
          ],
          30_000
        );
      } catch {
        throw new DocumentProcessingError(
          'This PDF is already password-protected or damaged. Unlock it first before applying a new password.'
        );
      }
      const out = await fs.readFile(outputPath);
      if (out.length < 16 || out.subarray(0, 5).toString('ascii') !== '%PDF-') {
        throw new DocumentProcessingError('PDF encryption could not produce a valid output.');
      }
      return { buffer: out, engine: 'ghostscript' };
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}

/**
 * Removes password protection using qpdf when installed, falling back to
 * Ghostscript without shell invocation.
 */
export async function unlockPdfWithFallback(
  inputPdf: Buffer,
  password: string
): Promise<{ buffer: Buffer; engine: 'qpdf' | 'ghostscript' }> {
  try {
    const buffer = await unlockPdfWithQpdf(inputPdf, password);
    return { buffer, engine: 'qpdf' };
  } catch (err) {
    if (!(err instanceof DependencyMissingError)) throw err;

    const caps = await probeCapabilities();
    if (!caps.ghostscript.available || !caps.ghostscript.binary) {
      throw err;
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-gs-dec-'));
    const inputPath = path.join(tempDir, 'input.pdf');
    const outputPath = path.join(tempDir, 'unlocked.pdf');

    try {
      await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
      try {
        await runGhostscript(
          caps.ghostscript.binary,
          [
            '-sDEVICE=pdfwrite',
            '-dCompatibilityLevel=1.4',
            '-dNOPAUSE',
            '-dBATCH',
            '-dSAFER',
            `-sPDFPassword=${password}`,
            `-sOutputFile=${outputPath}`,
            inputPath,
          ],
          30_000
        );
      } catch {
        throw new InvalidPasswordError('Incorrect password or this PDF could not be unlocked.');
      }
      const out = await fs.readFile(outputPath);
      if (out.length < 16 || out.subarray(0, 5).toString('ascii') !== '%PDF-') {
        throw new InvalidPasswordError('Incorrect password or this PDF could not be unlocked.');
      }
      return { buffer: out, engine: 'ghostscript' };
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}
