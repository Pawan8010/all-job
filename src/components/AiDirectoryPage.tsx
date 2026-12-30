import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Lightbulb,
  Search,
  Sparkles,
  Terminal,
  Trophy,
  X,
} from 'lucide-react';
import {
  AI_CATEGORIES,
  AI_DIRECTORY_TOOLS,
  AI_TASK_RECOMMENDATIONS,
  AI_TOOL_BY_ID,
  CODING_CLI_COMPARISON,
  FRONTIER_CHAT_COMPARISON,
  type AiCategoryKey,
  type AiComparisonCard,
  type AiPricingTier,
  type AiToolEntry,
} from '../data/aiDirectory';
import { AiBrandMark } from './AiBrandMark';
import { AiLogoMarquee } from './AiLogoMarquee';

const MARQUEE_ROW_ONE = [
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
  'windsurf',
  'github-copilot',
  'v0',
  'bolt',
  'lovable',
  'midjourney',
];

const MARQUEE_ROW_TWO = [
  'ideogram',
  'recraft',
  'flux',
  'runway',
  'kling',
  'luma',
  'elevenlabs',
  'suno',
  'gamma',
  'napkin',
  'notion-ai',
  'grammarly',
  'otter',
  'ollama',
  'lm-studio',
  'openrouter',
  'n8n',
  'qwen',
  'mistral',
  'kimi',
];

interface AiDirectoryPageProps {
  onNavigate: (path: string) => void;
}

type SortKey = 'featured' | 'free-first' | 'alpha';

const PRICING_FILTERS: Array<'all' | AiPricingTier> = ['all', 'Free', 'Freemium', 'Paid'];
const PRICING_RANK: Record<AiPricingTier, number> = { Free: 0, Freemium: 1, Paid: 2 };

function PricingText({ pricing }: { pricing: AiPricingTier }) {
  const tone =
    pricing === 'Free'
      ? 'text-ok-text font-semibold'
      : pricing === 'Freemium'
      ? 'text-amchi-word-text font-semibold'
      : 'text-ink-muted font-semibold';
  return <span className={tone}>{pricing}</span>;
}

function ToolActionButton({
  tool,
  onNavigate,
  variant = 'primary',
}: {
  tool: AiToolEntry;
  onNavigate: (path: string) => void;
  variant?: 'primary' | 'secondary';
}) {
  const base =
    variant === 'primary'
      ? 'min-h-[40px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap'
      : 'min-h-[40px] px-4 rounded-[var(--radius-xs)] border border-line-strong bg-surface hover:bg-surface-raised text-ink text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap';

  if (tool.isInternal) {
    return (
      <button type="button" onClick={() => onNavigate(tool.url)} className={base}>
        <span>Open in AmchiPDF</span>
        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
      </button>
    );
  }

  return (
    <a href={tool.url} target="_blank" rel="noopener noreferrer" className={base}>
      <span>Visit {tool.name}</span>
      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
    </a>
  );
}

