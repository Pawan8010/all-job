import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileDiff,
  FileText,
  ImagePlus,
  Layers,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { FileDropzone } from '../FileDropzone';
import { ToolIconBadge } from '../ToolIconBadge';
import {
  downloadBlob,
  formatBytes,
  hasPdfMagic,
  readFileAsUint8Array,
  sanitizeClientFilename,
} from '../../lib/files';
import { createSamplePdf, renderPdfPageToCanvas } from '../../lib/pdfEngine';
import { extractTextFromPdf } from '../../lib/pdfToolsExtra';
import {
  computeLineDiff,
  flattenPdf,
  generateQrPdfBytes,
  grayscalePdf,
  htmlToPdfBytes,
  markdownToPdfBytes,
  parseMarkdownBlocks,
  readPdfMetadata,
  stripPdfMetadata,
  updatePdfMetadata,
  type DocPageSize,
  type PdfMetadataInfo,
  type PdfTextDiffResult,
} from '../../lib/trendingEngine';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export type TrendingToolId =
  | 'html-to-pdf'
  | 'markdown-to-pdf'
  | 'grayscale-pdf'
  | 'flatten-pdf'
  | 'pdf-metadata'
  | 'compare-pdf'
  | 'qr-code-generator';

const SAMPLE_HTML_TEMPLATES: Record<string, { label: string; html: string }> = {
  invoice: {
    label: 'Invoice',
    html: `<!doctype html>
<html>
<head><title>Invoice INV-2026-041</title></head>
<body style="font-family:Arial,sans-serif;color:#222;line-height:1.5;padding:24px;">
  <h1>INVOICE #INV-2026-041</h1>
  <p><strong>Issued:</strong> December 29, 2026 &nbsp;|&nbsp; <strong>Due:</strong> January 15, 2027</p>
  <hr />
  <h2>Bill To</h2>
  <p>Global Horizon Media Ltd.<br/>42 Market Square, London EC2V 7AE</p>
  <h2>Line Items</h2>
  <table border="1" cellpadding="8" cellspacing="0" style="width:100%;border-collapse:collapse;">
    <tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
    <tr><td>Document Workflow Consulting</td><td>12 hrs</td><td>$95</td><td>$1,140.00</td></tr>
    <tr><td>PDF Template Design & Accessibility Audit</td><td>1</td><td>$450</td><td>$450.00</td></tr>
    <tr><td><strong>Total Due (USD)</strong></td><td></td><td></td><td><strong>$1,590.00</strong></td></tr>
  </table>
  <p style="margin-top:20px;">Thank you for your business. Generated free with AmchiPDF.</p>
</body>
</html>`,
  },
  resume: {
    label: 'Resume / CV',
    html: `<!doctype html>
<html>
<head><title>Alex Rivera - Resume</title></head>
<body style="font-family:Arial,sans-serif;color:#222;line-height:1.5;padding:24px;">
  <h1>Alex Rivera</h1>
  <p>Senior Product Designer · Lisbon / Remote · alex.rivera@example.com</p>
  <hr />
  <h2>Summary</h2>
  <p>Product designer with 8+ years shipping accessible web platforms for global teams across Europe, Asia, and North America.</p>
  <h2>Experience</h2>
  <h3>Lead Designer — Northstar Docs (2023–Present)</h3>
  <ul>
    <li>Redesigned multi-language document editor improving mobile task completion by 34%.</li>
    <li>Established WCAG 2.2 AA design system across web and desktop surfaces.</li>
  </ul>
  <h3>UI Engineer — Meridian Cloud (2020–2023)</h3>
  <ul>
    <li>Built responsive data tables, export workflows, and accessible keyboard navigation.</li>
  </ul>
  <h2>Skills</h2>
  <p>Design Systems · Accessibility (WCAG 2.2) · React · TypeScript · Figma · Prototyping</p>
</body>
</html>`,
  },
  report: {
    label: 'Executive Brief',
    html: `<!doctype html>
<html>
<head><title>Q4 Operations Brief</title></head>
<body style="font-family:Arial,sans-serif;color:#222;line-height:1.5;padding:24px;">
  <h1>Quarterly Operations Brief</h1>
  <p>Prepared for International Leadership Team · Q4 2026</p>
  <hr />
  <h2>Key Highlights</h2>
  <ul>
    <li>All regional offices completed migration to browser-first PDF workflows.</li>
    <li>Zero third-party document storage incidents recorded during the period.</li>
    <li>Average turnaround time for signed vendor contracts dropped under 4 hours.</li>
  </ul>
  <h2>Next Steps</h2>
  <p>Standardize invoice archival metadata and flatten approved agreements prior to long-term retention.</p>
</body>
</html>`,
  },
};

const SAMPLE_MARKDOWN = `# Project Launch Checklist

Everything your international team needs before publishing to production.

## 1. Core Readiness
- Verify responsive layouts on **desktop**, **tablet**, and **mobile**
- Confirm keyboard traversal and visible focus states
- Test downloads in Chrome, Safari, Firefox, and Edge

## 2. Document Quality
> Always flatten finalized contracts and strip hidden metadata before external distribution.

## 3. Sample Release Snippet
\`\`\`bash
npm run lint
npm run test
npm run build
\`\`\`

---

Generated locally in your browser with **AmchiPDF** — no account or cloud upload required.`;

async function createSampleComparisonPdfs(): Promise<[Uint8Array, Uint8Array]> {
  const build = async (title: string, lines: string[]) => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595.28, 841.89]);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText(title, { x: 52, y: 770, size: 20, font: bold, color: rgb(0.12, 0.12, 0.16) });
    let y = 720;
    for (const line of lines) {
      page.drawText(line, { x: 52, y, size: 12, font, color: rgb(0.22, 0.22, 0.28) });
      y -= 26;
    }
    return doc.save();
  };

  const v1 = await build('Service Agreement - Draft v1', [
    'Client: Meridian Global Solutions',
    'Effective Date: January 1, 2027',
    'Monthly Retainer Fee: $2,400 USD',
    'Support Hours: Monday to Friday, 09:00-17:00 UTC',
    'Cancellation Notice: 30 days written notice',
    'Governing Law: Singapore International Arbitration',
  ]);
  const v2 = await build('Service Agreement - Revised v2', [
    'Client: Meridian Global Solutions',
    'Effective Date: January 15, 2027',
    'Monthly Retainer Fee: $2,650 USD',
    'Support Hours: Monday to Friday, 08:00-18:00 UTC',
    'Cancellation Notice: 30 days written notice',
    'Data Retention: Zero server retention for local browser tools',
    'Governing Law: Singapore International Arbitration',
  ]);
  return [v1, v2];
}

