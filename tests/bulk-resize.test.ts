import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { encodeGif, outputName, planResize, setImageDpi, type BulkSettings } from '../src/lib/bulkResize.ts';

const base: BulkSettings = {
  unit: 'px', width: 400, height: 400, dpi: 300, mode: 'fit', format: 'jpg', quality: 90, background: null,
};
const PNG = Uint8Array.from(
  Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
);

describe('bulk resize sizing', () => {
  const size = (w: number, h: number, s: Partial<BulkSettings>) => {
    const { width, height } = planResize(w, h, { ...base, ...s });
    return [width, height];
  };

  it('converts percent, pixels, centimetres and inches', () => {
    expect(size(1000, 500, { unit: 'percent', width: 50, height: null })).toEqual([500, 250]);
    expect(size(1000, 500, { unit: 'percent', width: 50, height: 20, mode: 'stretch' })).toEqual([500, 100]);
    expect(size(1000, 500, { unit: 'in', width: 2, height: 1 })).toEqual([600, 300]);
    expect(size(1000, 500, { unit: 'cm', width: 3.5, height: 4.5 })).toEqual([413, 531]);
  });

  it('keeps proportions when one side is empty', () => {
    expect(size(1000, 500, { width: 300, height: null })).toEqual([300, 150]);
    expect(size(1000, 500, { width: null, height: 300 })).toEqual([600, 300]);
  });

  it('fits, crops and stretches', () => {
    expect(planResize(1000, 500, base).dest).toEqual({ x: 0, y: 100, w: 400, h: 200 });
    expect(planResize(1000, 500, { ...base, mode: 'crop' })).toMatchObject({
      source: { x: 250, y: 0, w: 500, h: 500 },
      dest: { x: 0, y: 0, w: 400, h: 400 },
    });
    expect(planResize(1000, 500, { ...base, mode: 'stretch' })).toMatchObject({
      source: { x: 0, y: 0, w: 1000, h: 500 },
      dest: { x: 0, y: 0, w: 400, h: 400 },
    });
  });

  it('rejects missing, oversized and invalid values instead of guessing', () => {
    expect(() => size(10, 10, { width: null, height: null })).toThrow(/width or a height/);
    expect(() => size(10, 10, { width: Number.NaN, height: 0 })).toThrow(/width or a height/);
    expect(() => size(10, 10, { width: 9000, height: 10 })).toThrow(/too large/);
    expect(() => size(10, 10, { width: 7900, height: 7900 })).toThrow(/too large/);
    expect(() => size(10, 10, { dpi: 0 })).toThrow(/DPI/);
  });
});

describe('image files', () => {
  it('writes DPI into PNG once and leaves it readable', async () => {
    const out = setImageDpi(setImageDpi(PNG, 72), 300);
    expect(out.length).toBe(PNG.length + 21);
    const at = Buffer.from(out).indexOf('pHYs');
    expect(Buffer.from(out).readUInt32BE(at + 4)).toBe(11811);
    await expect((await PDFDocument.create()).embedPng(out)).resolves.toBeTruthy();
  });

  it('writes DPI into JPG with or without a JFIF header', () => {
    const jfif = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
    for (const input of [jfif, Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])]) {
      const out = Buffer.from(setImageDpi(input, 300));
      expect(out.length).toBe(22);
      expect([out[13], out.readUInt16BE(14), out.readUInt16BE(16)]).toEqual([1, 300, 300]);
    }
  });

  it('encodes GIFs, including fully transparent ones', async () => {
    const solid = await encodeGif(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]), 2, 1);
    expect(Buffer.from(solid.subarray(0, 6)).toString()).toBe('GIF89a');
    expect((await encodeGif(new Uint8ClampedArray(16), 2, 2)).length).toBeGreaterThan(20);
  });

  it('gives unique, safe names and keeps Hindi names', () => {
    const used = new Set<string>();
    expect(outputName('a.png', 'jpg', used)).toBe('a-resized.jpg');
    expect(outputName('A.bmp', 'jpg', used)).toBe('A-resized-2.jpg');
    expect(outputName('फोटो.jpg', 'gif', used)).toBe('फोटो-resized.gif');
    expect(outputName('../x:y.png', 'png', used)).toBe('..-x-y-resized.png');
  });
});
