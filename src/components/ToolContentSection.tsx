import { getToolFaqs, getToolSteps } from '../lib/seo';
import type { ToolDefinition } from '../data/catalog';
import { AdSlot } from './AdSlot';

interface ToolContentSectionProps {
  tool: ToolDefinition;
}

/** How-to steps and questions under each tool. The server sends the same text in the page source. */
export function ToolContentSection({ tool }: ToolContentSectionProps) {
  const steps = getToolSteps(tool);
  const faqs = getToolFaqs(tool);

  return (
    <div className="flex justify-center">
    <section
      aria-label={`About ${tool.title}`}
      className="w-full max-w-[1040px] px-4 sm:px-6 pb-12 pt-4 space-y-10"
    >
      <div className="border-t border-line pt-8">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em]">
          How to Use {tool.title}
        </h2>
        <p className="text-[14.5px] text-ink-muted mt-1.5 max-w-[68ch] leading-relaxed">
          {tool.description}
        </p>
        <ol className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="rounded-[10px] border border-line bg-surface p-5"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-raised border border-line font-mono text-[12px] font-bold text-ink">
                {index + 1}
              </span>
              <h3 className="font-display text-[15px] font-bold text-ink mt-3">
                {step.title}
              </h3>
              <p className="text-[13.5px] text-ink-muted mt-1.5 leading-relaxed">
                {step.detail}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <AdSlot placement="tool" pathname={tool.slug} />

      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em]">
          Frequently Asked Questions
        </h2>
        <dl className="mt-4 divide-y divide-line rounded-[10px] border border-line bg-surface">
          {faqs.map((faq) => (
            <div key={faq.question} className="p-5">
              <dt className="font-display text-[15px] font-semibold text-ink">
                {faq.question}
              </dt>
              <dd className="text-[14px] text-ink-muted mt-1.5 leading-relaxed">
                {faq.answer}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <AdSlot placement="tool-bottom" pathname={tool.slug} />
    </section>
    {/* Beside the help text only, never beside the tool and its buttons. */}
    <AdSlot placement="tool-sidebar" pathname={tool.slug} />
    </div>
  );
}
