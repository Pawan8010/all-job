export type ImageOutputMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type PhysicalUnit = 'px' | 'cm' | 'mm' | 'in';

export interface ImagePreset {
  id: string;
  label: string;
  group: 'exam' | 'social' | 'standard';
  widthPx: number;
  heightPx: number;
  note: string;
  recommendedKb?: number;
}

export interface PassportPreset {
  id: string;
  label: string;
  region: string;
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  recommendedKb: number;
  defaultBg: string;
}

export const KB_TARGET_PRESETS = [20, 30, 50, 100, 150, 200, 500, 1024] as const;

export const IMAGE_RESIZE_PRESETS: ImagePreset[] = [
  { id: 'passport-in-eu', label: 'Passport 35×45 mm', group: 'exam', widthPx: 413, heightPx: 531, note: '300 DPI · India / UK / EU', recommendedKb: 50 },
  { id: 'us-visa', label: 'US Visa 2×2 in', group: 'exam', widthPx: 600, heightPx: 600, note: '300 DPI · Square ID photo', recommendedKb: 240 },
  { id: 'pan-photo', label: 'PAN / Form Photo', group: 'exam', widthPx: 213, heightPx: 213, note: '2.5×2.5 cm · Exam portal', recommendedKb: 30 },
  { id: 'exam-signature', label: 'Signature Strip', group: 'exam', widthPx: 300, heightPx: 100, note: '3:1 · 20 KB portal ready', recommendedKb: 20 },
  { id: 'ig-square', label: 'Instagram Square', group: 'social', widthPx: 1080, heightPx: 1080, note: '1:1 Feed post' },
  { id: 'ig-portrait', label: 'Instagram Portrait', group: 'social', widthPx: 1080, heightPx: 1350, note: '4:5 Feed post' },
  { id: 'yt-thumb', label: 'YouTube Thumbnail', group: 'social', widthPx: 1280, heightPx: 720, note: '16:9 HD thumbnail' },
  { id: 'linkedin-banner', label: 'LinkedIn Banner', group: 'social', widthPx: 1584, heightPx: 396, note: '4:1 Profile cover' },
  { id: 'full-hd', label: 'Full HD 1080p', group: 'standard', widthPx: 1920, heightPx: 1080, note: '16:9 Widescreen' },
  { id: 'avatar-512', label: 'Profile Avatar', group: 'standard', widthPx: 512, heightPx: 512, note: '1:1 Clean avatar', recommendedKb: 100 },
];

export const PASSPORT_PRESETS: PassportPreset[] = [
  { id: 'india', label: 'India Passport / Visa', region: 'IN', widthMm: 35, heightMm: 45, widthPx: 413, heightPx: 531, recommendedKb: 50, defaultBg: '#ffffff' },
  { id: 'us', label: 'US Passport / Visa', region: 'US', widthMm: 51, heightMm: 51, widthPx: 600, heightPx: 600, recommendedKb: 240, defaultBg: '#ffffff' },
  { id: 'uk', label: 'UK Passport', region: 'UK', widthMm: 35, heightMm: 45, widthPx: 413, heightPx: 531, recommendedKb: 100, defaultBg: '#f3f4f6' },
  { id: 'eu', label: 'EU / Schengen Visa', region: 'EU', widthMm: 35, heightMm: 45, widthPx: 413, heightPx: 531, recommendedKb: 100, defaultBg: '#f3f4f6' },
  { id: 'pan-sig', label: 'Exam / PAN Signature', region: 'ID', widthMm: 50, heightMm: 20, widthPx: 590, heightPx: 236, recommendedKb: 20, defaultBg: '#ffffff' },
  { id: 'japan', label: 'Japan Visa', region: 'JP', widthMm: 35, heightMm: 45, widthPx: 413, heightPx: 531, recommendedKb: 100, defaultBg: '#e8f1fb' },
];

