import { TOOL_BY_ID, TOOL_CATALOG, type ToolDefinition } from './catalog';

/** Hand-picked next steps. Tools without an entry fall back to others in the same family. */
const NEXT_STEPS: Record<string, string[]> = {
  'resize-pdf': ['compress-pdf-to-kb', 'crop-pdf', 'pages-per-sheet', 'organize-pdf'],
  'compress-pdf-to-kb': ['compress-pdf', 'split-pdf', 'compress-image-to-kb', 'resize-pdf'],
  'pages-per-sheet': ['resize-pdf', 'page-numbers', 'merge-pdf', 'grayscale-pdf'],
  'extract-images-from-pdf': ['pdf-to-jpg', 'pdf-to-text', 'images-to-pdf', 'image-compressor'],
  'fill-pdf-form': ['sign-pdf', 'edit-pdf', 'flatten-pdf', 'compress-pdf-to-kb'],
  'repair-pdf': ['compress-pdf', 'unlock-pdf', 'merge-pdf', 'pdf-to-jpg'],
  'header-footer-pdf': ['page-numbers', 'watermark-pdf', 'edit-pdf', 'merge-pdf'],
  'remove-blank-pages': ['remove-pages', 'organize-pdf', 'ocr-pdf', 'mix-pdf'],
  'mix-pdf': ['merge-pdf', 'organize-pdf', 'remove-blank-pages', 'ocr-pdf'],
  'gif-memes': ['meme-generator', 'gif-maker', 'video-to-gif', 'watermark-image'],
  'meme-generator': ['gif-memes', 'gif-maker', 'crop-image', 'image-compressor'],
  'gif-maker': ['video-to-gif', 'meme-generator', 'gif-memes', 'bulk-image-resizer'],
  'video-to-gif': ['gif-maker', 'gif-memes', 'meme-generator', 'image-compressor'],
  'merge-pdf': ['compress-pdf', 'organize-pdf', 'page-numbers', 'mix-pdf'],
  'compress-pdf': ['compress-pdf-to-kb', 'split-pdf', 'protect-pdf', 'pdf-to-jpg'],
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
