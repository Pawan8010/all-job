import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import { buildDocx, buildPptx, buildXlsx, readPdfPages } from '../src/lib/pdfOffice';
import { addTextLayer } from '../src/lib/ocrBrowser';

const open = async (bytes: Uint8Array) => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjs.getDocument({ data: bytes.slice(), verbosity: 0, useSystemFonts: true }).promise;
};

async function twoPages() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const name of ['Pen', 'Book']) {
    const page = doc.addPage([400, 400]);
    page.drawText('Price list', { x: 40, y: 340, size: 26, font });
    for (let i = 0; i < 4; i += 1) {
      page.drawText(`${name} ${i}`, { x: 40, y: 280 - i * 30, size: 12, font });
      page.drawText(String(10 + i), { x: 220, y: 280 - i * 30, size: 12, font });
    }
  }
  return readPdfPages(await open(await doc.save()));
}

const part = async (bytes: ArrayBuffer, name: string) => (await JSZip.loadAsync(bytes)).file(name)!.async('string');

describe('PDF to Office files', () => {
  it('keeps the words, rows and pages', async () => {
    const pages = await twoPages();
    expect(pages).toHaveLength(2);
    expect(pages[0].lines[1].cells.map((c) => c.str)).toEqual(['Pen 0', '10']);

    const word = await part((await buildDocx(pages, 'Prices')).bytes, 'word/document.xml');
    expect(word).toContain('Price list');
    expect(word).toContain('Book 3 13');
    expect(word).toMatch(/Heading1/);

    const excel = await buildXlsx(pages);
    expect(excel.rowCount).toBe(10);
    expect(await part(excel.bytes, 'xl/workbook.xml')).toContain('Page 2');

    const slides = await JSZip.loadAsync((await buildPptx(pages, 'Prices')).bytes);
    expect(Object.keys(slides.files).filter((f) => /slides\/slide\d+\.xml$/.test(f))).toHaveLength(2);
  }, 30_000);
});

describe('OCR text layer', () => {
  // The layer says "HERE" a quarter from the left and a fifth from the top of the page as shown.
  it.each([0, 90, 180, 270])('lands on the right spot when the page is turned by %i degrees', async (turn) => {
    const sideways = turn % 180 !== 0;
    const layer = await PDFDocument.create();
    const [w, h] = sideways ? [800, 400] : [400, 800];
    const sheet = layer.addPage([w * 2, h * 2]);
    sheet.drawText('HERE', { x: w * 0.5, y: h * 1.6, size: 20, font: await layer.embedFont(StandardFonts.Helvetica) });

    const out = await PDFDocument.create();
    const page = out.addPage([500, 900]);
    page.setCropBox(50, 30, 400, 800);
    page.setRotation(degrees(turn));
    await addTextLayer(out, 0, await layer.save());

    const shown = await (await open(await out.save())).getPage(1);
    const view = shown.getViewport({ scale: 1 });
    const item = (await shown.getTextContent()).items[0] as { str: string; transform: number[] };
    expect(item.str).toBe('HERE');
    const [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5]);
    expect(x / view.width).toBeCloseTo(0.25, 2);
    expect(y / view.height).toBeCloseTo(0.2, 2);
  }, 30_000);
});
