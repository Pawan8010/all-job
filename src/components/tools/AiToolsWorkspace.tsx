import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Languages,
  Loader2,
  MessageSquareText,
  PenLine,
  Send,
  Sparkles,
  Upload,
  UserCheck,
} from 'lucide-react';
import { ToolIconBadge } from '../ToolIconBadge';
import { GoogleDrivePickerButton } from '../GoogleDrivePickerButton';
import { downloadBlob, hasPdfMagic, readFileAsUint8Array, sanitizeClientFilename } from '../../lib/files';
import { extractTextFromPdf, textToPdf } from '../../lib/pdfToolsExtra';
import {
  localAskDocument,
  localResumeCoach,
  localRewriteText,
  localSummarize,
} from '../../lib/localDocAnalyzer';

export type AiToolId =
  | 'ai-summarizer'
  | 'ai-ask-pdf'
  | 'ai-writer'
  | 'ai-resume-coach'
  | 'ai-translator';

interface QaEntry {
  question: string;
  answer: string;
}

const TARGET_LANGUAGES = [
  'English',
  'Spanish',
  'French',
  'German',
  'Hindi',
  'Marathi',
  'Portuguese',
  'Italian',
  'Japanese',
  'Korean',
  'Chinese (Simplified)',
  'Arabic',
  'Dutch',
  'Turkish',
  'Russian',
  'Indonesian',
];

const AI_META: Record<
  AiToolId,
  {
    title: string;
    eyebrow: string;
    description: string;
    product: 'pdf' | 'word' | 'ocr';
    buttonLabel: string;
  }
> = {
  'ai-summarizer': {
    title: 'AI PDF & Text Summarizer',
    eyebrow: 'AI Document Studio · Extract locally, summarize accurately',
    description:
      'Upload a PDF, TXT, or Markdown file — or paste any text — to generate an accurate executive summary, key takeaways, and action items grounded only in your document.',
    product: 'ocr',
    buttonLabel: 'Summarize Document',
  },
  'ai-ask-pdf': {
    title: 'AI Ask Your Document',
    eyebrow: 'AI Document Studio · Grounded Q&A with exact quotes',
    description:
      'Upload any contract, study guide, or report and ask specific questions. Answers rely strictly on the provided document text and flag anything missing.',
    product: 'pdf',
    buttonLabel: 'Ask Question',
  },
  'ai-writer': {
    title: 'AI Rewriter & Proofreader',
    eyebrow: 'AI Document Studio · Grammar, clarity, and tone editing',
    description:
      'Fix grammar mistakes, sharpen long drafts, or adapt emails, essays, and reports to the exact tone you need without altering your facts.',
    product: 'word',
    buttonLabel: 'Rewrite Text',
  },
  'ai-resume-coach': {
    title: 'AI Resume & Cover Letter Coach',
    eyebrow: 'AI Document Studio · ATS feedback, bullets, and cover letters',
    description:
      'Paste or upload your resume to get candid ATS review tips, action-verb bullet rewrites, professional summaries, or a tailored cover letter.',
    product: 'word',
    buttonLabel: 'Run Career Coach',
  },
  'ai-translator': {
    title: 'AI Document Translator',
    eyebrow: 'AI Document Studio · 16 global languages with layout intact',
    description:
      'Translate PDFs, notes, contracts, or emails cleanly into 16 languages while preserving headings, lists, numbers, and professional tone.',
    product: 'ocr',
    buttonLabel: 'Translate Document',
  },
};

