export type BulkUnit = 'percent' | 'px' | 'cm' | 'in';
export type BulkMode = 'fit' | 'crop' | 'stretch';
export type BulkFormat = 'jpg' | 'png' | 'gif' | 'webp';

export interface BulkSettings {
  unit: BulkUnit;
  /** null means "work it out from the other side", keeping the picture's proportions. */
  width: number | null;
  height: number | null;
  dpi: number;
  mode: BulkMode;
  format: BulkFormat;
  quality: number; // 1..100, for JPG and WebP
  background: string | null; // null keeps transparency where the format allows it
}

export interface ResizePlan {
  width: number;
  height: number;
  source: { x: number; y: number; w: number; h: number };
  dest: { x: number; y: number; w: number; h: number };
}

const MAX_SIDE = 8000;
const MAX_PIXELS = 50_000_000;

const MIME: Record<BulkFormat, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
};

/** Works out the output size, which part of the picture is used, and where it is drawn. */
export function planResize(origW: number, origH: number, s: BulkSettings): ResizePlan {
  const valid = (v: number | null) => v !== null && Number.isFinite(v) && v > 0;
  if (!valid(s.width) && !valid(s.height)) throw new Error('Enter a width or a height.');
  if (!(s.dpi >= 1 && s.dpi <= 2400)) throw new Error('Enter a resolution between 1 and 2400 DPI.');

  const toPx = (value: number, original: number): number => {
    if (s.unit === 'percent') return (original * value) / 100;
    if (s.unit === 'cm') return (value / 2.54) * s.dpi;
    if (s.unit === 'in') return value * s.dpi;
    return value;
  };
  const exactW = valid(s.width) ? toPx(s.width!, origW) : (toPx(s.height!, origH) * origW) / origH;
  const exactH = valid(s.height) ? toPx(s.height!, origH) : (exactW * origH) / origW;
  const width = Math.max(1, Math.round(exactW));
  const height = Math.max(1, Math.round(exactH));
  if (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) {
    throw new Error(`${width} × ${height} px is too large. The limit is ${MAX_SIDE} px per side and 50 megapixels.`);
  }

  const source = { x: 0, y: 0, w: origW, h: origH };
  const dest = { x: 0, y: 0, w: width, h: height };
  // With one side left blank the proportions already match, apart from rounding.
  if (valid(s.width) && valid(s.height)) {
    if (s.mode === 'crop') {
      const scale = Math.max(width / origW, height / origH);
      source.w = width / scale;
      source.h = height / scale;
      source.x = (origW - source.w) / 2;
      source.y = (origH - source.h) / 2;
    } else if (s.mode === 'fit') {
      const scale = Math.min(width / origW, height / origH);
      dest.w = Math.max(1, Math.round(origW * scale));
      dest.h = Math.max(1, Math.round(origH * scale));
      dest.x = Math.round((width - dest.w) / 2);
      dest.y = Math.round((height - dest.h) / 2);
    }
  }
  return { width, height, source, dest };
}

function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

/** Stores the print resolution in a JPG (JFIF header) or PNG (pHYs chunk). Other bytes are unchanged. */
export function setImageDpi(bytes: Uint8Array, dpi: number): Uint8Array {
  const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    const density = Math.round(dpi);
    const hasJfif = bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.subarray(6, 10)) === 'JFIF';
    if (hasJfif) {
      const out = bytes.slice();
      out[13] = 1; // dots per inch
      view(out).setUint16(14, density);
      view(out).setUint16(16, density);
      return out;
    }
    const app0 = new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0]);
    view(app0).setUint16(12, density);
    view(app0).setUint16(14, density);
    const out = new Uint8Array(bytes.length + app0.length);
    out.set(bytes.subarray(0, 2));
    out.set(app0, 2);
    out.set(bytes.subarray(2), 2 + app0.length);
    return out;
  }

  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    const perMetre = Math.round(dpi / 0.0254);
    const chunk = new Uint8Array(21);
    chunk.set([0, 0, 0, 9, 0x70, 0x48, 0x59, 0x73]);
    view(chunk).setUint32(8, perMetre);
    view(chunk).setUint32(12, perMetre);
    chunk[16] = 1; // unit: metre
    view(chunk).setUint32(17, crc32(chunk.subarray(4, 17)));
    const parts: Uint8Array[] = [bytes.subarray(0, 33), chunk]; // signature + IHDR, then ours
    for (let at = 33; at + 12 <= bytes.length; ) {
      const size = view(bytes).getUint32(at) + 12;
      const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
      if (type !== 'pHYs') parts.push(bytes.subarray(at, at + size));
      at += size;
    }
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const part of parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }
  return bytes;
}

/** Encodes pixels as a GIF, keeping fully see-through areas transparent. */
export async function encodeGif(rgba: Uint8ClampedArray, width: number, height: number): Promise<Uint8Array> {
  const { GIFEncoder, applyPalette, quantize } = await import('gifenc');
  const palette = quantize(rgba, 255);
  const index = applyPalette(rgba, palette);
  const transparentIndex = palette.length;
  let transparent = false;
  for (let i = 0; i < index.length; i += 1) {
    if (rgba[i * 4 + 3] < 128) {
      index[i] = transparentIndex;
      transparent = true;
    }
  }
  if (transparent) palette.push([255, 255, 255]);
  const gif = GIFEncoder();
  gif.writeFrame(index, width, height, transparent ? { palette, transparent, transparentIndex } : { palette });
  gif.finish();
  return gif.bytes();
}

/** Makes safe, unique output names. Hindi and other non-English names are kept. */
export function outputName(original: string, format: BulkFormat, used: Set<string>, suffix = '-resized'): string {
  const stem =
    original
      .replace(/\.[a-z0-9]{1,5}$/i, '')
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
      .trim()
      .slice(0, 80) || 'image';
  let name = `${stem}${suffix}.${format}`;
  for (let n = 2; used.has(name.toLowerCase()); n += 1) name = `${stem}${suffix}-${n}.${format}`;
  used.add(name.toLowerCase());
  return name;
}

export async function readImageSize(file: File): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This file is damaged or is not a supported image.');
  });
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}

export async function resizeImageFile(
  file: File,
  s: BulkSettings
): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    const plan = planResize(bitmap.width, bitmap.height, s);
    canvas.width = plan.width;
    canvas.height = plan.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not prepare this image.');
    // JPG has no transparency, so it always needs a background.
    const background = s.background ?? (s.format === 'jpg' ? '#ffffff' : null);
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, plan.width, plan.height);
    }
    ctx.imageSmoothingQuality = 'high';
    const { source: a, dest: b } = plan;
    ctx.drawImage(bitmap, a.x, a.y, a.w, a.h, b.x, b.y, b.w, b.h);

    let bytes: Uint8Array;
    if (s.format === 'gif') {
      bytes = await encodeGif(ctx.getImageData(0, 0, plan.width, plan.height).data, plan.width, plan.height);
    } else {
      const quality = Math.min(100, Math.max(1, s.quality)) / 100;
      const encoded = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, MIME[s.format], quality));
      // Browsers fall back to PNG for formats they cannot write (WebP in older Safari).
      if (!encoded || encoded.type !== MIME[s.format]) {
        throw new Error(`Your browser cannot save ${s.format.toUpperCase()} files. Choose another format.`);
      }
      bytes = setImageDpi(new Uint8Array(await encoded.arrayBuffer()), s.dpi);
    }
    return { blob: new Blob([bytes as BlobPart], { type: MIME[s.format] }), width: plan.width, height: plan.height };
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
