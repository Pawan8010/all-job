import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { sanitizeWinAnsi } from './files';
import { drawText, graphemes, prepareText, textWidth } from './pdfText';
import { renderPdfPageToCanvas } from './pdfEngine';

export { sanitizeWinAnsi };

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
  pageCount: number;
}

export interface DiffLine {
  type: 'same' | 'added' | 'removed';
  lineA?: number;
  lineB?: number;
  text: string;
}

export interface PdfTextDiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
  same: number;
}

export type DocPageSize = 'a4' | 'letter';

const PAGE_DIMS: Record<DocPageSize, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

/** Read PDF document metadata dictionary using pdf-lib */
export async function readPdfMetadata(bytes: Uint8Array): Promise<PdfMetadataInfo> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const rawKeywords = doc.getKeywords();
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: Array.isArray(rawKeywords) ? rawKeywords.join(', ') : String(rawKeywords || ''),
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    creationDate: doc.getCreationDate()?.toISOString().slice(0, 10) || '',
    modificationDate: doc.getModificationDate()?.toISOString().slice(0, 10) || '',
    pageCount: doc.getPageCount(),
  };
}

/** Update PDF metadata fields and return updated bytes */
export async function updatePdfMetadata(
  bytes: Uint8Array,
  meta: Pick<PdfMetadataInfo, 'title' | 'author' | 'subject' | 'keywords' | 'creator' | 'producer'>
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  doc.setTitle(meta.title.trim());
  doc.setAuthor(meta.author.trim());
  doc.setSubject(meta.subject.trim());
  const kwList = meta.keywords
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  doc.setKeywords(kwList);
  doc.setCreator(meta.creator.trim());
  doc.setProducer(meta.producer.trim());
  doc.setModificationDate(new Date());
  return doc.save();
}

/** Strip all descriptive metadata for maximum document privacy */
export async function stripPdfMetadata(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('');
  doc.setProducer('');
  return doc.save();
}

/** Flatten interactive AcroForm fields (vector-preserving) or full visual raster flatten */
export async function flattenPdf(
  bytes: Uint8Array,
  mode: 'forms' | 'raster',
  options?: { scale?: number; jpegQuality?: number }
): Promise<{ bytes: Uint8Array; flattenedFields: number; pageCount: number }> {
  if (mode === 'forms') {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const form = doc.getForm();
    const fields = form.getFields();
    const count = fields.length;
    if (count > 0) {
      form.flatten();
    }
    const saved = await doc.save();
    return { bytes: saved, flattenedFields: count, pageCount: doc.getPageCount() };
  }

  const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const pageCount = src.getPageCount();
  const out = await PDFDocument.create();
  const scale = options?.scale ?? 1.5;
  const quality = options?.jpegQuality ?? 0.85;

  for (let i = 0; i < pageCount; i++) {
    const srcPage = src.getPage(i);
    const { width, height } = srcPage.getSize();
    const canvas = document.createElement('canvas');
    await renderPdfPageToCanvas(bytes, i, canvas, scale);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    canvas.width = 0;
    canvas.height = 0;
    const imgBytes = dataUrlToBytes(dataUrl);
    const embedded = await out.embedJpg(imgBytes);
    const page = out.addPage([width, height]);
    page.drawImage(embedded, { x: 0, y: 0, width, height });
  }

  return { bytes: await out.save(), flattenedFields: 0, pageCount };
}

