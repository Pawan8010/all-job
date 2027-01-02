import type { AmchiProductId } from '../components/AmchiLogo';
import type { ToolDefinition } from '../data/catalog';

export interface ProductPageMeta {
  id: Exclude<AmchiProductId, 'tools'>;
  slug: string;
  label: string;
  headline: string;
  subtitle: string;
  description: string;
  /** Advice on choosing a tool, shown under the list. */
  help: Array<{ question: string; answer: string }>;
}

export const PRODUCT_PAGES: ProductPageMeta[] = [
  {
    id: 'pdf',
    slug: '/pdf-tools',
    label: 'AmchiPDF',
    headline: 'Every tool you need to work with PDFs in one place',
    subtitle: 'All 100% free and easy to use. Merge, split, compress, convert, rotate, protect, and watermark PDFs with just a few clicks.',
    description: 'Dedicated AmchiPDF suite for merging, splitting, compressing, editing, organizing, rotating, cropping, and securing PDFs.',
    help: [
      { question: 'My PDF is too big to send or upload', answer: 'Use Compress PDF for email. If a form gives an exact limit, such as 200 KB, use Compress PDF to KB, which works towards that size. Removing pages you do not need helps most of all.' },
      { question: 'I need to change what is on a page', answer: 'Edit PDF adds new text, shapes and highlights on top of a page. It does not rewrite the sentences already there. For that, turn the file into Word, change it and save it as a PDF again.' },
      { question: 'I want to hide private details', answer: 'Use Redact PDF, which removes the words under the black box. Cropping, or drawing a box in an editor, only covers them and they can be recovered.' },
      { question: 'My pages are in the wrong order', answer: 'Organize PDF shows every page as a small picture that you can move, turn or delete. If fronts and backs were scanned as two files, use Mix PDF.' },
    ],
  },
  {
    id: 'word',
    slug: '/word-tools',
    label: 'AmchiWord',
    headline: 'Every tool you need to work with Word documents',
    subtitle: 'Draft rich documents in the AmchiWord editor, import/export genuine DOCX files, and convert between Word, PDF, and plain text.',
    description: 'Dedicated AmchiWord suite for rich document editing, DOCX export, PDF to Word, Word to PDF, and text conversion.',
    help: [
      { question: 'I have a PDF and need to edit the words', answer: 'Use PDF to Word. It works on PDFs with real text. If you cannot select the words in your PDF, it is a scan, so run OCR PDF first.' },
      { question: 'My document looks different on another computer', answer: 'Word files depend on the fonts installed on each device. Save the final version with Word to PDF and it will look the same for everyone.' },
      { question: 'I do not have Microsoft Word', answer: 'Word Editor opens, edits and saves .docx files in your browser. Files with very complex layouts may look a little different.' },
    ],
  },
  {
    id: 'excel',
    slug: '/excel-tools',
    label: 'AmchiExcel',
    headline: 'Every tool you need for spreadsheets and tables',
    subtitle: 'View XLSX/CSV files cleanly, convert CSV and Excel workbooks in your browser, and pull PDF tables straight into spreadsheets.',
    description: 'Dedicated AmchiExcel suite for CSV to Excel, Excel to CSV, spreadsheet viewing, PDF to Excel, and Excel to PDF.',
    help: [
      { question: 'My numbers are stuck inside a PDF', answer: 'PDF to Excel works best when the table has real text with clear rows and columns. Always check the totals against the original before you use them.' },
      { question: 'Should I use CSV or Excel?', answer: 'CSV is plain data that almost every program can read, but it keeps only one sheet and no formatting or formulas. Use Excel when you need those.' },
      { question: 'My sheet is cut off when I print it', answer: 'Hide the columns you do not need, then use Excel to PDF. The pages are turned to landscape to give wide tables more room.' },
    ],
  },
  {
    id: 'slides',
    slug: '/slides-tools',
    label: 'AmchiSlides',
    headline: 'Every tool you need for presentations and slides',
    subtitle: 'Preview widescreen decks page-by-page and convert between PDF documents and PowerPoint (.pptx) presentations.',
    description: 'Dedicated AmchiSlides suite for PDF to PowerPoint, PowerPoint to PDF, and slide deck previewing.',
    help: [
      { question: 'I want to share slides that nobody can change by accident', answer: 'Use PowerPoint to PDF. Each slide becomes one page, so animations and videos will not play.' },
      { question: 'I have only the PDF and need to edit the slides', answer: 'Use PDF to PowerPoint. Simple pages come out close to the original. Pages with many layers or unusual fonts will need some tidying.' },
      { question: 'I want to check a deck before I present it', answer: 'Open the PDF version in Slide Preview and go through it one page at a time in full width.' },
    ],
  },
  {
    id: 'image',
    slug: '/image-tools',
    label: 'AmchiImage',
    headline: 'Every tool you need to resize, compress & edit images',
    subtitle: 'Compress to exact KB sizes, resize in px/cm/mm/in, crop, rotate, watermark, build passport photo sheets, and convert JPG/PNG/WebP.',
    description: 'Dedicated AmchiImage suite for exact KB compression, resizing, cropping, filters, watermarks, passport photos, Base64, and format conversion.',
    help: [
      { question: 'A form wants a photo under a certain size', answer: 'Use Compress Image to KB and type the limit. If the form also asks for a width and height, resize the photo first, then compress it.' },
      { question: 'Which format should I save in?', answer: 'JPG suits photos and is accepted almost everywhere. PNG keeps sharp edges and see-through backgrounds, so it suits logos and screenshots. WebP makes small files for websites.' },
      { question: 'My iPhone photo will not open', answer: 'It is probably a HEIC file. Convert it with HEIC to JPG. Changing only the end of the file name does not work.' },
    ],
  },
  {
    id: 'sign',
    slug: '/sign-tools',
    label: 'AmchiSign',
    headline: 'Sign PDF documents cleanly right in your browser',
    subtitle: 'Draw handwritten signatures or place signature image stamps directly onto any PDF page without uploading to a server.',
    description: 'Dedicated AmchiSign workspace to draw, stamp, and export signed PDFs privately in your browser.',
    help: [
      { question: 'Is this a legal digital signature?', answer: 'Sign PDF places a picture of your signature on the page. Many everyday forms accept that. If you are asked for a DSC, Aadhaar eSign or another certificate, you need that service instead.' },
      { question: 'How do I get a clean signature?', answer: 'Draw it slowly with your finger or a stylus. You can also sign white paper with a dark pen, take a photo in good light and upload it.' },
      { question: 'How do I stop others opening the signed file?', answer: 'Add a password with Protect PDF after you sign. Send the password separately from the file.' },
    ],
  },
  {
    id: 'ocr',
    slug: '/ocr-tools',
    label: 'AmchiOCR',
    headline: 'Extract text and make scanned PDFs searchable',
    subtitle: 'Copy selectable plain text from PDFs locally in your browser or run OCRmyPDF + Tesseract when enabled on the server.',
    description: 'Dedicated AmchiOCR suite for PDF text extraction and searchable scanned PDF OCR.',
    help: [
      { question: 'How do I know if my PDF is a scan?', answer: 'Try to select a sentence. If you can highlight single words, it has real text and PDF to Text will work. If the whole page is selected like a picture, use OCR PDF.' },
      { question: 'Why are some words wrong after OCR?', answer: 'Blurred, tilted or dark scans are hard to read. Scan again at about 300 DPI in good light, and check names and numbers yourself.' },
      { question: 'Can I trust an AI summary or translation?', answer: 'Use it to understand a document faster, not as the final word. Your text is sent to Google\'s Gemini service, so leave out anything private.' },
    ],
  },
];

