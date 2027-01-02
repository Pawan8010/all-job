import { SiteLink } from '../SiteLink';
import { useState } from 'react';
import { AlertTriangle, Download, ShieldCheck, Trash2 } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  ApiRequestError,
  deleteProtectedJob,
  downloadProtectedJob,
  protectPdfOnServer,
  unlockPdfOnServer,
} from '../../lib/api';
import {
  downloadBlob,
  formatBytes,
  hasPdfMagic,
  readFileAsUint8Array,
  sanitizeClientFilename,
} from '../../lib/files';
import { createSamplePdf, inspectPdf, renderPdfPageToCanvas } from '../../lib/pdfEngine';
import {
  addPageNumbersPdf,
  addWatermarkPdf,
  cropPdf,
  extractTextFromPdf,
  flattenRedactPdf,
  removePagesPdf,
} from '../../lib/pdfToolsExtra';
import type { ConversionJobResult } from '../../types';
import { useEffect, useRef } from 'react';

type QuickToolId =
  | 'crop-pdf'
  | 'remove-pages'
  | 'page-numbers'
  | 'watermark-pdf'
  | 'pdf-to-text'
  | 'redact-pdf'
  | 'protect-pdf'
  | 'unlock-pdf'
  | 'ocr-pdf';

type Point = { x: number; y: number };

/** Pointer position as a fraction of the element, kept inside its edges. */
function pointIn(e: React.PointerEvent<HTMLElement>): Point {
  const r = e.currentTarget.getBoundingClientRect();
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
}

function boxBetween(a: Point, b: Point) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

