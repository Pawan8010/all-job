export type ToolRoute =
  | 'overview'
  | 'merge'
  | 'split'
  | 'rotate'
  | 'organize'
  | 'images'
  | 'editor'
  | 'convert'
  | 'diagnostics'
  | 'privacy';

export interface LoadedPdfFile {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  pageCount: number;
  widthPt?: number;
  heightPt?: number;
}

export interface OrganizePageItem {
  uid: string;
  kind: 'source' | 'blank';
  sourcePageIndex: number; // 0-based for source pages, -1 for blank
  label: string;
  rotation: number; // 0, 90, 180, 270
  widthPt: number;
  heightPt: number;
  thumbnail?: string;
}

export type AnnotationKind =
  | 'text'
  | 'highlight'
  | 'underline'
  | 'strike'
  | 'rect'
  | 'circle'
  | 'arrow'
  | 'draw'
  | 'image';

export interface PdfAnnotation {
  id: string;
  pageIndex: number; // 0-based
  kind: AnnotationKind;
  x: number; // 0..1 normalized relative to displayed page width
  y: number; // 0..1 normalized relative to displayed page height
  width?: number;
  height?: number;
  text?: string;
  font?: 'Helvetica' | 'TimesRoman' | 'Courier';
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
  rotation?: number; // degrees
  color: string;
  opacity?: number;
  points?: Array<{ x: number; y: number }>;
  strokeWidth?: number;
  imageDataUrl?: string;
}

export interface ServerEngineProbe {
  available: boolean;
  version: string | null;
  license: string;
}

export interface ServerCapabilities {
  ghostscript: ServerEngineProbe;
  libreoffice: ServerEngineProbe;
  qpdf: ServerEngineProbe;
  tesseract: ServerEngineProbe;
  ocrmypdf: ServerEngineProbe;
  pdftoppm: ServerEngineProbe;
  pdfToDocx: { available: boolean; engine: string; license: string };
  pdfToExcel: { available: boolean; engine: string; license: string };
  pdfToPptx: { available: boolean; engine: string; license: string };
  maxUploadMb: number;
  jobTtlMinutes: number;
  adsenseConfigured: boolean;
}

export interface ConversionJobResult {
  /** 'node' means the simple built-in converter was used. */
  engine?: string;
  jobId: string;
  accessToken: string;
  state?: string;
  operation:
    | 'compress'
    | 'pdf-to-docx'
    | 'pdf-to-excel'
    | 'pdf-to-pptx'
    | 'office-to-pdf'
    | 'ocr'
    | 'protect'
    | 'unlock';
  outputFilename: string;
  mimeType: string;
  inputBytes: number;
  outputBytes: number;
  savedPercent?: number;
  pageCount?: number;
  paragraphCount?: number;
  extractedChars?: number;
  rowCount?: number;
  slideCount?: number;
  expiresAt: string;
  downloadUrl: string;
}
