import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Home,
  LayoutGrid,
  PauseCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { TOOL_BY_ID, TOOL_CATALOG, type ToolDefinition } from '../data/catalog';
import { GUIDES } from '../data/guides';
import { PRODUCT_PAGES } from '../data/productPages';
import { PRODUCT_CLASSES, ToolIconBadge } from './ToolIconBadge';

export interface SuggestedRoute {
  slug: string;
  title: string;
  description: string;
  kind: 'tool' | 'suite' | 'guide';
  tool?: ToolDefinition;
}

const POPULAR_TOOL_IDS = [
  'merge-pdf',
  'compress-pdf',
  'pdf-to-word',
  'compress-image-to-kb',
  'resume-builder',
  'ai-summarizer',
];

function tokenizePath(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/2/g, ' to ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && tok !== 'pdf' && tok !== 'how' && tok !== 'the');
}

function editDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  const prev = new Array<number>(t.length + 1);
  const curr = new Array<number>(t.length + 1);
  for (let j = 0; j <= t.length; j += 1) prev[j] = j;
  for (let i = 1; i <= s.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j += 1) prev[j] = curr[j];
  }
  return prev[t.length];
}

const ALIAS_HINTS: Record<string, string[]> = {
  cv: ['resume-builder', 'ai-resume-coach'],
  resume: ['resume-builder', 'ai-resume-coach'],
  bill: ['invoice-generator'],
  invoice: ['invoice-generator'],
  kb: ['compress-image-to-kb', 'image-compressor'],
  resize: ['image-resizer', 'bulk-image-resizer', 'compress-image-to-kb'],
  photo: ['passport-photo-maker', 'image-resizer', 'crop-image'],
  passport: ['passport-photo-maker'],
  img: ['image-resizer', 'compress-image-to-kb', 'image-compressor'],
  pic: ['image-resizer', 'crop-image'],
  combine: ['merge-pdf'],
  join: ['merge-pdf'],
  cut: ['split-pdf', 'crop-pdf'],
  shrink: ['compress-pdf', 'compress-image-to-kb'],
  lock: ['protect-pdf'],
  unlock: ['unlock-pdf'],
  docx: ['pdf-to-word', 'word-to-pdf', 'word-editor'],
  xlsx: ['pdf-to-excel', 'csv-to-excel', 'excel-to-pdf'],
  pptx: ['pdf-to-powerpoint', 'powerpoint-to-pdf'],
  qr: ['qr-code-generator', 'qr-code-scanner'],
  scan: ['qr-code-scanner', 'ocr-pdf'],
  barcode: ['barcode-generator'],
  tax: ['gst-calculator'],
  iphone: ['heic-to-jpg'],
  cheque: ['number-to-words'],
  marks: ['cgpa-to-percentage', 'percentage-calculator'],
  date: ['days-calculator', 'age-calculator'],
  ai: ['ai-summarizer', 'ai-ask-pdf', 'ai-writer'],
  summarize: ['ai-summarizer'],
  translate: ['ai-translator'],
};

/**
 * Pure helper used by the 404 page and unit tests to suggest relevant working pages
 * from a mistyped or outdated URL path.
 */
