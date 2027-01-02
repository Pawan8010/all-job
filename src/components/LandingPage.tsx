import { SiteLink } from './SiteLink';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Loader2,
  LogIn,
  Search,
  Sparkles,
  Star,
  UserPlus,
  X,
} from 'lucide-react';
import { AmchiLogo, type AmchiBrandId } from './AmchiLogo';
import { TOOL_CATALOG, type ToolDefinition } from '../data/catalog';
import { AdSlot } from './AdSlot';
import { useFirebaseAuth } from './FirebaseAuthContext';
import { PRODUCT_CLASSES, ToolIconBadge } from './ToolIconBadge';
import { AiLogoMarquee } from './AiLogoMarquee';
import { GoogleDriveMark } from './GoogleDrivePickerButton';
import { localRewriteText, localSummarize } from '../lib/localDocAnalyzer';

const AMCHI_SUITE_LINKS: Array<{ brand: AmchiBrandId; path: string; label: string }> = [
  { brand: 'pdf', path: '/pdf-tools', label: 'AmchiPDF' },
  { brand: 'ai', path: '/ai-directory', label: 'AmchiAI' },
  { brand: 'word', path: '/word-tools', label: 'AmchiWord' },
  { brand: 'excel', path: '/excel-tools', label: 'AmchiExcel' },
  { brand: 'slides', path: '/slides-tools', label: 'AmchiSlides' },
  { brand: 'image', path: '/image-tools', label: 'AmchiImage' },
  { brand: 'sign', path: '/sign-tools', label: 'AmchiSign' },
  { brand: 'ocr', path: '/ocr-tools', label: 'AmchiOCR' },
];

const LANDING_MARQUEE_IDS = [
  'chatgpt',
  'claude',
  'gemini',
  'deepseek',
  'perplexity',
  'notebooklm',
  'claude-code',
  'openai-codex',
  'gemini-cli',
  'cursor',
  'midjourney',
  'runway',
];

const LANDING_MARQUEE_ROW_TWO = [
  'windsurf',
  'github-copilot',
  'v0',
  'bolt',
  'lovable',
  'ideogram',
  'elevenlabs',
  'suno',
  'ollama',
  'gamma',
  'n8n',
  'amchi-summarizer',
];

interface LandingPageProps {
  onNavigate: (path: string) => void;
  disabledTools?: Record<string, boolean>;
}

type ToolGroupKey =
  | 'all'
  | 'organize'
  | 'optimize'
  | 'convert'
  | 'edit'
  | 'security'
  | 'ai'
  | 'office'
  | 'image'
  | 'utilities';

interface FilterCategory {
  key: Exclude<ToolGroupKey, 'all'>;
  label: string;
  toolIds: string[];
}

