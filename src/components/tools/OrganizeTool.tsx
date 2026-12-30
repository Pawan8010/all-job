import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FilePlus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  downloadBlob,
  formatBytes,
  hasPdfMagic,
  readFileAsUint8Array,
  sanitizeClientFilename,
  uid,
} from '../../lib/files';
import {
  createSamplePdf,
  inspectPdf,
  organizePdf,
  renderPdfThumbnails,
} from '../../lib/pdfEngine';
import type { LoadedPdfFile, OrganizePageItem } from '../../types';

export function OrganizeTool() {
  const [doc, setDoc] = useState<LoadedPdfFile | null>(null);
  const [pages, setPages] = useState<OrganizePageItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ bytes: Uint8Array; pageCount: number; filename: string } | null>(null);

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
      const thumbs = await renderPdfThumbnails(bytes, { maxWidth: 220 });
      setDoc({ id: 'org-doc', name, size: bytes.byteLength, bytes, pageCount: meta.pageCount });
      setPages(
        meta.pages.map((p, i) => ({
          uid: uid('pg'),
          kind: 'source',
          sourcePageIndex: p.index,
          label: `Page ${i + 1}`,
          rotation: 0,
          widthPt: p.widthPt,
          heightPt: p.heightPt,
          thumbnail: thumbs[i],
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open PDF.');
    } finally {
      setBusy(false);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= pages.length) return;
    setResult(null);
    setPages((prev) => {
      const next = prev.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const duplicate = (idx: number) => {
    setResult(null);
    setPages((prev) => {
      const target = prev[idx];
      const next = prev.slice();
      next.splice(idx + 1, 0, { ...target, uid: uid('pg') });
      return next;
    });
  };

  const rotate = (idx: number) => {
    setResult(null);
    setPages((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, rotation: (item.rotation + 90) % 360 } : item
      )
    );
  };

  const remove = (idx: number) => {
    if (pages.length <= 1) {
      setError('A document must contain at least one page.');
      return;
    }
    setResult(null);
    setError(null);
    setPages((prev) => prev.filter((_, i) => i !== idx));
  };

  const insertBlank = () => {
    setResult(null);
    setPages((prev) => [
      ...prev,
      {
        uid: uid('blank'),
        kind: 'blank',
        sourcePageIndex: -1,
        label: 'Blank A4',
        rotation: 0,
        widthPt: prev[0]?.widthPt || 595.28,
        heightPt: prev[0]?.heightPt || 841.89,
      },
    ]);
  };

  const handleExport = async () => {
    if (!doc) return;
    setBusy(true);
    setError(null);
    try {
      const out = await organizePdf(doc.bytes, pages);
      setResult({
        ...out,
        filename: sanitizeClientFilename(`${doc.name.replace(/\.pdf$/i, '')}-organized`, 'pdf'),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className={doc ? 'mb-6' : 'mb-3 text-center max-w-2xl mx-auto pt-4 sm:pt-8'}>
        {doc && (
          <p className="text-[13px] text-ink-muted">
            Browser tool · Reorder, duplicate, rotate, delete, or add blank pages
          </p>
        )}
        <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink mt-1">
          Organize PDF
        </h1>
        <p className={`text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed ${doc ? 'max-w-2xl' : 'mx-auto max-w-xl'}`}>
          Reorder, duplicate, rotate, or delete pages visually in seconds.
        </p>
      </div>

      <FileDropzone
        accept="application/pdf,.pdf"
        label={doc ? `Replace "${doc.name}"` : 'Select a PDF to organize'}
        hint={
          doc
            ? `${pages.length} current pages · Source ${doc.pageCount} pages`
            : 'Load a PDF to rearrange, duplicate, rotate, insert blank pages, or remove unwanted pages.'
        }
        onFiles={async (files) => {
          const bytes = await readFileAsUint8Array(files[0]);
          await loadBytes(bytes, files[0].name);
        }}
        onLoadSample={async () => {
          const bytes = await createSamplePdf('AmchiPDF Organize Sample');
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
                onClick={insertBlank}
                className="min-h-[40px] px-3.5 rounded-lg bg-surface-muted hover:bg-line text-sm font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FilePlus className="w-4 h-4" /> Add blank page
              </button>
              <button
                type="button"
                onClick={() => setPages((prev) => prev.slice().reverse())}
                className="min-h-[40px] px-3.5 rounded-lg bg-surface-muted hover:bg-line text-sm font-medium text-ink cursor-pointer"
              >
                Reverse order
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleExport}
              className="min-h-[42px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              {busy ? 'Rebuilding...' : `Export PDF (${pages.length} pages)`}
            </button>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {pages.map((item, idx) => (
              <div
                key={item.uid}
                className="rounded-lg border border-line bg-canvas p-3 flex flex-col"
              >
                <div className="aspect-[3/4] w-full bg-surface rounded border border-line overflow-hidden flex items-center justify-center p-2">
                  {item.kind === 'blank' ? (
                    <span className="text-xs text-ink-subtle">Blank page</span>
                  ) : item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt={item.label}
                      style={{ transform: `rotate(${item.rotation}deg)` }}
                      className="max-w-full max-h-full object-contain transition-transform duration-150"
                    />
                  ) : (
                    <span className="text-xs font-mono text-ink-subtle">{item.label}</span>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between text-xs text-ink-muted">
                  <span className="font-semibold text-ink tabular-nums">
                    #{idx + 1} · {item.label}
                  </span>
                  {item.rotation !== 0 && <span className="tabular-nums">{item.rotation}°</span>}
                </div>

                <div className="mt-2.5 grid grid-cols-5 gap-1">
                  <button
                    type="button"
                    aria-label={`Move page ${idx + 1} left`}
                    disabled={idx === 0}
                    onClick={() => move(idx, idx - 1)}
                    className="min-h-[36px] inline-flex items-center justify-center rounded bg-surface border border-line hover:border-[#141413]/40 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move page ${idx + 1} right`}
                    disabled={idx === pages.length - 1}
                    onClick={() => move(idx, idx + 1)}
                    className="min-h-[36px] inline-flex items-center justify-center rounded bg-surface border border-line hover:border-[#141413]/40 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Rotate page ${idx + 1}`}
                    onClick={() => rotate(idx)}
                    className="min-h-[36px] inline-flex items-center justify-center rounded bg-surface border border-line hover:border-[#141413]/40 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Duplicate page ${idx + 1}`}
                    onClick={() => duplicate(idx)}
                    className="min-h-[36px] inline-flex items-center justify-center rounded bg-surface border border-line hover:border-[#141413]/40 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete page ${idx + 1}`}
                    onClick={() => remove(idx)}
                    className="min-h-[36px] inline-flex items-center justify-center rounded bg-surface border border-line text-bad-text hover:bg-bad/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {result && (
            <div className="px-4 sm:px-5 py-4 bg-ok/10 border-t border-ok/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-ink">
                <span className="font-semibold text-ok-text">Export ready:</span>{' '}
                {result.pageCount} pages · {formatBytes(result.bytes.byteLength)}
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
                <Download className="w-4 h-4" /> Download organized PDF
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
