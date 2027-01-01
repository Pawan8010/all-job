/** Titles, descriptions, page text and structured data, shared by the server and the browser. */
import { TOOL_BY_SLUG, TOOL_CATALOG, type ToolDefinition } from '../data/catalog';
import { GUIDE_BY_SLUG } from '../data/guides';
import { PRODUCT_PAGE_BY_SLUG } from '../data/productPages';
import { TOOL_SEO } from '../data/toolSeo';

const BRAND = ' | AmchiPDF';

/** Tools where people type values instead of adding a file. */
const TYPED_INPUT = new Set([
  'age-calculator', 'emi-calculator', 'bmi-calculator', 'percentage-calculator', 'case-converter', 'text-diff-checker',
  'word-counter', 'password-generator', 'qr-code-generator', 'barcode-generator', 'gst-calculator', 'sip-calculator',
  'fd-calculator', 'discount-calculator', 'cgpa-to-percentage', 'days-calculator', 'unit-converter', 'number-to-words',
  'encoder-decoder', 'typing-test', 'json-formatter', 'invoice-generator', 'resume-builder', 'text-to-speech',
  'text-to-word', 'markdown-to-pdf', 'html-to-pdf', 'word-editor', 'ai-writer', 'gif-memes', 'meme-generator',
]);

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
    const ending = ' Free, no watermark, no sign-up.';
    return make(TOOL_SEO[tool.id]?.title ?? tool.title, tool.description.length + ending.length <= 160 ? tool.description + ending : tool.description);
  }
  const guide = GUIDE_BY_SLUG.get(path);
  if (guide) return make(guide.title, guide.summary);
  const page = SUITES[path] ?? PAGES[path];
  if (page) return make(page.title, page.description);
  if (path.startsWith('/admin')) return make('Owner Admin Console', 'For the site owner.');
  return make('Account and Sign In', 'Sign in to your AmchiPDF account.');
}

export function getToolSteps(tool: ToolDefinition): Array<{ title: string; detail: string }> {
  return TYPED_INPUT.has(tool.id)
    ? [
        { title: 'Add your details', detail: `Type or paste what you need into ${tool.title} above.` },
        { title: 'Adjust the options', detail: 'Change the settings until the result is right for you.' },
        { title: 'Use the result', detail: 'Read, copy or save it. There is nothing to install and no sign-up.' },
      ]
    : [
        { title: 'Choose your file', detail: 'Select it from your phone or computer, or drop it into the box above.' },
        { title: 'Pick your settings', detail: 'The usual choice is already selected. Change it if you need something different.' },
        { title: 'Save the result', detail: 'Download it to your device. Your original file is not changed.' },
      ];
}

export function getToolFaqs(tool: ToolDefinition): Array<{ question: string; answer: string }> {
  return [
    ...(TOOL_SEO[tool.id]?.faqs ?? []).map(([question, answer]) => ({ question, answer })),
    {
      question: `Is ${tool.title} free and private?`,
      answer:
        tool.execution === 'device'
          ? 'Yes, it is free with no sign-up. It works inside your browser, so what you add is not uploaded to our server.'
          : tool.id.startsWith('ai-')
          ? 'It is free with no sign-up. Your text is sent over a secure connection to an AI service to create the answer, so leave out anything private.'
          : 'Yes, it is free with no sign-up. Your file is sent over a secure connection, converted, and the temporary copy is then deleted.',
    },
  ];
}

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

  const tool = TOOL_BY_SLUG.get(path);
  if (tool) {
    const suite = PRODUCT_PAGE_BY_SLUG.get(`/${tool.product}-tools`);
    return [
      crumbs(suite ? [suite.label, suite.slug] : ['All tools', '/tools'], [tool.title, path]),
      {
        '@type': 'WebApplication',
        name: tool.title,
        description: tool.description,
        url,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      },
      questions(getToolFaqs(tool)),
    ];
  }
  const suite = PRODUCT_PAGE_BY_SLUG.get(path);
  if (suite) return [crumbs([suite.label, path])];
  const guide = GUIDE_BY_SLUG.get(path);
  if (guide) {
    return [
      crumbs(['Guides', '/guides'], [guide.title, path]),
      { '@type': 'Article', headline: guide.title, description: guide.summary, url, author: { '@type': 'Person', name: 'Pawan Rajput' }, publisher: { '@type': 'Organization', name: 'AmchiPDF', url: `${origin}/` } },
      questions(guide.faqs),
    ];
  }
  return [];
}