export const PRODUCT_PAGE_BY_SLUG = new Map(PRODUCT_PAGES.map((p) => [p.slug, p]));
export const PRODUCT_PAGE_BY_ID = new Map(PRODUCT_PAGES.map((p) => [p.id, p]));

export type WorkflowFilter =
  | 'all'
  | 'trending'
  | 'organize'
  | 'optimize'
  | 'convert'
  | 'edit'
  | 'security'
  | 'intelligence';

export const PDF_WORKFLOW_FILTERS: Array<{ id: WorkflowFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'trending', label: 'Trending' },
  { id: 'organize', label: 'Organize PDF' },
  { id: 'optimize', label: 'Optimize PDF' },
  { id: 'convert', label: 'Convert PDF' },
  { id: 'edit', label: 'Edit PDF' },
  { id: 'security', label: 'PDF Security' },
  { id: 'intelligence', label: 'AI & OCR' },
];

export function getToolWorkflowGroup(tool: ToolDefinition): Exclude<WorkflowFilter, 'all' | 'trending'> {
  const id = tool.id;
  if (['merge-pdf', 'split-pdf', 'organize-pdf', 'rotate-pdf', 'crop-pdf', 'extract-pages', 'remove-pages', 'flatten-pdf'].includes(id)) {
    return 'organize';
  }
  if (['compress-pdf', 'grayscale-pdf', 'image-compressor', 'compress-image-to-kb', 'image-resizer', 'bulk-image-resizer'].includes(id)) {
    return 'optimize';
  }
  if (['edit-pdf', 'word-editor', 'page-numbers', 'watermark-pdf', 'sign-pdf', 'spreadsheet-viewer', 'slide-preview', 'qr-code-generator', 'invoice-generator', 'resume-builder', 'word-counter', 'crop-image', 'rotate-flip-image', 'watermark-image', 'passport-photo-maker'].includes(id)) {
    return 'edit';
  }
  if (['protect-pdf', 'unlock-pdf', 'redact-pdf', 'pdf-metadata', 'password-generator'].includes(id)) {
    return 'security';
  }
  if (['ocr-pdf', 'pdf-to-text', 'word-to-text', 'compare-pdf', 'text-to-speech', 'json-formatter', 'ai-summarizer', 'ai-ask-pdf', 'ai-writer', 'ai-resume-coach', 'ai-translator'].includes(id)) {
    return 'intelligence';
  }
  return 'convert';
}
