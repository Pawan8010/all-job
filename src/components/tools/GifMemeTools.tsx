import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Download, Loader2, Search, X } from 'lucide-react';
import { SiteLink } from '../SiteLink';
import { FileDropzone } from '../FileDropzone';
import { fetchPublicConfig } from '../../lib/api';
import { downloadBlob, formatBytes } from '../../lib/files';
import { drawContained, encodeFrames } from '../../lib/gifs';
import { useVariant } from './VariantContext';
import { MEME_TEMPLATES, drawMemeText, type MemeBox, type MemeTemplate } from '../../lib/memes';
import { Field, SelectField, ToolPage, buttonClass, inputClass, panelClass, quietButtonClass, readNumber } from './toolKit';

const TEMPLATE_KEY = 'amchi_meme_template';
const two = `${panelClass} grid grid-cols-1 sm:grid-cols-2 gap-4`;
const widths = [['240', 'Small (240 px)'], ['360', 'Medium (360 px)'], ['480', 'Large (480 px)'], ['640', 'Very large (640 px)']] as const;
const repeats = [['0', 'Repeat for ever'], ['-1', 'Play once']] as const;

function GifResult({ gif, name }: { gif: { url: string; blob: Blob } | null; name: string }) {
  if (!gif) return null;
  return (
    <div aria-live="polite" className={`${panelClass} space-y-4`}>
      <img src={gif.url} alt="Your GIF" className="max-w-full max-h-[420px] mx-auto" />
      <button type="button" className={buttonClass} onClick={() => downloadBlob(gif.blob, name)}>
        <Download className="w-4 h-4" /> Download GIF ({formatBytes(gif.blob.size)})
      </button>
    </div>
  );
}

function useGif() {
  const [gif, setGif] = useState<{ url: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => void (gif && URL.revokeObjectURL(gif.url)), [gif]);
  const run = async (job: () => Promise<Blob>) => {
    setGif(null);
    setError(null);
    setBusy('Making your GIF…');
    try {
      const blob = await job();
      setGif({ blob, url: URL.createObjectURL(blob) });
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The GIF could not be made.');
    } finally {
      setBusy(null);
    }
  };
  return { gif, setGif, busy, setBusy, error, setError, run };
}

function Busy({ text }: { text: string | null }) {
  return (
    <p role="status" className="text-[14px] text-ink-muted inline-flex items-center gap-2">
      {text && <Loader2 className="w-4 h-4 animate-spin" />} {text}
    </p>
  );
}

