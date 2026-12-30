import { useState } from 'react';
import { Download } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { formatBytes, hasPdfMagic, readFileAsUint8Array, downloadBlob } from '../../lib/files';
import {
  createSamplePdf,
  inspectPdf,
  parsePageRanges,
  renderPdfThumbnails,
  splitPdf,
} from '../../lib/pdfEngine';
import type { LoadedPdfFile } from '../../types';

export function SplitTool() {
  const [doc, setDoc] = useState<LoadedPdfFile | null>(null);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [mode, setMode] = useState<'extract-single' | 'individual-zip' | 'ranges-zip'>('extract-single');
  const [rangeStr, setRangeStr] = useState('1-2');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    outputCount: number;
    pageCount: number;
  } | null>(null);

  const loadBytes = async (bytes: Uint8Array, name: string) => {
    setError(null);
    setResult(null);
    if (!hasPdfMagic(bytes)) {
      setError(`"${name}" is not a valid PDF document.`);
      return;
    }
    setBusy(true);
    try {
      const meta = await inspectPdf(bytes);
      setDoc({ id: 'split-doc', name, size: bytes.byteLength, bytes, pageCount: meta.pageCount });
      setRangeStr(meta.pageCount >= 2 ? `1-${Math.min(2, meta.pageCount)}` : '1');
      const thumbs = await renderPdfThumbnails(bytes, { maxWidth: 220 });
      setThumbnails(thumbs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open PDF.');
    } finally {
      setBusy(false);
    }
  };

  const togglePageSelection = (pageNumber: number) => {
    if (!doc) return;
    setResult(null);
    try {
      const current = new Set(parsePageRanges(rangeStr, doc.pageCount).map((i) => i + 1));
      if (current.has(pageNumber)) {
        if (current.size > 1) current.delete(pageNumber);
      } else {
        current.add(pageNumber);
      }
      const sorted = Array.from(current).sort((a, b) => a - b);
      setRangeStr(sorted.join(', '));
      setError(null);
    } catch {
      setRangeStr(String(pageNumber));
    }
  };

  let selectedSet = new Set<number>();
  if (doc) {
    try {
      selectedSet = new Set(parsePageRanges(rangeStr, doc.pageCount).map((i) => i + 1));
    } catch {
      // keep empty preview when range input is incomplete
    }
  }

  const handleSplit = async () => {
    if (!doc) return;
    setBusy(true);
    setError(null);
    try {
      const out = await splitPdf(doc.bytes, rangeStr, mode, doc.name);
      setResult(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Split failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[1060px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className={doc ? 'mb-6' : 'mb-3 text-center max-w-2xl mx-auto pt-4 sm:pt-8'}>
        {doc && (
          <p className="text-[13px] text-ink-muted">
            Browser tool · Single PDF or ZIP archive · No server upload
          </p>
        )}
        <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink mt-1">
          Split PDF file
        </h1>
        <p className={`text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed ${doc ? 'max-w-2xl' : 'mx-auto max-w-xl'}`}>
          Separate one page or a whole set into independent PDF files in seconds.
        </p>
      </div>

      <FileDropzone
        accept="application/pdf,.pdf"
        label={doc ? `Replace "${doc.name}"` : 'Select a PDF to split'}
        hint={
          doc
            ? `${doc.pageCount} pages · ${formatBytes(doc.size)}`
            : 'Click or drop a single PDF document to inspect pages and define split ranges.'
        }
        onFiles={async (files) => {
          const bytes = await readFileAsUint8Array(files[0]);
          await loadBytes(bytes, files[0].name);
        }}
        onLoadSample={async () => {
          const bytes = await createSamplePdf('AmchiPDF Split Sample');
          await loadBytes(bytes, 'amchipdf-sample.pdf');
        }}
        compact={Boolean(doc)}
        disabled={busy}
        error={error}
      />

      {doc && (
        <div className="mt-6 bg-surface border border-line rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-line grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-6">
              <span className="block text-xs font-medium text-ink-muted mb-1.5">Output mode</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 p-1 bg-surface-muted rounded-lg">
                {[
                  { id: 'extract-single', label: 'Single PDF' },
                  { id: 'individual-zip', label: '1 PDF / page' },
                  { id: 'ranges-zip', label: 'Ranges (ZIP)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMode(opt.id as typeof mode);
                      setResult(null);
                    }}
                    className={`min-h-[38px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      mode === opt.id
                        ? 'bg-surface text-ink shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="lg:col-span-4 block">
              <span className="block text-xs font-medium text-ink-muted mb-1.5">
                Page ranges (1–{doc.pageCount})
              </span>
              <input
                type="text"
                value={rangeStr}
                onChange={(e) => {
                  setRangeStr(e.target.value);
                  setResult(null);
                }}
                placeholder="1-2, 3"
                className="w-full min-h-[44px] px-3 rounded-lg border border-line-strong text-sm font-mono text-ink focus:outline-2 focus:outline-accent-text"
              />
            </label>

            <div className="lg:col-span-2 flex">
              <button
                type="button"
                disabled={busy}
                onClick={handleSplit}
                className="w-full min-h-[44px] px-4 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover disabled:opacity-45 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                {busy ? 'Working...' : 'Run split'}
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3 text-xs text-ink-muted">
              <span>Click page previews to toggle selection</span>
              <span className="tabular-nums">
                {selectedSet.size} of {doc.pageCount} pages selected
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
              {Array.from({ length: doc.pageCount }, (_, i) => {
                const pageNum = i + 1;
                const active = selectedSet.has(pageNum);
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => togglePageSelection(pageNum)}
                    className={`group text-left rounded-lg border p-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-accent bg-accent/10'
                        : 'border-line bg-canvas hover:border-line-strong'
                    }`}
                  >
                    <div className="aspect-[3/4] w-full bg-surface rounded overflow-hidden border border-line flex items-center justify-center">
                      {thumbnails[i] ? (
                        <img
                          src={thumbnails[i]}
                          alt={`Page ${pageNum}`}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-ink-subtle font-mono">P{pageNum}</span>
                      )}
                    </div>
                    <p
                      className={`mt-2 text-xs font-medium tabular-nums ${
                        active ? 'text-accent-text' : 'text-ink-muted'
                      }`}
                    >
                      Page {pageNum} {active ? '· Selected' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {result && (
            <div className="px-4 sm:px-5 py-4 bg-ok/10 border-t border-ok/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-ink">
                <span className="font-semibold text-ok-text">Ready:</span>{' '}
                {result.outputCount} {result.outputCount === 1 ? 'file' : 'files'} · {result.pageCount}{' '}
                {result.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(result.blob.size)}
              </div>
              <button
                type="button"
                onClick={() => downloadBlob(result.blob, result.filename)}
                className="min-h-[44px] px-5 rounded-lg bg-ok hover:bg-[#115a37] text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download {result.filename.endsWith('.zip') ? 'ZIP' : 'PDF'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