export function TrendingTools({ toolId }: { toolId: TrendingToolId }) {
  if (toolId === 'html-to-pdf') return <HtmlToPdfWorkspace />;
  if (toolId === 'markdown-to-pdf') return <MarkdownToPdfWorkspace />;
  if (toolId === 'grayscale-pdf') return <GrayscalePdfWorkspace />;
  if (toolId === 'flatten-pdf') return <FlattenPdfWorkspace />;
  if (toolId === 'pdf-metadata') return <MetadataPdfWorkspace />;
  if (toolId === 'compare-pdf') return <ComparePdfWorkspace />;
  return <QrCodeGeneratorWorkspace />;
}

function ToolHeader({
  toolId,
  product,
  eyebrow,
  title,
  description,
}: {
  toolId: string;
  product: 'pdf' | 'word' | 'excel' | 'slides' | 'image' | 'sign' | 'ocr';
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-4">
      <ToolIconBadge toolId={toolId} product={product} size="lg" />
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-ink-muted">{eyebrow}</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-0.5 break-words">
          {title}
        </h1>
        <p className="text-[15px] text-ink-muted mt-1.5 max-w-2xl">{description}</p>
      </div>
    </div>
  );
}

/* 1. HTML TO PDF */
function HtmlToPdfWorkspace() {
  const [html, setHtml] = useState(SAMPLE_HTML_TEMPLATES.invoice.html);
  const [pageSize, setPageSize] = useState<DocPageSize>('a4');
  const [marginPt, setMarginPt] = useState(44);
  const [fileName, setFileName] = useState('amchipdf-html-document.pdf');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handleDownloadPdf = async () => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const bytes = await htmlToPdfBytes(html, { pageSize, marginPt });
      const outName = sanitizeClientFilename(fileName.replace(/\.pdf$/i, '') || 'html-to-pdf', 'pdf');
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), outName);
      setStatus(`Downloaded ${outName} (${formatBytes(bytes.byteLength)})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate PDF from HTML.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrintPreview = () => {
    setStatus(null);
    try {
      iframeRef.current?.contentWindow?.print();
    } catch {
      setStatus('Use Download PDF for instant offline export.');
    }
  };

  return (
    <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <ToolHeader
        toolId="html-to-pdf"
        product="pdf"
        eyebrow="Browser tool · Sandboxed preview · Real PDF export"
        title="HTML to PDF Converter"
        description="Paste HTML or choose an invoice, resume, or executive brief template. Preview safely with zero script execution and export a real downloadable PDF."
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-[13px] font-medium text-ink-muted mr-1">Templates:</span>
        {Object.entries(SAMPLE_HTML_TEMPLATES).map(([key, tpl]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setHtml(tpl.html);
              setFileName(`amchipdf-${key}.pdf`);
              setStatus(null);
            }}
            className="min-h-[34px] px-3.5 rounded-[var(--radius-sm)] border border-line bg-surface hover:border-line-strong text-[13px] font-medium text-ink cursor-pointer transition-colors"
          >
            {tpl.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-4 flex flex-col">
          <label htmlFor="html-source-input" className="text-[13px] font-semibold text-ink mb-2 flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-accent-text" /> HTML Source
          </label>
          <textarea
            id="html-source-input"
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            spellCheck={false}
            className="w-full min-h-[380px] flex-1 p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line font-mono text-[12.5px] leading-relaxed text-ink resize-y"
          />
        </div>

        <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-4 flex flex-col">
          <p className="text-[13px] font-semibold text-ink mb-2 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-ok-text" /> Sandboxed Live Preview
          </p>
          <iframe
            ref={iframeRef}
            title="HTML document preview"
            sandbox=""
            srcDoc={html}
            className="w-full min-h-[380px] flex-1 rounded-[var(--radius-xs)] border border-line bg-white"
          />
        </div>
      </div>

      <div className="mt-5 bg-surface border border-line rounded-[var(--radius-xs)] p-5 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-[12px] font-semibold text-ink-muted mb-1">Page size</label>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as DocPageSize)}
            className="min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
          >
            <option value="a4">A4 (International)</option>
            <option value="letter">US Letter</option>
          </select>
        </div>
        <div>
          <label className="block text-[12px] font-semibold text-ink-muted mb-1">Margin (pt)</label>
          <input
            type="number"
            min={24}
            max={96}
            value={marginPt}
            onChange={(e) => setMarginPt(Number(e.target.value) || 44)}
            className="w-24 min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink tabular-nums"
          />
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[12px] font-semibold text-ink-muted mb-1">Output filename</label>
          <input
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleDownloadPdf}
            className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" /> {busy ? 'Building PDF...' : 'Download PDF'}
          </button>
          <button
            type="button"
            onClick={handlePrintPreview}
            className="min-h-[42px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-medium text-ink inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4" /> Print / Save PDF
          </button>
        </div>
      </div>

      {error && <p className="mt-3 text-[13px] font-medium text-bad-text">{error}</p>}
      {status && (
        <p className="mt-3 text-[13px] font-medium text-ok-text flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> {status}
        </p>
      )}
    </section>
  );
}

/* 2. MARKDOWN TO PDF */
function MarkdownToPdfWorkspace() {
  const [markdown, setMarkdown] = useState(SAMPLE_MARKDOWN);
  const [pageSize, setPageSize] = useState<DocPageSize>('a4');
  const [fileName, setFileName] = useState('amchipdf-notes.pdf');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const blocks = useMemo(() => parseMarkdownBlocks(markdown), [markdown]);

  const handleDownloadPdf = async () => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const bytes = await markdownToPdfBytes(markdown, { pageSize, marginPt: 50 });
      const outName = sanitizeClientFilename(fileName.replace(/\.pdf$/i, '') || 'markdown', 'pdf');
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), outName);
      setStatus(`Downloaded ${outName} (${formatBytes(bytes.byteLength)})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export Markdown PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <ToolHeader
        toolId="markdown-to-pdf"
        product="word"
        eyebrow="Browser tool · Live formatted preview · No server upload"
        title="Markdown to PDF"
        description="Write headings, checklists, quotes, and code blocks in Markdown and export a clean paginated A4 or US Letter PDF directly in your browser."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-4 flex flex-col">
          <label htmlFor="md-editor-input" className="text-[13px] font-semibold text-ink mb-2 flex items-center gap-2">
            <FileText className="w-4 h-4 text-amchi-word-text" /> Markdown Input
          </label>
          <textarea
            id="md-editor-input"
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            spellCheck={false}
            className="w-full min-h-[400px] flex-1 p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line font-mono text-[13px] leading-relaxed text-ink resize-y"
          />
        </div>

        <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-6 overflow-y-auto max-h-[520px]">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-subtle mb-4">
            Document Preview
          </p>
          <div className="space-y-3 text-ink">
            {blocks.map((b, idx) => {
              if (b.kind === 'h1') {
                return (
                  <h2 key={idx} className="font-display text-2xl font-bold text-ink border-b border-line pb-2">
                    {b.text}
                  </h2>
                );
              }
              if (b.kind === 'h2') {
                return (
                  <h3 key={idx} className="font-display text-lg font-bold text-ink pt-2">
                    {b.text}
                  </h3>
                );
              }
              if (b.kind === 'h3') {
                return (
                  <h4 key={idx} className="font-display text-base font-semibold text-ink pt-1">
                    {b.text}
                  </h4>
                );
              }
              if (b.kind === 'hr') {
                return <hr key={idx} className="border-line my-4" />;
              }
              if (b.kind === 'quote') {
                return (
                  <blockquote key={idx} className="border-l-4 border-accent pl-4 italic text-ink-muted py-1">
                    {b.text}
                  </blockquote>
                );
              }
              if (b.kind === 'code') {
                return (
                  <pre
                    key={idx}
                    className="p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line font-mono text-[12px] text-ink overflow-x-auto"
                  >
                    {b.text}
                  </pre>
                );
              }
              if (b.kind === 'li') {
                return (
                  <div key={idx} className="flex items-start gap-2.5 text-[14px] text-ink-muted pl-2">
                    <span className="text-accent-text font-bold leading-[22px]">•</span>
                    <span>{b.text}</span>
                  </div>
                );
              }
              return (
                <p key={idx} className="text-[14px] leading-relaxed text-ink-muted">
                  {b.text}
                </p>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-5 bg-surface border border-line rounded-[var(--radius-xs)] p-5 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-[12px] font-semibold text-ink-muted mb-1">Page size</label>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as DocPageSize)}
            className="min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
          >
            <option value="a4">A4 (International)</option>
            <option value="letter">US Letter</option>
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[12px] font-semibold text-ink-muted mb-1">Output filename</label>
          <input
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
          />
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleDownloadPdf}
          className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Download className="w-4 h-4" /> {busy ? 'Exporting...' : 'Export PDF'}
        </button>
      </div>

      {error && <p className="mt-3 text-[13px] font-medium text-bad-text">{error}</p>}
      {status && (
        <p className="mt-3 text-[13px] font-medium text-ok-text flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> {status}
        </p>
      )}
    </section>
  );
}

/* 3. PDF TO GRAYSCALE */
function GrayscalePdfWorkspace() {
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('');
  const [contrast, setContrast] = useState(1.1);
  const [scale, setScale] = useState(1.5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ bytes: Uint8Array; pageCount: number; filename: string } | null>(null);

  const loadFile = async (file: File) => {
    setError(null);
    setResult(null);
    const bytes = await readFileAsUint8Array(file);
    if (!hasPdfMagic(bytes)) {
      setError(`"${file.name}" is not a valid PDF document.`);
      return;
    }
    setFileBytes(bytes);
    setFileName(file.name);
  };

  const loadSample = async () => {
    setError(null);
    setResult(null);
    const bytes = await createSamplePdf('AmchiPDF Color-to-Grayscale Sample');
    setFileBytes(bytes);
    setFileName('sample-color.pdf');
  };

  const handleConvert = async () => {
    if (!fileBytes) return;
    setBusy(true);
    setError(null);
    try {
      const out = await grayscalePdf(fileBytes, { scale, contrast, jpegQuality: 0.84 });
      const filename = sanitizeClientFilename(
        (fileName.replace(/\.pdf$/i, '') || 'document') + '-grayscale',
        'pdf'
      );
      setResult({ ...out, filename });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Grayscale conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <ToolHeader
        toolId="grayscale-pdf"
        product="pdf"
        eyebrow="Browser tool · Print & exam ready · No server upload"
        title="PDF to Grayscale (Black & White)"
        description="Convert color PDFs into crisp black-and-white documents ideal for printing, visa applications, bank uploads, and ink savings."
      />

      <FileDropzone
        accept=".pdf,application/pdf"
        label="Drop a PDF to convert to grayscale"
        hint="All conversion runs locally in your browser."
        onFiles={(files) => files[0] && loadFile(files[0])}
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={loadSample}
          className="text-[13px] font-semibold text-accent-text hover:underline cursor-pointer"
        >
          Try with a sample PDF
        </button>
        {fileBytes && (
          <span className="text-[13px] text-ink-muted tabular-nums">
            Loaded: <strong className="text-ink">{fileName}</strong> ({formatBytes(fileBytes.byteLength)})
          </span>
        )}
      </div>

      {fileBytes && (
        <div className="mt-6 bg-surface border border-line rounded-[var(--radius-xs)] p-5 flex flex-wrap items-end gap-5">
          <div>
            <label className="block text-[12px] font-semibold text-ink-muted mb-1">
              Contrast ({contrast.toFixed(2)}×)
            </label>
            <input
              type="range"
              min={0.9}
              max={1.5}
              step={0.05}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="w-40"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-ink-muted mb-1">Resolution profile</label>
            <select
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
            >
              <option value={1.2}>Compact (1.2×)</option>
              <option value={1.5}>Balanced (1.5×)</option>
              <option value={2.0}>Crisp Print (2.0×)</option>
            </select>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleConvert}
            className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[14px] font-semibold cursor-pointer transition-colors"
          >
            {busy ? 'Converting...' : 'Convert to Grayscale'}
          </button>
        </div>
      )}

      {error && <p className="mt-4 text-[13px] font-medium text-bad-text">{error}</p>}

      {result && (
        <div className="mt-5 bg-surface border border-ok rounded-[var(--radius-xs)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-semibold text-ok-text flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Grayscale PDF ready ({result.pageCount} page{result.pageCount === 1 ? '' : 's'})
            </p>
            <p className="text-[13px] text-ink-muted mt-0.5 tabular-nums">
              Size: {formatBytes(result.bytes.byteLength)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadBlob(new Blob([result.bytes as BlobPart], { type: 'application/pdf' }), result.filename)}
            className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download {result.filename}
          </button>
        </div>
      )}
    </section>
  );
}

/* 4. FLATTEN PDF */
function FlattenPdfWorkspace() {
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState<'forms' | 'raster'>('forms');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    bytes: Uint8Array;
    flattenedFields: number;
    pageCount: number;
    filename: string;
  } | null>(null);

  const loadFile = async (file: File) => {
    setError(null);
    setResult(null);
    const bytes = await readFileAsUint8Array(file);
    if (!hasPdfMagic(bytes)) {
      setError(`"${file.name}" is not a valid PDF document.`);
      return;
    }
    setFileBytes(bytes);
    setFileName(file.name);
  };

  const loadSample = async () => {
    setError(null);
    setResult(null);
    const bytes = await createSamplePdf('AmchiPDF Flatten Sample');
    setFileBytes(bytes);
    setFileName('sample-form.pdf');
  };

  const handleFlatten = async () => {
    if (!fileBytes) return;
    setBusy(true);
    setError(null);
    try {
      const out = await flattenPdf(fileBytes, mode);
      const filename = sanitizeClientFilename(
        (fileName.replace(/\.pdf$/i, '') || 'document') + '-flattened',
        'pdf'
      );
      setResult({ ...out, filename });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to flatten PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <ToolHeader
        toolId="flatten-pdf"
        product="pdf"
        eyebrow="Browser tool · Vector forms or immutable visual lock"
        title="Flatten PDF"
        description="Lock fillable form fields or visually flatten annotations and signatures so documents cannot be shifted or accidentally edited."
      />

      <FileDropzone
        accept=".pdf,application/pdf"
        label="Drop a PDF to flatten"
        hint="Runs entirely in your browser for privacy."
        onFiles={(files) => files[0] && loadFile(files[0])}
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={loadSample}
          className="text-[13px] font-semibold text-accent-text hover:underline cursor-pointer"
        >
          Try with a sample PDF
        </button>
        {fileBytes && (
          <span className="text-[13px] text-ink-muted tabular-nums">
            Loaded: <strong className="text-ink">{fileName}</strong> ({formatBytes(fileBytes.byteLength)})
          </span>
        )}
      </div>

      {fileBytes && (
        <div className="mt-6 bg-surface border border-line rounded-[var(--radius-xs)] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('forms')}
              className={`text-left p-4 rounded-[var(--radius-xs)] border cursor-pointer transition-colors ${
                mode === 'forms' ? 'border-accent bg-surface-raised' : 'border-line hover:border-line-strong'
              }`}
            >
              <p className="font-display text-[15px] font-bold text-ink flex items-center gap-2">
                <Layers className="w-4 h-4 text-accent-text" /> Form-Field Flatten (Vector)
              </p>
              <p className="text-[13px] text-ink-muted mt-1">
                Keeps text sharp and searchable while locking interactive AcroForm fields permanently.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setMode('raster')}
              className={`text-left p-4 rounded-[var(--radius-xs)] border cursor-pointer transition-colors ${
                mode === 'raster' ? 'border-accent bg-surface-raised' : 'border-line hover:border-line-strong'
              }`}
            >
              <p className="font-display text-[15px] font-bold text-ink flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amchi-sign-text" /> Full Visual Flatten (Locked)
              </p>
              <p className="text-[13px] text-ink-muted mt-1">
                Renders every page as a clean image layer so signatures, stamps, and overlays cannot be moved.
              </p>
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleFlatten}
            className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[14px] font-semibold cursor-pointer"
          >
            {busy ? 'Flattening...' : 'Flatten PDF'}
          </button>
        </div>
      )}

      {error && <p className="mt-4 text-[13px] font-medium text-bad-text">{error}</p>}

      {result && (
        <div className="mt-5 bg-surface border border-ok rounded-[var(--radius-xs)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-semibold text-ok-text flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Flattened PDF ready ({result.pageCount} page{result.pageCount === 1 ? '' : 's'})
            </p>
            <p className="text-[13px] text-ink-muted mt-0.5 tabular-nums">
              {mode === 'forms'
                ? `${result.flattenedFields} interactive form field(s) flattened · `
                : 'Visual raster lock applied · '}
              {formatBytes(result.bytes.byteLength)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadBlob(new Blob([result.bytes as BlobPart], { type: 'application/pdf' }), result.filename)}
            className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download {result.filename}
          </button>
        </div>
      )}
    </section>
  );
}

