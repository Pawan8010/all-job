import { ArrowLeft, ArrowRight } from 'lucide-react';
import { GUIDES, GUIDE_BY_SLUG } from '../data/guides';
import { TOOL_BY_SLUG } from '../data/catalog';
import { AdSlot } from './AdSlot';
import { NotFoundPage } from './ErrorPage';

interface GuidesPageProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function GuidesPage({ currentPath, onNavigate }: GuidesPageProps) {
  const article = GUIDE_BY_SLUG.get(currentPath);

  if (article) {
    return (
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <nav aria-label="Breadcrumb" className="text-xs text-ink-subtle flex items-center gap-2 mb-6">
          <button type="button" onClick={() => onNavigate('/')} className="hover:text-ink cursor-pointer">Home</button>
          <span>/</span>
          <button type="button" onClick={() => onNavigate('/guides')} className="hover:text-ink cursor-pointer">Guides</button>
          <span>/</span>
          <span className="text-ink-muted truncate">{article.title}</span>
        </nav>

        <div className="flex flex-col xl:flex-row gap-10 items-start">
          <article className="flex-1 min-w-0 max-w-[760px]">
            <p className="text-xs text-accent-text font-medium">
              {article.category} · {article.readTime}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-2">
              {article.title}
            </h1>
            <p className="text-[16px] leading-relaxed text-ink-muted mt-4">{article.intro}</p>

            <div className="mt-8 space-y-6">
              <h2 className="font-display text-2xl font-bold text-ink">Step-by-step instructions</h2>
              {article.steps.map((s, idx) => (
                <div key={idx} className="pb-5 border-b border-line">
                  <h3 className="font-display text-lg font-semibold text-ink">
                    {idx + 1}. {s.heading}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-ink-muted mt-1.5">{s.body}</p>
                </div>
              ))}
            </div>

            <AdSlot placement="guide" pathname={currentPath} />

            <div className="mt-8">
              <h2 className="font-display text-xl font-bold text-ink">Common errors & tips</h2>
              <ul className="mt-3 list-disc list-inside space-y-2 text-sm text-ink-muted">
                {article.commonErrors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>

            <div className="mt-8">
              <h2 className="font-display text-xl font-bold text-ink">Frequently asked questions</h2>
              <div className="mt-3 divide-y divide-line border-t border-b border-line">
                {article.faqs.map((faq, i) => (
                  <div key={i} className="py-4">
                    <h3 className="text-sm font-semibold text-ink">{faq.question}</h3>
                    <p className="text-sm text-ink-muted mt-1">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8">
              <h2 className="font-display text-lg font-semibold text-ink mb-3">Related AmchiTools</h2>
              <div className="flex flex-wrap gap-2">
                {article.relatedToolSlugs.map((slug) => {
                  const t = TOOL_BY_SLUG.get(slug);
                  if (!t) return null;
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => onNavigate(t.slug)}
                      className="min-h-[40px] px-4 rounded-lg border border-line bg-surface hover:border-accent text-sm font-medium text-ink inline-flex items-center gap-2 cursor-pointer"
                    >
                      {t.title} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/guides')}
              className="mt-8 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to all guides
            </button>
          </article>

          <AdSlot placement="sidebar" pathname={currentPath} />
        </div>
      </div>
    );
  }

  if (currentPath !== '/guides') {
    return (
      <NotFoundPage
        currentPath={currentPath}
        onNavigate={onNavigate}
        title="We couldn’t find that guide"
        description="This tutorial may have moved or been renamed. Search any free tool below or browse all guides."
      />
    );
  }

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-10">
      <p className="text-[13px] text-accent-text font-medium">AmchiPDF Library · Free document guides</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
        Helpful Document Guides
      </h1>
      <p className="text-[15px] text-ink-muted mt-2 max-w-2xl">
        Practical step-by-step tutorials explaining how to merge, split, compress, edit, sign, OCR, and protect files safely.
      </p>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {GUIDES.map((g) => (
          <button
            key={g.slug}
            type="button"
            onClick={() => onNavigate(g.slug)}
            className="text-left bg-surface border border-line hover:border-accent rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
          >
            <div>
              <p className="text-xs text-ink-subtle">
                {g.category} · {g.readTime}
              </p>
              <h2 className="font-display text-lg font-semibold text-ink mt-2">{g.title}</h2>
              <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">{g.summary}</p>
            </div>
            <span className="mt-4 text-xs font-medium text-accent-text">Read guide →</span>
          </button>
        ))}
      </div>

      <AdSlot placement="guide" pathname="/guides" />
    </section>
  );
}