export function mimeToExtension(mime: ImageOutputMime): 'jpg' | 'png' | 'webp' {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

export function inferImageMimeFromFile(file: Pick<File, 'type' | 'name'>): ImageOutputMime {
  if (file.type === 'image/png') return 'image/png';
  if (file.type === 'image/webp') return 'image/webp';
  if (file.type === 'image/jpeg') return 'image/jpeg';
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function convertPhysicalToPixels(value: number, unit: PhysicalUnit, dpi = 300): number {
  const safeVal = Number.isFinite(value) ? Math.max(0, value) : 0;
  const safeDpi = Number.isFinite(dpi) && dpi > 0 ? Math.min(1200, Math.max(36, dpi)) : 300;
  if (unit === 'px') return Math.max(1, Math.round(safeVal));
  if (unit === 'in') return Math.max(1, Math.round(safeVal * safeDpi));
  if (unit === 'cm') return Math.max(1, Math.round((safeVal / 2.54) * safeDpi));
  // mm
  return Math.max(1, Math.round((safeVal / 25.4) * safeDpi));
}

export function convertPixelsToPhysical(px: number, unit: PhysicalUnit, dpi = 300): number {
  const safePx = Number.isFinite(px) ? Math.max(0, px) : 0;
  const safeDpi = Number.isFinite(dpi) && dpi > 0 ? Math.min(1200, Math.max(36, dpi)) : 300;
  if (unit === 'px') return Math.round(safePx);
  if (unit === 'in') return Math.round((safePx / safeDpi) * 100) / 100;
  if (unit === 'cm') return Math.round(((safePx / safeDpi) * 2.54) * 100) / 100;
  // mm
  return Math.round(((safePx / safeDpi) * 25.4) * 10) / 10;
}

export function computeAspectFitSize(
  origW: number,
  origH: number,
  changedAxis: 'width' | 'height',
  newValue: number
): { width: number; height: number } {
  const w = Math.max(1, origW || 1);
  const h = Math.max(1, origH || 1);
  const v = Math.max(1, Math.min(8000, Math.round(newValue || 1)));
  if (changedAxis === 'width') {
    return { width: v, height: Math.max(1, Math.min(8000, Math.round((v * h) / w))) };
  }
  return { width: Math.max(1, Math.min(8000, Math.round((v * w) / h))), height: v };
}

export function computeSavingsPercent(originalBytes: number, outputBytes: number): number {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0) return 0;
  return Math.round(((originalBytes - outputBytes) / originalBytes) * 100);
}

export function computeSheetLayout(
  sheetW: number,
  sheetH: number,
  photoW: number,
  photoH: number,
  gapPx = 28,
  marginPx = 36
): { cols: number; rows: number; total: number; offsetX: number; offsetY: number } {
  const usableW = Math.max(1, sheetW - marginPx * 2);
  const usableH = Math.max(1, sheetH - marginPx * 2);
  const cols = Math.max(1, Math.floor((usableW + gapPx) / (Math.max(1, photoW) + gapPx)));
  const rows = Math.max(1, Math.floor((usableH + gapPx) / (Math.max(1, photoH) + gapPx)));
  const gridW = cols * photoW + (cols - 1) * gapPx;
  const gridH = rows * photoH + (rows - 1) * gapPx;
  return {
    cols,
    rows,
    total: cols * rows,
    offsetX: Math.round((sheetW - gridW) / 2),
    offsetY: Math.round((sheetH - gridH) / 2),
  };
}

export function formatBase64Output(
  dataUrl: string,
  mode: 'dataurl' | 'raw' | 'html' | 'css',
  altText = 'Image'
): string {
  const safeAlt = altText.replace(/"/g, '&quot;');
  if (mode === 'raw') {
    const idx = dataUrl.indexOf(',');
    return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
  }
  if (mode === 'html') {
    return `<img src="${dataUrl}" alt="${safeAlt}" />`;
  }
  if (mode === 'css') {
    return `background-image: url("${dataUrl}");`;
  }
  return dataUrl;
}

export interface TargetKbResult {
  blob: Blob;
  width: number;
  height: number;
  qualityUsed: number;
  hitTarget: boolean;
  iterations: number;
  format: ImageOutputMime;
  scaledDown: boolean;
}

function canvasToBlobAsync(canvas: HTMLCanvasElement, mime: ImageOutputMime, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not encode image in browser canvas.'))),
      mime,
      mime === 'image/png' ? undefined : Math.max(0.05, Math.min(1, quality))
    );
  });
}