/** Convert every PDF page into true ITU-R BT.709 grayscale PDF */
export async function grayscalePdf(
  bytes: Uint8Array,
  options?: { scale?: number; contrast?: number; jpegQuality?: number }
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const pageCount = src.getPageCount();
  const out = await PDFDocument.create();
  const scale = options?.scale ?? 1.6;
  const contrast = options?.contrast ?? 1.08;
  const quality = options?.jpegQuality ?? 0.82;

  for (let i = 0; i < pageCount; i++) {
    const { width, height } = src.getPage(i).getSize();
    const canvas = document.createElement('canvas');
    await renderPdfPageToCanvas(bytes, i, canvas, scale);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let p = 0; p < d.length; p += 4) {
        const lum = 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2];
        const boosted = Math.max(0, Math.min(255, Math.round((lum - 128) * contrast + 128)));
        d[p] = boosted;
        d[p + 1] = boosted;
        d[p + 2] = boosted;
      }
      ctx.putImageData(imgData, 0, 0);
    }
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    canvas.width = 0;
    canvas.height = 0;
    const embedded = await out.embedJpg(dataUrlToBytes(dataUrl));
    const page = out.addPage([width, height]);
    page.drawImage(embedded, { x: 0, y: 0, width, height });
  }

  return { bytes: await out.save(), pageCount };
}

/** Line-by-line LCS text diff for comparing two PDFs */
export function computeLineDiff(textA: string, textB: string): PdfTextDiffResult {
  const a = textA
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd());
  const b = textB
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd());

  // Guard huge documents so diff stays responsive
  const MAX_LINES = 450;
  const linesA = a.slice(0, MAX_LINES);
  const linesB = b.slice(0, MAX_LINES);
  const m = linesA.length;
  const n = linesB.length;

  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (linesA[i] === linesB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  let same = 0;

  while (i < m && j < n) {
    if (linesA[i] === linesB[j]) {
      lines.push({ type: 'same', lineA: i + 1, lineB: j + 1, text: linesA[i] });
      same++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: 'removed', lineA: i + 1, text: linesA[i] });
      removed++;
      i++;
    } else {
      lines.push({ type: 'added', lineB: j + 1, text: linesB[j] });
      added++;
      j++;
    }
  }
  while (i < m) {
    lines.push({ type: 'removed', lineA: i + 1, text: linesA[i] });
    removed++;
    i++;
  }
  while (j < n) {
    lines.push({ type: 'added', lineB: j + 1, text: linesB[j] });
    added++;
    j++;
  }

  return { lines, added, removed, same };
}

interface StructuredBlock {
  kind: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'quote' | 'code' | 'hr';
  text: string;
}

function wrapTextLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const safe = sanitizeWinAnsi(text);
  const rawWords = safe.split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [''];

  const breakOversized = (word: string): string[] => {
    if (textWidth(font, word, size) <= maxWidth) return [word];
    const parts: string[] = [];
    let chunk = '';
    for (const ch of graphemes(word)) {
      const next = chunk + ch;
      if (chunk && textWidth(font, next, size) > maxWidth) {
        parts.push(chunk);
        chunk = ch;
      } else {
        chunk = next;
      }
    }
    if (chunk) parts.push(chunk);
    return parts;
  };

  const words = rawWords.flatMap(breakOversized);
  const out: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (textWidth(font, candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      out.push(current);
      current = words[i];
    }
  }
  out.push(current);
  return out;
}

