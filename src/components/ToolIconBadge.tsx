import type { ReactNode } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BookOpenCheck,
  Braces,
  Calculator,
  CalendarClock,
  CaseSensitive,
  Combine,
  Contrast,
  Crop,
  EyeOff,
  GitCompareArrows,
  FileCode2,
  FileDiff,
  FileImage,
  FileMinus2,
  FileOutput,
  FilePenLine,
  FileSpreadsheet,
  FileText,
  Gauge,
  Hash,
  IdCard,
  Image,
  ImageDown,
  Images,
  KeyRound,
  Languages,
  Layers,
  LayoutGrid,
  Lock,
  Maximize2,
  MessageSquareText,
  Minimize2,
  PenLine,
  PenTool,
  Percent,
  Presentation,
  QrCode,
  Receipt,
  RotateCw,
  ScanText,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Tag,
  Type,
  Unlock,
  UserCheck,
  Volume2,
  BadgePercent,
  Barcode,
  Binary,
  CalendarDays,
  GraduationCap,
  Keyboard,
  Landmark,
  Pipette,
  Ruler,
  ScanQrCode,
  Shapes,
  Smartphone,
  TrendingUp,
  WholeWord,
  Clapperboard,
  ClipboardPen,
  FileDown,
  FileX,
  Film,
  Laugh,
  PanelTop,
  Scaling,
  Shuffle,
  SmilePlus,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { AmchiProductId } from './AmchiLogo';

export interface ProductStyleClasses {
  badgeSolid: string;
  softBg: string;
  text: string;
  hoverBorder: string;
  activeTab: string;
  accentBar: string;
}

export const PRODUCT_CLASSES: Record<AmchiProductId, ProductStyleClasses> = {
  pdf: {
    badgeSolid: 'bg-[var(--icon-coral)] text-white',
    softBg: 'bg-[var(--icon-coral-soft)] text-amchi-pdf-text',
    text: 'text-amchi-pdf-text',
    hoverBorder: 'hover:border-[var(--icon-coral)]/70',
    activeTab: 'bg-amchi-pdf text-on-accent border-amchi-pdf',
    accentBar: 'bg-[var(--icon-coral)]',
  },
  word: {
    badgeSolid: 'bg-[var(--icon-blue)] text-white',
    softBg: 'bg-[var(--icon-blue-soft)] text-amchi-word-text',
    text: 'text-amchi-word-text',
    hoverBorder: 'hover:border-[var(--icon-blue)]/70',
    activeTab: 'bg-amchi-word text-on-accent border-amchi-word',
    accentBar: 'bg-[var(--icon-blue)]',
  },
  excel: {
    badgeSolid: 'bg-[var(--icon-emerald)] text-white',
    softBg: 'bg-[var(--icon-emerald-soft)] text-amchi-excel-text',
    text: 'text-amchi-excel-text',
    hoverBorder: 'hover:border-[var(--icon-emerald)]/70',
    activeTab: 'bg-amchi-excel text-on-accent border-amchi-excel',
    accentBar: 'bg-[var(--icon-emerald)]',
  },
  slides: {
    badgeSolid: 'bg-[var(--icon-orange)] text-white',
    softBg: 'bg-[var(--icon-orange-soft)] text-amchi-slides-text',
    text: 'text-amchi-slides-text',
    hoverBorder: 'hover:border-[var(--icon-orange)]/70',
    activeTab: 'bg-amchi-slides text-on-accent border-amchi-slides',
    accentBar: 'bg-[var(--icon-orange)]',
  },
  image: {
    badgeSolid: 'bg-[var(--icon-purple)] text-white',
    softBg: 'bg-[var(--icon-purple-soft)] text-amchi-image-text',
    text: 'text-amchi-image-text',
    hoverBorder: 'hover:border-[var(--icon-purple)]/70',
    activeTab: 'bg-amchi-image text-on-accent border-amchi-image',
    accentBar: 'bg-[var(--icon-purple)]',
  },
  sign: {
    badgeSolid: 'bg-[var(--icon-indigo)] text-white',
    softBg: 'bg-[var(--icon-indigo-soft)] text-amchi-sign-text',
    text: 'text-amchi-sign-text',
    hoverBorder: 'hover:border-[var(--icon-indigo)]/70',
    activeTab: 'bg-amchi-sign text-on-accent border-amchi-sign',
    accentBar: 'bg-[var(--icon-indigo)]',
  },
  ocr: {
    badgeSolid: 'bg-[var(--icon-teal)] text-white',
    softBg: 'bg-[var(--icon-teal-soft)] text-amchi-ocr-text',
    text: 'text-amchi-ocr-text',
    hoverBorder: 'hover:border-[var(--icon-teal)]/70',
    activeTab: 'bg-amchi-ocr text-on-accent border-amchi-ocr',
    accentBar: 'bg-[var(--icon-teal)]',
  },
  tools: {
    badgeSolid: 'bg-accent text-on-accent',
    softBg: 'bg-accent/15 text-accent-text',
    text: 'text-accent-text',
    hoverBorder: 'hover:border-accent/70',
    activeTab: 'bg-accent text-on-accent border-accent',
    accentBar: 'bg-accent',
  },
};

