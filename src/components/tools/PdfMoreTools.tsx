import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Download, Loader2, X } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { downloadBlob, formatBytes, readFileAsUint8Array, sanitizeClientFilename } from '../../lib/files';
import {
  PAPER_SIZES,
  fillForm,
  headerFooterPdf,
  mixPdfs,
  pagesPerSheet,
  readFormFields,
  resizePdf,
  type FormFieldInfo,
  type PaperName,
  type SheetOptions,
} from '../../lib/pdfPages';
import { removePagesPdf } from '../../lib/pdfToolsExtra';
import { compressPdfToTarget, extractPdfImages, measureInk, repairPdf } from '../../lib/pdfBrowser';
import { useVariant } from './VariantContext';
import { Field, SelectField, ToolPage, buttonClass, inputClass, panelClass, quietButtonClass, readNumber } from './toolKit';

interface Loaded {
  name: string;
  bytes: Uint8Array;
}
interface Result {
  blob: Blob;
  name: string;
  note: string;
}

/** Shared state for "choose a file, run one job, download the result". */
function useJob() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const run = async (job: (progress: (text: string) => void) => Promise<Result | void>) => {
    setBusy('Working…');
    setError(null);
    setResult(null);
    try {
      const out = await job(setBusy);
      if (out) setResult(out);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'This file could not be processed.');
    } finally {
      setBusy(null);
    }
  };
  const reset = () => {
    setError(null);
    setResult(null);
  };
  return { busy, error, result, run, reset };
}
type Job = ReturnType<typeof useJob>;

const pdfResult = (bytes: Uint8Array, name: string, suffix: string, note: string): Result => ({
  blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
  name: sanitizeClientFilename(`${name.replace(/\.pdf$/i, '')}-${suffix}.pdf`, 'pdf'),
  note,
});

function Status({ job }: { job: Job }) {
  return (
    <div aria-live="polite">
      {job.busy && (
        <p className="text-[14px] text-ink-muted inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> {job.busy}
        </p>
      )}
      {job.result && (
        <div className={`${panelClass} flex flex-wrap items-center gap-4`}>
          <button type="button" className={buttonClass} onClick={() => downloadBlob(job.result!.blob, job.result!.name)}>
            <Download className="w-4 h-4" /> Download PDF
          </button>
          <span className="text-[14px] text-ink">
            {job.result.note} ({formatBytes(job.result.blob.size)})
          </span>
        </div>
      )}
    </div>
  );
}

/** One PDF in, options, one button, one PDF out. */
function OnePdf({
  job,
  action,
  onRun,
  onLoad,
  ready = true,
  children,
}: {
  job: Job;
  action: string | null;
  onRun?: (file: Loaded) => void;
  onLoad?: (file: Loaded) => void;
  ready?: boolean;
  children?: ReactNode;
}) {
  const [file, setFile] = useState<Loaded | null>(null);
  return (
    <>
      <FileDropzone
        accept=".pdf,application/pdf"
        label="Select or drop a PDF"
        hint="Your PDF stays on your device."
        compact={Boolean(file)}
        disabled={job.busy !== null}
        error={job.error}
        onFiles={async ([picked]) => {
          const next = { name: picked.name, bytes: await readFileAsUint8Array(picked) };
          job.reset();
          setFile(next);
          onLoad?.(next);
        }}
      />
      {file && (
        <>
          <p className="text-[14px] text-ink break-all">
            <strong>{file.name}</strong> · {formatBytes(file.bytes.length)}
          </p>
          {children}
          {action && ready && (
            <button type="button" disabled={job.busy !== null} className={buttonClass} onClick={() => onRun?.(file)}>
              {action}
            </button>
          )}
        </>
      )}
      <Status job={job} />
    </>
  );
}

