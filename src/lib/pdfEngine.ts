import JSZip from 'jszip';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import type { OrganizePageItem, PdfAnnotation } from '../types';
import { sanitizeClientFilename, sanitizeWinAnsi } from './files';
import { drawText, prepareText, textWidth } from './pdfText';

// Lazily configure pdfjs-dist in browser with local Vite-bundled worker (no external CDN)
let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

export async function getPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const [pdfjs, workerModule] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ]);
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
      return pdfjs;
    })();
  }
  return pdfjsPromise;
}

export function parsePageRanges(raw: string, totalPages: number): number[] {
  const trimmed = raw.trim();
  if (!trimmed) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }

  const indices: number[] = [];
  const seen = new Set<number>();
  const parts = trimmed.split(',');

  for (const part of parts) {
    const token = part.trim();
    if (!token) continue;

    if (/^\d+$/.test(token)) {
      const pageNum = Number(token);
      if (pageNum < 1 || pageNum > totalPages) {
        throw new Error(`Page ${pageNum} is out of range (1–${totalPages}).`);
      }
      if (!seen.has(pageNum - 1)) {
        seen.add(pageNum - 1);
        indices.push(pageNum - 1);
      }
      continue;
    }

    const match = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!match) {
      throw new Error(`Invalid page range "${token}". Use formats like 1-3, 5, 7-9.`);
    }

    const start = Number(match[1]);
    const end = Number(match[2]);
    if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
      throw new Error(`Range ${start}-${end} exceeds document length (${totalPages} pages).`);
    }

    const step = start <= end ? 1 : -1;
    for (let p = start; step === 1 ? p <= end : p >= end; p += step) {
      if (!seen.has(p - 1)) {
        seen.add(p - 1);
        indices.push(p - 1);
      }
    }
  }

  if (indices.length === 0) {
    throw new Error('No valid pages selected.');
  }

  return indices;
}

export async function inspectPdf(bytes: Uint8Array): Promise<{
  pageCount: number;
  pages: Array<{ index: number; widthPt: number; heightPt: number; rotation: number }>;
}> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const count = doc.getPageCount();
  const pages = Array.from({ length: count }, (_, index) => {
    const page = doc.getPage(index);
    const { width, height } = page.getSize();
    return {
      index,
      widthPt: width,
      heightPt: height,
      rotation: page.getRotation().angle % 360,
    };
  });
  return { pageCount: count, pages };
}

export async function renderPdfThumbnails(
  bytes: Uint8Array,
  options: { maxWidth?: number; pageIndices?: number[] } = {}
): Promise<string[]> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    verbosity: 0,
  });
  const pdfDoc = await loadingTask.promise;

  try {
    const targetWidth = options.maxWidth ?? 240;
    const indices =
      options.pageIndices ?? Array.from({ length: pdfDoc.numPages }, (_, i) => i);
    const urls: string[] = [];

    for (const idx of indices) {
      const page = await pdfDoc.getPage(idx + 1);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2, targetWidth / Math.max(baseViewport.width, 1));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        urls.push('');
        continue;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport,
        canvas,
      }).promise;

      urls.push(canvas.toDataURL('image/jpeg', 0.82));
      canvas.width = 0;
      canvas.height = 0;
    }

    return urls;
  } finally {
    await loadingTask.destroy();
  }
}

