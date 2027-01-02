import { toolForPath } from '../data/toolVariants';
import { type ReactNode } from 'react';

export type AmchiProductId = 'pdf' | 'word' | 'excel' | 'slides' | 'image' | 'sign' | 'ocr' | 'tools';
export type AmchiBrandId = AmchiProductId | 'ai';

/** Kept exported for backwards compatibility with any external references. */
export const AMCHI_OFFICIAL_LOGO_PATH = '/assets/aistudio/Gemini_Generated_Image_0b023a98.png';

export interface AmchiBrandMeta {
  id: AmchiBrandId;
  name: string;
  short: string;
  solidClass: string;
  textClass: string;
  softBgClass: string;
  gradientClass: string;
  glowColor: string;
}

export const AMCHI_PRODUCTS: Record<AmchiProductId, AmchiBrandMeta> = {
  pdf: {
    id: 'pdf',
    name: 'AmchiPDF',
    short: 'PDF',
    solidClass: 'bg-amchi-pdf',
    textClass: 'text-amchi-pdf-text',
    softBgClass: 'bg-amchi-pdf/12 text-amchi-pdf-text',
    gradientClass: 'bg-gradient-to-br from-[#e53e2f] via-[#c23824] to-[#991b1b]',
    glowColor: 'rgba(194, 56, 36, 0.35)',
  },
  word: {
    id: 'word',
    name: 'AmchiWord',
    short: 'Word',
    solidClass: 'bg-amchi-word',
    textClass: 'text-amchi-word-text',
    softBgClass: 'bg-amchi-word/12 text-amchi-word-text',
    gradientClass: 'bg-gradient-to-br from-[#3b82f6] via-[#1d4ed8] to-[#1e3a8a]',
    glowColor: 'rgba(29, 78, 216, 0.35)',
  },
  excel: {
    id: 'excel',
    name: 'AmchiExcel',
    short: 'Excel',
    solidClass: 'bg-amchi-excel',
    textClass: 'text-amchi-excel-text',
    softBgClass: 'bg-amchi-excel/12 text-amchi-excel-text',
    gradientClass: 'bg-gradient-to-br from-[#22c55e] via-[#15803d] to-[#14532d]',
    glowColor: 'rgba(21, 128, 61, 0.35)',
  },
  slides: {
    id: 'slides',
    name: 'AmchiSlides',
    short: 'Slides',
    solidClass: 'bg-amchi-slides',
    textClass: 'text-amchi-slides-text',
    softBgClass: 'bg-amchi-slides/12 text-amchi-slides-text',
    gradientClass: 'bg-gradient-to-br from-[#f97316] via-[#c2410c] to-[#9a3412]',
    glowColor: 'rgba(194, 65, 12, 0.35)',
  },
  image: {
    id: 'image',
    name: 'AmchiImage',
    short: 'Image',
    solidClass: 'bg-amchi-image',
    textClass: 'text-amchi-image-text',
    softBgClass: 'bg-amchi-image/12 text-amchi-image-text',
    gradientClass: 'bg-gradient-to-br from-[#a855f7] via-[#7c3aed] to-[#4c1d95]',
    glowColor: 'rgba(109, 40, 217, 0.35)',
  },
  sign: {
    id: 'sign',
    name: 'AmchiSign',
    short: 'Sign',
    solidClass: 'bg-amchi-sign',
    textClass: 'text-amchi-sign-text',
    softBgClass: 'bg-amchi-sign/12 text-amchi-sign-text',
    gradientClass: 'bg-gradient-to-br from-[#6366f1] via-[#4338ca] to-[#312e81]',
    glowColor: 'rgba(67, 56, 202, 0.35)',
  },
  ocr: {
    id: 'ocr',
    name: 'AmchiOCR',
    short: 'OCR',
    solidClass: 'bg-amchi-ocr',
    textClass: 'text-amchi-ocr-text',
    softBgClass: 'bg-amchi-ocr/12 text-amchi-ocr-text',
    gradientClass: 'bg-gradient-to-br from-[#14b8a6] via-[#0f766e] to-[#115e59]',
    glowColor: 'rgba(15, 118, 110, 0.35)',
  },
  tools: {
    id: 'tools',
    name: 'AmchiTools',
    short: 'Tools',
    solidClass: 'bg-accent',
    textClass: 'text-accent-text',
    softBgClass: 'bg-accent/12 text-accent-text',
    gradientClass: 'bg-gradient-to-br from-[#e53e2f] via-[#7c3aed] to-[#1d4ed8]',
    glowColor: 'rgba(124, 58, 237, 0.3)',
  },
};

