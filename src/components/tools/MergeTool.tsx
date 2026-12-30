import { useState } from 'react';
import { ArrowDown, ArrowUp, Download, FileText, Trash2 } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  downloadBlob,
  formatBytes,
  hasPdfMagic,
  readFileAsUint8Array,
  sanitizeClientFilename,
  uid,
} from '../../lib/files';
import { createSamplePdf, inspectPdf, mergePdfs } from '../../lib/pdfEngine';
import type { LoadedPdfFile } from '../../types';

export function MergeTool() {
  const [files, setFiles] = useState<LoadedPdfFile[]>([]);
  const [outputName, setOutputName] = useState('amchipdf-merged.pdf');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ bytes: Uint8Array; pageCount: number; filename: string } | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const handleAddFiles = async (incoming: File[]) => {
    setError(null);
    setResult(null);
    const added: LoadedPdfFile[] = [];

    for (const file of incoming) {
      try {
        const bytes = await readFileAsUint8Array(file);
        if (!hasPdfMagic(bytes)) {
          setError(`"${file.name}" is not a valid PDF document.`);
          continue;
        }
        const meta = await inspectPdf(bytes);
        added.push({
          id: uid('pdf'),
          name: file.name,
          size: bytes.byteLength,
          bytes,
          pageCount: meta.pageCount,
          widthPt: meta.pages[0]?.widthPt,
          heightPt: meta.pages[0]?.heightPt,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : `Could not read "${file.name}".`);
      }
    }

    if (added.length > 0) {
      setFiles((prev) => [...prev, ...added]);
    }
  };

  const handleLoadSamples = async () => {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const [partA, partB] = await Promise.all([
        createSamplePdf('AmchiPDF Part A'),
        createSamplePdf('AmchiPDF Part B'),
      ]);
      const [metaA, metaB] = await Promise.all([inspectPdf(partA), inspectPdf(partB)]);
      setFiles([
        {
          id: uid('pdf'),
          name: 'amchipdf-part-a.pdf',
          size: partA.byteLength,
          bytes: partA,
          pageCount: metaA.pageCount,
        },
        {
          id: uid('pdf'),
          name: 'amchipdf-part-b.pdf',
          size: partB.byteLength,
          bytes: partB,
          pageCount: metaB.pageCount,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate sample PDFs.');
    } finally {
      setBusy(false);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= files.length || from === to) return;
    setResult(null);
    setFiles((prev) => {
      const next = prev.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const remove = (id: string) => {
    setResult(null);
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      setError('Add at least two PDF files to combine.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const merged = await mergePdfs(files.map((f) => ({ bytes: f.bytes, name: f.name })));
      const filename = sanitizeClientFilename(outputName || 'merged', 'pdf');
      setResult({ ...merged, filename });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Merge failed.');
    } finally {
      setBusy(false);
    }
  };

  const totalPages = files.reduce((acc, f) => acc + f.pageCount, 0);
  const totalBytes = files.reduce((acc, f) => acc + f.size, 0);

  return (
    <section className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className={files.length > 0 ? 'mb-6' : 'mb-3 text-center max-w-2xl mx-auto pt-4 sm:pt-8'}>
        {files.length > 0 && (
          <p className="text-[13px] text-ink-muted">
            Browser tool · No server upload · Supports drag reorder
          </p>
        )}
        <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink mt-1">
          Merge PDF files
        </h1>
        <p className={`text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed ${files.length > 0 ? 'max-w-2xl' : 'mx-auto max-w-xl'}`}>
          Combine PDFs in the exact order you want—fast and private in your browser.
        </p>
      </div>

      <FileDropzone
        accept="application/pdf,.pdf"
        multiple
        label="Add PDF files to merge"
        hint="Drop two or more PDFs here. Drag rows below to reorder before merging."
        onFiles={handleAddFiles}
        onLoadSample={handleLoadSamples}
        sampleLabel="Load 2 sample PDFs"
        compact={files.length > 0}
        disabled={busy}
        error={error}
      />

      {files.length > 0 && (
        <div className="mt-6 bg-surface border border-line rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-muted">
            <span className="font-medium text-ink tabular-nums">
              {files.length} files · {totalPages} total pages · {formatBytes(totalBytes)}
            </span>
            <button
              type="button"
              onClick={() => {
                setFiles([]);
                setResult(null);
                setError(null);
              }}
              className="text-ink-muted hover:text-bad-text font-medium cursor-pointer"
            >
              Clear list
            </button>
          </div>

          <ul className="divide-y divide-line">
            {files.map((file, index) => (
              <li
                key={file.id}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) move(dragIndex, index);
                  setDragIndex(null);
                }}
                className={`px-4 sm:px-5 py-3 flex items-center justify-between gap-3 transition-colors ${
                  dragIndex === index ? 'bg-accent/10' : 'hover:bg-canvas'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs text-ink-subtle w-5 shrink-0 tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <FileText className="w-4 h-4 text-accent-text shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{file.name}</p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Move ${file.name} up`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${file.name} down`}
                    disabled={index === files.length - 1}
                    onClick={() => move(index, index + 1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => remove(file.id)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-bad-text hover:bg-bad/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="px-4 sm:px-5 py-4 bg-canvas border-t border-line flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <label className="block flex-1 max-w-sm">
              <span className="block text-xs font-medium text-ink-muted mb-1.5">
                Output filename
              </span>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg bg-surface border border-line-strong text-sm text-ink focus:outline-2 focus:outline-accent-text"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy || files.length < 2}
                onClick={handleMerge}
                className="min-h-[44px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover disabled:opacity-45 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {busy ? 'Merging PDFs...' : `Merge ${files.length} PDFs`}
              </button>
              {result && (
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([result.bytes as BlobPart], { type: 'application/pdf' }),
                      result.filename
                    )
                  }
                  className="min-h-[44px] px-5 rounded-lg bg-ok hover:bg-[#115a37] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download ({result.pageCount} pages · {formatBytes(result.bytes.byteLength)})
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
