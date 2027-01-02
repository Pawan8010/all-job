import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, ShieldCheck, Trash2 } from 'lucide-react';
import mammoth from 'mammoth';
import { FileDropzone } from '../FileDropzone';
import {
  ApiRequestError,
  convertOfficeToPdfOnServer,
  deleteProtectedJob,
  downloadProtectedJob,
} from '../../lib/api';
import {
  downloadBlob,
  formatBytes,
  hasPdfMagic,
  readFileAsUint8Array,
  sanitizeClientFilename,
} from '../../lib/files';
import { createSamplePdf, inspectPdf, renderPdfPageToCanvas } from '../../lib/pdfEngine';
import {
  csvTextToXlsxBlob,
  parseSpreadsheetBytes,
  textToDocxBlob,
  xlsxBytesToCsv,
} from '../../lib/pdfToolsExtra';
import type { ConversionJobResult } from '../../types';
import { ReadyFile, type FinishedFile } from './ReadyFile';
import { useEffect, useRef } from 'react';

type OfficeToolId =
  | 'csv-to-excel'
  | 'excel-to-csv'
  | 'spreadsheet-viewer'
  | 'word-to-text'
  | 'text-to-word'
  | 'pdf-to-excel'
  | 'pdf-to-powerpoint'
  | 'word-to-pdf'
  | 'excel-to-pdf'
  | 'powerpoint-to-pdf'
  | 'slide-preview';

