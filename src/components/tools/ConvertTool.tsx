import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, ShieldCheck, Trash2 } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  ApiRequestError,
  compressPdfOnServer,
  convertOfficeToPdfOnServer,
  convertPdfToDocxOnServer,
  deleteProtectedJob,
  downloadProtectedJob,
  fetchCapabilities,
} from '../../lib/api';
import { downloadBlob, formatBytes } from '../../lib/files';
import { createSamplePdf } from '../../lib/pdfEngine';
import type { ConversionJobResult, ServerCapabilities } from '../../types';

export function ConvertTool({
  initialTab = 'docx',
}: {
  initialTab?: 'docx' | 'compress' | 'office';
}) {
  const [tab, setTab] = useState<'docx' | 'compress' | 'office'>(initialTab);
  const [caps, setCaps] = useState<ServerCapabilities | null>(null);
  const [quality, setQuality] = useState<'screen' | 'ebook' | 'printer'>('ebook');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; installHint?: string } | null>(null);
  const [job, setJob] = useState<ConversionJobResult | null>(null);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    setTab(initialTab);
    setJob(null);
    setDeleted(false);
    setError(null);
  }, [initialTab]);

  useEffect(() => {
    fetchCapabilities()
      .then(setCaps)
      .catch(() => {
        // Handled when user triggers conversion
      });
  }, []);

  const resetJob = () => {
    setJob(null);
    setDeleted(false);
    setError(null);
  };

  const runPdfToDocx = async (file: File) => {
    resetJob();
    setBusy(true);
    try {
      const result = await convertPdfToDocxOnServer(file, file.name);
      setJob(result);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError({ message: err.message, installHint: err.installHint });
      } else {
        setError({ message: err instanceof Error ? err.message : 'DOCX export failed.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const runCompress = async (file: File) => {
    resetJob();
    setBusy(true);
    try {
      const result = await compressPdfOnServer(file, quality);
      setJob(result);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError({ message: err.message, installHint: err.installHint });
      } else {
        setError({ message: err instanceof Error ? err.message : 'Compression failed.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const runOfficeToPdf = async (file: File) => {
    resetJob();
    setBusy(true);
    try {
      const result = await convertOfficeToPdfOnServer(file);
      setJob(result);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError({ message: err.message, installHint: err.installHint });
      } else {
        setError({ message: err instanceof Error ? err.message : 'Office conversion failed.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const loadSampleFile = async (filename: string): Promise<File> => {
    const bytes = await createSamplePdf('AmchiPDF Conversion Sample');
    return new File([bytes as BlobPart], filename, { type: 'application/pdf' });
  };

  const handleProtectedDownload = async () => {
    if (!job) return;
    setBusy(true);
    try {
      const blob = await downloadProtectedJob(job);
      downloadBlob(blob, job.outputFilename);
    } catch (err) {
      setError({ message: err instanceof Error ? err.message : 'Protected download failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteJob = async () => {
    if (!job) return;
    setBusy(true);
    try {
      await deleteProtectedJob(job);
      setDeleted(true);
    } catch (err) {
      setError({ message: err instanceof Error ? err.message : 'Could not delete server copy.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="text-center max-w-2xl mx-auto pt-3 sm:pt-6 mb-5">
        <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink">
          {tab === 'docx' ? 'PDF to Word' : tab === 'compress' ? 'Compress PDF' : 'Office to PDF'}
        </h1>
        <p className="text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed mx-auto max-w-xl">
          {tab === 'docx'
            ? 'Turn selectable PDF text into an editable Word (.docx) document.'
            : tab === 'compress'
            ? 'Reduce PDF file size while keeping pages crisp and readable.'
            : 'Convert Word, Excel, or PowerPoint files cleanly into PDF.'}
        </p>
      </div>

      {/* Interactive segmented tabs */}
      <div className="flex justify-center mb-4">
        <div className="inline-flex flex-wrap justify-center gap-1 p-1 rounded-[10px] bg-surface-muted border border-line">
          <button
            type="button"
            onClick={() => {
              setTab('docx');
              resetJob();
            }}
            className={`min-h-[38px] px-4 rounded-[8px] text-[13.5px] font-semibold cursor-pointer transition-colors ${
              tab === 'docx'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            PDF to DOCX
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('compress');
              resetJob();
            }}
            className={`min-h-[38px] px-4 rounded-[8px] text-[13.5px] font-semibold cursor-pointer transition-colors ${
              tab === 'compress'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Compress PDF
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('office');
              resetJob();
            }}
            className={`min-h-[38px] px-4 rounded-[8px] text-[13.5px] font-semibold cursor-pointer transition-colors ${
              tab === 'office'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Office to PDF
          </button>
        </div>
      </div>

      {tab === 'docx' && (
        <div className="space-y-4">
          <div className="text-[13px] text-ink-muted flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-ok-text shrink-0" />
            <span>
              Available now — powered by server-side <code className="font-mono text-xs">pdfjs-dist</code> text extraction and the <code className="font-mono text-xs">docx</code> OOXML builder.
            </span>
          </div>
          <FileDropzone
            accept="application/pdf,.pdf"
            label="Upload a PDF to export as DOCX"
            hint={`Extracts selectable text, headings, and page breaks into a genuine Word (.docx) document. Max ${caps?.maxUploadMb ?? 25} MB.`}
            onFiles={(files) => void runPdfToDocx(files[0])}
            onLoadSample={async () => {
              const sample = await loadSampleFile('amchipdf-report.pdf');
              await runPdfToDocx(sample);
            }}
            sampleLabel="Convert sample PDF to DOCX"
            disabled={busy}
          />
        </div>
      )}

      {tab === 'compress' && (
        <div className="space-y-4">
          <div className="text-[13px] text-ink-muted flex items-center gap-2">
            {caps?.ghostscript.available ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-ok-text shrink-0" />
                <span>
                  Ghostscript ready ({caps.ghostscript.version}) — executes safely without shell invocation.
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-warn-text shrink-0" />
                <span>Ghostscript status will be verified on upload.</span>
              </>
            )}
          </div>

          <div className="bg-surface border border-line rounded-xl p-4">
            <span className="block text-xs font-medium text-ink-muted mb-2">
              Ghostscript optimization profile
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'screen', title: 'Screen (72 DPI)', note: 'Smallest file size for email' },
                { id: 'ebook', title: 'eBook (150 DPI)', note: 'Balanced web & sharing quality' },
                { id: 'printer', title: 'Printer (300 DPI)', note: 'High clarity for printing' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQuality(opt.id as typeof quality)}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    quality === opt.id
                      ? 'border-accent bg-accent/10'
                      : 'border-line hover:bg-canvas'
                  }`}
                >
                  <p className="text-sm font-semibold text-ink">{opt.title}</p>
                  <p className="text-xs text-ink-muted mt-0.5">{opt.note}</p>
                </button>
              ))}
            </div>
          </div>

          <FileDropzone
            accept="application/pdf,.pdf"
            label="Upload a PDF to compress"
            hint={`Rewrites PDF streams with Ghostscript (-dPDFSETTINGS=/${quality}). Max ${caps?.maxUploadMb ?? 25} MB.`}
            onFiles={(files) => void runCompress(files[0])}
            onLoadSample={async () => {
              const sample = await loadSampleFile('amchipdf-compress-sample.pdf');
              await runCompress(sample);
            }}
            sampleLabel="Compress sample PDF"
            disabled={busy}
          />
        </div>
      )}

      {tab === 'office' && (
        <div className="space-y-4">
          {caps && !caps.libreoffice.available && (
            <div className="p-4 rounded-xl bg-warn/10 border border-warn/30 text-sm text-warn-text">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-warn-text" />
                <div>
                  <p className="font-semibold">LibreOffice is not installed in this environment</p>
                  <p className="mt-1 text-[13px]">
                    AmchiPDF does not simulate Office-to-PDF conversion. The backend endpoint <code className="font-mono text-xs">POST /api/convert/office-to-pdf</code> is implemented and returns HTTP 503 until <code className="font-mono text-xs">soffice</code> is installed on the host.
                  </p>
                  <pre className="mt-2.5 p-2.5 rounded-lg bg-[#141413] text-[#f7f7f5] font-mono text-xs overflow-x-auto">
                    {caps.libreoffice.installHint}
                  </pre>
                </div>
              </div>
            </div>
          )}

          <FileDropzone
            accept=".docx,.doc,.xlsx,.xls,.pptx,.ppt,.odt"
            label="Upload an Office document (DOCX, XLSX, PPTX, ODT)"
            hint="Verified by ZIP/OLE container magic bytes before passing to headless LibreOffice."
            onFiles={(files) => void runOfficeToPdf(files[0])}
            disabled={busy}
          />
        </div>
      )}

      {busy && (
        <p className="mt-4 text-sm text-ink-muted">Processing document securely...</p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 p-4 rounded-xl bg-bad/10 border border-bad/30 text-sm text-bad-text"
        >
          <p className="font-semibold">{error.message}</p>
          {error.installHint && (
            <pre className="mt-2 p-2.5 rounded bg-[#141413] text-[#f7f7f5] font-mono text-xs overflow-x-auto">
              {error.installHint}
            </pre>
          )}
        </div>
      )}

      {job && (
        <div className="mt-6 bg-surface border border-line rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-ok-text">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {deleted ? 'Server copy deleted' : 'Conversion complete — protected download ready'}
                </span>
              </div>
              <p className="text-[15px] font-medium text-ink mt-1">{job.outputFilename}</p>
              <p className="text-xs text-ink-muted mt-1 tabular-nums">
                Input {formatBytes(job.inputBytes)} · Output {formatBytes(job.outputBytes)}
                {typeof job.savedPercent === 'number' ? ` · ${job.savedPercent >= 0 ? `${job.savedPercent}% smaller` : `${Math.abs(job.savedPercent)}% larger`}` : ''}
                {typeof job.pageCount === 'number' ? ` · ${job.pageCount} pages` : ''}
                {typeof job.paragraphCount === 'number' ? ` · ${job.paragraphCount} paragraphs` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!deleted && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleProtectedDownload}
                    className="min-h-[44px] px-5 rounded-lg bg-ok hover:bg-[#115a37] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteJob}
                    className="min-h-[44px] px-4 rounded-lg border border-line hover:bg-bad/10 hover:text-bad-text text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Delete now
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
