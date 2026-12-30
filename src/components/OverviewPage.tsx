import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  Globe2,
  GraduationCap,
  History,
  Laptop,
  Lock,
  LogIn,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { type AmchiProductId } from './AmchiLogo';
import { AdSlot } from './AdSlot';
import { PRODUCT_CLASSES, ProductIconBadge, ToolIconBadge } from './ToolIconBadge';
import { useFirebaseAuth } from './FirebaseAuthContext';
import { TOOL_BY_ID, TOOL_CATALOG, type ToolDefinition } from '../data/catalog';
import {
  getToolWorkflowGroup,
  PDF_WORKFLOW_FILTERS,
  PRODUCT_PAGE_BY_ID,
  PRODUCT_PAGES,
  type WorkflowFilter,
} from '../data/productPages';
import { GUIDES } from '../data/guides';

interface OverviewPageProps {
  onNavigate: (path: string) => void;
  disabledTools?: Record<string, boolean>;
  /** When set, renders a dedicated product page (e.g. /pdf-tools, /word-tools, /excel-tools). */
  pageProduct?: Exclude<AmchiProductId, 'tools'>;
}

const TRENDING_IDS = [
  'ai-summarizer',
  'ai-ask-pdf',
  'merge-pdf',
  'compress-pdf',
  'pdf-to-word',
  'invoice-generator',
  'resume-builder',
  'qr-code-generator',
];

const HOME_FAQS = [
  {
    q: 'Is AmchiPDF really free worldwide with no paywalls?',
    a: 'Yes. Every tool is free across every country with no subscriptions, paid downloads, or watermarks. Optional sign-in via Google, Apple, Email, or Phone OTP syncs your favorites, recent tools, and theme preference.',
  },
  {
    q: 'Do my files get uploaded to a server or stored in my account?',
    a: 'Most tools — including Merge, Split, Rotate, Organize, Edit, Sign, HTML/Markdown to PDF, Compare, Grayscale, Flatten, Metadata, Word Editor, Excel/CSV, Image tools, and QR Codes — run 100% locally in your browser. Your PDFs are never saved to Firebase or your Google account.',
  },
  {
    q: 'Which tools require additional server packages?',
    a: 'Office-to-PDF requires LibreOffice, AES-256 Protect/Unlock requires qpdf, and searchable scanned OCR requires OCRmyPDF + Tesseract. Visit System Status anytime to inspect live availability on this host.',
  },
  {
    q: 'Do ads ever overlap upload, editing, or download buttons?',
    a: 'Never. Ad slots stay disabled until configured by the site owner and are strictly excluded from editors, admin consoles, and interactive upload controls.',
  },
];

const USE_CASES = [
  {
    Icon: Briefcase,
    title: 'Business & Global Teams',
    body: 'Compare contract revisions, generate print-ready invoices, flatten approvals, and sign agreements in seconds.',
    cta: 'Open Invoice Generator',
    slug: '/invoice-generator',
    badgeClass: 'bg-[var(--icon-blue-soft)] text-amchi-word-text',
  },
  {
    Icon: GraduationCap,
    title: 'Students & Researchers',
    body: 'Merge lecture slides, turn Markdown study notes into clean A4 PDFs, and convert handouts to grayscale before printing.',
    cta: 'Open Markdown to PDF',
    slug: '/markdown-to-pdf',
    badgeClass: 'bg-[var(--icon-emerald-soft)] text-amchi-excel-text',
  },
  {
    Icon: Scale,
    title: 'Legal & Privacy-First',
    body: 'Strip hidden author metadata, apply visual redactions, and flatten signed PDFs right on your device without cloud storage.',
    cta: 'Open Metadata Editor',
    slug: '/pdf-metadata',
    badgeClass: 'bg-[var(--icon-indigo-soft)] text-amchi-sign-text',
  },
  {
    Icon: Code2,
    title: 'Developers & Creators',
    body: 'Generate crisp PNG/SVG/PDF QR codes, format JSON, generate secure passwords, and export HTML to PDF.',
    cta: 'Open QR Generator',
    slug: '/qr-code-generator',
    badgeClass: 'bg-[var(--icon-amber-soft)] text-[var(--icon-amber-ink)]',
  },
];