function drawCanvasFromSource(
  source: ImageBitmap | HTMLCanvasElement,
  width: number,
  height: number,
  mime: ImageOutputMime,
  backgroundHex = '#ffffff'
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.min(8000, Math.round(width)));
  canvas.height = Math.max(1, Math.min(8000, Math.round(height)));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize image canvas.');
  if (mime === 'image/jpeg') {
    ctx.fillStyle = backgroundHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Compresses any canvas/image to hit an exact target file size in KB via binary-search quality
 * followed by gentle dimension downscaling if even low quality exceeds the target.
 */
export async function compressSourceToTargetKb(
  source: ImageBitmap | HTMLCanvasElement,
  options: {
    targetKb: number;
    format: ImageOutputMime;
    width?: number;
    height?: number;
    backgroundHex?: string;
    allowDownscale?: boolean;
  }
): Promise<TargetKbResult> {
  const targetBytes = Math.max(2048, Math.round(Math.max(2, options.targetKb) * 1024));
  const origW = source instanceof HTMLCanvasElement ? source.width : source.width;
  const origH = source instanceof HTMLCanvasElement ? source.height : source.height;
  let curW = Math.max(1, Math.min(8000, Math.round(options.width || origW)));
  let curH = Math.max(1, Math.min(8000, Math.round(options.height || origH)));
  const format: ImageOutputMime = options.format === 'image/png' ? 'image/jpeg' : options.format;
  const allowDownscale = options.allowDownscale ?? true;

  let iterations = 0;
  let scaledDown = false;
  let bestBlob: Blob | null = null;
  let bestW = curW;
  let bestH = curH;
  let bestQ = 0.85;

  const maxScaleSteps = allowDownscale ? 10 : 1;

  for (let step = 0; step < maxScaleSteps; step += 1) {
    const canvas = drawCanvasFromSource(source, curW, curH, format, options.backgroundHex || '#ffffff');

    // Quick high-quality check first
    const hiBlob = await canvasToBlobAsync(canvas, format, 0.94);
    iterations += 1;
    if (hiBlob.size <= targetBytes) {
      canvas.width = 0;
      canvas.height = 0;
      return {
        blob: hiBlob,
        width: curW,
        height: curH,
        qualityUsed: 0.94,
        hitTarget: true,
        iterations,
        format,
        scaledDown,
      };
    }

    // Binary search quality between 0.08 and 0.92
    let lo = 0.08;
    let hi = 0.92;
    let stepBest: Blob | null = null;
    let stepBestQ = 0.08;

    for (let i = 0; i < 7; i += 1) {
      const mid = (lo + hi) / 2;
      const b = await canvasToBlobAsync(canvas, format, mid);
      iterations += 1;
      if (b.size <= targetBytes) {
        stepBest = b;
        stepBestQ = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }

    if (stepBest) {
      canvas.width = 0;
      canvas.height = 0;
      return {
        blob: stepBest,
        width: curW,
        height: curH,
        qualityUsed: Math.round(stepBestQ * 100) / 100,
        hitTarget: true,
        iterations,
        format,
        scaledDown,
      };
    }

    const lowestBlob = await canvasToBlobAsync(canvas, format, 0.07);
    iterations += 1;
    bestBlob = lowestBlob;
    bestW = curW;
    bestH = curH;
    bestQ = 0.07;
    canvas.width = 0;
    canvas.height = 0;

    if (!allowDownscale || curW <= 64 || curH <= 64) break;
    scaledDown = true;
    const ratio = Math.max(0.55, Math.min(0.84, Math.sqrt(targetBytes / Math.max(1, lowestBlob.size)) * 0.95));
    curW = Math.max(48, Math.round(curW * ratio));
    curH = Math.max(48, Math.round(curH * ratio));
  }

  return {
    blob: bestBlob!,
    width: bestW,
    height: bestH,
    qualityUsed: bestQ,
    hitTarget: Boolean(bestBlob && bestBlob.size <= targetBytes),
    iterations,
    format,
    scaledDown,
  };
}

export async function compressImageToTargetKb(
  file: File,
  options: {
    targetKb: number;
    format: ImageOutputMime;
    width?: number;
    height?: number;
    backgroundHex?: string;
    allowDownscale?: boolean;
  }
): Promise<TargetKbResult> {
  const bitmap = await createImageBitmap(file);
  try {
    return await compressSourceToTargetKb(bitmap, options);
  } finally {
    bitmap.close();
  }
}

export type WatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface AdvancedImageOptions {
  outputFormat: ImageOutputMime;
  quality: number; // 0.05..1
  targetWidth?: number;
  targetHeight?: number;
  crop?: { x: number; y: number; w: number; h: number }; // normalized 0..1
  rotateDeg?: number; // 0, 90, 180, 270
  flipX?: boolean;
  flipY?: boolean;
  brightness?: number; // 100 = default
  contrast?: number; // 100 = default
  saturation?: number; // 100 = default
  grayscale?: number; // 0..100
  sepia?: number; // 0..100
  blurPx?: number; // 0..20
  backgroundHex?: string;
  watermark?: {
    text: string;
    colorHex: string;
    opacity: number; // 0.05..1
    fontSize: number; // px relative to output height or direct
    angleDeg: number;
    position: WatermarkPosition;
    tiled?: boolean;
  };
  maxSizeKb?: number;
}

export async function processAdvancedImage(
  file: File,
  options: AdvancedImageOptions
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  hitTargetKb?: boolean;
  actualFormat: ImageOutputMime;
}> {
  const bitmap = await createImageBitmap(file);
  try {
    const origW = bitmap.width;
    const origH = bitmap.height;

    // 1. Crop stage
    const cropX = options.crop ? Math.round(Math.max(0, Math.min(0.95, options.crop.x)) * origW) : 0;
    const cropY = options.crop ? Math.round(Math.max(0, Math.min(0.95, options.crop.y)) * origH) : 0;
    const cropW = options.crop
      ? Math.max(1, Math.min(origW - cropX, Math.round(options.crop.w * origW)))
      : origW;
    const cropH = options.crop
      ? Math.max(1, Math.min(origH - cropY, Math.round(options.crop.h * origH)))
      : origH;

    // 2. Rotation & Flip stage
    const rot = (((options.rotateDeg || 0) % 360) + 360) % 360;
    const swapDims = rot === 90 || rot === 270;
    const postRotW = swapDims ? cropH : cropW;
    const postRotH = swapDims ? cropW : cropH;

    const outW = options.targetWidth && options.targetWidth > 0
      ? Math.max(1, Math.min(8000, Math.round(options.targetWidth)))
      : postRotW;
    const outH = options.targetHeight && options.targetHeight > 0
      ? Math.max(1, Math.min(8000, Math.round(options.targetHeight)))
      : postRotH;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize image canvas.');

    if (options.outputFormat === 'image/jpeg') {
      ctx.fillStyle = options.backgroundHex || '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
    }

    const filterParts: string[] = [];
    if (options.brightness !== undefined && options.brightness !== 100) filterParts.push(`brightness(${options.brightness}%)`);
    if (options.contrast !== undefined && options.contrast !== 100) filterParts.push(`contrast(${options.contrast}%)`);
    if (options.saturation !== undefined && options.saturation !== 100) filterParts.push(`saturate(${options.saturation}%)`);
    if (options.grayscale && options.grayscale > 0) filterParts.push(`grayscale(${options.grayscale}%)`);
    if (options.sepia && options.sepia > 0) filterParts.push(`sepia(${options.sepia}%)`);
    if (options.blurPx && options.blurPx > 0) filterParts.push(`blur(${options.blurPx}px)`);
    if (filterParts.length > 0 && 'filter' in ctx) {
      ctx.filter = filterParts.join(' ');
    }

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    if (options.flipX || options.flipY) {
      ctx.scale(options.flipX ? -1 : 1, options.flipY ? -1 : 1);
    }
    ctx.rotate((rot * Math.PI) / 180);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const drawW = swapDims ? outH : outW;
    const drawH = swapDims ? outW : outH;
    ctx.drawImage(bitmap, cropX, cropY, cropW, cropH, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    if ('filter' in ctx) ctx.filter = 'none';

    // 3. Optional Watermark overlay
    if (options.watermark && options.watermark.text.trim()) {
      const wm = options.watermark;
      const fontSize = Math.max(10, Math.min(240, Math.round(wm.fontSize || Math.max(18, Math.round(outW * 0.045)))));
      ctx.save();
      ctx.globalAlpha = Math.max(0.05, Math.min(1, wm.opacity));
      ctx.fillStyle = wm.colorHex || '#ffffff';
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const rad = ((wm.angleDeg || 0) * Math.PI) / 180;
      if (wm.tiled) {
        const textW = ctx.measureText(wm.text).width;
        const stepX = Math.max(fontSize * 3.5, textW + fontSize * 1.8);
        const stepY = Math.max(fontSize * 3, fontSize * 2.8);
        for (let y = -outH * 0.25; y < outH * 1.25; y += stepY) {
          for (let x = -outW * 0.25; x < outW * 1.25; x += stepX) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rad);
            ctx.fillText(wm.text, 0, 0);
            ctx.restore();
          }
        }
      } else {
        const pad = Math.max(18, Math.round(Math.min(outW, outH) * 0.05));
        const textHalfW = ctx.measureText(wm.text).width / 2;
        const pos = wm.position;
        const x = pos.endsWith('left')
          ? pad + textHalfW
          : pos.endsWith('right')
          ? outW - pad - textHalfW
          : outW / 2;
        const y = pos.startsWith('top')
          ? pad + fontSize / 2
          : pos.startsWith('bottom')
          ? outH - pad - fontSize / 2
          : outH / 2;
        ctx.translate(x, y);
        ctx.rotate(rad);
        ctx.shadowColor = 'rgba(0,0,0,0.28)';
        ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.12));
        ctx.fillText(wm.text, 0, 0);
      }
      ctx.restore();
    }

    // 4. Optional KB target compression
    if (options.maxSizeKb && options.maxSizeKb >= 2) {
      const targetRes = await compressSourceToTargetKb(canvas, {
        targetKb: options.maxSizeKb,
        format: options.outputFormat,
        backgroundHex: options.backgroundHex,
        allowDownscale: true,
      });
      canvas.width = 0;
      canvas.height = 0;
      return {
        blob: targetRes.blob,
        width: targetRes.width,
        height: targetRes.height,
        originalWidth: origW,
        originalHeight: origH,
        hitTargetKb: targetRes.hitTarget,
        actualFormat: targetRes.format,
      };
    }

    const blob = await canvasToBlobAsync(canvas, options.outputFormat, options.quality);
    canvas.width = 0;
    canvas.height = 0;
    return {
      blob,
      width: outW,
      height: outH,
      originalWidth: origW,
      originalHeight: origH,
      actualFormat: options.outputFormat,
    };
  } finally {
    bitmap.close();
  }
}

