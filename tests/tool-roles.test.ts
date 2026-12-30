import { describe, it, expect } from 'vitest';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import {
  parsePageRanges,
  mergePdfs,
  splitPdf,
  rotatePdf,
  organizePdf,
  applyAnnotationsToPdf,
  createSamplePdf,
} from '../src/lib/pdfEngine';
import {
  cropPdf,
  removePagesPdf,
  addPageNumbersPdf,
  addWatermarkPdf,
  reconstructPageTextFromItems,
  textToPdf,
  textToDocxBlob,
  csvTextToXlsxBlob,
  xlsxBytesToCsv,
  parseSpreadsheetBytes,
} from '../src/lib/pdfToolsExtra';
import {
  readPdfMetadata,
  updatePdfMetadata,
  stripPdfMetadata,
  flattenPdf,
  computeLineDiff,
  parseMarkdownBlocks,
  markdownToPdfBytes,
  htmlToPdfBytes,
  generateQrPdfBytes,
} from '../src/lib/trendingEngine';
import {
  calculateInvoiceTotals,
  formatInvoiceMoney,
  buildInvoicePdf,
  buildTemplateResumePdf,
  estimatePasswordEntropy,
  generatePassphrase,
  analyzeTextStats,
  sortJsonKeys,
  jsonArrayToCsv,
} from '../src/lib/globalPdfBuilders';
import {
  RESUME_TEMPLATES,
  RESUME_STARTER_PROFILES,
  evaluateAtsReadiness,
} from '../src/lib/resumeTemplates';
import {
  KB_TARGET_PRESETS,
  IMAGE_RESIZE_PRESETS,
  PASSPORT_PRESETS,
  mimeToExtension,
  inferImageMimeFromFile,
  convertPhysicalToPixels,
  convertPixelsToPhysical,
  computeAspectFitSize,
  computeSavingsPercent,
  computeSheetLayout,
  formatBase64Output,
} from '../src/lib/imageEngine';
import {
  localSummarize,
  localAskDocument,
  localRewriteText,
  localResumeCoach,
} from '../src/lib/localDocAnalyzer';
import { sanitizeClientFilename, sanitizeWinAnsi, formatBytes } from '../src/lib/files';
import {
  convertPdfToDocx,
  convertPdfToExcel,
  convertPdfToPptx,
  compressPdfWithGhostscript,
  convertOfficeToPdf,
  ocrPdfWithOcrmypdf,
  protectPdfWithQpdf,
  unlockPdfWithQpdf,
  probeCapabilities,
  DependencyMissingError,
} from '../server/converters';

