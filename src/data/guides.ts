export interface GuideArticle {
  slug: string;
  title: string;
  summary: string;
  category: 'PDF' | 'Word' | 'Excel' | 'Images' | 'Security' | 'OCR' | 'Money';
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
    summary: 'Choose the right compression level to get a small file that is still easy to read.',
    category: 'PDF',
    readTime: '3 min read',
    relatedToolSlugs: ['/compress-pdf', '/merge-pdf', '/image-compressor'],
    intro: 'Most large PDFs are large because of photos or scanned pages. Lowering the resolution of those pictures makes the file smaller. Text has little to shrink, so a PDF of only text will stay about the same size.',
    steps: [
      { heading: 'Select an optimization preset', body: 'Choose Screen (72 DPI) for email, eBook (150 DPI) for balanced web viewing, or Printer (300 DPI) for high-detail documents.' },
      { heading: 'Upload the PDF securely', body: 'Only genuine PDF files within the configured size limit are accepted. Files are processed in private temporary storage.' },
      { heading: 'Compare savings and delete the copy', body: 'Review the exact before/after byte sizes, download your compressed PDF, and click Delete now to remove the server copy immediately.' },
    ],
    commonErrors: [
      'Already-compressed text-only PDFs can occasionally grow slightly when re-encoded.',
      'Screen quality can blur small print in scans. Zoom in on the result before you send it, and choose eBook if it is hard to read.',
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
    summary: 'Turn a Word document into a PDF that keeps its fonts, margins and tables, and check it before you send it.',
    category: 'Word',
    readTime: '3 min read',
    relatedToolSlugs: ['/word-to-pdf', '/word-editor', '/pdf-to-word'],
    intro: 'A Word file can look different on another computer, because it depends on the fonts installed there. A PDF looks the same everywhere, which makes it the safer choice for resumes, forms and letters.',
    steps: [
      { heading: 'Finish the document first', body: 'Accept or reject tracked changes, remove comments and check the page breaks. Whatever is visible in the document can end up in the PDF.' },
      { heading: 'Convert the file', body: 'Open Word to PDF, choose your document and start the conversion. The file is sent to our server over a secure connection.' },
      { heading: 'Download and check every page', body: 'Look at line breaks, tables and page numbers. Then press Delete now if you want the copy on our server removed at once.' },
    ],
    commonErrors: [
      'If you used an uncommon font, a similar one takes its place and lines may break differently. Arial and Times New Roman are safer choices.',
      'Macros do not run during conversion, so anything a macro would fill in stays empty.',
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
      { heading: 'Run conversion', body: 'The tool finds the lines and larger headings, adds page breaks and builds a .docx file. This happens on your device, so the PDF is not uploaded.' },
      { heading: 'Open and refine', body: 'Download the .docx file or re-open it in AmchiWord Editor to fine-tune styling and tables.' },
    ],
    commonErrors: [
      'Complex multi-column magazine layouts may need light paragraph adjustment after export.',
      'Image-only scanned pages output a clear notice recommending OCR.',
    ],
    faqs: [
      { question: 'Do I need Microsoft Word to open the result?', answer: 'No. It is a normal .docx file, so Google Docs, LibreOffice and our Word Editor can open it too.' },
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
    summary: 'Turn a scan into a PDF you can search and copy from, and get fewer mistakes by scanning well.',
    category: 'OCR',
    readTime: '3 min read',
    relatedToolSlugs: ['/ocr-pdf', '/pdf-to-text', '/pdf-to-word'],
    intro: 'Scanned PDFs store flat page images with no selectable text. Optical Character Recognition (OCR) adds an invisible searchable text layer directly behind each page image.',
    steps: [
      { heading: 'Start with a clear scan', body: 'Scan straight, in good light and at about 300 DPI. A better scan helps more than any setting.' },
      { heading: 'Select document language', body: 'Choose the main language of the document. With the wrong language, letters are often misread.' },
      { heading: 'Download the searchable PDF', body: 'Once complete, you can search, copy text, or convert the PDF to Word.' },
    ],
    commonErrors: [
      'Low-resolution or heavily skewed scans reduce OCR accuracy.',
      'Handwriting is rarely read correctly. OCR is made for printed text.',
    ],
    faqs: [
      { question: 'Can I still extract text from digital PDFs without OCR?', answer: 'Yes. Use PDF to Text, which works locally in the browser for any non-scanned PDF.' },
    ],
  },
  {
    slug: '/guides/how-to-protect-pdf',
    title: 'How to Protect a PDF',
    summary: 'Add a password to a PDF and share it safely.',
    category: 'Security',
    readTime: '3 min read',
    relatedToolSlugs: ['/protect-pdf', '/unlock-pdf', '/redact-pdf'],
    intro: 'Strong AES-256 encryption prevents unauthorized readers from opening confidential PDF documents without the password.',
    steps: [
      { heading: 'Open Protect PDF', body: 'Choose the file you want to lock. It is encrypted with AES-256 on our server and sent back to you.' },
      { heading: 'Choose a strong password', body: 'Use at least 12 characters mixing words, numbers, and symbols. AmchiPDF never logs document passwords.' },
      { heading: 'Download and test in your viewer', body: 'Always open the downloaded PDF in a viewer to confirm the password prompt appears before deleting the original.' },
    ],
    commonErrors: [
      'Passwords are never stored or recoverable by AmchiPDF — keep a copy in your password manager.',
      'Do not send the password in the same email as the PDF. Use a phone call or another app.',
    ],
    faqs: [
      { question: 'Is visual whiteout the same as redaction?', answer: 'No. Placing a white or black rectangle over text leaves the original text stream intact unless the page is flattened to raster pixels.' },
    ],
  },
  {
    slug: '/guides/how-to-compress-pdf-to-200kb',
    title: 'How to Compress a PDF to 200 KB for Online Forms',
    summary: 'Get a PDF under 200 KB, 100 KB or any limit for exam, job and government forms, and keep it readable.',
    category: 'PDF',
    readTime: '3 min read',
    relatedToolSlugs: ['/compress-pdf-to-kb', '/split-pdf', '/compress-image-to-kb', '/grayscale-pdf'],
    intro: 'Many exam, job and government websites refuse files above a fixed size. A phone scan is often 3 to 10 MB, so it has to shrink a lot. These steps get it under the limit while keeping names, numbers and stamps readable.',
    steps: [
      { heading: 'Check the exact limit', body: 'Read the form instructions. Some set a smallest size too, such as 50 KB to 200 KB. Aim a little under the upper limit.' },
      { heading: 'Remove what is not needed', body: 'Delete blank or extra pages first. Fewer pages means more quality for each page that is left.' },
      { heading: 'Choose the size and compress', body: 'Open Compress PDF to KB, pick 200 KB and press Compress PDF. Pictures are reduced first and text stays sharp when possible.' },
      { heading: 'Zoom in and check', body: 'Open the new PDF and look at the smallest text, the photo and any stamp. If something is hard to read, scan again in better light, in black and white.' },
    ],
    commonErrors: [
      'Scanning at 600 DPI makes a huge file. 150 to 200 DPI is enough for most forms.',
      'Colour scans are larger. Use grayscale if the form allows it.',
      'Compressing the same file again and again lowers quality. Always start from the original.',
    ],
    faqs: [
      { question: 'Why does the website still reject my PDF?', answer: 'Check the other rules: file name, number of pages, and whether the PDF has a password. Passwords must be removed first.' },
      { question: 'Can a 20-page scan fit in 200 KB?', answer: 'That is only 10 KB a page, which is usually too little to read. Send fewer pages or ask whether you can upload them in parts.' },
    ],
  },
  {
    slug: '/guides/how-to-convert-heic-to-jpg',
    title: 'How to Convert iPhone HEIC Photos to JPG',
    summary: 'Open and upload iPhone photos anywhere by changing HEIC to JPG, and stop your iPhone from making HEIC files.',
    category: 'Images',
    readTime: '2 min read',
    relatedToolSlugs: ['/heic-to-jpg', '/compress-image-to-kb', '/images-to-pdf'],
    intro: 'iPhones save photos as HEIC to use less space. Many forms, older Windows computers and some apps cannot open them. Changing them to JPG fixes this.',
    steps: [
      { heading: 'Get the photos onto your device', body: 'Keep the original .heic files. You can do all of this on the iPhone itself, or copy the files to a computer.' },
      { heading: 'Convert them', body: 'Open HEIC to JPG, select up to 30 photos and wait while they are converted on your device.' },
      { heading: 'Download', body: 'Save one photo, or download all of them together in a ZIP.' },
      { heading: 'Change the camera setting', body: 'To save JPG from now on, open Settings, Camera, Formats and choose Most Compatible.' },
    ],
    commonErrors: [
      'Renaming photo.heic to photo.jpg does not convert it. The file must be changed by a converter.',
      'JPG files are often larger than HEIC. Use Compress Image to KB if a form has a limit.',
    ],
    faqs: [
      { question: 'Will I lose quality?', answer: 'A small amount that is hard to see. Choose PNG if you want no further loss, but the files are much larger.' },
      { question: 'Are my photos uploaded?', answer: 'No. They are converted inside your browser.' },
    ],
  },
  {
    slug: '/guides/how-to-calculate-gst',
    title: 'How to Calculate GST: Add, Remove and Split It',
    summary: 'The simple formulas to add GST, take it out of a price, and split it into CGST, SGST or IGST, with examples.',
    category: 'Money',
    readTime: '3 min read',
    relatedToolSlugs: ['/gst-calculator', '/invoice-generator', '/number-to-words'],
    intro: 'You need only two formulas for GST: one to add it and one to take it out of a price that already includes it. Since 22 September 2025 the main rates are 5% and 18%, with 40% for some luxury and sin goods.',
    steps: [
      { heading: 'Add GST to a price', body: 'GST = price × rate ÷ 100. For ₹1,000 at 18%, the GST is ₹180 and the total is ₹1,180.' },
      { heading: 'Remove GST from a total', body: 'Price before GST = total ÷ (1 + rate ÷ 100). For ₹1,180 at 18%, that is ₹1,180 ÷ 1.18 = ₹1,000.' },
      { heading: 'Split the tax', body: 'If buyer and seller are in the same state, half is CGST and half is SGST: ₹90 and ₹90 here. If they are in different states, the full ₹180 is IGST.' },
      { heading: 'Put it on the invoice', body: 'Show the price before GST, the rate, each tax amount and the total. Add the GSTIN and HSN or SAC codes where they are required.' },
    ],
    commonErrors: [
      'Taking 18% off ₹1,180 gives ₹967.60, which is wrong. Divide by 1.18 instead.',
      'Old lists still show 12% and 28%. Check the current rate for your item before you bill.',
    ],
    faqs: [
      { question: 'Is GST charged before or after a discount?', answer: 'If the discount is shown on the invoice, GST is normally worked out on the price after the discount.' },
      { question: 'Where can I check the rate for my product?', answer: 'Look up its HSN code on the official GST or CBIC website, or ask your accountant.' },
    ],
  },
  {
    slug: '/guides/how-to-merge-front-and-back-scans',
    title: 'How to Combine Front and Back Scans into One PDF',
    summary: 'Put double-sided pages in the right order when your scanner saves front sides and back sides as two files.',
    category: 'PDF',
    readTime: '2 min read',
    relatedToolSlugs: ['/mix-pdf', '/remove-blank-pages', '/ocr-pdf', '/organize-pdf'],
    intro: 'Many scanners read only one side at a time. You end up with one PDF of pages 1, 3, 5 and another of pages 6, 4, 2. Mixing them puts every page back in order.',
    steps: [
      { heading: 'Scan all the front sides', body: 'Put the pile in the scanner and save the result as the first PDF.' },
      { heading: 'Turn the whole pile over and scan again', body: 'Do not rearrange the sheets. The back sides will be saved last page first, which is fine.' },
      { heading: 'Mix the two files', body: 'Open Mix PDF, add the front file first and the back file second. Tick "Reverse the second file" and press Mix PDFs.' },
      { heading: 'Remove empty backs', body: 'If some sheets were printed on one side only, use Remove Blank Pages to clean up.' },
    ],
    commonErrors: [
      'If both files have a different number of pages, a sheet was probably skipped. Count the pages before you mix.',
      'If the order looks wrong, try again without the reverse option.',
    ],
    faqs: [
      { question: 'What is the difference between Merge and Mix?', answer: 'Merge puts one file after the other. Mix takes one page from each file in turn.' },
      { question: 'Can I mix more than two files?', answer: 'Yes. Pages are taken from every file in the order of your list.' },
    ],
  },
];

export const GUIDE_BY_SLUG = new Map(GUIDES.map((g) => [g.slug, g]));
