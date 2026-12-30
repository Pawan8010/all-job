import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Download,
  FilePlus2,
  FolderOpen,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Printer,
  Redo2,
  Save,
  Search,
  Strikethrough,
  Table,
  Trash2,
  Underline,
  Undo2,
} from 'lucide-react';
import mammoth from 'mammoth';
import { downloadBlob, sanitizeClientFilename } from '../../lib/files';
import { htmlToDocxBlob, textToPdf } from '../../lib/pdfToolsExtra';

const AUTOSAVE_KEY = 'amchiword_saved_doc_v1';

const WORD_TEMPLATES: Array<{ id: string; label: string; title: string; html: string }> = [
  {
    id: 'blank',
    label: 'Blank Document',
    title: 'Untitled Document',
    html: '<p>Start writing here...</p>',
  },
  {
    id: 'resume',
    label: 'Resume',
    title: 'Professional Resume',
    html: '<h1>Your Full Name</h1><p>City, Country · email@example.com · +1 (000) 000-0000</p><h2>Summary</h2><p>Detail-oriented professional with experience delivering high-impact projects on schedule.</p><h2>Experience</h2><p><strong>Role Title — Company Name</strong> (2023–Present)</p><ul><li>Led cross-functional initiatives reducing turnaround time by 30%.</li><li>Authored clear technical documentation and quarterly reviews.</li></ul><h2>Education</h2><p>Bachelor of Science — University Name</p>',
  },
  {
    id: 'letter',
    label: 'Business Letter',
    title: 'Business Letter',
    html: '<p>December 29, 2026</p><p><strong>Recipient Name</strong><br/>Organization<br/>Address Line</p><p>Dear Recipient,</p><p>I am writing to share an update regarding our upcoming project milestone and confirm next steps for delivery.</p><p>Please feel free to reply with any questions or schedule adjustments.</p><p>Sincerely,<br/><strong>Your Name</strong></p>',
  },
  {
    id: 'notes',
    label: 'Meeting Notes',
    title: 'Meeting Notes',
    html: '<h1>Weekly Sync Notes</h1><p><strong>Date:</strong> December 29, 2026 · <strong>Attendees:</strong> Team</p><h2>Agenda</h2><ul><li>Review active deliverables</li><li>Confirm testing milestones</li><li>Assign action items</li></ul><h2>Action Items</h2><table><tr><th>Owner</th><th>Task</th><th>Due</th></tr><tr><td>Member A</td><td>Finalize report</td><td>Friday</td></tr><tr><td>Member B</td><td>Share feedback</td><td>Monday</td></tr></table>',
  },
  {
    id: 'report',
    label: 'Project Report',
    title: 'Project Report',
    html: '<h1>Project Status Report</h1><h2>Executive Summary</h2><p>This report summarizes progress, risks, and upcoming deliverables for the current release cycle.</p><h2>Key Milestones</h2><table><tr><th>Milestone</th><th>Status</th><th>Notes</th></tr><tr><td>Phase 1 Audit</td><td>Complete</td><td>Core workflows verified</td></tr><tr><td>Phase 2 Launch</td><td>Planned</td><td>Pending final QA</td></tr></table><h2>Next Steps</h2><ol><li>Confirm deployment environment</li><li>Run final regression checks</li></ol>',
  },
];