async function makeMultiPagePdf(pages: Array<{ width?: number; height?: number; text?: string }>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages.length; i += 1) {
    const spec = pages[i];
    const page = doc.addPage([spec.width ?? 595.28, spec.height ?? 841.89]);
    page.drawText(spec.text ?? `Test page ${i + 1} content line`, {
      x: 50,
      y: (spec.height ?? 841.89) - 80,
      size: 14,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
  }
  return doc.save();
}

describe('Role 1: PDF Manipulation Tools', () => {
  it('mergePdfs combines mixed page sizes and rejects <2 files', async () => {
    const a4 = await makeMultiPagePdf([{ width: 595.28, height: 841.89, text: 'A4 Doc' }]);
    const letter = await makeMultiPagePdf([{ width: 612, height: 792, text: 'Letter Doc' }, { text: 'Page 2' }]);
    const merged = await mergePdfs([
      { bytes: a4, name: 'a4.pdf' },
      { bytes: letter, name: 'letter.pdf' },
    ]);
    expect(merged.pageCount).toBe(3);
    const loaded = await PDFDocument.load(merged.bytes);
    expect(loaded.getPage(0).getWidth()).toBeCloseTo(595.28, 1);
    expect(loaded.getPage(1).getWidth()).toBeCloseTo(612, 1);
    await expect(mergePdfs([{ bytes: a4, name: 'a4.pdf' }])).rejects.toThrow();
  });

  it('splitPdf handles extract-single, individual-zip, ranges-zip, and validates bad ranges', async () => {
    const src = await makeMultiPagePdf([
      { text: 'P1' }, { text: 'P2' }, { text: 'P3' }, { text: 'P4' },
    ]);

    const single = await splitPdf(src, '2-3', 'extract-single', 'report.pdf');
    expect(single.pageCount).toBe(2);
    expect(single.outputCount).toBe(1);
    expect(single.filename.endsWith('.pdf')).toBe(true);

    const indZip = await splitPdf(src, '1, 4', 'individual-zip', 'report.pdf');
    expect(indZip.outputCount).toBe(2);
    const z1 = await JSZip.loadAsync(await indZip.blob.arrayBuffer());
    expect(Object.keys(z1.files).filter((n) => n.endsWith('.pdf')).length).toBe(2);

    const rangeZip = await splitPdf(src, '1-2, 3-4', 'ranges-zip', 'report.pdf');
    expect(rangeZip.outputCount).toBe(2);
    expect(rangeZip.pageCount).toBe(4);
    const z2 = await JSZip.loadAsync(await rangeZip.blob.arrayBuffer());
    expect(Object.keys(z2.files).filter((n) => n.endsWith('.pdf')).length).toBe(2);

    expect(parsePageRanges('3-1', 4)).toEqual([2, 1, 0]);
    expect(parsePageRanges('', 4)).toEqual([0, 1, 2, 3]);
    expect(() => parsePageRanges('99', 4)).toThrow();
    expect(() => parsePageRanges('abc', 4)).toThrow();
  });

  it('rotatePdf handles negative and cumulative rotation deltas', async () => {
    const src = await makeMultiPagePdf([{ text: 'R1' }, { text: 'R2' }]);
    const once = await rotatePdf(src, { 0: 90, 1: -90 });
    const loaded1 = await PDFDocument.load(once);
    expect(loaded1.getPage(0).getRotation().angle).toBe(90);
    expect(loaded1.getPage(1).getRotation().angle).toBe(270);

    const twice = await rotatePdf(once, { 0: 270, 1: 90 });
    const loaded2 = await PDFDocument.load(twice);
    expect(loaded2.getPage(0).getRotation().angle).toBe(0);
    expect(loaded2.getPage(1).getRotation().angle).toBe(0);
  });

  it('organizePdf reorders, duplicates, inserts blank, rotates, and rejects empty', async () => {
    const src = await makeMultiPagePdf([{ text: 'One' }, { text: 'Two' }]);
    const res = await organizePdf(src, [
      { uid: '1', kind: 'source', sourcePageIndex: 1, label: '2', rotation: 90, widthPt: 595, heightPt: 842 },
      { uid: '2', kind: 'blank', sourcePageIndex: -1, label: 'Blank', rotation: 0, widthPt: 595, heightPt: 842 },
      { uid: '3', kind: 'source', sourcePageIndex: 0, label: '1', rotation: 0, widthPt: 595, heightPt: 842 },
      { uid: '4', kind: 'source', sourcePageIndex: 0, label: '1 copy', rotation: 180, widthPt: 595, heightPt: 842 },
    ]);
    expect(res.pageCount).toBe(4);
    const loaded = await PDFDocument.load(res.bytes);
    expect(loaded.getPage(0).getRotation().angle).toBe(90);
    expect(loaded.getPage(3).getRotation().angle).toBe(180);
    await expect(organizePdf(src, [])).rejects.toThrow();
  });

  it('cropPdf offsets accurately from non-zero CropBox origin when re-cropping', async () => {
    const src = await makeMultiPagePdf([{ width: 600, height: 800 }]);
    const first = await cropPdf(src, { top: 50, right: 50, bottom: 50, left: 50 });
    const doc1 = await PDFDocument.load(first);
    const box1 = doc1.getPage(0).getCropBox();
    expect(box1.x).toBe(50);
    expect(box1.y).toBe(50);
    expect(box1.width).toBe(500);
    expect(box1.height).toBe(700);

    // Re-cropping an already-cropped PDF must offset from (50, 50), not reset to (0, 0)
    const second = await cropPdf(first, { top: 20, right: 20, bottom: 20, left: 20 });
    const doc2 = await PDFDocument.load(second);
    const box2 = doc2.getPage(0).getCropBox();
    expect(box2.x).toBe(70);
    expect(box2.y).toBe(70);
    expect(box2.width).toBe(460);
    expect(box2.height).toBe(660);
  });

  it('removePagesPdf removes target range and blocks removing every page', async () => {
    const src = await makeMultiPagePdf([{ text: '1' }, { text: '2' }, { text: '3' }]);
    const out = await removePagesPdf(src, '2');
    expect(out.remainingCount).toBe(2);
    await expect(removePagesPdf(src, '1-3')).rejects.toThrow();
  });

  it('addPageNumbersPdf supports all 4 positions and both formats', async () => {
    const src = await makeMultiPagePdf([{ text: 'A' }, { text: 'B' }]);
    for (const position of ['bottom-center', 'bottom-right', 'top-center', 'top-right'] as const) {
      for (const format of ['number', 'page-of-total'] as const) {
        const res = await addPageNumbersPdf(src, { position, startAt: 5, format, fontSize: 10 });
        const loaded = await PDFDocument.load(res);
        expect(loaded.getPageCount()).toBe(2);
      }
    }
  });

  it('addWatermarkPdf handles angled watermarks, short/invalid hex, and strips emoji safely', async () => {
    const src = await makeMultiPagePdf([{ text: 'Confidential doc' }]);
    for (const angle of [0, 45, -45, 90]) {
      const res = await addWatermarkPdf(src, {
        text: 'DRAFT 🔒 2026',
        opacity: 0.3,
        fontSize: 42,
        angle,
        colorHex: angle === 45 ? '#f00' : 'invalid-hex',
      });
      expect(res.length).toBeGreaterThan(src.length);
    }
    await expect(
      addWatermarkPdf(src, { text: '🔥🔥🔥', opacity: 0.3, fontSize: 40, angle: 45, colorHex: '#000' })
    ).rejects.toThrow();
  });

  it('applyAnnotationsToPdf renders all annotation kinds without WinAnsi crash', async () => {
    const src = await makeMultiPagePdf([{ text: 'Base page' }]);
    const out = await applyAnnotationsToPdf(src, [
      { id: '1', pageIndex: 0, kind: 'text', x: 0.1, y: 0.1, text: 'Hello — world 🌍', color: '#111111', fontSize: 14 },
      { id: '2', pageIndex: 0, kind: 'highlight', x: 0.1, y: 0.2, width: 0.3, height: 0.04, color: '#ffea00', opacity: 0.35 },
      { id: '3', pageIndex: 0, kind: 'underline', x: 0.1, y: 0.25, width: 0.3, height: 0.01, color: '#0055ff' },
      { id: '4', pageIndex: 0, kind: 'strike', x: 0.1, y: 0.3, width: 0.3, height: 0.02, color: '#cc0000' },
      { id: '5', pageIndex: 0, kind: 'rect', x: 0.1, y: 0.35, width: 0.2, height: 0.1, color: '#22aa22' },
      { id: '6', pageIndex: 0, kind: 'circle', x: 0.4, y: 0.35, width: 0.15, height: 0.15, color: '#7722cc' },
      { id: '7', pageIndex: 0, kind: 'arrow', x: 0.1, y: 0.55, width: 0.25, height: 0.1, color: '#c23824' },
      { id: '8', pageIndex: 0, kind: 'draw', x: 0.1, y: 0.7, points: [{ x: 0.1, y: 0.7 }, { x: 0.2, y: 0.75 }, { x: 0.3, y: 0.72 }], color: '#000000', strokeWidth: 2 },
    ]);
    const loaded = await PDFDocument.load(out);
    expect(loaded.getPageCount()).toBe(1);
  });

  it('reconstructPageTextFromItems preserves line breaks and paragraph gaps', () => {
    const text = reconstructPageTextFromItems([
      { str: 'Invoice', transform: [1, 0, 0, 14, 50, 780], height: 14 },
      { str: '#1001', transform: [1, 0, 0, 14, 110, 780], height: 14, hasEOL: true },
      { str: 'Client: Acme Corp', transform: [1, 0, 0, 11, 50, 760], height: 11 },
      { str: 'Total: $450.00', transform: [1, 0, 0, 11, 50, 720], height: 11 },
    ]);
    expect(text).toBe('Invoice #1001\nClient: Acme Corp\n\nTotal: $450.00');
  });
});

describe('Role 2: Office, Text & Spreadsheet Conversion Tools', () => {
  it('textToPdf wraps oversized unbroken URLs across lines without overflow error', async () => {
    const longUrl = `https://example.com/${'segment/'.repeat(30)}`;
    const pdfBytes = await textToPdf('Very Long Title '.repeat(8), `Check link:\n${longUrl}\n\n${'Line content. '.repeat(120)}`);
    const loaded = await PDFDocument.load(pdfBytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it('textToDocxBlob produces a valid OOXML archive', async () => {
    const blob = await textToDocxBlob('Quarterly Notes', 'Revenue grew 22%.\nNext milestone: Q3 launch.');
    expect(blob.size).toBeGreaterThan(1000);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(zip.file('word/document.xml')).not.toBeNull();
  });

  it('csvTextToXlsxBlob + xlsxBytesToCsv + parseSpreadsheetBytes round-trip commas, quotes, and sheet names', async () => {
    const csv = 'Name,Role,Note\n"Patel, Maya","Lead ""PM""",Global launch\nNoah,Dev,Seoul';
    const blob = await csvTextToXlsxBlob(csv, 'Q1: Report/2026?*');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const parsed = parseSpreadsheetBytes(bytes);
    expect(parsed.sheetNames[0]).not.toMatch(/[:\\/?*[\]]/);
    expect(parsed.sheets[parsed.sheetNames[0]][1][0]).toBe('Patel, Maya');
    const back = xlsxBytesToCsv(bytes, 0);
    expect(back.csv).toContain('"Patel, Maya"');
  });

  it('server converters work cleanly for DOCX, XLSX, PPTX, Ghostscript, and fail honestly when host binaries missing', async () => {
    const sample = Buffer.from(await createSamplePdf('Server Converter Test'));

    const docx = await convertPdfToDocx(sample, { title: 'Test Export' });
    expect(docx.pageCount).toBe(3);
    expect(docx.buffer.subarray(0, 2).toString('ascii')).toBe('PK');

    const excel = await convertPdfToExcel(sample);
    expect(excel.pageCount).toBe(3);
    const wb = XLSX.read(excel.buffer, { type: 'buffer' });
    expect(wb.SheetNames.length).toBe(3);

    const pptx = await convertPdfToPptx(sample, 'Deck Test');
    expect(pptx.slideCount).toBe(3);
    expect(pptx.buffer.subarray(0, 2).toString('ascii')).toBe('PK');

    const caps = await probeCapabilities();
    if (caps.ghostscript.available) {
      const gsOut = await compressPdfWithGhostscript(sample, 'ebook');
      expect(gsOut.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    }
    if (!caps.libreoffice.available) {
      await expect(convertOfficeToPdf(Buffer.from('stub'), '.docx')).rejects.toBeInstanceOf(DependencyMissingError);
    }
    if (!caps.ocrmypdf.available) {
      await expect(ocrPdfWithOcrmypdf(sample)).rejects.toBeInstanceOf(DependencyMissingError);
    }
    if (!caps.qpdf.available) {
      await expect(protectPdfWithQpdf(sample, 'secret')).rejects.toBeInstanceOf(DependencyMissingError);
      await expect(unlockPdfWithQpdf(sample, 'secret')).rejects.toBeInstanceOf(DependencyMissingError);
    }
  });
});

describe('Role 3: Trending Document Tools (Metadata, Flatten, Diff, Markdown, HTML, QR)', () => {
  it('metadata read/update/strip cycle persists and clears all fields', async () => {
    const src = await makeMultiPagePdf([{ text: 'Meta' }]);
    const updated = await updatePdfMetadata(src, {
      title: 'Annual Plan',
      author: 'Amchi Team',
      subject: '2026 Strategy',
      keywords: 'roadmap, growth, pdf',
      creator: 'TestRunner',
      producer: 'AmchiPDF',
    });
    const info = await readPdfMetadata(updated);
    expect(info.title).toBe('Annual Plan');
    expect(info.author).toBe('Amchi Team');
    expect(info.keywords).toContain('roadmap');

    const stripped = await stripPdfMetadata(updated);
    const clean = await readPdfMetadata(stripped);
    expect(clean.title).toBe('');
    expect(clean.author).toBe('');
  });

  it('flattenPdf flattens interactive AcroForm fields cleanly', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 300]);
    const form = doc.getForm();
    const field = form.createTextField('applicant.name');
    field.setText('Maya Patel');
    field.addToPage(page, { x: 40, y: 200, width: 200, height: 24 });
    const bytes = await doc.save();

    const flattened = await flattenPdf(bytes, 'forms');
    expect(flattened.flattenedFields).toBe(1);
    const reloaded = await PDFDocument.load(flattened.bytes);
    expect(reloaded.getForm().getFields().length).toBe(0);
  });

  it('computeLineDiff accurately detects identical, added, removed, and empty inputs', () => {
    const identical = computeLineDiff('a\nb', 'a\nb');
    expect(identical.added).toBe(0);
    expect(identical.removed).toBe(0);
    expect(identical.same).toBe(2);

    const changed = computeLineDiff('line 1\nold line\nline 3', 'line 1\nnew line\nline 3\nextra');
    expect(changed.same).toBe(2);
    expect(changed.removed).toBe(1);
    expect(changed.added).toBe(2);
  });

  it('parseMarkdownBlocks preserves snake_case identifiers and handles code/quotes/hr', () => {
    const md = [
      '# Title with my_var_name',
      '',
      'Use `user_id` and compare _italic phrase_ with total_amount_usd.',
      '',
      '> A quote line',
      '',
      '```ts',
      'const longLine = "' + 'x'.repeat(140) + '";',
      '```',
      '',
      '---',
    ].join('\n');
    const blocks = parseMarkdownBlocks(md);
    expect(blocks[0].text).toBe('Title with my_var_name');
    expect(blocks[1].text).toContain('total_amount_usd');
    expect(blocks[1].text).toContain('italic phrase');
    expect(blocks.some((b) => b.kind === 'quote')).toBe(true);
    expect(blocks.some((b) => b.kind === 'code')).toBe(true);
    expect(blocks.some((b) => b.kind === 'hr')).toBe(true);
  });

  it('markdownToPdfBytes wraps long code lines and multi-page quotes cleanly', async () => {
    const longCode = 'const payload = "' + 'abcdef123456'.repeat(16) + '";';
    const longQuote = '> ' + 'Long quoted paragraph sentence for cross-page accent bar check. '.repeat(140);
    const bytes = await markdownToPdfBytes(`# Doc\n\n\`\`\`js\n${longCode}\n\`\`\`\n\n${longQuote}`);
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it('htmlToPdfBytes strips scripts and builds valid PDF from HTML', async () => {
    const bytes = await htmlToPdfBytes(
      '<html><body><script>alert(1)</script><div>Hello <b>world</b></div><p>Safe text</p></body></html>'
    );
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBe(1);
  });

  it('generateQrPdfBytes embeds QR PNG and auto-fits long captions', async () => {
    const tinyPngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const bytes = await generateQrPdfBytes(tinyPngDataUrl, {
      caption: 'Extremely Long QR Code Banner Caption For Event Check-In Desk 2026',
      subtext: 'https://amchipdf.example/checkin',
    });
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBe(1);
  });
});

describe('Role 4: Business & Utility Tools (Invoice, Resume, Text Stats, Password, JSON/CSV)', () => {
  it('calculateInvoiceTotals clamps negatives/excess discount and formatInvoiceMoney handles JPY', () => {
    const totals = calculateInvoiceTotals({
      items: [
        { description: 'Design', quantity: 2, rate: 500 },
        { description: 'Bad row', quantity: -5, rate: 100 },
      ],
      taxPercent: 10,
      discountAmount: 9999,
      shippingAmount: 50,
    });
    expect(totals.subtotal).toBe(1000);
    expect(totals.discount).toBe(1000);
    expect(totals.tax).toBe(0);
    expect(totals.total).toBe(50);

    expect(formatInvoiceMoney(1234.56, 'USD')).toBe('$1,234.56');
    expect(formatInvoiceMoney(1234.56, 'JPY')).toBe('JPY 1,235');
    expect(formatInvoiceMoney(1234.5, 'INR')).toBe('INR 1,234.50');
  });

  it('buildInvoicePdf paginates 25 items, wraps 3+ line descriptions, and handles long names', async () => {
    const bytes = await buildInvoicePdf({
      invoiceNumber: 'INV-2026-099',
      issueDate: '2026-12-01',
      dueDate: '2026-12-31',
      currency: 'EUR',
      fromName: 'International Enterprise Digital Solutions Consulting Group Ltd.',
      fromAddress: '100 Long Avenue\nBerlin, Germany',
      toName: 'Global Multi-Region Client Operations Holdings Corporation Inc.',
      toAddress: '200 Market St\nLondon, UK',
      items: Array.from({ length: 25 }, (_, i) => ({
        description: `Line item ${i + 1}: Comprehensive cross-platform architecture review, security hardening, and continuous deployment pipeline documentation across multiple environments.`,
        quantity: 1 + (i % 3),
        rate: 250,
      })),
      taxPercent: 19,
      discountAmount: 100,
      shippingAmount: 40,
      statusBadge: 'UNPAID',
      accentHex: '#1d4ed8',
      paymentLink: 'https://payments.example.com/invoices/INV-2026-099/pay-online-now',
      notes: 'Thank you for your business.',
    });
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it('buildTemplateResumePdf renders all 6 templates including overflowing sidebar stress test', async () => {
    const base = RESUME_STARTER_PROFILES.engineer.data;
    for (const tpl of RESUME_TEMPLATES) {
      const stress = {
        ...base,
        templateId: tpl.id,
        skills: Array.from({ length: 25 }, (_, i) => `Skill_${i + 1}`).join(', '),
        certifications: Array.from({ length: 8 }, (_, i) => ({
          name: `Enterprise Cloud Architecture Professional Certification Level ${i + 1}`,
          issuer: 'Global Standards Certification Board Organization',
          year: '2026',
        })),
        experience: [
          {
            role: 'Principal Staff Distributed Systems Platform Engineering Lead',
            company: 'Mega Global Technology Solutions International Corporation',
            period: '2020 - Present',
            bullets: 'Improved throughput by 340%\nCut cloud spend by $120k annually',
          },
        ],
      };
      const pdfBytes = await buildTemplateResumePdf(stress);
      const loaded = await PDFDocument.load(pdfBytes);
      expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
    }

    // Graduate with metrics only in project description still passes ATS metrics check
    const gradCheck = evaluateAtsReadiness({
      ...RESUME_STARTER_PROFILES.graduate.data,
      experience: [{ role: 'Intern', company: 'Lab', period: '2025', bullets: 'Built frontend UI screens' }],
      projects: [{ name: 'App', tech: 'React', description: 'Adopted by 500+ students with 98% satisfaction' }],
    });
    expect(gradCheck.checks.find((c) => c.label.includes('Quantified'))?.pass).toBe(true);
  });

  it('analyzeTextStats filters common filler words and counts sentences/reading time accurately', () => {
    const stats = analyzeTextStats('What when which would could should they them been. React performance optimization improves React rendering speed!');
    expect(stats.sentences).toBe(2);
    const words = stats.topKeywords.map((k) => k.word);
    expect(words).toContain('react');
    expect(words).not.toContain('which');
    expect(words).not.toContain('should');
    expect(analyzeTextStats('').words).toBe(0);
  });

  it('password entropy, passphrase, sortJsonKeys, and jsonArrayToCsv handle edge cases', () => {
    expect(estimatePasswordEntropy('', 62)).toBe(0);
    expect(estimatePasswordEntropy('abcdefghij', 64)).toBe(60);
    const phrase = generatePassphrase({ wordCount: 4, separator: '-', capitalize: true, includeNumber: true });
    expect(phrase.split('-').length).toBe(5);

    const sorted = sortJsonKeys({ z: 1, a: { d: 2, b: [3, { y: 1, x: 2 }] } });
    expect(Object.keys(sorted as Record<string, unknown>)).toEqual(['a', 'z']);

    const csv = jsonArrayToCsv([
      { name: 'Ada, Lovelace', meta: { lang: 'math' }, score: 100 },
      { name: 'Alan "Turing"', score: null },
    ]);
    expect(csv).toContain('"Ada, Lovelace"');
    expect(csv).toContain('"{""lang"":""math""}"');
    expect(jsonArrayToCsv([])).toBeNull();
    expect(jsonArrayToCsv({ not: 'array' })).toBeNull();
  });
});

describe('Role 5: Image Studio Math & Presets', () => {
  it('unit conversion, aspect fit, savings, sheet layout, and base64 output are accurate', () => {
    expect(KB_TARGET_PRESETS.length).toBeGreaterThan(0);
    expect(IMAGE_RESIZE_PRESETS.length).toBeGreaterThan(0);
    expect(PASSPORT_PRESETS.length).toBeGreaterThan(0);

    expect(convertPhysicalToPixels(2, 'in', 300)).toBe(600);
    expect(convertPixelsToPhysical(600, 'in', 300)).toBe(2);
    expect(convertPhysicalToPixels(25.4, 'mm', 300)).toBe(300);
    expect(convertPhysicalToPixels(2.54, 'cm', 300)).toBe(300);
    expect(convertPhysicalToPixels(100, 'px', 300)).toBe(100);

    expect(computeAspectFitSize(1920, 1080, 'width', 960)).toEqual({ width: 960, height: 540 });
    expect(computeSavingsPercent(1000, 250)).toBe(75);
    expect(computeSavingsPercent(0, 100)).toBe(0);

    const layout = computeSheetLayout(1200, 1800, 300, 400, 20, 40);
    expect(layout.total).toBe(layout.cols * layout.rows);
    expect(layout.cols).toBeGreaterThanOrEqual(3);

    expect(formatBase64Output('data:image/png;base64,ABC', 'raw')).toBe('ABC');
    expect(formatBase64Output('data:image/png;base64,ABC', 'html', 'My "Pic"')).toContain('&quot;Pic&quot;');
    expect(formatBase64Output('data:image/png;base64,ABC', 'css')).toContain('background-image:');

    expect(mimeToExtension('image/webp')).toBe('webp');
    expect(inferImageMimeFromFile({ type: '', name: 'scan.PNG' })).toBe('image/png');
  });
});

describe('Role 6: On-Device AI Fallback Analyzer & File Helpers', () => {
  it('localSummarize, localAskDocument, localRewriteText, and localResumeCoach work end-to-end', () => {
    const doc = [
      '--- Page 1 ---',
      'Northbridge Cloud launched a browser PDF suite in 2026 used by 12,000+ users.',
      'Revenue increased by 42% in Q2 with zero watermark limits.',
      '--- Page 2 ---',
      'Privacy guarantee: files stay in browser memory whenever possible.',
    ].join('\n');

    for (const mode of ['concise', 'detailed', 'bullets', 'eli5'] as const) {
      const s = localSummarize(doc, mode);
      expect(s.length).toBeGreaterThan(40);
    }
    expect(localSummarize('', 'concise')).toContain('Please paste');

    const askHit = localAskDocument(doc, 'What happened to revenue in Q2?');
    expect(askHit).toContain('42%');
    expect(askHit).toContain('Page 1');
    const askMiss = localAskDocument(doc, 'quantum rocket propulsion');
    expect(askMiss).toContain('not mentioned');

    const rewritten = localRewriteText(
      "i'm gonna utilize Node.js   in order to  make make this very fast.",
      'professional'
    );
    expect(rewritten).toContain('I am going to');
    expect(rewritten).toContain('Node.js');
    expect(rewritten).not.toContain('make make');

    const concise = localRewriteText('In order to ship very quickly due to the fact that we care.', 'concise');
    expect(concise.toLowerCase()).toContain('because');

    const simplified = localRewriteText('We will utilize this tool to commence immediately.', 'simplify');
    expect(simplified.toLowerCase()).toContain('use');
    expect(simplified.toLowerCase()).toContain('start');

    const coach = localResumeCoach('review', RESUME_STARTER_PROFILES.engineer.data.experience[0].bullets + '\narjun@example.com React AWS', 'Staff Engineer', 'React TypeScript Kubernetes GraphQL');
    expect(coach).toContain('ATS & Recruiter Readiness Score');
    expect(coach).toContain('Missing Keywords');
  });

  it('sanitizeClientFilename, sanitizeWinAnsi, and formatBytes handle edge cases', () => {
    expect(sanitizeClientFilename('../../weird résumé file!.DOCX', 'pdf')).toMatch(/^amchipdf-.*\.pdf$/);
    expect(sanitizeWinAnsi('Hello — “world” 🚀')).toBe('Hello - "world" ');
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB');
  });
});
