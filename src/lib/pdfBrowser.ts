/** PDF tools that need to draw pages or decode pictures, so they run only in a browser. */
import { PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef } from 'pdf-lib';
import { getPdfJs } from './pdfEngine';
import { loadPdf } from './pdfPages';

type Progress = (text: string) => void;

export async function withPdfJs<T>(bytes: Uint8Array, run: (pdf: any, lib: any) => Promise<T>): Promise<T> {
  const lib = await getPdfJs();
  const task = lib.getDocument({ data: bytes.slice(), verbosity: 0 });
  try {
    let pdf;
    try {
      pdf = await task.promise;
    } catch (err) {
      throw new Error(
        (err as Error)?.name === 'PasswordException'
          ? 'This PDF is locked with a password. Unlock it first with the Unlock PDF tool.'
          : 'This PDF is too damaged to open.'
      );
    }
    return await run(pdf, lib);
  } finally {
    await task.destroy();
  }
}

export async function drawPage(page: any, scale: number): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas;
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('This picture is too large for your browser.'))), type, quality)
  );
const toBytes = async (canvas: HTMLCanvasElement, quality: number) =>
  new Uint8Array(await (await toBlob(canvas, 'image/jpeg', quality)).arrayBuffer());

/** Rebuilds a PDF from pictures of its pages. */
async function rasterPdf(bytes: Uint8Array, dpi: number, quality: number, progress: Progress): Promise<Uint8Array> {
  return withPdfJs(bytes, async (pdf) => {
    const out = await PDFDocument.create();
    for (let i = 1; i <= pdf.numPages; i += 1) {
      progress(`Page ${i} of ${pdf.numPages}…`);
      const page = await pdf.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      const canvas = await drawPage(page, Math.min(dpi / 72, 5000 / Math.max(width, height)));
      const image = await out.embedJpg(await toBytes(canvas, quality));
      canvas.width = 0;
      out.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
      page.cleanup();
    }
    return out.save();
  });
}

/** Shrinks the photos inside a PDF and leaves the text alone. */
async function shrinkImages(bytes: Uint8Array, maxSide: number, quality: number): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const { context } = doc;
  const name = (v: unknown) => (v instanceof PDFRef ? context.lookup(v) : v)?.toString() ?? '';
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    const { dict } = object;
    if (name(dict.get(PDFName.of('Subtype'))) !== '/Image') continue;
    if (!/^(\[\s*)?\/DCTDecode(\s*\])?$/.test(name(dict.get(PDFName.of('Filter'))))) continue;
    const space = name(dict.get(PDFName.of('ColorSpace')));
    // CMYK, indexed and spot colours would change, so those pictures are kept as they are.
    const icc = /^\[\s*\/ICCBased (\d+) 0 R/.exec(space);
    const channels = icc ? (context.lookup(PDFRef.of(Number(icc[1]))) as PDFRawStream)?.dict?.get(PDFName.of('N'))?.toString() : '';
    if (!/^\/Device(RGB|Gray)$/.test(space) && channels !== '3' && channels !== '1') continue;
    if (dict.has(PDFName.of('Decode')) || dict.has(PDFName.of('Mask'))) continue;
    try {
      const bitmap = await createImageBitmap(new Blob([object.contents as BlobPart], { type: 'image/jpeg' }));
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const data = await toBytes(canvas, quality);
      if (data.length >= object.contents.length) continue;
      const next = dict.clone(context);
      next.set(PDFName.of('Width'), PDFNumber.of(canvas.width));
      next.set(PDFName.of('Height'), PDFNumber.of(canvas.height));
      next.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
      next.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
      next.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
      next.delete(PDFName.of('DecodeParms'));
      context.assign(ref, PDFRawStream.of(next, data));
    } catch {
      // A picture the browser cannot read stays unchanged.
    }
  }
  return doc.save();
}