async function renderBlocksToPdf(
  blocks: StructuredBlock[],
  options?: { pageSize?: DocPageSize; marginPt?: number; docTitle?: string }
): Promise<Uint8Array> {
  const pageSize = options?.pageSize ?? 'a4';
  const [pageW, pageH] = PAGE_DIMS[pageSize];
  const margin = Math.max(24, Math.min(96, options?.marginPt ?? 50));
  const contentW = pageW - margin * 2;

  const pdf = await PDFDocument.create();
  if (options?.docTitle) pdf.setTitle(sanitizeWinAnsi(options.docTitle));
  pdf.setCreator('AmchiPDF');
  pdf.setProducer('AmchiPDF');

  await prepareText(pdf, blocks);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const mono = await pdf.embedFont(StandardFonts.Courier);

  let page = pdf.addPage([pageW, pageH]);
  let y = pageH - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 18) {
      page = pdf.addPage([pageW, pageH]);
      y = pageH - margin;
    }
  };

  for (const block of blocks) {
    if (block.kind === 'hr') {
      ensureSpace(18);
      y -= 8;
      page.drawLine({
        start: { x: margin, y },
        end: { x: pageW - margin, y },
        thickness: 0.8,
        color: rgb(0.8, 0.8, 0.84),
      });
      y -= 12;
      continue;
    }

    if (block.kind === 'code') {
      const rawCodeLines = sanitizeWinAnsi(block.text).split('\n');
      const codeLines = rawCodeLines.flatMap((ln) =>
        ln.length === 0 ? [''] : wrapTextLines(ln, mono, 9.2, contentW - 20)
      );
      const lineH = 13;
      let offset = 0;
      while (offset < codeLines.length) {
        let available = Math.floor((y - margin - 32) / lineH);
        if (available < 1) {
          page = pdf.addPage([pageW, pageH]);
          y = pageH - margin;
          available = Math.max(1, Math.floor((y - margin - 32) / lineH));
        }
        const chunk = codeLines.slice(offset, offset + available);
        const drawH = chunk.length * lineH + 14;
        page.drawRectangle({
          x: margin,
          y: y - drawH,
          width: contentW,
          height: drawH,
          color: rgb(0.95, 0.95, 0.97),
          borderColor: rgb(0.86, 0.86, 0.9),
          borderWidth: 0.6,
        });
        let cy = y - 16;
        for (const ln of chunk) {
          drawText(page, ln, {
            x: margin + 10,
            y: cy,
            size: 9.2,
            font: mono,
            color: rgb(0.16, 0.17, 0.22),
          });
          cy -= lineH;
        }
        y -= drawH + 10;
        offset += chunk.length;
      }
      continue;
    }

    let font = regular;
    let size = 10.5;
    let lineH = 15.5;
    let color = rgb(0.2, 0.2, 0.24);
    let indent = 0;
    let spaceAfter = 8;

    if (block.kind === 'h1') {
      font = bold;
      size = 20;
      lineH = 26;
      color = rgb(0.11, 0.11, 0.14);
      spaceAfter = 10;
      y -= 4;
    } else if (block.kind === 'h2') {
      font = bold;
      size = 15;
      lineH = 21;
      color = rgb(0.14, 0.14, 0.18);
      spaceAfter = 7;
      y -= 6;
    } else if (block.kind === 'h3') {
      font = bold;
      size = 12;
      lineH = 17;
      color = rgb(0.18, 0.18, 0.22);
      spaceAfter = 5;
      y -= 4;
    } else if (block.kind === 'li') {
      indent = 16;
      spaceAfter = 4;
    } else if (block.kind === 'quote') {
      font = italic;
      color = rgb(0.32, 0.32, 0.38);
      indent = 16;
      spaceAfter = 8;
    }

    const wrapped = wrapTextLines(block.text, font, size, contentW - indent);
    for (let li = 0; li < wrapped.length; li++) {
      ensureSpace(lineH + 4);
      if (block.kind === 'li' && li === 0) {
        drawText(page, '•', {
          x: margin + 5,
          y: y - size,
          size,
          font: bold,
          color: rgb(0.76, 0.22, 0.14),
        });
      }
      if (block.kind === 'quote') {
        page.drawLine({
          start: { x: margin + 4, y: y - 1 },
          end: { x: margin + 4, y: y - lineH + 1 },
          thickness: 2.5,
          color: rgb(0.76, 0.22, 0.14),
        });
      }
      drawText(page, wrapped[li], {
        x: margin + indent,
        y: y - size,
        size,
        font,
        color,
      });
      y -= lineH;
    }
    y -= spaceAfter;
  }

  // Subtle footer page numbering
  const totalPages = pdf.getPageCount();
  for (let i = 0; i < totalPages; i++) {
    const pg = pdf.getPage(i);
    const label = `${i + 1} / ${totalPages}`;
    const w = textWidth(regular, label, 8.5);
    drawText(pg, label, {
      x: (pageW - w) / 2,
      y: Math.max(16, margin * 0.48),
      size: 8.5,
      font: regular,
      color: rgb(0.45, 0.45, 0.5),
    });
  }

  return pdf.save();
}

