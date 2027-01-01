/** GIF encoding in the browser. */
export interface GifOptions {
  width: number;
  height: number;
  delayMs: number;
  /** 0 repeats for ever, -1 plays once. */
  repeat: number;
}

export async function encodeFrames(
  count: number,
  draw: (ctx: CanvasRenderingContext2D, index: number) => Promise<void> | void,
  o: GifOptions,
  progress: (done: number) => void
): Promise<Blob> {
  const { GIFEncoder, applyPalette, quantize } = await import('gifenc');
  const canvas = document.createElement('canvas');
  canvas.width = o.width;
  canvas.height = o.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const gif = GIFEncoder();
  for (let i = 0; i < count; i += 1) {
    await draw(ctx, i);
    const { data } = ctx.getImageData(0, 0, o.width, o.height);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), o.width, o.height, { palette, delay: o.delayMs, repeat: o.repeat });
    progress(i + 1);
    // Let the page respond between frames.
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  }
  gif.finish();
  return new Blob([gif.bytes() as BlobPart], { type: 'image/gif' });
}

export function drawContained(ctx: CanvasRenderingContext2D, source: CanvasImageSource, w: number, h: number, background: string): void {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width / w, height / h);
  ctx.drawImage(source, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale);
}
