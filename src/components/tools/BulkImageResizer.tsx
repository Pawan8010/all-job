import { useEffect, useRef, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { ToolIconBadge } from '../ToolIconBadge';
import {
  outputName,
  planResize,
  readImageSize,
  resizeImageFile,
  type BulkFormat,
  type BulkMode,
  type BulkSettings,
  type BulkUnit,
} from '../../lib/bulkResize';
import { downloadBlob, formatBytes, uid } from '../../lib/files';
import { createSampleImageFile } from '../../lib/imageEngine';

const MAX_IMAGES = 50;
const SUPPORTED = /\.(jpe?g|png|gif|bmp|webp)$/i;

interface Item {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
  result?: { blob: Blob; name: string; width: number; height: number };
  error?: string;
}

const UNITS: Array<[BulkUnit, string]> = [
  ['percent', 'Percent'],
  ['px', 'Pixels'],
  ['cm', 'Centimetres'],
  ['in', 'Inches'],
];
const MODES: Array<[BulkMode, string, string]> = [
  ['fit', 'Fit', 'Shows the whole picture and fills any gap with the background.'],
  ['crop', 'Crop', 'Fills the size exactly and trims the edges that stick out.'],
  ['stretch', 'Stretch', 'Forces the exact size, which can distort the picture.'],
];
const FORMATS: Array<[BulkFormat, string]> = [
  ['jpg', 'JPG'],
  ['png', 'PNG'],
  ['gif', 'GIF'],
  ['webp', 'WebP'],
];

const fieldClass =
  'w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink font-semibold tabular-nums';

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<readonly [T, string, ...string[]]>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <span className="block text-[12px] font-semibold text-ink-muted mb-1.5">{label}</span>
      <div className="grid grid-flow-col auto-cols-fr gap-1.5">
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className={`min-h-[38px] px-1 rounded-[var(--radius-xs)] text-[12px] font-semibold border cursor-pointer ${
              value === id
                ? 'bg-amchi-image text-on-accent border-amchi-image'
                : 'bg-surface-raised text-ink-muted border-line hover:border-line-strong'
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BulkImageResizer() {
  const [items, setItems] = useState<Item[]>([]);
  const [unit, setUnit] = useState<BulkUnit>('percent');
  const [width, setWidth] = useState('50');
  const [height, setHeight] = useState('');
  const [dpi, setDpi] = useState('72');
  const [mode, setMode] = useState<BulkMode>('fit');
  const [format, setFormat] = useState<BulkFormat>('jpg');
  const [quality, setQuality] = useState(90);
  const [background, setBackground] = useState('#ffffff');
  const [transparent, setTransparent] = useState(true);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => () => itemsRef.current.forEach((item) => URL.revokeObjectURL(item.url)), []);

  const busy = progress !== null;
  const canBeTransparent = format !== 'jpg';
  const number = (text: string) => (text.trim() === '' ? null : Number(text));
  const settings: BulkSettings = {
    unit,
    width: number(width),
    height: number(height),
    dpi: Number(dpi),
    mode,
    format,
    quality,
    background: canBeTransparent && transparent ? null : background,
  };

  // Results belong to the settings that made them, so any change clears them.
  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setError(null);
    setItems((prev) => prev.map(({ result: _result, error: _error, ...item }) => item));
  };

  const changeUnit = (next: BulkUnit) => {
    change(setUnit)(next);
    const defaults: Record<BulkUnit, [string, string]> = {
      percent: ['50', ''],
      px: ['1280', ''],
      cm: ['10', ''],
      in: ['4', ''],
    };
    setWidth(defaults[next][0]);
    setHeight(defaults[next][1]);
    if (next === 'cm' || next === 'in') setDpi('300');
  };

  const addFiles = async (files: File[]) => {
    const problems: string[] = [];
    const room = MAX_IMAGES - itemsRef.current.length;
    if (files.length > room) problems.push(`Only ${MAX_IMAGES} images can be resized at once, so some were left out.`);
    setError(null);
    setProgress('Reading images…');
    const added: Item[] = [];
    for (const file of files.slice(0, Math.max(0, room))) {
      try {
        if (!SUPPORTED.test(file.name) && !/^image\/(jpeg|png|gif|bmp|webp)$/.test(file.type)) {
          throw new Error('Use a JPG, PNG, GIF, BMP or WebP image.');
        }
        added.push({ id: uid('img'), file, url: URL.createObjectURL(file), ...(await readImageSize(file)) });
      } catch (err) {
        problems.push(`${file.name}: ${err instanceof Error ? err.message : 'could not be opened.'}`);
      }
    }
    setItems((prev) => [...prev, ...added]);
    setProgress(null);
    if (problems.length > 0) setError(problems.join(' '));
  };

  const remove = (id: string) => {
    setItems((prev) => {
      const gone = prev.find((item) => item.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      return prev.filter((item) => item.id !== id);
    });
  };

  const resizeAll = async () => {
    setError(null);
    const used = new Set<string>();
    const done: Item[] = [];
    for (const [i, { result: _result, error: _error, ...item }] of items.entries()) {
      setProgress(`Resizing ${i + 1} of ${items.length}…`);
      try {
        const out = await resizeImageFile(item.file, settings);
        done.push({ ...item, result: { ...out, name: outputName(item.file.name, format, used) } });
      } catch (err) {
        done.push({ ...item, error: err instanceof Error ? err.message : 'Could not resize this image.' });
      }
    }
    setItems(done);
    setProgress(null);
  };

  const finished = items.filter((item) => item.result);

  const downloadAll = async () => {
    if (finished.length === 1) {
      downloadBlob(finished[0].result!.blob, finished[0].result!.name);
      return;
    }
    setProgress('Preparing ZIP…');
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      for (const { result } of finished) zip.file(result!.name, result!.blob);
      // Images are already compressed, so storing them is faster with no size penalty.
      downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'STORE' }), 'amchipdf-resized-images.zip');
    } catch {
      setError('Could not prepare the ZIP. Download the images one at a time.');
    } finally {
      setProgress(null);
    }
  };

  const sizePreview = (item: Item): string => {
    try {
      const plan = planResize(item.width, item.height, settings);
      return `${plan.width} × ${plan.height} px`;
    } catch (err) {
      return err instanceof Error ? err.message : '';
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6 flex items-center gap-4">
        <ToolIconBadge toolId="bulk-image-resizer" product="image" size="lg" />
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">Bulk Image Resizer</h1>
          <p className="text-[15px] text-ink-muted mt-1">
            Resize up to {MAX_IMAGES} images at once and change their format. Your images never leave your device.
          </p>
        </div>
      </div>

      <FileDropzone
        multiple
        accept="image/jpeg,image/png,image/gif,image/bmp,image/webp,.jpg,.jpeg,.png,.gif,.bmp,.webp"
        label={items.length > 0 ? 'Add more images' : 'Select or drop images'}
        hint="JPG, PNG, GIF, BMP or WebP. Animated GIFs are saved as a still picture."
        onFiles={(files) => void addFiles(files)}
        onLoadSample={() => void createSampleImageFile().then((file) => addFiles([file]))}
        sampleLabel="Load sample photo"
        compact={items.length > 0}
        disabled={busy}
        error={error}
      />

      {items.length > 0 && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <fieldset disabled={busy} className="lg:col-span-5 min-w-0 p-5 rounded-xl border border-line bg-surface space-y-4">
            <Choices label="Units" options={UNITS} value={unit} onChange={changeUnit} />

            <div className="grid grid-cols-3 gap-2">
              {([
                ['Width', width, setWidth, 'Auto'],
                ['Height', height, setHeight, 'Auto'],
                ['DPI', dpi, setDpi, '72'],
              ] as const).map(([label, value, set, placeholder]) => (
                <label key={label} className="text-[12px]">
                  <span className="block font-semibold text-ink-muted mb-1">{label}</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={value}
                    placeholder={placeholder}
                    onChange={(e) => change(set)(e.target.value)}
                    className={fieldClass}
                  />
                </label>
              ))}
            </div>
            <p className="text-[12px] text-ink-muted">
              Leave width or height empty to keep each picture&apos;s proportions. DPI sets the print size and is saved in JPG
              and PNG files.
            </p>

            <div>
              <Choices label="If the shape is different" options={MODES} value={mode} onChange={change(setMode)} />
              <p className="text-[12px] text-ink-muted mt-1.5">{MODES.find(([id]) => id === mode)![2]}</p>
            </div>

            <Choices label="Format" options={FORMATS} value={format} onChange={change(setFormat)} />

            {(format === 'jpg' || format === 'webp') && (
              <label className="block text-[12px]">
                <span className="flex justify-between font-semibold text-ink-muted mb-1 tabular-nums">
                  <span>Quality</span>
                  <span>{quality}%</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={quality}
                  onChange={(e) => change(setQuality)(Number(e.target.value))}
                  className="w-full accent-[var(--icon-purple)]"
                />
              </label>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] font-semibold text-ink">
              {canBeTransparent && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transparent}
                    onChange={(e) => change(setTransparent)(e.target.checked)}
                    className="w-4 h-4 accent-[var(--icon-purple)]"
                  />
                  Transparent background
                </label>
              )}
              {!(canBeTransparent && transparent) && (
                <label className="flex items-center gap-2 cursor-pointer">
                  Background colour
                  <input
                    type="color"
                    value={background}
                    onChange={(e) => change(setBackground)(e.target.value)}
                    className="w-10 h-8 rounded border border-line bg-surface-raised cursor-pointer"
                  />
                </label>
              )}
            </div>

            <button
              type="button"
              onClick={() => void resizeAll()}
              className="w-full min-h-[46px] rounded-[var(--radius-sm)] bg-amchi-image text-on-accent font-semibold cursor-pointer disabled:opacity-60"
            >
              {progress ?? (items.length === 1 ? 'Resize image' : `Resize ${items.length} images`)}
            </button>
          </fieldset>

          <section aria-label="Images" className="lg:col-span-7 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3 min-h-[42px]">
              <p role="status" className="text-sm font-semibold text-ink">
                {finished.length > 0 ? `${finished.length} of ${items.length} resized` : `${items.length} selected`}
              </p>
              {finished.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void downloadAll()}
                  className="min-h-[42px] px-4 rounded-[var(--radius-sm)] bg-amchi-image text-on-accent text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-4 h-4" />
                  {finished.length === 1 ? 'Download image' : 'Download all (ZIP)'}
                </button>
              )}
            </div>
            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 p-2.5 rounded-xl border border-line bg-surface">
                  <img src={item.url} alt="" className="w-14 h-14 rounded-lg object-contain bg-surface-muted shrink-0" />
                  <div className="min-w-0 flex-1 text-[12.5px] text-ink-muted tabular-nums">
                    <p className="text-sm font-semibold text-ink truncate">{item.file.name}</p>
                    <p>
                      {item.width} × {item.height} px · {formatBytes(item.file.size)}
                    </p>
                    {item.error ? (
                      <p className="text-bad-text font-semibold">{item.error}</p>
                    ) : item.result ? (
                      <p className="text-ink font-semibold">
                        → {item.result.width} × {item.result.height} px · {formatBytes(item.result.blob.size)}
                      </p>
                    ) : (
                      <p>→ {sizePreview(item)}</p>
                    )}
                  </div>
                  {item.result && (
                    <button
                      type="button"
                      aria-label={`Download ${item.result.name}`}
                      onClick={() => downloadBlob(item.result!.blob, item.result!.name)}
                      className="w-11 h-11 shrink-0 rounded-lg border border-line inline-flex items-center justify-center text-ink hover:border-line-strong cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Remove ${item.file.name}`}
                    onClick={() => remove(item.id)}
                    className="w-11 h-11 shrink-0 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
