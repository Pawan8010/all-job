import type { ToolDefinition } from '../data/catalog';

interface ToolContentSectionProps {
  tool: ToolDefinition;
}

/**
 * Rich, policy-compliant contextual content rendered beneath the bottom tool banner.
 * Ensures every ad-bearing tool page includes clear "How to Use" steps and FAQs.
 */
/** Tools where people type values instead of adding a file. */
const TYPED_INPUT = new Set([
  'age-calculator', 'emi-calculator', 'bmi-calculator', 'percentage-calculator', 'case-converter', 'text-diff-checker',
  'word-counter', 'password-generator', 'qr-code-generator', 'barcode-generator', 'gst-calculator', 'sip-calculator',
  'fd-calculator', 'discount-calculator', 'cgpa-to-percentage', 'days-calculator', 'unit-converter', 'number-to-words',
  'encoder-decoder', 'typing-test',
]);

export function ToolContentSection({ tool }: ToolContentSectionProps) {
  const isLocal = tool.execution === 'device';
  const privacyLine = isLocal
    ? `${tool.title} runs directly inside your browser memory. Your files and entries are not uploaded to a remote server.`
    : `${tool.title} processes files securely over HTTPS and removes temporary files automatically after you download your result.`;

  const steps = TYPED_INPUT.has(tool.id) ? [
    { title: 'Enter your details', detail: `Type your values into ${tool.title} above.` },
    { title: 'Adjust the options', detail: 'Change any setting and the result updates straight away.' },
    { title: 'Use your result', detail: 'Read, copy or save the result. There is nothing to install and no sign-up.' },
  ] : [
    {
      title: 'Add your file or input',
      detail: `Choose or drag your file into the ${tool.title} workspace above. All controls stay clear of ads to prevent accidental clicks.`,
    },
    {
      title: 'Configure your options',
      detail: `Review the settings shown in the workspace to match the exact output format, size, or layout you need.`,
    },
    {
      title: 'Process and download',
      detail: `Run ${tool.title} and save your finished document immediately with zero watermarks and no forced sign-up.`,
    },
  ];

  const faqs = [
    {
      question: `Is ${tool.title} free to use without watermarks?`,
      answer: `Yes. ${tool.title} is completely free on desktop and mobile with no watermarks, subscriptions, or paywalls.`,
    },
    {
      question: `Are my documents kept private when using ${tool.title}?`,
      answer: privacyLine,
    },
    {
      question: `What does ${tool.title} do?`,
      answer: tool.description,
    },
  ];

  return (
    <section
      aria-label={`About ${tool.title}`}
      className="max-w-[1040px] mx-auto px-4 sm:px-6 pb-12 pt-4 space-y-10"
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
    </section>
  );
}
