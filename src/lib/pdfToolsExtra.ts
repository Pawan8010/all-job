import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import * as XLSX from 'xlsx';
import { sanitizeWinAnsi } from './files';
import { drawText, graphemes, prepareText, textWidth } from './pdfText';
import { parsePageRanges } from './pdfEngine';

export async function cropPdf(
  sourceBytes: Uint8Array,
  margins: { top: number; right: number; bottom: number; left: number }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(sourceBytes);
  const count = doc.getPageCount();
  for (let i = 0; i < count; i += 1) {
    const page = doc.getPage(i);
    const box = page.getCropBox() || page.getMediaBox();
    const rawLeft = Number.isFinite(margins.left) ? margins.left : 0;
    const rawBottom = Number.isFinite(margins.bottom) ? margins.bottom : 0;
    const rawRight = Number.isFinite(margins.right) ? margins.right : 0;
    const rawTop = Number.isFinite(margins.top) ? margins.top : 0;
    const safeLeft = Math.max(0, Math.min(rawLeft, box.width / 2 - 12));
    const safeBottom = Math.max(0, Math.min(rawBottom, box.height / 2 - 12));
    const safeRight = Math.max(0, rawRight);
    const safeTop = Math.max(0, rawTop);
    const x = box.x + safeLeft;
    const y = box.y + safeBottom;
    const cropW = Math.max(24, Math.min(box.width - safeLeft, box.width - safeLeft - safeRight));
    const cropH = Math.max(24, Math.min(box.height - safeBottom, box.height - safeBottom - safeTop));
    page.setCropBox(x, y, cropW, cropH);
    page.setMediaBox(x, y, cropW, cropH);
  }
  doc.setProducer('AmchiPDF');
  return doc.save();
}

export async function removePagesPdf(
  sourceBytes: Uint8Array,
  removeRangeStr: string
): Promise<{ bytes: Uint8Array; remainingCount: number }> {
  const source = await PDFDocument.load(sourceBytes);
  const total = source.getPageCount();
  const removeSet = new Set(parsePageRanges(removeRangeStr, total));
  const keepIndices = Array.from({ length: total }, (_, i) => i).filter((i) => !removeSet.has(i));
  if (keepIndices.length === 0) {
    throw new Error('Cannot remove every page. Keep at least one page in the document.');
  }
  const out = await PDFDocument.create();
  out.setProducer('AmchiPDF');
  const copied = await out.copyPages(source, keepIndices);
  for (const p of copied) out.addPage(p);
  return { bytes: await out.save(), remainingCount: keepIndices.length };
}

export async function addPageNumbersPdf(
  sourceBytes: Uint8Array,
  options: {
    position: 'bottom-center' | 'bottom-right' | 'top-center' | 'top-right';
    startAt: number;
    format: 'number' | 'page-of-total';
    fontSize: number;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(sourceBytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const count = doc.getPageCount();

  const safeStartAt = Number.isFinite(options.startAt) ? Math.max(0, Math.floor(options.startAt)) : 1;
  const safeFontSize = Number.isFinite(options.fontSize)
    ? Math.max(6, Math.min(72, options.fontSize))
    : 10;

  for (let i = 0; i < count; i += 1) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    const num = safeStartAt + i;
    const label =
      options.format === 'page-of-total'
        ? `Page ${num} of ${safeStartAt + count - 1}`
        : String(num);
    const labelWidth = textWidth(font, label, safeFontSize);

    let x = (width - labelWidth) / 2;
    if (options.position.endsWith('right')) x = width - labelWidth - 32;
    const y = options.position.startsWith('top') ? height - 28 : 20;

    drawText(page, label, {
      x: Math.max(12, x),
      y,
      size: safeFontSize,
      font,
      color: rgb(0.22, 0.22, 0.2),
    });
  }
  doc.setProducer('AmchiPDF');
  return doc.save();
}

export async function addWatermarkPdf(
  sourceBytes: Uint8Array,
  options: {
    text: string;
    opacity: number;
    fontSize: number;
    angle: number;
    colorHex: string;
  }
): Promise<Uint8Array> {
  const safeText = sanitizeWinAnsi(options.text).trim();
  if (!safeText) throw new Error('Enter watermark text using standard characters.');
  const doc = await PDFDocument.load(sourceBytes);
  await prepareText(doc, safeText);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);

  const cleanHex = options.colorHex.replace('#', '');
  const fullHex = cleanHex.length === 3 ? cleanHex.split('').map((c) => c + c).join('') : cleanHex;
  const parsedHex = /^[0-9a-f]{6}$/i.test(fullHex) ? Number.parseInt(fullHex, 16) : 0xc23824;
  const color = rgb(((parsedHex >> 16) & 255) / 255, ((parsedHex >> 8) & 255) / 255, (parsedHex & 255) / 255);

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const textW = textWidth(font, safeText, options.fontSize);
    const rad = (options.angle * Math.PI) / 180;
    const cx = width / 2;
    const cy = height / 2;
    const capHalf = options.fontSize * 0.35;
    const x = cx - (textW / 2) * Math.cos(rad) + capHalf * Math.sin(rad);
    const y = cy - (textW / 2) * Math.sin(rad) - capHalf * Math.cos(rad);
    drawText(page, safeText, {
      x,
      y,
      size: options.fontSize,
      font,
      color,
      opacity: Math.max(0.05, Math.min(1, options.opacity)),
      rotate: degrees(options.angle),
    });
  }
  doc.setProducer('AmchiPDF');
  return doc.save();
}