/** iLovePDF-inspired flat category taxonomy covering every single tool in the catalog */
const FILTER_CATEGORIES: FilterCategory[] = [
  {
    key: 'organize',
    label: 'Organize PDF',
    toolIds: ['merge-pdf', 'split-pdf', 'remove-pages', 'extract-pages', 'organize-pdf', 'mix-pdf', 'remove-blank-pages', 'pages-per-sheet'],
  },
  {
    key: 'optimize',
    label: 'Optimize PDF',
    toolIds: ['compress-pdf', 'compress-pdf-to-kb', 'resize-pdf', 'repair-pdf', 'grayscale-pdf', 'flatten-pdf', 'pdf-metadata'],
  },
  {
    key: 'convert',
    label: 'Convert PDF',
    toolIds: [
      'pdf-to-word',
      'pdf-to-powerpoint',
      'pdf-to-excel',
      'word-to-pdf',
      'powerpoint-to-pdf',
      'excel-to-pdf',
      'pdf-to-jpg',
      'pdf-to-png',
      'extract-images-from-pdf',
      'jpg-to-pdf',
      'png-to-pdf',
      'images-to-pdf',
      'html-to-pdf',
      'markdown-to-pdf',
      'pdf-to-text',
    ],
  },
  {
    key: 'edit',
    label: 'Edit PDF',
    toolIds: ['edit-pdf', 'rotate-pdf', 'crop-pdf', 'page-numbers', 'watermark-pdf', 'header-footer-pdf', 'fill-pdf-form', 'compare-pdf'],
  },
  {
    key: 'security',
    label: 'PDF Security',
    toolIds: ['sign-pdf', 'unlock-pdf', 'protect-pdf', 'redact-pdf', 'ocr-pdf'],
  },
  {
    key: 'ai',
    label: 'AI Studio',
    toolIds: ['ai-summarizer', 'ai-ask-pdf', 'ai-writer', 'ai-resume-coach', 'ai-translator'],
  },
  {
    key: 'image',
    label: 'Images',
    toolIds: [
      'compress-image-to-kb',
      'image-resizer',
      'bulk-image-resizer',
      'gif-memes',
      'meme-generator',
      'gif-maker',
      'video-to-gif',
      'heic-to-jpg',
      'svg-to-png',
      'image-color-picker',
      'image-compressor',
      'passport-photo-maker',
      'crop-image',
      'rotate-flip-image',
      'watermark-image',
      'image-to-base64',
      'jpg-to-png',
      'png-to-jpg',
      'webp-converter',
    ],
  },
  {
    key: 'office',
    label: 'Word & Excel',
    toolIds: [
      'word-editor',
      'word-to-text',
      'text-to-word',
      'csv-to-excel',
      'excel-to-csv',
      'spreadsheet-viewer',
      'slide-preview',
    ],
  },
  {
    key: 'utilities',
    label: 'Business & Utilities',
    toolIds: [
      'resume-builder',
      'invoice-generator',
      'qr-code-generator',
      'age-calculator',
      'gst-calculator',
      'sip-calculator',
      'fd-calculator',
      'discount-calculator',
      'cgpa-to-percentage',
      'days-calculator',
      'unit-converter',
      'number-to-words',
      'typing-test',
      'encoder-decoder',
      'qr-code-scanner',
      'barcode-generator',
      'emi-calculator',
      'bmi-calculator',
      'percentage-calculator',
      'case-converter',
      'text-diff-checker',
      'word-counter',
      'password-generator',
      'json-formatter',
      'text-to-speech',
    ],
  },
];

/** Default "All" homepage ordering modeled after iLovePDF's iconic top-row workflow order */
const ALL_PRIORITY_ORDER: string[] = [
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'compress-pdf-to-kb',
  'resize-pdf',
  'pdf-to-word',
  'pdf-to-powerpoint',
  'pdf-to-excel',
  'word-to-pdf',
  'powerpoint-to-pdf',
  'excel-to-pdf',
  'edit-pdf',
  'pdf-to-jpg',
  'jpg-to-pdf',
  'sign-pdf',
  'watermark-pdf',
  'rotate-pdf',
  'html-to-pdf',
  'unlock-pdf',
  'protect-pdf',
  'organize-pdf',
  'remove-pages',
  'extract-pages',
  'crop-pdf',
  'page-numbers',
  'ocr-pdf',
  'compare-pdf',
  'redact-pdf',
  'flatten-pdf',
  'grayscale-pdf',
  'pdf-metadata',
  'markdown-to-pdf',
  'pdf-to-png',
  'png-to-pdf',
  'images-to-pdf',
  'pdf-to-text',
  'ai-summarizer',
  'ai-ask-pdf',
  'ai-writer',
  'ai-resume-coach',
  'ai-translator',
  'resume-builder',
  'invoice-generator',
  'compress-image-to-kb',
  'image-resizer',
  'bulk-image-resizer',
  'image-compressor',
  'passport-photo-maker',
  'crop-image',
  'rotate-flip-image',
  'watermark-image',
  'image-to-base64',
  'jpg-to-png',
  'png-to-jpg',
  'webp-converter',
  'word-editor',
  'word-to-text',
  'text-to-word',
  'csv-to-excel',
  'excel-to-csv',
  'spreadsheet-viewer',
  'slide-preview',
  'qr-code-generator',
  'word-counter',
  'password-generator',
  'json-formatter',
  'text-to-speech',
  'heic-to-jpg',
  'svg-to-png',
  'image-color-picker',
  'gst-calculator',
  'sip-calculator',
  'fd-calculator',
  'discount-calculator',
  'cgpa-to-percentage',
  'days-calculator',
  'unit-converter',
  'number-to-words',
  'typing-test',
  'encoder-decoder',
  'qr-code-scanner',
  'barcode-generator',
  'gif-memes',
  'meme-generator',
  'gif-maker',
  'video-to-gif',
  'fill-pdf-form',
  'repair-pdf',
  'extract-images-from-pdf',
  'header-footer-pdf',
  'pages-per-sheet',
  'remove-blank-pages',
  'mix-pdf',
];