function stripInlineMd(line: string): string {
  return line
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/(^|[\s([{"'])_([^_\n]+)_(?=$|[\s.,;:!?)\]}"'])/g, '$1$2');
}

/** Parse Markdown text into structured blocks */
export function parseMarkdownBlocks(markdown: string): StructuredBlock[] {
  const rawLines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: StructuredBlock[] = [];
  let inCode = false;
  let codeBuf: string[] = [];

  for (const raw of rawLines) {
    if (raw.trim().startsWith('```')) {
      if (inCode) {
        blocks.push({ kind: 'code', text: codeBuf.join('\n') });
        codeBuf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(raw);
      continue;
    }
    const line = raw.trim();
    if (!line) continue;
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push({ kind: 'hr', text: '' });
    } else if (line.startsWith('### ')) {
      blocks.push({ kind: 'h3', text: stripInlineMd(line.slice(4)) });
    } else if (line.startsWith('## ')) {
      blocks.push({ kind: 'h2', text: stripInlineMd(line.slice(3)) });
    } else if (line.startsWith('# ')) {
      blocks.push({ kind: 'h1', text: stripInlineMd(line.slice(2)) });
    } else if (line.startsWith('> ')) {
      blocks.push({ kind: 'quote', text: stripInlineMd(line.slice(2)) });
    } else if (/^[-*+]\s+/.test(line)) {
      blocks.push({ kind: 'li', text: stripInlineMd(line.replace(/^[-*+]\s+/, '')) });
    } else if (/^\d+\.\s+/.test(line)) {
      blocks.push({ kind: 'li', text: stripInlineMd(line) });
    } else {
      blocks.push({ kind: 'p', text: stripInlineMd(line) });
    }
  }
  if (inCode && codeBuf.length > 0) {
    blocks.push({ kind: 'code', text: codeBuf.join('\n') });
  }
  if (blocks.length === 0) {
    blocks.push({ kind: 'p', text: '(Empty document)' });
  }
  return blocks;
}

/** Generate a real downloadable PDF from Markdown */
export async function markdownToPdfBytes(
  markdown: string,
  options?: { pageSize?: DocPageSize; marginPt?: number; docTitle?: string }
): Promise<Uint8Array> {
  return renderBlocksToPdf(parseMarkdownBlocks(markdown), options);
}

/** Parse HTML safely via DOMParser (no script execution) and generate a real downloadable PDF */
export async function htmlToPdfBytes(
  html: string,
  options?: { pageSize?: DocPageSize; marginPt?: number; docTitle?: string }
): Promise<Uint8Array> {
  const blocks: StructuredBlock[] = [];
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const title = doc.title || options?.docTitle;

    // Remove unsafe or non-visual elements
    doc.querySelectorAll('script, style, noscript, iframe, object, embed').forEach((el) => el.remove());

    const walk = (node: Node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as Element;
      const tag = el.tagName.toLowerCase();
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();

      if (tag === 'hr') {
        blocks.push({ kind: 'hr', text: '' });
        return;
      }
      if (tag === 'pre') {
        blocks.push({ kind: 'code', text: el.textContent || '' });
        return;
      }
      if (tag === 'h1') {
        if (text) blocks.push({ kind: 'h1', text });
        return;
      }
      if (tag === 'h2') {
        if (text) blocks.push({ kind: 'h2', text });
        return;
      }
      if (tag === 'h3' || tag === 'h4') {
        if (text) blocks.push({ kind: 'h3', text });
        return;
      }
      if (tag === 'blockquote') {
        if (text) blocks.push({ kind: 'quote', text });
        return;
      }
      if (tag === 'li') {
        if (text) blocks.push({ kind: 'li', text });
        return;
      }
      if (tag === 'tr') {
        const cells = Array.from(el.querySelectorAll('th, td'))
          .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
          .filter(Boolean);
        if (cells.length > 0) {
          blocks.push({ kind: 'p', text: cells.join('   |   ') });
        }
        return;
      }
      if (tag === 'p') {
        if (text) blocks.push({ kind: 'p', text });
        return;
      }
      const BLOCK_TAGS = new Set(['div', 'section', 'article', 'main', 'header', 'footer', 'p', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'table', 'tbody', 'thead', 'tr', 'blockquote', 'pre', 'hr']);
      const hasBlockChild = Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName.toLowerCase()));
      if (!hasBlockChild) {
        if (text && !['title', 'meta', 'link'].includes(tag)) {
          blocks.push({ kind: 'p', text });
        }
        return;
      }
      let inlineBuf = '';
      const flushInline = () => {
        const cleaned = inlineBuf.replace(/\s+/g, ' ').trim();
        if (cleaned) blocks.push({ kind: 'p', text: cleaned });
        inlineBuf = '';
      };
      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          inlineBuf += child.textContent || '';
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const childTag = (child as Element).tagName.toLowerCase();
          if (BLOCK_TAGS.has(childTag)) {
            flushInline();
            walk(child);
          } else {
            inlineBuf += child.textContent || '';
          }
        }
      }
      flushInline();
    };

    walk(doc.body);
    if (blocks.length === 0) {
      const fallback = (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
      blocks.push({ kind: 'p', text: fallback || '(Empty HTML document)' });
    }
    return renderBlocksToPdf(blocks, { ...options, docTitle: title });
  }

  // Non-DOM fallback (e.g. Node unit tests)
  const stripped = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/(p|h1|h2|h3|li|div|tr|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  for (const line of stripped) {
    blocks.push({ kind: 'p', text: line });
  }
  return renderBlocksToPdf(blocks.length ? blocks : [{ kind: 'p', text: '(Empty HTML document)' }], options);
}

/** Build a print-ready PDF containing a high-resolution QR code image and optional caption */
export async function generateQrPdfBytes(
  pngDataUrl: string,
  options?: { caption?: string; subtext?: string; pageSize?: DocPageSize }
): Promise<Uint8Array> {
  const [pageW, pageH] = PAGE_DIMS[options?.pageSize ?? 'a4'];
  const pdf = await PDFDocument.create();
  pdf.setTitle(sanitizeWinAnsi(options?.caption || 'AmchiPDF QR Code'));
  pdf.setCreator('AmchiPDF');

  await prepareText(pdf, [options?.caption, options?.subtext]);
  const page = pdf.addPage([pageW, pageH]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  const img = await pdf.embedPng(dataUrlToBytes(pngDataUrl));
  const qrSize = Math.min(300, pageW - 140);
  const qrX = (pageW - qrSize) / 2;
  const qrY = (pageH - qrSize) / 2 + 20;

  if (options?.caption?.trim()) {
    const cap = sanitizeWinAnsi(options.caption.trim());
    const maxCapW = pageW - 80;
    let capSize = 22;
    while (capSize > 11 && textWidth(bold, cap, capSize) > maxCapW) {
      capSize -= 1;
    }
    const cw = textWidth(bold, cap, capSize);
    drawText(page, cap, {
      x: Math.max(40, (pageW - cw) / 2),
      y: qrY + qrSize + 44,
      size: capSize,
      font: bold,
      color: rgb(0.14, 0.14, 0.18),
    });
  }

  page.drawRectangle({
    x: qrX - 18,
    y: qrY - 18,
    width: qrSize + 36,
    height: qrSize + 36,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.86, 0.86, 0.9),
    borderWidth: 1,
  });
  page.drawImage(img, { x: qrX, y: qrY, width: qrSize, height: qrSize });

  if (options?.subtext?.trim()) {
    const sub = sanitizeWinAnsi(options.subtext.trim()).slice(0, 90);
    const sw = textWidth(regular, sub, 11);
    drawText(page, sub, {
      x: Math.max(40, (pageW - sw) / 2),
      y: qrY - 46,
      size: 11,
      font: regular,
      color: rgb(0.38, 0.38, 0.44),
    });
  }

  return pdf.save();
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] || '';
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}