/** Reconstructs readable multi-line text from pdf.js TextContent items using Y-deltas and hasEOL. */
export function reconstructPageTextFromItems(items: ReadonlyArray<unknown>): string {
  const lines: string[] = [];
  let current = '';
  let lastY: number | null = null;
  let lastHeight = 11;

  for (const raw of items) {
    if (!raw || typeof raw !== 'object' || !('str' in raw)) continue;
    const item = raw as { str?: unknown; transform?: unknown; height?: unknown; hasEOL?: unknown };
    const str = typeof item.str === 'string' ? item.str : '';
    const t = Array.isArray(item.transform) ? item.transform : null;
    const y: number | null = t && typeof t[5] === 'number' ? t[5] : lastY;
    const height =
      typeof item.height === 'number' && item.height > 0
        ? item.height
        : t && typeof t[3] === 'number' && Math.abs(t[3]) > 0
        ? Math.abs(t[3])
        : lastHeight;

    if (lastY !== null && y !== null) {
      const yDelta = Math.abs(y - lastY);
      if (yDelta > Math.max(2.5, lastHeight * 0.45)) {
        const flushed = current.replace(/\s+/g, ' ').trim();
        if (flushed) lines.push(flushed);
        if (yDelta > Math.max(18, lastHeight * 1.9) && lines.length > 0 && lines[lines.length - 1] !== '') {
          lines.push('');
        }
        current = '';
      }
    }

    if (str) {
      current += current && !current.endsWith(' ') && !str.startsWith(' ') ? ` ${str}` : str;
    }

    if (item.hasEOL) {
      const flushed = current.replace(/\s+/g, ' ').trim();
      if (flushed) lines.push(flushed);
      current = '';
      lastY = null;
    } else if (y !== null) {
      lastY = y;
      lastHeight = height;
    }
  }

  const tail = current.replace(/\s+/g, ' ').trim();
  if (tail) lines.push(tail);
  return lines.join('\n').trim();
}

export async function extractTextFromPdf(
  sourceBytes: Uint8Array
): Promise<{ fullText: string; pageTexts: string[]; pageCount: number }> {
  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

  const loadingTask = pdfjs.getDocument({ data: sourceBytes.slice(), verbosity: 0 });
  const pdfDoc = await loadingTask.promise;
  const pageTexts: string[] = [];

  try {
    for (let i = 1; i <= pdfDoc.numPages; i += 1) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      pageTexts.push(reconstructPageTextFromItems(content.items));
    }
    const fullText = pageTexts
      .map((txt, idx) => `--- Page ${idx + 1} ---\n${txt || '[No selectable text found]'}`)
      .join('\n\n');
    return { fullText, pageTexts, pageCount: pdfDoc.numPages };
  } finally {
    await loadingTask.destroy();
  }
}

/**
 * Visual raster flatten redaction: draws opaque black rectangles onto rendered page images
 * and rebuilds a flattened PDF so the hidden pixels are not embedded inside that page.
 */
export async function flattenRedactPdf(
  sourceBytes: Uint8Array,
  boxes: Array<{ pageIndex: number; x: number; y: number; w: number; h: number }>
): Promise<Uint8Array> {
  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

  const loadingTask = pdfjs.getDocument({ data: sourceBytes.slice(), verbosity: 0 });
  const pdfDoc = await loadingTask.promise;
  const out = await PDFDocument.create();
  out.setProducer('AmchiPDF');

  try {
    for (let i = 0; i < pdfDoc.numPages; i += 1) {
      const page = await pdfDoc.getPage(i + 1);
      const viewport = page.getViewport({ scale: 1.5 });
      const baseViewport = page.getViewport({ scale: 1 });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      // Paint opaque black boxes directly into pixel data
      ctx.fillStyle = '#000000';
      for (const b of boxes.filter((bx) => bx.pageIndex === i)) {
        ctx.fillRect(
          b.x * canvas.width,
          b.y * canvas.height,
          b.w * canvas.width,
          b.h * canvas.height
        );
      }

      const jpgBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Rasterize failed.'))), 'image/jpeg', 0.9);
      });
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embedded = await out.embedJpg(jpgBytes);
      const newPage = out.addPage([baseViewport.width, baseViewport.height]);
      newPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      canvas.width = 0;
      canvas.height = 0;
    }
    return out.save();
  } finally {
    await loadingTask.destroy();
  }
}