export async function buildPassportPhoto(
  file: File,
  options: {
    preset: PassportPreset;
    backgroundHex: string;
    mode: 'single' | 'sheet4x6';
    targetKb?: number;
    zoom?: number; // 1..2
    offsetY?: number; // -0.25..0.25
  }
): Promise<{ blob: Blob; width: number; height: number; copies: number; hitTargetKb?: boolean }> {
  const bitmap = await createImageBitmap(file);
  try {
    const pW = options.preset.widthPx;
    const pH = options.preset.heightPx;
    const single = document.createElement('canvas');
    single.width = pW;
    single.height = pH;
    const sCtx = single.getContext('2d');
    if (!sCtx) throw new Error('Could not initialize canvas.');
    sCtx.fillStyle = options.backgroundHex || '#ffffff';
    sCtx.fillRect(0, 0, pW, pH);

    // Cover crop centered with optional zoom and vertical pan
    const zoom = Math.max(1, Math.min(2, options.zoom ?? 1));
    const scale = Math.max(pW / bitmap.width, pH / bitmap.height) * zoom;
    const drawW = bitmap.width * scale;
    const drawH = bitmap.height * scale;
    const dx = (pW - drawW) / 2;
    const dy = (pH - drawH) / 2 + (options.offsetY ?? 0) * pH;
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(bitmap, dx, dy, drawW, drawH);

    let outputCanvas = single;
    let copies = 1;

    if (options.mode === 'sheet4x6') {
      const sheetW = 1800; // 6 in * 300 DPI
      const sheetH = 1200; // 4 in * 300 DPI
      const gap = 28;
      const layout = computeSheetLayout(sheetW, sheetH, pW, pH, gap, 44);
      copies = layout.total;

      const sheet = document.createElement('canvas');
      sheet.width = sheetW;
      sheet.height = sheetH;
      const ctx = sheet.getContext('2d');
      if (!ctx) throw new Error('Could not initialize print sheet canvas.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sheetW, sheetH);

      for (let r = 0; r < layout.rows; r += 1) {
        for (let c = 0; c < layout.cols; c += 1) {
          const x = layout.offsetX + c * (pW + gap);
          const y = layout.offsetY + r * (pH + gap);
          ctx.drawImage(single, x, y);
          ctx.save();
          ctx.strokeStyle = '#cbd5e1';
          ctx.setLineDash([8, 6]);
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, pW, pH);
          ctx.restore();
        }
      }
      single.width = 0;
      single.height = 0;
      outputCanvas = sheet;
    }

    const outW = outputCanvas.width;
    const outH = outputCanvas.height;

    if (options.targetKb && options.targetKb >= 5 && options.mode === 'single') {
      const res = await compressSourceToTargetKb(outputCanvas, {
        targetKb: options.targetKb,
        format: 'image/jpeg',
        backgroundHex: options.backgroundHex,
        allowDownscale: false,
      });
      outputCanvas.width = 0;
      outputCanvas.height = 0;
      return { blob: res.blob, width: res.width, height: res.height, copies, hitTargetKb: res.hitTarget };
    }

    const blob = await canvasToBlobAsync(outputCanvas, 'image/jpeg', 0.94);
    outputCanvas.width = 0;
    outputCanvas.height = 0;
    return { blob, width: outW, height: outH, copies };
  } finally {
    bitmap.close();
  }
}