export function WordEditorTool() {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('Untitled Document');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(AUTOSAVE_KEY);
      if (raw && editorRef.current) {
        const parsed = JSON.parse(raw) as { title?: string; html?: string };
        if (parsed.title) setTitle(parsed.title);
        if (parsed.html) editorRef.current.innerHTML = parsed.html;
        return;
      }
    } catch {
      // ignore storage issues
    }
    if (editorRef.current) {
      editorRef.current.innerHTML = WORD_TEMPLATES[0].html;
    }
  }, []);

  const persistLocal = (nextTitle = title) => {
    if (!editorRef.current) return;
    try {
      window.localStorage.setItem(
        AUTOSAVE_KEY,
        JSON.stringify({ title: nextTitle, html: editorRef.current.innerHTML })
      );
      setSavedNotice('Saved locally on this device.');
      window.setTimeout(() => setSavedNotice(null), 2500);
    } catch {
      setSavedNotice('Local storage unavailable.');
    }
  };

  const clearLocal = () => {
    try {
      window.localStorage.removeItem(AUTOSAVE_KEY);
      setSavedNotice('Cleared locally saved document.');
    } catch {
      // ignore
    }
  };

  const exec = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
  };

  const applyTemplate = (tplId: string) => {
    const tpl = WORD_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl || !editorRef.current) return;
    setTitle(tpl.title);
    editorRef.current.innerHTML = tpl.html;
    setWarnings([]);
    persistLocal(tpl.title);
  };

  const handleImportDocx = async (file: File) => {
    setBusy(true);
    setWarnings([]);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      if (editorRef.current) {
        editorRef.current.innerHTML = result.value || '<p></p>';
      }
      setTitle(file.name.replace(/\.docx$/i, '') || 'Imported Document');
      if (result.messages.length > 0) {
        setWarnings(result.messages.map((m) => m.message).slice(0, 5));
      } else {
        setWarnings(['Imported supported text, headings, lists, and tables. Complex Word layouts may vary.']);
      }
    } catch (err) {
      setWarnings([err instanceof Error ? err.message : 'Unable to import this DOCX file.']);
    } finally {
      setBusy(false);
    }
  };

  const handleExportDocx = async () => {
    if (!editorRef.current) return;
    setBusy(true);
    try {
      const blob = await htmlToDocxBlob(title, editorRef.current.innerHTML);
      downloadBlob(blob, sanitizeClientFilename(title || 'document', 'docx'));
    } catch (err) {
      setWarnings([err instanceof Error ? err.message : 'Unable to export .docx file.']);
    } finally {
      setBusy(false);
    }
  };

  const handleExportPdf = async () => {
    if (!editorRef.current) return;
    setBusy(true);
    try {
      const plain = editorRef.current.innerText || '';
      const bytes = await textToPdf(title, plain);
      downloadBlob(
        new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        sanitizeClientFilename(title || 'document', 'pdf')
      );
    } catch (err) {
      setWarnings([err instanceof Error ? err.message : 'Unable to export PDF file.']);
    } finally {
      setBusy(false);
    }
  };

  const handleFindReplace = () => {
    if (!editorRef.current || !findQuery) return;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'g');
    const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT);
    let node: Node | null = walker.nextNode();
    let replacedCount = 0;
    while (node) {
      const current = node.nodeValue || '';
      if (regex.test(current)) {
        regex.lastIndex = 0;
        const matches = current.match(regex);
        replacedCount += matches ? matches.length : 0;
        node.nodeValue = current.replace(regex, replaceText);
      }
      node = walker.nextNode();
    }
    if (replacedCount > 0) {
      setWarnings([`Replaced ${replacedCount} occurrence${replacedCount === 1 ? '' : 's'}.`]);
    } else {
      setWarnings([`No matches found for "${findQuery}".`]);
    }
    persistLocal();
  };

  const insertTable = () => {
    exec(
      'insertHTML',
      '<table border="1" style="border-collapse:collapse;width:100%;margin:12px 0;"><tr><th style="padding:6px;border:1px solid #d1d5db;">Column 1</th><th style="padding:6px;border:1px solid #d1d5db;">Column 2</th></tr><tr><td style="padding:6px;border:1px solid #d1d5db;">Value A</td><td style="padding:6px;border:1px solid #d1d5db;">Value B</td></tr></table>'
    );
  };

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5" data-no-print="true">
        <div>
          <p className="text-[13px] text-[#2563EB] font-medium">
            AmchiWord · Processed on your device · Local autosave only
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink mt-1">
            Word Editor
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Draft documents from original templates, import and export real .docx archives, export PDF, or print cleanly.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportDocx(f);
              e.target.value = '';
            }}
          />
          <button type="button" onClick={() => applyTemplate('blank')} className="min-h-[40px] px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <FilePlus2 className="w-3.5 h-3.5" /> New
          </button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="min-h-[40px] px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <FolderOpen className="w-3.5 h-3.5" /> Open DOCX
          </button>
          <button type="button" onClick={() => persistLocal()} className="min-h-[40px] px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <Save className="w-3.5 h-3.5" /> Save Locally
          </button>
          <button type="button" disabled={busy} onClick={() => void handleExportDocx()} className="min-h-[40px] px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Download DOCX
          </button>
          <button type="button" disabled={busy} onClick={() => void handleExportPdf()} className="min-h-[40px] px-3.5 rounded-lg bg-[#C23824] hover:bg-[#A52E1D] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            PDF
          </button>
          <button type="button" onClick={() => window.print()} className="min-h-[40px] px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Templates row */}
      <div className="flex flex-wrap items-center gap-2 mb-4" data-no-print="true">
        <span className="text-xs text-ink-subtle mr-1">Templates:</span>
        {WORD_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => applyTemplate(tpl.id)}
            className="min-h-[34px] px-3 rounded-lg bg-surface border border-line hover:border-[#2563EB] text-xs font-medium text-ink cursor-pointer"
          >
            {tpl.label}
          </button>
        ))}
        <button
          type="button"
          onClick={clearLocal}
          className="ml-auto text-xs text-ink-subtle hover:text-[#b42318] inline-flex items-center gap-1 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear local copy
        </button>
      </div>

      {savedNotice && <p className="text-xs text-[#156E44] mb-2" data-no-print="true">{savedNotice}</p>}

      {warnings.length > 0 && (
        <div className="mb-3 p-3 rounded-lg bg-[#fcf5e6] border border-[#f5dfa6] text-xs text-[#6b3f04]" data-no-print="true">
          <p className="font-semibold">Import notice</p>
          <ul className="list-disc list-inside mt-1 space-y-0.5">
            {warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
      )}

      {/* Document Shell */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-line flex flex-wrap items-center gap-1.5" data-no-print="true">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Document title"
            className="min-h-[34px] px-2.5 rounded-md border border-line bg-canvas text-sm font-medium text-ink w-56 mr-2"
          />
          <button type="button" onClick={() => exec('undo')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Undo"><Undo2 className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => exec('redo')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Redo"><Redo2 className="w-3.5 h-3.5" /></button>
          <select onChange={(e) => exec('formatBlock', e.target.value)} defaultValue="p" className="min-h-[32px] px-2 rounded border border-line bg-canvas text-xs text-ink">
            <option value="p">Paragraph</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
          </select>
          <select onChange={(e) => exec('fontSize', e.target.value)} defaultValue="3" className="min-h-[32px] px-2 rounded border border-line bg-canvas text-xs text-ink">
            <option value="2">Small</option>
            <option value="3">Normal</option>
            <option value="4">Large</option>
            <option value="5">X-Large</option>
          </select>
          <button type="button" onClick={() => exec('bold')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Bold"><Bold className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => exec('italic')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Italic"><Italic className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => exec('underline')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Underline"><Underline className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => exec('strikeThrough')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Strikethrough"><Strikethrough className="w-3.5 h-3.5" /></button>
          <label className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" title="Text color">
            <span className="text-xs font-bold border-b-2 border-[#2563EB]">A</span>
            <input type="color" className="sr-only" onChange={(e) => exec('foreColor', e.target.value)} />
          </label>
          <label className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" title="Highlight">
            <Highlighter className="w-3.5 h-3.5" />
            <input type="color" defaultValue="#FEF08A" className="sr-only" onChange={(e) => exec('hiliteColor', e.target.value)} />
          </label>
          <button type="button" onClick={() => exec('justifyLeft')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Align left"><AlignLeft className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => exec('justifyCenter')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Align center"><AlignCenter className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => exec('justifyRight')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Align right"><AlignRight className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => exec('insertUnorderedList')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Bullet list"><List className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => exec('insertOrderedList')} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Numbered list"><ListOrdered className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={insertTable} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Insert table"><Table className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => {
            const url = window.prompt('Enter URL (https://...)');
            if (url && /^https?:\/\//i.test(url)) exec('createLink', url);
          }} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Insert link"><Link2 className="w-3.5 h-3.5" /></button>
          <label className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" title="Insert image">
            <ImagePlus className="w-3.5 h-3.5" />
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  exec('insertHTML', `<img src="${reader.result}" style="max-width:100%;height:auto;margin:8px 0;" />`);
                }
              };
              reader.readAsDataURL(f);
              e.target.value = '';
            }} />
          </label>
          <button type="button" onClick={() => setShowFind((s) => !s)} className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer" aria-label="Find and replace"><Search className="w-3.5 h-3.5" /></button>
        </div>

        {showFind && (
          <div className="px-4 py-2.5 bg-surface-muted border-b border-line flex flex-wrap items-center gap-2" data-no-print="true">
            <input type="text" placeholder="Find text..." value={findQuery} onChange={(e) => setFindQuery(e.target.value)} className="min-h-[34px] px-2.5 rounded border border-line bg-surface text-xs" />
            <input type="text" placeholder="Replace with..." value={replaceText} onChange={(e) => setReplaceText(e.target.value)} className="min-h-[34px] px-2.5 rounded border border-line bg-surface text-xs" />
            <button type="button" onClick={handleFindReplace} className="min-h-[34px] px-3 rounded bg-[#2563EB] text-white text-xs font-medium cursor-pointer">Replace all</button>
          </div>
        )}

        <div className="bg-surface-muted p-4 sm:p-8 flex justify-center">
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={() => {
              if (savedNotice) setSavedNotice(null);
            }}
            className="w-full max-w-[816px] min-h-[640px] bg-white text-[#141413] border border-line shadow-sm p-8 sm:p-14 focus:outline-none [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_p]:mb-3 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-3 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-gray-300 [&_th]:p-2 [&_th]:bg-gray-100 [&_td]:border [&_td]:border-gray-300 [&_td]:p-2"
          />
        </div>
      </div>

      <p className="text-[11px] text-ink-subtle mt-3" data-no-print="true">
        Local autosave stores drafts only in this browser&apos;s storage until you clear it. DOCX import/export supports headings, paragraphs, bold, italic, underline, strikethrough, lists, and tables; complex Word page layouts are not guaranteed identical.
      </p>
    </section>
  );
}