export function suggestRoutesForPath(rawPath: string, limit = 4): SuggestedRoute[] {
  const cleaned = (rawPath || '').split('?')[0].split('#')[0].trim().toLowerCase();
  if (!cleaned || cleaned === '/') return [];

  const slugBare = cleaned.replace(/^\/+|\/+$/g, '').replace(/\//g, '-');
  const rawTokens = cleaned
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const meaningfulTokens = tokenizePath(cleaned);

  const aliasBoost = new Set<string>();
  for (const tok of rawTokens) {
    const mapped = ALIAS_HINTS[tok];
    if (mapped) mapped.forEach((id) => aliasBoost.add(id));
  }

  const scored: Array<{ route: SuggestedRoute; score: number }> = [];

  for (const tool of TOOL_CATALOG) {
    const targetSlug = tool.slug.slice(1).toLowerCase();
    const haystack = `${tool.title} ${tool.description} ${tool.keywords.join(' ')} ${targetSlug}`.toLowerCase();
    let score = 0;

    if (aliasBoost.has(tool.id)) score += 45;
    if (targetSlug.includes(slugBare) || slugBare.includes(targetSlug)) score += 40;

    for (const tok of meaningfulTokens) {
      if (targetSlug.includes(tok)) score += 20;
      else if (haystack.includes(tok)) score += 10;
    }

    const dist = editDistance(slugBare, targetSlug);
    const maxLen = Math.max(slugBare.length, targetSlug.length, 1);
    const similarity = 1 - dist / maxLen;
    if (similarity >= 0.45) score += Math.round(similarity * 35);

    if (score >= 18) {
      scored.push({
        route: {
          slug: tool.slug,
          title: tool.title,
          description: tool.description,
          kind: 'tool',
          tool,
        },
        score,
      });
    }
  }

  for (const suite of PRODUCT_PAGES) {
    const targetSlug = suite.slug.slice(1).toLowerCase();
    let score = 0;
    if (targetSlug.includes(slugBare) || slugBare.includes(targetSlug)) score += 35;
    for (const tok of rawTokens) {
      if (targetSlug.includes(tok) || suite.label.toLowerCase().includes(tok)) score += 16;
    }
    if (score >= 20) {
      scored.push({
        route: {
          slug: suite.slug,
          title: `${suite.label} Suite`,
          description: suite.subtitle,
          kind: 'suite',
        },
        score,
      });
    }
  }

  for (const guide of GUIDES) {
    const targetSlug = guide.slug.slice(1).toLowerCase();
    let score = 0;
    if (cleaned.startsWith('/guide')) score += 12;
    for (const tok of meaningfulTokens) {
      if (targetSlug.includes(tok)) score += 15;
      else if (guide.title.toLowerCase().includes(tok)) score += 9;
    }
    if (score >= 22) {
      scored.push({
        route: {
          slug: guide.slug,
          title: guide.title,
          description: guide.summary,
          kind: 'guide',
        },
        score,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const out: SuggestedRoute[] = [];
  for (const entry of scored) {
    if (seen.has(entry.route.slug)) continue;
    seen.add(entry.route.slug);
    out.push(entry.route);
    if (out.length >= limit) break;
  }
  return out;
}

function DocumentIllustration({ variant }: { variant: 'not-found' | 'disabled' | 'runtime' }) {
  const accentColor =
    variant === 'disabled'
      ? 'var(--amchi-warn)'
      : 'var(--amchi-accent)';

  return (
    <svg
      viewBox="0 0 220 156"
      fill="none"
      aria-hidden="true"
      className="w-[184px] sm:w-[216px] h-auto mx-auto select-none"
    >
      {/* Subtle tilted back page */}
      <g transform="rotate(-11 72 78)">
        <rect
          x="36"
          y="24"
          width="88"
          height="112"
          rx="10"
          fill="var(--amchi-surface-raised)"
          stroke="var(--amchi-line-strong)"
          strokeWidth="1.5"
        />
        <line x1="52" y1="48" x2="102" y2="48" stroke="var(--amchi-line-strong)" strokeWidth="2" strokeLinecap="round" />
        <line x1="52" y1="62" x2="94" y2="62" stroke="var(--amchi-line)" strokeWidth="2" strokeLinecap="round" />
        <line x1="52" y1="76" x2="106" y2="76" stroke="var(--amchi-line)" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Main tilted front page */}
      <g transform="rotate(6 122 80)">
        <rect
          x="74"
          y="22"
          width="94"
          height="116"
          rx="10"
          fill="var(--amchi-surface)"
          stroke="var(--amchi-line-strong)"
          strokeWidth="1.5"
        />
        {/* Folded corner */}
        <path
          d="M142 22 L168 48 L148 48 C144.69 48 142 45.31 142 42 Z"
          fill="var(--amchi-surface-muted)"
          stroke="var(--amchi-line-strong)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="90" y="46" width="38" height="6" rx="3" fill={accentColor} fillOpacity="0.22" />
        <line x1="90" y1="66" x2="150" y2="66" stroke="var(--amchi-line-strong)" strokeWidth="2" strokeLinecap="round" />
        <line x1="90" y1="80" x2="142" y2="80" stroke="var(--amchi-line)" strokeWidth="2" strokeLinecap="round" />
        <line x1="90" y1="94" x2="136" y2="94" stroke="var(--amchi-line)" strokeWidth="2" strokeLinecap="round" />
        <line x1="90" y1="112" x2="122" y2="112" stroke="var(--amchi-line)" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
      </g>

      {/* Crisp geometric focal ring */}
      {variant === 'not-found' && (
        <g transform="translate(132 82)">
          <circle cx="24" cy="24" r="24" fill="var(--amchi-surface)" stroke={accentColor} strokeWidth="2.5" />
          <line x1="42" y1="42" x2="58" y2="58" stroke={accentColor} strokeWidth="4" strokeLinecap="round" />
          <path
            d="M19.5 18.5C19.5 15.8 21.5 14 24.2 14C26.9 14 28.8 15.6 28.8 18C28.8 20.6 24.4 21.3 24.4 24.5"
            stroke={accentColor}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="24.4" cy="30.5" r="1.6" fill={accentColor} />
        </g>
      )}

      {variant === 'disabled' && (
        <g transform="translate(132 82)">
          <circle cx="24" cy="24" r="24" fill="var(--amchi-surface)" stroke={accentColor} strokeWidth="2.5" />
          <rect x="16" y="14" width="5" height="20" rx="2" fill={accentColor} />
          <rect x="27" y="14" width="5" height="20" rx="2" fill={accentColor} />
        </g>
      )}

      {variant === 'runtime' && (
        <g transform="translate(132 82)">
          <circle cx="24" cy="24" r="24" fill="var(--amchi-surface)" stroke={accentColor} strokeWidth="2.5" />
          <line x1="24" y1="13" x2="24" y2="26" stroke={accentColor} strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="33" r="1.9" fill={accentColor} />
        </g>
      )}
    </svg>
  );
}

interface NotFoundPageProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  title?: string;
  description?: string;
}

export function NotFoundPage({
  currentPath,
  onNavigate,
  title = 'We couldn\u2019t find that page',
  description = 'The link may be outdated, mistyped, or moved. Search any free tool below or jump back to a workspace.',
}: NotFoundPageProps) {
  const [query, setQuery] = useState('');

  const suggestions = useMemo(() => suggestRoutesForPath(currentPath, 4), [currentPath]);

  const popularTools = useMemo(
    () =>
      POPULAR_TOOL_IDS.map((id) => TOOL_BY_ID.get(id)).filter(
        (t): t is ToolDefinition => Boolean(t)
      ),
    []
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return TOOL_CATALOG.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
    ).slice(0, 6);
  }, [query]);

  const handleGoBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    } else {
      onNavigate('/');
    }
  };

  return (
    <section
      aria-labelledby="not-found-heading"
      className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16"
    >
      {/* Hero Error Frame */}
      <div className="bg-surface border border-line rounded-[var(--radius-card)] p-7 sm:p-10 lg:p-12 shadow-[var(--shadow-1)]/40 text-center">
        <DocumentIllustration variant="not-found" />

        <p className="mt-4 text-[13px] font-medium text-ink-subtle tabular-nums">
          <span className="font-mono font-semibold text-accent-text">404</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>Page not found</span>
        </p>

        <h1
          id="not-found-heading"
          className="font-display text-[clamp(1.9rem,3.6vw,2.9rem)] font-bold tracking-[-0.025em] leading-[1.12] text-ink mt-2 max-w-2xl mx-auto"
        >
          {title}
        </h1>

        <p className="text-[15px] sm:text-[16px] text-ink-muted mt-3 max-w-xl mx-auto leading-relaxed">
          {description}
        </p>

        {currentPath && currentPath !== '/' && (
          <p className="mt-4 text-[12.5px] text-ink-subtle">
            Requested address:{' '}
            <code className="font-mono text-ink px-2 py-0.5 rounded-[6px] bg-surface-raised border border-line break-all">
              {currentPath}
            </code>
          </p>
        )}

        {/* Instant Tool Search */}
        <div className="mt-7 max-w-lg mx-auto relative text-left">
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-ink-subtle absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchResults.length > 0) {
                onNavigate(searchResults[0].slug);
              }
            }}
            aria-label="Search AmchiPDF tools"
            placeholder={`Search ${TOOL_CATALOG.length} tools (e.g. merge, compress kb, resume)...`}
            className="w-full min-h-[48px] pl-11 pr-10 rounded-[var(--radius-control)] bg-surface-raised border border-line-strong text-[14.5px] text-ink placeholder:text-ink-subtle focus:border-ink transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="w-8 h-8 rounded-[6px] inline-flex items-center justify-center text-ink-subtle hover:text-ink absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Live Search Matches */}
        {query.trim().length > 0 && (
          <div className="mt-3 max-w-lg mx-auto text-left">
            {searchResults.length === 0 ? (
              <p className="text-[13.5px] text-ink-muted py-3 text-center">
                No tools matched &ldquo;{query.trim()}&rdquo;. Try PDF, Image, Word, Resume, or AI.
              </p>
            ) : (
              <div className="divide-y divide-line border border-line rounded-[var(--radius-control)] bg-surface overflow-hidden">
                {searchResults.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onNavigate(tool.slug)}
                    className="w-full px-4 py-3 text-left flex items-center gap-3 hover:bg-surface-raised transition-colors cursor-pointer"
                  >
                    <ToolIconBadge toolId={tool.id} product={tool.product} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[14.5px] font-semibold text-ink truncate">
                        {tool.title}
                      </p>
                      <p className="text-[12.5px] text-ink-muted truncate">{tool.description}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-ink-subtle shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Primary Recovery Actions */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="min-h-[44px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Back to homepage</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/tools')}
            className="min-h-[44px] px-5 rounded-[var(--radius-control)] border border-line-strong bg-surface hover:bg-surface-raised text-ink text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Browse all {TOOL_CATALOG.length} tools</span>
          </button>
          <button
            type="button"
            onClick={handleGoBack}
            className="min-h-[44px] px-4 rounded-[var(--radius-control)] text-ink-muted hover:text-ink hover:bg-surface-raised text-[14px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go back</span>
          </button>
        </div>
      </div>

      {/* Smart "Did you mean?" path suggestions */}
      {suggestions.length > 0 && (
        <div className="mt-8">
          <div className="mb-4">
            <h2 className="font-display text-lg font-bold text-ink">
              Did you mean one of these?
            </h2>
            <p className="text-[13.5px] text-ink-muted mt-0.5">
              Closest matching tools, suites, and guides based on the link you opened.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {suggestions.map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => onNavigate(item.slug)}
                className="group text-left bg-surface border border-line hover:border-accent rounded-[var(--radius-control)] p-4 flex flex-col justify-between transition-colors cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {item.tool ? (
                      <ToolIconBadge toolId={item.tool.id} product={item.tool.product} size="sm" />
                    ) : (
                      <span className="w-9 h-9 rounded-[var(--radius-control)] bg-surface-raised text-ink-muted inline-flex items-center justify-center">
                        {item.kind === 'guide' ? <BookOpen className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
                      </span>
                    )}
                    <span className="text-[12px] text-ink-subtle capitalize">{item.kind}</span>
                  </div>
                  <h3 className="font-display text-[15px] font-bold text-ink group-hover:text-accent-text transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-[12.5px] text-ink-muted mt-1 line-clamp-2">{item.description}</p>
                </div>
                <span className="mt-3 text-[12.5px] font-semibold text-accent-text inline-flex items-center gap-1">
                  Open <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popular Workspaces */}
      <div className="mt-10 pt-8 border-t border-line">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Popular free tools</h2>
            <p className="text-[13.5px] text-ink-muted mt-0.5">
              Fast, browser-first tools with no watermarks or account required.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/tools')}
            className="text-[13.5px] font-semibold text-accent-text hover:underline cursor-pointer self-start sm:self-auto"
          >
            View all {TOOL_CATALOG.length} tools &rarr;
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {popularTools.map((tool) => {
            const cls = PRODUCT_CLASSES[tool.product];
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(tool.slug)}
                className={`group text-left bg-surface border border-line rounded-[var(--radius-control)] p-4 flex items-center gap-3.5 transition-all hover:shadow-[var(--shadow-1)]/60 cursor-pointer ${cls.hoverBorder}`}
              >
                <ToolIconBadge toolId={tool.id} product={tool.product} size="md" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[15px] font-bold text-ink group-hover:text-accent-text transition-colors truncate">
                    {tool.title}
                  </h3>
                  <p className="text-[12.5px] text-ink-muted line-clamp-1 mt-0.5">{tool.description}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-ink-subtle shrink-0 group-hover:text-accent-text group-hover:translate-x-0.5 transition-all" />
              </button>
            );
          })}
        </div>

        {/* Helpful Secondary Destinations */}
        <div className="mt-8 pt-6 border-t border-line flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13.5px] text-ink-muted">
          <button
            type="button"
            onClick={() => onNavigate('/pdf-tools')}
            className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" /> PDF Suite
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/image-tools')}
            className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Image Studio
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/guides')}
            className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" /> Helpful Guides
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/diagnostics')}
            className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" /> System Status
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/privacy')}
            className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Privacy Policy
          </button>
        </div>
      </div>
    </section>
  );
}