const PRODUCT_ICON_MAP: Record<Exclude<AmchiProductId, 'tools'>, LucideIcon> = {
  pdf: FileText,
  word: PenLine,
  excel: FileSpreadsheet,
  slides: Presentation,
  image: Image,
  sign: PenTool,
  ocr: ScanText,
};

const TOOL_ICON_MAP: Record<string, LucideIcon> = {
  'merge-pdf': Combine,
  'split-pdf': Scissors,
  'compress-pdf': Minimize2,
  'edit-pdf': FilePenLine,
  'organize-pdf': LayoutGrid,
  'rotate-pdf': RotateCw,
  'crop-pdf': Crop,
  'extract-pages': FileOutput,
  'remove-pages': FileMinus2,
  'page-numbers': Hash,
  'watermark-pdf': Stamp,
  'sign-pdf': PenTool,
  'protect-pdf': Lock,
  'unlock-pdf': Unlock,
  'redact-pdf': EyeOff,
  'ocr-pdf': ScanText,
  'pdf-to-text': FileText,
  'pdf-to-jpg': FileImage,
  'pdf-to-png': Image,
  'word-editor': PenLine,
  'word-to-text': FileText,
  'spreadsheet-viewer': FileSpreadsheet,
  'slide-preview': Layers,
  'jpg-to-pdf': FileImage,
  'png-to-pdf': FileImage,
  'images-to-pdf': Images,
  'compress-image-to-kb': Gauge,
  'image-compressor': ImageDown,
  'image-resizer': Maximize2,
  'bulk-image-resizer': Images,
  'resize-pdf': Scaling,
  'compress-pdf-to-kb': FileDown,
  'pages-per-sheet': LayoutGrid,
  'extract-images-from-pdf': FileImage,
  'fill-pdf-form': ClipboardPen,
  'repair-pdf': Wrench,
  'header-footer-pdf': PanelTop,
  'remove-blank-pages': FileX,
  'mix-pdf': Shuffle,
  'gif-memes': Laugh,
  'meme-generator': SmilePlus,
  'gif-maker': Film,
  'video-to-gif': Clapperboard,
  'gst-calculator': Receipt,
  'sip-calculator': TrendingUp,
  'fd-calculator': Landmark,
  'discount-calculator': BadgePercent,
  'cgpa-to-percentage': GraduationCap,
  'days-calculator': CalendarDays,
  'unit-converter': Ruler,
  'number-to-words': WholeWord,
  'typing-test': Keyboard,
  'encoder-decoder': Binary,
  'heic-to-jpg': Smartphone,
  'svg-to-png': Shapes,
  'image-color-picker': Pipette,
  'qr-code-scanner': ScanQrCode,
  'barcode-generator': Barcode,
  'crop-image': Crop,
  'rotate-flip-image': RotateCw,
  'watermark-image': Stamp,
  'passport-photo-maker': IdCard,
  'image-to-base64': FileCode2,
  'jpg-to-png': ArrowLeftRight,
  'png-to-jpg': ArrowLeftRight,
  'webp-converter': SlidersHorizontal,
  'html-to-pdf': FileCode2,
  'markdown-to-pdf': FileText,
  'compare-pdf': FileDiff,
  'grayscale-pdf': Contrast,
  'flatten-pdf': Layers,
  'pdf-metadata': Tag,
  'qr-code-generator': QrCode,
  'invoice-generator': Receipt,
  'resume-builder': IdCard,
  'word-counter': Type,
  'password-generator': KeyRound,
  'json-formatter': Braces,
  'text-to-speech': Volume2,
  'ai-summarizer': BookOpenCheck,
  'ai-ask-pdf': MessageSquareText,
  'ai-writer': Sparkles,
  'ai-resume-coach': UserCheck,
  'ai-translator': Languages,
  'age-calculator': CalendarClock,
  'emi-calculator': Calculator,
  'bmi-calculator': Activity,
  'percentage-calculator': Percent,
  'case-converter': CaseSensitive,
  'text-diff-checker': GitCompareArrows,
};

