/** Page-level PDF tools that only need pdf-lib, so they run in the browser and in tests. */
import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  clip,
  degrees,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  type PDFEmbeddedPage,
  type PDFPage,
} from 'pdf-lib';
import { sanitizeWinAnsi } from './files';
import { drawText, prepareText, textWidth } from './pdfText';

export const PAPER_SIZES = {
  A3: [841.89, 1190.55],
  A4: [595.28, 841.89],
  A5: [419.53, 595.28],
  Letter: [612, 792],
  Legal: [612, 1008],
} as const;
export type PaperName = keyof typeof PAPER_SIZES;

const MM = 72 / 25.4;
const rotationOf = (page: PDFPage) => ((page.getRotation().angle % 360) + 360) % 360;

/** Size as the reader sees it, after rotation and cropping. */
function shownSize(page: PDFPage): [number, number] {
  const { width, height } = page.getCropBox();
  return rotationOf(page) % 180 === 0 ? [width, height] : [height, width];
}

export async function loadPdf(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes);
  } catch (err) {
    throw new Error(
      /encrypted/i.test(String(err))
        ? 'This PDF is locked with a password. Unlock it first with the Unlock PDF tool.'
        : 'This PDF is damaged or is not a PDF. Try the Repair PDF tool.'
    );
  }
}

export interface ResizeOptions {
  /** Target size in points, as the reader sees it. */
  width: number;
  height: number;
  marginMm: number;
  /** Turn the sheet to match each page, so wide pages stay wide. */
  matchOrientation: boolean;
}

/** Changes the paper size. Text stays text, and links and form fields move with the page. */
export async function resizePdf(bytes: Uint8Array, o: ResizeOptions): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const margin = o.marginMm * MM;
  if (margin * 2 >= Math.min(o.width, o.height)) throw new Error('The margin is too large for this paper size.');
  for (const page of doc.getPages()) {
    const box = page.getCropBox();
    const [shownW, shownH] = shownSize(page);
    let [w, h] = [o.width, o.height];
    if (o.matchOrientation && shownW > shownH !== w > h) [w, h] = [h, w];
    if (rotationOf(page) % 180 !== 0) [w, h] = [h, w];
    const scale = Math.min((w - margin * 2) / box.width, (h - margin * 2) / box.height);

    // Anything hidden outside the old crop must stay hidden on the larger sheet.
    const { context } = doc;
    if (page.node.Contents()) {
      page.node.normalize();
      page.node.wrapContentStreams(
        context.register(
          context.contentStream([pushGraphicsState(), rectangle(box.x, box.y, box.width, box.height), clip(), endPath()])
        ),
        context.register(context.contentStream([popGraphicsState()]))
      );
      page.scaleContent(scale, scale);
    }
    page.scaleAnnotations(scale, scale);
    const x = box.x * scale - (w - box.width * scale) / 2;
    const y = box.y * scale - (h - box.height * scale) / 2;
    page.setMediaBox(x, y, w, h);
    page.setCropBox(x, y, w, h);
    page.setBleedBox(x, y, w, h);
    page.setTrimBox(x, y, w, h);
    page.setArtBox(x, y, w, h);
  }
  return doc.save();
}

/** Draws an embedded page upright inside a box, honouring the rotation of the original. */
function placePage(target: PDFPage, item: PDFEmbeddedPage, rotation: number, x: number, y: number, w: number, h: number) {
  const sideways = rotation % 180 !== 0;
  const [shownW, shownH] = sideways ? [item.height, item.width] : [item.width, item.height];
  const scale = Math.min(w / shownW, h / shownH);
  const [fitW, fitH] = [shownW * scale, shownH * scale];
  const left = x + (w - fitW) / 2;
  const bottom = y + (h - fitH) / 2;
  target.drawPage(item, {
    x: left + (rotation === 180 || rotation === 270 ? fitW : 0),
    y: bottom + (rotation === 90 || rotation === 180 ? fitH : 0),
    width: item.width * scale,
    height: item.height * scale,
    rotate: degrees(-rotation),
  });
}

export interface SheetOptions {
  perSheet: 2 | 4 | 6 | 9;
  paper: PaperName;
  border: boolean;
}

export async function pagesPerSheet(bytes: Uint8Array, o: SheetOptions): Promise<{ bytes: Uint8Array; sheets: number }> {
  const source = await loadPdf(bytes);
  const out = await PDFDocument.create();
  const [short, long] = PAPER_SIZES[o.paper];
  const landscape = o.perSheet === 2 || o.perSheet === 6;
  const [cols, rows] = { 2: [2, 1], 4: [2, 2], 6: [3, 2], 9: [3, 3] }[o.perSheet];
  const [sheetW, sheetH] = landscape ? [long, short] : [short, long];
  const gap = 12;
  const cellW = (sheetW - gap * (cols + 1)) / cols;
  const cellH = (sheetH - gap * (rows + 1)) / rows;
  const pages = source.getPages();
  // Embedded together, so a logo used on every page is stored once. Empty pages cannot be embedded.
  const filled = pages.filter((page) => page.node.Contents());
  const boxes = filled.map((page) => {
    const b = page.getCropBox();
    return { left: b.x, bottom: b.y, right: b.x + b.width, top: b.y + b.height };
  });
  const embedded = filled.length ? await out.embedPages(filled, boxes) : [];
  const itemFor = new Map(filled.map((page, i) => [page, embedded[i]]));

  for (let start = 0; start < pages.length; start += o.perSheet) {
    const sheet = out.addPage([sheetW, sheetH]);
    for (const [i, page] of pages.slice(start, start + o.perSheet).entries()) {
      const x = gap + (i % cols) * (cellW + gap);
      const y = sheetH - (Math.floor(i / cols) + 1) * (cellH + gap);
      const item = itemFor.get(page);
      if (item) placePage(sheet, item, rotationOf(page), x, y, cellW, cellH);
      if (o.border) sheet.drawRectangle({ x, y, width: cellW, height: cellH, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.5 });
    }
  }
  return { bytes: await out.save(), sheets: out.getPageCount() };
}