function ToolCard({
  tool,
  onNavigate,
  isFavorite,
  onToggleFavorite,
}: {
  tool: ToolDefinition;
  onNavigate: (path: string) => void;
  isFavorite: boolean;
  onToggleFavorite: (tool: ToolDefinition) => void;
}) {
  const productStyle = PRODUCT_CLASSES[tool.product];

  return (
    <div className="relative group h-full min-w-0">
      <button
        type="button"
        onClick={() => onNavigate(tool.slug)}
        className={`w-full text-left h-full min-w-0 bg-surface border border-line rounded-[var(--radius-xs)] p-[var(--space-7)] pr-10 flex flex-col items-start transition-all duration-[var(--motion-duration-fast)] cursor-pointer hover:shadow-[var(--shadow-1)] hover:-translate-y-0.5 active:translate-y-0 active:duration-[var(--motion-duration-instant)] motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${productStyle.hoverBorder}`}
      >
        <div className="flex items-center justify-between w-full">
          <ToolIconBadge toolId={tool.id} product={tool.product} size="md" />
        </div>

        <h3 className="font-display text-[length:var(--font-size-lg)] font-semibold leading-[26px] text-ink mt-[var(--space-6)] break-words group-hover:text-accent-text transition-colors duration-[var(--motion-duration-fast)]">
          {tool.title}
        </h3>
        <p className="text-[length:var(--font-size-sm)] font-normal leading-[var(--font-line-height-base)] text-ink-muted mt-[var(--space-3)] line-clamp-3 break-words flex-1">
          {tool.description}
        </p>

        <div className="mt-4 pt-2.5 w-full border-t border-line/60 flex items-center justify-between text-[12px] font-medium text-ink-subtle">
          <span>{tool.execution === 'device' ? 'On device' : tool.execution === 'server' ? 'Server' : 'Engine setup'}</span>
          <ArrowRight className="w-3.5 h-3.5 text-ink-subtle group-hover:text-accent-text group-hover:translate-x-0.5 transition-all" />
        </div>
      </button>

      <button
        type="button"
        aria-label={isFavorite ? `Remove ${tool.title} from favorites` : `Save ${tool.title} to favorites`}
        aria-pressed={isFavorite}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(tool);
        }}
        className={`absolute top-3 right-3 w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-all duration-[var(--motion-duration-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${
          isFavorite
            ? 'text-[var(--icon-amber)] bg-[var(--icon-amber-soft)] opacity-100'
            : 'text-ink-subtle opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:text-[var(--icon-amber)] hover:bg-surface-raised'
        }`}
      >
        <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
      </button>
    </div>
  );
}

