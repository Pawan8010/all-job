import { TOOL_BY_ID, TOOL_CATALOG, type ToolDefinition } from '../data/catalog';
import { ToolIconBadge } from './ToolIconBadge';

/** Hand-picked next steps. Tools without an entry fall back to others in the same family. */
const NEXT_STEPS: Record<string, string[]> = {
  'merge-pdf': ['compress-pdf', 'organize-pdf', 'page-numbers', 'protect-pdf'],
  'compress-pdf': ['merge-pdf', 'split-pdf', 'protect-pdf', 'pdf-to-jpg'],
  'heic-to-jpg': ['bulk-image-resizer', 'compress-image-to-kb', 'images-to-pdf', 'passport-photo-maker'],
  'svg-to-png': ['image-resizer', 'webp-converter', 'image-color-picker', 'png-to-pdf'],
  'image-color-picker': ['svg-to-png', 'crop-image', 'rotate-flip-image', 'watermark-image'],
  'qr-code-scanner': ['qr-code-generator', 'barcode-generator', 'encoder-decoder', 'password-generator'],
  'qr-code-generator': ['qr-code-scanner', 'barcode-generator', 'invoice-generator', 'image-resizer'],
  'barcode-generator': ['qr-code-generator', 'qr-code-scanner', 'invoice-generator', 'gst-calculator'],
  'gst-calculator': ['invoice-generator', 'discount-calculator', 'number-to-words', 'percentage-calculator'],
  'invoice-generator': ['gst-calculator', 'number-to-words', 'qr-code-generator', 'compress-pdf'],
  'sip-calculator': ['fd-calculator', 'emi-calculator', 'percentage-calculator', 'gst-calculator'],
  'fd-calculator': ['sip-calculator', 'emi-calculator', 'percentage-calculator', 'days-calculator'],
  'emi-calculator': ['sip-calculator', 'fd-calculator', 'number-to-words', 'percentage-calculator'],
  'discount-calculator': ['percentage-calculator', 'gst-calculator', 'unit-converter', 'number-to-words'],
  'cgpa-to-percentage': ['percentage-calculator', 'resume-builder', 'age-calculator', 'typing-test'],
  'percentage-calculator': ['discount-calculator', 'cgpa-to-percentage', 'gst-calculator', 'unit-converter'],
  'days-calculator': ['age-calculator', 'fd-calculator', 'unit-converter', 'percentage-calculator'],
  'age-calculator': ['days-calculator', 'bmi-calculator', 'passport-photo-maker', 'cgpa-to-percentage'],
  'unit-converter': ['percentage-calculator', 'bmi-calculator', 'days-calculator', 'image-resizer'],
  'number-to-words': ['invoice-generator', 'gst-calculator', 'case-converter', 'emi-calculator'],
  'encoder-decoder': ['json-formatter', 'image-to-base64', 'password-generator', 'text-diff-checker'],
  'typing-test': ['word-counter', 'resume-builder', 'case-converter', 'cgpa-to-percentage'],
};

export function getRelatedTools(tool: ToolDefinition, limit = 4): ToolDefinition[] {
  const picked = (NEXT_STEPS[tool.id] ?? []).flatMap((id) => TOOL_BY_ID.get(id) ?? []);
  const family = TOOL_CATALOG.filter((t) => t.product === tool.product);
  // Start after the current tool so neighbours differ from page to page.
  const at = family.findIndex((t) => t.id === tool.id) + 1;
  const pool = [...picked, ...family.slice(at), ...family.slice(0, at), ...TOOL_CATALOG.filter((t) => t.popular)];
  return [...new Set(pool)].filter((t) => t.id !== tool.id).slice(0, limit);
}

export function RelatedTools({ tool, onNavigate }: { tool: ToolDefinition; onNavigate: (path: string) => void }) {
  return (
    <nav aria-label="Related tools" data-no-print="true" className="max-w-[1040px] mx-auto px-4 sm:px-6 mt-8 mb-10">
      <h2 className="font-display text-xl font-bold text-ink mb-3">Related tools</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {getRelatedTools(tool).map((item) => (
          <li key={item.id}>
            <a
              href={item.slug}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                onNavigate(item.slug);
              }}
              className="h-full min-h-[60px] flex items-center gap-3 p-3 rounded-[12px] border border-line bg-surface hover:border-line-strong"
            >
              <ToolIconBadge toolId={item.id} product={item.product} size="sm" />
              <span className="text-[14px] font-semibold text-ink">{item.title}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