/** PDF to Word, Excel or PowerPoint. */
export async function convertPdfToOffice(kind: 'docx' | 'xlsx' | 'pptx', bytes: Uint8Array, title: string, progress: Progress): Promise<{ blob: Blob; detail: string }> {
  const { buildDocx, buildPptx, buildXlsx, readPdfPages } = await import('./pdfOffice');
  const pages = await withPdfJs(bytes, (pdf) => readPdfPages(pdf, (n, total) => progress(`Reading page ${n} of ${total}…`)));
  if (!pages.some((page) => page.lines.length > 0)) {
    throw new Error('This PDF is a scan: it holds pictures and no text. Run it through OCR PDF first, then convert the result.');
  }
  progress('Building your file…');
  const office = 'application/vnd.openxmlformats-officedocument.';
  const count = `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`;
  if (kind === 'docx') {
    const made = await buildDocx(pages, title);
    return { blob: new Blob([made.bytes], { type: `${office}wordprocessingml.document` }), detail: `${count}, ${made.paragraphCount} paragraphs` };
  }
  if (kind === 'xlsx') {
    const made = await buildXlsx(pages);
    return { blob: new Blob([made.bytes], { type: `${office}spreadsheetml.sheet` }), detail: `${count}, ${made.rowCount} rows` };
  }
  const made = await buildPptx(pages, title);
  return { blob: new Blob([made.bytes], { type: `${office}presentationml.presentation` }), detail: `${pages.length} ${pages.length === 1 ? 'slide' : 'slides'}` };
}

export interface TargetResult {
  bytes: Uint8Array;
  /** False when even the strongest setting is larger than the target. */
  reached: boolean;
  method: 'unchanged' | 'kept-text' | 'pictures';
}

/** Tries the gentlest change first and picks the best quality that fits. */
export async function compressPdfToTarget(bytes: Uint8Array, targetBytes: number, progress: Progress): Promise<TargetResult> {
  if (bytes.length <= targetBytes) return { bytes, reached: true, method: 'unchanged' };
  const best = async (levels: number, make: (level: number) => Promise<Uint8Array>) => {
    let [low, high] = [0, levels - 1];
    let fit: Uint8Array | null = null;
    let smallest: Uint8Array | null = null;
    // The strongest setting first: if that is too big, nothing gentler can fit.
    const last = await make(high);
    smallest = last;
    if (last.length > targetBytes) return { fit, smallest };
    fit = last;
    high -= 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const made = await make(middle);
      if (made.length <= targetBytes) {
        fit = made;
        high = middle - 1;
      } else low = middle + 1;
    }
    return { fit, smallest };
  };

  progress('Shrinking the pictures inside the PDF…');
  const images = [[2400, 0.8], [1800, 0.72], [1400, 0.65], [1100, 0.58], [850, 0.5], [650, 0.42]];
  const kept = await best(images.length, (i) => shrinkImages(bytes, images[i][0], images[i][1]));
  if (kept.fit) return { bytes: kept.fit, reached: true, method: 'kept-text' };

  const pages = [[170, 0.75], [150, 0.65], [130, 0.58], [110, 0.5], [96, 0.42], [80, 0.35], [66, 0.28], [52, 0.2]];
  const raster = await best(pages.length, (i) => rasterPdf(bytes, pages[i][0], pages[i][1], progress));
  if (raster.fit) return { bytes: raster.fit, reached: true, method: 'pictures' };
  return kept.smallest.length <= raster.smallest.length
    ? { bytes: kept.smallest, reached: false, method: 'kept-text' }
    : { bytes: raster.smallest, reached: false, method: 'pictures' };
}

