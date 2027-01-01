import fs from 'node:fs';
import { PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import { convertOfficeToPdfWithFallback } from '../server/converters.ts';
import { sanitizeWinAnsi } from '../src/lib/files.ts';
import { buildInvoicePdf, buildTemplateResumePdf } from '../src/lib/globalPdfBuilders.ts';
import { applyAnnotationsToPdf, createSamplePdf } from '../src/lib/pdfEngine.ts';
import { graphemes, setFontLoader } from '../src/lib/pdfText.ts';
import { addWatermarkPdf, textToDocxBlob, textToPdf } from '../src/lib/pdfToolsExtra.ts';
import { RESUME_STARTER_PROFILES, RESUME_TEMPLATES } from '../src/lib/resumeTemplates.ts';
import { generateQrPdfBytes, htmlToPdfBytes, markdownToPdfBytes } from '../src/lib/trendingEngine.ts';

const HINDI = 'विद्यार्थी राष्ट्र क्षेत्र हिन्दी';
const MARATHI = 'महाराष्ट्र दुसऱ्या कर्तृत्व ट्रॅक्टर';
const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** Returns the Devanagari/₹ words a PDF draws, and fails on any missing glyph. */
async function drawnWords(bytes: Uint8Array, outName?: string): Promise<string[]> {
  if (process.env.PDF_OUT && outName) fs.writeFileSync(`${process.env.PDF_OUT}/${outName}.pdf`, bytes);
  const doc = await PDFDocument.load(bytes);
  const words: string[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream) || obj.dict.toString().includes('/Image')) continue;
    const content = Buffer.from(decodePDFRawStream(obj).decode()).toString('latin1');
    for (const [, hex, body] of content.matchAll(/\/ActualText <FEFF([0-9A-F]+)>>>\s*BDC([\s\S]*?)EMC/gi)) {
      words.push(hex.match(/.{4}/g)!.map((h) => String.fromCharCode(Number.parseInt(h, 16))).join(''));
      const codes = [...body.matchAll(/<([0-9A-F]+)> Tj/gi)].flatMap((m) => m[1].match(/.{4}/g)!);
      expect(codes.length).toBeGreaterThan(0);
      expect(codes).not.toContain('0000');
    }
  }
  return words;
}
const expectWords = (drawn: string[], ...texts: string[]) =>
  expect(drawn).toEqual(expect.arrayContaining(texts.flatMap((t) => t.split(' '))));

describe('Hindi and Marathi PDFs', () => {
  beforeAll(() => setFontLoader(async (w) => new Uint8Array(fs.readFileSync(`public/fonts/NotoSansDevanagari-${w}.ttf`))));

  it('keeps Devanagari and ₹ but still drops unsupported characters', () => {
    expect(sanitizeWinAnsi(`${HINDI} ₹500 😀漢`)).toBe(`${HINDI} ₹500 `);
  });

  it('never splits a conjunct or separates a vowel sign', () => {
    expect(graphemes('क्षेत्र')).toEqual(['क्षे', 'त्र']);
  });

  it('draws text, Markdown and HTML documents', async () => {
    expectWords(await drawnWords(await textToPdf(HINDI, `${MARATHI}\nFee ₹500`), 'text'), HINDI, MARATHI, '₹');
    const md = `# ${HINDI}\n\n${MARATHI} mixed English\n\n- ${HINDI}\n\n\`\`\`\n${MARATHI}\n\`\`\``;
    expectWords(await drawnWords(await markdownToPdfBytes(md), 'markdown'), HINDI, MARATHI);
    if (typeof DOMParser !== 'undefined') expectWords(await drawnWords(await htmlToPdfBytes(`<p>${HINDI}</p>`)), HINDI);
  });

  it('breaks very long words without losing letters', async () => {
    const long = 'महाराष्ट्र'.repeat(40);
    expect((await drawnWords(await textToPdf('', long))).join('')).toBe(long);
  });

  it('draws watermarks, editor text and QR captions', async () => {
    const base = await createSamplePdf('Base');
    const mark = { text: 'गोपनीय Draft', opacity: 0.3, fontSize: 60, angle: 45, colorHex: '#c23824' };
    expectWords(await drawnWords(await addWatermarkPdf(base, mark), 'watermark'), 'गोपनीय');
    const note = { id: '1', kind: 'text', pageIndex: 0, x: 0.1, y: 0.6, width: 0.6, text: `${HINDI}\n${MARATHI}`, fontSize: 24, color: '#1144aa' };
    expectWords(await drawnWords(await applyAnnotationsToPdf(base, [note as never]), 'annotate'), HINDI, MARATHI);
    expectWords(await drawnWords(await generateQrPdfBytes(PNG, { caption: HINDI, subtext: MARATHI }), 'qr'), HINDI, MARATHI);
  });

  it('draws invoices', async () => {
    const invoice = await buildInvoicePdf({
      invoiceNumber: 'म-१२', issueDate: '2027-01-01', dueDate: '2027-01-15', currency: 'INR',
      fromName: HINDI, fromAddress: 'पुणे\nमहाराष्ट्र', toName: 'ग्राहक', toAddress: 'मुंबई',
      items: [{ description: MARATHI, quantity: 2, rate: 500 }], taxPercent: 18, discountAmount: 0, notes: 'धन्यवाद ₹',
    } as never);
    expectWords(await drawnWords(invoice, 'invoice'), HINDI, MARATHI, 'ग्राहक', 'मुंबई', 'धन्यवाद');
  });

  it.each(RESUME_TEMPLATES.map((t) => t.id))('draws the %s resume', async (templateId) => {
    const base = Object.values(RESUME_STARTER_PROFILES)[0].data;
    const resume = await buildTemplateResumePdf({ ...base, templateId, fullName: 'अश्विनी', headline: HINDI, summary: MARATHI } as never);
    expectWords(await drawnWords(resume, `resume-${templateId}`), 'अश्विनी', HINDI, MARATHI);
  });

  it('draws Word files converted without LibreOffice', async (ctx) => {
    const docx = Buffer.from(await (await textToDocxBlob(HINDI, MARATHI)).arrayBuffer());
    const { buffer, engine } = await convertOfficeToPdfWithFallback(docx, '.docx');
    if (engine !== 'node') return ctx.skip();
    expectWords(await drawnWords(buffer), HINDI, MARATHI);
  });

  it('adds no font to Latin-only documents', async () => {
    expect((await textToPdf('Plain', 'English only')).length).toBeLessThan(5_000);
  });
});
