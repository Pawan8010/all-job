import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpRight,
  Circle,
  Copy,
  Download,
  FolderOpen,
  Hash,
  Highlighter,
  ImagePlus,
  Layers,
  Minus,
  MousePointer2,
  PenLine,
  Redo2,
  Save,
  Square,
  Stamp,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  downloadBlob,
  formatBytes,
  hasPdfMagic,
  readFileAsUint8Array,
  sanitizeClientFilename,
  uid,
} from '../../lib/files';
import {
  applyAnnotationsToPdf,
  createSamplePdf,
  inspectPdf,
  renderPdfPageToCanvas,
  renderPdfThumbnails,
} from '../../lib/pdfEngine';
import { addPageNumbersPdf, addWatermarkPdf } from '../../lib/pdfToolsExtra';
import type { LoadedPdfFile, PdfAnnotation } from '../../types';

type EditorTool =
  | 'select'
  | 'text'
  | 'highlight'
  | 'underline'
  | 'strike'
  | 'rect'
  | 'circle'
  | 'arrow'
  | 'draw';

const INK_COLORS = ['#141413', '#C23824', '#2563EB', '#15803D', '#EAB308', '#FFFFFF'];

export function PdfEditorTool({ initialTool = 'select' }: { initialTool?: EditorTool }) {
  const [doc, setDoc] = useState<LoadedPdfFile | null>(null);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState(1.1);
  const [tool, setTool] = useState<EditorTool>(initialTool);
  const [color, setColor] = useState('#C23824');

  // Undo / redo history stack
  const [history, setHistory] = useState<PdfAnnotation[][]>([[]]);
  const [historyPtr, setHistoryPtr] = useState(0);
  const annotations = history[historyPtr] || [];
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [savedBytes, setSavedBytes] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [showSigPad, setShowSigPad] = useState(false);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const sigDrawingRef = useRef(false);

  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pagePt, setPagePt] = useState({ widthPt: 595, heightPt: 842 });

  const [dragState, setDragState] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [draftBox, setDraftBox] = useState<{
    sx: number;
    sy: number;
    cx: number;
    cy: number;
  } | null>(null);

  const [draftStroke, setDraftStroke] = useState<Array<{ x: number; y: number }> | null>(null);

  const commitAnnotations = (next: PdfAnnotation[]) => {
    setSavedBytes(null);
    setStatusMsg(null);
    const trimmed = history.slice(0, historyPtr + 1);
    trimmed.push(next);
    setHistory(trimmed);
    setHistoryPtr(trimmed.length - 1);
  };

  const canUndo = historyPtr > 0;
  const canRedo = historyPtr < history.length - 1;

  const loadPdfBytes = async (bytes: Uint8Array, name: string) => {
    setError(null);
    setSavedBytes(null);
    setStatusMsg(null);
    if (!hasPdfMagic(bytes)) {
      setError('This file format is unsupported. Please choose a valid PDF document.');
      return;
    }
    setBusy(true);
    try {
      const meta = await inspectPdf(bytes);
      setDoc({ id: uid('edit'), name, size: bytes.byteLength, bytes, pageCount: meta.pageCount });
      setPageIndex(0);
      setHistory([[]]);
      setHistoryPtr(0);
      setSelectedId(null);
      setThumbnails([]);
      // Render thumbnails asynchronously for responsiveness
      renderPdfThumbnails(bytes, { maxWidth: 150 })
        .then(setThumbnails)
        .catch(() => {});
    } catch (err) {
      setError(
        err instanceof Error && err.message.toLowerCase().includes('encrypt')
          ? 'This PDF requires a password. Unlock it first before editing.'
          : 'Unable to open this PDF document.'
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!doc || !pdfCanvasRef.current) return;
    let active = true;
    renderPdfPageToCanvas(doc.bytes, pageIndex, pdfCanvasRef.current, zoom)
      .then((dims) => {
        if (active) setPagePt({ widthPt: dims.widthPt, heightPt: dims.heightPt });
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to render PDF page.');
      });
    return () => {
      active = false;
    };
  }, [doc, pageIndex, zoom]);

  const getNormPoint = (e: React.PointerEvent) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleOverlayDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!doc) return;
    const pt = getNormPoint(e);

    if (tool === 'select') {
      setSelectedId(null);
      return;
    }

    if (tool === 'text') {
      const id = uid('txt');
      const newObj: PdfAnnotation = {
        id,
        pageIndex,
        kind: 'text',
        x: Math.min(0.8, pt.x),
        y: Math.min(0.92, pt.y),
        width: 0.3,
        text: 'Double-click or edit text in panel',
        font: 'Helvetica',
        fontSize: 16,
        align: 'left',
        color,
        opacity: 1,
        rotation: 0,
      };
      commitAnnotations([...annotations, newObj]);
      setSelectedId(id);
      setTool('select');
      return;
    }

    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    if (tool === 'draw') {
      setDraftStroke([pt]);
    } else {
      setDraftBox({ sx: pt.x, sy: pt.y, cx: pt.x, cy: pt.y });
    }
  };

  const handleOverlayMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getNormPoint(e);
    if (dragState) {
      const dx = pt.x - dragState.startX;
      const dy = pt.y - dragState.startY;
      const updated = annotations.map((a) =>
        a.id === dragState.id
          ? {
              ...a,
              x: Math.max(0, Math.min(0.98, dragState.origX + dx)),
              y: Math.max(0, Math.min(0.98, dragState.origY + dy)),
            }
          : a
      );
      const nextHist = history.slice();
      nextHist[historyPtr] = updated;
      setHistory(nextHist);
      return;
    }
    if (draftStroke) {
      setDraftStroke((prev) => (prev ? [...prev, pt] : [pt]));
    } else if (draftBox) {
      setDraftBox({ ...draftBox, cx: pt.x, cy: pt.y });
    }
  };

  const handleOverlayUp = () => {
    if (dragState) {
      setDragState(null);
      setSavedBytes(null);
      return;
    }
    if (draftStroke && draftStroke.length >= 2) {
      const id = uid('drw');
      commitAnnotations([
        ...annotations,
        {
          id,
          pageIndex,
          kind: 'draw',
          x: draftStroke[0].x,
          y: draftStroke[0].y,
          points: draftStroke,
          color,
          strokeWidth: 2.5,
          opacity: 1,
        },
      ]);
      setSelectedId(id);
    }
    if (draftBox) {
      const w = draftBox.cx - draftBox.sx;
      const h = draftBox.cy - draftBox.sy;
      if (Math.abs(w) > 0.015 || Math.abs(h) > 0.015) {
        const id = uid('shp');
        if (tool === 'arrow') {
          commitAnnotations([
            ...annotations,
            {
              id,
              pageIndex,
              kind: 'arrow',
              x: draftBox.sx,
              y: draftBox.sy,
              width: w,
              height: h,
              color,
              strokeWidth: 2.2,
              opacity: 1,
            },
          ]);
        } else {
          const x = Math.min(draftBox.sx, draftBox.cx);
          const y = Math.min(draftBox.sy, draftBox.cy);
          commitAnnotations([
            ...annotations,
            {
              id,
              pageIndex,
              kind: tool as PdfAnnotation['kind'],
              x,
              y,
              width: Math.max(0.02, Math.abs(w)),
              height: tool === 'underline' || tool === 'strike' ? Math.max(0.015, Math.abs(h)) : Math.max(0.02, Math.abs(h)),
              color,
              opacity: tool === 'highlight' ? 0.3 : 1,
              strokeWidth: 2,
            },
          ]);
        }
        setSelectedId(id);
      }
    }
    setDraftBox(null);
    setDraftStroke(null);
  };

  const selected = annotations.find((a) => a.id === selectedId) || null;
  const pageAnnotations = annotations.filter((a) => a.pageIndex === pageIndex);

  const updateSelected = (patch: Partial<PdfAnnotation>) => {
    if (!selectedId) return;
    commitAnnotations(annotations.map((a) => (a.id === selectedId ? { ...a, ...patch } : a)));
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    commitAnnotations(annotations.filter((a) => a.id !== selectedId));
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    if (!selected) return;
    const copy: PdfAnnotation = {
      ...selected,
      id: uid('dup'),
      x: Math.min(0.85, selected.x + 0.03),
      y: Math.min(0.9, selected.y + 0.03),
    };
    commitAnnotations([...annotations, copy]);
    setSelectedId(copy.id);
  };

  const moveLayer = (dir: 'up' | 'down') => {
    if (!selectedId) return;
    const idx = annotations.findIndex((a) => a.id === selectedId);
    if (idx === -1) return;
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= annotations.length) return;
    const next = annotations.slice();
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    commitAnnotations(next);
  };

  const handleFitWidth = () => {
    if (!containerRef.current || !pagePt.widthPt) return;
    const avail = Math.max(280, containerRef.current.clientWidth - 48);
    setZoom(Math.max(0.5, Math.min(2.2, Number((avail / pagePt.widthPt).toFixed(2)))));
  };

  const handleBuildSave = async (): Promise<Uint8Array | null> => {
    if (!doc) return null;
    setBusy(true);
    setError(null);
    try {
      const bytes = await applyAnnotationsToPdf(doc.bytes, annotations);
      setSavedBytes(bytes);
      setStatusMsg(`Saved ${annotations.length} objects (${formatBytes(bytes.byteLength)})`);
      return bytes;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export edited PDF.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async () => {
    if (!doc) return;
    const bytes = savedBytes || (await handleBuildSave());
    if (!bytes) return;
    downloadBlob(
      new Blob([bytes as BlobPart], { type: 'application/pdf' }),
      sanitizeClientFilename(`${doc.name.replace(/\.pdf$/i, '')}-edited`, 'pdf')
    );
  };

  const handleApplyQuickWatermark = async () => {
    if (!doc) return;
    setBusy(true);
    setError(null);
    try {
      const next = await addWatermarkPdf(doc.bytes, {
        text: 'CONFIDENTIAL',
        opacity: 0.2,
        fontSize: 44,
        angle: -35,
        colorHex: '#C23824',
      });
      await loadPdfBytes(next, doc.name);
      setStatusMsg('Applied watermark to every page.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply watermark.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyQuickPageNumbers = async () => {
    if (!doc) return;
    setBusy(true);
    setError(null);
    try {
      const next = await addPageNumbersPdf(doc.bytes, {
        position: 'bottom-center',
        startAt: 1,
        format: 'page-of-total',
        fontSize: 10,
      });
      await loadPdfBytes(next, doc.name);
      setStatusMsg('Added page numbers to every page.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add page numbers.');
    } finally {
      setBusy(false);
    }
  };

  const insertSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const id = uid('sig');
    commitAnnotations([
      ...annotations,
      {
        id,
        pageIndex,
        kind: 'image',
        x: 0.56,
        y: 0.78,
        width: 0.28,
        height: 0.09,
        color: '#141413',
        imageDataUrl: dataUrl,
        opacity: 1,
        rotation: 0,
      },
    ]);
    setSelectedId(id);
    setShowSigPad(false);
    setTool('select');
  };

  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const id = uid('img');
      commitAnnotations([
        ...annotations,
        {
          id,
          pageIndex,
          kind: 'image',
          x: 0.12,
          y: 0.14,
          width: 0.26,
          height: 0.14,
          color: '#141413',
          imageDataUrl: reader.result as string,
          opacity: 1,
          rotation: 0,
        },
      ]);
      setSelectedId(id);
      setTool('select');
    };
    reader.readAsDataURL(file);
  };

  if (!doc) {
    return (
      <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <p className="text-[13px] text-ink-muted">Processed on your device · Ad-free visual workspace</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
          Visual PDF Editor
        </h1>
        <p className="text-[15px] text-ink-muted mt-2 max-w-2xl">
          Open a PDF to add text, shapes, arrows, highlights, underline, strikethrough, signatures, watermarks, and page numbers with undo/redo and live object properties.
        </p>
        <div className="mt-6">
          <FileDropzone
            accept="application/pdf,.pdf"
            label="Open a PDF document to edit"
            hint="Supports portrait, landscape, rotated, and multi-page PDFs."
            onFiles={async (files) => {
              const bytes = await readFileAsUint8Array(files[0]);
              await loadPdfBytes(bytes, files[0].name);
            }}
            onLoadSample={async () => {
              const bytes = await createSamplePdf('AmchiPDF Editor Sample');
              await loadPdfBytes(bytes, 'amchipdf-sample.pdf');
            }}
            error={error}
          />
        </div>
        <p className="text-xs text-ink-subtle mt-4">
          Note: Placing new text over existing PDF text adds an overlay layer and does not rewrite the original text stream. For visual blackout flattening, use the Redact PDF tool.
        </p>
      </section>
    );
  }

  return (
    <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-4 py-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            const bytes = await readFileAsUint8Array(f);
            await loadPdfBytes(bytes, f.name);
          }
          e.target.value = '';
        }}
      />

      {/* Top Editor Toolbar */}
      <div className="bg-surface border border-line rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => fileInputRef.current?.click()} className="min-h-[38px] px-3 rounded-lg bg-surface-muted hover:bg-line text-xs font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer">
            <FolderOpen className="w-3.5 h-3.5" /> Open
          </button>
          <button type="button" disabled={!canUndo} onClick={() => setHistoryPtr((p) => Math.max(0, p - 1))} className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-line hover:bg-surface-muted disabled:opacity-35 cursor-pointer" title="Undo" aria-label="Undo">
            <Undo2 className="w-4 h-4" />
          </button>
          <button type="button" disabled={!canRedo} onClick={() => setHistoryPtr((p) => Math.min(history.length - 1, p + 1))} className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-line hover:bg-surface-muted disabled:opacity-35 cursor-pointer" title="Redo" aria-label="Redo">
            <Redo2 className="w-4 h-4" />
          </button>
          <span className="h-5 w-px bg-line mx-1 hidden sm:inline-block" />
          <button type="button" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))} className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-line hover:bg-surface-muted cursor-pointer" aria-label="Zoom out">
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono text-ink w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))} className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-line hover:bg-surface-muted cursor-pointer" aria-label="Zoom in">
            <ZoomIn className="w-4 h-4" />
          </button>
          <button type="button" onClick={handleFitWidth} className="min-h-[38px] px-2.5 rounded-lg border border-line hover:bg-surface-muted text-xs font-medium cursor-pointer">
            Fit Width
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusMsg && <span className="text-xs text-[#156E44] hidden lg:inline">{statusMsg}</span>}
          <button type="button" disabled={busy} onClick={() => void handleBuildSave()} className="min-h-[38px] px-3.5 rounded-lg bg-surface-muted hover:bg-line text-xs font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer">
            <Save className="w-3.5 h-3.5" /> Save
          </button>
          <button type="button" disabled={busy} onClick={() => void handleDownload()} className="min-h-[38px] px-4 rounded-lg bg-[#C23824] hover:bg-[#A52E1D] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Download PDF
          </button>
        </div>
      </div>

      {/* Tool Strip */}
      <div className="bg-surface border border-line rounded-xl p-2 flex flex-wrap items-center gap-1.5 mb-3">
        {[
          { id: 'select', label: 'Select', icon: MousePointer2 },
          { id: 'text', label: 'Add Text', icon: Type },
          { id: 'highlight', label: 'Highlight', icon: Highlighter },
          { id: 'underline', label: 'Underline', icon: Underline },
          { id: 'strike', label: 'Strike', icon: Strikethrough },
          { id: 'rect', label: 'Rectangle', icon: Square },
          { id: 'circle', label: 'Circle', icon: Circle },
          { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
          { id: 'draw', label: 'Draw', icon: PenLine },
        ].map((item) => {
          const Icon = item.icon;
          const active = tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id as EditorTool)}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active ? 'bg-[#C23824] text-white' : 'bg-surface-muted text-ink hover:bg-line'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}

        <button type="button" onClick={() => setShowSigPad(true)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium bg-surface-muted hover:bg-line text-ink inline-flex items-center gap-1.5 cursor-pointer">
          <Stamp className="w-3.5 h-3.5" /> Signature
        </button>

        <label className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium bg-surface-muted hover:bg-line text-ink inline-flex items-center gap-1.5 cursor-pointer">
          <ImagePlus className="w-3.5 h-3.5" /> Add Image
          <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImageUpload(f);
            e.target.value = '';
          }} />
        </label>

        <button type="button" onClick={() => void handleApplyQuickWatermark()} className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium bg-surface-muted hover:bg-line text-ink inline-flex items-center gap-1.5 cursor-pointer">
          <Minus className="w-3.5 h-3.5" /> Watermark
        </button>
        <button type="button" onClick={() => void handleApplyQuickPageNumbers()} className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium bg-surface-muted hover:bg-line text-ink inline-flex items-center gap-1.5 cursor-pointer">
          <Hash className="w-3.5 h-3.5" /> Page Numbers
        </button>

        <div className="flex items-center gap-1 ml-auto pr-1">
          {INK_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Color ${hex}`}
              onClick={() => setColor(hex)}
              style={{ backgroundColor: hex }}
              className={`w-5 h-5 rounded-full border cursor-pointer ${
                color === hex ? 'border-ink ring-2 ring-[#C23824]/40' : 'border-line-strong'
              }`}
            />
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-3 px-4 py-2.5 rounded-lg bg-[#fef3f2] border border-[#fecdca] text-sm text-[#b42318]">
          {error}
        </div>
      )}

      {/* 3-Panel Studio Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left: Thumbnails */}
        <aside className="lg:col-span-2 bg-surface border border-line rounded-xl p-2.5 max-h-[70vh] overflow-y-auto amchi-scroll">
          <p className="text-[11px] font-medium text-ink-subtle mb-2 px-1 tabular-nums">
            Pages ({doc.pageCount})
          </p>
          <div className="grid grid-cols-4 lg:grid-cols-1 gap-2">
            {Array.from({ length: doc.pageCount }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setPageIndex(i);
                  setSelectedId(null);
                }}
                className={`p-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                  pageIndex === i ? 'border-[#C23824] bg-[#C23824]/8' : 'border-line hover:bg-surface-muted'
                }`}
              >
                <div className="aspect-[3/4] bg-white rounded border border-line overflow-hidden flex items-center justify-center">
                  {thumbnails[i] ? (
                    <img src={thumbnails[i]} alt={`Page ${i + 1}`} className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-[10px] font-mono text-ink-subtle">P{i + 1}</span>
                  )}
                </div>
                <span className="block text-[11px] text-ink-muted mt-1 tabular-nums">P{i + 1}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Center: PDF Workspace */}
        <div
          ref={containerRef}
          className="lg:col-span-7 bg-surface-muted border border-line rounded-xl p-4 sm:p-6 overflow-auto min-h-[540px] flex justify-center items-start"
        >
          <div className="relative inline-block bg-white shadow-md border border-line-strong">
            <canvas ref={pdfCanvasRef} className="block max-w-full h-auto" />
            <div
              ref={overlayRef}
              onPointerDown={handleOverlayDown}
              onPointerMove={handleOverlayMove}
              onPointerUp={handleOverlayUp}
              onPointerCancel={handleOverlayUp}
              className={`absolute inset-0 touch-none ${tool === 'select' ? 'cursor-default' : 'cursor-crosshair'}`}
            >
              {/* SVG Vector layer for freehand & arrows */}
              <svg className="w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                {pageAnnotations
                  .filter((a) => a.kind === 'draw' && a.points)
                  .map((a) => (
                    <polyline
                      key={a.id}
                      fill="none"
                      stroke={a.color}
                      strokeOpacity={a.opacity ?? 1}
                      strokeWidth={0.45}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={a.points!.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                    />
                  ))}
                {pageAnnotations
                  .filter((a) => a.kind === 'arrow')
                  .map((a) => {
                    const sx = a.x * 100;
                    const sy = a.y * 100;
                    const ex = (a.x + (a.width || 0)) * 100;
                    const ey = (a.y + (a.height || 0)) * 100;
                    return (
                      <line key={a.id} x1={sx} y1={sy} x2={ex} y2={ey} stroke={a.color} strokeWidth={0.6} />
                    );
                  })}
                {draftStroke && (
                  <polyline
                    fill="none"
                    stroke={color}
                    strokeWidth={0.45}
                    points={draftStroke.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                  />
                )}
                {draftBox && tool === 'arrow' && (
                  <line
                    x1={draftBox.sx * 100}
                    y1={draftBox.sy * 100}
                    x2={draftBox.cx * 100}
                    y2={draftBox.cy * 100}
                    stroke={color}
                    strokeWidth={0.6}
                  />
                )}
              </svg>

              {pageAnnotations.map((ann) => {
                const isSelected = ann.id === selectedId;
                const startDrag = (e: React.PointerEvent) => {
                  e.stopPropagation();
                  setSelectedId(ann.id);
                  const pt = getNormPoint(e);
                  setDragState({ id: ann.id, startX: pt.x, startY: pt.y, origX: ann.x, origY: ann.y });
                };

                if (ann.kind === 'text') {
                  return (
                    <div
                      key={ann.id}
                      onPointerDown={startDrag}
                      style={{
                        left: `${ann.x * 100}%`,
                        top: `${ann.y * 100}%`,
                        width: `${(ann.width || 0.3) * 100}%`,
                        color: ann.color,
                        opacity: ann.opacity ?? 1,
                        textAlign: ann.align || 'left',
                        fontSize: `${Math.max(9, (ann.fontSize || 16) * zoom)}px`,
                        fontFamily: ann.font === 'TimesRoman' ? 'serif' : ann.font === 'Courier' ? 'monospace' : 'sans-serif',
                        transform: ann.rotation ? `rotate(${ann.rotation}deg)` : undefined,
                      }}
                      className={`absolute whitespace-pre-wrap leading-tight cursor-move select-none px-1 ${
                        isSelected ? 'outline-2 outline-[#C23824] outline-dashed bg-white/30' : ''
                      }`}
                    >
                      {ann.text}
                    </div>
                  );
                }

                if (ann.kind === 'highlight') {
                  return (
                    <div
                      key={ann.id}
                      onPointerDown={startDrag}
                      style={{
                        left: `${ann.x * 100}%`,
                        top: `${ann.y * 100}%`,
                        width: `${(ann.width || 0.1) * 100}%`,
                        height: `${(ann.height || 0.04) * 100}%`,
                        backgroundColor: ann.color,
                        opacity: ann.opacity ?? 0.3,
                      }}
                      className={`absolute cursor-move ${isSelected ? 'outline-2 outline-[#C23824]' : ''}`}
                    />
                  );
                }

                if (ann.kind === 'underline' || ann.kind === 'strike') {
                  return (
                    <div
                      key={ann.id}
                      onPointerDown={startDrag}
                      style={{
                        left: `${ann.x * 100}%`,
                        top: `${(ann.y + (ann.kind === 'strike' ? (ann.height || 0) / 2 : ann.height || 0)) * 100}%`,
                        width: `${(ann.width || 0.2) * 100}%`,
                        borderTop: `2px solid ${ann.color}`,
                      }}
                      className={`absolute cursor-move py-1 ${isSelected ? 'outline-2 outline-[#C23824]' : ''}`}
                    />
                  );
                }

                if (ann.kind === 'rect' || ann.kind === 'circle') {
                  return (
                    <div
                      key={ann.id}
                      onPointerDown={startDrag}
                      style={{
                        left: `${ann.x * 100}%`,
                        top: `${ann.y * 100}%`,
                        width: `${(ann.width || 0.12) * 100}%`,
                        height: `${(ann.height || 0.08) * 100}%`,
                        borderColor: ann.color,
                        opacity: ann.opacity ?? 1,
                        transform: ann.rotation ? `rotate(${ann.rotation}deg)` : undefined,
                      }}
                      className={`absolute border-2 cursor-move ${ann.kind === 'circle' ? 'rounded-full' : ''} ${
                        isSelected ? 'outline-2 outline-offset-2 outline-[#C23824]' : ''
                      }`}
                    />
                  );
                }

                if (ann.kind === 'image' && ann.imageDataUrl) {
                  return (
                    <img
                      key={ann.id}
                      src={ann.imageDataUrl}
                      alt="Placed stamp"
                      onPointerDown={startDrag}
                      style={{
                        left: `${ann.x * 100}%`,
                        top: `${ann.y * 100}%`,
                        width: `${(ann.width || 0.2) * 100}%`,
                        height: `${(ann.height || 0.1) * 100}%`,
                        opacity: ann.opacity ?? 1,
                        transform: ann.rotation ? `rotate(${ann.rotation}deg)` : undefined,
                      }}
                      className={`absolute object-contain cursor-move ${isSelected ? 'outline-2 outline-[#C23824]' : ''}`}
                    />
                  );
                }

                return null;
              })}

              {draftBox && tool !== 'arrow' && (
                <div
                  style={{
                    left: `${Math.min(draftBox.sx, draftBox.cx) * 100}%`,
                    top: `${Math.min(draftBox.sy, draftBox.cy) * 100}%`,
                    width: `${Math.abs(draftBox.cx - draftBox.sx) * 100}%`,
                    height: `${Math.abs(draftBox.cy - draftBox.sy) * 100}%`,
                    borderColor: color,
                    backgroundColor: tool === 'highlight' ? color : 'transparent',
                    opacity: tool === 'highlight' ? 0.3 : 1,
                  }}
                  className={`absolute pointer-events-none border ${tool === 'circle' ? 'rounded-full' : ''}`}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right: Selected Object Properties */}
        <aside className="lg:col-span-3 bg-surface border border-line rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-2.5">
            <h2 className="text-sm font-semibold text-ink">Object properties</h2>
            <span className="text-[11px] text-ink-subtle tabular-nums">
              {pageAnnotations.length} on page
            </span>
          </div>

          {!selected ? (
            <div className="text-xs text-ink-muted space-y-2">
              <p>Click an annotation on the page to edit its text, font, size, color, opacity, alignment, rotation, or layer order.</p>
              <p className="text-[11px] text-ink-subtle pt-2 border-t border-line">
                Reminder: Adding replacement text over existing PDF text creates a new visual layer and does not modify the underlying text stream.
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <p className="font-medium text-ink capitalize">{selected.kind} object</p>

              {selected.kind === 'text' && (
                <>
                  <label className="block">
                    <span className="block text-ink-muted mb-1">Text</span>
                    <textarea
                      rows={3}
                      value={selected.text || ''}
                      onChange={(e) => updateSelected({ text: e.target.value })}
                      className="w-full p-2 rounded-lg border border-line bg-canvas text-ink text-xs"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="block text-ink-muted mb-1">Font</span>
                      <select
                        value={selected.font || 'Helvetica'}
                        onChange={(e) => updateSelected({ font: e.target.value as PdfAnnotation['font'] })}
                        className="w-full min-h-[34px] px-2 rounded-lg border border-line bg-canvas text-ink text-xs"
                      >
                        <option value="Helvetica">Sans (Helvetica)</option>
                        <option value="TimesRoman">Serif (Times)</option>
                        <option value="Courier">Mono (Courier)</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="block text-ink-muted mb-1">Size</span>
                      <input
                        type="number"
                        min={8}
                        max={72}
                        value={selected.fontSize || 16}
                        onChange={(e) => updateSelected({ fontSize: Number(e.target.value) || 16 })}
                        className="w-full min-h-[34px] px-2 rounded-lg border border-line bg-canvas text-ink text-xs tabular-nums"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="block text-ink-muted mb-1">Alignment</span>
                    <select
                      value={selected.align || 'left'}
                      onChange={(e) => updateSelected({ align: e.target.value as PdfAnnotation['align'] })}
                      className="w-full min-h-[34px] px-2 rounded-lg border border-line bg-canvas text-ink text-xs"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                </>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="block text-ink-muted mb-1">Width (%)</span>
                  <input
                    type="number"
                    min={2}
                    max={98}
                    value={Math.round((selected.width || 0.2) * 100)}
                    onChange={(e) => updateSelected({ width: Math.max(0.02, Math.min(0.98, Number(e.target.value) / 100)) })}
                    className="w-full min-h-[34px] px-2 rounded-lg border border-line bg-canvas text-ink text-xs tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="block text-ink-muted mb-1">Height (%)</span>
                  <input
                    type="number"
                    min={2}
                    max={98}
                    value={Math.round((selected.height || 0.08) * 100)}
                    onChange={(e) => updateSelected({ height: Math.max(0.02, Math.min(0.98, Number(e.target.value) / 100)) })}
                    className="w-full min-h-[34px] px-2 rounded-lg border border-line bg-canvas text-ink text-xs tabular-nums"
                  />
                </label>
              </div>

              <label className="block">
                <span className="block text-ink-muted mb-1">Color</span>
                <input
                  type="color"
                  value={selected.color}
                  onChange={(e) => updateSelected({ color: e.target.value })}
                  className="w-full h-9 rounded border border-line bg-canvas cursor-pointer"
                />
              </label>

              <label className="block">
                <span className="block text-ink-muted mb-1 tabular-nums">
                  Opacity ({Math.round((selected.opacity ?? 1) * 100)}%)
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selected.opacity ?? 1}
                  onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
                  className="w-full accent-[#C23824]"
                />
              </label>

              <label className="block">
                <span className="block text-ink-muted mb-1 tabular-nums">
                  Rotation ({selected.rotation || 0}°)
                </span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={5}
                  value={selected.rotation || 0}
                  onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                  className="w-full accent-[#C23824]"
                />
              </label>

              <div className="pt-2 border-t border-line grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => moveLayer('up')} className="min-h-[36px] rounded-lg border border-line hover:bg-surface-muted inline-flex items-center justify-center gap-1 cursor-pointer">
                  <Layers className="w-3.5 h-3.5" /> Bring fwd
                </button>
                <button type="button" onClick={() => moveLayer('down')} className="min-h-[36px] rounded-lg border border-line hover:bg-surface-muted inline-flex items-center justify-center gap-1 cursor-pointer">
                  <ArrowDownToLine className="w-3.5 h-3.5" /> Send back
                </button>
                <button type="button" onClick={duplicateSelected} className="min-h-[36px] rounded-lg border border-line hover:bg-surface-muted inline-flex items-center justify-center gap-1 cursor-pointer">
                  <Copy className="w-3.5 h-3.5" /> Duplicate
                </button>
                <button type="button" onClick={deleteSelected} className="min-h-[36px] rounded-lg border border-[#fecdca] bg-[#fef3f2] text-[#b42318] inline-flex items-center justify-center gap-1 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {showSigPad && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-line rounded-xl p-5 shadow-xl">
            <h2 className="font-display text-lg font-bold text-ink">Draw Signature</h2>
            <p className="text-xs text-ink-muted mt-1">Sign below and stamp it onto Page {pageIndex + 1}.</p>
            <canvas
              ref={sigCanvasRef}
              width={400}
              height={150}
              onPointerDown={(e) => {
                const canvas = sigCanvasRef.current;
                const ctx = canvas?.getContext('2d');
                if (!canvas || !ctx) return;
                const rect = canvas.getBoundingClientRect();
                sigDrawingRef.current = true;
                ctx.strokeStyle = color === '#FFFFFF' ? '#141413' : color;
                ctx.lineWidth = 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
              }}
              onPointerMove={(e) => {
                if (!sigDrawingRef.current || !sigCanvasRef.current) return;
                const canvas = sigCanvasRef.current;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;
                const rect = canvas.getBoundingClientRect();
                ctx.lineTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
                ctx.stroke();
              }}
              onPointerUp={() => { sigDrawingRef.current = false; }}
              onPointerLeave={() => { sigDrawingRef.current = false; }}
              className="mt-4 w-full h-[150px] bg-white border border-line-strong rounded-lg touch-none cursor-crosshair"
            />
            <div className="mt-4 flex items-center justify-between">
              <button type="button" onClick={() => {
                const c = sigCanvasRef.current;
                const ctx = c?.getContext('2d');
                if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
              }} className="text-xs text-ink-muted hover:text-ink cursor-pointer">Clear</button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowSigPad(false)} className="min-h-[38px] px-4 rounded-lg bg-surface-muted text-xs font-medium cursor-pointer">Cancel</button>
                <button type="button" onClick={insertSignature} className="min-h-[38px] px-4 rounded-lg bg-[#C23824] text-white text-xs font-medium cursor-pointer">Insert Signature</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
