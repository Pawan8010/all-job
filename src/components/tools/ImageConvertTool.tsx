import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Trash2 } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  detectImageMime,
  downloadBlob,
  formatBytes,
  hasPdfMagic,
  readFileAsUint8Array,
  sanitizeClientFilename,
  uid,
} from '../../lib/files';
import {
  createSamplePdf,
  imagesToPdf,
  inspectPdf,
  pdfToImages,
} from '../../lib/pdfEngine';
import type { LoadedPdfFile } from '../../types';

interface ImageItem {
  id: string;
  name: string;
  bytes: Uint8Array;
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  previewUrl: string;
}

export function ImageConvertTool({
  initialTab = 'img-to-pdf',
  initialFormat = 'png',
}: {
  initialTab?: 'img-to-pdf' | 'pdf-to-img';
  initialFormat?: 'png' | 'jpeg';
}) {
  const [tab, setTab] = useState<'img-to-pdf' | 'pdf-to-img'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Images -> PDF state
  const [images, setImages] = useState<ImageItem[]>([]);
  const imagesRef = useRef<ImageItem[]>([]);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  useEffect(() => {
    return () => {
      for (const item of imagesRef.current) URL.revokeObjectURL(item.previewUrl);
    };
  }, []);
  const [pageSize, setPageSize] = useState<'auto' | 'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [marginPt, setMarginPt] = useState(24);
  const [imgError, setImgError] = useState<string | null>(null);
  const [imgResult, setImgResult] = useState<{ bytes: Uint8Array; pageCount: number; filename: string } | null>(null);

  // PDF -> Images state
  const [pdfDoc, setPdfDoc] = useState<LoadedPdfFile | null>(null);
  const [rangeStr, setRangeStr] = useState('1-3');
  const [format, setFormat] = useState<'png' | 'jpeg'>(initialFormat);
  const [scale, setScale] = useState(1.5);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfResult, setPdfResult] = useState<{ blob: Blob; filename: string; count: number } | null>(null);

  useEffect(() => {
    setFormat(initialFormat);
  }, [initialFormat]);

  const [busy, setBusy] = useState(false);

  const handleAddImages = async (files: File[]) => {
    setImgError(null);
    setImgResult(null);
    const added: ImageItem[] = [];

    for (const file of files) {
      try {
        const bytes = await readFileAsUint8Array(file);
        const mime = detectImageMime(bytes);
        if (!mime) {
          setImgError(`"${file.name}" is not a valid PNG, JPEG, or WebP image.`);
          continue;
        }
        const previewUrl = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
        added.push({ id: uid('img'), name: file.name, bytes, mime, previewUrl });
      } catch {
        setImgError(`Could not read "${file.name}".`);
      }
    }

    if (added.length > 0) setImages((prev) => [...prev, ...added]);
  };

  const removeImage = (id: string) => {
    setImgResult(null);
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= images.length) return;
    setImgResult(null);
    setImages((prev) => {
      const next = prev.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const handleBuildPdf = async () => {
    if (images.length === 0) return;
    setBusy(true);
    setImgError(null);
    try {
      const out = await imagesToPdf(
        images.map((i) => ({ bytes: i.bytes, mime: i.mime, name: i.name })),
        { pageSize, orientation, marginPt }
      );
      setImgResult({
        ...out,
        filename: sanitizeClientFilename('amchipdf-images', 'pdf'),
      });
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Failed to build PDF.');
    } finally {
      setBusy(false);
    }
  };

  const loadPdfForImages = async (bytes: Uint8Array, name: string) => {
    setPdfError(null);
    setPdfResult(null);
    if (!hasPdfMagic(bytes)) {
      setPdfError(`"${name}" is not a valid PDF document.`);
      return;
    }
    setBusy(true);
    try {
      const meta = await inspectPdf(bytes);
      setPdfDoc({ id: 'img-pdf', name, size: bytes.byteLength, bytes, pageCount: meta.pageCount });
      setRangeStr(meta.pageCount > 1 ? `1-${meta.pageCount}` : '1');
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Could not inspect PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleRenderImages = async () => {
    if (!pdfDoc) return;
    setBusy(true);
    setPdfError(null);
    try {
      const out = await pdfToImages(pdfDoc.bytes, {
        rangeStr,
        format,
        scale,
        quality: 0.92,
        sourceName: pdfDoc.name,
      });
      setPdfResult(out);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Image export failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="text-center max-w-2xl mx-auto pt-3 sm:pt-6 mb-5">
        <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink">
          {tab === 'img-to-pdf' ? 'Images to PDF' : 'PDF to Images'}
        </h1>
        <p className="text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed mx-auto max-w-xl">
          {tab === 'img-to-pdf'
            ? 'Combine JPG, PNG, or WebP photos into a clean, print-ready PDF.'
            : 'Render PDF pages into crisp high-resolution PNG or JPEG images.'}
        </p>

        <div className="inline-flex p-1 rounded-[10px] bg-surface-muted border border-line mt-5">
          <button
            type="button"
            onClick={() => setTab('img-to-pdf')}
            className={`min-h-[38px] px-4 rounded-[8px] text-[13.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              tab === 'img-to-pdf'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Images to PDF
          </button>
          <button
            type="button"
            onClick={() => setTab('pdf-to-img')}
            className={`min-h-[38px] px-4 rounded-[8px] text-[13.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              tab === 'pdf-to-img'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            PDF to Images
          </button>
        </div>
      </div>

      {tab === 'img-to-pdf' ? (
        <>
          <FileDropzone
            accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
            multiple
            label="Add PNG, JPEG, or WebP images"
            hint="WebP images are automatically converted cleanly inside your browser before embedding."
            onFiles={handleAddImages}
            compact={images.length > 0}
            disabled={busy}
            error={imgError}
          />

          {images.length > 0 && (
            <div className="mt-6 bg-surface border border-line rounded-xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-line grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block">
                  <span className="block text-xs font-medium text-ink-muted mb-1.5">Page size</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(e.target.value as typeof pageSize);
                      setImgResult(null);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-line-strong bg-surface text-sm"
                  >
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="letter">US Letter (8.5 × 11 in)</option>
                    <option value="auto">Fit image dimensions</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-ink-muted mb-1.5">Orientation</span>
                  <select
                    value={orientation}
                    disabled={pageSize === 'auto'}
                    onChange={(e) => {
                      setOrientation(e.target.value as typeof orientation);
                      setImgResult(null);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-line-strong bg-surface text-sm disabled:opacity-45"
                  >
                    <option value="auto">Auto match image</option>
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-ink-muted mb-1.5">
                    Margin ({marginPt} pt)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={72}
                    step={4}
                    value={marginPt}
                    onChange={(e) => {
                      setMarginPt(Number(e.target.value));
                      setImgResult(null);
                    }}
                    className="w-full mt-2 accent-accent"
                  />
                </label>
              </div>

              <ul className="divide-y divide-line">
                {images.map((img, idx) => (
                  <li key={img.id} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={img.previewUrl}
                        alt={img.name}
                        className="w-11 h-11 rounded object-cover border border-line shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{img.name}</p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          {img.mime.replace('image/', '').toUpperCase()} · {formatBytes(img.bytes.byteLength)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Move ${img.name} up`}
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, idx - 1)}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${img.name} down`}
                        disabled={idx === images.length - 1}
                        onClick={() => moveImage(idx, idx + 1)}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${img.name}`}
                        onClick={() => removeImage(img.id)}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-bad-text hover:bg-bad/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="px-4 sm:px-5 py-4 bg-canvas border-t border-line flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleBuildPdf}
                  className="min-h-[44px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                >
                  {busy ? 'Creating PDF...' : `Create PDF (${images.length} images)`}
                </button>
                {imgResult && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        new Blob([imgResult.bytes as BlobPart], { type: 'application/pdf' }),
                        imgResult.filename
                      )
                    }
                    className="min-h-[44px] px-5 rounded-lg bg-ok hover:bg-[#115a37] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download PDF ({formatBytes(imgResult.bytes.byteLength)})
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <FileDropzone
            accept="application/pdf,.pdf"
            label={pdfDoc ? `Replace "${pdfDoc.name}"` : 'Select a PDF to convert to images'}
            hint={
              pdfDoc
                ? `${pdfDoc.pageCount} pages · ${formatBytes(pdfDoc.size)}`
                : 'Single selected page downloads directly; multiple pages bundle into a ZIP file.'
            }
            onFiles={async (files) => {
              const bytes = await readFileAsUint8Array(files[0]);
              await loadPdfForImages(bytes, files[0].name);
            }}
            onLoadSample={async () => {
              const bytes = await createSamplePdf('AmchiPDF Image Export Sample');
              await loadPdfForImages(bytes, 'amchipdf-sample.pdf');
            }}
            compact={Boolean(pdfDoc)}
            disabled={busy}
            error={pdfError}
          />

          {pdfDoc && (
            <div className="mt-6 bg-surface border border-line rounded-xl p-4 sm:p-5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                <label className="block">
                  <span className="block text-xs font-medium text-ink-muted mb-1.5">
                    Pages (1–{pdfDoc.pageCount})
                  </span>
                  <input
                    type="text"
                    value={rangeStr}
                    onChange={(e) => {
                      setRangeStr(e.target.value);
                      setPdfResult(null);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-line-strong font-mono text-sm"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-ink-muted mb-1.5">Format</span>
                  <select
                    value={format}
                    onChange={(e) => {
                      setFormat(e.target.value as 'png' | 'jpeg');
                      setPdfResult(null);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-line-strong bg-surface text-sm"
                  >
                    <option value="png">PNG (lossless)</option>
                    <option value="jpeg">JPEG (smaller file)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-ink-muted mb-1.5">Resolution</span>
                  <select
                    value={String(scale)}
                    onChange={(e) => {
                      setScale(Number(e.target.value));
                      setPdfResult(null);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-line-strong bg-surface text-sm"
                  >
                    <option value="1">1x (72 DPI preview)</option>
                    <option value="1.5">1.5x (108 DPI balanced)</option>
                    <option value="2">2x (144 DPI crisp)</option>
                  </select>
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRenderImages}
                  className="min-h-[44px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                >
                  {busy ? 'Rendering...' : 'Render images'}
                </button>
              </div>

              {pdfResult && (
                <div className="mt-5 pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-sm text-ink">
                    <span className="font-semibold text-ok-text">Export ready:</span>{' '}
                    {pdfResult.count} {pdfResult.count === 1 ? 'image' : 'images'} ·{' '}
                    {formatBytes(pdfResult.blob.size)}
                  </p>
                  <button
                    type="button"
                    onClick={() => downloadBlob(pdfResult.blob, pdfResult.filename)}
                    className="min-h-[44px] px-5 rounded-lg bg-ok hover:bg-[#115a37] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download {pdfResult.filename}
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
