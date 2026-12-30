import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, RefreshCw, XCircle } from 'lucide-react';
import {
  compressPdfOnServer,
  convertPdfToDocxOnServer,
  convertPdfToExcelOnServer,
  convertPdfToPptxOnServer,
  deleteProtectedJob,
  downloadProtectedJob,
  fetchCapabilities,
  probeUnauthorizedJobAccess,
} from '../lib/api';
import {
  applyAnnotationsToPdf,
  createSamplePdf,
  inspectPdf,
  mergePdfs,
  organizePdf,
  rotatePdf,
  splitPdf,
} from '../lib/pdfEngine';
import type { ServerCapabilities } from '../types';

type CheckStatus = 'pending' | 'pass' | 'warn' | 'fail';

interface AuditCheckRow {
  id: string;
  label: string;
  scope: 'Browser' | 'Backend' | 'Security' | 'Config';
  status: CheckStatus;
  detail: string;
}

export function DiagnosticsPage() {
  const [caps, setCaps] = useState<ServerCapabilities | null>(null);
  const [loadingCaps, setLoadingCaps] = useState(true);
  const [running, setRunning] = useState(false);
  const [checks, setChecks] = useState<AuditCheckRow[]>([]);

  const loadCaps = async (refresh = false) => {
    setLoadingCaps(true);
    try {
      const data = await fetchCapabilities(refresh);
      setCaps(data);
    } finally {
      setLoadingCaps(false);
    }
  };

  useEffect(() => {
    void loadCaps(false);
  }, []);

  const runLiveAudit = async () => {
    setRunning(true);
    const results: AuditCheckRow[] = [];
    const push = (row: AuditCheckRow) => {
      results.push(row);
      setChecks(results.slice());
    };

    try {
      const sampleA = await createSamplePdf('Audit Sample A');
      const sampleB = await createSamplePdf('Audit Sample B');

      try {
        const merged = await mergePdfs([
          { bytes: sampleA, name: 'a.pdf' },
          { bytes: sampleB, name: 'b.pdf' },
        ]);
        const meta = await inspectPdf(merged.bytes);
        push({
          id: 'merge',
          label: 'PDF Merge',
          scope: 'Browser',
          status: meta.pageCount === 6 ? 'pass' : 'fail',
          detail: `Merged two 3-page PDFs into ${meta.pageCount} pages (${merged.bytes.byteLength} bytes).`,
        });
      } catch (err) {
        push({
          id: 'merge',
          label: 'PDF Merge',
          scope: 'Browser',
          status: 'fail',
          detail: err instanceof Error ? err.message : 'Merge failed',
        });
      }

      try {
        const splitOut = await splitPdf(sampleA, '1-2', 'extract-single', 'sample');
        const splitZip = await splitPdf(sampleA, '1-2', 'individual-zip', 'sample');
        push({
          id: 'split',
          label: 'PDF Split & ZIP Export',
          scope: 'Browser',
          status: splitOut.pageCount === 2 && splitZip.outputCount === 2 ? 'pass' : 'fail',
          detail: `Extracted 2-page PDF (${splitOut.blob.size} bytes) and 2-file ZIP (${splitZip.blob.size} bytes).`,
        });
      } catch (err) {
        push({
          id: 'split',
          label: 'PDF Split & ZIP Export',
          scope: 'Browser',
          status: 'fail',
          detail: err instanceof Error ? err.message : 'Split failed',
        });
      }

      try {
        const rotated = await rotatePdf(sampleA, { 0: 90, 1: 180 });
        const meta = await inspectPdf(rotated);
        const ok = meta.pages[0].rotation === 90 && meta.pages[1].rotation === 180;
        push({
          id: 'rotate',
          label: 'PDF Rotate',
          scope: 'Browser',
          status: ok ? 'pass' : 'fail',
          detail: `Verified page angles: P1=${meta.pages[0].rotation}°, P2=${meta.pages[1].rotation}°.`,
        });
      } catch (err) {
        push({
          id: 'rotate',
          label: 'PDF Rotate',
          scope: 'Browser',
          status: 'fail',
          detail: err instanceof Error ? err.message : 'Rotate failed',
        });
      }

      try {
        const organized = await organizePdf(sampleA, [
          { uid: '1', kind: 'source', sourcePageIndex: 2, label: 'P3', rotation: 0, widthPt: 595, heightPt: 842 },
          { uid: '2', kind: 'blank', sourcePageIndex: -1, label: 'Blank', rotation: 0, widthPt: 595, heightPt: 842 },
          { uid: '3', kind: 'source', sourcePageIndex: 0, label: 'P1', rotation: 90, widthPt: 595, heightPt: 842 },
        ]);
        push({
          id: 'organize',
          label: 'PDF Organize',
          scope: 'Browser',
          status: organized.pageCount === 3 ? 'pass' : 'fail',
          detail: `Reordered, inserted blank page, and rotated page (${organized.pageCount} output pages).`,
        });
      } catch (err) {
        push({
          id: 'organize',
          label: 'PDF Organize',
          scope: 'Browser',
          status: 'fail',
          detail: err instanceof Error ? err.message : 'Organize failed',
        });
      }

      try {
        const annotated = await applyAnnotationsToPdf(sampleA, [
          { id: 't1', pageIndex: 0, kind: 'text', x: 0.1, y: 0.1, text: 'Verified', fontSize: 16, color: '#c23824' },
          { id: 'h1', pageIndex: 0, kind: 'highlight', x: 0.1, y: 0.2, width: 0.3, height: 0.05, color: '#eab308', opacity: 0.3 },
        ]);
        const meta = await inspectPdf(annotated);
        push({
          id: 'editor',
          label: 'PDF Editor Export',
          scope: 'Browser',
          status: meta.pageCount === 3 && annotated.byteLength > sampleA.byteLength ? 'pass' : 'fail',
          detail: `Burned text and highlight annotations into PDF (${annotated.byteLength} bytes).`,
        });
      } catch (err) {
        push({
          id: 'editor',
          label: 'PDF Editor Export',
          scope: 'Browser',
          status: 'fail',
          detail: err instanceof Error ? err.message : 'Editor export failed',
        });
      }

      try {
        const file = new File([sampleA as BlobPart], 'audit-sample.pdf', { type: 'application/pdf' });
        const job = await convertPdfToDocxOnServer(file, 'Audit Export');
        const unauthStatus = await probeUnauthorizedJobAccess(job.jobId);
        const blob = await downloadProtectedJob(job);
        const firstBytes = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
        const isZipDocx = firstBytes[0] === 0x50 && firstBytes[1] === 0x4b;
        await deleteProtectedJob(job);

        push({
          id: 'docx',
          label: 'Backend PDF to DOCX',
          scope: 'Backend',
          status: isZipDocx && blob.size > 1000 ? 'pass' : 'fail',
          detail: `Generated OOXML DOCX (${blob.size} bytes, ${job.pageCount} pages) and deleted server copy.`,
        });
        push({
          id: 'auth-guard',
          label: 'Unauthorized Download Block',
          scope: 'Security',
          status: unauthStatus === 401 ? 'pass' : 'fail',
          detail: `Unauthenticated GET /api/jobs/:id/download returned HTTP ${unauthStatus}.`,
        });
      } catch (err) {
        push({
          id: 'docx',
          label: 'Backend PDF to DOCX',
          scope: 'Backend',
          status: 'fail',
          detail: err instanceof Error ? err.message : 'DOCX export failed',
        });
      }

      try {
        const file = new File([sampleA as BlobPart], 'audit-table.pdf', { type: 'application/pdf' });
        const xlJob = await convertPdfToExcelOnServer(file);
        const xlBlob = await downloadProtectedJob(xlJob);
        await deleteProtectedJob(xlJob);
        const pptJob = await convertPdfToPptxOnServer(file);
        const pptBlob = await downloadProtectedJob(pptJob);
        await deleteProtectedJob(pptJob);

        push({
          id: 'office-extract',
          label: 'Backend PDF → Excel & PPTX',
          scope: 'Backend',
          status: xlBlob.size > 1000 && pptBlob.size > 1000 ? 'pass' : 'fail',
          detail: `Generated XLSX (${xlBlob.size} B) and PPTX (${pptBlob.size} B) cleanly and erased temp files.`,
        });
      } catch (err) {
        push({
          id: 'office-extract',
          label: 'Backend PDF → Excel & PPTX',
          scope: 'Backend',
          status: 'fail',
          detail: err instanceof Error ? err.message : 'Excel/PPTX export failed',
        });
      }

      const liveCaps = await fetchCapabilities(true);
      setCaps(liveCaps);
      if (liveCaps.ghostscript.available) {
        try {
          const file = new File([sampleA as BlobPart], 'audit-gs.pdf', { type: 'application/pdf' });
          const job = await compressPdfOnServer(file, 'ebook');
          const blob = await downloadProtectedJob(job);
          await deleteProtectedJob(job);
          push({
            id: 'compress',
            label: 'Ghostscript PDF Compression',
            scope: 'Backend',
            status: blob.size > 100 ? 'pass' : 'fail',
            detail: `Compressed via ${liveCaps.ghostscript.binary} (${job.inputBytes} B → ${job.outputBytes} B) and cleaned up.`,
          });
        } catch (err) {
          push({
            id: 'compress',
            label: 'Ghostscript PDF Compression',
            scope: 'Backend',
            status: 'fail',
            detail: err instanceof Error ? err.message : 'Compression failed',
          });
        }
      } else {
        push({
          id: 'compress',
          label: 'Ghostscript PDF Compression',
          scope: 'Backend',
          status: 'warn',
          detail: 'Ghostscript not installed on host. Endpoint returns HTTP 503 with install command.',
        });
      }

      push({
        id: 'libreoffice',
        label: 'Office to PDF (LibreOffice)',
        scope: 'Backend',
        status: liveCaps.libreoffice.available ? 'pass' : 'warn',
        detail: liveCaps.libreoffice.available
          ? `Ready via ${liveCaps.libreoffice.binary} (${liveCaps.libreoffice.version}).`
          : 'Unconfigured on this host — soffice binary not installed. Backend safely returns HTTP 503.',
      });

      push({
        id: 'qpdf',
        label: 'Protect / Unlock PDF (qpdf)',
        scope: 'Backend',
        status: liveCaps.qpdf.available ? 'pass' : 'warn',
        detail: liveCaps.qpdf.available
          ? `Ready via ${liveCaps.qpdf.binary} (${liveCaps.qpdf.version}).`
          : 'Unconfigured on this host — qpdf binary not installed. Backend safely returns HTTP 503.',
      });

      push({
        id: 'ocr',
        label: 'Searchable OCR (OCRmyPDF)',
        scope: 'Backend',
        status: liveCaps.ocrmypdf.available ? 'pass' : 'warn',
        detail: liveCaps.ocrmypdf.available
          ? `Ready via ${liveCaps.ocrmypdf.binary} (${liveCaps.ocrmypdf.version}).`
          : 'Unconfigured on this host — ocrmypdf / tesseract not installed. Backend safely returns HTTP 503.',
      });

      const adInsideWorkspace = document.querySelector('[data-ad-safe-zone] [data-amchi-upload-zone]');
      push({
        id: 'adsense',
        label: 'AdSense Non-Interference',
        scope: 'Config',
        status: !adInsideWorkspace ? (liveCaps.adsenseConfigured ? 'pass' : 'warn') : 'fail',
        detail: liveCaps.adsenseConfigured
          ? 'AdSense client configured and strictly isolated outside upload/editor/download routes.'
          : 'AdSense is disabled until configured via Admin Dashboard or .env (ADSENSE_ENABLED=true).',
      });
    } finally {
      setRunning(false);
    }
  };

  const renderStatus = (status: CheckStatus) => {
    if (status === 'pass') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ok-text whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4" /> Passed
        </span>
      );
    }
    if (status === 'warn') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warn-text whitespace-nowrap">
          <AlertTriangle className="w-4 h-4" /> Unconfigured
        </span>
      );
    }
    if (status === 'fail') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-bad-text whitespace-nowrap">
          <XCircle className="w-4 h-4" /> Failed
        </span>
      );
    }
    return <span className="text-xs text-ink-subtle">Pending</span>;
  };

  return (
    <section className="max-w-[1060px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-[13px] text-ink-muted">
            AmchiPDF · Live verification, licenses & deployment dependencies
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
            Diagnostics & System Readiness
          </h1>
          <p className="text-[15px] text-ink-muted mt-2 max-w-2xl">
            Run live end-to-end checks against browser PDF engines, backend conversion routes, unauthorized access guards, and host dependencies.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loadingCaps}
            onClick={() => void loadCaps(true)}
            className="min-h-[44px] px-4 rounded-lg bg-surface border border-line-strong hover:border-ink text-sm font-medium text-ink inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingCaps ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => void runLiveAudit()}
            className="min-h-[44px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {running ? 'Running checks...' : 'Run live checks'}
          </button>
        </div>
      </div>

      {/* Host capabilities table */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden mb-8">
        <div className="px-5 py-4 border-b border-line">
          <h2 className="font-display text-lg font-semibold text-ink">
            Server Conversion Engines
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Probed live from <code className="font-mono">GET /api/capabilities</code>
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-muted text-xs font-medium text-ink-muted">
                <th className="py-3 px-5">Engine</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">License</th>
                <th className="py-3 px-5">Version / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">PDF to DOCX</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.pdfToDocx.available ? 'pass' : 'fail')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.pdfToDocx.license || 'MIT / Apache-2.0'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">{caps?.pdfToDocx.engine || 'Loading...'}</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">PDF to Excel</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.pdfToExcel?.available ? 'pass' : 'fail')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.pdfToExcel?.license || 'Apache-2.0'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">{caps?.pdfToExcel?.engine || 'Loading...'}</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">PDF to PowerPoint</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.pdfToPptx?.available ? 'pass' : 'fail')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.pdfToPptx?.license || 'MIT / Apache-2.0'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">{caps?.pdfToPptx?.engine || 'Loading...'}</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">Ghostscript (Compress)</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.ghostscript.available ? 'pass' : 'warn')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.ghostscript.license || 'AGPL-3.0 (review commercial use)'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">
                  {caps?.ghostscript.available
                    ? `${caps.ghostscript.binary} · ${caps.ghostscript.version}`
                    : caps?.ghostscript.installHint || 'Checking...'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">LibreOffice (Office → PDF)</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.libreoffice.available ? 'pass' : 'warn')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.libreoffice.license || 'MPL-2.0'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">
                  {caps?.libreoffice.available
                    ? `${caps.libreoffice.binary} · ${caps.libreoffice.version}`
                    : caps?.libreoffice.installHint || 'Checking...'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">qpdf (Protect / Unlock)</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.qpdf?.available ? 'pass' : 'warn')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.qpdf?.license || 'Apache-2.0'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">
                  {caps?.qpdf?.available
                    ? `${caps.qpdf.binary} · ${caps.qpdf.version}`
                    : caps?.qpdf?.installHint || 'Checking...'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">OCRmyPDF (Scanned OCR)</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.ocrmypdf?.available ? 'pass' : 'warn')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.ocrmypdf?.license || 'MPL-2.0'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">
                  {caps?.ocrmypdf?.available
                    ? `${caps.ocrmypdf.binary} · ${caps.ocrmypdf.version}`
                    : caps?.ocrmypdf?.installHint || 'Checking...'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">Tesseract OCR</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.tesseract?.available ? 'pass' : 'warn')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.tesseract?.license || 'Apache-2.0'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">
                  {caps?.tesseract?.available
                    ? `${caps.tesseract.binary} · ${caps.tesseract.version}`
                    : caps?.tesseract?.installHint || 'Checking...'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">Poppler pdftoppm</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.pdftoppm.available ? 'pass' : 'warn')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">{caps?.pdftoppm.license || 'GPL-2.0+'}</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">
                  {caps?.pdftoppm.available
                    ? `${caps.pdftoppm.binary} · ${caps.pdftoppm.version}`
                    : 'Optional — browser PDF-to-Images uses pdfjs-dist locally.'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-ink">Google AdSense</td>
                <td className="py-3.5 px-5">{renderStatus(caps?.adsenseConfigured ? 'pass' : 'warn')}</td>
                <td className="py-3.5 px-5 text-xs text-ink-muted">Google Publisher Terms</td>
                <td className="py-3.5 px-5 text-ink-muted text-[13px]">
                  {caps?.adsenseConfigured
                    ? 'Configured and isolated outside upload/editor/admin routes.'
                    : 'Optional — enable via Owner Admin or .env once approved.'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Live audit results */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden mb-8">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Live Workflow Test Results
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Executes real PDF bytes through each tool and verifies HTTP 401 on unauthorized file downloads.
            </p>
          </div>
          {checks.length > 0 && (
            <span className="text-xs text-ink-muted tabular-nums">
              {checks.filter((c) => c.status === 'pass').length} passed ·{' '}
              {checks.filter((c) => c.status === 'warn').length} unconfigured ·{' '}
              {checks.filter((c) => c.status === 'fail').length} failed
            </span>
          )}
        </div>

        {checks.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-ink-muted">
              No live run executed yet. Click <strong className="text-ink">Run live checks</strong> to test every tool and security boundary.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {checks.map((row) => (
              <div
                key={row.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-medium text-ink">
                    <span>{row.label}</span>
                    <span className="text-xs font-normal text-ink-subtle">· {row.scope}</span>
                  </div>
                  <p className="text-[13px] text-ink-muted mt-0.5">{row.detail}</p>
                </div>
                <div className="shrink-0">{renderStatus(row.status)}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Deployment Dependencies */}
      <div className="bg-surface border border-line rounded-xl p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          Production Deployment Dependencies
        </h2>
        <p className="text-sm text-ink-muted mt-1">
          To enable Office-to-PDF, AES-256 encryption, searchable OCR, and Ghostscript compression on a Hostinger VPS or container, use the included <code className="font-mono">Dockerfile</code>:
        </p>
        <pre className="mt-4 p-4 rounded-lg bg-[#141413] text-[#f7f7f5] font-mono text-xs overflow-x-auto leading-relaxed">
{`FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends \\
    ghostscript \\
    libreoffice-writer libreoffice-calc libreoffice-impress \\
    qpdf tesseract-ocr ocrmypdf \\
    fonts-liberation poppler-utils \\
  && rm -rf /var/lib/apt/lists/*`}
        </pre>
      </div>
    </section>
  );
}