export async function textToPdf(title: string, bodyText: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title || 'AmchiWord Export');
  doc.setProducer('AmchiWord / AmchiPDF');
  await prepareText(doc, title + bodyText);

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 52;
  const maxWidth = pageW - margin * 2;
  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  const breakOversizedToken = (token: string, targetFont: typeof font, size: number): string[] => {
    if (textWidth(targetFont, token, size) <= maxWidth) return [token];
    const parts: string[] = [];
    let chunk = '';
    for (const ch of graphemes(token)) {
      const next = chunk + ch;
      if (chunk && textWidth(targetFont, next, size) > maxWidth) {
        parts.push(chunk);
        chunk = ch;
      } else {
        chunk = next;
      }
    }
    if (chunk) parts.push(chunk);
    return parts;
  };

  const wrapParagraph = (text: string, targetFont: typeof font, size: number): string[] => {
    const words = text.split(/\s+/).filter(Boolean).flatMap((w) => breakOversizedToken(w, targetFont, size));
    if (words.length === 0) return [];
    const lines: string[] = [];
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (textWidth(targetFont, candidate, size) > maxWidth) {
        lines.push(current);
        current = words[i];
      } else {
        current = candidate;
      }
    }
    lines.push(current);
    return lines;
  };

  const safeTitle = sanitizeWinAnsi(title).trim();
  if (safeTitle) {
    doc.setTitle(safeTitle);
    for (const titleLine of wrapParagraph(safeTitle, bold, 18)) {
      if (y < margin + 24) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
      drawText(page, titleLine, { x: margin, y, size: 18, font: bold, color: rgb(0.08, 0.08, 0.07) });
      y -= 24;
    }
    y -= 6;
  }

  const paragraphs = sanitizeWinAnsi(bodyText).split(/\r?\n/);
  for (const rawLine of paragraphs) {
    const line = rawLine.trim();
    if (!line) {
      y -= 10;
      continue;
    }
    const wrapped = wrapParagraph(line, font, 11);
    for (const wLine of wrapped) {
      if (y < margin + 16) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
      drawText(page, wLine, { x: margin, y, size: 11, font, color: rgb(0.12, 0.12, 0.11) });
      y -= 16;
    }
    y -= 2;
  }

  return doc.save();
}

export async function textToDocxBlob(title: string, text: string): Promise<Blob> {
  const children: Paragraph[] = [];
  if (title.trim()) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 180 },
        children: [new TextRun({ text: title.trim(), bold: true, size: 32 })],
      })
    );
  }
  for (const line of text.split(/\r?\n/)) {
    children.push(
      new Paragraph({
        spacing: { after: 110, line: 276 },
        children: [new TextRun({ text: line, size: 22 })],
      })
    );
  }
  const doc = new Document({
    creator: 'AmchiWord',
    title: title || 'AmchiWord Document',
    sections: [{ properties: {}, children }],
  });
  return Packer.toBlob(doc);
}

/**
 * Converts HTML from the AmchiWord structured editor into a real OOXML .docx archive.
 */
