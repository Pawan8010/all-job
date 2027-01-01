/**
 * Hindi/Marathi (Devanagari) and ₹ support for PDFs built with pdf-lib.
 *
 * pdf-lib's built-in fonts only cover Latin, and its drawText ignores glyph offsets, which
 * misplaces Devanagari vowel signs. Here fontkit shapes those runs and each glyph is placed
 * exactly. Latin text still uses the built-in fonts, so the Noto font and fontkit are only
 * loaded when a document needs them.
 *
 * Call prepareText(doc, text) once after creating a document, then drawText/textWidth.
 */
import {
  PDFFont,
  PDFHexString,
  PDFName,
  PDFOperator,
  PDFOperatorNames,
  beginText,
  endText,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setFillingColor,
  setFontAndSize,
  setGraphicsState,
  setTextMatrix,
  showText,
  type PDFDocument,
  type PDFPage,
  type PDFPageDrawTextOptions,
} from 'pdf-lib';

type Weight = 'Regular' | 'Bold';
interface Shaped {
  glyphs: Array<{ advanceWidth: number }>;
  positions: Array<{ xAdvance: number; xOffset: number; yOffset: number }>;
}
interface ShapingFont {
  font: PDFFont;
  layout: (text: string) => Shaped;
  unitsPerEm: number;
}

const NEEDS_FONT = /[\u0900-\u097F\u20B9]/;
const RUNS = /[\u0900-\u097F\u20B9][\u0900-\u097F\u20B9\u200C\u200D]*/g;

let loadFontBytes = async (weight: Weight): Promise<Uint8Array> => {
  const res = await fetch(`/fonts/NotoSansDevanagari-${weight}.ttf`);
  if (!res.ok) throw new Error('Could not load the Hindi/Marathi font. Check your connection and try again.');
  return new Uint8Array(await res.arrayBuffer());
};

/** Node has no site origin to fetch from, so the server reads the font from disk. */
export function setFontLoader(loader: typeof loadFontBytes): void {
  loadFontBytes = loader;
}

const fontsByDoc = new WeakMap<PDFDocument, Record<Weight, ShapingFont>>();
const fontKeysByPage = new WeakMap<PDFPage, Map<PDFFont, PDFName>>();

/** Embeds the Devanagari font when the text needs it. Accepts any data that will be drawn. */
export async function prepareText(doc: PDFDocument, content: unknown): Promise<void> {
  const text = typeof content === 'string' ? content : JSON.stringify(content) ?? '';
  if (fontsByDoc.has(doc) || !NEEDS_FONT.test(text)) return;

  const [{ create }, regular, bold] = await Promise.all([
    import('fontkit'),
    loadFontBytes('Regular'),
    loadFontBytes('Bold'),
  ]);
  const open = (bytes: Uint8Array) => create(bytes as never) as any;

  // pdf-lib expects fontkit 1's streaming subset API; fontkit 3 returns the bytes directly.
  doc.registerFontkit({
    create(bytes: Uint8Array) {
      const font = open(bytes);
      const createSubset = font.createSubset.bind(font);
      font.createSubset = () => {
        const subset = createSubset();
        subset.encodeStream = () => {
          const handlers: Record<string, (value?: unknown) => void> = {};
          const stream = {
            on(event: string, handler: (value?: unknown) => void) {
              handlers[event] = handler;
              return stream;
            },
          };
          queueMicrotask(() => {
            try {
              handlers.data(subset.encode());
              handlers.end();
            } catch (err) {
              handlers.error(err);
            }
          });
          return stream;
        };
        return subset;
      };
      return font;
    },
  } as never);

  const embed = async (bytes: Uint8Array): Promise<ShapingFont> => {
    const shaper = open(bytes);
    const cache = new Map<string, Shaped>();
    return {
      font: await doc.embedFont(bytes, { subset: true }),
      unitsPerEm: shaper.unitsPerEm,
      layout(run) {
        let shaped = cache.get(run);
        if (!shaped) cache.set(run, (shaped = shaper.layout(run) as Shaped));
        return shaped;
      },
    };
  };
  fontsByDoc.set(doc, { Regular: await embed(regular), Bold: await embed(bold) });
}

function shapingFontFor(font: PDFFont): ShapingFont | undefined {
  return fontsByDoc.get(font.doc)?.[/bold/i.test(font.name) ? 'Bold' : 'Regular'];
}

function splitRuns(text: string): Array<{ text: string; shaped: boolean }> {
  const out: Array<{ text: string; shaped: boolean }> = [];
  let last = 0;
  // Joiners outside Devanagari are invisible and not encodable in the built-in fonts.
  const pushLatin = (s: string) => {
    const clean = s.replace(/[\u200C\u200D]/g, '');
    if (clean) out.push({ text: clean, shaped: false });
  };
  for (const match of text.matchAll(RUNS)) {
    pushLatin(text.slice(last, match.index));
    out.push({ text: match[0], shaped: true });
    last = match.index + match[0].length;
  }
  pushLatin(text.slice(last));
  return out;
}