/** Per-tool vibrant solid badge colors so every tool card in the grid is immediately scannable */
const TOOL_SOLID_CLASS: Record<string, string> = {
  'edit-pdf': 'bg-[var(--icon-purple)] text-white',
  'organize-pdf': 'bg-[var(--icon-coral)] text-white',
  'rotate-pdf': 'bg-[var(--icon-sky)] text-white',
  'crop-pdf': 'bg-[var(--icon-teal)] text-white',
  'extract-pages': 'bg-[var(--icon-orange)] text-white',
  'remove-pages': 'bg-[var(--icon-rose)] text-white',
  'page-numbers': 'bg-[var(--icon-indigo)] text-white',
  'watermark-pdf': 'bg-[var(--icon-purple)] text-white',
  'sign-pdf': 'bg-[var(--icon-indigo)] text-white',
  'protect-pdf': 'bg-[var(--icon-slate)] text-white',
  'unlock-pdf': 'bg-[var(--icon-emerald)] text-white',
  'redact-pdf': 'bg-[var(--icon-rose)] text-white',
  'ocr-pdf': 'bg-[var(--icon-teal)] text-white',
  'word-editor': 'bg-[var(--icon-blue)] text-white',
  'spreadsheet-viewer': 'bg-[var(--icon-emerald)] text-white',
  'slide-preview': 'bg-[var(--icon-orange)] text-white',
  'images-to-pdf': 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
  'compress-image-to-kb': 'bg-[var(--icon-coral)] text-white',
  'image-compressor': 'bg-[var(--icon-lime)] text-white',
  'image-resizer': 'bg-[var(--icon-sky)] text-white',
  'bulk-image-resizer': 'bg-[var(--icon-purple)] text-white',
  'resize-pdf': 'bg-[var(--icon-coral)] text-white',
  'compress-pdf-to-kb': 'bg-[var(--icon-blue)] text-white',
  'pages-per-sheet': 'bg-[var(--icon-teal)] text-white',
  'extract-images-from-pdf': 'bg-[var(--icon-purple)] text-white',
  'fill-pdf-form': 'bg-[var(--icon-blue)] text-white',
  'repair-pdf': 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
  'header-footer-pdf': 'bg-[var(--icon-indigo)] text-white',
  'remove-blank-pages': 'bg-[var(--icon-coral)] text-white',
  'mix-pdf': 'bg-[var(--icon-lime)] text-white',
  'gif-memes': 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
  'meme-generator': 'bg-[var(--icon-purple)] text-white',
  'gif-maker': 'bg-[var(--icon-lime)] text-white',
  'video-to-gif': 'bg-[var(--icon-sky)] text-white',
  'gst-calculator': 'bg-[var(--icon-coral)] text-white',
  'sip-calculator': 'bg-[var(--icon-lime)] text-white',
  'fd-calculator': 'bg-[var(--icon-teal)] text-white',
  'discount-calculator': 'bg-[var(--icon-coral)] text-white',
  'cgpa-to-percentage': 'bg-[var(--icon-blue)] text-white',
  'days-calculator': 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
  'unit-converter': 'bg-[var(--icon-sky)] text-white',
  'number-to-words': 'bg-[var(--icon-indigo)] text-white',
  'typing-test': 'bg-[var(--icon-purple)] text-white',
  'encoder-decoder': 'bg-[var(--icon-indigo)] text-white',
  'heic-to-jpg': 'bg-[var(--icon-sky)] text-white',
  'svg-to-png': 'bg-[var(--icon-teal)] text-white',
  'image-color-picker': 'bg-[var(--icon-purple)] text-white',
  'qr-code-scanner': 'bg-[var(--icon-blue)] text-white',
  'barcode-generator': 'bg-[var(--icon-coral)] text-white',
  'crop-image': 'bg-[var(--icon-teal)] text-white',
  'rotate-flip-image': 'bg-[var(--icon-indigo)] text-white',
  'watermark-image': 'bg-[var(--icon-purple)] text-white',
  'passport-photo-maker': 'bg-[var(--icon-blue)] text-white',
  'image-to-base64': 'bg-[var(--icon-slate)] text-white',
  'webp-converter': 'bg-[var(--icon-purple)] text-white',
  'compare-pdf': 'bg-[var(--icon-indigo)] text-white',
  'grayscale-pdf': 'bg-[var(--icon-slate)] text-white',
  'flatten-pdf': 'bg-[var(--icon-teal)] text-white',
  'pdf-metadata': 'bg-[var(--icon-sky)] text-white',
  'qr-code-generator': 'bg-[var(--icon-emerald)] text-white',
  'invoice-generator': 'bg-[var(--icon-emerald)] text-white',
  'resume-builder': 'bg-[var(--icon-blue)] text-white',
  'word-counter': 'bg-[var(--icon-orange)] text-white',
  'password-generator': 'bg-[var(--icon-indigo)] text-white',
  'json-formatter': 'bg-[var(--icon-purple)] text-white',
  'text-to-speech': 'bg-[var(--icon-teal)] text-white',
  'ai-summarizer': 'bg-[var(--icon-teal)] text-white',
  'ai-ask-pdf': 'bg-[var(--icon-coral)] text-white',
  'ai-writer': 'bg-[var(--icon-indigo)] text-white',
  'ai-resume-coach': 'bg-[var(--icon-blue)] text-white',
  'ai-translator': 'bg-[var(--icon-purple)] text-white',
  'age-calculator': 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
  'emi-calculator': 'bg-[var(--icon-emerald)] text-white',
  'bmi-calculator': 'bg-[var(--icon-teal)] text-white',
  'percentage-calculator': 'bg-[var(--icon-blue)] text-white',
  'case-converter': 'bg-[var(--icon-indigo)] text-white',
  'text-diff-checker': 'bg-[var(--icon-coral)] text-white',
};

