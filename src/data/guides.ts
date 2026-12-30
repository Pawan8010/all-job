export interface GuideArticle {
  slug: string;
  title: string;
  summary: string;
  category: 'PDF' | 'Word' | 'Images' | 'Security' | 'OCR';
  readTime: string;
  relatedToolSlugs: string[];
  intro: string;
  steps: Array<{ heading: string; body: string }>;
  commonErrors: string[];
  faqs: Array<{ question: string; answer: string }>;
}

export const GUIDES: GuideArticle[] = [
  {
    slug: '/guides/how-to-merge-pdf',
    title: 'How to Merge PDF Files',
    summary: 'Combine contracts, reports, and scanned packets into one ordered PDF without uploading private files.',
    category: 'PDF',
    readTime: '3 min read',
    relatedToolSlugs: ['/merge-pdf', '/organize-pdf', '/compress-pdf'],
    intro: 'Merging PDF documents keeps multi-file packets easy to share, archive, and print. AmchiPDF merges files directly inside your browser memory so sensitive documents never leave your device.',
    steps: [
      { heading: 'Open the Merge PDF tool', body: 'Navigate to Merge PDF and choose two or more PDF documents via drag-and-drop or the file picker.' },
      { heading: 'Verify page counts and sequence', body: 'Drag rows or use the up and down arrow buttons to place cover pages, chapters, and appendices in final order.' },
      { heading: 'Set an output name and merge', body: 'Confirm the filename, click Merge, and download your combined document immediately.' },
    ],
    commonErrors: [
      'Password-protected PDFs cannot be merged until unlocked with the owner password.',
      'Files renamed to .pdf without a valid %PDF- header are automatically rejected.',
    ],
    faqs: [
      { question: 'Are merged files uploaded to a server?', answer: 'No. Merging executes locally in your browser using pdf-lib.' },
      { question: 'Is there a fee or page watermark?', answer: 'No. AmchiPDF is completely free with no watermarks or subscriptions.' },
    ],
  },
  {
    slug: '/guides/how-to-compress-pdf',
    title: 'How to Compress a PDF',
    summary: 'Choose the right Ghostscript optimization preset to balance file size and sharp print readability.',
    category: 'PDF',
    readTime: '3 min read',
    relatedToolSlugs: ['/compress-pdf', '/merge-pdf', '/image-compressor'],
    intro: 'Large PDFs commonly come from uncompressed photos or embedded font subsets. AmchiPDF executes Ghostscript safely on the server with three standard resolution profiles.',
    steps: [
      { heading: 'Select an optimization preset', body: 'Choose Screen (72 DPI) for email, eBook (150 DPI) for balanced web viewing, or Printer (300 DPI) for high-detail documents.' },
      { heading: 'Upload the PDF securely', body: 'Only genuine PDF files within the configured size limit are accepted. Files are processed in private temporary storage.' },
      { heading: 'Compare savings and delete the copy', body: 'Review the exact before/after byte sizes, download your compressed PDF, and click Delete now to remove the server copy immediately.' },
    ],
    commonErrors: [
      'Already-compressed text-only PDFs can occasionally grow slightly when re-encoded.',
      'Hosts without Ghostscript installed return an honest HTTP 503 status with installation commands.',
    ],
    faqs: [
      { question: 'How long are compressed PDFs kept?', answer: 'Files expire automatically after the configured retention window (default 15 minutes) or immediately upon deletion.' },
    ],
  },
  {
    slug: '/guides/how-to-split-pdf',
    title: 'How to Split a PDF',
    summary: 'Extract specific pages into a single document or burst every page into a downloadable ZIP archive.',
    category: 'PDF',
    readTime: '2 min read',
    relatedToolSlugs: ['/split-pdf', '/extract-pages', '/remove-pages'],
    intro: 'Splitting makes it effortless to share just one invoice, chapter, or signed page from a large PDF binder.',
    steps: [
      { heading: 'Load your PDF document', body: 'Upload any unencrypted PDF to generate thumbnail previews for every page.' },
      { heading: 'Select output mode and pages', body: 'Pick Single PDF, 1 PDF per page (ZIP), or Ranges (ZIP) and enter ranges like 1-3, 5.' },
      { heading: 'Export and verify', body: 'Download the extracted PDF or ZIP archive and verify page order before sharing.' },
    ],
    commonErrors: [
      'Page ranges outside 1 to the total page count are rejected before processing.',
      'Ensure you keep at least one page when removing pages.',
    ],
    faqs: [
      { question: 'Can I extract non-contiguous pages?', answer: 'Yes. Enter comma-separated numbers such as 1, 4, 7-9.' },
    ],
  },
  {
    slug: '/guides/how-to-edit-pdf',
    title: 'How to Edit a PDF',
    summary: 'Use the three-panel AmchiPDF visual editor to add text, shapes, highlights, watermarks, and signatures.',
    category: 'PDF',
    readTime: '4 min read',
    relatedToolSlugs: ['/edit-pdf', '/sign-pdf', '/watermark-pdf'],
    intro: 'Visual PDF editing places annotations and graphics accurately over rendered PDF pages while preserving vector text underneath.',
    steps: [
      { heading: 'Open a document and inspect thumbnails', body: 'Use the left thumbnail rail and Zoom / Fit Width toolbar controls to navigate multi-page or landscape PDFs.' },
      { heading: 'Add and adjust annotations', body: 'Place text, highlights, underline, strikethrough, boxes, circles, arrows, drawings, or signatures. Fine-tune color, size, opacity, and layer order in the right panel.' },
      { heading: 'Save and download', body: 'Click Download PDF to burn every object into genuine PDF coordinates so changes display in any PDF viewer.' },
    ],
    commonErrors: [
      'Placing new text over existing PDF text does not alter the original underlying text stream.',
      'Visual blackouts should be flattened/rasterized rather than relied on as cryptographic redaction.',
    ],
    faqs: [
      { question: 'Are undo and redo supported?', answer: 'Yes. Every annotation addition, move, property update, and deletion is tracked in undo/redo history.' },
    ],
  },
  {
    slug: '/guides/how-to-sign-pdf',
    title: 'How to Sign a PDF',
    summary: 'Create a clean handwritten signature on screen or upload a transparent PNG signature stamp.',
    category: 'PDF',
    readTime: '2 min read',
    relatedToolSlugs: ['/sign-pdf', '/edit-pdf', '/protect-pdf'],
    intro: 'Add visual approval signatures to contracts, waivers, and forms right in your browser without printing or scanning.',
    steps: [
      { heading: 'Open Sign PDF', body: 'Upload the agreement you want to sign and jump to the signature line page.' },
      { heading: 'Draw or upload your signature', body: 'Use the smooth touch/mouse signature pad or attach a transparent PNG/JPG signature image.' },
      { heading: 'Position and download', body: 'Resize the placed signature precisely and export the signed PDF.' },
    ],
    commonErrors: [
      'Visual image signatures differ from certificate-backed PKI digital signatures required for certain regulated filings.',
    ],
    faqs: [
      { question: 'Is my drawn signature uploaded anywhere?', answer: 'No. Your signature stays entirely in browser memory.' },
    ],
  },
  {
    slug: '/guides/how-to-convert-word-to-pdf',
    title: 'How to Convert Word to PDF',
    summary: 'Preserve fonts, margins, and tables when exporting DOCX files to PDF via AmchiWord or LibreOffice.',
    category: 'Word',
    readTime: '3 min read',
    relatedToolSlugs: ['/word-to-pdf', '/word-editor', '/pdf-to-word'],
    intro: 'For best fidelity when converting DOCX/DOC/ODT documents to PDF, headless LibreOffice handles complex Office layouts on the backend. For instant browser drafting, AmchiWord can also export PDF and print directly.',
    steps: [
      { heading: 'Check server engine availability', body: 'Visit Word to PDF or Diagnostics to confirm whether LibreOffice (soffice) is installed on your host.' },
      { heading: 'Upload a valid Office document', body: 'Files are checked for ZIP/OOXML or OLE container signatures and inspected against decompression bombs.' },
      { heading: 'Download and shred', body: 'Retrieve the PDF with your scoped access token and delete the temporary server copy when done.' },
    ],
    commonErrors: [
      'Missing system fonts can cause slight line-wrap differences; install fonts-liberation on Linux hosts.',
      'Office macros are always disabled during conversion for security.',
    ],
    faqs: [
      { question: 'Can I edit a Word file before converting?', answer: 'Yes. Open it in AmchiWord Editor to edit headings, paragraphs, and tables first.' },
    ],
  },
  {
    slug: '/guides/how-to-convert-pdf-to-word',
    title: 'How to Convert PDF to Word',
    summary: 'Turn text-based PDFs into editable .docx files with headings and page breaks.',
    category: 'Word',
    readTime: '3 min read',
    relatedToolSlugs: ['/pdf-to-word', '/word-editor', '/pdf-to-text'],
    intro: 'AmchiPDF extracts positioned text runs from PDFs and builds a clean, standard OOXML .docx document you can open in AmchiWord, Microsoft Word, or LibreOffice Writer.',
    steps: [
      { heading: 'Upload a selectable PDF', body: 'Choose your PDF file in PDF to Word. Scanned image PDFs require OCR before editable Word text can be extracted.' },
      { heading: 'Run conversion', body: 'The server parses lines, detects larger heading sizes, inserts page breaks, and generates a genuine .docx archive.' },
      { heading: 'Open and refine', body: 'Download the .docx file or re-open it in AmchiWord Editor to fine-tune styling and tables.' },
    ],
    commonErrors: [
      'Complex multi-column magazine layouts may need light paragraph adjustment after export.',
      'Image-only scanned pages output a clear notice recommending OCR.',
    ],
    faqs: [
      { question: 'Does PDF to Word require LibreOffice?', answer: 'No. It uses pure Node.js pdfjs-dist and docx libraries, so it works even on minimal hosts.' },
    ],
  },
  {
    slug: '/guides/how-to-convert-images-to-pdf',
    title: 'How to Convert Images to PDF',
    summary: 'Pack JPG, PNG, and WebP photos into clean A4, Letter, or auto-sized PDF documents.',
    category: 'Images',
    readTime: '2 min read',
    relatedToolSlugs: ['/images-to-pdf', '/jpg-to-pdf', '/png-to-pdf'],
    intro: 'Bundle receipts, whiteboard photos, and design mockups into a single cleanly formatted PDF inside your browser.',
    steps: [
      { heading: 'Add images in order', body: 'Drop multiple JPG, PNG, or WebP files and reorder rows using the up/down buttons.' },
      { heading: 'Choose page size and margin', body: 'Select A4, US Letter, or Fit Image Dimensions, plus portrait/landscape orientation and margins.' },
      { heading: 'Create and download PDF', body: 'WebP files are automatically transcoded cleanly before embedding into the output PDF.' },
    ],
    commonErrors: [
      'Very large 4K photos can increase PDF size quickly; run Image Compressor first if needed.',
    ],
    faqs: [
      { question: 'Can I mix JPG, PNG, and WebP in one PDF?', answer: 'Yes. All three formats can be combined together.' },
    ],
  },
  {
    slug: '/guides/how-to-make-scanned-pdfs-searchable',
    title: 'How to Make Scanned PDFs Searchable',
    summary: 'Understand the difference between text extraction and real OCRmyPDF + Tesseract searchable layers.',
    category: 'OCR',
    readTime: '3 min read',
    relatedToolSlugs: ['/ocr-pdf', '/pdf-to-text', '/pdf-to-word'],
    intro: 'Scanned PDFs store flat page images with no selectable text. Optical Character Recognition (OCR) adds an invisible searchable text layer directly behind each page image.',
    steps: [
      { heading: 'Verify OCR backend availability', body: 'Open OCR PDF or Diagnostics to confirm whether ocrmypdf and tesseract-ocr are installed on the server.' },
      { heading: 'Select document language', body: 'Choose the primary language pack (for example eng) for accurate character recognition.' },
      { heading: 'Download the searchable PDF', body: 'Once complete, you can search, copy text, or convert the PDF to Word.' },
    ],
    commonErrors: [
      'Low-resolution or heavily skewed scans reduce OCR accuracy.',
      'OCRmyPDF requires system installation on VPS deployments; minimal previews show an honest configuration notice.',
    ],
    faqs: [
      { question: 'Can I still extract text from digital PDFs without OCR?', answer: 'Yes. Use PDF to Text, which works locally in the browser for any non-scanned PDF.' },
    ],
  },
  {
    slug: '/guides/how-to-protect-pdf',
    title: 'How to Protect a PDF',
    summary: 'Apply AES-256 encryption using qpdf and understand how to safely share sensitive files.',
    category: 'Security',
    readTime: '3 min read',
    relatedToolSlugs: ['/protect-pdf', '/unlock-pdf', '/redact-pdf'],
    intro: 'Strong AES-256 encryption prevents unauthorized readers from opening confidential PDF documents without the password.',
    steps: [
      { heading: 'Confirm qpdf availability', body: 'True AES-256 PDF encryption runs on the backend via qpdf (Apache-2.0 licensed).' },
      { heading: 'Choose a strong password', body: 'Use at least 12 characters mixing words, numbers, and symbols. AmchiPDF never logs document passwords.' },
      { heading: 'Download and test in your viewer', body: 'Always open the downloaded PDF in a viewer to confirm the password prompt appears before deleting the original.' },
    ],
    commonErrors: [
      'Passwords are never stored or recoverable by AmchiPDF — keep a copy in your password manager.',
      'Hosts without qpdf return HTTP 503 instead of outputting an unencrypted file.',
    ],
    faqs: [
      { question: 'Is visual whiteout the same as redaction?', answer: 'No. Placing a white or black rectangle over text leaves the original text stream intact unless the page is flattened to raster pixels.' },
    ],
  },
];

export const GUIDE_BY_SLUG = new Map(GUIDES.map((g) => [g.slug, g]));
