import { SiteLink } from '../SiteLink';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Crop,
  Download,
  FlipHorizontal,
  FlipVertical,
  Gauge,
  IdCard,
  Image as ImageIcon,
  ImageDown,
  Link2,
  Maximize2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Stamp,
  Unlink2,
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { ToolIconBadge } from '../ToolIconBadge';
import { downloadBlob, formatBytes, sanitizeClientFilename } from '../../lib/files';
import {
  IMAGE_RESIZE_PRESETS,
  KB_TARGET_PRESETS,
  PASSPORT_PRESETS,
  buildPassportPhoto,
  compressImageToTargetKb,
  computeAspectFitSize,
  computeSavingsPercent,
  convertPhysicalToPixels,
  convertPixelsToPhysical,
  createSampleImageFile,
  formatBase64Output,
  inferImageMimeFromFile,
  mimeToExtension,
  processAdvancedImage,
  type ImageOutputMime,
  type PhysicalUnit,
  type WatermarkPosition,
} from '../../lib/imageEngine';
import { useVariant } from './VariantContext';

export type ImgToolId =
  | 'image-compressor'
  | 'compress-image-to-kb'
  | 'image-resizer'
  | 'crop-image'
  | 'rotate-flip-image'
  | 'watermark-image'
  | 'passport-photo-maker'
  | 'image-to-base64'
  | 'jpg-to-png'
  | 'png-to-jpg'
  | 'webp-converter';

interface ToolMeta {
  title: string;
  eyebrow: string;
  description: string;
  shortLabel: string;
}

const IMAGE_TOOL_META: Record<ImgToolId, ToolMeta> = {
  'compress-image-to-kb': {
    title: 'Compress Image to KB',
    eyebrow: 'AmchiImage · Exact KB target · Exam, visa & job portals',
    description:
      'Shrink any JPG, PNG, or WebP photo down to an exact file size like 20 KB, 50 KB, 100 KB, or 200 KB privately in your browser.',
    shortLabel: 'Compress to KB',
  },
  'image-resizer': {
    title: 'Image Resizer',
    eyebrow: 'AmchiImage · px, cm, mm, in & % · Optional KB cap',
    description:
      'Resize images by pixels, percentage, or print units with DPI, aspect ratio lock, passport/social presets, and optional max KB target.',
    shortLabel: 'Resize',
  },
  'image-compressor': {
    title: 'Image Compressor',
    eyebrow: 'AmchiImage · Quality % or KB target · Live comparison',
    description:
      'Compress JPG, PNG, and WebP photos locally with real before/after byte savings, format conversion, and target KB mode.',
    shortLabel: 'Compress',
  },
  'crop-image': {
    title: 'Crop Image',
    eyebrow: 'AmchiImage · Drag box · Aspect presets · Exact pixels',
    description:
      'Crop photos cleanly using an interactive drag box with Free, 1:1, 4:3, 16:9, 3:4, and Passport 35×45 aspect ratios.',
    shortLabel: 'Crop',
  },
  'rotate-flip-image': {
    title: 'Rotate, Flip & Filters',
    eyebrow: 'AmchiImage · Rotate 90° · Flip · Color adjustments',
    description:
      'Rotate, mirror flip, convert to black-and-white, and fine-tune brightness, contrast, saturation, sepia, or blur with instant preview.',
    shortLabel: 'Edit & Filters',
  },
  'watermark-image': {
    title: 'Watermark Image',
    eyebrow: 'AmchiImage · Text overlay · Position grid · Tiled repeat',
    description:
      'Protect photos, portfolios, and ID scans with custom text watermarks, opacity, angle, color, 9-point placement, or repeating tile mode.',
    shortLabel: 'Watermark',
  },
  'passport-photo-maker': {
    title: 'Passport & ID Photo Maker',
    eyebrow: 'AmchiImage · 35×45 mm & 2×2 in · Single or 4×6 sheet',
    description:
      'Create passport, visa, or exam ID photos for India, US, UK, EU, and Japan with custom background color, target KB limit, and printable 4×6 sheets.',
    shortLabel: 'Passport Photo',
  },
  'image-to-base64': {
    title: 'Image to Base64',
    eyebrow: 'AmchiImage · Data URI · HTML <img> · CSS url()',
    description:
      'Convert any PNG, JPG, or WebP image into a copy-ready Base64 Data URI, raw string, HTML image tag, or CSS background snippet.',
    shortLabel: 'Base64',
  },
  'jpg-to-png': {
    title: 'JPG to PNG',
    eyebrow: 'AmchiImage · Lossless PNG export · Browser-only',
    description:
      'Convert JPEG photos into crisp lossless PNG files with live preview, optional resize, and instant download.',
    shortLabel: 'JPG → PNG',
  },
  'png-to-jpg': {
    title: 'PNG to JPG',
    eyebrow: 'AmchiImage · Compact JPG · Custom background fill',
    description:
      'Convert transparent PNG graphics into compact JPG files with selectable background color, quality slider, and optional KB cap.',
    shortLabel: 'PNG → JPG',
  },
  'webp-converter': {
    title: 'WebP Converter',
    eyebrow: 'AmchiImage · WebP ↔ JPG / PNG · Quality or KB target',
    description:
      'Convert modern WebP images to JPG/PNG or optimize photos into compact WebP files with target KB size support.',
    shortLabel: 'WebP',
  },
};

const QUICK_TABS: ImgToolId[] = [
  'compress-image-to-kb',
  'image-resizer',
  'image-compressor',
  'crop-image',
  'rotate-flip-image',
  'watermark-image',
  'passport-photo-maker',
  'image-to-base64',
  'jpg-to-png',
  'png-to-jpg',
  'webp-converter',
];

const WATERMARK_POSITIONS: Array<{ id: WatermarkPosition; label: string }> = [
  { id: 'top-left', label: 'TL' },
  { id: 'top-center', label: 'TC' },
  { id: 'top-right', label: 'TR' },
  { id: 'center-left', label: 'CL' },
  { id: 'center', label: 'C' },
  { id: 'center-right', label: 'CR' },
  { id: 'bottom-left', label: 'BL' },
  { id: 'bottom-center', label: 'BC' },
  { id: 'bottom-right', label: 'BR' },
];

const CROP_RATIOS: Array<{ id: string; label: string; ratio: number | null }> = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: 'passport', label: '35×45', ratio: 35 / 45 },
];

interface ProcessedOutput {
  blob: Blob;
  url: string;
  filename: string;
  width: number;
  height: number;
  format: ImageOutputMime;
  hitTargetKb?: boolean;
  note?: string;
}

