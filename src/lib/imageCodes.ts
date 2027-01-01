/** SVG rendering and QR reading. Everything happens in the browser. */

function parseSvg(text: string): SVGSVGElement {
  const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  if (root.nodeName.toLowerCase() !== 'svg' || root.getElementsByTagName('parsererror').length > 0) {
    throw new Error('This is not a valid SVG file.');
  }
  return root as unknown as SVGSVGElement;
}

export function parseSvgSize(text: string): { width: number; height: number } {
  const svg = parseSvg(text);
  const length = (name: string) => {
    const match = /^\s*([\d.]+)(px)?\s*$/.exec(svg.getAttribute(name) ?? '');
    return match ? Number(match[1]) : 0;
  };
  const box = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const [boxW, boxH] = box.length === 4 && box[2] > 0 && box[3] > 0 ? [box[2], box[3]] : [0, 0];
  const width = length('width') || (length('height') && boxH ? (length('height') * boxW) / boxH : boxW) || 300;
  const height = length('height') || (boxW ? (width * boxH) / boxW : 0) || 150;
  return { width, height };
}

/** Draws through an <img>, where browsers never run scripts or load outside files from an SVG. */
export async function svgToPng(
  text: string,
  width: number,
  background: string | null
): Promise<{ blob: Blob; width: number; height: number }> {
  const svg = parseSvg(text);
  const size = parseSvgSize(text);
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round((w * size.height) / size.width));
  if (w > 8000 || h > 8000 || w * h > 50_000_000) throw new Error(`${w} × ${h} px is too large. Choose a smaller width.`);

  // Without a viewBox, changing the size would crop the drawing instead of scaling it.
  if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`);
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error('This SVG could not be drawn.');
    });
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(image, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('This SVG could not be converted.');
    return { blob, width: w, height: h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function scanQrCanvas(canvas: HTMLCanvasElement): Promise<string | null> {
  const { default: jsQR } = await import('jsqr');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data ?? null;
}

export async function scanQrFile(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This file is damaged or is not a supported image.');
  });
  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    // Large photos often read better when shrunk, and small codes when left alone, so try a few sizes.
    for (const target of [1000, 1800, 500]) {
      const scale = Math.min(1, target / longest);
      const margin = 20; // codes cropped to their edge need a white border to be found
      const canvas = document.createElement('canvas');
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      canvas.width = w + margin * 2;
      canvas.height = h + margin * 2;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, margin, margin, w, h);
      const found = await scanQrCanvas(canvas);
      if (found !== null) return found;
    }
    throw new Error('No QR code was found. Try a sharper, closer picture.');
  } finally {
    bitmap.close();
  }
}