export function QuickPdfTools({
  toolId,
  onNavigate,
}: {
  toolId: QuickToolId;
  onNavigate?: (path: string) => void;
}) {
  const [fileName, setFileName] = useState('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [error, setError] = useState<{ message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Tool options
  const [cropMargin, setCropMargin] = useState({ top: 24, right: 24, bottom: 24, left: 24 });
  const [removeRange, setRemoveRange] = useState('2');
  const [numPos, setNumPos] = useState<'bottom-center' | 'bottom-right' | 'top-center' | 'top-right'>('bottom-center');
  const [numFormat, setNumFormat] = useState<'page-of-total' | 'number'>('page-of-total');
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.25);
  const [wmAngle, setWmAngle] = useState(-35);
  const [password, setPassword] = useState('');
  const [ocrLang, setOcrLang] = useState('eng');
  const [ocrStep, setOcrStep] = useState('');

  // Redact visual boxes
  const redactCanvasRef = useRef<HTMLCanvasElement>(null);
  const [redactBoxes, setRedactBoxes] = useState<Array<{ pageIndex: number; x: number; y: number; w: number; h: number }>>([]);
  const [redactStart, setRedactStart] = useState<{ x: number; y: number } | null>(null);
  const [redactEnd, setRedactEnd] = useState<{ x: number; y: number } | null>(null);
  const [redactPage, setRedactPage] = useState(0);

  // A finished file no longer matches once the boxes change, so it must not stay downloadable.
  const changeRedactBoxes = (next: typeof redactBoxes) => {
    setRedactBoxes(next);
    setOutBytes(null);
    setError(null);
  };

  // Results
  const [outBytes, setOutBytes] = useState<Uint8Array | null>(null);
  const [outText, setOutText] = useState<string | null>(null);
  const [outName, setOutName] = useState('');
  const [serverJob, setServerJob] = useState<ConversionJobResult | null>(null);

  const isServerTool = toolId === 'protect-pdf' || toolId === 'unlock-pdf';

  useEffect(() => {
    setError(null);
    setOcrStep('');
    setOutBytes(null);
    setOutText(null);
    setServerJob(null);
    setRedactBoxes([]);
  }, [toolId]);

  useEffect(() => {
    if (toolId === 'redact-pdf' && pdfBytes && redactCanvasRef.current) {
      renderPdfPageToCanvas(pdfBytes, redactPage, redactCanvasRef.current, 1.1).catch(() => {
        setError({ message: 'This page could not be shown. Please try again.' });
      });
    }
  }, [toolId, pdfBytes, redactPage]);

  const loadLocal = async (bytes: Uint8Array, name: string) => {
    setError(null);
    setOcrStep('');
    setOutBytes(null);
    setOutText(null);
    setServerJob(null);
    if (!hasPdfMagic(bytes)) {
      setError({ message: 'This file format is unsupported. Only valid PDF files are accepted.' });
      return;
    }
    if (toolId === 'unlock-pdf') {
      setPdfBytes(bytes);
      setFileName(name);
      setRedactBoxes([]);
      try {
        const meta = await inspectPdf(bytes);
        setPageCount(meta.pageCount);
      } catch {
        // Encrypted PDFs cannot be parsed without the password — allow proceeding to server unlock.
        setPageCount(0);
      }
      return;
    }
    try {
      const meta = await inspectPdf(bytes);
      setPdfBytes(bytes);
      setFileName(name);
      setPageCount(meta.pageCount);
      setRedactBoxes([]);
      setRedactPage(0);
    } catch {
      setError({ message: 'This PDF requires a password or cannot be parsed.' });
    }
  };

  const runAction = async () => {
    if (!pdfBytes) return;
    setBusy(true);
    setError(null);
    setOutBytes(null);
    setOutText(null);
    setServerJob(null);
    const stem = fileName.replace(/\.pdf$/i, '');

    try {
      if (toolId === 'crop-pdf') {
        const res = await cropPdf(pdfBytes, cropMargin);
        setOutBytes(res);
        setOutName(sanitizeClientFilename(`${stem}-cropped`, 'pdf'));
      } else if (toolId === 'remove-pages') {
        const res = await removePagesPdf(pdfBytes, removeRange);
        setOutBytes(res.bytes);
        setOutName(sanitizeClientFilename(`${stem}-trimmed`, 'pdf'));
      } else if (toolId === 'page-numbers') {
        const res = await addPageNumbersPdf(pdfBytes, {
          position: numPos,
          startAt: 1,
          format: numFormat,
          fontSize: 10,
        });
        setOutBytes(res);
        setOutName(sanitizeClientFilename(`${stem}-numbered`, 'pdf'));
      } else if (toolId === 'watermark-pdf') {
        const res = await addWatermarkPdf(pdfBytes, {
          text: wmText,
          opacity: wmOpacity,
          fontSize: 44,
          angle: wmAngle,
          colorHex: '#C23824',
        });
        setOutBytes(res);
        setOutName(sanitizeClientFilename(`${stem}-watermarked`, 'pdf'));
      } else if (toolId === 'pdf-to-text') {
        const res = await extractTextFromPdf(pdfBytes);
        setOutText(res.fullText);
        setOutName(sanitizeClientFilename(stem, 'txt'));
      } else if (toolId === 'redact-pdf') {
        if (redactBoxes.length === 0) throw new Error('Draw at least one black box first. Nothing is hidden yet.');
        const res = await flattenRedactPdf(pdfBytes, redactBoxes);
        setOutBytes(res);
        setOutName(sanitizeClientFilename(`${stem}-redacted`, 'pdf'));
      } else if (toolId === 'ocr-pdf') {
        setOcrStep('');
        const { ocrPdf } = await import('../../lib/ocrBrowser');
        const res = await ocrPdf(pdfBytes, ocrLang, setOcrStep);
        if (res.recognized === 0) throw new Error('This PDF already has text you can select, so it does not need OCR. Use PDF to Text to copy the words out.');
        setOutBytes(res.bytes);
        setOutName(sanitizeClientFilename(`${stem}-ocr`, 'pdf'));
        setOcrStep(`Done. ${res.recognized} of ${res.pages} ${res.pages === 1 ? 'page' : 'pages'} can now be searched and copied.`);
      } else if (isServerTool) {
        const f = new File([pdfBytes as BlobPart], fileName || 'document.pdf', { type: 'application/pdf' });
        let job: ConversionJobResult;
        if (toolId === 'protect-pdf') job = await protectPdfOnServer(f, password);
        else job = await unlockPdfOnServer(f, password);
        setServerJob(job);
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError({ message: err.message });
      } else {
        setError({ message: err instanceof Error ? err.message : 'Operation failed.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const TITLES: Record<QuickToolId, { title: string; desc: string }> = {
    'crop-pdf': { title: 'Crop PDF', desc: 'Trim page margins cleanly across every page in your browser.' },
    'remove-pages': { title: 'Remove Pages', desc: 'Drop unwanted pages and download a clean updated PDF.' },
    'page-numbers': { title: 'Add Page Numbers', desc: 'Stamp sequential numbering in header or footer margins.' },
    'watermark-pdf': { title: 'Add Watermark', desc: 'Overlay diagonal or horizontal text watermarks with opacity control.' },
    'pdf-to-text': { title: 'PDF to Text', desc: 'Extract selectable plain text from every page inside your browser.' },
    'redact-pdf': { title: 'Redact PDF (Visual Flatten)', desc: 'Draw black boxes on any page. Every page is then saved as a picture, so the hidden words are gone.' },
    'protect-pdf': { title: 'Protect PDF', desc: 'Apply password encryption securely on the server (AES-256 via qpdf or 128-bit via Ghostscript).' },
    'unlock-pdf': { title: 'Unlock PDF', desc: 'Remove password protection from PDFs you own securely on the server.' },
    'ocr-pdf': { title: 'OCR PDF', desc: 'Read the words in a scanned PDF so you can search, select and copy them. Works in English, Hindi and Marathi.' },
  };

  return (
    <section className="max-w-[980px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className={pdfBytes ? '' : 'text-center max-w-2xl mx-auto pt-4 sm:pt-8'}>
        {pdfBytes && (
          <p className="text-[13px] text-ink-muted">
            {isServerTool
              ? 'Your file is temporarily uploaded for processing and deleted according to our retention policy.'
              : 'Processed on your device · No server upload'}
          </p>
        )}
        <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink mt-1">
          {TITLES[toolId].title}
        </h1>
        <p className={`text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed ${pdfBytes ? 'max-w-2xl' : 'mx-auto max-w-xl'}`}>
          {TITLES[toolId].desc}
        </p>
      </div>

      {toolId === 'redact-pdf' && (
        <div className="mt-4 p-3.5 rounded-xl bg-[#fcf5e6] border border-[#f5dfa6] text-xs text-[#6b3f04] flex gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9a5b04]" />
          <span>
            This tool flattens PDF pages into images after painting opaque black rectangles. It does not claim certified cryptographic redaction — verify outputs carefully before sharing sensitive records.
          </span>
        </div>
      )}

      {toolId === 'ocr-pdf' && (
        <div className="mt-4 p-4 rounded-xl bg-[#fcf5e6] border border-[#f5dfa6] text-xs text-[#6b3f04] space-y-2.5">
          <div className="flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9a5b04]" />
            <span>
              OCR runs on your device, so keep this page open until it is done. If you can already select the words in your PDF, you do not need OCR:
            </span>
          </div>
          {onNavigate && (
            <div className="flex flex-wrap gap-2 pl-6">
              <SiteLink to="/pdf-to-text" onNavigate={onNavigate}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#e6c97a] text-[#6b3f04] font-semibold hover:bg-[#faf0d2] cursor-pointer"
              >
                Open PDF to Text
              </SiteLink>
              <SiteLink to="/ai-summarizer" onNavigate={onNavigate}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#e6c97a] text-[#6b3f04] font-semibold hover:bg-[#faf0d2] cursor-pointer"
              >
                Open AI Summarizer
              </SiteLink>
            </div>
          )}
        </div>
      )}

      <div className="mt-6">
        <FileDropzone
          accept="application/pdf,.pdf"
          label={pdfBytes ? `Replace "${fileName}"` : 'Select a PDF document'}
          hint={pdfBytes ? `${pageCount} pages · ${formatBytes(pdfBytes.byteLength)}` : 'Upload a PDF or load a sample document to test immediately.'}
          onFiles={async (files) => {
            const bytes = await readFileAsUint8Array(files[0]);
            await loadLocal(bytes, files[0].name);
          }}
          onLoadSample={async () => {
            const bytes = await createSamplePdf('AmchiPDF Tool Sample');
            await loadLocal(bytes, 'amchipdf-sample.pdf');
          }}
          compact={Boolean(pdfBytes)}
          disabled={busy}
          error={!pdfBytes ? error?.message : undefined}
        />
      </div>

      {pdfBytes && (
        <div className="mt-6 bg-surface border border-line rounded-xl p-5 space-y-5">
          {toolId === 'crop-pdf' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                <label key={side} className="block text-xs">
                  <span className="block text-ink-muted capitalize mb-1">{side} margin (pt)</span>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={cropMargin[side]}
                    onChange={(e) => setCropMargin((m) => ({ ...m, [side]: Number(e.target.value) || 0 }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-line bg-canvas text-ink tabular-nums"
                  />
                </label>
              ))}
            </div>
          )}

          {toolId === 'remove-pages' && (
            <label className="block max-w-sm text-xs">
              <span className="block text-ink-muted mb-1">Pages to remove (1–{pageCount})</span>
              <input
                type="text"
                value={removeRange}
                onChange={(e) => setRemoveRange(e.target.value)}
                placeholder="e.g. 2, 4-5"
                className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink font-mono"
              />
            </label>
          )}

          {toolId === 'page-numbers' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs">
                <span className="block text-ink-muted mb-1">Position</span>
                <select value={numPos} onChange={(e) => setNumPos(e.target.value as typeof numPos)} className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink">
                  <option value="bottom-center">Bottom center</option>
                  <option value="bottom-right">Bottom right</option>
                  <option value="top-center">Top center</option>
                  <option value="top-right">Top right</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="block text-ink-muted mb-1">Label format</span>
                <select value={numFormat} onChange={(e) => setNumFormat(e.target.value as typeof numFormat)} className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink">
                  <option value="page-of-total">Page 1 of N</option>
                  <option value="number">1, 2, 3...</option>
                </select>
              </label>
            </div>
          )}

          {toolId === 'watermark-pdf' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs">
                <span className="block text-ink-muted mb-1">Watermark text</span>
                <input type="text" value={wmText} onChange={(e) => setWmText(e.target.value)} className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink" />
              </label>
              <label className="block text-xs">
                <span className="block text-ink-muted mb-1 tabular-nums">Opacity ({Math.round(wmOpacity * 100)}%)</span>
                <input type="range" min={0.05} max={0.9} step={0.05} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full mt-2 accent-[#C23824]" />
              </label>
              <label className="block text-xs">
                <span className="block text-ink-muted mb-1 tabular-nums">Angle ({wmAngle}°)</span>
                <input type="range" min={-60} max={60} step={5} value={wmAngle} onChange={(e) => setWmAngle(Number(e.target.value))} className="w-full mt-2 accent-[#C23824]" />
              </label>
            </div>
          )}

          {(toolId === 'protect-pdf' || toolId === 'unlock-pdf') && (
            <label className="block max-w-sm text-xs">
              <span className="block text-ink-muted mb-1">
                {toolId === 'protect-pdf' ? 'Password to encrypt PDF' : 'Current PDF password'}
              </span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink" />
            </label>
          )}

          {toolId === 'ocr-pdf' && (
            <label className="block max-w-xs text-xs">
              <span className="block text-ink-muted mb-1">Language in the document</span>
              <select
                value={ocrLang}
                onChange={(e) => setOcrLang(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink"
              >
                <option value="eng">English</option>
                <option value="hin">हिन्दी (Hindi)</option>
                <option value="mar">मराठी (Marathi)</option>
                <option value="hin+eng">Hindi + English</option>
                <option value="mar+eng">Marathi + English</option>
                <option value="mar+hin+eng">Marathi + Hindi + English</option>
              </select>
            </label>
          )}

          {toolId === 'redact-pdf' && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-ink-muted">
                <span>Drag over anything you want to hide ({redactBoxes.length} {redactBoxes.length === 1 ? 'box' : 'boxes'} placed)</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={redactBoxes.length === 0}
                    onClick={() => changeRedactBoxes(redactBoxes.slice(0, -1))}
                    className="min-h-[36px] px-3 rounded-lg border border-line hover:text-ink disabled:opacity-45 cursor-pointer"
                  >
                    Undo last box
                  </button>
                  <button
                    type="button"
                    disabled={redactBoxes.length === 0}
                    onClick={() => changeRedactBoxes([])}
                    className="min-h-[36px] px-3 rounded-lg border border-line hover:text-ink disabled:opacity-45 cursor-pointer"
                  >
                    Clear boxes
                  </button>
                </div>
              </div>
              {pageCount > 1 && (
                <div className="flex items-center justify-center gap-3 mb-2 text-sm text-ink">
                  <button
                    type="button"
                    disabled={redactPage === 0}
                    onClick={() => setRedactPage(redactPage - 1)}
                    className="min-h-[40px] px-3 rounded-lg border border-line disabled:opacity-45 cursor-pointer"
                  >
                    Previous page
                  </button>
                  <span aria-live="polite" className="tabular-nums">Page {redactPage + 1} of {pageCount}</span>
                  <button
                    type="button"
                    disabled={redactPage >= pageCount - 1}
                    onClick={() => setRedactPage(redactPage + 1)}
                    className="min-h-[40px] px-3 rounded-lg border border-line disabled:opacity-45 cursor-pointer"
                  >
                    Next page
                  </button>
                </div>
              )}
              <div className="overflow-x-auto bg-surface-muted p-3 rounded-lg border border-line flex justify-center">
                <div
                  className="relative inline-block cursor-crosshair select-none touch-none"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setRedactStart(pointIn(e));
                    setRedactEnd(null);
                  }}
                  onPointerMove={(e) => {
                    if (redactStart) setRedactEnd(pointIn(e));
                  }}
                  onPointerCancel={() => {
                    setRedactStart(null);
                    setRedactEnd(null);
                  }}
                  onPointerUp={(e) => {
                    if (!redactStart) return;
                    const box = boxBetween(redactStart, pointIn(e));
                    if (box.w > 0.005 && box.h > 0.005) {
                      changeRedactBoxes([...redactBoxes, { pageIndex: redactPage, ...box }]);
                    }
                    setRedactStart(null);
                    setRedactEnd(null);
                  }}
                >
                  <canvas ref={redactCanvasRef} className="block max-w-full h-auto bg-white" />
                  {[
                    ...redactBoxes.filter((b) => b.pageIndex === redactPage),
                    ...(redactStart && redactEnd ? [boxBetween(redactStart, redactEnd)] : []),
                  ].map((b, i) => (
                    <div
                      key={i}
                      style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
                      className="absolute bg-black pointer-events-none"
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || ((toolId === 'protect-pdf' || toolId === 'unlock-pdf') && !password)}
              onClick={() => void runAction()}
              className="min-h-[44px] px-5 rounded-lg bg-[#C23824] hover:bg-[#A52E1D] disabled:opacity-45 text-white text-sm font-medium cursor-pointer"
            >
              {busy ? 'Processing...' : `Run ${TITLES[toolId].title}`}
            </button>

            {toolId === 'ocr-pdf' && ocrStep && !error && <p role="status" className="text-sm text-ink-muted tabular-nums">{ocrStep}</p>}

            {outBytes && (
              <button
                type="button"
                onClick={() => downloadBlob(new Blob([outBytes as BlobPart], { type: 'application/pdf' }), outName)}
                className="min-h-[44px] px-5 rounded-lg bg-[#156E44] hover:bg-[#115A37] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download ({formatBytes(outBytes.byteLength)})
              </button>
            )}
          </div>

          {outText !== null && (
            <div className="space-y-2 pt-3 border-t border-line">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink">Extracted text</span>
                <button
                  type="button"
                  onClick={() => downloadBlob(new Blob([outText], { type: 'text/plain;charset=utf-8' }), outName)}
                  className="text-xs font-medium text-[#156E44] hover:underline cursor-pointer"
                >
                  Download .txt
                </button>
              </div>
              <textarea
                readOnly
                value={outText}
                rows={12}
                className="w-full p-3 rounded-lg border border-line bg-canvas font-mono text-xs text-ink"
              />
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="mt-5 p-4 rounded-xl bg-[#fef3f2] border border-[#fecdca] text-sm text-[#b42318]">
          <p className="font-semibold">{error.message}</p>
        </div>
      )}

      {serverJob && (
        <div className="mt-5 p-5 rounded-xl bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#156E44] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Ready for protected download
            </p>
            <p className="text-xs text-ink-muted mt-1">{serverJob.outputFilename} · {formatBytes(serverJob.outputBytes)}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  downloadBlob(await downloadProtectedJob(serverJob), serverJob.outputFilename);
                } catch (err) {
                  setError({ message: err instanceof Error ? err.message : 'Download link expired or unavailable.' });
                }
              }}
              className="min-h-[42px] px-4 rounded-lg bg-[#156E44] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await deleteProtectedJob(serverJob);
                  setServerJob(null);
                } catch (err) {
                  setError({ message: err instanceof Error ? err.message : 'Could not delete server job.' });
                }
              }}
              className="min-h-[42px] px-3.5 rounded-lg border border-line text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