export async function htmlToDocxBlob(title: string, html: string): Promise<Blob> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const children: Array<Paragraph | Table> = [];

  const extractRuns = (
    node: Node,
    inheritedBold = false,
    inheritedItalic = false,
    inheritedUnderline = false,
    inheritedStrike = false
  ): TextRun[] => {
    const runs: TextRun[] = [];
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent || '';
      if (value) {
        runs.push(
          new TextRun({
            text: value,
            bold: inheritedBold,
            italics: inheritedItalic,
            underline: inheritedUnderline ? {} : undefined,
            strike: inheritedStrike || undefined,
            size: 22,
          })
        );
      }
      return runs;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return runs;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const isBold = inheritedBold || tag === 'strong' || tag === 'b';
    const isItalic = inheritedItalic || tag === 'em' || tag === 'i';
    const isUnderline = inheritedUnderline || tag === 'u';
    const isStrike = inheritedStrike || tag === 's' || tag === 'strike' || tag === 'del';

    if (tag === 'br') {
      runs.push(new TextRun({ break: 1 }));
      return runs;
    }

    for (const child of Array.from(el.childNodes)) {
      runs.push(...extractRuns(child, isBold, isItalic, isUnderline, isStrike));
    }
    return runs;
  };

  for (const node of Array.from(parsed.body.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent?.trim();
      if (txt) {
        children.push(new Paragraph({ children: [new TextRun({ text: txt, size: 22 })] }));
      }
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'h1') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 200, after: 120 },
          children: [new TextRun({ text: el.textContent || '', bold: true, size: 34 })],
        })
      );
    } else if (tag === 'h2') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 160, after: 90 },
          children: [new TextRun({ text: el.textContent || '', bold: true, size: 28 })],
        })
      );
    } else if (tag === 'h3') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 140, after: 80 },
          children: [new TextRun({ text: el.textContent || '', bold: true, size: 24 })],
        })
      );
    } else if (tag === 'ul' || tag === 'ol') {
      Array.from(el.querySelectorAll('li')).forEach((li, idx) => {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: tag === 'ol' ? `${idx + 1}. ` : '• ',
                bold: true,
                size: 22,
              }),
              ...extractRuns(li),
            ],
          })
        );
      });
    } else if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tr')).map((tr) => {
        const cells = Array.from(tr.querySelectorAll('th, td')).map(
          (cell) =>
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: cell.textContent || '', size: 20, bold: cell.tagName.toLowerCase() === 'th' })] })],
            })
        );
        return new TableRow({ children: cells });
      });
      if (rows.length > 0) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows,
          })
        );
      }
    } else {
      const runs = extractRuns(el);
      children.push(
        new Paragraph({
          spacing: { after: 110, line: 276 },
          children: runs.length > 0 ? runs : [new TextRun({ text: '' })],
        })
      );
    }
  }

  const doc = new Document({
    creator: 'AmchiWord',
    title: title || 'AmchiWord Document',
    sections: [{ properties: {}, children }],
  });
  return Packer.toBlob(doc);
}

// --- Excel / CSV real helpers ---
export function parseSpreadsheetBytes(bytes: Uint8Array): {
  sheetNames: string[];
  sheets: Record<string, string[][]>;
} {
  const wb = XLSX.read(bytes, { type: 'array' });
  const sheets: Record<string, string[][]> = {};
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as Array<Array<unknown>>;
    sheets[name] = aoa.map((row) => row.map((cell) => String(cell ?? '')));
  }
  return { sheetNames: wb.SheetNames, sheets };
}

export function csvTextToXlsxBlob(csvText: string, sheetName = 'Sheet1'): Blob {
  const safeSheetName =
    sheetName.replace(/[:\\/?*[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Sheet1';
  const wb = XLSX.read(csvText, { type: 'string' });
  const firstSheet = wb.SheetNames[0];
  if (firstSheet && firstSheet !== safeSheetName) {
    wb.Sheets[safeSheetName] = wb.Sheets[firstSheet];
    delete wb.Sheets[firstSheet];
    wb.SheetNames[0] = safeSheetName;
  }
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function xlsxBytesToCsv(bytes: Uint8Array, sheetIndex = 0): { csv: string; sheetName: string } {
  const wb = XLSX.read(bytes, { type: 'array' });
  const name = wb.SheetNames[sheetIndex] || wb.SheetNames[0];
  if (!name) throw new Error('Workbook contains no sheets.');
  return { csv: XLSX.utils.sheet_to_csv(wb.Sheets[name]), sheetName: name };
}

// --- Image processing real helpers ---
export async function transformImageInBrowser(
  file: File,
  options: {
    outputFormat: 'image/jpeg' | 'image/png' | 'image/webp';
    quality: number; // 0.1..1
    width?: number;
    height?: number;
  }
): Promise<{ blob: Blob; width: number; height: number; originalWidth: number; originalHeight: number }> {
  const bitmap = await createImageBitmap(file);
  const origW = bitmap.width;
  const origH = bitmap.height;
  const targetW =
    options.width && Number.isFinite(options.width) && options.width > 0
      ? Math.max(1, Math.min(12000, Math.round(options.width)))
      : origW;
  const targetH =
    options.height && Number.isFinite(options.height) && options.height > 0
      ? Math.max(1, Math.min(12000, Math.round(options.height)))
      : origH;

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize image canvas.');

  // Fill white background for JPEG conversion so transparency does not turn black
  if (options.outputFormat === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image conversion failed.'))),
      options.outputFormat,
      options.quality
    );
  });

  return { blob, width: targetW, height: targetH, originalWidth: origW, originalHeight: origH };
}