export async function renderPdfPageToCanvas(
  bytes: Uint8Array,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  scale = 1.5
): Promise<{ width: number; height: number; widthPt: number; heightPt: number }> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    verbosity: 0,
  });
  const pdfDoc = await loadingTask.promise;

  try {
    const page = await pdfDoc.getPage(pageIndex + 1);
    const baseViewport = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale });

    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D rendering canvas.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    return {
      width: canvas.width,
      height: canvas.height,
      widthPt: baseViewport.width,
      heightPt: baseViewport.height,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export async function mergePdfs(
  files: Array<{ bytes: Uint8Array; name: string }>
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (files.length < 2) {
    throw new Error('Add at least two PDF documents to merge.');
  }

  const merged = await PDFDocument.create();
  merged.setProducer('AmchiPDF');
  merged.setCreator('AmchiPDF');
  merged.setTitle('AmchiPDF Merged Document');

  let totalPages = 0;
  for (const file of files) {
    const source = await PDFDocument.load(file.bytes);
    const indices = source.getPageIndices();
    const copiedPages = await merged.copyPages(source, indices);
    for (const page of copiedPages) {
      merged.addPage(page);
      totalPages += 1;
    }
  }

  const bytes = await merged.save();
  return { bytes, pageCount: totalPages };
}

export async function splitPdf(
  sourceBytes: Uint8Array,
  rangeStr: string,
  mode: 'extract-single' | 'individual-zip' | 'ranges-zip',
  sourceName: string
): Promise<{ blob: Blob; filename: string; outputCount: number; pageCount: number }> {
  const source = await PDFDocument.load(sourceBytes);
  const totalPages = source.getPageCount();
  const baseStem = sourceName.replace(/\.pdf$/i, '');

  if (mode === 'extract-single') {
    const selected = parsePageRanges(rangeStr, totalPages);
    const out = await PDFDocument.create();
    out.setProducer('AmchiPDF');
    out.setCreator('AmchiPDF');
    const copied = await out.copyPages(source, selected);
    for (const page of copied) out.addPage(page);
    const bytes = await out.save();
    return {
      blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
      filename: sanitizeClientFilename(`${baseStem}-extracted`, 'pdf'),
      outputCount: 1,
      pageCount: selected.length,
    };
  }

  const zip = new JSZip();

  if (mode === 'individual-zip') {
    const selected = parsePageRanges(rangeStr, totalPages);
    for (const pageIdx of selected) {
      const single = await PDFDocument.create();
      single.setProducer('AmchiPDF');
      const [copied] = await single.copyPages(source, [pageIdx]);
      single.addPage(copied);
      const bytes = await single.save();
      const pad = String(pageIdx + 1).padStart(String(totalPages).length, '0');
      zip.file(`page-${pad}.pdf`, bytes);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return {
      blob: zipBlob,
      filename: sanitizeClientFilename(`${baseStem}-pages`, 'zip'),
      outputCount: selected.length,
      pageCount: selected.length,
    };
  }

  // ranges-zip: each comma-separated token becomes its own PDF
  const tokens = rangeStr
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) {
    throw new Error('Enter at least one range (for example: 1-2, 3-4).');
  }

  let totalOutPages = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const indices = parsePageRanges(tokens[i], totalPages);
    const partDoc = await PDFDocument.create();
    partDoc.setProducer('AmchiPDF');
    const copied = await partDoc.copyPages(source, indices);
    for (const page of copied) partDoc.addPage(page);
    const bytes = await partDoc.save();
    totalOutPages += indices.length;
    const safeToken = tokens[i].replace(/[^0-9-]/g, '');
    zip.file(`part-${i + 1}-pages-${safeToken}.pdf`, bytes);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    blob: zipBlob,
    filename: sanitizeClientFilename(`${baseStem}-split-ranges`, 'zip'),
    outputCount: tokens.length,
    pageCount: totalOutPages,
  };
}

export async function rotatePdf(
  sourceBytes: Uint8Array,
  rotationsByIndex: Record<number, number>
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(sourceBytes);
  const count = doc.getPageCount();
  for (let i = 0; i < count; i += 1) {
    const delta = rotationsByIndex[i] || 0;
    if (delta !== 0) {
      const page = doc.getPage(i);
      const current = page.getRotation().angle;
      const next = ((current + delta) % 360 + 360) % 360;
      page.setRotation(degrees(next));
    }
  }
  doc.setProducer('AmchiPDF');
  return doc.save();
}

export async function organizePdf(
  sourceBytes: Uint8Array,
  pages: OrganizePageItem[]
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (pages.length === 0) {
    throw new Error('Keep at least one page before exporting.');
  }

  const source = await PDFDocument.load(sourceBytes);
  const out = await PDFDocument.create();
  out.setProducer('AmchiPDF');
  out.setCreator('AmchiPDF');

  for (const item of pages) {
    if (item.kind === 'blank') {
      const blank = out.addPage([item.widthPt || 595.28, item.heightPt || 841.89]);
      if (item.rotation % 360 !== 0) {
        blank.setRotation(degrees(((item.rotation % 360) + 360) % 360));
      }
    } else {
      const [copied] = await out.copyPages(source, [item.sourcePageIndex]);
      if (item.rotation % 360 !== 0) {
        const current = copied.getRotation().angle;
        copied.setRotation(degrees(((current + item.rotation) % 360 + 360) % 360));
      }
      out.addPage(copied);
    }
  }

  const bytes = await out.save();
  return { bytes, pageCount: out.getPageCount() };
}

export interface ImageToPdfOptions {
  pageSize: 'auto' | 'a4' | 'letter';
  orientation: 'auto' | 'portrait' | 'landscape';
  marginPt: number;
}

async function transcodeToPngBytes(bytes: Uint8Array, mime: string): Promise<Uint8Array> {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to convert image format in browser.');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image encoding failed.'))), 'image/png');
  });
  return new Uint8Array(await pngBlob.arrayBuffer());
}