function GifMaker() {
  const g = useGif();
  const nextId = useRef(0);
  const [frames, setFrames] = useState<Array<{ id: number; name: string; url: string; bitmap: ImageBitmap }>>([]);
  const [seconds, setSeconds] = useState('0.5');
  const [width, setWidth] = useState('480');
  const [repeat, setRepeat] = useState('0');
  const [background, setBackground] = useState('#ffffff');
  const move = (i: number, by: number) => {
    const next = [...frames];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setFrames(next);
  };
  return (
    <>
      <FileDropzone
        multiple
        accept="image/*"
        label="Select or drop images"
        hint="Add 2 to 60 pictures. They stay on your device."
        compact={frames.length > 0}
        disabled={g.busy !== null}
        error={g.error}
        onFiles={async (list) => {
          g.setError(null);
          const room = 60 - frames.length;
          const added: typeof frames = [];
          let bad = '';
          for (const file of list.slice(0, room)) {
            try {
              const bitmap = await createImageBitmap(file);
              added.push({ id: (nextId.current += 1), name: file.name, url: URL.createObjectURL(file), bitmap });
            } catch {
              bad = `${file.name} could not be opened. `;
            }
          }
          setFrames([...frames, ...added]);
          if (bad || list.length > room) g.setError(bad + (list.length > room ? 'A GIF can have up to 60 pictures.' : ''));
        }}
      />
      {frames.length > 0 && (
        <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {frames.map((f, i) => (
            <li key={f.id} className="p-2 rounded-[8px] border border-line bg-surface">
              <img src={f.url} alt={`Frame ${i + 1}`} className="w-full h-20 object-contain" />
              <div className="mt-2 flex justify-between">
                <button type="button" aria-label={`Move frame ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, -1)} className="p-2 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                <button type="button" aria-label={`Move frame ${i + 1} later`} disabled={i === frames.length - 1} onClick={() => move(i, 1)} className="p-2 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                <button type="button" aria-label={`Remove frame ${i + 1}`} onClick={() => { URL.revokeObjectURL(f.url); f.bitmap.close(); setFrames(frames.filter((x) => x.id !== f.id)); }} className="p-2 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {frames.length > 1 && (
        <>
          <div className={two}>
            <Field label="Seconds for each picture" value={seconds} onChange={setSeconds} />
            <SelectField label="Width" value={width} onChange={setWidth} options={widths} />
            <SelectField label="Repeat" value={repeat} onChange={setRepeat} options={repeats} />
            <SelectField label="Background" value={background} onChange={setBackground} options={[['#ffffff', 'White'], ['#000000', 'Black']]} />
          </div>
          <button
            type="button"
            className={buttonClass}
            disabled={g.busy !== null}
            onClick={() =>
              void g.run(async () => {
                const s = readNumber(seconds, 0.02, 10);
                if (s === null) throw new Error('Enter a time from 0.02 to 10 seconds.');
                const w = Number(width);
                const h = Math.max(1, Math.min(1000, Math.round((w * frames[0].bitmap.height) / frames[0].bitmap.width)));
                return encodeFrames(
                  frames.length,
                  (ctx, i) => drawContained(ctx, frames[i].bitmap, frames[i].bitmap.width, frames[i].bitmap.height, background),
                  { width: w, height: h, delayMs: s * 1000, repeat: Number(repeat) },
                  (n) => g.setBusy(`Picture ${n} of ${frames.length}…`)
                );
              })
            }
          >
            Make GIF
          </button>
        </>
      )}
      <Busy text={g.busy} />
      <GifResult gif={g.gif} name="amchipdf-animation.gif" />
    </>
  );
}

function VideoToGif() {
  const g = useGif();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [length, setLength] = useState(0);
  const [start, setStart] = useState('0');
  const [seconds, setSeconds] = useState('3');
  const [width, setWidth] = useState('360');
  const [fps, setFps] = useState('10');
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const make = async () => {
    const video = videoRef.current!;
    const s = readNumber(start, 0, Math.max(0, length - 0.05));
    const d = readNumber(seconds, 0.2, 15);
    if (s === null) throw new Error(`Enter a start time before the video ends (${length.toFixed(1)} s).`);
    if (d === null) throw new Error('Enter a length from 0.2 to 15 seconds.');
    video.pause();
    const rate = Number(fps);
    const count = Math.max(1, Math.floor(Math.min(d, length - s) * rate));
    const w = Number(width);
    const h = Math.max(1, Math.round((w * video.videoHeight) / video.videoWidth));
    return encodeFrames(
      count,
      async (ctx, i) => {
        const at = Math.min(length - 0.01, s + i / rate);
        if (Math.abs(video.currentTime - at) > 0.001) {
          await new Promise<void>((resolve, reject) => {
            const timer = window.setTimeout(() => reject(new Error('This video could not be read all the way. Try a shorter part.')), 8000);
            video.addEventListener('seeked', () => { window.clearTimeout(timer); resolve(); }, { once: true });
            video.currentTime = at;
          });
        }
        ctx.drawImage(video, 0, 0, w, h);
      },
      { width: w, height: h, delayMs: 1000 / rate, repeat: 0 },
      (n) => g.setBusy(`Frame ${n} of ${count}…`)
    );
  };

  return (
    <>
      <FileDropzone
        accept="video/*"
        label="Select or drop a video"
        hint="MP4, WebM or any video your browser can play. It is never uploaded."
        ctaLabel="Select video"
        compact={Boolean(url)}
        disabled={g.busy !== null}
        error={g.error}
        onFiles={([file]) => {
          g.setGif(null);
          g.setError(null);
          setLength(0);
          setStart('0');
          setUrl(URL.createObjectURL(file));
        }}
      />
      {url && (
        <video
          ref={videoRef}
          src={url}
          controls
          muted
          playsInline
          preload="auto"
          aria-label="Your video"
          className="w-full max-w-xl rounded-[12px] bg-black"
          onLoadedData={(e) => {
            const v = e.currentTarget;
            if (!v.videoWidth || !Number.isFinite(v.duration)) g.setError('This video has no picture or no fixed length, so it cannot be used.');
            else setLength(v.duration);
          }}
          onError={() => g.setError('Your browser cannot play this video. Try an MP4 file.')}
        />
      )}
      {length > 0 && (
        <>
          <div className={two}>
            <div className="flex items-end gap-2">
              <div className="flex-1"><Field label={`Start (seconds, video is ${length.toFixed(1)} s)`} value={start} onChange={setStart} /></div>
              <button type="button" className={quietButtonClass} onClick={() => setStart(videoRef.current!.currentTime.toFixed(1))}>Use current</button>
            </div>
            <Field label="Length (seconds, up to 15)" value={seconds} onChange={setSeconds} />
            <SelectField label="Width" value={width} onChange={setWidth} options={widths} />
            <SelectField label="Smoothness" value={fps} onChange={setFps} options={[['5', '5 frames a second (smallest file)'], ['10', '10 frames a second'], ['15', '15 frames a second'], ['20', '20 frames a second (largest file)']]} />
          </div>
          <button type="button" className={buttonClass} disabled={g.busy !== null} onClick={() => void g.run(make)}>Make GIF</button>
        </>
      )}
      <Busy text={g.busy} />
      <GifResult gif={g.gif} name="amchipdf-video.gif" />
    </>
  );
}

const PHOTO_BOXES: MemeBox[] = [
  { label: 'Top text', sample: '', x: 0.5, y: 0.13, w: 0.94, h: 0.22 },
  { label: 'Bottom text', sample: '', x: 0.5, y: 0.87, w: 0.94, h: 0.22 },
];

function MemePreview({ template }: { template: MemeTemplate }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    canvas.width = template.width;
    canvas.height = template.height;
    const ctx = canvas.getContext('2d')!;
    template.paint(ctx);
    template.boxes.forEach((box) => drawMemeText(ctx, box.sample, box, 1));
  }, [template]);
  return <canvas ref={ref} aria-hidden="true" className="w-full h-44 object-contain" />;
}

function TemplateGrid({ query, onPick }: { query: string; onPick: (t: MemeTemplate) => void }) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const list = MEME_TEMPLATES.filter((t) => words.every((w) => `${t.title} ${t.tags}`.toLowerCase().includes(w)));
  if (!list.length) return <p className={`${panelClass} text-[14px] text-ink`}>No template matches. Try another word, or use your own photo in the Meme Generator.</p>;
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {list.map((t) => (
        <li key={t.id}>
          <button type="button" onClick={() => onPick(t)} className="w-full h-full p-3 rounded-[12px] border border-line bg-surface hover:border-line-strong cursor-pointer text-left">
            <MemePreview template={t} />
            <span className="block mt-2 text-[14px] font-semibold text-ink">{t.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function MemeGenerator() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const [template, setTemplate] = useState<MemeTemplate>(() => {
    let wanted: string | null = null;
    try {
      wanted = sessionStorage.getItem(TEMPLATE_KEY);
      sessionStorage.removeItem(TEMPLATE_KEY);
    } catch {
      // Storage can be blocked; the first template is used.
    }
    return MEME_TEMPLATES.find((t) => t.id === wanted) ?? MEME_TEMPLATES[0];
  });
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const lines = useVariant()?.preset.memeLines;
  const sampleTexts = (t: MemeTemplate) => t.boxes.map((b, i) => (lines ? lines[i] ?? '' : b.sample));
  const [texts, setTexts] = useState<string[]>(() => sampleTexts(template));
  const [size, setSize] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const boxes = photo ? PHOTO_BOXES : template.boxes;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    if (photo) {
      const scale = Math.min(1, 1600 / Math.max(photo.width, photo.height));
      canvas.width = Math.max(1, Math.round(photo.width * scale));
      canvas.height = Math.max(1, Math.round(photo.height * scale));
      ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    } else {
      canvas.width = template.width;
      canvas.height = template.height;
      template.paint(ctx);
    }
    boxes.forEach((box, i) => drawMemeText(ctx, texts[i] ?? '', box, Number(size)));
  }, [photo, template, texts, size, boxes]);

  return (
    <>
      <div ref={editorRef} className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start scroll-mt-20">
        <canvas ref={canvasRef} role="img" aria-label={`Meme: ${texts.filter(Boolean).join(', ')}`} className="max-w-full max-h-[560px] mx-auto rounded-[8px] border border-line" />
        <div className={`${panelClass} space-y-4`}>
          {boxes.map((box, i) => (
            <label key={`${template.id}-${i}`} className="block text-[13px] font-semibold text-ink">
              {box.label}
              <textarea rows={2} value={texts[i] ?? ''} onChange={(e) => setTexts(boxes.map((_, j) => (j === i ? e.target.value : texts[j] ?? '')))} className={`${inputClass} py-2`} />
            </label>
          ))}
          <SelectField label="Text size" value={size} onChange={setSize} options={[['0.7', 'Small'], ['1', 'Normal'], ['1.4', 'Large']]} />
          <button
            type="button"
            className={buttonClass}
            onClick={() => canvasRef.current!.toBlob((blob) => blob && downloadBlob(blob, 'amchipdf-meme.png'), 'image/png')}
          >
            <Download className="w-4 h-4" /> Download meme
          </button>
        </div>
      </div>
      <FileDropzone
        accept="image/*"
        label="Use your own photo"
        hint="It stays on your device. Ask before you make a meme of someone else."
        ctaLabel="Select photo"
        compact
        error={error}
        onFiles={async ([file]) => {
          try {
            setPhoto(await createImageBitmap(file));
            setTexts(['', '']);
            setError(null);
          } catch {
            setError('This file is damaged or is not a supported image.');
          }
        }}
      />
      <h2 className="font-display text-xl font-bold text-ink">Templates</h2>
      <TemplateGrid
        query=""
        onPick={(t) => {
          setPhoto(null);
          setTemplate(t);
          setTexts(sampleTexts(t));
          editorRef.current?.scrollIntoView({ behavior: 'smooth' });
        }}
      />
    </>
  );
}

interface Giphy {
  id: string;
  title: string;
  url: string;
  images: { fixed_height: { url: string; width: string; height: string }; original: { url: string } };
}

function GifsAndMemes({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [key, setKey] = useState('');
  const [gifs, setGifs] = useState<Giphy[]>([]);
  const [more, setMore] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    fetchPublicConfig().then((c) => setKey(c.giphyApiKey ?? '')).catch(() => {});
  }, []);

  const load = async (q: string, offset: number) => {
    const ticket = (latest.current += 1);
    setStatus('Searching…');
    try {
      const params = new URLSearchParams({ api_key: key, q, limit: '24', offset: String(offset), rating: 'pg' });
      const res = await fetch(`https://api.giphy.com/v1/gifs/search?${params}`);
      if (!res.ok) throw new Error();
      const body = (await res.json()) as { data: Giphy[]; pagination: { total_count: number } };
      if (ticket !== latest.current) return;
      setGifs((old) => (offset ? [...old, ...body.data] : body.data));
      setMore(offset + body.data.length < body.pagination.total_count && body.data.length > 0);
      setStatus(!offset && !body.data.length ? 'No GIFs found. Try another word.' : null);
    } catch {
      if (ticket === latest.current) setStatus('GIF search is not available right now. Please try again in a while.');
    }
  };

  const search = (e: FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    setQuery(q);
    setGifs([]);
    setMore(false);
    setStatus(null);
    if (key && q) void load(q, 0);
  };

  return (
    <>
      <form onSubmit={search} role="search" className="flex gap-3">
        <input
          type="search"
          value={text}
          maxLength={50}
          onChange={(e) => {
            setText(e.target.value);
            if (!key) setQuery(e.target.value);
          }}
          placeholder={key ? 'Search GIFs and memes: funny, exam, Monday…' : 'Search memes: exam, salary, Monday…'}
          aria-label="Search GIFs and memes"
          className={`${inputClass} !mt-0 flex-1 min-w-0`}
        />
        <button type="submit" className={buttonClass}><Search className="w-4 h-4" /> Search</button>
      </form>
      <div className="flex flex-wrap gap-3">
        {[['/meme-generator', 'Make a meme'], ['/gif-maker', 'Images to GIF'], ['/video-to-gif', 'Video to GIF']].map(([path, label]) => (
          <SiteLink key={path} to={path} onNavigate={onNavigate} className={quietButtonClass}>{label}</SiteLink>
        ))}
      </div>
      {status && <p role="status" className="text-[14px] text-ink">{status}</p>}
      {gifs.length > 0 && (
        <section aria-label="GIF results" className="space-y-4">
          <p className="text-[13px] font-semibold text-ink-muted">Powered by GIPHY</p>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {gifs.map((gif, i) => (
              <li key={`${gif.id}-${i}`}>
                <a href={gif.url} target="_blank" rel="noopener noreferrer nofollow" title="Open on GIPHY to save or share">
                  <img src={gif.images.fixed_height.url} width={gif.images.fixed_height.width} height={gif.images.fixed_height.height} alt={gif.title || 'GIF'} loading="lazy" className="w-full h-40 object-cover rounded-[8px] bg-surface-muted" />
                </a>
              </li>
            ))}
          </ul>
          {more && <button type="button" className={quietButtonClass} onClick={() => void load(query, gifs.length)}>Show more</button>}
        </section>
      )}
      <h2 className="font-display text-xl font-bold text-ink">Meme templates</h2>
      <TemplateGrid
        query={query}
        onPick={(t) => {
          try {
            sessionStorage.setItem(TEMPLATE_KEY, t.id);
          } catch {
            // The generator opens with its first template instead.
          }
          onNavigate('/meme-generator');
        }}
      />
    </>
  );
}

export function GifMemeTools({ toolId, onNavigate }: { toolId: string; onNavigate: (path: string) => void }) {
  return (
    <ToolPage toolId={toolId}>
      {toolId === 'gif-maker' && <GifMaker />}
      {toolId === 'video-to-gif' && <VideoToGif />}
      {toolId === 'meme-generator' && <MemeGenerator />}
      {toolId === 'gif-memes' && <GifsAndMemes onNavigate={onNavigate} />}
    </ToolPage>
  );
}
