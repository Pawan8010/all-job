/**
 * Turns the text of a PDF into Word, Excel and PowerPoint files. Used by the browser tools and
 * by the server routes, so both give the same result.
 */
import type { Paragraph as DocxParagraph } from 'docx';

export interface PositionedLine {
  text: string;
  maxHeight: number;
  cells: Array<{ x: number; str: string }>;
}

export interface PdfPageText {
  pageNum: number;
  lines: PositionedLine[];
}

/** The part of a pdf.js document that is used here. */
interface PdfDocument {
  numPages: number;
  getPage(n: number): Promise<{ getTextContent(): Promise<{ items: unknown[] }> }>;
}

export async function readPdfPages(pdfDoc: PdfDocument, onPage?: (page: number, total: number) => void): Promise<PdfPageText[]> {
  const pages: PdfPageText[] = [];
  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
    onPage?.(pageNum, pdfDoc.numPages);
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    const items: Array<{ str: string; x: number; y: number; height: number }> = [];
    for (const raw of textContent.items as Array<{ str?: unknown; transform?: number[]; height?: number }>) {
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
}

export async function buildDocx(
  pages: PdfPageText[],
  title = ''
): Promise<{ bytes: ArrayBuffer; paragraphCount: number; extractedChars: number }> {
  const { Document, HeadingLevel, Packer, PageBreak, Paragraph, TextRun } = await import('docx');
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
    title: (title || 'AmchiPDF Export').slice(0, 120),
    description: 'Converted from PDF by AmchiPDF',
    sections: [{ properties: {}, children }],
  });

  return { bytes: await Packer.toArrayBuffer(docx), paragraphCount, extractedChars };
}

export async function buildXlsx(pages: PdfPageText[]): Promise<{ bytes: ArrayBuffer; rowCount: number }> {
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

  return { bytes: XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer, rowCount };
}

export async function buildPptx(pages: PdfPageText[], title = ''): Promise<{ bytes: ArrayBuffer }> {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.author = 'AmchiSlides / AmchiPDF';
  pptx.title = (title || 'AmchiSlides Export').slice(0, 120);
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

  return { bytes: (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer };
}