/** Crisp inline SVG diagonal arrow marks for dual conversion tiles */
function DiagonalArrow({
  direction,
  className = 'w-3.5 h-3.5',
}: {
  direction: 'ne' | 'sw' | 'nw' | 'se';
  className?: string;
}) {
  if (direction === 'ne') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
        <path d="M4.5 11.5L11.5 4.5M11.5 4.5H6M11.5 4.5V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (direction === 'sw') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
        <path d="M11.5 4.5L4.5 11.5M4.5 11.5H10M4.5 11.5V6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (direction === 'nw') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
        <path d="M11.5 11.5L4.5 4.5M4.5 4.5H10M4.5 4.5V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M4.5 4.5L11.5 11.5M11.5 11.5H6M11.5 11.5V6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 4-corner green compress icon modeled after the clean quadrant arrow mark */
function CompressQuadMark({ size }: { size: 'xs' | 'sm' | 'md' | 'lg' }) {
  const outer =
    size === 'xs'
      ? 'w-6 h-6 gap-[2px]'
      : size === 'sm'
      ? 'w-8 h-8 gap-[2px]'
      : size === 'lg'
      ? 'w-12 h-12 gap-[3px]'
      : 'w-11 h-11 gap-[3px]';
  const arrow =
    size === 'xs' ? 'w-2 h-2' : size === 'sm' ? 'w-2.5 h-2.5' : size === 'lg' ? 'w-3.5 h-3.5' : 'w-3 h-3';
  const radius = size === 'xs' ? 'rounded-[3px]' : 'rounded-[5px]';
  const dirs: Array<'se' | 'sw' | 'ne' | 'nw'> = ['se', 'sw', 'ne', 'nw'];

  return (
    <span
      aria-hidden="true"
      className={`inline-grid grid-cols-2 grid-rows-2 shrink-0 transition-transform duration-[var(--motion-duration-fast)] group-hover:scale-105 motion-reduce:transform-none ${outer}`}
    >
      {dirs.map((d) => (
        <span
          key={d}
          className={`bg-[var(--icon-lime)] text-white inline-flex items-center justify-center ${radius}`}
        >
          <DiagonalArrow direction={d} className={arrow} />
        </span>
      ))}
    </span>
  );
}

/** Crisp mountain+sun image glyph used in amber photo conversion tiles */
function MountainSunGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <circle cx="13.5" cy="6.2" r="2" fill="currentColor" opacity="0.9" />
      <path d="M2.5 15.5L7.8 9L11.6 13.4L14.2 10.6L17.5 15.5H2.5Z" fill="currentColor" />
    </svg>
  );
}