/* 5. PDF METADATA EDITOR & STRIPPER */
function MetadataPdfWorkspace() {
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('');
  const [meta, setMeta] = useState<PdfMetadataInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBytes = async (bytes: Uint8Array, name: string) => {
    setError(null);
    setStatus(null);
    try {
      const info = await readPdfMetadata(bytes);
      setFileBytes(bytes);
      setFileName(name);
      setMeta(info);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read PDF metadata.');
    }
  };

  const handleSave = async () => {
    if (!fileBytes || !meta) return;
    setBusy(true);
    setStatus(null);
    try {
      const updated = await updatePdfMetadata(fileBytes, meta);
      const outName = sanitizeClientFilename((fileName.replace(/\.pdf$/i, '') || 'document') + '-metadata', 'pdf');
      downloadBlob(new Blob([updated as BlobPart], { type: 'application/pdf' }), outName);
      setStatus(`Saved updated metadata to ${outName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save metadata.');
    } finally {
      setBusy(false);
    }
  };

  const handleStrip = async () => {
    if (!fileBytes) return;
    setBusy(true);
    setStatus(null);
    try {
      const cleaned = await stripPdfMetadata(fileBytes);
      const outName = sanitizeClientFilename((fileName.replace(/\.pdf$/i, '') || 'document') + '-clean', 'pdf');
      downloadBlob(new Blob([cleaned as BlobPart], { type: 'application/pdf' }), outName);
      setMeta((m) => (m ? { ...m, title: '', author: '', subject: '', keywords: '', creator: '', producer: '' } : m));
      setStatus(`Stripped hidden metadata and downloaded ${outName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to strip metadata.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <ToolHeader
        toolId="pdf-metadata"
        product="pdf"
        eyebrow="Browser tool · Privacy cleaner · SEO & archive properties"
        title="PDF Metadata Editor & Stripper"
        description="Inspect and update hidden PDF Title, Author, Subject, and Keywords — or strip every metadata field in one click before sharing publicly."
      />

      <FileDropzone
        accept=".pdf,application/pdf"
        label="Drop a PDF to inspect or edit metadata"
        hint="Files never leave your device."
        onFiles={async (files) => {
          if (!files[0]) return;
          const bytes = await readFileAsUint8Array(files[0]);
          if (!hasPdfMagic(bytes)) {
            setError(`"${files[0].name}" is not a valid PDF document.`);
            return;
          }
          loadBytes(bytes, files[0].name);
        }}
      />

      <button
        type="button"
        onClick={async () => {
          const sample = await createSamplePdf('AmchiPDF Metadata Sample');
          loadBytes(sample, 'sample-document.pdf');
        }}
        className="mt-3 text-[13px] font-semibold text-accent-text hover:underline cursor-pointer"
      >
        Try with a sample PDF
      </button>

      {meta && (
        <div className="mt-6 bg-surface border border-line rounded-[var(--radius-xs)] p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['title', 'Document Title'],
                ['author', 'Author'],
                ['subject', 'Subject'],
                ['keywords', 'Keywords (comma-separated)'],
                ['creator', 'Creator Application'],
                ['producer', 'PDF Producer'],
              ] as Array<[keyof Pick<PdfMetadataInfo, 'title' | 'author' | 'subject' | 'keywords' | 'creator' | 'producer'>, string]>
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">{label}</label>
                <input
                  type="text"
                  value={meta[key]}
                  onChange={(e) => setMeta({ ...meta, [key]: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
                />
              </div>
            ))}
          </div>

          <p className="text-[12px] text-ink-subtle tabular-nums">
            Pages: {meta.pageCount}
            {meta.creationDate ? ` · Created: ${meta.creationDate}` : ''}
            {meta.modificationDate ? ` · Modified: ${meta.modificationDate}` : ''}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Save &amp; Download PDF
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleStrip}
              className="min-h-[42px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-medium text-ink inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-bad-text" /> Strip All Metadata
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-4 text-[13px] font-medium text-bad-text">{error}</p>}
      {status && (
        <p className="mt-4 text-[13px] font-medium text-ok-text flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> {status}
        </p>
      )}
    </section>
  );
}

/* 6. COMPARE PDF (SIDE-BY-SIDE + TEXT DIFF) */
function ComparePdfWorkspace() {
  const [docA, setDocA] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [docB, setDocB] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [diff, setDiff] = useState<PdfTextDiffResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasARef = useRef<HTMLCanvasElement>(null);
  const canvasBRef = useRef<HTMLCanvasElement>(null);

  const runCompare = async (a: Uint8Array, b: Uint8Array) => {
    setBusy(true);
    setError(null);
    try {
      const [txtA, txtB] = await Promise.all([extractTextFromPdf(a), extractTextFromPdf(b)]);
      setDiff(computeLineDiff(txtA.fullText, txtB.fullText));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compare PDF documents.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (docA && canvasARef.current) {
      renderPdfPageToCanvas(docA.bytes, 0, canvasARef.current, 0.9).catch(() => {});
    }
    if (docB && canvasBRef.current) {
      renderPdfPageToCanvas(docB.bytes, 0, canvasBRef.current, 0.9).catch(() => {});
    }
  }, [docA, docB]);

  const handleLoadSamples = async () => {
    setError(null);
    const [a, b] = await createSampleComparisonPdfs();
    setDocA({ name: 'agreement-v1.pdf', bytes: a });
    setDocB({ name: 'agreement-v2.pdf', bytes: b });
    runCompare(a, b);
  };

  const handleFile = (side: 'a' | 'b') => async (files: File[]) => {
    if (!files[0]) return;
    setError(null);
    const bytes = await readFileAsUint8Array(files[0]);
    if (!hasPdfMagic(bytes)) {
      setError(`"${files[0].name}" is not a valid PDF document.`);
      return;
    }
    if (side === 'a') {
      setDocA({ name: files[0].name, bytes });
      if (docB) runCompare(bytes, docB.bytes);
    } else {
      setDocB({ name: files[0].name, bytes });
      if (docA) runCompare(docA.bytes, bytes);
    }
  };

  return (
    <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <ToolHeader
        toolId="compare-pdf"
        product="pdf"
        eyebrow="Browser tool · Legal & review ready · Side-by-side diff"
        title="Compare PDF Documents"
        description="Upload two PDF versions to preview page 1 side-by-side and highlight every added, removed, or unchanged line of text locally."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleLoadSamples}
          className="min-h-[38px] px-4 rounded-[var(--radius-sm)] border border-line bg-surface hover:border-accent text-[13px] font-semibold text-accent-text inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" /> Load sample v1 vs v2
        </button>
        {busy && <span className="text-[13px] text-ink-muted">Comparing documents...</span>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-3">
          <FileDropzone
            accept=".pdf,application/pdf"
            label={docA ? `Original: ${docA.name}` : 'Drop Original PDF (Version A)'}
            hint="Select the baseline document."
            onFiles={handleFile('a')}
          />
          {docA && (
            <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-3 overflow-auto max-h-[360px]">
              <canvas ref={canvasARef} className="w-full h-auto rounded-[4px]" />
            </div>
          )}
        </div>
        <div className="space-y-3">
          <FileDropzone
            accept=".pdf,application/pdf"
            label={docB ? `Revised: ${docB.name}` : 'Drop Revised PDF (Version B)'}
            hint="Select the updated document."
            onFiles={handleFile('b')}
          />
          {docB && (
            <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-3 overflow-auto max-h-[360px]">
              <canvas ref={canvasBRef} className="w-full h-auto rounded-[4px]" />
            </div>
          )}
        </div>
      </div>

      {error && <p className="mt-4 text-[13px] font-medium text-bad-text">{error}</p>}

      {diff && (
        <div className="mt-6 bg-surface border border-line rounded-[var(--radius-xs)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-surface-raised">
            <h2 className="font-display text-[16px] font-bold text-ink flex items-center gap-2">
              <FileDiff className="w-4 h-4 text-accent-text" /> Text Differences
            </h2>
            <div className="flex items-center gap-4 text-[13px] font-semibold tabular-nums">
              <span className="text-ok-text">+{diff.added} added</span>
              <span className="text-bad-text">-{diff.removed} removed</span>
              <span className="text-ink-subtle">{diff.same} unchanged</span>
            </div>
          </div>
          <div className="p-4 font-mono text-[12.5px] leading-relaxed overflow-x-auto max-h-[420px] space-y-1">
            {diff.lines.map((ln, idx) => (
              <div
                key={idx}
                className={`px-3 py-1 rounded-[4px] whitespace-pre-wrap break-words ${
                  ln.type === 'added'
                    ? 'bg-ok/12 text-ok-text'
                    : ln.type === 'removed'
                    ? 'bg-bad/12 text-bad-text line-through'
                    : 'text-ink-muted'
                }`}
              >
                <span className="inline-block w-5 font-bold select-none">
                  {ln.type === 'added' ? '+' : ln.type === 'removed' ? '-' : ' '}
                </span>
                {ln.text || ' '}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* 7. QR CODE GENERATOR (MULTI-TYPE + LOGO OVERLAY + PNG / SVG / PDF) */
type QrPayloadMode = 'url' | 'wifi' | 'vcard' | 'email' | 'phone' | 'sms' | 'text';

function escapeWifiValue(value: string): string {
  return value.replace(/([\\;,:""])/g, '\\$1');
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const la = hexLuminance(hexA);
  const lb = hexLuminance(hexB);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

async function compositeQrWithLogo(
  qrDataUrl: string,
  logoDataUrl: string,
  sizePx: number,
  bgColor: string
): Promise<string> {
  const loadImg = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

  const [qrImg, logoImg] = await Promise.all([loadImg(qrDataUrl), loadImg(logoDataUrl)]);
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  ctx.drawImage(qrImg, 0, 0, sizePx, sizePx);

  const boxSize = Math.round(sizePx * 0.22);
  const pad = Math.round(sizePx * 0.028);
  const totalSize = boxSize + pad * 2;
  const x = Math.round((sizePx - totalSize) / 2);
  const y = Math.round((sizePx - totalSize) / 2);
  const radius = Math.round(totalSize * 0.16);

  ctx.fillStyle = bgColor || '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + totalSize - radius, y);
  ctx.quadraticCurveTo(x + totalSize, y, x + totalSize, y + radius);
  ctx.lineTo(x + totalSize, y + totalSize - radius);
  ctx.quadraticCurveTo(x + totalSize, y + totalSize, x + totalSize - radius, y + totalSize);
  ctx.lineTo(x + radius, y + totalSize);
  ctx.quadraticCurveTo(x, y + totalSize, x, y + totalSize - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fill();

  const imgRatio = logoImg.width && logoImg.height ? logoImg.width / logoImg.height : 1;
  let drawW = boxSize;
  let drawH = boxSize;
  if (imgRatio > 1) {
    drawH = Math.round(boxSize / imgRatio);
  } else if (imgRatio < 1) {
    drawW = Math.round(boxSize * imgRatio);
  }
  const lx = Math.round((sizePx - drawW) / 2);
  const ly = Math.round((sizePx - drawH) / 2);
  ctx.drawImage(logoImg, lx, ly, drawW, drawH);

  return canvas.toDataURL('image/png');
}

function QrCodeGeneratorWorkspace() {
  const [mode, setMode] = useState<QrPayloadMode>('url');
  const [urlValue, setUrlValue] = useState('https://amchipdf.novesta.online');
  const [plainText, setPlainText] = useState('Welcome to our event — Room 204');
  const [wifiSsid, setWifiSsid] = useState('GuestNetwork');
  const [wifiPass, setWifiPass] = useState('password123');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState(false);
  const [vcardName, setVcardName] = useState('Maya Patel');
  const [vcardOrg, setVcardOrg] = useState('AmchiPDF Studio');
  const [vcardPhone, setVcardPhone] = useState('+44 20 7946 0000');
  const [vcardEmail, setVcardEmail] = useState('hello@example.com');
  const [vcardUrl, setVcardUrl] = useState('https://amchipdf.novesta.online');
  const [emailTo, setEmailTo] = useState('hello@example.com');
  const [emailSubject, setEmailSubject] = useState('Hello');
  const [emailBody, setEmailBody] = useState('');
  const [phoneNum, setPhoneNum] = useState('+1 555 010 9999');
  const [smsNum, setSmsNum] = useState('+1 555 010 9999');
  const [smsBody, setSmsBody] = useState('Hi! Checking in.');

  const [caption, setCaption] = useState('Scan with your phone');
  const [fgColor, setFgColor] = useState('#141418');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [level, setLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [sizePx, setSizePx] = useState(512);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [pngUrl, setPngUrl] = useState('');
  const [svgMarkup, setSvgMarkup] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const payload = useMemo(() => {
    switch (mode) {
      case 'url':
        return urlValue.trim() || 'https://amchipdf.novesta.online';
      case 'wifi':
        return `WIFI:T:${wifiEnc};S:${escapeWifiValue(wifiSsid.trim())};P:${
          wifiEnc === 'nopass' ? '' : escapeWifiValue(wifiPass)
        };${wifiHidden ? 'H:true;' : ''};`;
      case 'vcard': {
        const lines = [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `FN:${vcardName.trim() || 'Contact'}`,
          vcardOrg.trim() ? `ORG:${vcardOrg.trim()}` : '',
          vcardPhone.trim() ? `TEL:${vcardPhone.trim()}` : '',
          vcardEmail.trim() ? `EMAIL:${vcardEmail.trim()}` : '',
          vcardUrl.trim() ? `URL:${vcardUrl.trim()}` : '',
          'END:VCARD',
        ].filter(Boolean);
        return lines.join('\n');
      }
      case 'email': {
        const params = new URLSearchParams();
        if (emailSubject.trim()) params.set('subject', emailSubject.trim());
        if (emailBody.trim()) params.set('body', emailBody.trim());
        const q = params.toString();
        return `mailto:${emailTo.trim()}${q ? `?${q}` : ''}`;
      }
      case 'phone':
        return `tel:${phoneNum.trim()}`;
      case 'sms':
        return `SMSTO:${smsNum.trim()}:${smsBody}`;
      case 'text':
      default:
        return plainText.trim() || 'Hello from AmchiPDF';
    }
  }, [
    mode,
    urlValue,
    plainText,
    wifiSsid,
    wifiPass,
    wifiEnc,
    wifiHidden,
    vcardName,
    vcardOrg,
    vcardPhone,
    vcardEmail,
    vcardUrl,
    emailTo,
    emailSubject,
    emailBody,
    phoneNum,
    smsNum,
    smsBody,
  ]);

  const qrContrast = useMemo(() => contrastRatio(fgColor, bgColor), [fgColor, bgColor]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      QRCode.toDataURL(payload, {
        width: sizePx,
        margin: 2,
        errorCorrectionLevel: level,
        color: { dark: fgColor, light: bgColor },
      }),
      QRCode.toString(payload, {
        type: 'svg',
        margin: 2,
        errorCorrectionLevel: level,
        color: { dark: fgColor, light: bgColor },
      }),
    ])
      .then(async ([baseDataUrl, svg]) => {
        const finalPng = logoDataUrl
          ? await compositeQrWithLogo(baseDataUrl, logoDataUrl, sizePx, bgColor)
          : baseDataUrl;
        if (!cancelled) {
          setPngUrl(finalPng);
          setSvgMarkup(svg);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPngUrl('');
          setSvgMarkup('');
          setStatus('Could not generate QR code for this content. Try shortening the text or lowering the error correction level.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [payload, fgColor, bgColor, level, sizePx, logoDataUrl]);

  const handleLogoUpload = (file: File) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setStatus('Please upload a PNG, JPG, or WebP logo image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoDataUrl(String(reader.result));
      setLevel('H');
      setStatus('Added center logo and raised error correction to H (30%) for reliable scanning.');
    };
    reader.onerror = () => {
      setStatus('Could not read the uploaded logo image.');
    };
    reader.readAsDataURL(file);
  };

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setStatus('Copied encoded QR payload to clipboard.');
    } catch {
      setStatus('Could not copy automatically — select the payload text manually.');
    }
  };

  const handleDownloadPng = () => {
    if (!pngUrl) return;
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = sanitizeClientFilename(caption || 'qr-code', 'png');
    a.click();
    setStatus(logoDataUrl ? 'Downloaded PNG QR code with brand logo.' : 'Downloaded PNG QR code.');
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const out = sanitizeClientFilename(caption || 'qr-code', 'svg');
    downloadBlob(new Blob([svgMarkup], { type: 'image/svg+xml' }), out);
    setStatus(
      logoDataUrl
        ? `Downloaded vector ${out} (note: center logo overlay is included in PNG & PDF exports).`
        : `Downloaded vector ${out}`
    );
  };

  const handleDownloadPdf = async () => {
    if (!pngUrl) return;
    setBusy(true);
    try {
      const bytes = await generateQrPdfBytes(pngUrl, {
        caption,
        subtext: payload.replace(/\s+/g, ' ').slice(0, 140),
        pageSize: 'a4',
      });
      const out = sanitizeClientFilename(caption || 'qr-code', 'pdf');
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), out);
      setStatus(`Downloaded print-ready ${out}`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not build QR PDF poster.');
    } finally {
      setBusy(false);
    }
  };

  const MODES: Array<[QrPayloadMode, string]> = [
    ['url', 'URL'],
    ['wifi', 'Wi-Fi'],
    ['vcard', 'vCard'],
    ['email', 'Email'],
    ['phone', 'Phone'],
    ['sms', 'SMS'],
    ['text', 'Text'],
  ];

  return (
    <section className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <ToolHeader
        toolId="qr-code-generator"
        product="image"
        eyebrow="Browser tool · URL, Wi-Fi, vCard, Logo overlay · PNG, SVG & PDF"
        title="Free QR Code Generator"
        description="Build scannable QR codes for websites, Wi-Fi networks, contact cards, email, phone, SMS, or text — add a center brand logo and export as PNG, vector SVG, or an A4 PDF poster."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-surface border border-line rounded-[var(--radius-xs)] p-5 sm:p-6 space-y-5">
          {/* Structured Type Tabs */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="QR code content type">
            {MODES.map(([id, label]) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(id)}
                  className={`min-h-[34px] px-3.5 rounded-[var(--radius-sm)] text-[12.5px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-accent text-on-accent border-accent'
                      : 'bg-surface-raised text-ink-muted border-line hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Mode-specific structured fields */}
          {mode === 'url' && (
            <div>
              <label htmlFor="qr-url-input" className="block text-[12px] font-semibold text-ink-muted mb-1">
                Website URL
              </label>
              <input
                id="qr-url-input"
                type="url"
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                placeholder="https://example.com"
                className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
              />
            </div>
          )}

          {mode === 'wifi' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Network Name (SSID)</label>
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Encryption</label>
                <select
                  value={wifiEnc}
                  onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                >
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">Open (No password)</option>
                </select>
              </div>
              {wifiEnc !== 'nopass' && (
                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">Password</label>
                  <input
                    type="text"
                    value={wifiPass}
                    onChange={(e) => setWifiPass(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  />
                </div>
              )}
              <label className="inline-flex items-center gap-2 text-[13px] text-ink self-end min-h-[40px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={wifiHidden}
                  onChange={(e) => setWifiHidden(e.target.checked)}
                  className="w-4 h-4 accent-accent"
                />
                <span>Hidden network</span>
              </label>
            </div>
          )}

          {mode === 'vcard' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Full Name</label>
                <input
                  type="text"
                  value={vcardName}
                  onChange={(e) => setVcardName(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Company / Org</label>
                <input
                  type="text"
                  value={vcardOrg}
                  onChange={(e) => setVcardOrg(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Phone</label>
                <input
                  type="tel"
                  value={vcardPhone}
                  onChange={(e) => setVcardPhone(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Email</label>
                <input
                  type="email"
                  value={vcardEmail}
                  onChange={(e) => setVcardEmail(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Website</label>
                <input
                  type="url"
                  value={vcardUrl}
                  onChange={(e) => setVcardUrl(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
            </div>
          )}

          {mode === 'email' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">Recipient Email</label>
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">Subject</label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Message (optional)</label>
                <textarea
                  rows={2}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
            </div>
          )}

          {mode === 'phone' && (
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Phone Number</label>
              <input
                type="tel"
                value={phoneNum}
                onChange={(e) => setPhoneNum(e.target.value)}
                placeholder="+1 555 010 9999"
                className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
              />
            </div>
          )}

          {mode === 'sms' && (
            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={smsNum}
                  onChange={(e) => setSmsNum(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Pre-filled SMS text</label>
                <textarea
                  rows={2}
                  value={smsBody}
                  onChange={(e) => setSmsBody(e.target.value)}
                  className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                />
              </div>
            </div>
          )}

          {mode === 'text' && (
            <div>
              <label htmlFor="qr-content-input" className="block text-[12px] font-semibold text-ink-muted mb-1">
                Plain text content
              </label>
              <textarea
                id="qr-content-input"
                rows={3}
                value={plainText}
                onChange={(e) => setPlainText(e.target.value)}
                className="w-full p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
              />
            </div>
          )}

          {/* Brand Logo Overlay & Poster Title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
            <div>
              <label htmlFor="qr-caption-input" className="block text-[12px] font-semibold text-ink-muted mb-1">
                Poster title / caption
              </label>
              <input
                id="qr-caption-input"
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
              />
            </div>
            <div>
              <span className="block text-[12px] font-semibold text-ink-muted mb-1">Center brand logo (optional)</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="flex-1 min-h-[40px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[13px] font-semibold text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  {logoDataUrl ? 'Change Logo' : 'Upload Logo'}
                </button>
                {logoDataUrl && (
                  <button
                    type="button"
                    aria-label="Remove center logo"
                    onClick={() => setLogoDataUrl(null)}
                    className="w-10 h-[40px] rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-[var(--icon-rose-soft)] text-bad-text inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.[0]) handleLogoUpload(e.target.files[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Foreground</label>
              <input
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                className="w-full h-10 rounded-[var(--radius-xs)] border border-line bg-surface cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Background</label>
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="w-full h-10 rounded-[var(--radius-xs)] border border-line bg-surface cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Error level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as 'L' | 'M' | 'Q' | 'H')}
                className="w-full min-h-[40px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              >
                <option value="L">L (7%)</option>
                <option value="M">M (15%)</option>
                <option value="Q">Q (25%)</option>
                <option value="H">H (30% — Logo)</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">PNG size</label>
              <select
                value={sizePx}
                onChange={(e) => setSizePx(Number(e.target.value))}
                className="w-full min-h-[40px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink tabular-nums"
              >
                <option value={256}>256 px</option>
                <option value={512}>512 px</option>
                <option value={1024}>1024 px</option>
              </select>
            </div>
          </div>

          {qrContrast < 3.5 && (
            <p className="text-[12.5px] font-medium text-bad-text">
              Low contrast between foreground and background ({qrContrast.toFixed(1)}:1). Darken foreground or lighten background for reliable camera scanning.
            </p>
          )}
          {logoDataUrl && level !== 'H' && (
            <p className="text-[12.5px] text-ink-muted">
              Tip: With a center logo, Error Correction <strong>H (30%)</strong> keeps scans reliable.{' '}
              <button
                type="button"
                onClick={() => setLevel('H')}
                className="underline font-semibold text-accent-text cursor-pointer"
              >
                Switch to H
              </button>
            </p>
          )}

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="min-h-[42px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download PNG
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="min-h-[42px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-semibold text-ink cursor-pointer"
            >
              Download SVG
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDownloadPdf}
              className="min-h-[42px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-semibold text-ink cursor-pointer"
            >
              {busy ? 'Building PDF...' : 'Download PDF Poster'}
            </button>
          </div>
          {status && (
            <p className="text-[13px] font-medium text-ok-text flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> <span>{status}</span>
            </p>
          )}
        </div>

        <div className="lg:col-span-5 bg-surface border border-line rounded-[var(--radius-xs)] p-6 flex flex-col items-center justify-center text-center sticky top-[76px]">
          <div className="p-4 rounded-[var(--radius-xs)] border border-line bg-white shadow-[var(--shadow-1)]">
            {pngUrl ? (
              <img src={pngUrl} alt="Generated scannable QR code" className="w-60 h-60 object-contain" />
            ) : (
              <div className="w-60 h-60 flex items-center justify-center text-ink-subtle">
                <QrCode className="w-12 h-12" />
              </div>
            )}
          </div>
          {caption && <p className="font-display text-[17px] font-bold text-ink mt-4">{caption}</p>}
          <div className="mt-2 w-full max-w-xs rounded-[var(--radius-xs)] bg-surface-raised border border-line px-3 py-2 text-left">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-ink-subtle">
                Encoded Payload ({mode.toUpperCase()})
              </span>
              <button
                type="button"
                onClick={handleCopyPayload}
                className="text-[11px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <p className="text-[11.5px] font-mono text-ink-muted break-all line-clamp-4 whitespace-pre-wrap">
              {payload}
            </p>
          </div>
          {logoDataUrl && (
            <p className="text-[11.5px] text-ink-subtle mt-2">
              Logo overlay is baked into PNG &amp; PDF poster downloads.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