function renderInlineFormatting(line: string, keyPrefix: string): ReactNode[] {
  const tokens = line.split(/(\*\*[^*]+\*\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={`${keyPrefix}-${i}`} className="font-semibold text-ink">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-${i}`}>{tok}</span>;
  });
}

function SafeMarkdownOutput({ text }: { text: string }) {
  const lines = text.split('\n');
  const nodes: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (key: string) => {
    if (listItems.length === 0) return;
    nodes.push(
      <ul key={key} className="list-disc pl-5 space-y-1.5 text-[14px] leading-relaxed text-ink">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineFormatting(item, `${key}-${idx}`)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`list-${idx}`);
      return;
    }
    if (line === '---') {
      flushList(`list-${idx}`);
      nodes.push(<hr key={`hr-${idx}`} className="border-line my-3" />);
      return;
    }
    if (/^#{1,3}\s+/.test(line)) {
      flushList(`list-${idx}`);
      const content = line.replace(/^#{1,3}\s+/, '');
      nodes.push(
        <h3 key={`h-${idx}`} className="font-display text-[16px] font-bold text-ink pt-2">
          {content}
        </h3>
      );
      return;
    }
    if (/^[-*•]\s+/.test(line)) {
      listItems.push(line.replace(/^[-*•]\s+/, ''));
      return;
    }
    flushList(`list-${idx}`);
    nodes.push(
      <p key={`p-${idx}`} className="text-[14px] leading-relaxed text-ink">
        {renderInlineFormatting(line, `p-${idx}`)}
      </p>
    );
  });
  flushList('list-end');

  return <div className="space-y-2.5">{nodes}</div>;
}

export function AiToolsWorkspace({
  toolId,
  onNavigate,
}: {
  toolId: AiToolId;
  onNavigate?: (path: string) => void;
}) {
  const meta = AI_META[toolId];
  const fileRef = useRef<HTMLInputElement>(null);

  const [sourceText, setSourceText] = useState('');
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);

  // Summarizer state
  const [summaryMode, setSummaryMode] = useState<'concise' | 'detailed' | 'bullets' | 'eli5'>('concise');
  const [summaryLang, setSummaryLang] = useState('English');

  // Ask PDF state
  const [question, setQuestion] = useState('');
  const [qaHistory, setQaHistory] = useState<QaEntry[]>([]);

  // Writer state
  const [rewriteTone, setRewriteTone] = useState<
    'proofread' | 'professional' | 'concise' | 'friendly' | 'formal' | 'academic' | 'simplify'
  >('professional');
  const [rewriteNotes, setRewriteNotes] = useState('');

  // Resume coach state
  const [resumeAction, setResumeAction] = useState<'review' | 'bullets' | 'cover-letter' | 'summary'>('review');
  const [targetRole, setTargetRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  // Translator state
  const [targetLang, setTargetLang] = useState('Spanish');

  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [usedOnDevice, setUsedOnDevice] = useState(false);
  const [translatorFallback, setTranslatorFallback] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : { available: false }))
      .then((data: { available?: boolean }) => {
        if (active) setAiAvailable(Boolean(data.available));
      })
      .catch(() => {
        if (active) setAiAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setResult('');
    setError(null);
    setNotice(null);
    setUsedOnDevice(false);
    setTranslatorFallback(false);
  }, [toolId]);

  const runLocalFallback = (askQuestion?: string): string | null => {
    if (toolId === 'ai-summarizer') {
      return localSummarize(sourceText, summaryMode, summaryLang);
    }
    if (toolId === 'ai-ask-pdf') {
      return localAskDocument(sourceText, askQuestion ?? question);
    }
    if (toolId === 'ai-writer') {
      return localRewriteText(sourceText, rewriteTone, rewriteNotes.trim() || undefined);
    }
    if (toolId === 'ai-resume-coach') {
      return localResumeCoach(
        resumeAction,
        sourceText,
        targetRole.trim() || undefined,
        jobDescription.trim() || undefined
      );
    }
    if (toolId === 'ai-translator') {
      setTranslatorFallback(true);
      setNotice('Neural translation upgrades automatically when server Gemini AI is enabled. Copy your text into a trusted translator below.');
      return null;
    }
    return null;
  };

  const handleFileChange = async (file: File) => {
    setError(null);
    setNotice(null);
    setExtracting(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        const bytes = await readFileAsUint8Array(file);
        if (!hasPdfMagic(bytes)) {
          setError('That file does not appear to be a valid PDF document.');
          return;
        }
        const extracted = await extractTextFromPdf(bytes);
        const text = extracted.pageTexts
          .map((pageText, idx) => (pageText.trim() ? `[Page ${idx + 1}]\n${pageText.trim()}` : ''))
          .filter(Boolean)
          .join('\n\n')
          .trim()
          .slice(0, 44_000);
        if (!text || text.length < 15) {
          setError('No selectable text found in this PDF. Try OCR PDF first for scanned pages.');
          return;
        }
        setSourceText(text);
        setLoadedFileName(file.name);
        setNotice(`Extracted text from ${file.name} locally in your browser (${text.length.toLocaleString()} characters).`);
      } else {
        const text = (await file.text()).trim().slice(0, 44_000);
        if (!text) {
          setError('The selected file appears empty.');
          return;
        }
        setSourceText(text);
        setLoadedFileName(file.name);
        setNotice(`Loaded ${file.name} (${text.length.toLocaleString()} characters).`);
      }
    } catch {
      setError('Could not read text from that file. Please try another PDF, TXT, or Markdown file.');
    } finally {
      setExtracting(false);
    }
  };

  const callAiEndpoint = async (
    endpoint: string,
    payload: Record<string, unknown>,
    askQuestion?: string
  ): Promise<{ text: string; onDevice: boolean } | null> => {
    setBusy(true);
    setError(null);
    setNotice(null);
    setTranslatorFallback(false);

    if (aiAvailable === false) {
      try {
        const localOut = runLocalFallback(askQuestion);
        if (localOut) {
          setUsedOnDevice(true);
          setNotice('Processed instantly on-device. Add GEMINI_API_KEY on the server for full Gemini AI.');
          return { text: localOut, onDevice: true };
        }
        return null;
      } finally {
        setBusy(false);
      }
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        result?: string;
        error?: string;
        code?: string;
      };
      if (res.status === 503 && data.code === 'AI_NOT_CONFIGURED') {
        setAiAvailable(false);
        const localOut = runLocalFallback(askQuestion);
        if (localOut) {
          setUsedOnDevice(true);
          setNotice('Processed instantly on-device. Add GEMINI_API_KEY on the server for full Gemini AI.');
          return { text: localOut, onDevice: true };
        }
        return null;
      }
      if (!res.ok) {
        setError(data.error || 'Could not complete the AI request. Please try again.');
        return null;
      }
      if (!data.result) {
        setError('Empty response received from the server.');
        return null;
      }
      setUsedOnDevice(false);
      return { text: data.result, onDevice: false };
    } catch {
      const localOut = runLocalFallback(askQuestion);
      if (localOut) {
        setUsedOnDevice(true);
        setNotice('Network unreachable — processed locally on-device instead.');
        return { text: localOut, onDevice: true };
      }
      setError('Network error while reaching the AI service. Please check your connection and retry.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleRun = async () => {
    if (toolId === 'ai-summarizer') {
      const out = await callAiEndpoint('/api/ai/summarize', {
        text: sourceText,
        mode: summaryMode,
        language: summaryLang,
      });
      if (out) setResult(out.text);
    } else if (toolId === 'ai-ask-pdf') {
      const q = question.trim();
      if (!q) {
        setError('Enter a question to ask about your document.');
        return;
      }
      const out = await callAiEndpoint('/api/ai/ask', { text: sourceText, question: q }, q);
      if (out) {
        setQaHistory((prev) => [{ question: q, answer: out.text }, ...prev]);
        setQuestion('');
      }
    } else if (toolId === 'ai-writer') {
      const out = await callAiEndpoint('/api/ai/rewrite', {
        text: sourceText,
        tone: rewriteTone,
        instructions: rewriteNotes.trim() || undefined,
      });
      if (out) setResult(out.text);
    } else if (toolId === 'ai-resume-coach') {
      const out = await callAiEndpoint('/api/ai/resume-assist', {
        action: resumeAction,
        resumeText: sourceText,
        targetRole: targetRole.trim() || undefined,
        jobDescription: jobDescription.trim() || undefined,
      });
      if (out) setResult(out.text);
    } else if (toolId === 'ai-translator') {
      const out = await callAiEndpoint('/api/ai/translate', {
        text: sourceText,
        targetLanguage: targetLang,
        preserveTone: true,
      });
      if (out) setResult(out.text);
    }
  };

  const handleCopy = async (textToCopy: string) => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setNotice('Copied response to clipboard.');
    } catch {
      setNotice('Select the output text and press Ctrl+C / Cmd+C to copy.');
    }
  };

  const handleExportPdf = async (textToExport: string) => {
    try {
      const cleaned = textToExport.replace(/\*\*/g, '');
      const hasNonLatin = /[^\x0A\x0D\x20-\x7E\xA1-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u00A0\t\u0900-\u097F\u200C\u200D\u20B9]/.test(
        cleaned
      );
      if (hasNonLatin) {
        setNotice(
          'This output includes non-Latin characters (e.g. Arabic, Chinese or emoji) that the PDF leaves out. Use TXT download or Copy to preserve every character.'
        );
      }
      const bytes = await textToPdf(meta.title, cleaned);
      const filename = sanitizeClientFilename(toolId, 'pdf');
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), filename);
      if (!hasNonLatin) setNotice(`Downloaded ${filename}`);
    } catch {
      setError('Could not export PDF right now.');
    }
  };

  const handleExportTxt = (textToExport: string) => {
    const filename = sanitizeClientFilename(toolId, 'txt');
    downloadBlob(new Blob([textToExport], { type: 'text/plain;charset=utf-8' }), filename);
    setNotice(`Downloaded ${filename}`);
  };

  const handleLoadSample = () => {
    if (toolId === 'ai-resume-coach') {
      setSourceText(
        `Maya Patel — Senior Product Manager\nExperience:\n- Led checkout redesign at Northbridge SaaS (2023–2026), reduced drop-off by 22% across 14 countries.\n- Launched self-serve PDF workspace used by 48,000 monthly teams.\n- Partnered with design, engineering, and analytics on A/B pricing tests.\nSkills: Product Strategy, SQL, Figma, Experimentation, WCAG Accessibility.`
      );
      setTargetRole('Lead Product Manager');
    } else {
      setSourceText(
        `Service Agreement Summary — Northbridge Studio & Meridian Holdings\nEffective Date: January 15, 2027. Term: 12 months with automatic annual renewal unless written notice is provided 30 days prior.\nFees: $4,200 USD per month billed on the 1st of each calendar month. Late invoices accrue 1.5% monthly interest after 15 days past due.\nDeliverables: Monthly design system audits, quarterly accessibility (WCAG 2.2 AA) reviews, and priority turnaround within 2 business days.\nConfidentiality: Both parties agree to keep non-public business data strictly confidential for 3 years after termination.`
      );
    }
    setLoadedFileName('sample-document.txt');
    setError(null);
  };

  const tabLinks: Array<{ id: AiToolId; label: string; Icon: typeof Sparkles }> = [
    { id: 'ai-summarizer', label: 'Summarizer', Icon: BookOpenCheck },
    { id: 'ai-ask-pdf', label: 'Ask Document', Icon: MessageSquareText },
    { id: 'ai-writer', label: 'Rewriter', Icon: PenLine },
    { id: 'ai-resume-coach', label: 'Resume Coach', Icon: UserCheck },
    { id: 'ai-translator', label: 'Translator', Icon: Languages },
  ];

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Studio Switcher Tabs */}
      {onNavigate && (
        <div className="mb-6 flex flex-wrap items-center gap-1.5 pb-3 border-b border-line">
          {tabLinks.map(({ id, label, Icon }) => {
            const active = id === toolId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(`/${id}`)}
                className={`min-h-[38px] px-3.5 rounded-[var(--radius-xs)] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-surface-inverse text-surface'
                    : 'bg-surface border border-line text-ink-muted hover:text-ink hover:bg-surface-raised'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <ToolIconBadge toolId={toolId} product={meta.product} size="lg" />
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink-muted">{meta.eyebrow}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-0.5 break-words">
            {meta.title}
          </h1>
          <p className="text-[15px] text-ink-muted mt-1 max-w-3xl">{meta.description}</p>
        </div>
      </div>

      {aiAvailable === false && (
        <div className="mb-5 rounded-[var(--radius-xs)] border border-line bg-surface-raised px-4 py-3 text-[13px] text-ink-muted flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-accent-text" />
          <span>
            <strong className="font-semibold text-ink">Instant on-device mode active.</strong>{' '}
            {toolId === 'ai-translator'
              ? 'Full neural translation activates automatically once GEMINI_API_KEY is configured on the server. Meanwhile, copy your text directly into a translator below.'
              : 'Summarizer, Ask Document, Rewriter, and Resume Coach run privately right in your browser with zero uploads. They upgrade to Gemini automatically once GEMINI_API_KEY is set on the server.'}
          </span>
        </div>
      )}

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Input & Controls */}
        <div className="lg:col-span-6 bg-surface border border-line rounded-[var(--radius-xs)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="ai-source-textarea" className="text-[13px] font-semibold text-ink">
              {toolId === 'ai-resume-coach' ? 'Resume or Experience Notes' : 'Document Text'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSample}
                className="min-h-[32px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[12px] font-medium text-ink cursor-pointer"
              >
                Try sample
              </button>
              <GoogleDrivePickerButton
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                disabled={extracting}
                compact
                onPickFile={(file) => void handleFileChange(file)}
              />
              <button
                type="button"
                disabled={extracting}
                onClick={() => fileRef.current?.click()}
                className="min-h-[32px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[12px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5" />
                {extracting ? 'Reading...' : 'Upload PDF / TXT'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileChange(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {loadedFileName && (
            <p className="text-[12px] text-ink-subtle flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Loaded: {loadedFileName}</span>
            </p>
          )}

          <textarea
            id="ai-source-textarea"
            rows={10}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder={
              toolId === 'ai-resume-coach'
                ? 'Paste your resume text or bullet notes here, or upload your PDF resume...'
                : 'Paste text here or click "Upload PDF / TXT" to extract pages locally...'
            }
            className="w-full p-3.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] leading-relaxed text-ink placeholder:text-ink-subtle resize-y"
          />

          <div className="flex items-center justify-between text-[12px] text-ink-subtle tabular-nums">
            <span>{sourceText.length.toLocaleString()} / 45,000 characters</span>
            {sourceText && (
              <button
                type="button"
                onClick={() => {
                  setSourceText('');
                  setLoadedFileName(null);
                  setError(null);
                }}
                className="hover:text-bad-text cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Tool-specific controls */}
          {toolId === 'ai-summarizer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Summary style</label>
                <select
                  value={summaryMode}
                  onChange={(e) => setSummaryMode(e.target.value as typeof summaryMode)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                >
                  <option value="concise">Concise Executive</option>
                  <option value="detailed">Detailed Breakdown</option>
                  <option value="bullets">Key Bullet Points</option>
                  <option value="eli5">Plain Everyday Language</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Output language</label>
                <select
                  value={summaryLang}
                  onChange={(e) => setSummaryLang(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                >
                  {TARGET_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {toolId === 'ai-ask-pdf' && (
            <div className="space-y-3 pt-2 border-t border-line">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'What are the key dates and deadlines?',
                  'List all costs, fees, or numbers',
                  'What are the main risks or obligations?',
                ].map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => setQuestion(starter)}
                    className="min-h-[30px] px-2.5 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[12px] text-ink-muted hover:text-ink cursor-pointer"
                  >
                    {starter}
                  </button>
                ))}
              </div>
              <div>
                <label htmlFor="ai-question-input" className="block text-[12px] font-semibold text-ink-muted mb-1">
                  Your question
                </label>
                <input
                  id="ai-question-input"
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !busy && sourceText.trim().length >= 10) {
                      e.preventDefault();
                      void handleRun();
                    }
                  }}
                  placeholder="Ask anything about this document..."
                  className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
                />
              </div>
            </div>
          )}

          {toolId === 'ai-writer' && (
            <div className="space-y-3 pt-2 border-t border-line">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">Editing style / tone</label>
                  <select
                    value={rewriteTone}
                    onChange={(e) => setRewriteTone(e.target.value as typeof rewriteTone)}
                    className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  >
                    <option value="proofread">Proofread &amp; Fix Grammar</option>
                    <option value="professional">Professional &amp; Clear</option>
                    <option value="concise">Short &amp; Concise</option>
                    <option value="friendly">Warm &amp; Friendly</option>
                    <option value="formal">Formal &amp; Executive</option>
                    <option value="academic">Academic &amp; Objective</option>
                    <option value="simplify">Simplify for Global Readers</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">Extra instruction (optional)</label>
                  <input
                    type="text"
                    value={rewriteNotes}
                    onChange={(e) => setRewriteNotes(e.target.value)}
                    placeholder="e.g. Keep under 120 words"
                    className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  />
                </div>
              </div>
            </div>
          )}

          {toolId === 'ai-resume-coach' && (
            <div className="space-y-3 pt-2 border-t border-line">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">Coaching task</label>
                  <select
                    value={resumeAction}
                    onChange={(e) => setResumeAction(e.target.value as typeof resumeAction)}
                    className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  >
                    <option value="review">ATS &amp; Recruiter Review</option>
                    <option value="bullets">Upgrade Impact Bullet Points</option>
                    <option value="summary">Generate 3 Summary Options</option>
                    <option value="cover-letter">Write Tailored Cover Letter</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-ink-muted mb-1">Target role (optional)</label>
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Senior Frontend Engineer"
                    className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">
                  Job description (optional — boosts keyword match)
                </label>
                <textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job posting to tailor your feedback or cover letter..."
                  className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
                />
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/resume-builder')}
                  className="text-[12.5px] font-semibold text-accent-text hover:underline cursor-pointer"
                >
                  Open 6-Template Resume &amp; CV Builder to format your final PDF →
                </button>
              )}
            </div>
          )}

          {toolId === 'ai-translator' && (
            <div className="pt-2 border-t border-line">
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Target language</label>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13.5px] text-ink"
              >
                {TARGET_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-[var(--radius-xs)] border border-bad/40 bg-[var(--icon-rose-soft)] px-3.5 py-2.5 text-[13px] font-medium text-bad-text flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && !error && (
            <p className="text-[12.5px] font-medium text-ok-text flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </p>
          )}

          <button
            type="button"
            disabled={busy || sourceText.trim().length < 2}
            onClick={() => void handleRun()}
            className="w-full min-h-[46px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating response...</span>
              </>
            ) : toolId === 'ai-ask-pdf' ? (
              <>
                <Send className="w-4 h-4" />
                <span>{meta.buttonLabel}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{meta.buttonLabel}</span>
              </>
            )}
          </button>
        </div>

        {/* Right: Structured AI Response Panel */}
        <div className="lg:col-span-6 bg-surface border border-line rounded-[var(--radius-xs)] p-5 sm:p-6 min-h-[440px] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-line">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[17px] font-bold text-ink">
                {toolId === 'ai-ask-pdf' ? 'Document Answers' : 'Result'}
              </h2>
              {usedOnDevice && (result || qaHistory.length > 0) && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-xs)] border border-line bg-surface-raised text-ink-muted">
                  On-device
                </span>
              )}
            </div>
            {(result || qaHistory.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      toolId === 'ai-ask-pdf'
                        ? qaHistory.map((q) => `Q: ${q.question}\nA: ${q.answer}`).join('\n\n')
                        : result
                    )
                  }
                  className="min-h-[32px] px-2.5 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[12px] font-semibold text-ink inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleExportTxt(
                      toolId === 'ai-ask-pdf'
                        ? qaHistory.map((q) => `Q: ${q.question}\nA: ${q.answer}`).join('\n\n')
                        : result
                    )
                  }
                  className="min-h-[32px] px-2.5 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[12px] font-semibold text-ink inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> TXT
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleExportPdf(
                      toolId === 'ai-ask-pdf'
                        ? qaHistory.map((q) => `Q: ${q.question}\nA: ${q.answer}`).join('\n\n')
                        : result
                    )
                  }
                  className="min-h-[32px] px-2.5 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[12px] font-semibold text-ink inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
              </div>
            )}
          </div>

          {toolId === 'ai-ask-pdf' ? (
            qaHistory.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
                <MessageSquareText className="w-9 h-9 text-ink-subtle mb-3" />
                <p className="font-display text-[16px] font-semibold text-ink">Ready for your questions</p>
                <p className="text-[13.5px] text-ink-muted mt-1 max-w-sm">
                  Load a PDF or click &ldquo;Try sample&rdquo;, then ask any question about its terms, numbers, or deadlines.
                </p>
              </div>
            ) : (
              <div className="space-y-4 overflow-y-auto max-h-[600px] amchi-scroll pr-1">
                {qaHistory.map((entry, idx) => (
                  <div key={idx} className="rounded-[var(--radius-xs)] border border-line bg-surface-raised/60 p-4 space-y-2.5">
                    <p className="text-[13px] font-bold text-ink">{entry.question}</p>
                    <SafeMarkdownOutput text={entry.answer} />
                  </div>
                ))}
              </div>
            )
          ) : translatorFallback ? (
            <div className="flex-1 space-y-4 py-2">
              <div className="rounded-[var(--radius-xs)] border border-line bg-surface-raised/70 p-4 space-y-2">
                <p className="font-display text-[15px] font-bold text-ink">
                  Translate into {targetLang}
                </p>
                <p className="text-[13.5px] text-ink-muted leading-relaxed">
                  Server-side neural translation requires <code className="font-mono text-[12px]">GEMINI_API_KEY</code>.
                  Copy your extracted text below and open it in any free translator:
                </p>
                <button
                  type="button"
                  disabled={!sourceText.trim()}
                  onClick={() =>
                    void handleCopy(`Translate the following text cleanly into ${targetLang}:\n\n${sourceText}`)
                  }
                  className="mt-2 min-h-[36px] px-3.5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy text + {targetLang} prompt
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    label: 'Google Translate',
                    href: `https://translate.google.com/?sl=auto&text=${encodeURIComponent(sourceText.slice(0, 1200))}&op=translate`,
                  },
                  { label: 'DeepL Translator', href: 'https://www.deepl.com/translator' },
                  { label: 'Gemini', href: 'https://gemini.google.com/' },
                  { label: 'ChatGPT', href: 'https://chatgpt.com/' },
                  { label: 'Claude', href: 'https://claude.ai/' },
                ].map((ext) => (
                  <a
                    key={ext.label}
                    href={ext.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3.5 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[13px] font-semibold text-ink inline-flex items-center justify-between gap-2 transition-colors"
                  >
                    <span>{ext.label}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-ink-subtle" />
                  </a>
                ))}
              </div>
            </div>
          ) : result ? (
            <div className="flex-1 overflow-y-auto max-h-[640px] amchi-scroll pr-1">
              <SafeMarkdownOutput text={result} />
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
              <Sparkles className="w-9 h-9 text-ink-subtle mb-3" />
              <p className="font-display text-[16px] font-semibold text-ink">Output will appear here</p>
              <p className="text-[13.5px] text-ink-muted mt-1 max-w-sm">
                Upload a PDF, pick from Google Drive, or paste text on the left, then run the tool. Processed privately with zero storage.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