function ComparisonRow({
  cards,
  colsClass,
  onNavigate,
}: {
  cards: AiComparisonCard[];
  colsClass: string;
  onNavigate: (path: string) => void;
}) {
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 ${colsClass} gap-3.5`}>
      {cards.map((card) => {
        const tool = AI_TOOL_BY_ID.get(card.toolId);
        if (!tool) return null;
        return (
          <article
            key={tool.id}
            className="amchi-card-hover bg-surface border border-line hover:border-line-strong rounded-[var(--radius-card)] p-5 flex flex-col justify-between gap-3.5"
          >
            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <AiBrandMark toolId={tool.id} name={tool.name} size="md" />
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-accent-text truncate">{card.verdictLabel}</p>
                  <h3 className="font-display text-[18px] font-bold text-ink leading-tight truncate">{tool.name}</h3>
                </div>
              </div>
              <p className="text-[12px] text-ink-subtle">
                {tool.maker}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <PricingText pricing={tool.pricing} />
                {tool.surface ? (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{tool.surface}</span>
                  </>
                ) : null}
              </p>
              <p className="text-[13.5px] text-ink-muted leading-snug pt-0.5 line-clamp-2">{card.bestWhen}</p>
            </div>
            <div className="pt-2.5 border-t border-line">
              {tool.isInternal ? (
                <button
                  type="button"
                  onClick={() => onNavigate(tool.url)}
                  className="text-[13px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Open in AmchiPDF</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <a
                  href={tool.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[13px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1"
                >
                  <span>Open official site</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function AiDirectoryPage({ onNavigate }: AiDirectoryPageProps) {
  const [selectedTaskId, setSelectedTaskId] = useState<string>(AI_TASK_RECOMMENDATIONS[0].id);
  const [activeCategory, setActiveCategory] = useState<AiCategoryKey>('all');
  const [pricingFilter, setPricingFilter] = useState<'all' | AiPricingTier>('all');
  const [sortBy, setSortBy] = useState<SortKey>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeRecommendation = useMemo(
    () =>
      AI_TASK_RECOMMENDATIONS.find((t) => t.id === selectedTaskId) || AI_TASK_RECOMMENDATIONS[0],
    [selectedTaskId]
  );

  const bestTool = AI_TOOL_BY_ID.get(activeRecommendation.bestToolId);
  const runnerUpTool = AI_TOOL_BY_ID.get(activeRecommendation.runnerUpToolId);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = AI_DIRECTORY_TOOLS.filter((tool) => {
      if (activeCategory !== 'all' && tool.category !== activeCategory) return false;
      if (pricingFilter !== 'all' && tool.pricing !== pricingFilter) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.maker.toLowerCase().includes(q) ||
        tool.categoryLabel.toLowerCase().includes(q) ||
        tool.bestFor.toLowerCase().includes(q) ||
        tool.summary.toLowerCase().includes(q) ||
        (tool.surface || '').toLowerCase().includes(q) ||
        tool.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'free-first') {
      return [...list].sort(
        (a, b) => PRICING_RANK[a.pricing] - PRICING_RANK[b.pricing] || a.name.localeCompare(b.name)
      );
    }
    if (sortBy === 'alpha') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [activeCategory, pricingFilter, searchQuery, sortBy]);

  const isFiltering =
    activeCategory !== 'all' ||
    pricingFilter !== 'all' ||
    sortBy !== 'featured' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setActiveCategory('all');
    setPricingFilter('all');
    setSortBy('featured');
    setSearchQuery('');
  };

  const handleCopyToolLink = async (tool: AiToolEntry) => {
    const targetUrl = tool.isInternal
      ? `${window.location.origin}${tool.url}`
      : tool.url;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedId(tool.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === tool.id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div className="w-full bg-canvas text-ink">
      {/* Ambient Hero */}
      <section className="relative overflow-hidden bg-surface border-b border-line">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="amchi-grid-bg absolute inset-0 opacity-65 dark:opacity-35" />
          <div
            className="amchi-orb-a absolute -top-24 -left-20 w-[400px] h-[400px] rounded-full opacity-18 dark:opacity-25 blur-3xl"
            style={{ background: 'radial-gradient(circle, var(--amchi-ocr-solid) 0%, transparent 70%)' }}
          />
          <div
            className="amchi-orb-b absolute -top-24 -right-20 w-[420px] h-[420px] rounded-full opacity-15 dark:opacity-22 blur-3xl"
            style={{ background: 'radial-gradient(circle, var(--amchi-word-solid) 0%, transparent 70%)' }}
          />
        </div>

        <div className="relative max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="max-w-2xl space-y-2.5 amchi-rise">
            <p className="text-[13px] font-medium text-ink-subtle tabular-nums">
              {AI_DIRECTORY_TOOLS.length} AI tools
              <span className="mx-2" aria-hidden="true">·</span>
              {AI_TASK_RECOMMENDATIONS.length} task guides
              <span className="mx-2" aria-hidden="true">·</span>
              Official links
            </p>
            <h1 className="font-display text-[clamp(2rem,4.4vw,3.3rem)] font-bold tracking-[-0.03em] leading-[1.06] text-ink">
              Every major AI, <span className="text-accent-text">ranked by task</span>.
            </h1>
            <p className="text-[15.5px] sm:text-[16.5px] text-ink-muted leading-relaxed max-w-[56ch]">
              Chatbots, coding CLIs, design, video, and local models—pick the right tool and launch it in one click.
            </p>
          </div>
        </div>
      </section>

      {/* Seamless dual-row alternating wave AI logo marquee */}
      <div className="w-full bg-surface-raised/45 border-b border-line py-6 sm:py-8 space-y-2.5">
        <AiLogoMarquee
          toolIds={MARQUEE_ROW_ONE}
          label={`${AI_DIRECTORY_TOOLS.length} verified AI tools · Direct official links`}
          durationSec={28}
          wave
          showControls
          onNavigate={onNavigate}
          variant="minimal"
        />
        <AiLogoMarquee
          toolIds={MARQUEE_ROW_TWO}
          durationSec={32}
          reverse
          wave
          onNavigate={onNavigate}
          variant="minimal"
        />
      </div>

      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12 space-y-11">
        {/* Interactive Task Matcher */}
        <section
          aria-labelledby="task-matcher-heading"
          className="bg-surface border border-line rounded-[var(--radius-card)] p-5 sm:p-8 space-y-6 amchi-rise amchi-rise-1"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2
                id="task-matcher-heading"
                className="font-display text-[22px] sm:text-[26px] font-bold text-ink flex items-center gap-2"
              >
                <Sparkles className="w-5 h-5 text-accent-text shrink-0" />
                <span>Which AI should I use?</span>
              </h2>
              <p className="text-[14px] text-ink-muted mt-1">
                Pick a task for the #1 pick and official link.
              </p>
            </div>
            <p className="text-[12.5px] text-ink-subtle tabular-nums">
              {AI_TASK_RECOMMENDATIONS.length} workflows covered
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose a task">
            {AI_TASK_RECOMMENDATIONS.map((rec) => {
              const active = rec.id === selectedTaskId;
              return (
                <button
                  key={rec.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTaskId(rec.id)}
                  className={`min-h-[38px] px-3.5 rounded-[var(--radius-xs)] text-[13px] font-semibold cursor-pointer transition-all duration-150 whitespace-nowrap ${
                    active
                      ? 'bg-surface-inverse text-surface shadow-sm'
                      : 'bg-surface-raised border border-line text-ink-muted hover:text-ink hover:border-line-strong'
                  }`}
                >
                  {rec.shortLabel}
                </button>
              );
            })}
          </div>

          {bestTool && (
            <div
              key={activeRecommendation.id}
              className="amchi-panel-in pt-5 border-t border-line grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-7 space-y-3.5">
                <p className="text-[12.5px] font-semibold text-accent-text flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Best pick for: {activeRecommendation.task}</span>
                </p>
                <div className="flex items-center gap-3.5">
                  <AiBrandMark toolId={bestTool.id} name={bestTool.name} size="lg" />
                  <div className="min-w-0">
                    <h3 className="font-display text-[24px] font-bold text-ink leading-tight truncate">
                      {bestTool.name}
                    </h3>
                    <p className="text-[13px] text-ink-subtle mt-0.5 truncate">
                      {bestTool.maker}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {bestTool.categoryLabel}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <PricingText pricing={bestTool.pricing} />
                      {bestTool.surface ? (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{bestTool.surface}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>
                <p className="text-[14.5px] text-ink-muted leading-relaxed">
                  {activeRecommendation.whyBest}
                </p>
                <div className="flex items-start gap-2 text-[13px] text-ink-subtle bg-surface-raised rounded-[var(--radius-xs)] px-3.5 py-2.5">
                  <Lightbulb className="w-4 h-4 text-[var(--icon-amber)] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink font-semibold">Quick tip:</strong>{' '}
                    {activeRecommendation.tip}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <ToolActionButton tool={bestTool} onNavigate={onNavigate} variant="primary" />
                  {runnerUpTool && (
                    <ToolActionButton
                      tool={runnerUpTool}
                      onNavigate={onNavigate}
                      variant="secondary"
                    />
                  )}
                </div>
              </div>

              {runnerUpTool && (
                <div className="lg:col-span-5 bg-surface-raised rounded-[var(--radius-xs)] border border-line p-5 space-y-2.5">
                  <p className="text-[12px] font-semibold text-ink-subtle">Runner-up</p>
                  <div className="flex items-center gap-3">
                    <AiBrandMark toolId={runnerUpTool.id} name={runnerUpTool.name} size="md" />
                    <div className="min-w-0">
                      <h4 className="font-display text-[19px] font-bold text-ink leading-tight truncate">{runnerUpTool.name}</h4>
                      <p className="text-[12.5px] text-ink-subtle truncate">
                        {runnerUpTool.maker}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <PricingText pricing={runnerUpTool.pricing} />
                      </p>
                    </div>
                  </div>
                  <p className="text-[13.5px] text-ink-muted leading-relaxed">
                    {runnerUpTool.summary}
                  </p>
                  <ul className="pt-1 space-y-1.5">
                    {runnerUpTool.highlights.map((h) => (
                      <li key={h} className="text-[12.5px] text-ink-muted flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-ok-text shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Head-to-Head Spotlights */}
        <section aria-labelledby="chat-compare-heading" className="space-y-4">
          <div>
            <h2
              id="chat-compare-heading"
              className="font-display text-[20px] sm:text-[24px] font-bold text-ink"
            >
              ChatGPT vs Claude vs Gemini vs DeepSeek
            </h2>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Quick verdict on the top four everyday assistants.
            </p>
          </div>
          <ComparisonRow
            cards={FRONTIER_CHAT_COMPARISON}
            colsClass="lg:grid-cols-4"
            onNavigate={onNavigate}
          />
        </section>

        <section aria-labelledby="cli-compare-heading" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2
                id="cli-compare-heading"
                className="font-display text-[20px] sm:text-[24px] font-bold text-ink flex items-center gap-2"
              >
                <Terminal className="w-5 h-5 text-accent-text shrink-0" />
                <span>Claude Code vs OpenAI Codex vs Gemini CLI</span>
              </h2>
              <p className="text-[14px] text-ink-muted mt-0.5">
                Terminal coding agents for refactors, git, and local workflows.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('cli-agents');
                document.getElementById('directory-heading')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="self-start sm:self-auto text-[13px] font-semibold text-accent-text hover:underline cursor-pointer whitespace-nowrap"
            >
              View all coding CLIs &amp; agents →
            </button>
          </div>
          <ComparisonRow
            cards={CODING_CLI_COMPARISON}
            colsClass="lg:grid-cols-3"
            onNavigate={onNavigate}
          />
        </section>

        {/* Full Directory Search, Filters & Sort */}
        <section aria-labelledby="directory-heading" className="space-y-5 scroll-mt-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h2
                id="directory-heading"
                className="font-display text-[22px] sm:text-[26px] font-bold text-ink"
              >
                Complete AI Tools Directory
              </h2>
              <p className="text-[14px] text-ink-muted mt-1 tabular-nums">
                Showing {filteredTools.length} of {AI_DIRECTORY_TOOLS.length} tools
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
              <div className="relative flex-1 sm:w-[260px]">
                <Search
                  aria-hidden="true"
                  className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search codex, cli, video, free..."
                  aria-label="Search AI directory"
                  className="w-full min-h-[42px] pl-9 pr-8 rounded-[var(--radius-xs)] bg-surface border border-line text-[14px] text-ink placeholder:text-ink-subtle focus:border-accent"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded inline-flex items-center justify-center text-ink-subtle hover:text-ink cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                className="inline-flex items-center p-1 rounded-[var(--radius-xs)] bg-surface border border-line self-start sm:self-auto"
                role="group"
                aria-label="Filter by pricing"
              >
                {PRICING_FILTERS.map((tier) => {
                  const active = pricingFilter === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setPricingFilter(tier)}
                      className={`min-h-[32px] px-2.5 rounded-[6px] text-[12.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-surface-inverse text-surface'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {tier === 'all' ? 'All' : tier}
                    </button>
                  );
                })}
              </div>

              <select
                aria-label="Sort AI tools"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="min-h-[42px] px-3 rounded-[var(--radius-xs)] bg-surface border border-line text-[13px] font-semibold text-ink self-start sm:self-auto"
              >
                <option value="featured">Sort: Featured</option>
                <option value="free-first">Sort: Free first</option>
                <option value="alpha">Sort: Name A–Z</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {AI_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveCategory(cat.key)}
                  className={`min-h-[36px] px-3.5 rounded-[var(--radius-xs)] text-[13px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-accent text-on-accent'
                      : 'bg-surface border border-line text-ink-muted hover:text-ink hover:border-line-strong'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
            {isFiltering && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[36px] px-3 text-[13px] font-semibold text-accent-text hover:underline cursor-pointer"
              >
                Reset all
              </button>
            )}
          </div>

          {filteredTools.length === 0 ? (
            <div className="bg-surface border border-line rounded-[var(--radius-card)] p-10 text-center space-y-3">
              <p className="text-[15px] font-semibold text-ink">No AI tools match that filter.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[40px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[13.5px] font-semibold cursor-pointer transition-colors"
              >
                Show all {AI_DIRECTORY_TOOLS.length} AI tools
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTools.map((tool) => {
                const isCopied = copiedId === tool.id;
                return (
                  <article
                    key={tool.id}
                    className="amchi-card-hover bg-surface border border-line hover:border-line-strong rounded-[var(--radius-card)] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <AiBrandMark toolId={tool.id} name={tool.name} size="md" />
                        <div className="min-w-0">
                          <h3 className="font-display text-[18px] font-bold text-ink leading-tight truncate">
                            {tool.name}
                          </h3>
                          <p className="text-[12px] text-ink-subtle mt-0.5 truncate">
                            {tool.maker}
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <PricingText pricing={tool.pricing} />
                            {tool.surface ? (
                              <>
                                <span className="mx-1.5" aria-hidden="true">·</span>
                                <span>{tool.surface}</span>
                              </>
                            ) : null}
                          </p>
                        </div>
                      </div>

                      <p className="text-[13.5px] font-semibold text-ink leading-snug line-clamp-2">
                        Best for: <span className="font-normal text-ink-muted">{tool.bestFor}</span>
                      </p>

                      <p className="text-[12.5px] text-ink-subtle leading-snug line-clamp-2">{tool.summary}</p>
                    </div>

                    <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyToolLink(tool)}
                        aria-label={`Copy link for ${tool.name}`}
                        className="text-[12px] font-medium text-ink-subtle hover:text-ink inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-ok-text" />
                            <span className="text-ok-text font-semibold">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy link</span>
                          </>
                        )}
                      </button>

                      {tool.isInternal ? (
                        <button
                          type="button"
                          onClick={() => onNavigate(tool.url)}
                          className="shrink-0 text-[13px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <span>Open tool</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <a
                          href={tool.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 text-[13px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>Visit site</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Comparison Cheat Sheet Table */}
        <section
          aria-labelledby="comparison-heading"
          className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden"
        >
          <div className="px-5 py-5 sm:px-7 border-b border-line">
            <h2 id="comparison-heading" className="font-display text-[20px] sm:text-[22px] font-bold text-ink">
              At a glance: best AI by task
            </h2>
            <p className="text-[13.5px] text-ink-muted mt-1">
              Quick jump to the top pick for every workflow.
            </p>
          </div>
          <div className="overflow-x-auto amchi-scroll">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-line text-[12px] font-semibold text-ink-subtle bg-surface-raised/60">
                  <th className="py-3 px-5 sm:px-7">Task</th>
                  <th className="py-3 px-4">Best AI</th>
                  <th className="py-3 px-4">Runner-up</th>
                  <th className="py-3 px-4">Pricing</th>
                  <th className="py-3 px-5 sm:px-7 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-[13.5px]">
                {AI_TASK_RECOMMENDATIONS.map((rec) => {
                  const best = AI_TOOL_BY_ID.get(rec.bestToolId);
                  const runner = AI_TOOL_BY_ID.get(rec.runnerUpToolId);
                  if (!best) return null;
                  return (
                    <tr key={rec.id} className="hover:bg-surface-raised/40 transition-colors">
                      <td className="py-3.5 px-5 sm:px-7 font-medium text-ink">{rec.task}</td>
                      <td className="py-3.5 px-4 font-semibold text-ink">
                        <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                          <AiBrandMark toolId={best.id} name={best.name} size="sm" />
                          <span>{best.name}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-ink-muted">
                        {runner ? (
                          <span className="inline-flex items-center gap-2 whitespace-nowrap">
                            <AiBrandMark toolId={runner.id} name={runner.name} size="sm" monochrome />
                            <span>{runner.name}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <PricingText pricing={best.pricing} />
                      </td>
                      <td className="py-3.5 px-5 sm:px-7 text-right whitespace-nowrap">
                        {best.isInternal ? (
                          <button
                            type="button"
                            onClick={() => onNavigate(best.url)}
                            className="text-[13px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Open</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <a
                            href={best.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[13px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1"
                          >
                            <span>Visit</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