export function ImageSuiteTools({
  toolId,
  onNavigate,
}: {
  toolId: ImgToolId;
  onNavigate?: (path: string) => void;
}) {
  const variant = useVariant();
  const meta = { ...IMAGE_TOOL_META[toolId], ...(variant && { title: variant.title, description: variant.description }) };

  const [file, setFile] = useState<File | null>(null);
  const [origUrl, setOrigUrl] = useState<string>('');
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessedOutput | null>(null);

  // Format & compression state
  const [compressMode, setCompressMode] = useState<'kb' | 'quality'>(
    toolId === 'compress-image-to-kb' ? 'kb' : 'quality'
  );
  const [quality, setQuality] = useState(0.75);
  const [targetKb, setTargetKb] = useState<number>(variant?.preset.kb ?? (toolId === 'compress-image-to-kb' ? 50 : 100));
  const [enableKbCap, setEnableKbCap] = useState(false);
  const [formatChoice, setFormatChoice] = useState<ImageOutputMime>(
    toolId === 'jpg-to-png'
      ? 'image/png'
      : toolId === 'png-to-jpg' || toolId === 'compress-image-to-kb'
      ? 'image/jpeg'
      : toolId === 'webp-converter'
      ? 'image/webp'
      : 'image/jpeg'
  );
  const [bgHex, setBgHex] = useState('#ffffff');

  // Resizer state
  const [unit, setUnit] = useState<PhysicalUnit>('px');
  const [dpi, setDpi] = useState(300);
  const [widthPx, setWidthPx] = useState(800);
  const [heightPx, setHeightPx] = useState(600);
  const [lockAspect, setLockAspect] = useState(true);
  const [scalePct, setScalePct] = useState(100);

  // Crop state (normalized 0..1)
  const [cropRect, setCropRect] = useState({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  const [cropRatioId, setCropRatioId] = useState<string>('free');
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    active: boolean;
  }>({ startX: 0, startY: 0, active: false });

  // Rotate / Flip / Filter state
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [blurPx, setBlurPx] = useState(0);

  // Watermark state
  const [wmText, setWmText] = useState('© AmchiPDF');
  const [wmColor, setWmColor] = useState('#ffffff');
  const [wmOpacity, setWmOpacity] = useState(0.55);
  const [wmSize, setWmSize] = useState(42);
  const [wmAngle, setWmAngle] = useState(-25);
  const [wmPos, setWmPos] = useState<WatermarkPosition>('bottom-right');
  const [wmTiled, setWmTiled] = useState(false);

  // Passport Photo state
  const [passportId, setPassportId] = useState(variant?.preset.passport ?? 'india');
  const [passportMode, setPassportMode] = useState<'single' | 'sheet4x6'>('single');
  const [passportBg, setPassportBg] = useState('#ffffff');
  const [passportZoom, setPassportZoom] = useState(1);
  const [passportOffsetY, setPassportOffsetY] = useState(0);
  const [passportUseKb, setPassportUseKb] = useState(true);
  const [passportKb, setPassportKb] = useState(50);

  // Base64 state
  const [base64DataUrl, setBase64DataUrl] = useState('');
  const [base64Format, setBase64Format] = useState<'dataurl' | 'raw' | 'html' | 'css'>('dataurl');
  const [copied, setCopied] = useState(false);

  // Track object URLs for clean unmount revocation
  const origUrlRef = useRef('');
  const resultUrlRef = useRef('');
  useEffect(() => {
    origUrlRef.current = origUrl;
  }, [origUrl]);
  useEffect(() => {
    resultUrlRef.current = result?.url || '';
  }, [result]);
  useEffect(() => {
    return () => {
      if (origUrlRef.current) URL.revokeObjectURL(origUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const clearResult = () => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = '';
    }
    setResult(null);
  };

  const setNewResult = (next: Omit<ProcessedOutput, 'url'>) => {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    const url = URL.createObjectURL(next.blob);
    resultUrlRef.current = url;
    setResult({ ...next, url });
  };

  const activePassport = useMemo(
    () => PASSPORT_PRESETS.find((p) => p.id === passportId) || PASSPORT_PRESETS[0],
    [passportId]
  );

  const loadImageFile = async (nextFile: File) => {
    setError(null);
    clearResult();
    setBase64DataUrl('');
    try {
      const bmp = await createImageBitmap(nextFile);
      const w = bmp.width;
      const h = bmp.height;
      bmp.close();

      if (origUrlRef.current) URL.revokeObjectURL(origUrlRef.current);
      const nextUrl = URL.createObjectURL(nextFile);
      origUrlRef.current = nextUrl;

      setFile(nextFile);
      setOrigUrl(nextUrl);
      setOrigW(w);
      setOrigH(h);
      setWidthPx(w);
      setHeightPx(h);
      setScalePct(100);
      setCropRect({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
      setRotateDeg(0);
      setFlipX(false);
      setFlipY(false);

      if (toolId === 'image-compressor') {
        const inferred = inferImageMimeFromFile(nextFile);
        setFormatChoice(inferred);
      }

      if (toolId === 'image-to-base64') {
        const reader = new FileReader();
        reader.onload = () => setBase64DataUrl(String(reader.result || ''));
        reader.onerror = () => setError('Could not read file as Base64.');
        reader.readAsDataURL(nextFile);
      }
    } catch {
      setError('Could not decode this image. Please upload a valid JPG, PNG, or WebP file.');
    }
  };

  const handleLoadSample = async () => {
    setBusy(true);
    setError(null);
    try {
      const sample = await createSampleImageFile('amchipdf-sample-photo.png');
      await loadImageFile(sample);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create sample image.');
    } finally {
      setBusy(false);
    }
  };

  const handleWidthInput = (raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val <= 0) return;
    const px = convertPhysicalToPixels(val, unit, dpi);
    if (lockAspect && origW > 0 && origH > 0) {
      const fitted = computeAspectFitSize(origW, origH, 'width', px);
      setWidthPx(fitted.width);
      setHeightPx(fitted.height);
      setScalePct(Math.round((fitted.width / origW) * 100));
    } else {
      setWidthPx(Math.min(8000, px));
      if (origW > 0) setScalePct(Math.round((px / origW) * 100));
    }
  };

  const handleHeightInput = (raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val <= 0) return;
    const px = convertPhysicalToPixels(val, unit, dpi);
    if (lockAspect && origW > 0 && origH > 0) {
      const fitted = computeAspectFitSize(origW, origH, 'height', px);
      setWidthPx(fitted.width);
      setHeightPx(fitted.height);
      setScalePct(Math.round((fitted.width / origW) * 100));
    } else {
      setHeightPx(Math.min(8000, px));
    }
  };

  const handleScaleChange = (pct: number) => {
    setScalePct(pct);
    if (origW > 0 && origH > 0) {
      setWidthPx(Math.max(1, Math.min(8000, Math.round((origW * pct) / 100))));
      setHeightPx(Math.max(1, Math.min(8000, Math.round((origH * pct) / 100))));
    }
  };

  const applyPreset = (wPx: number, hPx: number, recKb?: number) => {
    setUnit('px');
    setWidthPx(wPx);
    setHeightPx(hPx);
    if (origW > 0) setScalePct(Math.round((wPx / origW) * 100));
    if (recKb) {
      setTargetKb(recKb);
      setEnableKbCap(true);
    }
    clearResult();
  };

  const applyCropRatio = (ratioId: string, ratio: number | null) => {
    setCropRatioId(ratioId);
    if (!ratio || !origW || !origH) return;
    const imgRatio = origW / origH;
    if (imgRatio > ratio) {
      const w = (ratio / imgRatio) * 0.88;
      setCropRect({ x: (1 - w) / 2, y: 0.06, w, h: 0.88 });
    } else {
      const h = (imgRatio / ratio) * 0.88;
      setCropRect({ x: 0.06, y: (1 - h) / 2, w: 0.88, h });
    }
  };

  const handleProcess = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    clearResult();

    try {
      const stem = file.name.replace(/\.[a-z0-9]{1,6}$/i, '');

      if (toolId === 'compress-image-to-kb' || (toolId === 'image-compressor' && compressMode === 'kb')) {
        const res = await compressImageToTargetKb(file, {
          targetKb,
          format: formatChoice === 'image/png' ? 'image/jpeg' : formatChoice,
          backgroundHex: bgHex,
          allowDownscale: true,
        });
        const ext = mimeToExtension(res.format);
        setNewResult({
          blob: res.blob,
          filename: sanitizeClientFilename(`${stem}-${targetKb}kb`, ext),
          width: res.width,
          height: res.height,
          format: res.format,
          hitTargetKb: res.hitTarget,
          note: res.hitTarget
            ? `Hit target ≤ ${targetKb} KB at ${Math.round(res.qualityUsed * 100)}% quality${res.scaledDown ? ' (resized to fit)' : ''}.`
            : `Closest possible size at minimum compression (${formatBytes(res.blob.size)}). Try a smaller dimension or WebP.`,
        });
        return;
      }

      if (toolId === 'passport-photo-maker') {
        const res = await buildPassportPhoto(file, {
          preset: activePassport,
          backgroundHex: passportBg,
          mode: passportMode,
          targetKb: passportUseKb && passportMode === 'single' ? passportKb : undefined,
          zoom: passportZoom,
          offsetY: passportOffsetY,
        });
        setNewResult({
          blob: res.blob,
          filename: sanitizeClientFilename(
            `${stem}-${activePassport.id}-${passportMode === 'sheet4x6' ? 'sheet-4x6' : 'id-photo'}`,
            'jpg'
          ),
          width: res.width,
          height: res.height,
          format: 'image/jpeg',
          hitTargetKb: res.hitTargetKb,
          note:
            passportMode === 'sheet4x6'
              ? `Ready to print: ${res.copies} photos arranged on a 4×6 in (300 DPI) sheet with cutting guides.`
              : `${activePassport.widthMm}×${activePassport.heightMm} mm ID photo ready${res.hitTargetKb ? ` (≤ ${passportKb} KB)` : ''}.`,
        });
        return;
      }

      const effectiveMime: ImageOutputMime =
        toolId === 'jpg-to-png'
          ? 'image/png'
          : toolId === 'png-to-jpg'
          ? 'image/jpeg'
          : formatChoice;

      const useKbCap =
        (toolId === 'image-resizer' && enableKbCap) ||
        (toolId === 'png-to-jpg' && enableKbCap) ||
        (toolId === 'webp-converter' && enableKbCap);

      const res = await processAdvancedImage(file, {
        outputFormat: effectiveMime,
        quality: effectiveMime === 'image/png' ? 1 : quality,
        targetWidth: toolId === 'image-resizer' ? widthPx : undefined,
        targetHeight: toolId === 'image-resizer' ? heightPx : undefined,
        crop: toolId === 'crop-image' ? cropRect : undefined,
        rotateDeg: toolId === 'rotate-flip-image' ? rotateDeg : 0,
        flipX: toolId === 'rotate-flip-image' ? flipX : false,
        flipY: toolId === 'rotate-flip-image' ? flipY : false,
        brightness: toolId === 'rotate-flip-image' ? brightness : 100,
        contrast: toolId === 'rotate-flip-image' ? contrast : 100,
        saturation: toolId === 'rotate-flip-image' ? saturation : 100,
        grayscale: toolId === 'rotate-flip-image' ? grayscale : 0,
        sepia: toolId === 'rotate-flip-image' ? sepia : 0,
        blurPx: toolId === 'rotate-flip-image' ? blurPx : 0,
        backgroundHex: bgHex,
        watermark:
          toolId === 'watermark-image'
            ? {
                text: wmText,
                colorHex: wmColor,
                opacity: wmOpacity,
                fontSize: wmSize,
                angleDeg: wmAngle,
                position: wmPos,
                tiled: wmTiled,
              }
            : undefined,
        maxSizeKb: useKbCap ? targetKb : undefined,
      });

      const ext = mimeToExtension(res.actualFormat);
      const suffix =
        toolId === 'image-resizer'
          ? `${res.width}x${res.height}`
          : toolId === 'crop-image'
          ? 'cropped'
          : toolId === 'rotate-flip-image'
          ? 'edited'
          : toolId === 'watermark-image'
          ? 'watermarked'
          : 'converted';

      setNewResult({
        blob: res.blob,
        filename: sanitizeClientFilename(`${stem}-${suffix}`, ext),
        width: res.width,
        height: res.height,
        format: res.actualFormat,
        hitTargetKb: res.hitTargetKb,
        note: useKbCap
          ? res.hitTargetKb
            ? `Saved under ${targetKb} KB target (${formatBytes(res.blob.size)}).`
            : `Smallest size reached at ${formatBytes(res.blob.size)}.`
          : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image processing failed.');
    } finally {
      setBusy(false);
    }
  };

  const resetFilters = () => {
    setRotateDeg(0);
    setFlipX(false);
    setFlipY(false);
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setGrayscale(0);
    setSepia(0);
    setBlurPx(0);
    clearResult();
  };

  const base64Output = useMemo(
    () => (base64DataUrl ? formatBase64Output(base64DataUrl, base64Format, file?.name || 'Image') : ''),
    [base64DataUrl, base64Format, file]
  );

  const savingsPct = file && result ? computeSavingsPercent(file.size, result.blob.size) : 0;

  const displayWidth = convertPixelsToPhysical(widthPx, unit, dpi);
  const displayHeight = convertPixelsToPhysical(heightPx, unit, dpi);

  const previewFilterStyle =
    toolId === 'rotate-flip-image'
      ? {
          transform: `rotate(${rotateDeg}deg) scaleX(${flipX ? -1 : 1}) scaleY(${flipY ? -1 : 1})`,
          filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) sepia(${sepia}%) blur(${blurPx}px)`,
        }
      : undefined;

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Unified AmchiImage Tool Header */}
      <div className={file ? 'mb-5' : 'mb-5 text-center max-w-2xl mx-auto pt-2 sm:pt-5'}>
        <div className={`flex flex-wrap items-center gap-3 ${file ? '' : 'justify-center'}`}>
          <ToolIconBadge toolId={toolId} product="image" size="md" />
          <div className={file ? 'min-w-0' : 'text-center sm:text-left'}>
            {file && <p className="text-[12.5px] text-amchi-image-text font-semibold">{meta.eyebrow}</p>}
            <h1 className="font-display text-3xl sm:text-[40px] font-bold tracking-[-0.028em] leading-[1.1] text-ink">
              {meta.title}
            </h1>
          </div>
        </div>
        <p className={`text-[15px] sm:text-[16px] text-ink-muted mt-2.5 leading-relaxed ${file ? 'max-w-3xl' : 'mx-auto max-w-xl'}`}>
          {meta.description}
        </p>
      </div>

      {/* Quick Image Studio Tab Strip */}
      {onNavigate && (
        <nav
          aria-label="Image Studio tools"
          className={`flex gap-1.5 overflow-x-auto pb-2 mb-4 -mx-1 px-1 ${file ? '' : 'justify-start sm:justify-center'}`}
        >
          {QUICK_TABS.map((id) => {
            const active = id === toolId;
            return (
              <SiteLink to={`/${id}`} onNavigate={onNavigate}
                key={id}
                className={`shrink-0 min-h-[34px] px-3 rounded-[var(--radius-sm)] text-[12.5px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amchi-image text-on-accent border-amchi-image'
                    : 'bg-surface text-ink-muted border-line hover:border-line-strong hover:text-ink'
                }`}
              >
                {IMAGE_TOOL_META[id].shortLabel}
              </SiteLink>
            );
          })}
        </nav>
      )}

      {/* Upload Dropzone with Sample Photo Support */}
      <FileDropzone
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,.png,.jpg,.jpeg,.webp,.gif,.bmp"
        label={file ? `Replace "${file.name}"` : 'Select or drop an image (JPG, PNG, WebP, GIF, or BMP)'}
        hint={
          file
            ? `${origW} × ${origH} px · ${formatBytes(file.size)} · Runs 100% locally in your browser`
            : 'Runs 100% locally on your device — zero uploads, instant KB resizing & export.'
        }
        onFiles={(files) => {
          if (files[0]) void loadImageFile(files[0]);
        }}
        onLoadSample={() => void handleLoadSample()}
        sampleLabel="Load sample photo"
        compact={Boolean(file)}
        disabled={busy}
        error={error}
      />

      {file && toolId === 'image-to-base64' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-surface border border-line rounded-[var(--radius-xs)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold uppercase tracking-wider text-ink-subtle">
                Source Preview
              </span>
              <span className="text-[12px] text-ink-muted tabular-nums">
                {origW} × {origH} · {formatBytes(file.size)}
              </span>
            </div>
            <div className="rounded-[var(--radius-xs)] border border-line bg-surface-raised p-3 flex items-center justify-center min-h-[220px]">
              <img src={origUrl} alt={file.name} className="max-h-[260px] w-auto object-contain rounded-[4px]" />
            </div>
            <div className="space-y-2">
              <span className="block text-[12px] font-semibold text-ink-muted">Output format</span>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  ['dataurl', 'Data URI'],
                  ['raw', 'Raw Base64'],
                  ['html', 'HTML <img>'],
                  ['css', 'CSS url()'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBase64Format(id)}
                    className={`min-h-[36px] px-3 rounded-[var(--radius-xs)] text-[12.5px] font-semibold border cursor-pointer ${
                      base64Format === id
                        ? 'bg-amchi-image text-on-accent border-amchi-image'
                        : 'bg-surface-raised text-ink-muted border-line hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface border border-line rounded-[var(--radius-xs)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-ink">Encoded Base64 Output</p>
                <p className="text-[12px] text-ink-muted tabular-nums">
                  {base64Output.length.toLocaleString()} characters
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(base64Output);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    } catch {
                      setError('Clipboard unavailable — select and copy manually.');
                    }
                  }}
                  className="min-h-[38px] px-3.5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([base64Output], { type: 'text/plain;charset=utf-8' }),
                      sanitizeClientFilename(file.name, 'txt')
                    )
                  }
                  className="min-h-[38px] px-3.5 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> .txt
                </button>
              </div>
            </div>
            <textarea
              readOnly
              rows={13}
              value={base64Output}
              aria-label="Encoded Base64 output"
              className="w-full p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line font-mono text-[11.5px] leading-relaxed text-ink break-all"
            />
          </div>
        </div>
      )}

      {file && toolId !== 'image-to-base64' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Controls */}
          <div className="lg:col-span-5 bg-surface border border-line rounded-[var(--radius-xs)] p-5 space-y-5">
            {/* COMPRESS TO KB / IMAGE COMPRESSOR */}
            {(toolId === 'compress-image-to-kb' || toolId === 'image-compressor') && (
              <>
                {toolId === 'image-compressor' && (
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[var(--radius-xs)] bg-surface-raised border border-line">
                    <button
                      type="button"
                      onClick={() => { setCompressMode('quality'); clearResult(); }}
                      className={`min-h-[34px] rounded-[4px] text-[12.5px] font-semibold cursor-pointer ${
                        compressMode === 'quality' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted'
                      }`}
                    >
                      Quality %
                    </button>
                    <button
                      type="button"
                      onClick={() => { setCompressMode('kb'); clearResult(); }}
                      className={`min-h-[34px] rounded-[4px] text-[12.5px] font-semibold cursor-pointer ${
                        compressMode === 'kb' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted'
                      }`}
                    >
                      Target Size (KB)
                    </button>
                  </div>
                )}

                {(toolId === 'compress-image-to-kb' || compressMode === 'kb') ? (
                  <div className="space-y-3">
                    <label className="block">
                      <span className="flex items-center justify-between text-[12.5px] font-semibold text-ink mb-1.5">
                        <span className="inline-flex items-center gap-1.5">
                          <Gauge className="w-3.5 h-3.5 text-amchi-image-text" />
                          Target max file size (KB)
                        </span>
                        <span className="text-ink-muted font-normal tabular-nums">
                          Now: {formatBytes(file.size)}
                        </span>
                      </span>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={5}
                          max={10240}
                          value={targetKb}
                          onChange={(e) => setTargetKb(Math.max(5, Math.min(10240, Number(e.target.value) || 50)))}
                          className="flex-1 min-h-[42px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink text-[15px] font-semibold tabular-nums"
                        />
                        <span className="inline-flex items-center px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-[13px] font-semibold text-ink-muted">
                          KB
                        </span>
                      </div>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {KB_TARGET_PRESETS.map((kb) => (
                        <button
                          key={kb}
                          type="button"
                          onClick={() => { setTargetKb(kb); clearResult(); }}
                          className={`min-h-[32px] px-2.5 rounded-[var(--radius-sm)] text-[12px] font-semibold border cursor-pointer tabular-nums ${
                            targetKb === kb
                              ? 'bg-amchi-image text-on-accent border-amchi-image'
                              : 'bg-surface-raised text-ink-muted border-line hover:text-ink'
                          }`}
                        >
                          {kb >= 1024 ? '1 MB' : `${kb} KB`}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <label className="block">
                    <span className="flex items-center justify-between text-[12.5px] font-semibold text-ink mb-1.5 tabular-nums">
                      <span>Compression quality</span>
                      <span className="text-amchi-image-text">{Math.round(quality * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min={0.1}
                      max={0.96}
                      step={0.02}
                      value={quality}
                      onChange={(e) => { setQuality(Number(e.target.value)); clearResult(); }}
                      className="w-full accent-[var(--icon-purple)]"
                    />
                    <span className="flex justify-between text-[11px] text-ink-subtle mt-1">
                      <span>Smallest file</span>
                      <span>Balanced</span>
                      <span>Sharpest</span>
                    </span>
                  </label>
                )}

                <div>
                  <span className="block text-[12px] font-semibold text-ink-muted mb-1.5">Output format</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      ['image/jpeg', 'JPG'],
                      ['image/webp', 'WebP'],
                      ['image/png', 'PNG'],
                    ] as const).map(([mime, label]) => {
                      const disabledPngInKb =
                        mime === 'image/png' && (toolId === 'compress-image-to-kb' || compressMode === 'kb');
                      return (
                        <button
                          key={mime}
                          type="button"
                          disabled={disabledPngInKb}
                          onClick={() => { setFormatChoice(mime); clearResult(); }}
                          className={`min-h-[36px] rounded-[var(--radius-xs)] text-[12.5px] font-semibold border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            formatChoice === mime
                              ? 'bg-amchi-image text-on-accent border-amchi-image'
                              : 'bg-surface-raised text-ink-muted border-line hover:text-ink'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {(toolId === 'compress-image-to-kb' || compressMode === 'kb') && (
                    <p className="text-[11.5px] text-ink-subtle mt-1.5">
                      JPG and WebP support exact KB size targeting with smart quality + auto-scaling.
                    </p>
                  )}
                </div>
              </>
            )}

            {/* IMAGE RESIZER */}
            {toolId === 'image-resizer' && (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] font-semibold text-ink-muted">Units &amp; DPI</span>
                    <div className="flex gap-1">
                      {(['px', 'cm', 'mm', 'in'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setUnit(u)}
                          className={`min-h-[28px] px-2.5 rounded-[4px] text-[11.5px] font-semibold border cursor-pointer ${
                            unit === u
                              ? 'bg-amchi-image text-on-accent border-amchi-image'
                              : 'bg-surface-raised text-ink-muted border-line'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                  {unit !== 'px' && (
                    <label className="flex items-center justify-between gap-3 text-[12px] text-ink-muted mt-2">
                      <span>Print Resolution (DPI)</span>
                      <select
                        value={dpi}
                        onChange={(e) => setDpi(Number(e.target.value))}
                        className="min-h-[34px] px-2.5 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink font-semibold tabular-nums"
                      >
                        <option value={96}>96 DPI (Screen)</option>
                        <option value={150}>150 DPI (Draft)</option>
                        <option value={300}>300 DPI (Passport / Print)</option>
                      </select>
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-11 gap-2 items-end">
                  <label className="col-span-5 text-[12px]">
                    <span className="block font-semibold text-ink-muted mb-1">Width ({unit})</span>
                    <input
                      type="number"
                      step={unit === 'px' ? 1 : 0.1}
                      value={displayWidth}
                      onChange={(e) => handleWidthInput(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink font-semibold tabular-nums"
                    />
                  </label>
                  <div className="col-span-1 flex justify-center pb-1.5">
                    <button
                      type="button"
                      onClick={() => setLockAspect((v) => !v)}
                      title={lockAspect ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                      aria-label={lockAspect ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                      className={`w-8 h-8 rounded-[var(--radius-xs)] border inline-flex items-center justify-center cursor-pointer ${
                        lockAspect
                          ? 'bg-[var(--icon-purple-soft)] border-[var(--icon-purple)]/40 text-amchi-image-text'
                          : 'bg-surface-raised border-line text-ink-subtle'
                      }`}
                    >
                      {lockAspect ? <Link2 className="w-3.5 h-3.5" /> : <Unlink2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <label className="col-span-5 text-[12px]">
                    <span className="block font-semibold text-ink-muted mb-1">Height ({unit})</span>
                    <input
                      type="number"
                      step={unit === 'px' ? 1 : 0.1}
                      value={displayHeight}
                      onChange={(e) => handleHeightInput(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink font-semibold tabular-nums"
                    />
                  </label>
                </div>

                <p className="text-[11.5px] text-ink-subtle tabular-nums">
                  Output pixels: <strong>{widthPx} × {heightPx} px</strong> (Original: {origW} × {origH} px)
                </p>

                <div>
                  <span className="flex items-center justify-between text-[12px] font-semibold text-ink-muted mb-1 tabular-nums">
                    <span>Scale percentage</span>
                    <span>{scalePct}%</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={200}
                    step={5}
                    value={Math.min(200, Math.max(10, scalePct))}
                    onChange={(e) => handleScaleChange(Number(e.target.value))}
                    className="w-full accent-[var(--icon-purple)]"
                  />
                  <div className="flex gap-1.5 mt-1.5">
                    {[25, 50, 75, 100, 150].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleScaleChange(pct)}
                        className="flex-1 min-h-[28px] rounded-[4px] border border-line bg-surface-raised hover:border-line-strong text-[11.5px] font-semibold text-ink-muted cursor-pointer tabular-nums"
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="pt-2 border-t border-line">
                  <span className="block text-[11.5px] font-bold uppercase tracking-wider text-ink-subtle mb-2">
                    Quick presets (Exam, Passport &amp; Social)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 max-h-[170px] overflow-y-auto pr-1">
                    {IMAGE_RESIZE_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.widthPx, p.heightPx, p.recommendedKb)}
                        className="text-left p-2 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-[var(--icon-purple)]/60 cursor-pointer"
                      >
                        <p className="text-[12px] font-semibold text-ink truncate">{p.label}</p>
                        <p className="text-[10.5px] text-ink-subtle tabular-nums">
                          {p.widthPx}×{p.heightPx}
                          {p.recommendedKb ? ` · ≤${p.recommendedKb} KB` : ''}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Target Max KB */}
                <div className="pt-2 border-t border-line space-y-2.5">
                  <label className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-ink cursor-pointer">
                    <span>Limit output file size (KB)</span>
                    <input
                      type="checkbox"
                      checked={enableKbCap}
                      onChange={(e) => setEnableKbCap(e.target.checked)}
                      className="w-4 h-4 accent-[var(--icon-purple)]"
                    />
                  </label>
                  {enableKbCap && (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={5}
                          max={10240}
                          value={targetKb}
                          onChange={(e) => setTargetKb(Math.max(5, Number(e.target.value) || 50))}
                          className="flex-1 min-h-[38px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink font-semibold tabular-nums"
                        />
                        <span className="inline-flex items-center px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-[12.5px] font-semibold text-ink-muted">
                          KB max
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {[20, 50, 100, 200, 500].map((kb) => (
                          <button
                            key={kb}
                            type="button"
                            onClick={() => setTargetKb(kb)}
                            className={`min-h-[28px] px-2 rounded-[4px] text-[11px] font-semibold border cursor-pointer tabular-nums ${
                              targetKb === kb
                                ? 'bg-amchi-image text-on-accent border-amchi-image'
                                : 'bg-surface-raised text-ink-muted border-line'
                            }`}
                          >
                            {kb} KB
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      ['image/jpeg', 'JPG'],
                      ['image/webp', 'WebP'],
                      ['image/png', 'PNG'],
                    ] as const).map(([mime, label]) => (
                      <button
                        key={mime}
                        type="button"
                        onClick={() => setFormatChoice(mime)}
                        className={`min-h-[34px] rounded-[var(--radius-xs)] text-[12px] font-semibold border cursor-pointer ${
                          formatChoice === mime
                            ? 'bg-amchi-image text-on-accent border-amchi-image'
                            : 'bg-surface-raised text-ink-muted border-line'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* CROP IMAGE */}
            {toolId === 'crop-image' && (
              <div className="space-y-4">
                <div>
                  <span className="block text-[12px] font-semibold text-ink-muted mb-1.5">
                    Aspect ratio presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {CROP_RATIOS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => applyCropRatio(r.id, r.ratio)}
                        className={`min-h-[34px] px-3 rounded-[var(--radius-sm)] text-[12px] font-semibold border cursor-pointer ${
                          cropRatioId === r.id
                            ? 'bg-amchi-image text-on-accent border-amchi-image'
                            : 'bg-surface-raised text-ink-muted border-line hover:text-ink'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[12.5px] text-ink-muted">
                  Drag directly across the image preview on the right to draw a new crop selection.
                </p>
                <div className="grid grid-cols-2 gap-2.5 text-[12px] tabular-nums">
                  <div className="p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line">
                    <span className="text-ink-subtle block text-[11px]">Crop Size</span>
                    <strong className="text-ink">
                      {Math.round(cropRect.w * origW)} × {Math.round(cropRect.h * origH)} px
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line">
                    <span className="text-ink-subtle block text-[11px]">Origin (X, Y)</span>
                    <strong className="text-ink">
                      {Math.round(cropRect.x * origW)}, {Math.round(cropRect.y * origH)}
                    </strong>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    ['image/png', 'PNG'],
                    ['image/jpeg', 'JPG'],
                    ['image/webp', 'WebP'],
                  ] as const).map(([mime, label]) => (
                    <button
                      key={mime}
                      type="button"
                      onClick={() => setFormatChoice(mime)}
                      className={`min-h-[36px] rounded-[var(--radius-xs)] text-[12.5px] font-semibold border cursor-pointer ${
                        formatChoice === mime
                          ? 'bg-amchi-image text-on-accent border-amchi-image'
                          : 'bg-surface-raised text-ink-muted border-line'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ROTATE, FLIP & FILTERS */}
            {toolId === 'rotate-flip-image' && (
              <div className="space-y-4">
                <div>
                  <span className="block text-[12px] font-semibold text-ink-muted mb-1.5">Transform</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRotateDeg((d) => (d - 90 + 360) % 360)}
                      className="min-h-[40px] rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-ink inline-flex flex-col items-center justify-center text-[11px] font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 mb-0.5" /> Left
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotateDeg((d) => (d + 90) % 360)}
                      className="min-h-[40px] rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-ink inline-flex flex-col items-center justify-center text-[11px] font-semibold cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4 mb-0.5" /> Right
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlipX((v) => !v)}
                      className={`min-h-[40px] rounded-[var(--radius-xs)] border inline-flex flex-col items-center justify-center text-[11px] font-semibold cursor-pointer ${
                        flipX
                          ? 'bg-[var(--icon-purple-soft)] border-[var(--icon-purple)] text-amchi-image-text'
                          : 'bg-surface-raised border-line text-ink'
                      }`}
                    >
                      <FlipHorizontal className="w-4 h-4 mb-0.5" /> Flip H
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlipY((v) => !v)}
                      className={`min-h-[40px] rounded-[var(--radius-xs)] border inline-flex flex-col items-center justify-center text-[11px] font-semibold cursor-pointer ${
                        flipY
                          ? 'bg-[var(--icon-purple-soft)] border-[var(--icon-purple)] text-amchi-image-text'
                          : 'bg-surface-raised border-line text-ink'
                      }`}
                    >
                      <FlipVertical className="w-4 h-4 mb-0.5" /> Flip V
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-line">
                  {([
                    ['Brightness', brightness, setBrightness, 30, 200, '%'],
                    ['Contrast', contrast, setContrast, 30, 200, '%'],
                    ['Saturation', saturation, setSaturation, 0, 220, '%'],
                    ['Grayscale', grayscale, setGrayscale, 0, 100, '%'],
                    ['Sepia', sepia, setSepia, 0, 100, '%'],
                    ['Blur', blurPx, setBlurPx, 0, 16, 'px'],
                  ] as const).map(([label, val, setter, min, max, suffix]) => (
                    <label key={label} className="block text-[12px]">
                      <span className="flex justify-between font-semibold text-ink-muted mb-0.5 tabular-nums">
                        <span>{label}</span>
                        <span>{val}{suffix}</span>
                      </span>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={val}
                        onChange={(e) => setter(Number(e.target.value))}
                        className="w-full accent-[var(--icon-purple)]"
                      />
                    </label>
                  ))}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-[12px] font-semibold text-ink-muted hover:text-ink underline cursor-pointer"
                    >
                      Reset all adjustments
                    </button>
                    <button
                      type="button"
                      onClick={() => { setGrayscale(100); setContrast(118); }}
                      className="text-[12px] font-semibold text-amchi-image-text hover:underline cursor-pointer"
                    >
                      One-click B&amp;W
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* WATERMARK IMAGE */}
            {toolId === 'watermark-image' && (
              <div className="space-y-3.5">
                <label className="block text-[12px]">
                  <span className="block font-semibold text-ink-muted mb-1">Watermark text</span>
                  <input
                    type="text"
                    value={wmText}
                    onChange={(e) => setWmText(e.target.value)}
                    placeholder="© Your Brand"
                    className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink text-[14px]"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-[12px]">
                    <span className="block font-semibold text-ink-muted mb-1">Color</span>
                    <input
                      type="color"
                      value={wmColor}
                      onChange={(e) => setWmColor(e.target.value)}
                      className="w-full h-10 rounded-[var(--radius-xs)] border border-line bg-surface-raised cursor-pointer"
                    />
                  </label>
                  <label className="block text-[12px]">
                    <span className="block font-semibold text-ink-muted mb-1 tabular-nums">
                      Size ({wmSize} px)
                    </span>
                    <input
                      type="range"
                      min={14}
                      max={140}
                      value={wmSize}
                      onChange={(e) => setWmSize(Number(e.target.value))}
                      className="w-full mt-2.5 accent-[var(--icon-purple)]"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-[12px]">
                    <span className="block font-semibold text-ink-muted mb-1 tabular-nums">
                      Opacity ({Math.round(wmOpacity * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={wmOpacity}
                      onChange={(e) => setWmOpacity(Number(e.target.value))}
                      className="w-full accent-[var(--icon-purple)]"
                    />
                  </label>
                  <label className="block text-[12px]">
                    <span className="block font-semibold text-ink-muted mb-1 tabular-nums">
                      Angle ({wmAngle}°)
                    </span>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      step={5}
                      value={wmAngle}
                      onChange={(e) => setWmAngle(Number(e.target.value))}
                      className="w-full accent-[var(--icon-purple)]"
                    />
                  </label>
                </div>
                <label className="flex items-center justify-between text-[12.5px] font-semibold text-ink cursor-pointer">
                  <span>Repeat tiled across entire image</span>
                  <input
                    type="checkbox"
                    checked={wmTiled}
                    onChange={(e) => setWmTiled(e.target.checked)}
                    className="w-4 h-4 accent-[var(--icon-purple)]"
                  />
                </label>
                {!wmTiled && (
                  <div>
                    <span className="block text-[12px] font-semibold text-ink-muted mb-1.5">Position</span>
                    <div className="grid grid-cols-3 gap-1.5 max-w-[200px]">
                      {WATERMARK_POSITIONS.map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() => setWmPos(pos.id)}
                          className={`min-h-[34px] rounded-[var(--radius-xs)] text-[11.5px] font-semibold border cursor-pointer ${
                            wmPos === pos.id
                              ? 'bg-amchi-image text-on-accent border-amchi-image'
                              : 'bg-surface-raised text-ink-muted border-line'
                          }`}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PASSPORT & ID PHOTO MAKER */}
            {toolId === 'passport-photo-maker' && (
              <div className="space-y-4">
                <div>
                  <span className="block text-[12px] font-semibold text-ink-muted mb-1.5">
                    Country / ID Preset
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PASSPORT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setPassportId(p.id);
                          setPassportBg(p.defaultBg);
                          setPassportKb(p.recommendedKb);
                          clearResult();
                        }}
                        className={`text-left p-2 rounded-[var(--radius-xs)] border cursor-pointer ${
                          passportId === p.id
                            ? 'bg-[var(--icon-purple-soft)] border-[var(--icon-purple)]'
                            : 'bg-surface-raised border-line hover:border-line-strong'
                        }`}
                      >
                        <p className="text-[12px] font-semibold text-ink truncate">{p.label}</p>
                        <p className="text-[10.5px] text-ink-subtle tabular-nums">
                          {p.widthMm}×{p.heightMm} mm · ≤{p.recommendedKb} KB
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[var(--radius-xs)] bg-surface-raised border border-line">
                  <button
                    type="button"
                    onClick={() => { setPassportMode('single'); clearResult(); }}
                    className={`min-h-[34px] rounded-[4px] text-[12.5px] font-semibold cursor-pointer ${
                      passportMode === 'single' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted'
                    }`}
                  >
                    Single Digital Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPassportMode('sheet4x6'); clearResult(); }}
                    className={`min-h-[34px] rounded-[4px] text-[12.5px] font-semibold cursor-pointer ${
                      passportMode === 'sheet4x6' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted'
                    }`}
                  >
                    4×6 Print Sheet
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-[12px]">
                    <span className="block font-semibold text-ink-muted mb-1 tabular-nums">
                      Zoom ({passportZoom.toFixed(2)}×)
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={2}
                      step={0.05}
                      value={passportZoom}
                      onChange={(e) => setPassportZoom(Number(e.target.value))}
                      className="w-full accent-[var(--icon-purple)]"
                    />
                  </label>
                  <label className="block text-[12px]">
                    <span className="block font-semibold text-ink-muted mb-1 tabular-nums">
                      Vertical position
                    </span>
                    <input
                      type="range"
                      min={-0.25}
                      max={0.25}
                      step={0.02}
                      value={passportOffsetY}
                      onChange={(e) => setPassportOffsetY(Number(e.target.value))}
                      className="w-full accent-[var(--icon-purple)]"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <label className="text-[12px] font-semibold text-ink-muted">Fill color</label>
                  <div className="flex gap-1.5">
                    {['#ffffff', '#f3f4f6', '#e8f1fb', '#dbeafe'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Background ${c}`}
                        onClick={() => setPassportBg(c)}
                        style={{ backgroundColor: c }}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                          passportBg === c ? 'border-amchi-image' : 'border-line-strong'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={passportBg}
                      onChange={(e) => setPassportBg(e.target.value)}
                      className="w-8 h-7 rounded border border-line cursor-pointer"
                    />
                  </div>
                </div>

                {passportMode === 'single' && (
                  <div className="space-y-2 pt-2 border-t border-line">
                    <label className="flex items-center justify-between text-[12.5px] font-semibold text-ink cursor-pointer">
                      <span>Target max file size (KB)</span>
                      <input
                        type="checkbox"
                        checked={passportUseKb}
                        onChange={(e) => setPassportUseKb(e.target.checked)}
                        className="w-4 h-4 accent-[var(--icon-purple)]"
                      />
                    </label>
                    {passportUseKb && (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={10}
                          max={2048}
                          value={passportKb}
                          onChange={(e) => setPassportKb(Math.max(10, Number(e.target.value) || 50))}
                          className="flex-1 min-h-[38px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink font-semibold tabular-nums"
                        />
                        <span className="inline-flex items-center px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-[12.5px] font-semibold text-ink-muted">
                          KB max
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* FORMAT CONVERTERS */}
            {(toolId === 'jpg-to-png' || toolId === 'png-to-jpg' || toolId === 'webp-converter') && (
              <div className="space-y-4">
                {toolId === 'webp-converter' && (
                  <div>
                    <span className="block text-[12px] font-semibold text-ink-muted mb-1.5">
                      Target format
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        ['image/webp', 'WebP'],
                        ['image/jpeg', 'JPG'],
                        ['image/png', 'PNG'],
                      ] as const).map(([mime, label]) => (
                        <button
                          key={mime}
                          type="button"
                          onClick={() => { setFormatChoice(mime); clearResult(); }}
                          className={`min-h-[38px] rounded-[var(--radius-xs)] text-[13px] font-semibold border cursor-pointer ${
                            formatChoice === mime
                              ? 'bg-amchi-image text-on-accent border-amchi-image'
                              : 'bg-surface-raised text-ink-muted border-line'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(toolId === 'png-to-jpg' || (toolId === 'webp-converter' && formatChoice === 'image/jpeg')) && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12.5px] font-semibold text-ink-muted">Transparent fill color</span>
                    <div className="flex items-center gap-1.5">
                      {['#ffffff', '#000000', '#f3f4f6'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setBgHex(c)}
                          style={{ backgroundColor: c }}
                          aria-label={`Background ${c}`}
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            bgHex === c ? 'border-amchi-image' : 'border-line-strong'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={bgHex}
                        onChange={(e) => setBgHex(e.target.value)}
                        className="w-8 h-7 rounded border border-line cursor-pointer"
                      />
                    </div>
                  </div>
                )}

                {toolId !== 'jpg-to-png' && formatChoice !== 'image/png' && (
                  <>
                    <label className="block">
                      <span className="flex justify-between text-[12.5px] font-semibold text-ink-muted mb-1 tabular-nums">
                        <span>Output quality</span>
                        <span className="text-amchi-image-text">{Math.round(quality * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.15}
                        max={0.98}
                        step={0.05}
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                        className="w-full accent-[var(--icon-purple)]"
                      />
                    </label>
                    <label className="flex items-center justify-between text-[12.5px] font-semibold text-ink cursor-pointer">
                      <span>Target max file size (KB)</span>
                      <input
                        type="checkbox"
                        checked={enableKbCap}
                        onChange={(e) => setEnableKbCap(e.target.checked)}
                        className="w-4 h-4 accent-[var(--icon-purple)]"
                      />
                    </label>
                    {enableKbCap && (
                      <input
                        type="number"
                        min={5}
                        max={10240}
                        value={targetKb}
                        onChange={(e) => setTargetKb(Math.max(5, Number(e.target.value) || 100))}
                        className="w-full min-h-[38px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink font-semibold tabular-nums"
                        aria-label="Target KB"
                      />
                    )}
                  </>
                )}
                {toolId === 'jpg-to-png' && (
                  <p className="text-[12.5px] text-ink-muted">
                    Lossless PNG keeps every sharp edge and pixel intact for graphics, screenshots, and logos.
                  </p>
                )}
              </div>
            )}

            {/* Primary Action Button */}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleProcess()}
              className="w-full min-h-[46px] px-5 rounded-[var(--radius-xs)] bg-amchi-image hover:opacity-95 disabled:opacity-50 text-on-accent text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity"
            >
              {busy ? 'Processing locally...' : `Apply & Preview ${meta.shortLabel}`}
            </button>

            {error && (
              <p role="alert" className="text-[12.5px] font-medium text-bad-text">
                {error}
              </p>
            )}
          </div>

          {/* Right Panel: Interactive Live Preview + Before/After Metrics */}
          <div className="lg:col-span-7 space-y-4 sticky top-[76px]">
            <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-bold uppercase tracking-wider text-ink-subtle inline-flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  {result ? 'Processed Output' : 'Live Preview'}
                </span>
                <div className="flex items-center gap-3 text-[12px] text-ink-muted tabular-nums">
                  <span>Original: {origW}×{origH} · {formatBytes(file.size)}</span>
                  {result && (
                    <strong className="text-ok-text">
                      Output: {result.width}×{result.height} · {formatBytes(result.blob.size)}
                    </strong>
                  )}
                </div>
              </div>

              {/* Preview Stage */}
              <div className="rounded-[var(--radius-xs)] border border-line bg-surface-raised p-4 flex items-center justify-center min-h-[300px] overflow-hidden relative">
                {result ? (
                  <img
                    src={result.url}
                    alt="Processed output preview"
                    className="max-h-[420px] w-auto object-contain rounded-[4px] shadow-[var(--shadow-1)]"
                  />
                ) : toolId === 'crop-image' ? (
                  <div
                    ref={cropBoxRef}
                    className="relative inline-block select-none touch-none cursor-crosshair max-w-full"
                    onPointerDown={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                      dragStateRef.current = { startX: nx, startY: ny, active: true };
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (!dragStateRef.current.active) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                      const { startX, startY } = dragStateRef.current;
                      const activeRatio = CROP_RATIOS.find((r) => r.id === cropRatioId)?.ratio || null;
                      let w = Math.abs(nx - startX);
                      let h = Math.abs(ny - startY);
                      if (activeRatio && origW && origH) {
                        const imgRatio = origW / origH;
                        h = Math.min(1, (w * imgRatio) / activeRatio);
                      }
                      const x = Math.max(0, Math.min(1 - w, Math.min(startX, nx)));
                      const y = Math.max(0, Math.min(1 - h, Math.min(startY, ny)));
                      if (w > 0.03 && h > 0.03) {
                        setCropRect({ x, y, w, h });
                      }
                    }}
                    onPointerUp={() => {
                      dragStateRef.current.active = false;
                    }}
                  >
                    <img
                      src={origUrl}
                      alt="Crop preview"
                      draggable={false}
                      className="max-h-[400px] w-auto block object-contain rounded-[4px]"
                    />
                    <div
                      style={{
                        left: `${cropRect.x * 100}%`,
                        top: `${cropRect.y * 100}%`,
                        width: `${cropRect.w * 100}%`,
                        height: `${cropRect.h * 100}%`,
                        boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.48)',
                      }}
                      className="absolute border-2 border-white pointer-events-none"
                    >
                      <span className="absolute -top-6 left-0 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-mono tabular-nums whitespace-nowrap">
                        {Math.round(cropRect.w * origW)}×{Math.round(cropRect.h * origH)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="relative inline-flex items-center justify-center max-w-full overflow-hidden">
                    <img
                      src={origUrl}
                      alt="Original preview"
                      style={previewFilterStyle}
                      className="max-h-[400px] w-auto object-contain rounded-[4px] transition-all duration-150"
                    />
                    {toolId === 'watermark-image' && wmText.trim() && (
                      <div
                        className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center"
                        style={{ opacity: wmOpacity }}
                      >
                        <span
                          style={{
                            color: wmColor,
                            transform: `rotate(${wmAngle}deg)`,
                            fontSize: `${Math.min(44, Math.max(14, wmSize * 0.65))}px`,
                            textShadow: '0 1px 4px rgba(0,0,0,0.3)',
                          }}
                          className="font-bold whitespace-nowrap"
                        >
                          {wmTiled ? `${wmText}   ${wmText}   ${wmText}` : wmText}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Savings & Download Bar */}
              {result && (
                <div className="rounded-[var(--radius-xs)] border border-line bg-surface-raised p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-ok-text flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {savingsPct > 0
                          ? `Reduced by ${savingsPct}% (${formatBytes(file.size)} → ${formatBytes(result.blob.size)})`
                          : `Ready to download (${formatBytes(result.blob.size)} · ${result.width}×${result.height})`}
                      </span>
                    </p>
                    {result.note && (
                      <p className="text-[12px] text-ink-muted mt-0.5">{result.note}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadBlob(result.blob, result.filename)}
                      className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-[#156E44] hover:bg-[#115A37] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Compact KPI Comparison Strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle block">
                  Original
                </span>
                <p className="text-[15px] font-bold text-ink mt-0.5 tabular-nums">{formatBytes(file.size)}</p>
                <p className="text-[11.5px] text-ink-muted tabular-nums">{origW} × {origH} px</p>
              </div>
              <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle block">
                  Output
                </span>
                <p className="text-[15px] font-bold text-ink mt-0.5 tabular-nums">
                  {result ? formatBytes(result.blob.size) : '—'}
                </p>
                <p className="text-[11.5px] text-ink-muted tabular-nums">
                  {result ? `${result.width} × ${result.height} px` : 'Click Apply'}
                </p>
              </div>
              <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle block">
                  Change
                </span>
                <p
                  className={`text-[15px] font-bold mt-0.5 tabular-nums ${
                    result && savingsPct > 0 ? 'text-ok-text' : 'text-ink'
                  }`}
                >
                  {result
                    ? savingsPct > 0
                      ? `-${savingsPct}% smaller`
                      : savingsPct < 0
                      ? `+${Math.abs(savingsPct)}%`
                      : 'Same size'
                    : '—'}
                </p>
                <p className="text-[11.5px] text-ink-muted">
                  {result ? mimeToExtension(result.format).toUpperCase() : 'Local Canvas'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Helpful Feature Overview When No File Loaded Yet */}
      {!file && (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-4 flex items-start gap-3">
            <span className="w-9 h-9 rounded-[8px] bg-[var(--icon-purple-soft)] text-amchi-image-text inline-flex items-center justify-center shrink-0">
              <ImageDown className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[13.5px] font-bold text-ink">Exact KB Targeting</p>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                Hit 20 KB, 50 KB, 100 KB, or 200 KB limits for government, visa, and exam uploads.
              </p>
            </div>
          </div>
          <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-4 flex items-start gap-3">
            <span className="w-9 h-9 rounded-[8px] bg-[var(--icon-sky-soft)] text-amchi-word-text inline-flex items-center justify-center shrink-0">
              <Maximize2 className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[13.5px] font-bold text-ink">Pixels, CM, MM &amp; Inches</p>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                Resize by exact print units at 300 DPI, lock aspect ratio, or pick social &amp; passport presets.
              </p>
            </div>
          </div>
          <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-4 flex items-start gap-3">
            <span className="w-9 h-9 rounded-[8px] bg-[var(--icon-emerald-soft)] text-amchi-excel-text inline-flex items-center justify-center shrink-0">
              {toolId === 'passport-photo-maker' ? (
                <IdCard className="w-4 h-4" />
              ) : toolId === 'crop-image' ? (
                <Crop className="w-4 h-4" />
              ) : toolId === 'watermark-image' ? (
                <Stamp className="w-4 h-4" />
              ) : (
                <SlidersHorizontal className="w-4 h-4" />
              )}
            </span>
            <div>
              <p className="text-[13.5px] font-bold text-ink">100% Private in Browser</p>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                Your photos never leave your device — instant processing with zero server queues.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
