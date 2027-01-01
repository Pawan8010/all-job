/** Original meme layouts drawn in code, so there are no borrowed film or celebrity pictures. */
export interface MemeBox {
  label: string;
  sample: string;
  /** Centre and width as a share of the picture. */
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
}
export interface MemeTemplate {
  id: string;
  title: string;
  tags: string;
  width: number;
  height: number;
  boxes: MemeBox[];
  paint: (ctx: CanvasRenderingContext2D) => void;
}

const emoji = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) => {
  ctx.font = `${size}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(text, x, y);
};
const fill = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
const DARK = '#1d1d22';

/** Rows with a face on the left and text on the right. */
function rows(id: string, title: string, tags: string, faces: string[], tints: string[], samples: string[]): MemeTemplate {
  const row = 250;
  return {
    id, title, tags, width: 800, height: row * faces.length,
    boxes: faces.map((_, i) => ({ label: `Line ${i + 1}`, sample: samples[i], x: 0.67, y: (i + 0.5) / faces.length, w: 0.6, h: 0.8 / faces.length, color: DARK })),
    paint(ctx) {
      faces.forEach((face, i) => {
        fill(ctx, tints[i % tints.length], 0, i * row, 270, row);
        fill(ctx, '#ffffff', 270, i * row, 530, row);
        fill(ctx, DARK, 0, i * row, 800, 4);
        emoji(ctx, face, 135, i * row + row / 2 + 6, 140);
      });
    },
  };
}

/** Two halves side by side with a caption above each face. */
function versus(id: string, title: string, tags: string, left: [string, string], right: [string, string], samples: [string, string]): MemeTemplate {
  return {
    id, title, tags, width: 900, height: 600,
    boxes: [
      { label: 'Left', sample: samples[0], x: 0.25, y: 0.18, w: 0.44, h: 0.28, color: DARK },
      { label: 'Right', sample: samples[1], x: 0.75, y: 0.18, w: 0.44, h: 0.28, color: DARK },
    ],
    paint(ctx) {
      fill(ctx, left[1], 0, 0, 450, 600);
      fill(ctx, right[1], 450, 0, 450, 600);
      fill(ctx, '#ffffff', 447, 0, 6, 600);
      emoji(ctx, left[0], 225, 400, 220);
      emoji(ctx, right[0], 675, 400, 220);
    },
  };
}

/** One big face with text above and below. */
function single(id: string, title: string, tags: string, face: string, tint: [string, string], samples: [string, string]): MemeTemplate {
  return {
    id, title, tags, width: 800, height: 800,
    boxes: [
      { label: 'Top text', sample: samples[0], x: 0.5, y: 0.13, w: 0.92, h: 0.2 },
      { label: 'Bottom text', sample: samples[1], x: 0.5, y: 0.87, w: 0.92, h: 0.2 },
    ],
    paint(ctx) {
      const glow = ctx.createRadialGradient(400, 400, 40, 400, 400, 560);
      glow.addColorStop(0, tint[0]);
      glow.addColorStop(1, tint[1]);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 800, 800);
      emoji(ctx, face, 400, 410, 330);
    },
  };
}

export const MEME_TEMPLATES: MemeTemplate[] = [
  rows('no-yes', 'No, yes', 'choice prefer reject like approve nahi haan', ['🙅', '😎'], ['#f7c5bd', '#c9ecd0'], ['Starting work on time', 'One more chai first']),
  rows('brain-levels', 'Levels of genius', 'smart brain galaxy idea expanding', ['🙂', '🤓', '🧠', '🤯'], ['#e6e8f5', '#cfd9ff', '#c8b9ff', '#ffd59e'], ['Reading the notes', 'Watching a video', 'Asking a friend', 'Guessing C every time']),
  rows('plan-steps', 'The plan goes wrong', 'plan fail steps plot twist', ['📝', '🚀', '💥'], ['#dcebff', '#d5f3dd', '#ffd1c4'], ['Make a plan', 'Follow the plan', 'The plan was for last week']),
  rows('mood-week', 'Mood through the week', 'monday friday office work mood', ['😭', '😐', '🥳'], ['#cfdcf0', '#eceae2', '#ffe3a8'], ['Monday', 'Wednesday', 'Friday, 6 pm']),
  versus('expectation-reality', 'Expectation and reality', 'expectation reality before after', ['🤩', '#ffe9b0'], ['🫠', '#cdd6e6'], ['Expectation', 'Reality']),
  versus('them-me', 'Them and me', 'friends others me compare', ['🏃', '#d2f0dc'], ['🛌', '#d9d5f3'], ['Them: 5 am run', 'Me']),
  versus('before-after-exam', 'Before and after the exam', 'exam student result study', ['📚', '#d8e8ff'], ['💀', '#f0d0d0'], ['Before the exam', 'After the exam']),
  versus('salary', 'Salary day', 'salary money month rich poor', ['🤑', '#d0f0c8'], ['🥲', '#e5dccf'], ['1st of the month', '5th of the month']),
  single('this-is-fine', 'Everything is fine', 'fire fine calm problem deadline', '🔥', ['#ffd36b', '#c23824'], ['Deadline is today', 'Everything is under control']),
  single('waiting', 'Still waiting', 'waiting skeleton late reply forever', '💀', ['#8d98b3', '#272b3d'], ['Me waiting for', '"5 minutes, almost there"']),
  single('suspicious', 'Hmm, suspicious', 'doubt suspicious thinking', '🤨', ['#fff0a8', '#d69a2d'], ['"It works on my machine"', 'Does it though?']),
  single('big-brain', 'Shocking discovery', 'shock surprised wow', '😱', ['#c8e7ff', '#3f5fc4'], ['When you check the price', 'and it says "per month"']),
  {
    id: 'breaking-news', title: 'Breaking news', tags: 'news tv headline breaking', width: 1000, height: 600,
    boxes: [
      { label: 'Headline', sample: 'Local man opens fridge again', x: 0.5, y: 0.79, w: 0.94, h: 0.13, color: DARK },
      { label: 'Ticker', sample: 'Still nothing new inside', x: 0.5, y: 0.935, w: 0.94, h: 0.08, color: '#ffffff' },
    ],
    paint(ctx) {
      fill(ctx, '#24407e', 0, 0, 1000, 600);
      fill(ctx, '#31539f', 560, 0, 440, 420);
      emoji(ctx, '👨‍💼', 300, 220, 260);
      emoji(ctx, '📺', 780, 210, 170);
      fill(ctx, '#c8102e', 0, 360, 330, 60);
      ctx.fillStyle = '#fff';
      ctx.font = '700 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BREAKING NEWS', 165, 392);
      fill(ctx, '#ffffff', 0, 420, 1000, 108);
      fill(ctx, '#c8102e', 0, 528, 1000, 72);
    },
  },
  {
    id: 'two-buttons', title: 'Hard choice', tags: 'two buttons decision choose difficult', width: 800, height: 800,
    boxes: [
      { label: 'Left button', sample: 'Sleep', x: 0.27, y: 0.21, w: 0.34, h: 0.2, color: '#ffffff' },
      { label: 'Right button', sample: 'One more episode', x: 0.73, y: 0.21, w: 0.34, h: 0.2, color: '#ffffff' },
      { label: 'Who is choosing', sample: 'Me at 2 am', x: 0.5, y: 0.93, w: 0.9, h: 0.1 },
    ],
    paint(ctx) {
      fill(ctx, '#dfe4ee', 0, 0, 800, 800);
      for (const x of [216, 584]) {
        ctx.fillStyle = '#8f1d12';
        ctx.beginPath(); ctx.ellipse(x, 184, 160, 112, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#d63a28';
        ctx.beginPath(); ctx.ellipse(x, 168, 160, 108, 0, 0, 7); ctx.fill();
      }
      emoji(ctx, '😰', 400, 530, 300);
    },
  },
];

/** Makes the text as large as fits its box, then draws it. */
export function drawMemeText(ctx: CanvasRenderingContext2D, text: string, box: MemeBox, scale: number): void {
  if (!text.trim()) return;
  const { width: W, height: H } = ctx.canvas;
  const [maxW, maxH] = [box.w * W, box.h * H];
  const font = (size: number) => `900 ${size}px "Arial Black","Nirmala UI","Noto Sans Devanagari",sans-serif`;
  const wrap = (size: number) => {
    ctx.font = font(size);
    const lines: string[] = [];
    for (const part of text.split('\n')) {
      let line = '';
      for (const word of part.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > maxW) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    return lines;
  };
  let size = Math.round(Math.min(maxH * 0.8, W * 0.095) * scale);
  let lines = wrap(size);
  while (size > 12 && (lines.length * size * 1.15 > maxH || lines.some((l) => ctx.measureText(l).width > maxW))) {
    size -= 2;
    lines = wrap(size);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  lines.forEach((line, i) => {
    const x = box.x * W;
    const y = box.y * H + (i - (lines.length - 1) / 2) * size * 1.15;
    if (!box.color) {
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(3, size / 7);
      ctx.strokeText(line, x, y);
    }
    ctx.fillStyle = box.color ?? '#fff';
    ctx.fillText(line, x, y);
  });
}