export function OfficeSuiteTools({ toolId }: { toolId: OfficeToolId }) {
  const [error, setError] = useState<{ message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Text / Word
  const [textTitle, setTextTitle] = useState('AmchiWord Notes');
  const [textBody, setTextBody] = useState('Type or paste text here to generate a genuine Word (.docx) document.');
  const [extractedText, setExtractedText] = useState<string | null>(null);

  // Spreadsheet
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState('');
  const [sheets, setSheets] = useState<Record<string, string[][]>>({});
  const [rawExcelBytes, setRawExcelBytes] = useState<Uint8Array | null>(null);
  const [sourceName, setSourceName] = useState('');

  // Slide preview
  const slideCanvasRef = useRef<HTMLCanvasElement>(null);
  const [slideBytes, setSlideBytes] = useState<Uint8Array | null>(null);
  const [slideCount, setSlideCount] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);

  // Server conversion job
  const [serverJob, setServerJob] = useState<ConversionJobResult | null>(null);
  // File made in this browser
  const [made, setMade] = useState<FinishedFile | null>(null);
  const [step, setStep] = useState('');

  useEffect(() => {
    setError(null);
    setExtractedText(null);
    setSheetNames([]);
    setSheets({});
    setRawExcelBytes(null);
    setSlideBytes(null);
    setServerJob(null);
    setMade(null);
  }, [toolId]);

  useEffect(() => {
    if (toolId === 'slide-preview' && slideBytes && slideCanvasRef.current) {
      renderPdfPageToCanvas(slideBytes, slideIndex, slideCanvasRef.current, 1.3).catch(() => {});
    }
  }, [toolId, slideBytes, slideIndex]);

  const convertFile = async (file: File) => {
    setError(null);
    setServerJob(null);
    setMade(null);
    setStep('');
    setBusy(true);
    try {
      if (toolId === 'pdf-to-excel' || toolId === 'pdf-to-powerpoint') {
        const { convertPdfToOffice } = await import('../../lib/pdfBrowser');
        const kind = toolId === 'pdf-to-excel' ? 'xlsx' : 'pptx';
        const stem = file.name.replace(/\.pdf$/i, '');
        const result = await convertPdfToOffice(kind, await readFileAsUint8Array(file), stem, setStep);
        setMade({ ...result, name: sanitizeClientFilename(stem, kind) });
      } else setServerJob(await convertOfficeToPdfOnServer(file));
    } catch (err) {
      if (err instanceof ApiRequestError) setError({ message: err.message });
      else setError({ message: err instanceof Error ? err.message : 'Conversion failed.' });
    } finally {
      setBusy(false);
    }
  };

  if (toolId === 'text-to-word') {
    return (
      <section className="max-w-[900px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <p className="text-[13px] text-[#2563EB] font-medium">AmchiWord · Processed on your device</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-ink mt-1">Text to Word (.docx)</h1>
        <p className="text-sm text-ink-muted mt-2">Generate a real downloadable OOXML Word document from plain text.</p>
        <div className="mt-6 bg-surface border border-line rounded-xl p-5 space-y-4">
          <input type="text" value={textTitle} onChange={(e) => setTextTitle(e.target.value)} className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink text-sm font-medium" placeholder="Document heading" />
          <textarea rows={10} value={textBody} onChange={(e) => setTextBody(e.target.value)} className="w-full p-3 rounded-lg border border-line bg-canvas text-ink text-sm leading-relaxed" />
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                const blob = await textToDocxBlob(textTitle, textBody);
                downloadBlob(blob, sanitizeClientFilename(textTitle || 'document', 'docx'));
              } catch (err) {
                setError({ message: err instanceof Error ? err.message : 'Unable to generate .docx file.' });
              } finally {
                setBusy(false);
              }
            }}
            className="min-h-[44px] px-5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download .docx
          </button>
          {error && <p role="alert" className="text-xs font-medium text-bad-text">{error.message}</p>}
        </div>
      </section>
    );
  }

  if (toolId === 'word-to-text') {
    return (
      <section className="max-w-[900px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="text-center max-w-2xl mx-auto pt-4 sm:pt-8">
          <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink">
            Word to Text
          </h1>
          <p className="text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed">
            Extract clean plain text from .docx files directly in your browser.
          </p>
        </div>
        <div className="mt-6">
          <FileDropzone
            accept=".docx"
            label="Select a .docx Word file"
            hint="Extracts raw text locally with no server upload."
            onFiles={async (files) => {
              setError(null);
              try {
                const buf = await files[0].arrayBuffer();
                const res = await mammoth.extractRawText({ arrayBuffer: buf });
                setExtractedText(res.value);
                setSourceName(files[0].name);
              } catch {
                setError({ message: 'Unable to parse this .docx file.' });
              }
            }}
            error={error?.message}
          />
        </div>
        {extractedText !== null && (
          <div className="mt-6 bg-surface border border-line rounded-xl p-5 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-medium text-ink">{sourceName}</span>
              <button type="button" onClick={() => downloadBlob(new Blob([extractedText], { type: 'text/plain;charset=utf-8' }), sanitizeClientFilename(sourceName, 'txt'))} className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer">
                Download .txt
              </button>
            </div>
            <textarea readOnly rows={12} value={extractedText} className="w-full p-3 rounded-lg border border-line bg-canvas font-mono text-xs text-ink" />
          </div>
        )}
      </section>
    );
  }

  if (toolId === 'csv-to-excel' || toolId === 'excel-to-csv' || toolId === 'spreadsheet-viewer') {
    const rows = (activeSheet && sheets[activeSheet]) || [];
    return (
      <section className="max-w-[1080px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className={sheetNames.length > 0 ? '' : 'text-center max-w-2xl mx-auto pt-4 sm:pt-8'}>
          {sheetNames.length > 0 && (
            <p className="text-[13px] text-[#15803D] font-medium">AmchiExcel · Processed on your device</p>
          )}
          <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink mt-1">
            {toolId === 'csv-to-excel' ? 'CSV to Excel' : toolId === 'excel-to-csv' ? 'Excel to CSV' : 'Spreadsheet Viewer'}
          </h1>
          <p className={`text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed ${sheetNames.length > 0 ? '' : 'mx-auto max-w-xl'}`}>
            Inspect sheets, convert CSV to .xlsx, or export .xlsx to UTF-8 CSV in your browser.
          </p>
        </div>

        <div className="mt-6">
          <FileDropzone
            accept={toolId === 'csv-to-excel' ? '.csv,text/csv' : '.xlsx,.xls,.csv'}
            label={toolId === 'csv-to-excel' ? 'Upload a CSV file' : 'Upload an Excel (.xlsx/.xls) or CSV file'}
            hint="Zero upload required — parsed locally in browser memory."
            onFiles={async (files) => {
              setError(null);
              const f = files[0];
              setSourceName(f.name);
              try {
                if (toolId === 'csv-to-excel') {
                  const text = await f.text();
                  const blob = csvTextToXlsxBlob(text, f.name.replace(/\.csv$/i, '').slice(0, 31) || 'Sheet1');
                  const xlsxBytes = new Uint8Array(await blob.arrayBuffer());
                  setRawExcelBytes(xlsxBytes);
                  const parsed = parseSpreadsheetBytes(xlsxBytes);
                  setSheetNames(parsed.sheetNames);
                  setActiveSheet(parsed.sheetNames[0] || '');
                  setSheets(parsed.sheets);
                  downloadBlob(blob, sanitizeClientFilename(f.name, 'xlsx'));
                } else {
                  const bytes = await readFileAsUint8Array(f);
                  setRawExcelBytes(bytes);
                  const parsed = parseSpreadsheetBytes(bytes);
                  setSheetNames(parsed.sheetNames);
                  setActiveSheet(parsed.sheetNames[0] || '');
                  setSheets(parsed.sheets);
                }
              } catch {
                setError({ message: 'Unable to parse spreadsheet file.' });
              }
            }}
            error={error?.message}
          />
        </div>

        {sheetNames.length > 0 && (
          <div className="mt-6 bg-surface border border-line rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {sheetNames.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setActiveSheet(n)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                      activeSheet === n ? 'bg-[#15803D] text-white' : 'bg-surface-muted text-ink'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {toolId === 'csv-to-excel' && rawExcelBytes && (
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([rawExcelBytes as BlobPart], {
                        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                      }),
                      sanitizeClientFilename(sourceName || 'spreadsheet', 'xlsx')
                    )
                  }
                  className="min-h-[36px] px-3.5 rounded-lg bg-[#15803D] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download .xlsx again
                </button>
              )}
              {toolId === 'excel-to-csv' && rawExcelBytes && (
                <button
                  type="button"
                  onClick={() => {
                    const idx = Math.max(0, sheetNames.indexOf(activeSheet));
                    const res = xlsxBytesToCsv(rawExcelBytes, idx);
                    downloadBlob(
                      new Blob([res.csv], { type: 'text/csv;charset=utf-8' }),
                      sanitizeClientFilename(`${sourceName.replace(/\.(xlsx|xls|csv)$/i, '')}-${res.sheetName}`, 'csv')
                    );
                  }}
                  className="min-h-[36px] px-3.5 rounded-lg bg-[#15803D] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export active sheet CSV
                </button>
              )}
            </div>
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left border-collapse text-xs">
                <tbody>
                  {rows.slice(0, 100).map((row, rIdx) => (
                    <tr key={rIdx} className={rIdx === 0 ? 'bg-surface-muted font-semibold' : 'border-t border-line'}>
                      {row.slice(0, 20).map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 border-r border-line whitespace-nowrap max-w-[220px] truncate text-ink">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 100 && (
              <p className="px-4 py-2 text-[11px] text-ink-subtle border-t border-line">
                Showing first 100 of {rows.length} rows.
              </p>
            )}
          </div>
        )}
      </section>
    );
  }

  if (toolId === 'slide-preview') {
    return (
      <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <p className="text-[13px] text-[#EA580C] font-medium">AmchiSlides · Processed on your device</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-ink mt-1">Slide Preview</h1>
        <p className="text-sm text-ink-muted mt-2">Inspect PDF slide decks page-by-page in a clean distraction-free viewport.</p>
        <div className="mt-6">
          <FileDropzone
            accept="application/pdf,.pdf"
            label={slideBytes ? 'Replace slide deck PDF' : 'Open a PDF presentation deck'}
            hint="Renders crisp widescreen slide previews directly in browser memory."
            onFiles={async (files) => {
              setError(null);
              try {
                const bytes = await readFileAsUint8Array(files[0]);
                if (!hasPdfMagic(bytes)) return setError({ message: 'Unsupported file format.' });
                const meta = await inspectPdf(bytes);
                setSlideBytes(bytes);
                setSlideCount(meta.pageCount);
                setSlideIndex(0);
              } catch {
                setError({ message: 'This PDF requires a password or cannot be previewed.' });
              }
            }}
            onLoadSample={async () => {
              const bytes = await createSamplePdf('AmchiSlides Sample Deck');
              setSlideBytes(bytes);
              setSlideCount(3);
              setSlideIndex(0);
            }}
            compact={Boolean(slideBytes)}
            error={error?.message}
          />
        </div>
        {slideBytes && (
          <div className="mt-6 bg-surface border border-line rounded-xl p-4 sm:p-6">
            <div className="bg-surface-muted p-4 rounded-lg flex justify-center overflow-x-auto">
              <canvas ref={slideCanvasRef} className="max-w-full h-auto shadow-md bg-white" />
            </div>
            <div className="mt-4 flex items-center justify-center gap-4">
              <button type="button" disabled={slideIndex === 0} onClick={() => setSlideIndex((i) => Math.max(0, i - 1))} className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-line disabled:opacity-35 cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium text-ink tabular-nums">Slide {slideIndex + 1} of {slideCount}</span>
              <button type="button" disabled={slideIndex >= slideCount - 1} onClick={() => setSlideIndex((i) => Math.min(slideCount - 1, i + 1))} className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-line disabled:opacity-35 cursor-pointer">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  // PDF to Excel and PowerPoint run here in the browser. Office files go to LibreOffice on the server.
  const metaMap: Record<string, { title: string; color: string; accept: string; desc: string; sample?: boolean }> = {
    'pdf-to-excel': {
      title: 'PDF to Excel',
      color: '#15803D',
      accept: 'application/pdf,.pdf',
      desc: 'Extract positioned PDF rows into an editable Excel (.xlsx) workbook.',
      sample: true,
    },
    'pdf-to-powerpoint': {
      title: 'PDF to PowerPoint',
      color: '#EA580C',
      accept: 'application/pdf,.pdf',
      desc: 'Convert PDF pages into editable 16:9 PowerPoint (.pptx) slides.',
      sample: true,
    },
    'word-to-pdf': {
      title: 'Word to PDF',
      color: '#2563EB',
      accept: '.docx,.doc,.odt',
      desc: 'Convert Word (.docx) documents into clean paginated PDF files securely on the server.',
    },
    'excel-to-pdf': {
      title: 'Excel to PDF',
      color: '#15803D',
      accept: '.xlsx,.xls,.ods',
      desc: 'Convert Excel spreadsheets (.xlsx/.xls/.ods) into landscape PDF files securely on the server.',
    },
    'powerpoint-to-pdf': {
      title: 'PowerPoint to PDF',
      color: '#EA580C',
      accept: '.pptx,.ppt,.odp',
      desc: 'Convert PowerPoint (.pptx) decks into widescreen PDF slides securely on the server.',
    },
  };
  const info = metaMap[toolId];

  return (
    <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="text-center max-w-2xl mx-auto pt-4 sm:pt-8">
        <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.028em] leading-[1.1] text-ink">
          {info.title}
        </h1>
        <p className="text-[15.5px] sm:text-[17px] text-ink-muted mt-2.5 leading-relaxed mx-auto max-w-xl">
          {info.desc}
        </p>
      </div>

      <div className="mt-6">
        <FileDropzone
          accept={info.accept}
          label={`Select a file for ${info.title}`}
          hint={info.sample ? 'Works on your device. Your PDF is not uploaded.' : 'The file is sent to our server to convert, then deleted.'}
          onFiles={(files) => void convertFile(files[0])}
          onLoadSample={info.sample ? async () => {
            const bytes = await createSamplePdf(`Amchi ${info.title} Sample`);
            await convertFile(new File([bytes as BlobPart], 'amchipdf-sample.pdf', { type: 'application/pdf' }));
          } : undefined}
          sampleLabel="Test with sample PDF"
          disabled={busy}
        />
      </div>

      {busy && <p className="mt-4 text-sm text-ink-muted">{step || 'Converting on our server. This usually takes 5 to 15 seconds…'}</p>}

      {error && (
        <div role="alert" className="mt-5 p-4 rounded-xl bg-[#fef3f2] border border-[#fecdca] text-sm text-[#b42318]">
          <p className="font-semibold">{error.message}</p>
        </div>
      )}

      {made && <ReadyFile file={made} />}

      {serverJob && (
        <div className="mt-5 p-5 rounded-xl bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#156E44] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Conversion ready
            </p>
            <p className="text-xs text-ink-muted mt-1 tabular-nums">
              {serverJob.outputFilename} · {formatBytes(serverJob.outputBytes)}
            </p>
            {serverJob.engine === 'node' && serverJob.operation === 'office-to-pdf' && (
              <p className="text-xs text-[#6b3f04] mt-2 max-w-md">
                Simple version: this PDF has the text only. Pictures, colours and layout were left out because full conversion is not available right now.
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  downloadBlob(await downloadProtectedJob(serverJob), serverJob.outputFilename);
                } catch (err) {
                  setError({ message: err instanceof Error ? err.message : 'Download link expired or unavailable.' });
                }
              }}
              className="min-h-[42px] px-4 rounded-lg bg-[#156E44] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await deleteProtectedJob(serverJob);
                  setServerJob(null);
                } catch (err) {
                  setError({ message: err instanceof Error ? err.message : 'Could not delete server job.' });
                }
              }}
              className="min-h-[42px] px-3.5 rounded-lg border border-line text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