const two = `${panelClass} grid grid-cols-1 sm:grid-cols-2 gap-4`;
const check = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
  <label className="flex items-center gap-2 text-[14px] text-ink cursor-pointer min-h-[44px]">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-5 h-5" />
    {label}
  </label>
);
const papers = (Object.keys(PAPER_SIZES) as PaperName[]).map((p) => [p, p] as const);

function Resize() {
  const job = useJob();
  const [paper, setPaper] = useState('A4');
  const [width, setWidth] = useState('210');
  const [height, setHeight] = useState('297');
  const [margin, setMargin] = useState('0');
  const [match, setMatch] = useState(true);
  return (
    <OnePdf
      job={job}
      action="Resize PDF"
      onRun={(file) =>
        void job.run(async () => {
          const m = readNumber(margin, 0, 100);
          const [w, h] = [readNumber(width, 20, 2000), readNumber(height, 20, 2000)];
          if (m === null) throw new Error('Enter a margin from 0 to 100 mm.');
          if (paper === 'custom' && (w === null || h === null)) throw new Error('Enter a width and height from 20 to 2000 mm.');
          const mm = 72 / 25.4;
          const [pw, ph] = paper === 'custom' ? [w! * mm, h! * mm] : PAPER_SIZES[paper as PaperName];
          const bytes = await resizePdf(file.bytes, { width: pw, height: ph, marginMm: m, matchOrientation: match });
          return pdfResult(bytes, file.name, paper === 'custom' ? 'resized' : paper.toLowerCase(), 'Every page is now the new size.');
        })
      }
    >
      <div className={two}>
        <SelectField label="New page size" value={paper} onChange={setPaper} options={[...papers, ['custom', 'Custom size (mm)']]} />
        <Field label="Margin (mm)" value={margin} onChange={setMargin} />
        {paper === 'custom' && (
          <>
            <Field label="Width (mm)" value={width} onChange={setWidth} />
            <Field label="Height (mm)" value={height} onChange={setHeight} />
          </>
        )}
        {check('Keep wide pages wide', match, setMatch)}
      </div>
      <p className="text-[13px] text-ink-muted">This changes the paper size. To make the file smaller in KB, use Compress PDF to KB.</p>
    </OnePdf>
  );
}

function CompressToKb() {
  const job = useJob();
  const preset = useVariant()?.preset;
  const [target, setTarget] = useState(String(preset?.kb ?? 200));
  return (
    <OnePdf
      job={job}
      action="Compress PDF"
      onRun={(file) =>
        void job.run(async (progress) => {
          const kb = readNumber(target, 10, 100_000);
          if (kb === null) throw new Error('Enter a size of at least 10 KB.');
          const out = await compressPdfToTarget(file.bytes, kb * 1024, progress);
          const how = {
            unchanged: 'It was already small enough, so nothing was changed.',
            'kept-text': 'Only the pictures were reduced. Text is still sharp and can be selected.',
            pictures: 'Pages were saved as pictures to reach this size, so text can no longer be selected.',
          }[out.method];
          return pdfResult(
            out.bytes,
            file.name,
            `${kb}kb`,
            out.reached ? `Under ${kb} KB. ${how}` : `${kb} KB was not possible. This is the smallest readable version. Try splitting the PDF.`
          );
        })
      }
    >
      <div className={`${panelClass} space-y-3`}>
        <Field label="Largest file size (KB)" value={target} onChange={setTarget} />
        <div role="group" aria-label="Common sizes" className="flex flex-wrap gap-2">
          {['50', '100', '200', '300', '500', '1024'].map((kb) => (
            <button key={kb} type="button" aria-pressed={target === kb} onClick={() => setTarget(kb)} className={target === kb ? buttonClass : quietButtonClass}>
              {kb === '1024' ? '1 MB' : `${kb} KB`}
            </button>
          ))}
        </div>
      </div>
    </OnePdf>
  );
}

