import { useState } from 'react';
import { Download, RotateCcw, RotateCw } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  downloadBlob,
  formatBytes,
  hasPdfMagic,
  readFileAsUint8Array,
  sanitizeClientFilename,
} from '../../lib/files';
import {
  createSamplePdf,
  inspectPdf,
  renderPdfThumbnails,
  rotatePdf,
} from '../../lib/pdfEngine';
import type { LoadedPdfFile } from '../../types';

export function RotateTool() {
  const [doc, setDoc] = useState<LoadedPdfFile | null>(null);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ bytes: Uint8Array; filename: string } | null>(null);

  const loadBytes = async (bytes: Uint8Array, name: string) => {
    setError(null);
    setResult(null);
    setRotations({});
    if (!hasPdfMagic(bytes)) {
      setError(`"${name}" is not a valid PDF document.`);
      return;
    }
    setBusy(true);
    try {
      const meta = await inspectPdf(bytes);
      setDoc({ id: 'rotate-doc', name, size: bytes.byteLength, bytes, pageCount: meta.pageCount });
      setThumbnails(await renderPdfThumbnails(bytes, { maxWidth: 220 }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open PDF.');
    } finally {
      setBusy(false);
    }
  };

  const rotateOne = (index: number, delta: number) => {
    setResult(null);
    setRotations((prev) => ({
      ...prev,
      [index]: (((prev[index] || 0) + delta) % 360 + 360) % 360,
    }));
  };

  const rotateAll = (delta: number) => {
    if (!doc) return;
    setResult(null);
    setRotations((prev) => {
      const next: Record<number, number> = {};
      for (let i = 0; i < doc.pageCount; i += 1) {
        next[i] = (((prev[i] || 0) + delta) % 360 + 360) % 360;
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!doc) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await rotatePdf(doc.bytes, rotations);
      setResult({
        bytes,
        filename: sanitizeClientFilename(`${doc.name.replace(/\.pdf$/i, '')}-rotated`, 'pdf'),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rotation failed.');
    } finally {
      setBusy(false);
    }
  };

  const changedCount = Object.values(rotations).filter((deg) => deg % 360 !== 0).length;

  return (
    <section className="max-w-[1060px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className={doc ? 'mb-6' : 'mb-3 text-center max-w-2xl mx-auto pt-4 sm:pt-8'}>
        {doc && (
          <p className="text-[13px] text-ink-muted">
            Browser tool · Individual or bulk page angles · Lossless metadata rotation
          </p>
        )}
        <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink mt-1">
          Rotate PDF pages
        </h1>
        <p className={`text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed ${doc ? 'max-w-2xl' : 'mx-auto max-w-xl'}`}>
          Turn sideways scans upright without losing sharpness or text quality.
        </p>
      </div>

      <FileDropzone
        accept="application/pdf,.pdf"
        label={doc ? `Replace "${doc.name}"` : 'Select a PDF to rotate'}
        hint={
          doc
            ? `${doc.pageCount} pages · ${formatBytes(doc.size)}`
            : 'Upload a PDF to adjust individual pages or rotate every page at once.'
        }
        onFiles={async (files) => {
          const bytes = await readFileAsUint8Array(files[0]);
          await loadBytes(bytes, files[0].name);
        }}
        onLoadSample={async () => {
          const bytes = await createSamplePdf('AmchiPDF Rotate Sample');
          await loadBytes(bytes, 'amchipdf-sample.pdf');
        }}
        compact={Boolean(doc)}
        disabled={busy}
        error={error}
      />

      {doc && (
        <div className="mt-6 bg-surface border border-line rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => rotateAll(-90)}
                className="min-h-[40px] px-3.5 rounded-lg bg-surface-muted hover:bg-line text-sm font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> All left 90°
              </button>
              <button
                type="button"
                onClick={() => rotateAll(90)}
                className="min-h-[40px] px-3.5 rounded-lg bg-surface-muted hover:bg-line text-sm font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCw className="w-4 h-4" /> All right 90°
              </button>
              <button
                type="button"
                onClick={() => {
                  setRotations({});
                  setResult(null);
                }}
                className="min-h-[40px] px-3 text-sm text-ink-muted hover:text-ink cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-ink-muted tabular-nums">
                {changedCount} modified
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={handleSave}
                className="min-h-[42px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                {busy ? 'Applying...' : 'Apply & prepare PDF'}
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {Array.from({ length: doc.pageCount }, (_, i) => {
              const deg = rotations[i] || 0;
              return (
                <div
                  key={i}
                  className={`rounded-lg border p-3 bg-canvas flex flex-col justify-between ${
                    deg !== 0 ? 'border-accent' : 'border-line'
                  }`}
                >
                  <div className="aspect-square w-full bg-surface rounded border border-line overflow-hidden flex items-center justify-center p-2">
                    {thumbnails[i] ? (
                      <img
                        src={thumbnails[i]}
                        alt={`Page ${i + 1}`}
                        style={{ transform: `rotate(${deg}deg)` }}
                        className="max-w-full max-h-full object-contain transition-transform duration-150"
                      />
                    ) : (
                      <span className="text-xs font-mono text-ink-subtle">P{i + 1}</span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs font-medium text-ink tabular-nums">
                      P{i + 1} · {deg}°
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Rotate page ${i + 1} left`}
                        onClick={() => rotateOne(i, -90)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded bg-surface border border-line hover:border-[#141413]/40 text-ink cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Rotate page ${i + 1} right`}
                        onClick={() => rotateOne(i, 90)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded bg-surface border border-line hover:border-[#141413]/40 text-ink cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {result && (
            <div className="px-4 sm:px-5 py-4 bg-ok/10 border-t border-ok/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-ink">
                <span className="font-semibold text-ok-text">Saved:</span> {result.filename} ·{' '}
                {formatBytes(result.bytes.byteLength)}
              </p>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob([result.bytes as BlobPart], { type: 'application/pdf' }),
                    result.filename
                  )
                }
                className="min-h-[44px] px-5 rounded-lg bg-ok hover:bg-[#115a37] text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download rotated PDF
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