export async function imagesToPdf(
  items: Array<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' | 'image/webp'; name: string }>,
  options: ImageToPdfOptions
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (items.length === 0) {
    throw new Error('Add at least one image (PNG, JPG, or WebP).');
  }

  const doc = await PDFDocument.create();
  doc.setProducer('AmchiPDF');
  doc.setCreator('AmchiPDF');

  for (const item of items) {
    let embedded;
    if (item.mime === 'image/jpeg') {
      embedded = await doc.embedJpg(item.bytes);
    } else if (item.mime === 'image/png') {
      embedded = await doc.embedPng(item.bytes);
    } else {
      const pngBytes = await transcodeToPngBytes(item.bytes, item.mime);
      embedded = await doc.embedPng(pngBytes);
    }

    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW: number;
    let pageH: number;

    if (options.pageSize === 'auto') {
      pageW = imgW + options.marginPt * 2;
      pageH = imgH + options.marginPt * 2;
    } else {
      const baseW = options.pageSize === 'a4' ? 595.28 : 612;
      const baseH = options.pageSize === 'a4' ? 841.89 : 792;
      const shouldLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && imgW > imgH);
      pageW = shouldLandscape ? baseH : baseW;
      pageH = shouldLandscape ? baseW : baseH;
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(24, pageW - options.marginPt * 2);
    const availH = Math.max(24, pageH - options.marginPt * 2);
    const scale = Math.min(availW / imgW, availH / imgH, options.pageSize === 'auto' ? 1 : 100);
    const drawW = imgW * scale;
    const drawH = imgH * scale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  const bytes = await doc.save();
  return { bytes, pageCount: doc.getPageCount() };
}

export async function pdfToImages(
  sourceBytes: Uint8Array,
  options: {
    rangeStr: string;
    format: 'png' | 'jpeg';
    scale: number;
    quality?: number;
    sourceName: string;
  }
): Promise<{ blob: Blob; filename: string; count: number }> {
  const meta = await inspectPdf(sourceBytes);
  const selected = parsePageRanges(options.rangeStr, meta.pageCount);
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({
    data: sourceBytes.slice(),
    verbosity: 0,
  });
  const baseStem = options.sourceName.replace(/\.pdf$/i, '');
  const pdfDoc = await loadingTask.promise;

  try {
    const ext = options.format === 'png' ? 'png' : 'jpg';
    const mime = options.format === 'png' ? 'image/png' : 'image/jpeg';

    if (selected.length === 1) {
      const page = await pdfDoc.getPage(selected[0] + 1);
      const viewport = page.getViewport({ scale: options.scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Image export failed.'))),
          mime,
          options.quality ?? 0.92
        );
      });
      return {
        blob,
        filename: sanitizeClientFilename(`${baseStem}-page-${selected[0] + 1}`, ext),
        count: 1,
      };
    }

    const zip = new JSZip();
    for (const idx of selected) {
      const page = await pdfDoc.getPage(idx + 1);
      const viewport = page.getViewport({ scale: options.scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Image export failed.'))),
          mime,
          options.quality ?? 0.92
        );
      });
      const pad = String(idx + 1).padStart(String(meta.pageCount).length, '0');
      zip.file(`page-${pad}.${ext}`, blob);
      canvas.width = 0;
      canvas.height = 0;
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return {
      blob: zipBlob,
      filename: sanitizeClientFilename(`${baseStem}-images`, 'zip'),
      count: selected.length,
    };
  } finally {
    await loadingTask.destroy();
  }
}

function hexToRgbColor(hex: string) {
  const clean = (hex || '').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = /^[0-9a-f]{6}$/i.test(full) ? Number.parseInt(full, 16) : 0x141413;
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return rgb(r, g, b);
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; isPng: boolean } {
  const [header, base64] = dataUrl.split(',');
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, isPng: header.includes('image/png') };
}

