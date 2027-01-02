/**
 * Pages for one exact task, such as "compress PDF to 100 KB". Each opens a normal tool with the right
 * settings already chosen. Add one only when it saves people a step. Its help text is in VARIANT_HELP.
 */
import { TOOL_BY_ID, TOOL_BY_SLUG, type ToolDefinition } from './catalog';

export interface ToolPreset {
  kb?: number;
  passport?: string;
  unit?: { group: string; from: string };
  memeLines?: string[];
  words?: string;
}

export interface ToolVariant {
  slug: string;
  toolId: string;
  /** Main heading. */
  title: string;
  /** Search title, without the site name. */
  seoTitle: string;
  description: string;
  preset: ToolPreset;
}

export const TOOL_VARIANTS: ToolVariant[] = [
  { slug: '/compress-pdf-to-50kb', toolId: 'compress-pdf-to-kb', title: 'Compress PDF to 50 KB', seoTitle: 'Compress PDF to 50KB Online Free – No Sign-Up', description: 'Bring a one-page certificate or signed form under 50 KB for an online application. Free, no sign-up, and the PDF stays on your device.', preset: { kb: 50 } },
  { slug: '/compress-pdf-to-100kb', toolId: 'compress-pdf-to-kb', title: 'Compress PDF to 100 KB', seoTitle: 'Compress PDF to 100KB Online Free – No Sign-Up', description: 'Make a PDF smaller than 100 KB for exam, job and scholarship forms, and keep names and marks readable. Free, with no upload to our server.', preset: { kb: 100 } },
  { slug: '/compress-pdf-to-200kb', toolId: 'compress-pdf-to-kb', title: 'Compress PDF to 200 KB', seoTitle: 'Compress PDF to 200KB Online Free – No Sign-Up', description: 'Get a mark sheet, caste certificate or ID scan under 200 KB for a government or bank form. Free, no watermark, and it works in your browser.', preset: { kb: 200 } },
  { slug: '/compress-pdf-to-500kb', toolId: 'compress-pdf-to-kb', title: 'Compress PDF to 500 KB', seoTitle: 'Compress PDF to 500KB Online Free – No Sign-Up', description: 'Shrink a scan of several pages to under 500 KB for KYC, admission or email, and keep it clear enough to print. Free, with no sign-up.', preset: { kb: 500 } },
  { slug: '/compress-image-to-20kb', toolId: 'compress-image-to-kb', title: 'Compress Image to 20 KB', seoTitle: 'Compress Image to 20KB Free – Photo or Signature', description: 'Make a signature or small photo 20 KB or less for an exam form. Free, no sign-up, and the picture never leaves your phone or computer.', preset: { kb: 20 } },
  { slug: '/compress-image-to-50kb', toolId: 'compress-image-to-kb', title: 'Compress Image to 50 KB', seoTitle: 'Compress Image to 50KB Free – JPG Photo for Forms', description: 'Reduce a passport-size photo to 50 KB or less for job, exam and college forms. Free, no watermark, and done inside your browser.', preset: { kb: 50 } },
  { slug: '/compress-image-to-100kb', toolId: 'compress-image-to-kb', title: 'Compress Image to 100 KB', seoTitle: 'Compress Image to 100KB Online Free – No Sign-Up', description: 'Bring a JPG, PNG or WebP photo under 100 KB and keep faces and small text clear. Free, no sign-up, and nothing is uploaded.', preset: { kb: 100 } },
  { slug: '/india-passport-photo-maker-35x45', toolId: 'passport-photo-maker', title: 'India Passport Photo Maker 35×45 mm', seoTitle: 'India Passport Photo Maker 35×45 mm Free', description: 'Make a 35×45 mm (3.5×4.5 cm) photo for Indian forms, with a KB limit, or print a 4×6 inch sheet. Free, and your photo stays on your device.', preset: { passport: 'india' } },
  { slug: '/guntha-to-acre-converter', toolId: 'unit-converter', title: 'Guntha to Acre Converter', seoTitle: 'Guntha to Acre Converter – Hectare, Sq Ft, Are', description: 'Convert guntha to acre, hectare, square feet and square metres for 7/12 extracts and land deals. 40 guntha make 1 acre. Free and instant.', preset: { unit: { group: 'Area', from: 'Guntha' } } },
  { slug: '/marathi-meme-generator', toolId: 'meme-generator', title: 'Marathi Meme Generator', seoTitle: 'Marathi Meme Generator Free – मराठी मीम Maker', description: 'Make a meme with Marathi text on a ready template or your own photo. Joined letters show correctly. Free, no watermark and no sign-up.', preset: { memeLines: ['अभ्यास उद्यापासून नक्की', 'उद्या: पुन्हा उद्यापासून'] } },
  { slug: '/hindi-meme-generator', toolId: 'meme-generator', title: 'Hindi Meme Generator', seoTitle: 'Hindi Meme Generator Free – हिंदी मीम Maker', description: 'Write Hindi text on a meme template or your own photo and save it as a picture. Matras show correctly. Free, no watermark, no sign-up.', preset: { memeLines: ['सोमवार से जिम पक्का', 'सोमवार: अगले सोमवार से'] } },
  { slug: '/lakh-crore-number-to-words', toolId: 'number-to-words', title: 'Lakh and Crore Number to Words', seoTitle: 'Lakh Crore Number to Words – Rupees for Cheques', description: 'Write any rupee amount in words with lakh and crore for a cheque, bill or sale deed, paise included. Copy it in one tap. Free, no sign-up.', preset: { words: '12550000' } },
];

export const VARIANT_BY_SLUG = new Map(TOOL_VARIANTS.map((v) => [v.slug, v]));

/** The tool that a page shows, also for the special pages above. */
export function toolForPath(path: string): ToolDefinition | undefined {
  return TOOL_BY_SLUG.get(path) ?? TOOL_BY_ID.get(VARIANT_BY_SLUG.get(path)?.toolId ?? '');
}