function PerSheet() {
  const job = useJob();
  const [count, setCount] = useState('2');
  const [paper, setPaper] = useState('A4');
  const [border, setBorder] = useState(true);
  return (
    <OnePdf
      job={job}
      action="Create sheets"
      onRun={(file) =>
        void job.run(async () => {
          const out = await pagesPerSheet(file.bytes, { perSheet: Number(count) as SheetOptions['perSheet'], paper: paper as PaperName, border });
          return pdfResult(out.bytes, file.name, `${count}-per-sheet`, `${out.sheets} ${out.sheets === 1 ? 'sheet' : 'sheets'} ready to print.`);
        })
      }
    >
      <div className={two}>
        <SelectField label="Pages on each sheet" value={count} onChange={setCount} options={['2', '4', '6', '9'].map((n) => [n, `${n} pages`] as const)} />
        <SelectField label="Paper" value={paper} onChange={setPaper} options={papers} />
        {check('Draw a thin border around each page', border, setBorder)}
      </div>
    </OnePdf>
  );
}

function ExtractImages() {
  const job = useJob();
  const [images, setImages] = useState<Awaited<ReturnType<typeof extractPdfImages>> | null>(null);
  useEffect(() => () => images?.forEach((i) => URL.revokeObjectURL(i.url)), [images]);
  return (
    <>
      <OnePdf
        job={job}
        action={null}
        onLoad={(file) => {
          setImages(null);
          void job.run(async (progress) => setImages(await extractPdfImages(file.bytes, 16, progress)));
        }}
      />
      {images && images.length === 0 && (
        <p className={`${panelClass} text-[14px] text-ink`}>There are no pictures in this PDF. To save whole pages as images, use PDF to JPG.</p>
      )}
      {images && images.length > 0 && (
        <>
          <button
            type="button"
            className={buttonClass}
            onClick={async () => {
              const { default: JSZip } = await import('jszip');
              const zip = new JSZip();
              images.forEach((i) => zip.file(i.name, i.blob));
              downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'STORE' }), 'amchipdf-images.zip');
            }}
          >
            <Download className="w-4 h-4" /> Download all {images.length} (ZIP)
          </button>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {images.map((i) => (
              <li key={i.name} className={`${panelClass} !p-3 space-y-2`}>
                <img src={i.url} alt={i.name} className="w-full h-32 object-contain bg-surface-muted" />
                <button type="button" className={`${quietButtonClass} w-full !px-2`} aria-label={`Download ${i.name}`} onClick={() => downloadBlob(i.blob, i.name)}>
                  <Download className="w-4 h-4" /> {i.width} × {i.height}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function FillForm() {
  const job = useJob();
  const [fields, setFields] = useState<FormFieldInfo[] | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [lock, setLock] = useState(false);
  const set = (name: string) => (value: string) => setValues((v) => ({ ...v, [name]: value }));
  return (
    <OnePdf
      job={job}
      action="Save filled form"
      ready={Boolean(fields?.length)}
      onLoad={(file) => {
        setFields(null);
        void job.run(async () => {
          const found = await readFormFields(file.bytes);
          setFields(found);
          setValues(Object.fromEntries(found.map((f) => [f.name, f.value])));
        });
      }}
      onRun={(file) => void job.run(async () => pdfResult(await fillForm(file.bytes, values, lock), file.name, 'filled', 'Your form is filled in.'))}
    >
      {fields && fields.length === 0 && (
        <p className={`${panelClass} text-[14px] text-ink`}>This PDF has no fields to fill. To write on it, use Edit PDF.</p>
      )}
      {fields && fields.length > 0 && (
        <div className={two}>
          {fields.map((f) =>
            f.kind === 'check' ? (
              <div key={f.name}>{check(f.name, values[f.name] === 'yes', (on) => set(f.name)(on ? 'yes' : ''))}</div>
            ) : f.kind === 'choice' ? (
              <SelectField key={f.name} label={f.name} value={values[f.name]} onChange={set(f.name)} options={[['', 'Not chosen'], ...f.options!.map((o) => [o, o] as const)]} />
            ) : f.multiline ? (
              <label key={f.name} className="block text-[13px] font-semibold text-ink">
                {f.name}
                <textarea rows={3} value={values[f.name]} onChange={(e) => set(f.name)(e.target.value)} className={`${inputClass} py-2`} />
              </label>
            ) : (
              <Field key={f.name} label={f.name} type="text" value={values[f.name]} onChange={set(f.name)} />
            )
          )}
          <div className="sm:col-span-2">{check('Lock the answers so they cannot be changed', lock, setLock)}</div>
        </div>
      )}
    </OnePdf>
  );
}

function Repair() {
  const job = useJob();
  return (
    <OnePdf
      job={job}
      action="Repair PDF"
      onRun={(file) =>
        void job.run(async (progress) => {
          const out = await repairPdf(file.bytes, progress);
          const pages = `${out.pages} ${out.pages === 1 ? 'page' : 'pages'} recovered.`;
          return pdfResult(
            out.bytes,
            file.name,
            'repaired',
            out.asPictures ? `${pages} The file was badly damaged, so pages were saved as pictures. Check them before you rely on it.` : `${pages} Check the pages before you rely on it.`
          );
        })
      }
    >
      <p className="text-[14px] text-ink-muted">Keep your original file. Pages that are completely missing from it cannot be brought back.</p>
    </OnePdf>
  );
}

function HeaderFooter() {
  const job = useJob();
  const [header, setHeader] = useState('');
  const [footer, setFooter] = useState('Page {page} of {pages}');
  const [align, setAlign] = useState('center');
  const [size, setSize] = useState('10');
  const [skip, setSkip] = useState(false);
  return (
    <OnePdf
      job={job}
      action="Add to PDF"
      onRun={(file) =>
        void job.run(async () => {
          const s = readNumber(size, 6, 36);
          if (s === null) throw new Error('Enter a text size from 6 to 36.');
          const bytes = await headerFooterPdf(file.bytes, {
            header, footer, align: align as 'left' | 'center' | 'right', size: s, skipFirst: skip, date: new Date().toLocaleDateString('en-IN'),
          });
          return pdfResult(bytes, file.name, 'header-footer', 'Header and footer added.');
        })
      }
    >
      <div className={two}>
        <Field label="Header" type="text" value={header} onChange={setHeader} placeholder="Company name" />
        <Field label="Footer" type="text" value={footer} onChange={setFooter} />
        <SelectField label="Position" value={align} onChange={setAlign} options={[['left', 'Left'], ['center', 'Centre'], ['right', 'Right']]} />
        <Field label="Text size" value={size} onChange={setSize} />
        {check('Skip the first page', skip, setSkip)}
      </div>
      <p className="text-[13px] text-ink-muted">
        Type {'{page}'} for the page number, {'{pages}'} for the total and {'{date}'} for today&apos;s date. Hindi and Marathi work too.
      </p>
    </OnePdf>
  );
}

function RemoveBlank() {
  const job = useJob();
  const [pages, setPages] = useState<Array<{ ink: number; preview: string; remove: boolean }> | null>(null);
  const chosen = pages?.flatMap((p, i) => (p.remove ? [i + 1] : [])) ?? [];
  return (
    <OnePdf
      job={job}
      action={chosen.length ? `Remove ${chosen.length} ${chosen.length === 1 ? 'page' : 'pages'}` : null}
      onLoad={(file) => {
        setPages(null);
        void job.run(async (progress) => {
          const ink = await measureInk(file.bytes, progress);
          setPages(ink.map((p) => ({ ...p, remove: p.ink < 0.0005 })));
        });
      }}
      onRun={(file) =>
        void job.run(async () => {
          const out = await removePagesPdf(file.bytes, chosen.join(','));
          return pdfResult(out.bytes, file.name, 'no-blanks', `${out.remainingCount} ${out.remainingCount === 1 ? 'page' : 'pages'} left.`);
        })
      }
    >
      {pages && (
        <>
          <p className="text-[14px] text-ink">
            {chosen.length ? 'Ticked pages will be removed. Check them first.' : 'No blank pages were found. You can still tick pages to remove.'}
          </p>
          <ul className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-3">
            {pages.map((p, i) => (
              <li key={i}>
                <label className={`block p-2 rounded-[8px] border cursor-pointer ${p.remove ? 'border-accent bg-accent/10' : 'border-line bg-surface'}`}>
                  <img src={p.preview} alt="" className="w-full h-28 object-contain" />
                  <span className="mt-2 flex items-center gap-2 text-[13px] text-ink">
                    <input
                      type="checkbox"
                      checked={p.remove}
                      onChange={(e) => setPages(pages.map((q, j) => (j === i ? { ...q, remove: e.target.checked } : q)))}
                      className="w-4 h-4"
                    />
                    Page {i + 1}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </OnePdf>
  );
}

function Mix() {
  const job = useJob();
  const nextId = useRef(0);
  const [files, setFiles] = useState<Array<Loaded & { id: number }>>([]);
  const [reverse, setReverse] = useState(false);
  const move = (i: number, by: number) => {
    const next = [...files];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setFiles(next);
    job.reset();
  };
  return (
    <>
      <FileDropzone
        multiple
        accept=".pdf,application/pdf"
        label="Select or drop PDF files"
        hint="Add two or more. Pages are taken from each file in turn."
        compact={files.length > 0}
        disabled={job.busy !== null}
        error={job.error}
        onFiles={async (list) => {
          const added = await Promise.all(list.map(async (f) => ({ id: (nextId.current += 1), name: f.name, bytes: await readFileAsUint8Array(f) })));
          job.reset();
          setFiles((old) => [...old, ...added]);
        }}
      />
      {files.length > 0 && (
        <ol className={`${panelClass} divide-y divide-line !py-1`}>
          {files.map((f, i) => (
            <li key={f.id} className="flex items-center gap-2 py-2">
              <span className="flex-1 min-w-0 truncate text-[14px] text-ink">{i + 1}. {f.name}</span>
              <button type="button" aria-label={`Move ${f.name} up`} disabled={i === 0} onClick={() => move(i, -1)} className={`${quietButtonClass} !px-3`}><ArrowUp className="w-4 h-4" /></button>
              <button type="button" aria-label={`Move ${f.name} down`} disabled={i === files.length - 1} onClick={() => move(i, 1)} className={`${quietButtonClass} !px-3`}><ArrowDown className="w-4 h-4" /></button>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => { setFiles(files.filter((x) => x.id !== f.id)); job.reset(); }} className={`${quietButtonClass} !px-3`}><X className="w-4 h-4" /></button>
            </li>
          ))}
        </ol>
      )}
      {files.length > 1 && (
        <>
          {check('Reverse the second file (for back sides scanned last page first)', reverse, setReverse)}
          <button
            type="button"
            className={buttonClass}
            disabled={job.busy !== null}
            onClick={() => void job.run(async () => pdfResult(await mixPdfs(files.map((f) => f.bytes), reverse), files[0].name, 'mixed', 'Pages mixed in turn.'))}
          >
            Mix PDFs
          </button>
        </>
      )}
      <Status job={job} />
    </>
  );
}

const TOOLS = {
  'resize-pdf': Resize,
  'compress-pdf-to-kb': CompressToKb,
  'pages-per-sheet': PerSheet,
  'extract-images-from-pdf': ExtractImages,
  'fill-pdf-form': FillForm,
  'repair-pdf': Repair,
  'header-footer-pdf': HeaderFooter,
  'remove-blank-pages': RemoveBlank,
  'mix-pdf': Mix,
};

export function PdfMoreTools({ toolId }: { toolId: string }) {
  const Tool = TOOLS[toolId as keyof typeof TOOLS];
  return (
    <ToolPage toolId={toolId}>
      <Tool />
    </ToolPage>
  );
}