interface DualTileSpec {
  backClass: string;
  frontClass: string;
  backContent: (arrowCls: string, letterCls: string) => ReactNode;
  frontContent: (arrowCls: string, letterCls: string) => ReactNode;
}

const DUAL_TILE_CONFIG: Record<string, DualTileSpec> = {
  'merge-pdf': {
    backClass: 'bg-[var(--icon-coral)]/90 text-white',
    frontClass: 'bg-[var(--icon-coral)] text-white',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (arrowCls) => <DiagonalArrow direction="nw" className={arrowCls} />,
  },
  'split-pdf': {
    backClass: 'bg-[var(--icon-rose)]/90 text-white',
    frontClass: 'bg-[var(--icon-coral)] text-white',
    backContent: (arrowCls) => <DiagonalArrow direction="nw" className={arrowCls} />,
    frontContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
  },
  'pdf-to-word': {
    backClass: 'bg-[var(--icon-blue-soft)] text-[var(--icon-blue)]',
    frontClass: 'bg-[var(--icon-blue)] text-white',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (_, letterCls) => <span className={letterCls}>W</span>,
  },
  'word-to-pdf': {
    backClass: 'bg-[var(--icon-blue)] text-white',
    frontClass: 'bg-[var(--icon-coral)] text-white',
    backContent: (_, letterCls) => <span className={letterCls}>W</span>,
    frontContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
  },
  'pdf-to-powerpoint': {
    backClass: 'bg-[var(--icon-orange-soft)] text-[var(--icon-orange)]',
    frontClass: 'bg-[var(--icon-orange)] text-white',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (_, letterCls) => <span className={letterCls}>P</span>,
  },
  'powerpoint-to-pdf': {
    backClass: 'bg-[var(--icon-orange)] text-white',
    frontClass: 'bg-[var(--icon-coral)] text-white',
    backContent: (_, letterCls) => <span className={letterCls}>P</span>,
    frontContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
  },
  'pdf-to-excel': {
    backClass: 'bg-[var(--icon-emerald-soft)] text-[var(--icon-emerald)]',
    frontClass: 'bg-[var(--icon-emerald)] text-white',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (_, letterCls) => <span className={letterCls}>X</span>,
  },
  'excel-to-pdf': {
    backClass: 'bg-[var(--icon-emerald)] text-white',
    frontClass: 'bg-[var(--icon-coral)] text-white',
    backContent: (_, letterCls) => <span className={letterCls}>X</span>,
    frontContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
  },
  'csv-to-excel': {
    backClass: 'bg-[var(--icon-emerald-soft)] text-[var(--icon-emerald)]',
    frontClass: 'bg-[var(--icon-emerald)] text-white',
    backContent: (_, letterCls) => <span className={letterCls}>C</span>,
    frontContent: (_, letterCls) => <span className={letterCls}>X</span>,
  },
  'excel-to-csv': {
    backClass: 'bg-[var(--icon-emerald)] text-white',
    frontClass: 'bg-[var(--icon-teal)] text-white',
    backContent: (_, letterCls) => <span className={letterCls}>X</span>,
    frontContent: (_, letterCls) => <span className={letterCls}>C</span>,
  },
  'text-to-word': {
    backClass: 'bg-[var(--icon-blue-soft)] text-[var(--icon-blue)]',
    frontClass: 'bg-[var(--icon-blue)] text-white',
    backContent: (_, letterCls) => <span className={letterCls}>T</span>,
    frontContent: (_, letterCls) => <span className={letterCls}>W</span>,
  },
  'word-to-text': {
    backClass: 'bg-[var(--icon-blue)] text-white',
    frontClass: 'bg-[var(--icon-teal)] text-white',
    backContent: (_, letterCls) => <span className={letterCls}>W</span>,
    frontContent: (_, letterCls) => <span className={letterCls}>T</span>,
  },
  'pdf-to-text': {
    backClass: 'bg-[var(--icon-teal-soft)] text-[var(--icon-teal)]',
    frontClass: 'bg-[var(--icon-teal)] text-white',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (_, letterCls) => <span className={letterCls}>T</span>,
  },
  'jpg-to-pdf': {
    backClass: 'bg-[var(--icon-amber-soft)] text-[var(--icon-amber-ink)]',
    frontClass: 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (arrowCls) => <MountainSunGlyph className={arrowCls} />,
  },
  'png-to-pdf': {
    backClass: 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
    frontClass: 'bg-[var(--icon-coral)] text-white',
    backContent: (arrowCls) => <MountainSunGlyph className={arrowCls} />,
    frontContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
  },
  'pdf-to-jpg': {
    backClass: 'bg-[var(--icon-coral-soft)] text-[var(--icon-coral)]',
    frontClass: 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (arrowCls) => <MountainSunGlyph className={arrowCls} />,
  },
  'pdf-to-png': {
    backClass: 'bg-[var(--icon-coral-soft)] text-[var(--icon-coral)]',
    frontClass: 'bg-[var(--icon-purple)] text-white',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (arrowCls) => <MountainSunGlyph className={arrowCls} />,
  },
  'jpg-to-png': {
    backClass: 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
    frontClass: 'bg-[var(--icon-purple)] text-white',
    backContent: (arrowCls) => <MountainSunGlyph className={arrowCls} />,
    frontContent: (_, letterCls) => <span className={letterCls}>P</span>,
  },
  'png-to-jpg': {
    backClass: 'bg-[var(--icon-purple)] text-white',
    frontClass: 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
    backContent: (_, letterCls) => <span className={letterCls}>P</span>,
    frontContent: (arrowCls) => <MountainSunGlyph className={arrowCls} />,
  },
  'html-to-pdf': {
    backClass: 'bg-[var(--icon-amber-soft)] text-[var(--icon-amber-ink)]',
    frontClass: 'bg-[var(--icon-amber)] text-[var(--icon-amber-ink)]',
    backContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
    frontContent: (_, letterCls) => <span className={letterCls}>H</span>,
  },
  'markdown-to-pdf': {
    backClass: 'bg-[var(--icon-blue-soft)] text-[var(--icon-blue)]',
    frontClass: 'bg-[var(--icon-blue)] text-white',
    backContent: (_, letterCls) => <span className={letterCls}>M</span>,
    frontContent: (arrowCls) => <DiagonalArrow direction="se" className={arrowCls} />,
  },
};

