/** Titles, descriptions, page text and structured data, shared by the server and the browser. */
import { TOOL_BY_SLUG, TOOL_CATALOG, type ToolDefinition } from '../data/catalog';
import { GUIDE_BY_SLUG } from '../data/guides';
import { PRODUCT_PAGE_BY_SLUG } from '../data/productPages';
import { GUIDE_FAQS, TOOL_HELP, VARIANT_HELP, type ToolHelp } from '../data/seoRegistry';
import { TOOL_NOTES } from '../data/toolNotes';
import { TOOL_SEO } from '../data/toolSeo';
import { TOOL_VARIANTS, VARIANT_BY_SLUG, toolForPath } from '../data/toolVariants';

const BRAND = ' | AmchiPDF';

const SUITES: Record<string, { title: string; description: string }> = {
  '/pdf-tools': { title: 'Free PDF Tools: Merge, Compress, Edit, Sign', description: 'All the PDF tools in one place: merge, split, compress to KB, resize, edit, fill forms, repair, sign and protect. Free, with no sign-up or watermark.' },
  '/word-tools': { title: 'Free Word Tools: DOCX Editor and Converters', description: 'Write and edit DOCX files online, turn PDF into Word or Word into PDF, count words, build a resume and change text case. Free, with no sign-up.' },
  '/excel-tools': { title: 'Free Excel and CSV Tools Online', description: 'Open Excel files in your browser, convert CSV, XLSX and PDF tables, create invoices and work out EMI or percentages. Free, with no sign-up.' },
  '/slides-tools': { title: 'Free PowerPoint and Slide Tools', description: 'Convert PowerPoint to PDF, turn a PDF into editable slides, or look through a slide deck in your browser. Free, with no sign-up or watermark.' },
  '/image-tools': { title: 'Free Image Tools: Resize, Compress, Convert', description: 'Compress photos to an exact KB size, resize in bulk, convert HEIC, WebP, JPG and PNG, make passport photos, GIFs and memes. Free, no watermark.' },
  '/sign-tools': { title: 'Free PDF Signature and Password Tools', description: 'Draw or upload your signature and place it on a PDF, and create strong passwords. Free, with no sign-up or watermark.' },
  '/ocr-tools': { title: 'Free OCR and Text Tools for PDF', description: 'Make scanned PDFs searchable, pull text out of a PDF, translate or summarise a document, and listen to text. Free, with no sign-up.' },
};

const PAGES: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'Free PDF, Image and Everyday Tools Online',
    description: 'Free PDF, image and calculator tools. Merge, compress to KB, resize, convert and sign PDFs, make GIFs and memes, and work out GST or EMI. No sign-up, no watermark.',
  },
  '/tools': {
    title: `All ${TOOL_CATALOG.length} Free Online Tools`,
    description: `See all ${TOOL_CATALOG.length} free tools for PDF, Word, Excel, images, GIFs, memes, calculators and AI. Most work inside your browser, so files stay with you.`,
  },
  '/guides': { title: 'PDF, Photo and GST Guides, Step by Step', description: 'Short guides to merge, compress, convert, sign and protect PDFs, open iPhone photos, and calculate GST, with common mistakes to avoid.' },
  '/ai-directory': { title: 'AI Tools Directory: Chat, Code, Image, Video', description: 'Compare AI assistants, coding tools, image generators and local models, with links to the official sites and what each one is best for.' },
  '/google-workspace': { title: 'Google Drive, Docs and Sheets to PDF', description: 'Connect Google Drive to open your files, preview Docs, Sheets and Slides, save them as PDF or Office files, and put them back in Drive.' },
  '/about': { title: 'About Us', description: 'Who makes AmchiPDF, why the tools are free, and how most of them work inside your browser without uploading your files.' },
  '/contact': { title: 'Contact Us', description: 'Contact AmchiPDF to report a problem, suggest a tool, or ask about privacy and advertising.' },
  '/terms': { title: 'Terms of Service', description: 'The terms for using the free document, image and calculator tools on AmchiPDF.' },
  '/privacy': { title: 'Privacy Policy', description: 'How AmchiPDF handles your files, when temporary copies are deleted, and how advertising cookies work and can be refused.' },
  '/diagnostics': { title: 'System Status', description: 'Live status of the document converters behind AmchiPDF.' },
  '/signup': { title: 'Create Account', description: 'Create a free AmchiPDF account to keep your favourite tools.' },
};