export async function createSampleImageFile(filename = 'amchipdf-sample-photo.png'): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not generate sample image.');

  // Crisp editorial geometric studio graphic (high visual detail for testing compression/resize)
  const grad = ctx.createLinearGradient(0, 0, 1200, 900);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.55, '#4c1d95');
  grad.addColorStop(1, '#c23824');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 900);

  // Soft horizon sun + layered mountain silhouettes
  ctx.fillStyle = 'rgba(255, 244, 214, 0.92)';
  ctx.beginPath();
  ctx.arc(820, 290, 115, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(30, 27, 75, 0.65)';
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.lineTo(290, 390);
  ctx.lineTo(540, 560);
  ctx.lineTo(860, 420);
  ctx.lineTo(1200, 580);
  ctx.lineTo(1200, 900);
  ctx.lineTo(0, 900);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.lineTo(420, 500);
  ctx.lineTo(760, 690);
  ctx.lineTo(1060, 540);
  ctx.lineTo(1200, 650);
  ctx.lineTo(1200, 900);
  ctx.lineTo(0, 900);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 54px system-ui, -apple-system, sans-serif';
  ctx.fillText('AmchiImage Studio', 72, 130);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '500 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('1200 × 900 px · Sample Photo for Testing', 72, 178);

  const blob = await canvasToBlobAsync(canvas, 'image/png', 1);
  canvas.width = 0;
  canvas.height = 0;
  return new File([blob], filename, { type: 'image/png' });
}