export const AMCHI_AI_BRAND: AmchiBrandMeta = {
  id: 'ai',
  name: 'AmchiAI',
  short: 'AI',
  solidClass: 'bg-amchi-ocr',
  textClass: 'text-amchi-ocr-text',
  softBgClass: 'bg-amchi-ocr/12 text-amchi-ocr-text',
  gradientClass: 'bg-gradient-to-br from-[#06b6d4] via-[#4f46e5] to-[#9333ea]',
  glowColor: 'rgba(79, 70, 229, 0.42)',
};

export const AMCHI_ALL_BRANDS: Record<AmchiBrandId, AmchiBrandMeta> = {
  ...AMCHI_PRODUCTS,
  ai: AMCHI_AI_BRAND,
};

/**
 * Resolves the active Amchi product brand from the current route pathname so the
 * header and footer logos dynamically morph into AmchiAI, AmchiWord, AmchiExcel,
 * AmchiSlides, AmchiImage, AmchiSign, AmchiOCR, AmchiTools, or AmchiPDF.
 */
export function resolveBrandForPath(rawPath: string): { brand: AmchiBrandId; labelOverride?: string } {
  const asked = (rawPath || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const path = toolForPath(asked)?.slug ?? asked;

  if (path.startsWith('/admin')) {
    return { brand: 'tools', labelOverride: 'AmchiAdmin' };
  }

  if (path === '/google-workspace') {
    return { brand: 'tools', labelOverride: 'AmchiDrive' };
  }

  if (
    path === '/ai-directory' ||
    path.startsWith('/ai-')
  ) {
    return { brand: 'ai' };
  }

  if (
    path === '/word-tools' ||
    path === '/word-editor' ||
    path === '/word-to-text' ||
    path === '/text-to-word' ||
    path === '/word-to-pdf' ||
    path === '/pdf-to-word'
  ) {
    return { brand: 'word' };
  }

  if (
    path === '/excel-tools' ||
    path === '/csv-to-excel' ||
    path === '/excel-to-csv' ||
    path === '/spreadsheet-viewer' ||
    path === '/excel-to-pdf' ||
    path === '/pdf-to-excel'
  ) {
    return { brand: 'excel' };
  }

  if (
    path === '/slides-tools' ||
    path === '/slide-preview' ||
    path === '/powerpoint-to-pdf' ||
    path === '/pdf-to-powerpoint'
  ) {
    return { brand: 'slides' };
  }

  if (
    path === '/image-tools' ||
    path.startsWith('/image-') ||
    path === '/compress-image-to-kb' ||
    path === '/bulk-image-resizer' ||
    path === '/gif-memes' ||
    path === '/meme-generator' ||
    path === '/gif-maker' ||
    path === '/video-to-gif' ||
    path === '/heic-to-jpg' ||
    path === '/svg-to-png' ||
    path === '/crop-image' ||
    path === '/rotate-flip-image' ||
    path === '/watermark-image' ||
    path === '/passport-photo-maker' ||
    path === '/jpg-to-png' ||
    path === '/png-to-jpg' ||
    path === '/webp-converter' ||
    path === '/jpg-to-pdf' ||
    path === '/png-to-pdf' ||
    path === '/images-to-pdf' ||
    path === '/pdf-to-jpg' ||
    path === '/pdf-to-png'
  ) {
    return { brand: 'image' };
  }

  if (
    path === '/sign-tools' ||
    path === '/sign-pdf' ||
    path === '/protect-pdf' ||
    path === '/unlock-pdf' ||
    path === '/redact-pdf'
  ) {
    return { brand: 'sign' };
  }

  if (
    path === '/ocr-tools' ||
    path === '/ocr-pdf' ||
    path === '/pdf-to-text'
  ) {
    return { brand: 'ocr' };
  }

  if (
    path === '/tools' ||
    path === '/resume-builder' ||
    path === '/invoice-generator' ||
    path === '/qr-code-generator' ||
    path === '/word-counter' ||
    path === '/password-generator' ||
    path === '/json-formatter' ||
    path === '/text-to-speech' ||
    path === '/gst-calculator' ||
    path === '/sip-calculator' ||
    path === '/fd-calculator' ||
    path === '/discount-calculator' ||
    path === '/cgpa-to-percentage' ||
    path === '/days-calculator' ||
    path === '/unit-converter' ||
    path === '/number-to-words' ||
    path === '/typing-test' ||
    path === '/encoder-decoder' ||
    path === '/qr-code-scanner' ||
    path === '/barcode-generator' ||
    path === '/guides' ||
    path.startsWith('/guides/') ||
    path === '/diagnostics' ||
    path === '/privacy' ||
    path === '/account' ||
    path === '/signin' ||
    path === '/login' ||
    path === '/signup'
  ) {
    return { brand: 'tools' };
  }

  return { brand: 'pdf' };
}

function renderBrandEmblem(brand: AmchiBrandId): ReactNode {
  switch (brand) {
    case 'ai':
      return (
        <svg viewBox="0 0 32 32" className="w-[68%] h-[68%]" fill="none">
          <path
            d="M16 4c1 6.2 4.8 10 11 11-6.2 1-10 4.8-11 11-1-6.2-4.8-10-11-11 6.2-1 10-4.8 11-11Z"
            fill="white"
          />
          <circle cx="24.5" cy="7.5" r="2.2" fill="white" fillOpacity="0.9" />
          <circle cx="7.5" cy="24.5" r="1.5" fill="white" fillOpacity="0.65" />
        </svg>
      );
    case 'word':
      return (
        <svg viewBox="0 0 32 32" className="w-[64%] h-[64%]" fill="none">
          <path
            d="M7 5.5A2.5 2.5 0 0 1 9.5 3h10L26 9.5v17a2.5 2.5 0 0 1-2.5 2.5h-14A2.5 2.5 0 0 1 7 26.5v-21Z"
            fill="white"
            fillOpacity="0.95"
          />
          <path d="M19.5 3v5a1.5 1.5 0 0 0 1.5 1.5h5L19.5 3Z" fill="white" fillOpacity="0.5" />
          <rect x="10.5" y="13" width="11" height="2.2" rx="1.1" fill="#1d4ed8" />
          <rect x="10.5" y="17.4" width="11" height="2.2" rx="1.1" fill="#1d4ed8" fillOpacity="0.85" />
          <rect x="10.5" y="21.8" width="7" height="2.2" rx="1.1" fill="#1d4ed8" fillOpacity="0.7" />
        </svg>
      );
    case 'excel':
      return (
        <svg viewBox="0 0 32 32" className="w-[64%] h-[64%]" fill="none">
          <rect x="4.5" y="6" width="10.2" height="8.2" rx="2" fill="white" />
          <rect x="17.3" y="6" width="10.2" height="8.2" rx="2" fill="white" fillOpacity="0.78" />
          <rect x="4.5" y="17" width="10.2" height="8.8" rx="2" fill="white" fillOpacity="0.78" />
          <rect x="17.3" y="17" width="10.2" height="8.8" rx="2" fill="white" />
        </svg>
      );
    case 'slides':
      return (
        <svg viewBox="0 0 32 32" className="w-[66%] h-[66%]" fill="none">
          <rect x="4" y="8" width="24" height="16" rx="3" fill="white" fillOpacity="0.95" />
          <rect x="8" y="26.2" width="16" height="2.2" rx="1.1" fill="white" fillOpacity="0.65" />
          <path d="M13.5 12.2v7.6l6.8-3.8-6.8-3.8Z" fill="#c2410c" />
        </svg>
      );
    case 'image':
      return (
        <svg viewBox="0 0 32 32" className="w-[66%] h-[66%]" fill="none">
          <rect x="4" y="6" width="24" height="20" rx="4" fill="white" fillOpacity="0.95" />
          <circle cx="11.5" cy="12.5" r="2.6" fill="#7c3aed" />
          <path
            d="M7 22.5l6.2-6.5a1.4 1.4 0 0 1 2 0l3.2 3.4 2.8-2.6a1.4 1.4 0 0 1 2 .1L25 22.5H7Z"
            fill="#7c3aed"
          />
        </svg>
      );
    case 'sign':
      return (
        <svg viewBox="0 0 32 32" className="w-[66%] h-[66%]" fill="none">
          <path
            d="M6.5 23.5c3.5-5.5 6.5-5.5 7.2-1.5.5 2.7 3 2.5 5.2-1.2 1.2-2 2.7-2 4.3 0"
            stroke="white"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21.5 6.5l4 4L15 21l-4.6 1 1-4.6L21.5 6.5Z"
            fill="white"
            fillOpacity="0.95"
          />
        </svg>
      );
    case 'ocr':
      return (
        <svg viewBox="0 0 32 32" className="w-[66%] h-[66%]" fill="none">
          <path
            d="M6 12V8.5A2.5 2.5 0 0 1 8.5 6H12M20 6h3.5A2.5 2.5 0 0 1 26 8.5V12M26 20v3.5a2.5 2.5 0 0 1-2.5 2.5H20M12 26H8.5A2.5 2.5 0 0 1 6 23.5V20"
            stroke="white"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <rect x="7.5" y="14.7" width="17" height="2.6" rx="1.3" fill="white" />
        </svg>
      );
    case 'tools':
      return (
        <svg viewBox="0 0 32 32" className="w-[64%] h-[64%]" fill="none">
          <rect x="4.5" y="4.5" width="10" height="10" rx="3" fill="white" />
          <rect x="17.5" y="4.5" width="10" height="10" rx="5" fill="white" fillOpacity="0.88" />
          <rect x="4.5" y="17.5" width="10" height="10" rx="5" fill="white" fillOpacity="0.88" />
          <rect x="17.5" y="17.5" width="10" height="10" rx="3" fill="white" />
        </svg>
      );
    case 'pdf':
    default:
      return (
        <svg viewBox="0 0 32 32" className="w-[68%] h-[68%]" fill="none">
          <path
            d="M7 5.5A2.5 2.5 0 0 1 9.5 3h9.8L25.5 9.2v17.3A2.5 2.5 0 0 1 23 29H9.5A2.5 2.5 0 0 1 7 26.5v-21Z"
            fill="white"
          />
          <path d="M19.3 3v4.7a1.5 1.5 0 0 0 1.5 1.5h4.7L19.3 3Z" fill="#ffd2cc" />
          <path
            d="M16 23.8c-.35 0-5.4-3.3-5.4-7.1 0-2 1.55-3.55 3.45-3.55 1.02 0 1.6.48 1.95 1.15.35-.67.93-1.15 1.95-1.15 1.9 0 3.45 1.55 3.45 3.55 0 3.8-5.05 7.1-5.4 7.1Z"
            fill="#c23824"
          />
        </svg>
      );
  }
}

interface AmchiLogoProps {
  product?: AmchiBrandId;
  size?: 'sm' | 'md' | 'lg';
  iconOnly?: boolean;
  labelOverride?: string;
  /** For places that stay dark in both themes, such as the footer. */
  onDark?: boolean;
}

/**
 * Dynamic, crisp vector Amchi brand mark & animated wordmark.
 * Smoothly morphs with a sheen sweep & pop entrance whenever the active suite changes.
 */
export function AmchiLogo({
  onDark = false,
  product = 'pdf',
  size = 'md',
  iconOnly = false,
  labelOverride,
}: AmchiLogoProps) {
  const meta = AMCHI_ALL_BRANDS[product] || AMCHI_PRODUCTS.pdf;
  const iconDim = size === 'sm' ? 28 : size === 'lg' ? 42 : 34;
  const textClass =
    size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[26px]' : 'text-[21px]';

  const displayName = labelOverride || meta.name;
  const prefix = displayName.startsWith('Amchi') ? 'Amchi' : '';
  const suffix = prefix ? displayName.slice(5) : displayName;

  return (
    <span
      key={`${product}-${displayName}`}
      className="group/amchi-logo amchi-logo-morph inline-flex items-center gap-2.5 shrink-0 select-none"
    >
      <span
        aria-hidden="true"
        style={{
          width: iconDim,
          height: iconDim,
          boxShadow: `0 6px 18px -6px ${meta.glowColor}`,
        }}
        className={`relative overflow-hidden inline-flex items-center justify-center rounded-[10px] shrink-0 transition-transform duration-200 group-hover/amchi-logo:scale-105 group-hover/amchi-logo:-rotate-3 ${meta.gradientClass}`}
      >
        <span className="relative z-10 inline-flex items-center justify-center w-full h-full">
          {renderBrandEmblem(product)}
        </span>
        <span
          aria-hidden="true"
          className="amchi-logo-sheen pointer-events-none absolute inset-0"
        />
      </span>

      {!iconOnly && (
        <span
          className={`font-display font-extrabold tracking-[-0.032em] leading-none whitespace-nowrap flex items-baseline ${textClass}`}
        >
          {prefix && <span className={onDark ? 'text-white' : 'text-ink'}>{prefix}</span>}
          <span
            className={
              product === 'ai'
                ? 'bg-gradient-to-r from-[#06b6d4] via-[#4f46e5] to-[#9333ea] dark:from-[#22d3ee] dark:via-[#818cf8] dark:to-[#c084fc] bg-clip-text text-transparent'
                : meta.textClass
            }
          >
            {suffix}
          </span>
        </span>
      )}
    </span>
  );
}
