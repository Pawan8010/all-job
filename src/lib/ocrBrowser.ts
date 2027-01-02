/** Text recognition for scanned PDFs. It runs in the browser, so scans are never uploaded. */
import { PDFDocument, degrees } from 'pdf-lib';
import { drawPage, withPdfJs } from './pdfBrowser';
import { loadPdf } from './pdfPages';

/** Files copied there by vite.config.ts. Change the folder name when the OCR library is updated. */
const OCR_FILES = '/ocr/v7';
const OCR_DPI = 220;
const MAX_SIDE = 3400;

export interface OcrResult {
  bytes: Uint8Array;
  pages: number;
  /** Pages that were pictures and got a text layer. */
  recognized: number;
}

export async function ocrPdf(bytes: Uint8Array, languages: string, progress: (text: string) => void): Promise<OcrResult> {
  const out = await loadPdf(bytes);

  const layers = await withPdfJs(bytes, async (pdf) => {
    const scans: number[] = [];
    for (let n = 1; n <= pdf.numPages; n += 1) {
      progress(`Checking page ${n} of ${pdf.numPages}…`);
      const { items } = await (await pdf.getPage(n)).getTextContent();
      if (!items.some((item: { str?: string }) => item.str?.trim())) scans.push(n);
    }
    const found = new Map<number, Uint8Array>();
    if (scans.length === 0) return found;

    progress('Getting the text reader ready. The first time takes a little longer…');
    const { createWorker, OEM } = await import('tesseract.js');
    const makeWorker = () =>
      createWorker(languages, OEM.LSTM_ONLY, {
        workerPath: `${OCR_FILES}/worker.min.js`,
        corePath: OCR_FILES,
        langPath: OCR_FILES,
        workerBlobURL: false,
      });
    // Two readers are faster for several pages. Phones and small computers get one, to save memory.
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
    const count = scans.length > 1 && navigator.hardwareConcurrency >= 4 && memory >= 4 ? 2 : 1;
    const workers = await Promise.all(Array.from({ length: count }, makeWorker));
    try {
      let next = 0;
      const showProgress = () => progress(`Reading text: ${found.size} of ${scans.length} scanned ${scans.length === 1 ? 'page' : 'pages'} done…`);
      showProgress();
      await Promise.all(
        workers.map(async (worker) => {
          while (next < scans.length) {
            const n = scans[next];
            next += 1;
            const page = await pdf.getPage(n);
            const { width, height } = page.getViewport({ scale: 1 });
            const canvas = await drawPage(page, Math.min(OCR_DPI / 72, MAX_SIDE / Math.max(width, height)));
            const { data } = await worker.recognize(canvas, { pdfTextOnly: true }, { text: false, pdf: true });
            canvas.width = 0;
            page.cleanup();
            if (!data.pdf) throw new Error('The text on this page could not be read.');
            found.set(n, Uint8Array.from(data.pdf));
            showProgress();
          }
        })
      );
    } finally {
      await Promise.all(workers.map((worker) => worker.terminate()));
    }
    return found;
  });

  progress('Saving the PDF…');
  for (const [n, layer] of layers) await addTextLayer(out, n - 1, layer);
  return { bytes: layers.size > 0 ? await out.save() : bytes, pages: out.getPageCount(), recognized: layers.size };
}

/** Puts invisible text over a page. The text was read from the page as shown, so a turned page needs turned text. */
export async function addTextLayer(out: PDFDocument, index: number, layer: Uint8Array): Promise<void> {
  const page = out.getPage(index);
  const [text] = await out.embedPdf(layer);
  const box = page.getCropBox();
  const turn = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = turn === 90 || turn === 270;
  page.drawPage(text, {
    x: turn === 90 || turn === 180 ? box.x + box.width : box.x,
    y: turn === 180 || turn === 270 ? box.y + box.height : box.y,
    width: sideways ? box.height : box.width,
    height: sideways ? box.width : box.height,
    rotate: degrees(turn),
  });
}