export function OverviewPage({ onNavigate, disabledTools = {}, pageProduct }: OverviewPageProps) {
  const { user, favorites, favoriteIds, recentTools, toggleFavorite, openAuthModal } = useFirebaseAuth();
  const [query, setQuery] = useState('');
  const [workflow, setWorkflow] = useState<WorkflowFilter>('all');

  useEffect(() => {
    setWorkflow('all');
    setQuery('');
  }, [pageProduct]);

  const meta = pageProduct ? PRODUCT_PAGE_BY_ID.get(pageProduct) : undefined;
  const visibleTools = TOOL_CATALOG.filter((t) => disabledTools[t.id] !== false);
  const localToolCount = visibleTools.filter((t) => t.execution === 'device').length;
  const localToolPct = visibleTools.length > 0 ? Math.round((localToolCount / visibleTools.length) * 100) : 0;
  const trendingTools = TRENDING_IDS.map((id) => TOOL_BY_ID.get(id)).filter(
    (t): t is ToolDefinition => Boolean(t && disabledTools[t.id] !== false)
  );

  const pageScopedTools = pageProduct
    ? visibleTools.filter((t) => t.category === pageProduct)
    : visibleTools;

  const filteredTools = pageScopedTools.filter((t) => {
    const matchesWorkflow =
      workflow === 'all'
        ? true
        : workflow === 'trending'
        ? Boolean(t.popular)
        : getToolWorkflowGroup(t) === workflow;
    if (!query.trim()) return matchesWorkflow;
    const q = query.toLowerCase();
    return (
      matchesWorkflow &&
      (t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q)))
    );
  });

  const showWorkflowPills = !pageProduct || pageProduct === 'pdf';
  const showTrendingSpotlight = !pageProduct && workflow === 'all' && !query.trim();
  const showUserShelf = !pageProduct && Boolean(user) && (favorites.length > 0 || recentTools.length > 0) && !query.trim();
  const clearFilters = () => {
    setQuery('');
    setWorkflow('all');
  };

  const scrollToCatalog = () => {
    document.getElementById('all-tools-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="w-full">
      {/* Elevated international hero section */}
      <section className="amchi-hero-wash border-b border-line/70">
        <div className="max-w-[1160px] mx-auto px-[var(--space-6)] sm:px-[var(--space-8)] pt-9 pb-8 sm:pt-14 sm:pb-11 text-center">
          {meta ? (
            <div className="mb-4 flex items-center justify-center">
              <button
                type="button"
                onClick={() => onNavigate('/tools')}
                className="inline-flex items-center gap-1.5 min-h-[30px] px-3.5 rounded-[var(--radius-sm)] bg-surface border border-line hover:border-line-strong text-[12px] font-semibold text-ink-muted hover:text-ink cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Tools</span>
                <span className="text-ink-subtle">/</span>
                <span className="text-ink">{meta.label}</span>
              </button>
            </div>
          ) : (
            <div className="mb-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-1.5 min-h-[30px] px-3 rounded-[var(--radius-sm)] bg-surface border border-line hover:border-line-strong text-[12px] font-semibold text-ink-muted hover:text-ink cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
              <p className="inline-flex items-center gap-2 min-h-[30px] px-4 rounded-[var(--radius-sm)] bg-surface border border-line text-[12px] font-semibold text-ink-muted">
                <Globe2 className="w-3.5 h-3.5 text-accent-text" />
                <span>100% Free Worldwide · {visibleTools.length} Working Tools · AI Studio</span>
              </p>
            </div>
          )}

          <h1 className="font-display text-[length:var(--font-size-3xl)] sm:text-[length:var(--font-size-4xl)] lg:text-[50px] font-bold tracking-tight leading-[1.09] text-ink break-words max-w-4xl mx-auto">
            {meta ? meta.headline : 'Every document tool you need, free for everyone worldwide'}
          </h1>
          <p className="text-[length:var(--font-size-md)] sm:text-[length:var(--font-size-lg)] font-normal leading-[28px] text-ink-muted mt-[var(--space-5)] max-w-3xl mx-auto">
            {meta
              ? meta.subtitle
              : 'Merge, split, compress, convert, edit, compare, sign, invoice, and generate QR codes — fast, private, and watermark-free right in your browser.'}
          </p>

          {/* Primary landing actions on homepage */}
          {!pageProduct && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="min-h-[46px] px-6 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover active:scale-[0.98] motion-reduce:transform-none text-on-accent text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-all duration-[var(--motion-duration-fast)]"
              >
                Explore all {visibleTools.length} tools <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/edit-pdf')}
                className="min-h-[46px] px-6 rounded-[var(--radius-xs)] bg-surface hover:bg-surface-raised border border-line hover:border-line-strong text-ink text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors duration-[var(--motion-duration-fast)]"
              >
                Open PDF Editor
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={() => openAuthModal()}
                  className="min-h-[46px] px-5 rounded-[var(--radius-xs)] bg-surface-raised hover:bg-surface-muted border border-line text-ink text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors duration-[var(--motion-duration-fast)]"
                >
                  <LogIn className="w-4 h-4 text-accent-text" />
                  <span>Sign in to sync</span>
                </button>
              )}
            </div>
          )}

          {/* Compact factual trust bar on homepage */}
          {!pageProduct && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-medium text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-ok-text" /> {localToolCount} local browser tools
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-ok-text" /> Private by design
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-ok-text" /> Zero watermarks or paywalls
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Laptop className="w-4 h-4 text-ok-text" /> Desktop &amp; mobile ready
              </span>
            </div>
          )}

          {/* Compact centered search */}
          <div role="search" className="mt-[var(--space-8)] max-w-xl mx-auto relative">
            <Search className="w-4 h-4 text-ink-subtle absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                meta
                  ? `Search ${meta.label} tools...`
                  : `Search ${visibleTools.length} tools (ai, merge, invoice, resume, qr, word)...`
              }
              aria-label="Search tools"
              className="w-full min-h-[48px] pl-11 pr-10 rounded-[var(--radius-sm)] bg-surface border border-line text-[length:var(--font-size-sm)] font-normal leading-[var(--font-line-height-base)] text-ink placeholder:text-ink-subtle shadow-[var(--shadow-1)]/40 transition-colors duration-[var(--motion-duration-fast)] hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search query"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-ink-subtle hover:text-ink hover:bg-surface-muted absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Rounded filter pills (radius-sm: 24px) */}
          {showWorkflowPills && (
            <div className="mt-[var(--space-7)] flex flex-wrap items-center justify-center gap-[var(--space-4)]">
              {PDF_WORKFLOW_FILTERS.map((pill) => {
                const active = workflow === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setWorkflow(pill.id)}
                    className={`min-h-[38px] px-[var(--space-6)] rounded-[var(--radius-sm)] text-[length:var(--font-size-sm)] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-all duration-[var(--motion-duration-fast)] active:duration-[var(--motion-duration-instant)] active:scale-[0.98] motion-reduce:transform-none ${
                      active
                        ? 'bg-surface-inverse text-surface border border-surface-inverse'
                        : 'bg-surface text-ink border border-line hover:border-line-strong hover:bg-surface-raised'
                    }`}
                  >
                    {pill.id === 'trending' && <TrendingUp className="w-3.5 h-3.5" />}
                    {pill.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Dedicated separate product page switcher pills */}
          <nav
            aria-label="Product tool pages"
            className="mt-[var(--space-5)] flex flex-wrap items-center justify-center gap-[var(--space-3)]"
          >
            <button
              type="button"
              onClick={() => onNavigate('/tools')}
              className={`min-h-[32px] px-[var(--space-5)] rounded-[var(--radius-sm)] text-[length:var(--font-size-xs)] font-medium cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                !pageProduct
                  ? 'bg-surface-raised text-ink font-semibold ring-1 ring-line-strong'
                  : 'text-ink-muted hover:text-ink hover:bg-surface/70'
              }`}
            >
              All ({visibleTools.length})
            </button>
            {PRODUCT_PAGES.map((p) => {
              const cls = PRODUCT_CLASSES[p.id];
              const isCurrent = pageProduct === p.id;
              return (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => onNavigate(p.slug)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`min-h-[32px] px-[var(--space-5)] rounded-[var(--radius-sm)] text-[length:var(--font-size-xs)] font-medium inline-flex items-center gap-[var(--space-3)] cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                    isCurrent ? cls.activeTab : 'text-ink-muted hover:text-ink hover:bg-surface/80'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 ${isCurrent ? 'bg-on-accent' : cls.accentBar}`}
                  />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Signed-in personal quick bar: Favorites & Recent Tools */}
        {showUserShelf && (
          <section
            aria-label="Your synced workspace"
            className="mb-10 bg-surface border border-line rounded-[var(--radius-xs)] p-5 sm:p-6 shadow-[var(--shadow-1)]/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-wider text-accent-text">
                  Welcome back, {(user?.displayName || 'User').split(' ')[0]}
                </p>
                <h2 className="font-display text-lg font-bold text-ink">
                  Your Favorites &amp; Recent Tools
                </h2>
              </div>
              <span className="text-[12px] text-ink-subtle">
                Synced with your account · No PDFs stored in cloud
              </span>
            </div>

            {favorites.length > 0 && (
              <div className="mb-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5 mb-2">
                  <Star className="w-3.5 h-3.5 text-[var(--icon-amber)] fill-current" /> Pinned Favorites
                </p>
                <div className="flex flex-wrap gap-2">
                  {favorites.slice(0, 8).map((fav) => {
                    const t = TOOL_BY_ID.get(fav.toolId);
                    return (
                      <button
                        key={fav.toolId}
                        type="button"
                        onClick={() => onNavigate(fav.slug)}
                        className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line hover:border-line-strong hover:bg-surface inline-flex items-center gap-2 text-[13px] font-semibold text-ink cursor-pointer transition-colors"
                      >
                        <ToolIconBadge toolId={fav.toolId} product={t?.product || 'pdf'} size="xs" />
                        <span>{fav.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {recentTools.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5 mb-2">
                  <History className="w-3.5 h-3.5" /> Recently Opened
                </p>
                <div className="flex flex-wrap gap-2">
                  {recentTools.slice(0, 6).map((rec) => {
                    const t = TOOL_BY_ID.get(rec.toolId);
                    return (
                      <button
                        key={rec.toolId}
                        type="button"
                        onClick={() => onNavigate(rec.slug)}
                        className="min-h-[34px] px-3 rounded-[var(--radius-sm)] bg-canvas border border-line hover:border-line-strong inline-flex items-center gap-2 text-[12.5px] font-medium text-ink-muted hover:text-ink cursor-pointer transition-colors"
                      >
                        <ToolIconBadge toolId={rec.toolId} product={t?.product || 'pdf'} size="xs" />
                        <span>{rec.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Trending Worldwide spotlight strip on homepage */}
        {showTrendingSpotlight && trendingTools.length > 0 && (
          <section className="mb-12" aria-labelledby="trending-heading">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-wider text-accent-text inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Most Searched Worldwide
                </p>
                <h2 id="trending-heading" className="font-display text-2xl font-bold text-ink mt-1">
                  Trending Tools Right Now
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWorkflow('trending')}
                className="text-[14px] font-semibold text-accent-text hover:underline underline-offset-4 cursor-pointer self-start"
              >
                View all trending →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {trendingTools.map((tool) => (
                <button
                  key={`spotlight-${tool.id}`}
                  type="button"
                  onClick={() => onNavigate(tool.slug)}
                  className="group text-left bg-surface border border-line hover:border-line-strong hover:shadow-[var(--shadow-1)] rounded-[var(--radius-xs)] p-4 flex items-center gap-3.5 cursor-pointer transition-all duration-[var(--motion-duration-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
                >
                  <ToolIconBadge toolId={tool.id} product={tool.product} size="md" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-[15px] font-bold text-ink group-hover:text-accent-text transition-colors truncate">
                      {tool.title}
                    </h3>
                    <p className="text-[12.5px] text-ink-muted line-clamp-1 mt-0.5">
                      {tool.description}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-ink-subtle shrink-0 group-hover:text-accent-text group-hover:translate-x-0.5 transition-all" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Full 5-column airy tool card grid */}
        <section id="all-tools-grid" aria-labelledby="catalog-heading" className="scroll-mt-20">
          {!pageProduct && (
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
              <div>
                <h2 id="catalog-heading" className="font-display text-2xl font-bold text-ink">
                  {workflow === 'all' && !query.trim()
                    ? `All ${filteredTools.length} Free Document Tools`
                    : `${filteredTools.length} Matching Tool${filteredTools.length === 1 ? '' : 's'}`}
                </h2>
                <p className="text-[14px] text-ink-muted mt-0.5">
                  Launch any tool in one click, or star your favorites to sync them across devices.
                </p>
              </div>
              {(workflow !== 'all' || query.trim()) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-[13px] font-semibold text-accent-text hover:underline cursor-pointer self-start"
                >
                  Reset filters
                </button>
              )}
            </div>
          )}

          {filteredTools.length === 0 ? (
            <div className="max-w-lg mx-auto bg-surface border border-line rounded-[var(--radius-xs)] p-8 text-center">
              <p className="font-display text-lg font-semibold text-ink">
                No tools match your search
              </p>
              <p className="text-[14px] text-ink-muted mt-1.5">
                Try keywords like merge, invoice, resume, html, markdown, compare, qr, word, or excel.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 min-h-[44px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" /> Clear search &amp; filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filteredTools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  onNavigate={onNavigate}
                  isFavorite={favoriteIds.has(tool.id)}
                  onToggleFavorite={(t) => void toggleFavorite(t)}
                />
              ))}
            </div>
          )}
        </section>

        {/* AdSense safe placement strictly below the tool grid */}
        <div className="mt-12">
          <AdSlot placement="home" pathname={meta?.slug || '/'} />
        </div>

        {/* International landing sections strictly on homepage */}
        {!pageProduct && (
          <>
            {/* How it works — 3 simple steps */}
            <section className="mt-14 pt-12 border-t border-line">
              <div className="text-center max-w-2xl mx-auto mb-9">
                <p className="text-[12px] font-bold uppercase tracking-wider text-accent-text">
                  Simple Workflow
                </p>
                <h2 className="font-display text-3xl font-bold text-ink mt-1.5">
                  From upload to download in three steps
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    step: '01',
                    Icon: Search,
                    title: 'Choose your tool',
                    desc: 'Pick from PDF, Word, Excel, Slides, Image, Sign, OCR, Invoice, Resume, or QR utilities.',
                  },
                  {
                    step: '02',
                    Icon: Upload,
                    title: 'Drop or create content',
                    desc: 'Most operations process 100% locally in your browser without sending files across the internet.',
                  },
                  {
                    step: '03',
                    Icon: CheckCircle2,
                    title: 'Download cleanly',
                    desc: 'Get crisp, watermark-free PDFs, DOCX, XLSX, PPTX, PNG, SVG, or ZIP files ready to share.',
                  },
                ].map(({ step, Icon, title, desc }) => (
                  <div
                    key={step}
                    className="bg-surface border border-line rounded-[var(--radius-xs)] p-6 relative"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <span className="w-11 h-11 rounded-[10px] bg-surface-raised border border-line inline-flex items-center justify-center text-accent-text">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="font-display text-2xl font-bold text-line-strong tabular-nums">
                        {step}
                      </span>
                    </div>
                    <h3 className="font-display text-[18px] font-bold text-ink">{title}</h3>
                    <p className="text-[14px] text-ink-muted mt-1.5 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Built for how the world works — 4 global audiences */}
            <section className="mt-14 pt-12 border-t border-line">
              <div className="text-center max-w-2xl mx-auto mb-9">
                <p className="text-[12px] font-bold uppercase tracking-wider text-accent-text">
                  Built For Global Teams
                </p>
                <h2 className="font-display text-3xl font-bold text-ink mt-1.5">
                  Designed for every document workflow worldwide
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {USE_CASES.map(({ Icon, title, body, cta, slug, badgeClass }) => (
                  <button
                    key={title}
                    type="button"
                    onClick={() => onNavigate(slug)}
                    className="group text-left bg-surface border border-line hover:border-line-strong hover:shadow-[var(--shadow-1)] rounded-[var(--radius-xs)] p-6 flex flex-col cursor-pointer transition-all duration-[var(--motion-duration-fast)]"
                  >
                    <span className={`w-11 h-11 rounded-[10px] inline-flex items-center justify-center mb-4 ${badgeClass}`}>
                      <Icon className="w-5 h-5" />
                    </span>
                    <h3 className="font-display text-[18px] font-bold text-ink">{title}</h3>
                    <p className="text-[14px] text-ink-muted mt-2 leading-relaxed flex-1">{body}</p>
                    <span className="mt-4 text-[13px] font-semibold text-accent-text inline-flex items-center gap-1 group-hover:underline underline-offset-4">
                      {cta} <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Privacy & Optional Account banner */}
            <section className="mt-14 rounded-[var(--radius-xs)] bg-[var(--footer-bg)] text-[var(--footer-ink)] border border-[var(--footer-line)] p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--footer-subtle)] inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Privacy By Architecture
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--footer-ink)] mt-2">
                  Your documents stay yours — fast, private, and free forever
                </h2>
                <p className="text-[15px] text-[var(--footer-muted)] mt-3 leading-relaxed max-w-2xl">
                  {localToolCount} of {visibleTools.length} AmchiPDF tools ({localToolPct}%) run completely inside your browser memory. Signing in with Google, Apple, Email, or Phone OTP is optional and only syncs your favorites, recent tool shortcuts, and theme preference.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  {!user && (
                    <button
                      type="button"
                      onClick={() => openAuthModal()}
                      className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <LogIn className="w-4 h-4" /> Sign in / Create account
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('/privacy')}
                    className={`min-h-[42px] px-5 rounded-[var(--radius-xs)] text-[14px] font-semibold cursor-pointer transition-colors ${
                      user
                        ? 'bg-accent hover:bg-accent-hover text-on-accent'
                        : 'border border-[var(--footer-badge-border)] hover:bg-[var(--footer-bg-hover)] text-[var(--footer-ink)]'
                    }`}
                  >
                    Read Privacy Policy
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/diagnostics')}
                    className="min-h-[42px] px-5 rounded-[var(--radius-xs)] border border-[var(--footer-badge-border)] hover:bg-[var(--footer-bg-hover)] text-[var(--footer-ink)] text-[14px] font-semibold cursor-pointer transition-colors"
                  >
                    Inspect System Status
                  </button>
                </div>
              </div>
              <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
                {[
                  { value: `${visibleTools.length}`, label: 'Free Tools' },
                  { value: '7', label: 'Dedicated Suites' },
                  { value: `${localToolPct}%`, label: 'Browser-Local' },
                  { value: 'A4 / US', label: 'International Sizes' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-[var(--radius-xs)] border border-[var(--footer-line)] bg-[var(--footer-bg-hover)]/60 p-4 text-center"
                  >
                    <p className="font-display text-2xl font-bold text-[var(--footer-ink)] tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-[12px] text-[var(--footer-subtle)] mt-1">{stat.label}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Dedicated suites directory */}
            <section className="mt-14 pt-12 border-t border-line">
              <h2 className="font-display text-2xl font-bold text-ink mb-2 text-center">
                Explore dedicated AmchiTools pages
              </h2>
              <p className="text-[14px] text-ink-muted text-center mb-6">
                Jump directly to focused workspaces for each document family.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                {PRODUCT_PAGES.map((p) => {
                  const cls = PRODUCT_CLASSES[p.id];
                  const count = visibleTools.filter((t) => t.category === p.id).length;
                  return (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => onNavigate(p.slug)}
                      className={`bg-surface border border-line rounded-[var(--radius-xs)] p-[var(--space-6)] flex flex-col items-center text-center cursor-pointer transition-all duration-[var(--motion-duration-instant)] hover:shadow-[var(--shadow-1)] hover:-translate-y-0.5 motion-reduce:transform-none ${cls.hoverBorder}`}
                    >
                      <div className="mb-2.5">
                        <ProductIconBadge product={p.id} size="md" />
                      </div>
                      <span className="font-display text-[14px] font-bold text-ink block">
                        {p.label}
                      </span>
                      <span className="text-[12px] text-ink-subtle tabular-nums">
                        {count} {count === 1 ? 'tool' : 'tools'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Guides & FAQ */}
            <section className="mt-14 pt-12 border-t border-line">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-ink">Helpful Guides</h2>
                  <p className="text-[14px] text-ink-muted mt-1">
                    Original tutorials covering everyday PDF, Word, OCR, and security tasks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/guides')}
                  className="text-[14px] font-medium text-accent-text hover:underline underline-offset-4 cursor-pointer self-start min-h-[36px]"
                >
                  View all {GUIDES.length} guides →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {GUIDES.slice(0, 6).map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => onNavigate(g.slug)}
                    className="text-left h-full min-w-0 bg-surface border border-line hover:border-accent hover:shadow-[var(--shadow-1)] rounded-[var(--radius-xs)] p-[var(--space-7)] cursor-pointer transition-all duration-[var(--motion-duration-fast)]"
                  >
                    <p className="text-[12px] font-medium text-ink-subtle">
                      {g.category} · {g.readTime}
                    </p>
                    <h3 className="font-display text-[16px] font-semibold text-ink mt-1.5 break-words">
                      {g.title}
                    </h3>
                    <p className="text-[13px] text-ink-muted mt-1.5 line-clamp-2 break-words">{g.summary}</p>
                  </button>
                ))}
              </div>
            </section>

            <section className="mt-14 pt-12 border-t border-line">
              <h2 className="font-display text-2xl font-bold text-ink mb-6">Frequently Asked Questions</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {HOME_FAQS.map((item) => (
                  <div key={item.q} className="bg-surface border border-line rounded-[var(--radius-xs)] p-[var(--space-7)]">
                    <h3 className="font-display text-[16px] font-semibold text-ink">{item.q}</h3>
                    <p className="text-[14px] text-ink-muted mt-1.5 leading-relaxed">{item.a}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
