import type { AmchiProductId } from '../components/AmchiLogo';
import type { ToolDefinition } from '../data/catalog';

export interface ProductPageMeta {
  id: Exclude<AmchiProductId, 'tools'>;
  slug: string;
  label: string;
  headline: string;
  subtitle: string;
  description: string;
}

export const PRODUCT_PAGES: ProductPageMeta[] = [
  {
    id: 'pdf',
    slug: '/pdf-tools',
    label: 'AmchiPDF',
    headline: 'Every tool you need to work with PDFs in one place',
    subtitle: 'All 100% free and easy to use. Merge, split, compress, convert, rotate, protect, and watermark PDFs with just a few clicks.',
    description: 'Dedicated AmchiPDF suite for merging, splitting, compressing, editing, organizing, rotating, cropping, and securing PDFs.',
  },
  {
    id: 'word',
    slug: '/word-tools',
    label: 'AmchiWord',
    headline: 'Every tool you need to work with Word documents',
    subtitle: 'Draft rich documents in the AmchiWord editor, import/export genuine DOCX files, and convert between Word, PDF, and plain text.',
    description: 'Dedicated AmchiWord suite for rich document editing, DOCX export, PDF to Word, Word to PDF, and text conversion.',
  },
  {
    id: 'excel',
    slug: '/excel-tools',
    label: 'AmchiExcel',
    headline: 'Every tool you need for spreadsheets and tables',
    subtitle: 'View XLSX/CSV files cleanly, convert CSV and Excel workbooks in your browser, and pull PDF tables straight into spreadsheets.',
    description: 'Dedicated AmchiExcel suite for CSV to Excel, Excel to CSV, spreadsheet viewing, PDF to Excel, and Excel to PDF.',
  },
  {
    id: 'slides',
    slug: '/slides-tools',
    label: 'AmchiSlides',
    headline: 'Every tool you need for presentations and slides',
    subtitle: 'Preview widescreen decks page-by-page and convert between PDF documents and PowerPoint (.pptx) presentations.',
    description: 'Dedicated AmchiSlides suite for PDF to PowerPoint, PowerPoint to PDF, and slide deck previewing.',
  },
  {
    id: 'image',
    slug: '/image-tools',
    label: 'AmchiImage',
    headline: 'Every tool you need to resize, compress & edit images',
    subtitle: 'Compress to exact KB sizes, resize in px/cm/mm/in, crop, rotate, watermark, build passport photo sheets, and convert JPG/PNG/WebP.',
    description: 'Dedicated AmchiImage suite for exact KB compression, resizing, cropping, filters, watermarks, passport photos, Base64, and format conversion.',
  },
  {
    id: 'sign',
    slug: '/sign-tools',
    label: 'AmchiSign',
    headline: 'Sign PDF documents cleanly right in your browser',
    subtitle: 'Draw handwritten signatures or place signature image stamps directly onto any PDF page without uploading to a server.',
    description: 'Dedicated AmchiSign workspace to draw, stamp, and export signed PDFs privately in your browser.',
  },
  {
    id: 'ocr',
    slug: '/ocr-tools',
    label: 'AmchiOCR',
    headline: 'Extract text and make scanned PDFs searchable',
    subtitle: 'Copy selectable plain text from PDFs locally in your browser or run OCRmyPDF + Tesseract when enabled on the server.',
    description: 'Dedicated AmchiOCR suite for PDF text extraction and searchable scanned PDF OCR.',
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
