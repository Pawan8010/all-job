import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';
import * as XLSX from 'xlsx';
import PptxGenJS from 'pptxgenjs';
import { getConfig } from './configStore.ts';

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
      installHint: 'apt-get update && apt-get install -y tesseract-ocr tesseract-ocr-eng',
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

export async function compressPdfWithGhostscript(
  inputPdf: Buffer,
  preset: CompressionPreset
): Promise<Buffer> {
  const caps = await probeCapabilities();
  if (!caps.ghostscript.available || !caps.ghostscript.binary) {
    throw new DependencyMissingError(
      'ghostscript',
      'Ghostscript is not installed on this server.',
      caps.ghostscript.installHint
    );
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-gs-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'output.pdf');

  try {
    await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
    await execFileAsync(
      caps.ghostscript.binary,
      [
        '-sDEVICE=pdfwrite',
        '-dCompatibilityLevel=1.4',
        `-dPDFSETTINGS=${PRESET_MAP[preset]}`,
        '-dNOPAUSE',
        '-dQUIET',
        '-dBATCH',
        '-dSAFER',
        `-sOutputFile=${outputPath}`,
        inputPath,
      ],
      { timeout: 45_000, maxBuffer: 1024 * 1024 * 2 }
    );

    const compressed = await fs.readFile(outputPath);
    if (compressed.length < 16 || compressed.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new Error('Compression produced an invalid PDF output.');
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

  const pdfDoc = await loadingTask.promise;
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
  const pages = await extractPdfStructuredPages(inputPdf);
  const children: Paragraph[] = [];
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
      'LibreOffice (soffice) is not installed on this server.',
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

    await execFileAsync(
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
      { timeout: 60_000, maxBuffer: 1024 * 1024 * 4 }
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
      'OCRmyPDF and Tesseract are not installed on this server.',
      `${caps.tesseract.installHint} && ${caps.ocrmypdf.installHint}`
    );
  }

  const safeLang = /^[a-z]{3}(\+[a-z]{3})?$/.test(lang) ? lang : 'eng';
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-ocr-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'output.pdf');

  try {
    await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
    await execFileAsync(
      caps.ocrmypdf.binary,
      ['--skip-text', '--language', safeLang, inputPath, outputPath],
      { timeout: 90_000, maxBuffer: 1024 * 1024 * 4 }
    );
    const out = await fs.readFile(outputPath);
    if (out.length < 16 || out.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new Error('OCR produced an invalid PDF output.');
    }
    return out;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

export async function protectPdfWithQpdf(inputPdf: Buffer, password: string): Promise<Buffer> {
  const caps = await probeCapabilities();
  if (!caps.qpdf.available || !caps.qpdf.binary) {
    throw new DependencyMissingError(
      'qpdf',
      'qpdf is not installed on this server for AES-256 PDF encryption.',
      caps.qpdf.installHint
    );
  }
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-qpdf-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'protected.pdf');

  try {
    await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
    await execFileAsync(
      caps.qpdf.binary,
      ['--encrypt', password, password, '256', '--', inputPath, outputPath],
      { timeout: 30_000, maxBuffer: 1024 * 1024 * 2 }
    );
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
      'qpdf is not installed on this server for password removal.',
      caps.qpdf.installHint
    );
  }
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amchipdf-qpdf-'));
  const inputPath = path.join(tempDir, 'input.pdf');
  const outputPath = path.join(tempDir, 'unlocked.pdf');

  try {
    await fs.writeFile(inputPath, inputPdf, { mode: 0o600 });
    await execFileAsync(
      caps.qpdf.binary,
      [`--password=${password}`, '--decrypt', inputPath, outputPath],
      { timeout: 30_000, maxBuffer: 1024 * 1024 * 2 }
    );
    return await fs.readFile(outputPath);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}
