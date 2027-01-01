import fs from 'node:fs';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PAPER_SIZES, fillForm, headerFooterPdf, mixPdfs, pagesPerSheet, readFormFields, resizePdf } from '../src/lib/pdfPages.ts';
import { setFontLoader } from '../src/lib/pdfText.ts';

beforeAll(() => setFontLoader(async (w) => new Uint8Array(fs.readFileSync(`public/fonts/NotoSansDevanagari-${w}.ttf`))));

/** Each page has its label at (40, 40) from the reader's bottom-left corner when unrotated. */
async function make(labels: string[], size: [number, number] = [612, 792], rotate = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const label of labels) {
    const page = doc.addPage(size);
    page.drawText(label, { x: 40, y: 40, size: 20, font });
    page.setRotation(degrees(rotate));
  }
  return doc.save();
}

/** Text with its position as the reader sees it, and whether it reads left to right. */
async function read(bytes: Uint8Array) {
  const task = getDocument({ data: bytes.slice(), verbosity: 0 });
  const pdf = await task.promise;
  const out = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const page = await pdf.getPage(n);
    const view = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    out.push({
      w: Math.round(view.width),
      h: Math.round(view.height),
      items: (items as any[]).filter((i) => i.str.trim()).map((i) => {
        const [x, y] = view.convertToViewportPoint(i.transform[4], i.transform[5]);
        const [x2, y2] = view.convertToViewportPoint(i.transform[4] + i.transform[0], i.transform[5] + i.transform[1]);
        return { str: i.str, x, fromBottom: view.height - y, upright: x2 > x && Math.abs(y2 - y) < 0.01 };
      }),
    });
  }
  await task.destroy();
  return out;
}
const a4 = { width: PAPER_SIZES.A4[0], height: PAPER_SIZES.A4[1], marginMm: 0, matchOrientation: true };

describe('resizing', () => {
  it('makes pages A4 and keeps the text on the page', async () => {
    for (const rotate of [0, 90, 180, 270]) {
      const [page] = await read(await resizePdf(await make(['Hello'], [612, 792], rotate), a4));
      expect([page.w, page.h], String(rotate)).toEqual(rotate % 180 ? [842, 595] : [595, 842]);
      expect(page.items[0].x).toBeGreaterThan(0);
      expect(page.items[0].x).toBeLessThan(page.w);
      expect(page.items[0].fromBottom).toBeGreaterThan(0);
      expect(page.items[0].fromBottom).toBeLessThan(page.h);
    }
  });
  it('can force portrait, adds margins and rejects impossible ones', async () => {
    const wide = await make(['W'], [800, 400]);
    expect((await read(await resizePdf(wide, a4)))[0]).toMatchObject({ w: 842, h: 595 });
    expect((await read(await resizePdf(wide, { ...a4, matchOrientation: false })))[0]).toMatchObject({ w: 595, h: 842 });
    await expect(resizePdf(wide, { ...a4, marginMm: 200 })).rejects.toThrow(/margin/);
  });
});

describe('sheets and mixing', () => {
  it('puts pages in reading order, upright, whatever their rotation', async () => {
    for (const rotate of [0, 90, 180, 270]) {
      const out = await pagesPerSheet(await make(['A', 'B', 'C', 'D', 'E'], [612, 792], rotate), { perSheet: 4, paper: 'A4', border: true });
      expect(out.sheets).toBe(2);
      const [first] = await read(out.bytes);
      expect([first.w, first.h]).toEqual([595, 842]);
      const at = Object.fromEntries(first.items.map((i) => [i.str, i]));
      expect(at.A.x).toBeLessThan(at.B.x);
      expect(at.A.fromBottom).toBeGreaterThan(at.C.fromBottom);
      expect(at.D.x).toBeGreaterThan(at.C.x);
      // Each label stays inside its own quarter.
      expect(at.A.x < 298 && at.A.fromBottom > 421 && at.D.x > 298 && at.D.fromBottom < 421, String(rotate)).toBe(true);
    }
  });
  it('takes pages in turn and can reverse the backs', async () => {
    const [fronts, backs] = [await make(['1', '3', '5']), await make(['6', '4', '2'])];
    const order = async (reverse: boolean) => (await read(await mixPdfs([fronts, backs], reverse))).map((p) => p.items[0].str).join('');
    expect(await order(true)).toBe('123456');
    expect(await order(false)).toBe('163452');
    await expect(mixPdfs([fronts], false)).rejects.toThrow(/at least two/);
  });
});

describe('header and footer', () => {
  it('sits at the top and bottom, upright, on rotated pages', async () => {
    for (const rotate of [0, 90, 180, 270]) {
      const pages = await read(
        await headerFooterPdf(await make(['x', 'y'], [612, 792], rotate), { header: 'TOP', footer: 'Page {page} of {pages}', align: 'left', size: 10, skipFirst: true, date: '' })
      );
      expect(pages[0].items.some((i) => i.str === 'TOP')).toBe(false);
      const top = pages[1].items.find((i) => i.str === 'TOP')!;
      const foot = pages[1].items.find((i) => i.str === 'Page 2 of 2')!;
      expect(top.upright && foot.upright, String(rotate)).toBe(true);
      expect(top.x).toBeCloseTo(28);
      expect(pages[1].h - top.fromBottom).toBeCloseTo(28);
      expect(foot.fromBottom).toBeCloseTo(21);
    }
  });
  it('draws Marathi', async () => {
    const [page] = await read(await headerFooterPdf(await make(['x']), { header: 'माझी कंपनी', footer: '', align: 'center', size: 12, skipFirst: false, date: '' }));
    expect(page.items.map((i) => i.str).join('')).toMatch(/[\u0900-\u097F]/);
  });
});

describe('forms', () => {
  async function form() {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    const f = doc.getForm();
    const name = f.createTextField('name');
    name.setMaxLength(10);
    name.addToPage(page, { x: 40, y: 700 });
    f.createCheckBox('agree').addToPage(page, { x: 40, y: 600 });
    const city = f.createDropdown('city');
    city.addOptions(['Jalgaon', 'Pune']);
    city.addToPage(page, { x: 40, y: 500 });
    return doc.save();
  }
  it('reads, fills and locks fields', async () => {
    const source = await form();
    expect((await readFormFields(source)).map((f) => f.kind)).toEqual(['text', 'check', 'choice']);
    const filled = await fillForm(source, { name: 'Asha', agree: 'yes', city: 'Pune' }, false);
    expect((await readFormFields(filled)).map((f) => f.value)).toEqual(['Asha', 'yes', 'Pune']);
    const locked = await fillForm(source, { name: 'Asha', agree: 'yes', city: 'Pune' }, true);
    expect(await readFormFields(locked)).toEqual([]);
    expect((await read(locked))[0].items.map((i) => i.str)).toEqual(expect.arrayContaining(['Asha', 'Pune']));
  });
  it('explains what it cannot do', async () => {
    const source = await form();
    await expect(fillForm(source, { name: 'आशा' }, false)).rejects.toThrow(/English letters/);
    await expect(fillForm(source, { name: 'A very long name' }, false)).rejects.toThrow(/10 characters/);
    await expect(readFormFields(new Uint8Array([1, 2, 3]))).rejects.toThrow(/Repair PDF/);
  });
});