export function getPageMeta(path: string, known = true): { title: string; description: string } {
  const make = (title: string, description: string) => ({ title: title + BRAND, description });
  if (!known) return make('Page Not Found (404)', 'This page does not exist. See all the free tools on AmchiPDF.');
  const tool = TOOL_BY_SLUG.get(path);
  if (tool) {
    const base = TOOL_SEO[tool.id]?.title ?? tool.title;
    const longer = `${base} – No Sign-Up`;
    // The longest ending that search results can show in full. Only tools that keep files on the device say so.
    const ending = [
      ...(tool.execution === 'device' ? [' Free, no sign-up, no watermark, and what you add stays on your device.', ' Free, no sign-up, and it all stays on your device.'] : []),
      ' Free online, with no watermark and no sign-up.',
      ' Free, no watermark, no sign-up.',
      ' Free, no sign-up.',
      '',
    ].find((text) => tool.description.length + text.length <= 158 || text === '');
    return make(base.endsWith('Free') && longer.length + BRAND.length <= 60 ? longer : base, tool.description + ending);
  }
  const variant = VARIANT_BY_SLUG.get(path);
  if (variant) return make(variant.seoTitle, variant.description);
  const guide = GUIDE_BY_SLUG.get(path);
  if (guide) {
    const ending = ' Simple steps, common problems and answers.';
    return make(guide.title, guide.summary.length + ending.length <= 158 ? guide.summary + ending : guide.summary);
  }
  const page = SUITES[path] ?? PAGES[path];
  if (page) return make(page.title, page.description);
  if (path.startsWith('/admin')) return make('Owner Admin Console', 'For the site owner.');
  return make('Account and Sign In', 'Sign in to your AmchiPDF account.');
}

export interface PageHelp {
  tool: ToolDefinition;
  title: string;
  description: string;
  steps: Array<{ title: string; detail: string }>;
  uses: string[];
  note: string;
  faqs: Array<{ question: string; answer: string }>;
  guide?: { slug: string; title: string };
  /** Special pages for one exact task with the same tool. */
  variants: Array<{ slug: string; title: string }>;
}

/** Everything written below a tool. The server and the browser both use this. */
export function getPageHelp(path: string): PageHelp | null {
  const tool = toolForPath(path);
  if (!tool) return null;
  const variant = VARIANT_BY_SLUG.get(path);
  const help: ToolHelp = variant ? VARIANT_HELP[path] : TOOL_HELP[tool.id];
  const guide = help.guide ? GUIDE_BY_SLUG.get(help.guide) : undefined;
  const faqs = (variant ? help.faqs : [...(TOOL_SEO[tool.id]?.faqs ?? []), ...help.faqs]).map(([question, answer]) => ({ question, answer }));
  if (!variant) {
    faqs.push({
      question: `Is ${tool.title} free and private?`,
      answer:
        tool.execution === 'device'
          ? 'Yes, it is free with no sign-up. It works inside your browser, so what you add is not uploaded to our server.'
          : tool.id.startsWith('ai-')
          ? 'It is free with no sign-up. Your text is sent over a secure connection to an AI service to create the answer, so leave out anything private.'
          : 'Yes, it is free with no sign-up. Your file is sent over a secure connection, converted, and the temporary copy is then deleted.',
    });
  }
  return {
    tool,
    title: variant?.title ?? tool.title,
    description: variant?.description ?? tool.description,
    steps: help.steps.map(([title, detail]) => ({ title, detail })),
    uses: help.uses,
    note: TOOL_NOTES[variant ? path : tool.id],
    faqs,
    guide: guide && { slug: guide.slug, title: guide.title },
    variants: TOOL_VARIANTS.filter((v) => v.toolId === tool.id && v.slug !== path),
  };
}

export const getGuideFaqs = (slug: string) => [
  ...(GUIDE_BY_SLUG.get(slug)?.faqs ?? []),
  ...(GUIDE_FAQS[slug] ?? []).map(([question, answer]) => ({ question, answer })),
];

type Thing = Record<string, unknown>;

export function getStructuredData(path: string, origin: string): Thing[] {
  const url = origin + path;
  const crumbs = (...items: Array<[name: string, path: string]>): Thing => ({
    '@type': 'BreadcrumbList',
    itemListElement: [['AmchiPDF', '/'], ...items].map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + p })),
  });
  const questions = (faqs: Array<{ question: string; answer: string }>): Thing => ({
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  });

  const help = getPageHelp(path);
  if (help) {
    const { tool, title, description } = help;
    const suite = PRODUCT_PAGE_BY_SLUG.get(`/${tool.product}-tools`);
    return [
      crumbs(suite ? [suite.label, suite.slug] : ['All tools', '/tools'], ...(title === tool.title ? [] : [[tool.title, tool.slug] as [string, string]]), [title, path]),
      {
        '@type': 'WebApplication',
        name: title,
        description,
        url,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      },
      { '@type': 'HowTo', name: `How to use ${title}`, step: help.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.detail })) },
      questions(help.faqs),
    ];
  }
  const suite = PRODUCT_PAGE_BY_SLUG.get(path);
  if (suite) return [crumbs([suite.label, path])];
  const guide = GUIDE_BY_SLUG.get(path);
  if (guide) {
    return [
      crumbs(['Guides', '/guides'], [guide.title, path]),
      { '@type': 'Article', headline: guide.title, description: guide.summary, url, author: { '@type': 'Person', name: 'Pawan Rajput' }, publisher: { '@type': 'Organization', name: 'AmchiPDF', url: `${origin}/` } },
      { '@type': 'HowTo', name: guide.title, step: guide.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.heading, text: s.body })) },
      questions(getGuideFaqs(path)),
    ];
  }
  return [];
}
