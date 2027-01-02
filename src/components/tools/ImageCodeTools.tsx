import { useEffect, useRef, useState } from 'react';
import { Camera, Download, ExternalLink, Pipette, Square } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { outputName } from '../../lib/bulkResize';
import { rgbToFormats } from '../../lib/everyday';
import { downloadBlob, formatBytes } from '../../lib/files';
import { parseSvgSize, scanQrCanvas, scanQrFile, svgToPng } from '../../lib/imageCodes';
import { CopyButton, Field, Results, SelectField, ToolPage, buttonClass, panelClass, quietButtonClass, readNumber } from './toolKit';

const message = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

function HeicToJpg() {
  const [format, setFormat] = useState('jpg');
  const [files, setFiles] = useState<File[]>([]);
  const [done, setDone] = useState<Array<{ name: string; blob: Blob }>>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const convert = async (list: File[], target: string) => {
    setError(null);
    setDone([]);
    const problems: string[] = [];
    const out: Array<{ name: string; blob: Blob }> = [];
    const used = new Set<string>();
    if (list.length > 30) problems.push('Only the first 30 photos were converted.');
    setProgress('Loading the converter…');
    try {
      const { heicTo } = await import('heic-to/csp');
      const batch = list.slice(0, 30);
      for (const [i, file] of batch.entries()) {
        setProgress(`Converting ${i + 1} of ${batch.length}…`);
        try {
          const blob = await heicTo({ blob: file, type: target === 'png' ? 'image/png' : 'image/jpeg', quality: 0.92 });
          out.push({ blob, name: outputName(file.name, target as 'jpg' | 'png', used, '') });
        } catch {
          problems.push(`${file.name} is not a HEIC photo or is damaged.`);
        }
      }
    } catch {
      problems.push('The converter could not load. Check your connection and try again.');
    }
    setDone(out);
    setProgress(null);
    if (problems.length) setError(problems.join(' '));
  };

  const downloadAll = async () => {
    if (done.length === 1) return downloadBlob(done[0].blob, done[0].name);
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    for (const item of done) zip.file(item.name, item.blob);
    downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'STORE' }), 'amchipdf-photos.zip');
  };

  return (
    <>
      <FileDropzone
        multiple
        accept=".heic,.heif,image/heic,image/heif"
        label="Select or drop HEIC photos"
        hint="iPhone HEIC or HEIF photos. They are converted on your device and never uploaded."
        ctaLabel="Select photos"
        onFiles={(list) => {
          setFiles(list);
          void convert(list, format);
        }}
        compact={files.length > 0}
        disabled={progress !== null}
        error={error}
      />
      <div className="flex flex-wrap items-end gap-4">
        <SelectField
          label="Save as"
          value={format}
          onChange={(next) => {
            setFormat(next);
            if (files.length && progress === null) void convert(files, next);
          }}
          options={[['jpg', 'JPG'], ['png', 'PNG']]}
        />
        {done.length > 0 && (
          <button type="button" onClick={() => void downloadAll()} className={buttonClass}>
            <Download className="w-4 h-4" /> {done.length === 1 ? 'Download photo' : `Download all ${done.length} (ZIP)`}
          </button>
        )}
      </div>
      <p role="status" className="text-[14px] text-ink-muted">
        {progress ?? (done.length > 0 ? `${done.length} converted` : '')}
      </p>
      {done.length > 0 && (
        <ul className={`${panelClass} divide-y divide-line !py-1`}>
          {done.map((item) => (
            <li key={item.name} className="flex items-center justify-between gap-3 py-2">
              <span className="text-[14px] text-ink truncate">{item.name}</span>
              <button type="button" onClick={() => downloadBlob(item.blob, item.name)} className={quietButtonClass} aria-label={`Download ${item.name}`}>
                <Download className="w-4 h-4" /> {formatBytes(item.blob.size)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function SvgToPng() {
  const [svg, setSvg] = useState('');
  const [name, setName] = useState('image.svg');
  const [width, setWidth] = useState('1024');
  const [background, setBackground] = useState('none');
  const [preview, setPreview] = useState<{ url: string; blob: Blob; width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!svg) return;
    const w = readNumber(width, 1, 8000);
    if (w === null) {
      setPreview(null);
      setError('Enter a width from 1 to 8000 px.');
      return;
    }
    let active = true;
    svgToPng(svg, w, background === 'none' ? null : background)
      .then((out) => {
        if (!active) return;
        setError(null);
        setPreview({ ...out, url: URL.createObjectURL(out.blob) });
      })
      .catch((err) => {
        if (!active) return;
        setPreview(null);
        setError(message(err, 'This SVG could not be converted.'));
      });
    return () => {
      active = false;
    };
  }, [svg, width, background]);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview.url)), [preview]);

  return (
    <>
      <FileDropzone
        accept=".svg,image/svg+xml"
        label="Select or drop an SVG file"
        hint="Converted on your device. Choose any width without losing sharpness."
        ctaLabel="Select SVG"
        onFiles={async ([file]) => {
          const text = await file.text();
          try {
            setWidth(String(Math.min(8000, Math.max(1, Math.round(parseSvgSize(text).width)))));
            setName(file.name);
            setSvg(text);
          } catch (err) {
            setSvg('');
            setPreview(null);
            setError(message(err, 'This is not a valid SVG file.'));
          }
        }}
        compact={Boolean(svg)}
        error={error}
      />
      {svg && (
        <>
          <div className={`${panelClass} grid grid-cols-1 sm:grid-cols-2 gap-4`}>
            <Field label="Width (px)" value={width} onChange={setWidth} />
            <SelectField
              label="Background"
              value={background}
              onChange={setBackground}
              options={[['none', 'Transparent'], ['#ffffff', 'White'], ['#000000', 'Black']]}
            />
          </div>
          {preview && (
            <div className={`${panelClass} space-y-4`}>
              <img src={preview.url} alt="PNG preview" className="max-h-[320px] max-w-full mx-auto bg-surface-muted" />
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" className={buttonClass} onClick={() => downloadBlob(preview.blob, outputName(name, 'png', new Set(), ''))}>
                  <Download className="w-4 h-4" /> Download PNG
                </button>
                <span className="text-[14px] text-ink-muted tabular-nums">
                  {preview.width} × {preview.height} px · {formatBytes(preview.blob.size)}
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

function QrScanner() {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!scanning) return;
    let active = true;
    let stream: MediaStream | null = null;
    let timer = 0;
    const canvas = document.createElement('canvas');

    const look = async () => {
      const video = videoRef.current;
      if (!active || !video) return;
      if (video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d', { willReadFrequently: true })!.drawImage(video, 0, 0);
        const found = await scanQrCanvas(canvas);
        if (!active) return;
        if (found !== null) {
          setText(found);
          setScanning(false);
          return;
        }
      }
      timer = window.setTimeout(() => void look(), 200);
    };

    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!active || !videoRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        void look();
      } catch {
        if (!active) return;
        setError('The camera could not be opened. Allow camera access, or choose a picture of the code instead.');
        setScanning(false);
      }
    })();

    return () => {
      active = false;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [scanning]);

  // Only web links become clickable: a code can also hold unsafe link types.
  const link = text && /^https?:\/\/\S+$/i.test(text) ? text : null;

  return (
    <>
      <button
        type="button"
        className={buttonClass}
        onClick={() => {
          setError(null);
          setText(null);
          setScanning((on) => !on);
        }}
      >
        {scanning ? <Square className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
        {scanning ? 'Stop camera' : 'Scan with camera'}
      </button>
      {scanning && <video ref={videoRef} muted playsInline aria-label="Camera view" className="w-full max-w-md rounded-[12px] bg-black" />}
      <FileDropzone
        accept="image/*"
        label="Select or drop a picture of a QR code"
        hint="Read on your device. Nothing is uploaded."
        onFiles={async ([file]) => {
          setScanning(false);
          setError(null);
          setText(null);
          try {
            setText(await scanQrFile(file));
          } catch (err) {
            setError(message(err, 'This picture could not be read.'));
          }
        }}
        compact={text !== null}
        error={error}
      />
      {text !== null && (
        <div aria-live="polite" className={`${panelClass} space-y-4`}>
          <h2 className="text-[13px] font-semibold text-ink-muted">This code contains</h2>
          <p className="text-[17px] text-ink whitespace-pre-wrap break-all">{text || '(nothing)'}</p>
          <div className="flex flex-wrap gap-3">
            <CopyButton text={text} />
            {link && (
              <a href={link} target="_blank" rel="noopener noreferrer nofollow" className={quietButtonClass}>
                <ExternalLink className="w-4 h-4" /> Open link
              </a>
            )}
          </div>
          {link && <p className="text-[13px] text-ink-muted">Check the address before opening it. Codes can lead to fake payment or login pages.</p>}
        </div>
      )}
    </>
  );
}

const BARCODES: Record<string, { label: string; sample: string; help: string }> = {
  CODE128: { label: 'Code 128 (letters and numbers)', sample: 'AMCHI-1001', help: 'English letters, numbers and symbols.' },
  EAN13: { label: 'EAN-13 (retail products)', sample: '890123456789', help: '12 digits. The 13th check digit is added for you.' },
  UPC: { label: 'UPC-A (US retail)', sample: '03600029145', help: '11 digits. The 12th check digit is added for you.' },
  CODE39: { label: 'Code 39 (labels and inventory)', sample: 'AMCHI 1001', help: 'Capital letters, numbers and - . $ / + % or space.' },
  ITF14: { label: 'ITF-14 (cartons)', sample: '1890123456789', help: '13 digits. The 14th check digit is added for you.' },
};

function BarcodeGenerator() {
  const [format, setFormat] = useState('CODE128');
  const [value, setValue] = useState(BARCODES.CODE128.sample);
  // null until the barcode library has loaded
  const [valid, setValid] = useState<boolean | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let active = true;
    void import('jsbarcode').then(({ default: JsBarcode }) => {
      if (!active || !svgRef.current) return;
      let ok = false;
      try {
        JsBarcode(svgRef.current, value, { format, width: 3, height: 120, margin: 20, valid: (v) => (ok = v) });
      } catch {
        ok = false;
      }
      setValid(ok && value !== '');
    });
    return () => {
      active = false;
    };
  }, [format, value]);

  const source = () => {
    const copy = svgRef.current!.cloneNode(true) as SVGSVGElement;
    copy.removeAttribute('class');
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(copy);
  };

  return (
    <>
      <div className={`${panelClass} grid grid-cols-1 sm:grid-cols-2 gap-4`}>
        <SelectField
          label="Type"
          value={format}
          onChange={(next) => {
            setFormat(next);
            setValue(BARCODES[next].sample);
          }}
          options={Object.entries(BARCODES).map(([id, b]) => [id, b.label] as const)}
        />
        <Field label="Text or number" type="text" value={value} onChange={setValue} />
        <p className="sm:col-span-2 text-[13px] text-ink-muted">{BARCODES[format].help}</p>
      </div>
      <div className={`${panelClass} bg-white overflow-x-auto text-center ${valid ? '' : 'hidden'}`}>
        <svg ref={svgRef} role="img" aria-label={`Barcode for ${value}`} className="inline-block max-w-full h-auto" />
      </div>
      {valid === false && <p role="alert" className="text-[14px] text-bad-text">This value does not fit this barcode type. {BARCODES[format].help}</p>}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!valid}
          className={buttonClass}
          onClick={async () => {
            const text = source();
            downloadBlob((await svgToPng(text, parseSvgSize(text).width * 2, '#ffffff')).blob, 'amchipdf-barcode.png');
          }}
        >
          <Download className="w-4 h-4" /> Download PNG
        </button>
        <button type="button" disabled={!valid} className={quietButtonClass} onClick={() => downloadBlob(new Blob([source()], { type: 'image/svg+xml' }), 'amchipdf-barcode.svg')}>
          <Download className="w-4 h-4" /> Download SVG
        </button>
      </div>
      <p className="text-[13px] text-ink-muted">To sell in shops, product numbers must come from GS1. This tool draws the barcode but does not register a number.</p>
    </>
  );
}

interface EyeDropperApi {
  new (): { open: () => Promise<{ sRGBHex: string }> };
}

function ColorPicker() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [color, setColor] = useState<ReturnType<typeof rgbToFormats> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const EyeDropper = (window as unknown as { EyeDropper?: EyeDropperApi }).EyeDropper;

  const fromHex = (hex: string) => {
    const n = Number.parseInt(hex.slice(1), 16);
    setColor(rgbToFormats((n >> 16) & 255, (n >> 8) & 255, n & 255));
  };

  return (
    <>
      <FileDropzone
        accept="image/*"
        label="Select or drop an image"
        hint="Then tap any spot to get its colour. The image stays on your device."
        onFiles={async ([file]) => {
          setError(null);
          try {
            const bitmap = await createImageBitmap(file);
            const canvas = canvasRef.current!;
            const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            canvas.getContext('2d', { willReadFrequently: true })!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            bitmap.close();
            setColor(null);
            setLoaded(true);
          } catch {
            setError('This file is damaged or is not a supported image.');
          }
        }}
        compact={loaded}
        error={error}
      />
      <canvas
        ref={canvasRef}
        aria-label="Your image. Tap a spot to pick its colour."
        className={`max-w-full max-h-[480px] mx-auto rounded-[8px] cursor-crosshair ${loaded ? 'block' : 'hidden'}`}
        onClick={(e) => {
          const canvas = e.currentTarget;
          const box = canvas.getBoundingClientRect();
          const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * canvas.width)));
          const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(((e.clientY - box.top) / box.height) * canvas.height)));
          const [r, g, b] = canvas.getContext('2d')!.getImageData(x, y, 1, 1).data;
          setColor(rgbToFormats(r, g, b));
        }}
      />
      <div className="flex flex-wrap items-center gap-4">
        {EyeDropper && (
          <button
            type="button"
            className={quietButtonClass}
            // Rejects when the person presses Escape, which needs no message.
            onClick={() => void new EyeDropper().open().then((out) => fromHex(out.sRGBHex)).catch(() => {})}
          >
            <Pipette className="w-4 h-4" /> Pick from screen
          </button>
        )}
        <label className="flex items-center gap-2 text-[14px] font-semibold text-ink">
          Or choose a colour
          <input type="color" value={color?.hex.toLowerCase() ?? '#c23824'} onChange={(e) => fromHex(e.target.value)} className="w-12 h-10 cursor-pointer" />
        </label>
      </div>
      {color && (
        <div className="flex flex-col sm:flex-row gap-4">
          <div aria-hidden="true" className="w-full sm:w-28 h-20 sm:h-auto rounded-[12px] border border-line" style={{ background: color.hex }} />
          <div className="flex-1 space-y-4">
            <Results empty="" items={[['HEX', color.hex], ['RGB', color.rgb], ['HSL', color.hsl]]} />
            <div className="flex flex-wrap gap-3">
              <CopyButton text={color.hex} label="Copy HEX" />
              <CopyButton text={color.rgb} label="Copy RGB" />
              <CopyButton text={color.hsl} label="Copy HSL" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const TOOLS = {
  'heic-to-jpg': HeicToJpg,
  'svg-to-png': SvgToPng,
  'qr-code-scanner': QrScanner,
  'barcode-generator': BarcodeGenerator,
  'image-color-picker': ColorPicker,
};

export function ImageCodeTools({ toolId }: { toolId: string }) {
  const Tool = TOOLS[toolId as keyof typeof TOOLS];
  return (
    <ToolPage toolId={toolId}>
      <Tool />
    </ToolPage>
  );
}