export function ToolIconBadge({
  toolId,
  product,
  size = 'md',
}: {
  toolId: string;
  product: AmchiProductId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  if (toolId === 'compress-pdf') {
    return <CompressQuadMark size={size} />;
  }

  const dual = DUAL_TILE_CONFIG[toolId];
  if (dual) {
    const frame =
      size === 'xs'
        ? 'w-6 h-6'
        : size === 'sm'
        ? 'w-8 h-8'
        : size === 'lg'
        ? 'w-12 h-12'
        : 'w-11 h-11';
    const tile =
      size === 'xs'
        ? 'w-[15px] h-[15px] rounded-[4px]'
        : size === 'sm'
        ? 'w-5 h-5 rounded-[5px]'
        : size === 'lg'
        ? 'w-[30px] h-[30px] rounded-[7px]'
        : 'w-7 h-7 rounded-[6px]';
    const arrowCls =
      size === 'xs'
        ? 'w-2.5 h-2.5'
        : size === 'sm'
        ? 'w-3 h-3'
        : size === 'lg'
        ? 'w-4 h-4'
        : 'w-3.5 h-3.5';
    const letterCls =
      size === 'xs'
        ? 'font-display font-extrabold text-[9px] leading-none'
        : size === 'sm'
        ? 'font-display font-extrabold text-[11px] leading-none'
        : size === 'lg'
        ? 'font-display font-extrabold text-[15px] leading-none'
        : 'font-display font-extrabold text-[14px] leading-none';
    const ring = size === 'xs' ? 'ring-[1.5px] ring-surface' : 'ring-2 ring-surface';

    return (
      <span
        aria-hidden="true"
        className={`relative inline-block shrink-0 align-middle transition-transform duration-[var(--motion-duration-fast)] group-hover:scale-105 motion-reduce:transform-none ${frame}`}
      >
        <span
          className={`absolute top-0 left-0 inline-flex items-center justify-center ${tile} ${dual.backClass}`}
        >
          {dual.backContent(arrowCls, letterCls)}
        </span>
        <span
          className={`absolute bottom-0 right-0 inline-flex items-center justify-center ${tile} ${ring} ${dual.frontClass}`}
        >
          {dual.frontContent(arrowCls, letterCls)}
        </span>
      </span>
    );
  }

  const Icon = TOOL_ICON_MAP[toolId] || Presentation || FileCode2;
  const solidClass = TOOL_SOLID_CLASS[toolId] || PRODUCT_CLASSES[product].badgeSolid;
  const dims =
    size === 'xs'
      ? 'w-6 h-6 rounded-[6px]'
      : size === 'sm'
      ? 'w-8 h-8 rounded-[7px]'
      : size === 'lg'
      ? 'w-12 h-12 rounded-[10px]'
      : 'w-11 h-11 rounded-[10px]';
  const iconDims =
    size === 'xs' ? 'w-3.5 h-3.5' : size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 ring-1 ring-inset ring-black/5 transition-transform duration-[var(--motion-duration-fast)] group-hover:scale-105 motion-reduce:transform-none ${dims} ${solidClass}`}
    >
      <Icon className={iconDims} strokeWidth={2} />
    </span>
  );
}

/** Compact colorful product badge for navigation menus, 9-dot app switcher, and suite directory tiles */
export function ProductIconBadge({
  product,
  size = 'sm',
}: {
  product: Exclude<AmchiProductId, 'tools'>;
  size?: 'xs' | 'sm' | 'md';
}) {
  const Icon = PRODUCT_ICON_MAP[product];
  const cls = PRODUCT_CLASSES[product].badgeSolid;
  const dims =
    size === 'xs'
      ? 'w-6 h-6 rounded-[6px]'
      : size === 'md'
      ? 'w-10 h-10 rounded-[10px]'
      : 'w-7 h-7 rounded-[7px]';
  const iconDims = size === 'xs' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 ring-1 ring-inset ring-black/5 ${dims} ${cls}`}
    >
      <Icon className={iconDims} strokeWidth={2} />
    </span>
  );
}