function RevealBlock({
  children,
  eager = false,
  className = '',
}: {
  children: ReactNode;
  eager?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(eager);

  useEffect(() => {
    if (eager || visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '80px 0px', threshold: 0.04 }
    );
    observer.observe(node);
    const safetyTimer = window.setTimeout(() => setVisible(true), 900);
    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, [eager, visible]);

  return (
    <div ref={ref} className={`amchi-reveal ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </div>
  );
}

/** Crisp, flat iLovePDF-style tool tile: icon top-left, subtle star top-right, bold title, concise 2-line description */
function ToolCard({
  tool,
  isFavorite,
  onOpen,
  onToggleFavorite,
}: {
  tool: ToolDefinition;
  isFavorite: boolean;
  onOpen: (path: string) => void;
  onToggleFavorite: (tool: ToolDefinition) => void;
}) {
  const cls = PRODUCT_CLASSES[tool.product];

  return (
    <div
      className={`group relative bg-surface border border-line rounded-[10px] p-5 min-h-[158px] flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${cls.hoverBorder}`}
    >
      <SiteLink
        to={tool.slug}
        onNavigate={onOpen}
        className="text-left flex flex-col flex-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rounded-[6px]"
      >
        <div className="flex items-start justify-between gap-2 mb-3.5">
          <span className="transition-transform duration-150 group-hover:scale-105 shrink-0">
            <ToolIconBadge toolId={tool.id} product={tool.product} size="lg" />
          </span>
          <span className="w-7 h-7 shrink-0" aria-hidden="true" />
        </div>
        <h3 className="font-display text-[17px] font-bold tracking-[-0.015em] text-ink group-hover:text-accent-text transition-colors leading-snug">
          {tool.title}
        </h3>
        <p className="text-[12.5px] text-ink-muted leading-[1.48] mt-1.5 line-clamp-2">
          {tool.description}
        </p>
      </SiteLink>

      <button
        type="button"
        aria-label={isFavorite ? `Remove ${tool.title} from favorites` : `Save ${tool.title} to favorites`}
        aria-pressed={isFavorite}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(tool);
        }}
        className={`absolute top-4 right-4 w-8 h-8 rounded-[var(--radius-control)] inline-flex items-center justify-center cursor-pointer transition-all ${
          isFavorite
            ? 'text-[var(--icon-amber)] bg-[var(--icon-amber-soft)]/70 opacity-100'
            : 'text-ink-subtle opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:text-ink hover:bg-surface-raised'
        }`}
      >
        <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
      </button>
    </div>
  );
}

function QuickAiBar({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [prompt, setPrompt] = useState('');
  const [action, setAction] = useState<'summarize' | 'rewrite' | 'translate'>('summarize');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState('');
  const [isLocalPreview, setIsLocalPreview] = useState(false);
  const [error, setError] = useState('');

  const runLocalQuick = (clean: string) => {
    setIsLocalPreview(true);
    if (action === 'summarize') {
      const md = localSummarize(clean, 'concise', 'English');
      setAnswer(md.replace(/^#{1,3}\s+/gm, '').replace(/\*\*/g, '').replace(/\n---\n.*$/s, '').trim());
    } else if (action === 'rewrite') {
      const md = localRewriteText(clean, 'professional');
      setAnswer(md.split('\n---\n')[0].trim());
    } else {
      setAnswer(
        'Neural translation activates once GEMINI_API_KEY is set on the server. Open the full Translator workspace for one-click copy and free translator links.'
      );
    }
  };

  const handleRun = async () => {
    const clean = prompt.trim();
    if (clean.length < 5) {
      setError('Enter a short sentence or paragraph first.');
      return;
    }
    setBusy(true);
    setError('');
    setAnswer('');
    setIsLocalPreview(false);

    try {
      const endpoint =
        action === 'summarize'
          ? '/api/ai/summarize'
          : action === 'rewrite'
          ? '/api/ai/rewrite'
          : '/api/ai/translate';
      const body =
        action === 'summarize'
          ? { text: clean.length < 20 ? `${clean} — summarize concisely.` : clean, mode: 'concise', language: 'English' }
          : action === 'rewrite'
          ? { text: clean, tone: 'professional' }
          : { text: clean, targetLanguage: 'Spanish', preserveTone: true };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as {
        result?: string;
        error?: string;
        code?: string;
      };
      if (res.status === 503 && data.code === 'AI_NOT_CONFIGURED') {
        runLocalQuick(clean);
        return;
      }
      if (!res.ok || !data.result) {
        setError(data.error || 'Could not generate a response right now.');
        return;
      }
      setAnswer(data.result);
    } catch {
      runLocalQuick(clean);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[10px] border border-line bg-canvas p-4">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <select
          aria-label="Quick AI task"
          value={action}
          onChange={(e) => setAction(e.target.value as typeof action)}
          className="min-h-[42px] px-3 rounded-[8px] bg-surface border border-line text-[13.5px] font-semibold text-ink sm:w-[144px] shrink-0"
        >
          <option value="summarize">Summarize</option>
          <option value="rewrite">Rewrite</option>
          <option value="translate">To Spanish</option>
        </select>
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !busy) {
              e.preventDefault();
              void handleRun();
            }
          }}
          placeholder="Paste text to summarize, rewrite, or translate right here..."
          className="flex-1 min-h-[42px] px-3.5 rounded-[8px] bg-surface border border-line text-[14px] text-ink placeholder:text-ink-subtle"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleRun()}
          className="min-h-[42px] px-5 rounded-[8px] bg-accent hover:bg-accent-hover disabled:opacity-60 text-on-accent text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{busy ? 'Working...' : 'Run AI'}</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2.5 text-[12.5px] font-medium text-bad-text">
          {error}
        </p>
      )}

      {answer && (
        <div className="mt-3 rounded-[8px] bg-surface border border-line p-3.5 amchi-panel-in">
          <p className="text-[13.5px] leading-relaxed text-ink whitespace-pre-wrap">{answer}</p>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAnswer('')}
                className="text-ink-subtle hover:text-ink cursor-pointer"
              >
                Clear
              </button>
              {isLocalPreview && <span className="text-ink-subtle">On-device preview</span>}
            </div>
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  action === 'summarize'
                    ? '/ai-summarizer'
                    : action === 'rewrite'
                    ? '/ai-writer'
                    : '/ai-translator'
                )
              }
              className="font-semibold text-accent-text hover:underline cursor-pointer"
            >
              Open full workspace &rarr;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function LandingPage({ onNavigate, disabledTools }: LandingPageProps) {
  const { user, favoriteIds, favorites, recentTools, toggleFavorite, openAuthModal } = useFirebaseAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ToolGroupKey>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setSearchQuery('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleTools = useMemo(
    () => TOOL_CATALOG.filter((t) => !(disabledTools && disabledTools[t.id] === false)),
    [disabledTools]
  );

  const localToolCount = useMemo(
    () => visibleTools.filter((t) => t.execution === 'device').length,
    [visibleTools]
  );

  const toolById = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    visibleTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [visibleTools]);

  const orderedAllTools = useMemo(() => {
    const placed = new Set<string>();
    const list: ToolDefinition[] = [];
    for (const id of ALL_PRIORITY_ORDER) {
      const tool = toolById.get(id);
      if (tool && !placed.has(id)) {
        placed.add(id);
        list.push(tool);
      }
    }
    for (const tool of visibleTools) {
      if (!placed.has(tool.id)) list.push(tool);
    }
    return list;
  }, [toolById, visibleTools]);

  const categoriesWithTools = useMemo(
    () =>
      FILTER_CATEGORIES.map((cat) => ({
        ...cat,
        items: cat.toolIds
          .map((id) => toolById.get(id))
          .filter((t): t is ToolDefinition => Boolean(t)),
      })).filter((cat) => cat.items.length > 0),
    [toolById]
  );

  const query = searchQuery.trim().toLowerCase();

  const displayedTools = useMemo(() => {
    const pool =
      activeFilter === 'all'
        ? orderedAllTools
        : categoriesWithTools.find((c) => c.key === activeFilter)?.items || [];
    if (!query) return pool;
    return pool.filter(
      (t) =>
        t.title.toLowerCase().includes(query) ||
        t.description.toLowerCase().includes(query) ||
        t.category.toLowerCase().includes(query) ||
        t.slug.toLowerCase().includes(query) ||
        t.keywords.some((k) => k.toLowerCase().includes(query))
    );
  }, [activeFilter, categoriesWithTools, orderedAllTools, query]);

  const savedFavoriteTools = useMemo(
    () => favorites.map((f) => toolById.get(f.toolId)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolById]
  );

  const savedRecentTools = useMemo(
    () => recentTools.map((r) => toolById.get(r.toolId)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolById]
  );

  const isFiltering = query.length > 0 || activeFilter !== 'all';

  return (
    <div className="w-full bg-canvas text-ink">
      {/* Compact Centered iLovePDF-Style Hero + Category Filter Strip */}
      <section className="w-full bg-surface border-b border-line">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-6 sm:pt-11 sm:pb-7 text-center">
          <h1 className="font-display text-[clamp(1.85rem,3.6vw,2.85rem)] font-bold tracking-[-0.025em] leading-[1.12] text-ink text-balance max-w-[26ch] mx-auto">
            Every tool you need to work with PDFs in one place
          </h1>
          <p className="text-[15px] sm:text-[16px] text-ink-muted mt-3 max-w-[66ch] mx-auto leading-relaxed tabular-nums">
            {visibleTools.length} free tools with zero watermarks. {localToolCount} run on your device so you can merge, split, compress, convert, edit, rotate, sign, and summarize files in seconds.
          </p>

          {/* Compact Centered Search */}
          <div className="mt-5 max-w-lg mx-auto relative">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && displayedTools.length > 0) {
                  onNavigate(displayedTools[0].slug);
                }
              }}
              placeholder={`Search ${visibleTools.length} tools (merge, compress, word, resume, ai)...`}
              aria-label="Search tools"
              className="w-full min-h-[44px] pl-10 pr-20 rounded-[10px] bg-canvas border border-line-strong text-[14.5px] text-ink placeholder:text-ink-subtle focus:bg-surface focus:border-accent transition-colors"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded inline-flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-[5px] border border-line bg-surface font-mono text-[11px] font-medium text-ink-subtle pointer-events-none">
                Ctrl K
              </kbd>
            )}
          </div>

          {/* Interactive iLovePDF-Style Category Filter Buttons */}
          <div
            role="tablist"
            aria-label="Filter tools by category"
            className="mt-5 flex items-center justify-start sm:justify-center flex-nowrap sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible amchi-scroll pb-1 sm:pb-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'all'}
              onClick={() => setActiveFilter('all')}
              className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                activeFilter === 'all'
                  ? 'bg-ink text-canvas border-ink'
                  : 'bg-surface text-ink-muted border-line hover:border-line-strong hover:text-ink'
              }`}
            >
              All
            </button>
            {categoriesWithTools.map((cat) => {
              const active = activeFilter === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(active ? 'all' : cat.key)}
                  className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    active
                      ? 'bg-ink text-canvas border-ink'
                      : 'bg-surface text-ink-muted border-line hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        <AdSlot placement="home-top" pathname="/" />
      </div>

      {/* Main Signature iLovePDF Flat Tool Grid — Immediately Above the Fold */}
      <main className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8">
        {/* Compact Inline Favorites & Recent Shortcuts Strip (when populated & not filtering) */}
        {!isFiltering && (savedFavoriteTools.length > 0 || savedRecentTools.length > 0) && (
          <div className="mb-5 pb-4 border-b border-line flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[13px]">
            {savedFavoriteTools.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-semibold text-ink-subtle whitespace-nowrap">
                  <Star className="w-3.5 h-3.5 text-[var(--icon-amber)] fill-current" />
                  <span>Pinned:</span>
                </span>
                {savedFavoriteTools.slice(0, 5).map((tool) => (
                  <SiteLink to={tool.slug} onNavigate={onNavigate}
                    key={`fav-${tool.id}`}
                    className="min-h-[32px] px-2.5 rounded-[7px] bg-surface border border-line hover:border-line-strong inline-flex items-center gap-1.5 font-semibold text-ink cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <ToolIconBadge toolId={tool.id} product={tool.product} size="xs" />
                    <span>{tool.title}</span>
                  </SiteLink>
                ))}
              </div>
            )}
            {savedRecentTools.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink-subtle whitespace-nowrap">Recent:</span>
                {savedRecentTools.slice(0, 5).map((tool) => (
                  <SiteLink to={tool.slug} onNavigate={onNavigate}
                    key={`rec-${tool.id}`}
                    className="text-ink-muted hover:text-accent-text hover:underline underline-offset-4 font-medium cursor-pointer transition-colors whitespace-nowrap"
                  >
                    {tool.title}
                  </SiteLink>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Active filter result line */}
        {isFiltering && (
          <div className="flex items-center justify-between gap-3 mb-4">
            <p className="text-[13.5px] font-semibold text-ink-muted tabular-nums">
              {displayedTools.length} {displayedTools.length === 1 ? 'tool' : 'tools'}
              {activeFilter !== 'all'
                ? ` in ${categoriesWithTools.find((c) => c.key === activeFilter)?.label || activeFilter}`
                : ''}
              {query ? ` for "${searchQuery.trim()}"` : ''}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
              className="text-[13px] font-semibold text-accent-text hover:underline cursor-pointer"
            >
              Show all tools
            </button>
          </div>
        )}

        {/* Flat 5-column desktop grid */}
        {displayedTools.length === 0 ? (
          <div className="bg-surface border border-line rounded-[12px] p-12 text-center">
            <p className="font-display text-lg font-bold text-ink">No matching tools</p>
            <p className="text-[14px] text-ink-muted mt-1">
              Try searching for merge, compress, PDF to Word, resume, invoice, QR, or AI.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
              className="mt-4 min-h-[38px] px-4 rounded-[8px] bg-accent hover:bg-accent-hover text-on-accent text-[13.5px] font-semibold cursor-pointer transition-colors"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
            {displayedTools.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                isFavorite={favoriteIds.has(tool.id)}
                onOpen={onNavigate}
                onToggleFavorite={(t) => void toggleFavorite(t)}
              />
            ))}
          </div>
        )}

      </main>

      {/* A search can leave only a few tools, which would put the two ads close together. */}
      {!isFiltering && (
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <AdSlot placement="home-bottom" pathname="/" />
        </div>
      )}

      {/* AI Document Studio Try-It Bar & Dual Alternating Wave AI Logo Marquee */}
      <RevealBlock>
        <section
          aria-label="AI Document Studio and directory"
          className="w-full bg-surface border-y border-line py-10 sm:py-12"
        >
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em]">
                  AI Document Studio
                </h2>
                <p className="text-[14px] text-ink-muted mt-1">
                  Summarize notes, rewrite drafts, or browse 64 AI tools and coding CLIs.
                </p>
              </div>
              <SiteLink to="/ai-directory" onNavigate={onNavigate}
                className="self-start sm:self-auto text-[13.5px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>Open AI Directory</span>
                <ArrowRight className="w-4 h-4" />
              </SiteLink>
            </div>
            <QuickAiBar onNavigate={onNavigate} />
          </div>

          <div className="mt-8 space-y-2.5">
            <AiLogoMarquee
              toolIds={LANDING_MARQUEE_IDS}
              label="Explore 64 AI tools & coding CLIs"
              durationSec={26}
              wave
              showControls
              onNavigate={onNavigate}
              variant="minimal"
            />
            <AiLogoMarquee
              toolIds={LANDING_MARQUEE_ROW_TWO}
              durationSec={30}
              reverse
              wave
              onNavigate={onNavigate}
              variant="minimal"
            />
          </div>
        </section>
      </RevealBlock>

      {/* Lower iLovePDF-Style "Work Your Way" Suite Row + Google Drive + Account Strip */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-8">
        <RevealBlock>
          <section aria-label="Explore Amchi product suites" className="text-center">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em]">
              Work across the full suite
            </h2>
            <p className="text-[14px] text-ink-muted mt-1.5 max-w-[56ch] mx-auto">
              Switch between PDF, Word, Excel, Slides, Image, Sign, OCR, AI, or import directly from Google Drive.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {AMCHI_SUITE_LINKS.map((suite) => (
                <SiteLink to={suite.path} onNavigate={onNavigate}
                  key={suite.path}
                  className="group inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[10px] bg-surface border border-line hover:border-line-strong hover:-translate-y-0.5 hover:shadow-sm transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <AmchiLogo product={suite.brand} size="sm" iconOnly />
                  <span className="font-display text-[13.5px] font-bold text-ink group-hover:text-accent-text transition-colors">
                    {suite.label}
                  </span>
                </SiteLink>
              ))}
              <SiteLink to="/google-workspace" onNavigate={onNavigate}
                className="group inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[10px] bg-surface border border-line hover:border-line-strong hover:-translate-y-0.5 hover:shadow-sm transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="w-7 h-7 rounded-[8px] bg-surface-raised border border-line inline-flex items-center justify-center shrink-0">
                  <GoogleDriveMark className="w-4 h-4" />
                </span>
                <span className="font-display text-[13.5px] font-bold text-ink group-hover:text-accent-text transition-colors">
                  Google Drive
                </span>
              </SiteLink>
            </div>
          </section>
        </RevealBlock>

        {/* Account Strip */}
        <RevealBlock>
          <section className="rounded-[12px] bg-[var(--footer-bg)] text-[var(--footer-ink)] border border-[var(--footer-line)] px-7 py-7 sm:px-10 sm:py-9 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--footer-ink)]">
                Save favorite tools across devices.
              </h2>
              <p className="text-[14px] text-[var(--footer-muted)] mt-1">
                Google &middot; Apple &middot; Email &middot; Phone OTP
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              {!user ? (
                <>
                  <button
                    type="button"
                    onClick={() => openAuthModal(undefined, 'signup')}
                    className="min-h-[42px] px-5 rounded-[8px] bg-accent hover:bg-accent-hover active:scale-[0.98] text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Create account</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal(undefined, 'signin')}
                    className="min-h-[42px] px-5 rounded-[8px] border border-[var(--footer-badge-border)] hover:bg-[var(--footer-bg-hover)] active:scale-[0.98] text-[var(--footer-ink)] text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign in</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/account')}
                  className="min-h-[42px] px-5 rounded-[8px] bg-accent hover:bg-accent-hover active:scale-[0.98] text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all"
                >
                  <span>Manage account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </section>
        </RevealBlock>
      </div>
    </div>
  );
}