/** Takes one page from each file in turn. Reversing the second suits backs scanned last page first. */
export async function mixPdfs(files: Uint8Array[], reverseSecond: boolean): Promise<Uint8Array> {
  if (files.length < 2) throw new Error('Add at least two PDF files.');
  const out = await PDFDocument.create();
  const queues = [];
  for (const [i, bytes] of files.entries()) {
    const source = await loadPdf(bytes);
    const pages = await out.copyPages(source, source.getPageIndices());
    queues.push(i === 1 && reverseSecond ? pages.reverse() : pages);
  }
  const longest = Math.max(...queues.map((q) => q.length));
  for (let i = 0; i < longest; i += 1) for (const q of queues) if (q[i]) out.addPage(q[i]);
  return out.save();
}

export interface HeaderFooterOptions {
  header: string;
  footer: string;
  align: 'left' | 'center' | 'right';
  size: number;
  skipFirst: boolean;
  date: string;
}

/** {page}, {pages} and {date} are replaced on every page. */
export async function headerFooterPdf(bytes: Uint8Array, o: HeaderFooterOptions): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const [header, footer] = [sanitizeWinAnsi(o.header), sanitizeWinAnsi(o.footer)];
  if (!header.trim() && !footer.trim()) throw new Error('Type a header or a footer.');
  await prepareText(doc, header + footer + o.date);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const edge = 28;

  pages.forEach((page, index) => {
    if (o.skipFirst && index === 0) return;
    const box = page.getCropBox();
    const rotation = rotationOf(page);
    const [shownW, shownH] = shownSize(page);
    const put = (template: string, fromBottom: number) => {
      const text = template
        .replaceAll('{pages}', String(pages.length))
        .replaceAll('{page}', String(index + 1))
        .replaceAll('{date}', o.date);
      if (!text.trim()) return;
      const width = textWidth(font, text, o.size);
      const dx = o.align === 'left' ? edge : o.align === 'right' ? shownW - edge - width : (shownW - width) / 2;
      // From the position the reader sees to the page's own, unrotated coordinates.
      const [x, y] = {
        0: [dx, fromBottom],
        90: [box.width - fromBottom, dx],
        180: [box.width - dx, box.height - fromBottom],
        270: [fromBottom, box.height - dx],
      }[rotation as 0 | 90 | 180 | 270] ?? [dx, fromBottom];
      drawText(page, text, { x: box.x + x, y: box.y + y, size: o.size, font, color: rgb(0.2, 0.2, 0.2), rotate: degrees(rotation) });
    };
    put(header, shownH - edge);
    put(footer, edge - o.size * 0.7);
  });
  return doc.save();
}

export interface FormFieldInfo {
  name: string;
  kind: 'text' | 'check' | 'choice';
  value: string;
  options?: string[];
  multiline?: boolean;
}

export async function readFormFields(bytes: Uint8Array): Promise<FormFieldInfo[]> {
  const form = (await loadPdf(bytes)).getForm();
  const out: FormFieldInfo[] = [];
  for (const field of form.getFields()) {
    if (field.isReadOnly()) continue;
    const name = field.getName();
    if (field instanceof PDFTextField) {
      let value = '';
      try {
        value = field.getText() ?? '';
      } catch {
        // Rich text values cannot be read; the person can type a new one.
      }
      out.push({ name, kind: 'text', value, multiline: field.isMultiline() });
    } else if (field instanceof PDFCheckBox) {
      out.push({ name, kind: 'check', value: field.isChecked() ? 'yes' : '' });
    } else if (field instanceof PDFRadioGroup) {
      out.push({ name, kind: 'choice', value: field.getSelected() ?? '', options: field.getOptions() });
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      out.push({ name, kind: 'choice', value: field.getSelected()[0] ?? '', options: field.getOptions() });
    }
  }
  return out;
}

export async function fillForm(bytes: Uint8Array, values: Record<string, string>, lock: boolean): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const form = doc.getForm();
  for (const field of form.getFields()) {
    const value = values[field.getName()];
    if (value === undefined || field.isReadOnly()) continue;
    if (field instanceof PDFTextField) {
      // Form fields use the built-in PDF font, which has no Hindi or ₹.
      if (/[^\n\r\x20-\x7E\xA1-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]/.test(value)) {
        throw new Error(`"${field.getName()}" can only hold English letters. For Hindi or Marathi, add text with Edit PDF.`);
      }
      const max = field.getMaxLength();
      if (max !== undefined && value.length > max) throw new Error(`"${field.getName()}" allows only ${max} characters.`);
      field.setText(value || undefined);
    } else if (field instanceof PDFCheckBox) {
      if (value) field.check();
      else field.uncheck();
    } else if (field instanceof PDFRadioGroup || field instanceof PDFDropdown || field instanceof PDFOptionList) {
      if (value) field.select(value);
      else field.clear();
    }
  }
  if (lock) form.flatten();
  return doc.save();
}