export async function extractPdfImages(bytes: Uint8Array, minSide: number, progress: Progress): Promise<Array<{ name: string; blob: Blob; url: string; width: number; height: number }>> {
  return withPdfJs(bytes, async (pdf, lib) => {
    const found: Array<{ name: string; blob: Blob; url: string; width: number; height: number }> = [];
    const seen = new Set<string>();
    for (let n = 1; n <= pdf.numPages; n += 1) {
      progress(`Looking at page ${n} of ${pdf.numPages}…`);
      const page = await pdf.getPage(n);
      const list = await page.getOperatorList();
      let onPage = 0;
      for (let i = 0; i < list.fnArray.length; i += 1) {
        let image: any = null;
        if (list.fnArray[i] === lib.OPS.paintImageXObject) {
          const id = String(list.argsArray[i][0]);
          const store = id.startsWith('g_') ? page.commonObjs : page.objs;
          image = await Promise.race([
            new Promise((resolve) => store.get(id, resolve)),
            new Promise((resolve) => window.setTimeout(() => resolve(null), 8000)),
          ]);
        } else if (list.fnArray[i] === lib.OPS.paintInlineImageXObject) image = list.argsArray[i][0];
        if (!image || image.width < minSide || image.height < minSide) continue;

        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d')!;
        if (image.bitmap) ctx.drawImage(image.bitmap, 0, 0);
        else if (image.data) {
          const rgba = ctx.createImageData(image.width, image.height);
          const count = image.width * image.height;
          if (image.data.length >= count * 4) rgba.data.set(image.data.subarray(0, count * 4));
          else if (image.data.length >= count * 3) {
            for (let p = 0; p < count; p += 1) {
              rgba.data.set(image.data.subarray(p * 3, p * 3 + 3), p * 4);
              rgba.data[p * 4 + 3] = 255;
            }
          } else {
            const row = (image.width + 7) >> 3;
            for (let p = 0; p < count; p += 1) {
              const x = p % image.width;
              const y = (p - x) / image.width;
              rgba.data.fill((image.data[y * row + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0, p * 4, p * 4 + 3);
              rgba.data[p * 4 + 3] = 255;
            }
          }
          ctx.putImageData(rgba, 0, 0);
        } else continue;

        const blob = await toBlob(canvas, 'image/png');
        // The same logo on every page is saved once.
        const data = new Uint8Array(await blob.arrayBuffer());
        let hash = 0;
        for (const byte of data) hash = (Math.imul(hash, 31) + byte) | 0;
        const key = `${blob.size}:${hash}`;
        if (seen.has(key)) continue;
        seen.add(key);
        onPage += 1;
        found.push({ name: `page-${n}-image-${onPage}.png`, blob, url: URL.createObjectURL(blob), width: image.width, height: image.height });
      }
      page.cleanup();
    }
    return found;
  });
}

/** Share of the page that carries ink, from 0 to 1, with a preview of each page. */
export async function measureInk(bytes: Uint8Array, progress: Progress): Promise<Array<{ ink: number; preview: string }>> {
  return withPdfJs(bytes, async (pdf) => {
    const out: Array<{ ink: number; preview: string }> = [];
    for (let n = 1; n <= pdf.numPages; n += 1) {
      progress(`Checking page ${n} of ${pdf.numPages}…`);
      const page = await pdf.getPage(n);
      const canvas = await drawPage(page, 300 / page.getViewport({ scale: 1 }).width);
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      let marked = 0;
      // Light grey counts as paper, so scanner shading does not hide a blank page.
      for (let i = 0; i < data.length; i += 4) if (Math.min(data[i], data[i + 1], data[i + 2]) < 200) marked += 1;
      out.push({ ink: marked / (data.length / 4), preview: canvas.toDataURL('image/jpeg', 0.6) });
      page.cleanup();
    }
    return out;
  });
}

export async function repairPdf(bytes: Uint8Array, progress: Progress): Promise<{ bytes: Uint8Array; pages: number; asPictures: boolean }> {
  progress('Reading what is left of the file…');
  const readable = await withPdfJs(bytes, async (pdf) => {
    await pdf.getPage(1);
    return pdf.numPages as number;
  });
  try {
    const doc = await PDFDocument.load(bytes);
    if (doc.getPageCount() === readable) {
      const rebuilt = await doc.save();
      await withPdfJs(rebuilt, async (pdf) => {
        for (let n = 1; n <= pdf.numPages; n += 1) await (await pdf.getPage(n)).getOperatorList();
      });
      return { bytes: rebuilt, pages: readable, asPictures: false };
    }
  } catch {
    // The structure cannot be rebuilt, so save what can still be drawn.
  }
  return { bytes: await rasterPdf(bytes, 170, 0.85, progress), pages: readable, asPictures: true };
}