interface DisabledToolPageProps {
  tool: ToolDefinition;
  onNavigate: (path: string) => void;
  disabledTools?: Record<string, boolean>;
}

export function DisabledToolPage({ tool, onNavigate, disabledTools }: DisabledToolPageProps) {
  const alternatives = TOOL_CATALOG.filter(
    (t) =>
      t.category === tool.category &&
      t.id !== tool.id &&
      !(disabledTools && disabledTools[t.id] === false)
  ).slice(0, 4);

  return (
    <section
      aria-labelledby="disabled-tool-heading"
      className="max-w-[920px] mx-auto px-4 sm:px-6 py-12 sm:py-16"
    >
      <div className="bg-surface border border-line rounded-[var(--radius-card)] p-7 sm:p-10 text-center">
        <DocumentIllustration variant="disabled" />

        <p className="mt-4 text-[13px] font-medium text-warn-text inline-flex items-center gap-1.5">
          <PauseCircle className="w-4 h-4" />
          <span>Temporarily paused</span>
        </p>

        <h1
          id="disabled-tool-heading"
          className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-ink mt-2"
        >
          {tool.title} is currently unavailable
        </h1>

        <p className="text-[15px] text-ink-muted mt-3 max-w-lg mx-auto leading-relaxed">
          The site owner has paused this utility for maintenance. All other AmchiPDF tools remain free and ready to use right now.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="min-h-[44px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Back to homepage</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/diagnostics')}
            className="min-h-[44px] px-5 rounded-[var(--radius-control)] border border-line-strong bg-surface hover:bg-surface-raised text-ink text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Wrench className="w-4 h-4" />
            <span>Check system status</span>
          </button>
        </div>
      </div>

      {alternatives.length > 0 && (
        <div className="mt-8">
          <h2 className="font-display text-lg font-bold text-ink mb-3">
            Available alternatives
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {alternatives.map((alt) => (
              <button
                key={alt.id}
                type="button"
                onClick={() => onNavigate(alt.slug)}
                className="group text-left bg-surface border border-line hover:border-accent rounded-[var(--radius-control)] p-4 flex items-center gap-3.5 transition-colors cursor-pointer"
              >
                <ToolIconBadge toolId={alt.id} product={alt.product} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[15px] font-bold text-ink group-hover:text-accent-text truncate">
                    {alt.title}
                  </p>
                  <p className="text-[12.5px] text-ink-muted line-clamp-1">{alt.description}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-ink-subtle shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

interface RuntimeErrorPageProps {
  message: string;
  details?: string;
  isChunkError?: boolean;
  onRetry: () => void;
}

export function RuntimeErrorPage({
  message,
  details,
  isChunkError = false,
  onRetry,
}: RuntimeErrorPageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const payload = [
      `AmchiPDF Error Report`,
      `URL: ${typeof window !== 'undefined' ? window.location.href : '/'}`,
      `Time: ${new Date().toISOString()}`,
      `Message: ${message}`,
      details ? `Details:\n${details}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas text-ink px-4 py-12">
      <div className="max-w-[600px] w-full bg-surface border border-line rounded-[var(--radius-card)] p-7 sm:p-10 text-center shadow-[var(--shadow-1)]">
        <DocumentIllustration variant="runtime" />

        <p className="mt-4 text-[13px] font-medium text-bad-text tabular-nums">
          <span className="font-mono font-semibold">{isChunkError ? 'Update ready' : '500'}</span>
          <span className="mx-2 text-ink-subtle" aria-hidden="true">·</span>
          <span className="text-ink-subtle">Unexpected error</span>
        </p>

        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink mt-2">
          {isChunkError ? 'A new version is available' : 'Something went wrong'}
        </h1>

        <p className="text-[15px] text-ink-muted mt-3 leading-relaxed max-w-md mx-auto">
          {isChunkError
            ? 'This page loaded an older workspace bundle. Reload to grab the latest version and continue working.'
            : message}
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {isChunkError ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload page</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] px-5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          )}
          {!isChunkError && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-[var(--radius-control)] border border-line-strong bg-surface hover:bg-surface-raised text-ink text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload</span>
            </button>
          )}
          <a
            href="/"
            className="min-h-[44px] px-4 rounded-[var(--radius-control)] text-ink-muted hover:text-ink hover:bg-surface-raised text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Go home</span>
          </a>
        </div>

        <p className="mt-6 text-[12.5px] text-ink-subtle">
          Your local browser files are safe — AmchiPDF never uploads local tool documents.
        </p>

        {details && (
          <details className="mt-6 text-left border border-line rounded-[var(--radius-control)] bg-surface-raised overflow-hidden">
            <summary className="px-4 py-2.5 text-[13px] font-medium text-ink-muted hover:text-ink cursor-pointer flex items-center justify-between list-none">
              <span>Technical details</span>
              <ChevronDown className="w-4 h-4" />
            </summary>
            <div className="px-4 pb-4 pt-1 border-t border-line">
              <pre className="font-mono text-[12px] text-ink-muted overflow-x-auto whitespace-pre-wrap break-words max-h-[180px] amchi-scroll">
                {details}
              </pre>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="mt-3 min-h-[34px] px-3 rounded-[var(--radius-control)] border border-line-strong bg-surface hover:bg-surface-muted text-[12.5px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-ok-text" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy error details'}</span>
              </button>
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