function runWidth(shaping: ShapingFont, run: string, size: number): number {
  const units = shaping.layout(run).positions.reduce((sum, p) => sum + p.xAdvance, 0);
  return (units * size) / shaping.unitsPerEm;
}

/** Drop-in for font.widthOfTextAtSize that also measures Devanagari. */
export function textWidth(font: PDFFont, text: string, size: number): number {
  const shaping = shapingFontFor(font);
  if (!shaping) return font.widthOfTextAtSize(text, size);
  return splitRuns(text).reduce(
    (sum, run) => sum + (run.shaped ? runWidth(shaping, run.text, size) : font.widthOfTextAtSize(run.text, size)),
    0
  );
}

/** Splits text where a line may break without separating a letter from its vowel signs. */
export function graphemes(text: string): string[] {
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return Array.from(text);
  const out: string[] = [];
  for (const { segment } of new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(text)) {
    // Keep conjuncts whole: older engines split after the virama.
    if (/\u094D[\u200C\u200D]?$/.test(out[out.length - 1] ?? '')) out[out.length - 1] += segment;
    else out.push(segment);
  }
  return out;
}

/** Drop-in for page.drawText that also draws Devanagari. */
export function drawText(
  page: PDFPage,
  text: string,
  options: PDFPageDrawTextOptions & { font: PDFFont; size: number; x: number; y: number }
): void {
  const { font, size } = options;
  const shaping = shapingFontFor(font);
  if (!shaping || !NEEDS_FONT.test(text)) {
    page.drawText(text, options);
    return;
  }

  const angle = ((options.rotate?.angle ?? 0) * (options.rotate?.type === 'radians' ? 180 / Math.PI : 1) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const lineHeight = options.lineHeight ?? font.heightAtSize(size);

  text.split(/\r?\n/).forEach((line, lineIndex) => {
    let along = 0;
    const down = -lineIndex * lineHeight;
    const at = (dx: number, dy: number): [number, number] => [
      options.x + dx * cos - (down + dy) * sin,
      options.y + dx * sin + (down + dy) * cos,
    ];
    for (const run of splitRuns(line)) {
      if (!run.shaped) {
        const [x, y] = at(along, 0);
        page.drawText(run.text, { ...options, x, y });
        along += font.widthOfTextAtSize(run.text, size);
        continue;
      }
      drawShapedRun(page, shaping, run.text, options, (dx, dy) => at(along + dx, dy), cos, sin);
      along += runWidth(shaping, run.text, size);
    }
  });
}

function drawShapedRun(
  page: PDFPage,
  shaping: ShapingFont,
  run: string,
  options: PDFPageDrawTextOptions & { size: number },
  at: (dx: number, dy: number) => [number, number],
  cos: number,
  sin: number
): void {
  let keys = fontKeysByPage.get(page);
  if (!keys) fontKeysByPage.set(page, (keys = new Map()));
  let key = keys.get(shaping.font);
  if (!key) keys.set(shaping.font, (key = page.node.newFontDictionary('NotoDevanagari', shaping.font.ref)));

  const { positions, glyphs } = shaping.layout(run);
  const codes = shaping.font.encodeText(run).asString().match(/.{4}/g) ?? [];
  const scale = options.size / shaping.unitsPerEm;
  // ActualText keeps copy and search correct: glyphs are in visual, not reading, order.
  const actualText = PDFHexString.fromText(run).toString();

  const ops: PDFOperator[] = [
    PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [PDFName.of('Span'), `<</ActualText ${actualText}>>`]),
    pushGraphicsState(),
  ];
  if (options.opacity !== undefined) {
    const state = page.doc.context.obj({ Type: 'ExtGState', ca: options.opacity });
    ops.push(setGraphicsState(page.node.newExtGState('GS', state)));
  }
  ops.push(beginText(), setFillingColor(options.color ?? rgb(0, 0, 0)), setFontAndSize(key, options.size));

  // Glyphs at their natural position are written together; others get their own position.
  let pen = 0;
  let pending = '';
  let natural = false;
  const flush = () => {
    if (pending) ops.push(showText(PDFHexString.of(pending)));
    pending = '';
  };
  positions.forEach((pos, i) => {
    const offset = pos.xOffset !== 0 || pos.yOffset !== 0;
    if (!natural || offset) {
      flush();
      const [x, y] = at((pen + pos.xOffset) * scale, pos.yOffset * scale);
      ops.push(setTextMatrix(cos, sin, -sin, cos, x, y));
    }
    pending += codes[i];
    pen += pos.xAdvance;
    natural = !offset && pos.xAdvance === glyphs[i].advanceWidth;
  });
  flush();
  ops.push(endText(), popGraphicsState(), PDFOperator.of(PDFOperatorNames.EndMarkedContent));
  page.pushOperators(...ops);
}