export async function applyAnnotationsToPdf(
  sourceBytes: Uint8Array,
  annotations: PdfAnnotation[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(sourceBytes);
  await prepareText(doc, annotations.map((ann) => ann.text ?? '').join(''));
  const fonts = {
    Helvetica: await doc.embedFont(StandardFonts.Helvetica),
    TimesRoman: await doc.embedFont(StandardFonts.TimesRoman),
    Courier: await doc.embedFont(StandardFonts.Courier),
  };

  const totalPages = doc.getPageCount();
  for (const ann of annotations) {
    if (!Number.isInteger(ann.pageIndex) || ann.pageIndex < 0 || ann.pageIndex >= totalPages) continue;
    const page = doc.getPage(ann.pageIndex);
    if (!page) continue;

    const { width: pageW, height: pageH } = page.getSize();
    const color = hexToRgbColor(ann.color);
    const font = fonts[ann.font || 'Helvetica'];
    const opacity = ann.opacity ?? 1;

    if (ann.kind === 'text' && ann.text) {
      const size = Math.max(8, Math.min(72, ann.fontSize || 16));
      const xBase = ann.x * pageW;
      const yTop = ann.y * pageH;
      const boxW = (ann.width || 0.4) * pageW;
      const lines = sanitizeWinAnsi(ann.text).split('\n');
      lines.forEach((line, idx) => {
        const lineW = textWidth(font, line, size);
        let drawX = xBase;
        if (ann.align === 'center') drawX = xBase + Math.max(0, (boxW - lineW) / 2);
        else if (ann.align === 'right') drawX = xBase + Math.max(0, boxW - lineW);

        drawText(page, line, {
          x: drawX,
          y: pageH - yTop - size - idx * (size * 1.25),
          size,
          font,
          color,
          opacity,
          rotate: ann.rotation ? degrees(ann.rotation) : undefined,
        });
      });
      continue;
    }

    if (ann.kind === 'highlight' && ann.width && ann.height) {
      const w = ann.width * pageW;
      const h = ann.height * pageH;
      page.drawRectangle({
        x: ann.x * pageW,
        y: pageH - ann.y * pageH - h,
        width: w,
        height: h,
        color,
        opacity: ann.opacity ?? 0.28,
      });
      continue;
    }

    if (ann.kind === 'underline' && ann.width) {
      const xStart = ann.x * pageW;
      const yLine = pageH - (ann.y + (ann.height || 0)) * pageH;
      page.drawLine({
        start: { x: xStart, y: yLine },
        end: { x: xStart + ann.width * pageW, y: yLine },
        thickness: ann.strokeWidth || 2,
        color,
        opacity,
      });
      continue;
    }

    if (ann.kind === 'strike' && ann.width) {
      const xStart = ann.x * pageW;
      const yLine = pageH - (ann.y + (ann.height || 0) / 2) * pageH;
      page.drawLine({
        start: { x: xStart, y: yLine },
        end: { x: xStart + ann.width * pageW, y: yLine },
        thickness: ann.strokeWidth || 2,
        color,
        opacity,
      });
      continue;
    }

    if (ann.kind === 'rect' && ann.width && ann.height) {
      const w = ann.width * pageW;
      const h = ann.height * pageH;
      page.drawRectangle({
        x: ann.x * pageW,
        y: pageH - ann.y * pageH - h,
        width: w,
        height: h,
        borderColor: color,
        borderWidth: ann.strokeWidth || 2,
        opacity: 0,
        borderOpacity: opacity,
        rotate: ann.rotation ? degrees(ann.rotation) : undefined,
      });
      continue;
    }

    if (ann.kind === 'circle' && ann.width && ann.height) {
      const w = ann.width * pageW;
      const h = ann.height * pageH;
      page.drawEllipse({
        x: ann.x * pageW + w / 2,
        y: pageH - ann.y * pageH - h / 2,
        xScale: w / 2,
        yScale: h / 2,
        borderColor: color,
        borderWidth: ann.strokeWidth || 2,
        opacity: 0,
        borderOpacity: opacity,
      });
      continue;
    }

    if (ann.kind === 'arrow' && ann.width !== undefined && ann.height !== undefined) {
      const sx = ann.x * pageW;
      const sy = pageH - ann.y * pageH;
      const ex = (ann.x + ann.width) * pageW;
      const ey = pageH - (ann.y + ann.height) * pageH;
      const stroke = ann.strokeWidth || 2.2;
      page.drawLine({ start: { x: sx, y: sy }, end: { x: ex, y: ey }, thickness: stroke, color, opacity });

      const angle = Math.atan2(ey - sy, ex - sx);
      const head = 11;
      page.drawLine({
        start: { x: ex, y: ey },
        end: { x: ex - head * Math.cos(angle - Math.PI / 6), y: ey - head * Math.sin(angle - Math.PI / 6) },
        thickness: stroke,
        color,
        opacity,
      });
      page.drawLine({
        start: { x: ex, y: ey },
        end: { x: ex - head * Math.cos(angle + Math.PI / 6), y: ey - head * Math.sin(angle + Math.PI / 6) },
        thickness: stroke,
        color,
        opacity,
      });
      continue;
    }

    if (ann.kind === 'draw' && ann.points && ann.points.length >= 2) {
      const thickness = ann.strokeWidth || 2.5;
      for (let i = 1; i < ann.points.length; i += 1) {
        const p1 = ann.points[i - 1];
        const p2 = ann.points[i];
        page.drawLine({
          start: { x: p1.x * pageW, y: pageH - p1.y * pageH },
          end: { x: p2.x * pageW, y: pageH - p2.y * pageH },
          thickness,
          color,
          opacity,
        });
      }
      continue;
    }

    if (ann.kind === 'image' && ann.imageDataUrl && ann.width && ann.height) {
      try {
        const { bytes, isPng } = dataUrlToBytes(ann.imageDataUrl);
        const embedded = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const w = ann.width * pageW;
        const h = ann.height * pageH;
        page.drawImage(embedded, {
          x: ann.x * pageW,
          y: pageH - ann.y * pageH - h,
          width: w,
          height: h,
          opacity,
          rotate: ann.rotation ? degrees(ann.rotation) : undefined,
        });
      } catch {
        // Skip malformed or unsupported embedded image annotation safely
      }
    }
  }

  doc.setProducer('AmchiPDF');
  return doc.save();
}

export async function createSamplePdf(label = 'AmchiPDF Sample Document'): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(label);
  doc.setAuthor('AmchiPDF');
  doc.setProducer('AmchiPDF');

  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.08, 0.08, 0.07);
  const muted = rgb(0.35, 0.35, 0.33);
  const accent = rgb(0.76, 0.22, 0.14);

  const sections = [
    {
      title: 'AmchiPDF Verification Document',
      subtitle: 'Page 1 of 3 — Executive Brief',
      body: [
        'This sample PDF was generated live inside your browser using pdf-lib.',
        'Use it to verify merging, page splitting, rotation, reordering, annotations,',
        'PNG/JPEG raster conversion, Ghostscript compression, and DOCX export.',
        '',
        'Key Workflow Guarantees:',
        '• Core page tools execute locally in browser memory.',
        '• Server conversions issue unique random job IDs and bearer tokens.',
        '• Temporary files expire automatically and can be deleted immediately.',
      ],
    },
    {
      title: 'Document Architecture & Security',
      subtitle: 'Page 2 of 3 — Privacy Controls',
      body: [
        'Every uploaded document is inspected by file magic bytes before processing.',
        'Extension spoofing and malformed containers are rejected with clear errors.',
        'Temporary backend downloads require a valid Authorization Bearer token',
        'compared in constant time on the server.',
        '',
        'Unauthenticated download attempts receive HTTP 401 Unauthorized.',
      ],
    },
    {
      title: 'Deployment Checklist',
      subtitle: 'Page 3 of 3 — Conversion Engines',
      body: [
        'Pure browser tools require no system packages or external API keys.',
        'PDF-to-DOCX uses server-side pdfjs-dist layout extraction with the docx library.',
        'PDF compression executes Ghostscript (gs) safely without shell invocation.',
        'Office-to-PDF requires LibreOffice (soffice) installed on the deployment host.',
      ],
    },
  ];

  for (let i = 0; i < sections.length; i += 1) {
    const s = sections[i];
    const page = doc.addPage([595.28, 841.89]);

    page.drawRectangle({
      x: 48,
      y: 785,
      width: 499,
      height: 3,
      color: accent,
    });

    drawText(page, 'AmchiPDF', { x: 48, y: 752, size: 12, font: bold, color: accent });
    drawText(page, s.subtitle, { x: 350, y: 752, size: 10, font: regular, color: muted });

    drawText(page, s.title, { x: 48, y: 700, size: 22, font: bold, color: ink });

    let y = 656;
    for (const line of s.body) {
      if (line === '') {
        y -= 12;
        continue;
      }
      drawText(page, line, { x: 48, y, size: 12, font: regular, color: ink });
      y -= 20;
    }

    page.drawRectangle({
      x: 48,
      y: 440,
      width: 499,
      height: 92,
      color: rgb(0.96, 0.96, 0.95),
      borderColor: rgb(0.88, 0.88, 0.86),
      borderWidth: 1,
    });

    drawText(page, `Reference Block — Section 0${i + 1}`, {
      x: 68,
      y: 498,
      size: 13,
      font: bold,
      color: ink,
    });
    drawText(page, 
      'Generated locally for testing page rotation, clipping, highlight boxes, and DOCX text extraction.',
      { x: 68, y: 472, size: 10, font: regular, color: muted }
    );

    drawText(page, `AmchiPDF · Document Page ${i + 1} / ${sections.length}`, {
      x: 48,
      y: 42,
      size: 9,
      font: regular,
      color: muted,
    });
  }

  return doc.save();
}
