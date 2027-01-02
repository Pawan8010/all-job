import { PRODUCT_PAGE_BY_SLUG } from '../data/productPages';
import { getPageHelp } from '../lib/seo';
import { AdSlot } from './AdSlot';
import { SiteLink } from './SiteLink';

const heading = 'font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em]';

/** Steps, examples, questions and links under each tool. The server sends the same text in the page source. */
export function ToolContentSection({ path, onNavigate }: { path: string; onNavigate: (path: string) => void }) {
  const help = getPageHelp(path);
  if (!help) return null;
  const { tool, title } = help;
  const suite = PRODUCT_PAGE_BY_SLUG.get(`/${tool.product}-tools`);
  const crumbs = [
    { to: '/', label: 'Home' },
    suite ? { to: suite.slug, label: suite.label } : { to: '/tools', label: 'All tools' },
    ...(title === tool.title ? [] : [{ to: tool.slug, label: tool.title }]),
  ];

  return (
    <div className="flex justify-center">
      <section aria-label={`About ${title}`} className="w-full min-w-0 max-w-[1040px] px-4 sm:px-6 pb-12 pt-4 space-y-10">
        <div className="border-t border-line pt-6">
          <nav aria-label="Breadcrumb" className="mb-6 text-[13px] text-ink-muted flex flex-wrap gap-x-2">
            {crumbs.map(({ to, label }) => (
              <span key={to}>
                <SiteLink to={to} onNavigate={onNavigate} className="hover:text-ink hover:underline">{label}</SiteLink> /
              </span>
            ))}
            <span aria-current="page">{title}</span>
          </nav>
          <h2 className={heading}>How to Use {title}</h2>
          <ol className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            {help.steps.map((step, index) => (
              <li key={step.title} className="rounded-[10px] border border-line bg-surface p-5">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-raised border border-line font-mono text-[12px] font-bold text-ink">
                  {index + 1}
                </span>
                <h3 className="font-display text-[15px] font-bold text-ink mt-3">{step.title}</h3>
                <p className="text-[13.5px] text-ink-muted mt-1.5 leading-relaxed">{step.detail}</p>
              </li>
            ))}
          </ol>
        </div>

        <div>
          <h2 className={heading}>When It Helps</h2>
          <ul className="mt-3 list-disc pl-5 space-y-2 text-[14.5px] text-ink-muted leading-relaxed">
            {help.uses.map((use) => <li key={use}>{use}</li>)}
          </ul>
        </div>

        <div>
          <h2 className={heading}>Good to Know</h2>
          <p className="mt-3 max-w-[75ch] text-[14.5px] text-ink-muted leading-relaxed">{help.note}</p>
        </div>

        <AdSlot placement="tool" pathname={path} />

        <div>
          <h2 className={heading}>Frequently Asked Questions</h2>
          <div className="mt-4 divide-y divide-line rounded-[10px] border border-line bg-surface">
            {help.faqs.map((faq, i) => (
              <details key={faq.question} open={i < 2} className="group px-5">
                <summary className="py-4 min-h-[44px] cursor-pointer font-display text-[15px] font-semibold text-ink">{faq.question}</summary>
                <p className="pb-4 text-[14px] text-ink-muted leading-relaxed">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>

        {(help.variants.length > 0 || help.guide) && (
          <div>
            <h2 className={heading}>More Help</h2>
            <ul className="mt-3 flex flex-wrap gap-2.5">
              {[...help.variants, ...(help.guide ? [help.guide] : [])].map((item) => (
                <li key={item.slug}>
                  <SiteLink to={item.slug} onNavigate={onNavigate} className="min-h-[44px] px-4 rounded-[8px] border border-line bg-surface hover:border-line-strong text-[14px] font-medium text-ink inline-flex items-center">
                    {item.title}
                  </SiteLink>
                </li>
              ))}
            </ul>
          </div>
        )}

        <AdSlot placement="tool-bottom" pathname={path} />
      </section>
      {/* Beside the help text only, never beside the tool and its buttons. */}
      <AdSlot placement="tool-sidebar" pathname={path} />
    </div>
  );
}
