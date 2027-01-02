/**
 * Search titles and questions for each tool page. Used by the server (what search engines receive)
 * and by the page itself, so both always say the same thing. Keep answers true to what the tool does.
 */
export interface ToolSeo {
  /** Under about 50 characters: " | AmchiPDF" is added after it. */
  title: string;
  faqs: Array<[question: string, answer: string]>;
}

export const TOOL_SEO: Record<string, ToolSeo> = {
  'merge-pdf': { title: 'Merge PDF Files Online Free', faqs: [
    ['How do I combine PDF files in the right order?', 'Add all your files, then move them up or down in the list. The finished PDF follows the order you see on screen.'],
    ['Does merging reduce quality?', 'No. Pages are copied as they are, so text stays sharp and pictures keep their quality.'] ] },
  'split-pdf': { title: 'Split PDF Pages Online Free', faqs: [
    ['How do I write page ranges?', 'Use commas and dashes. For example, 1-3, 7 takes pages 1, 2, 3 and 7.'],
    ['Can I save every page as its own file?', 'Yes. Choose to split into single pages and you get one ZIP with a PDF for each page.'] ] },
  'compress-pdf': { title: 'Compress PDF Online Free', faqs: [
    ['Which compression level should I choose?', 'Screen gives the smallest file, eBook suits email and phones, and print keeps the most detail.'],
    ['Why did my PDF hardly get smaller?', 'PDFs that are mostly text have little to compress. Files full of photos or scans shrink the most. If a form needs an exact size, use Compress PDF to KB.'] ] },
  'compress-pdf-to-kb': { title: 'Compress PDF to 200KB, 100KB or Any Size', faqs: [
    ['How do I compress a PDF to 200 KB?', 'Choose your PDF, tap 200 KB and press Compress PDF. The tool picks the best quality that stays under that size.'],
    ['Will the text stay clear?', 'The pictures are reduced first and the text is left alone. Only if that is not enough are pages saved as pictures, and the result tells you when this happens.'],
    ['What if my PDF cannot reach the size?', 'You get the smallest readable version. Splitting the PDF or removing pages will bring it down further.'] ] },
  'resize-pdf': { title: 'Resize PDF Pages to A4, A3 or Letter', faqs: [
    ['How do I change a PDF from Letter to A4?', 'Choose your PDF, pick A4 and press Resize PDF. Each page is scaled to fit and centred on the new sheet.'],
    ['Does resizing make the file smaller in KB?', 'No. It changes the paper size. To lower the file size, use Compress PDF to KB.'],
    ['Are text and links kept?', 'Yes. Text can still be selected, and links and form fields move with the page.'] ] },
  'pages-per-sheet': { title: 'Print 2, 4, 6 or 9 PDF Pages per Sheet', faqs: [
    ['How do I print two pages on one sheet?', 'Choose 2 pages, pick your paper size and create the sheets. Then print the new PDF at normal size.'],
    ['How much paper does it save?', 'Four pages on a sheet turns 40 pages of notes into 10 sheets, or 5 if you print on both sides.'] ] },
  'extract-images-from-pdf': { title: 'Extract Images from PDF Online Free', faqs: [
    ['How is this different from PDF to JPG?', 'This saves the pictures inside the PDF on their own. PDF to JPG saves whole pages, including the text.'],
    ['Why were no images found?', 'Charts and logos are often drawn as lines, not stored as pictures. Use PDF to PNG to save the page they are on.'] ] },
  'fill-pdf-form': { title: 'Fill PDF Forms Online Free', faqs: [
    ['Why does it say there are no fields?', 'Many forms are only a picture or plain page with lines. Use Edit PDF to type on those.'],
    ['Can other people change my answers?', 'Tick "Lock the answers" before saving. Your answers then become part of the page.'],
    ['Can I fill a form in Hindi or Marathi?', 'PDF form fields here accept English letters. For Hindi or Marathi, add the text with Edit PDF.'] ] },
  'repair-pdf': { title: 'Repair a Damaged PDF Online Free', faqs: [
    ['Which damaged PDFs can be fixed?', 'Files with a broken index or ending, such as a download that stopped near the end, can often be rebuilt. Pages that are missing from the file cannot be restored.'],
    ['Is my original file changed?', 'No. You download a new copy and your original stays as it was.'] ] },
  'header-footer-pdf': { title: 'Add Header and Footer to PDF Free', faqs: [
    ['How do I add "Page 1 of 10"?', 'Type Page {page} of {pages} in the footer. The numbers are filled in on every page.'],
    ['Can I leave the cover page empty?', 'Yes. Tick "Skip the first page" before you add the text.'] ] },
  'remove-blank-pages': { title: 'Remove Blank Pages from PDF Free', faqs: [
    ['How are blank pages found?', 'Each page is checked for dark marks. Nearly empty pages are ticked for you, and you confirm before anything is removed.'],
    ['Will a page with only a small stamp be removed?', 'It can be missed or ticked depending on the size of the mark, so look at the previews before you press Remove.'] ] },
  'mix-pdf': { title: 'Mix PDF: Alternate Pages from Two Files', faqs: [
    ['When is this useful?', 'When a scanner saves front sides and back sides as two files. Mixing puts page 1, 2, 3 and so on back in order.'],
    ['My back sides are in reverse order. What do I do?', 'Tick "Reverse the second file". This is normal when you turn the whole pile over to scan the backs.'] ] },
  'edit-pdf': { title: 'Edit PDF Online Free', faqs: [
    ['What can I add to a PDF?', 'Text, shapes, drawings, highlights, signatures, a watermark and page numbers.'],
    ['Can I change words that are already in the PDF?', 'The editor adds new content on top of the page. To rewrite existing sentences, convert the file with PDF to Word, edit it and save it as a PDF again.'] ] },
  'organize-pdf': { title: 'Organize and Reorder PDF Pages Free', faqs: [
    ['What can I do with each page?', 'Move it, copy it, turn it, delete it or add a blank page next to it, all while looking at small previews.'],
    ['Can I reverse the whole document?', 'Yes. Use the reverse option to put the last page first.'] ] },
  'rotate-pdf': { title: 'Rotate PDF Pages and Save Free', faqs: [
    ['Will the rotation be saved?', 'Yes. Unlike turning the view in a PDF reader, the downloaded file opens the right way up everywhere.'],
    ['Can I rotate only one page?', 'Yes. Turn single pages or all of them, in steps of 90 degrees.'] ] },
  'crop-pdf': { title: 'Crop PDF Margins Online Free', faqs: [
    ['How do I remove white borders from a PDF?', 'Set how much to trim from the top, bottom, left and right. The same crop is used on every page.'],
    ['Is cropped content deleted?', 'Cropping hides the edges; it does not erase them. Use Redact PDF to remove private information.'] ] },
  'extract-pages': { title: 'Extract Pages from PDF Free', faqs: [
    ['How do I save only some pages?', 'Type the pages you want, such as 2, 5-8, and download them as a new PDF.'],
    ['Is the original PDF changed?', 'No. The pages are copied into a new file.'] ] },
  'remove-pages': { title: 'Delete Pages from PDF Online Free', faqs: [
    ['How do I delete one page from a PDF?', 'Choose the page or type its number, then download the PDF without it.'],
    ['How do I delete all the empty pages?', 'Use Remove Blank Pages, which finds them for you.'] ] },
  'page-numbers': { title: 'Add Page Numbers to PDF Free', faqs: [
    ['Where can the numbers go?', 'At the top or bottom of the page. Choose the place before you download.'],
    ['Can I add text such as "Page 1 of 10"?', 'Use Header and Footer for that. It also adds dates and names.'] ] },
  'watermark-pdf': { title: 'Add a Watermark to PDF Free', faqs: [
    ['What should I write as a watermark?', 'Words like DRAFT, CONFIDENTIAL or your company name are common. You can set how faint it is.'],
    ['Can someone remove the watermark?', 'A skilled person may be able to. It discourages copying but is not a lock. Use Protect PDF to add a password.'] ] },
  'sign-pdf': { title: 'Sign PDF Online Free', faqs: [
    ['How do I sign a PDF on my phone?', 'Open the PDF here, draw your signature with your finger and place it on the page.'],
    ['Is this a digital signature certificate (DSC)?', 'No. It places a picture of your signature. If a government site asks for a DSC or Aadhaar eSign, you need that service instead.'] ] },
  'protect-pdf': { title: 'Password Protect PDF Online Free', faqs: [
    ['How do I choose a good password?', 'Use at least 12 characters that are hard to guess. Our Password Generator can make one.'],
    ['What if I forget the password?', 'We do not keep it and cannot recover it. Save it somewhere safe and keep an unlocked copy of the file.'] ] },
  'unlock-pdf': { title: 'Unlock PDF: Remove the Password Free', faqs: [
    ['Do I need to know the password?', 'Yes, if the PDF asks for one to open. This tool removes a password you know; it does not guess passwords.'],
    ['Why unlock a bank statement or e-Aadhaar PDF?', 'A copy without a password is easier to print or upload. Keep it safe, because anyone can open it.'] ] },
  'redact-pdf': { title: 'Redact PDF: Black Out Text Free', faqs: [
    ['Can the hidden text be copied later?', 'No. Redacted pages are saved as pictures, so the words under the black box are gone.'],
    ['Why can I not select text on a redacted page?', 'Because that page is now a picture. This is what makes the redaction safe.'] ] },
  'ocr-pdf': { title: 'OCR PDF: Make Scans Searchable Free', faqs: [
    ['What does OCR do?', 'It reads the words in a scanned page and adds them as text, so you can search, select and copy them.'],
    ['How do I get a better result?', 'Scan straight, in good light and at about 300 DPI. Printed text works far better than handwriting.'] ] },
  'pdf-to-text': { title: 'PDF to Text Converter Free', faqs: [
    ['Why is the result empty?', 'The PDF is probably a scan, which holds pictures and not text. Run it through OCR PDF first.'],
    ['Is the layout kept?', 'You get the words in reading order, without fonts, colours or pictures.'] ] },
  'pdf-to-jpg': { title: 'PDF to JPG Converter Free', faqs: [
    ['Do I get one image for each page?', 'Yes. Every page becomes its own JPG picture.'],
    ['JPG or PNG: which is better?', 'JPG makes smaller files and suits photos. PNG keeps small text and lines sharper.'] ] },
  'pdf-to-png': { title: 'PDF to PNG Converter Free', faqs: [
    ['Why choose PNG?', 'PNG does not blur letters or lines, so it is good for charts, drawings and text.'],
    ['Can I convert only some pages?', 'Yes. Choose a single page or a range.'] ] },
  'word-editor': { title: 'Free Online Word Editor (DOCX)', faqs: [
    ['Can I open my Word file?', 'Yes. Open a .docx file, edit it and save it as .docx again.'],
    ['Do I need Microsoft Word?', 'No. The editor works in your browser. Very complex layouts may look a little different.'] ] },
  'pdf-to-word': { title: 'PDF to Word Converter Free', faqs: [
    ['Can I edit the Word file?', 'Yes. Text and headings become normal editable text in a .docx file.'],
    ['Does it work with scanned PDFs?', 'Scans hold pictures, not text. Use OCR PDF first, then convert the result to Word.'] ] },
  'word-to-pdf': { title: 'Word to PDF Converter Free', faqs: [
    ['Will my document look the same?', 'Most documents do. If you used an uncommon font, a similar one may take its place, so check the PDF.'],
    ['Why send a PDF and not a Word file?', 'A PDF looks the same on every phone and computer and is harder to change by accident.'] ] },
  'word-to-text': { title: 'Word to Text Converter Free', faqs: [
    ['Which files work?', 'Word files that end in .docx. Save older .doc files as .docx first.'],
    ['What happens to pictures and formatting?', 'They are left out. You get only the words.'] ] },
  'text-to-word': { title: 'Text to Word (DOCX) Converter Free', faqs: [
    ['How do I turn notes into a Word file?', 'Paste your text, add a title and download the .docx file.'],
    ['Can I edit it later?', 'Yes, in Microsoft Word, Google Docs, LibreOffice or our Word Editor.'] ] },
  'excel-to-pdf': { title: 'Excel to PDF Converter Free', faqs: [
    ['How do I keep wide tables readable?', 'Sheets are turned to landscape. For very wide tables, hide the columns you do not need before you convert.'],
    ['Which spreadsheet files work?', 'XLSX, XLS and ODS files.'] ] },
  'csv-to-excel': { title: 'CSV to Excel (XLSX) Converter Free', faqs: [
    ['Why convert CSV to Excel?', 'An Excel file keeps columns in place and can hold formatting, formulas and more than one sheet.'],
    ['Does my data leave my computer?', 'No. The file is converted in your browser.'] ] },
  'excel-to-csv': { title: 'Excel to CSV Converter Free', faqs: [
    ['Can a CSV hold more than one sheet?', 'No. Choose the sheet you need and export them one at a time.'],
    ['Will Hindi or Marathi text work?', 'Yes. The CSV is saved as UTF-8, which supports every language.'] ] },
  'pdf-to-excel': { title: 'PDF to Excel Converter Free', faqs: [
    ['Which PDFs give the best result?', 'PDFs with real text and clear rows and columns, such as statements saved from a website.'],
    ['Can it read a scanned table?', 'Not directly. Make the scan searchable with OCR PDF first, then check the numbers carefully.'] ] },
  'spreadsheet-viewer': { title: 'Open Excel and CSV Files Online Free', faqs: [
    ['Can I open an Excel file without Excel?', 'Yes. Choose an XLSX, XLS or CSV file to see its sheets in your browser.'],
    ['Is the file uploaded?', 'No. It is read on your device.'] ] },
  'powerpoint-to-pdf': { title: 'PowerPoint to PDF Converter Free', faqs: [
    ['Are animations kept?', 'No. A PDF is made of still pages, so each slide becomes one page.'],
    ['Why share slides as a PDF?', 'It opens on any phone, and the fonts and layout do not move.'] ] },
  'pdf-to-powerpoint': { title: 'PDF to PowerPoint Converter Free', faqs: [
    ['Can I edit the slides?', 'Yes. You get a .pptx file that opens in PowerPoint and Google Slides.'],
    ['Will it look exactly like the PDF?', 'Simple pages come close. Complex designs may need some tidying.'] ] },
  'slide-preview': { title: 'View PDF Slides Online Free', faqs: [
    ['What is this for?', 'To look through slides saved as a PDF, one at a time and in full width, before you present them.'],
    ['Can I open a PowerPoint file here?', 'Convert it with PowerPoint to PDF first, then open the PDF.'] ] },
  'jpg-to-pdf': { title: 'JPG to PDF Converter Free', faqs: [
    ['How do I put many photos in one PDF?', 'Select all the JPG files together and arrange them. Each picture becomes a page.'],
    ['Which page size should I choose?', 'A4 is best for printing in India. Auto size makes each page match its photo.'] ] },
  'png-to-pdf': { title: 'PNG to PDF Converter Free', faqs: [
    ['Can I turn screenshots into one PDF?', 'Yes. Add all the PNG files, put them in order and download one PDF.'],
    ['Do the pictures stay sharp?', 'Yes. The PNG pictures are placed in the PDF without lowering their quality.'] ] },
  'images-to-pdf': { title: 'Images to PDF: JPG, PNG and WebP Free', faqs: [
    ['Can I mix different image types?', 'Yes. JPG, PNG and WebP pictures can go in the same PDF.'],
    ['How do I make the PDF small enough to upload?', 'Download it, then use Compress PDF to KB and choose the size your form allows.'] ] },
  'compress-image-to-kb': { title: 'Compress Image to 20KB, 50KB or 100KB', faqs: [
    ['How do I make a photo 50 KB for an exam form?', 'Choose the photo, pick 50 KB and download it. Check the size in the form instructions first.'],
    ['Will my signature stay readable at 20 KB?', 'Usually yes, if you crop away the empty paper around it first.'] ] },
  'image-compressor': { title: 'Compress Images Online Free', faqs: [
    ['How much smaller will my photo be?', 'It depends on the picture. You see the new size and a preview before you download.'],
    ['Which quality should I use?', 'Around 75 to 80 percent looks almost the same to most people and saves a lot of space.'] ] },
  'image-resizer': { title: 'Resize Image in Pixels, CM or Inches Free', faqs: [
    ['How do I resize a photo in cm?', 'Choose cm, type the width and height, and set the DPI the form asks for, often 200 or 300.'],
    ['Does making a photo larger improve it?', 'No. Making it smaller keeps it sharp, but making it larger can look soft.'] ] },
  'bulk-image-resizer': { title: 'Bulk Image Resizer: 50 Photos at Once', faqs: [
    ['How many images can I resize together?', 'Up to 50. You can download them one by one or as a ZIP.'],
    ['Will photos of different shapes be stretched?', 'Not unless you choose Stretch. Fit keeps the whole picture, and Crop fills the exact size.'] ] },
  'crop-image': { title: 'Crop Image Online Free', faqs: [
    ['Can I crop to an exact shape?', 'Yes. Choose square 1:1, 4:3, 16:9, 3:4 or the 35×45 passport shape.'],
    ['Does cropping lower quality?', 'No. It only removes the parts you do not need.'] ] },
  'rotate-flip-image': { title: 'Rotate and Flip Images Online Free', faqs: [
    ['How do I fix a mirrored selfie?', 'Use flip horizontally, then download the picture.'],
    ['What else can I change?', 'Brightness, contrast, blur and black and white.'] ] },
  'watermark-image': { title: 'Add a Watermark to Photos Free', faqs: [
    ['Where should I put my watermark?', 'A corner looks neat. A repeated pattern over the whole photo is harder to crop out.'],
    ['Do you add your own watermark too?', 'No. Only the text you type appears on the photo.'] ] },
  'passport-photo-maker': { title: 'Passport Size Photo Maker Free', faqs: [
    ['What size is an Indian passport photo?', 'Passport Seva and other services can ask for different sizes, so check the current instructions and then pick the matching preset.'],
    ['Can I print several photos on one sheet?', 'Yes. Make a 4×6 inch sheet and print it at a photo shop or at home.'] ] },
  'image-to-base64': { title: 'Image to Base64 Converter Free', faqs: [
    ['When should I use Base64?', 'For small icons placed directly in HTML or CSS. For large photos, a normal file loads faster.'],
    ['Why is the code longer than the image?', 'Base64 text is about one third larger than the original file.'] ] },
  'jpg-to-png': { title: 'JPG to PNG Converter Free', faqs: [
    ['Will the background become transparent?', 'No. Changing the format keeps the picture as it is, including its background.'],
    ['Will the picture look better?', 'It will look the same. PNG only stops further loss when you save it again.'] ] },
  'png-to-jpg': { title: 'PNG to JPG Converter Free', faqs: [
    ['What colour do transparent areas get?', 'JPG cannot be transparent, so they are filled with a colour you choose.'],
    ['Why convert PNG to JPG?', 'JPG photos are usually much smaller, and many forms accept only JPG.'] ] },
  'webp-converter': { title: 'WebP Converter: WebP to JPG or PNG', faqs: [
    ['Why can I not open a WebP picture?', 'Some older apps do not support it. Convert it to JPG or PNG and it will open.'],
    ['Should I use WebP on my website?', 'Yes, in most cases. It is usually smaller than JPG at a similar quality, and modern browsers support it.'] ] },
  'heic-to-jpg': { title: 'HEIC to JPG Converter Free', faqs: [
    ['What is a HEIC file?', 'It is the format iPhones use to save photos in less space. Many websites and Windows apps do not accept it.'],
    ['How do I make my iPhone save JPG photos?', 'Open Settings, then Camera, then Formats, and choose Most Compatible.'],
    ['Is the first conversion slow?', 'The converter is about 3 MB and loads once. After that, photos convert faster.'] ] },
  'svg-to-png': { title: 'SVG to PNG Converter Free', faqs: [
    ['Which width should I choose?', 'Use the largest size you need. An SVG stays sharp at any width because it is a drawing.'],
    ['Can the background be transparent?', 'Yes. Transparent is the normal choice, and you can pick white or black.'] ] },
  'image-color-picker': { title: 'Image Color Picker: HEX and RGB Codes', faqs: [
    ['How do I find the colour code of a logo?', 'Open the picture and tap the colour. You can copy its HEX, RGB or HSL code.'],
    ['Why do nearby spots give different codes?', 'JPG pictures change colours slightly around edges. Tap the middle of a flat area.'] ] },
  'gif-memes': { title: 'GIFs and Memes: Templates and Makers', faqs: [
    ['Can I add Hindi or Marathi text to a meme?', 'Yes. Pick a template and type in any language your phone or computer supports.'],
    ['Are the meme templates free to use?', 'Yes. They are our own drawings, not pictures from films or of real people.'] ] },
  'meme-generator': { title: 'Meme Generator Free, No Watermark', faqs: [
    ['How do I make a meme with my own photo?', 'Choose "Use your own photo", type the top and bottom text, and download the picture.'],
    ['Do memes get a watermark?', 'No. The downloaded meme has only your picture and your words.'] ] },
  'gif-maker': { title: 'GIF Maker: Turn Images into a GIF Free', faqs: [
    ['How do I change the speed?', 'Set the seconds for each picture. Try 0.1 for movement and 1 or more for a slideshow.'],
    ['How do I make the GIF file smaller?', 'Use fewer pictures or a smaller width.'] ] },
  'video-to-gif': { title: 'Video to GIF Converter Free (MP4)', faqs: [
    ['How long can the GIF be?', 'Up to 15 seconds. Two to five seconds makes a file that is easy to share.'],
    ['Does the GIF have sound?', 'No. GIFs never have sound.'],
    ['Why is the GIF larger than the video?', 'GIF is an old format that stores each frame with little compression. Lower the width or the frames a second.'] ] },
  'html-to-pdf': { title: 'HTML to PDF Converter Free', faqs: [
    ['Can I enter a website address?', 'Paste the HTML code of the page. The tool converts code, not a web address.'],
    ['Is my code safe here?', 'The preview runs in a closed frame in your browser.'] ] },
  'markdown-to-pdf': { title: 'Markdown to PDF Converter Free', faqs: [
    ['Which Markdown works?', 'Headings, lists, checklists, quotes and code blocks.'],
    ['Who uses this?', 'It is handy for README files, class notes and technical documents.'] ] },
  'compare-pdf': { title: 'Compare Two PDF Files Online Free', faqs: [
    ['What does the comparison show?', 'Lines that were added, removed or changed between the two versions, side by side.'],
    ['Can it compare scanned PDFs?', 'It compares text. Run scans through OCR PDF first.'] ] },
  'grayscale-pdf': { title: 'Convert PDF to Black and White Free', faqs: [
    ['Why make a PDF grayscale?', 'It avoids colour printing charges, and some exam and bank portals ask for it.'],
    ['Can I get the colours back?', 'Not from the new file, so keep your original.'] ] },
  'flatten-pdf': { title: 'Flatten PDF Online Free', faqs: [
    ['What does flattening do?', 'It makes form answers, notes and signatures part of the page, so they cannot be edited as fields.'],
    ['When should I flatten a PDF?', 'Before you send a filled form, or when answers do not show up in another PDF reader.'] ] },
  'pdf-metadata': { title: 'Edit or Remove PDF Metadata Free', faqs: [
    ['What is PDF metadata?', 'Hidden details such as the title, author and keywords. They can show your name even if the page does not.'],
    ['Why remove it?', 'To protect your privacy before you publish or send a file.'] ] },
  'qr-code-generator': { title: 'QR Code Generator Free, No Expiry', faqs: [
    ['Do these QR codes expire?', 'No. Your link or text is stored in the code itself, so it works as long as your link works.'],
    ['Can I make a QR code for Wi-Fi?', 'Yes. Enter the network name and password, and guests can scan it to join.'] ] },
  'qr-code-scanner': { title: 'QR Code Scanner Online (Camera or Image)', faqs: [
    ['How do I scan a QR code in a screenshot?', 'Choose the screenshot as a picture. You do not need a second phone.'],
    ['Is it safe to open every QR code?', 'No. Read the address first. You never need to scan a code or enter a UPI PIN to receive money.'] ] },
  'barcode-generator': { title: 'Barcode Generator Free: EAN, UPC, Code 128', faqs: [
    ['Which barcode type do I need?', 'EAN-13 for shop products, UPC-A for the US, ITF-14 for cartons, and Code 128 or Code 39 for your own stock labels.'],
    ['Can I sell products with these barcodes?', 'The number must come from GS1. This tool draws the barcode once you have that number.'] ] },
  'invoice-generator': { title: 'Free Invoice Generator (PDF, No Sign-up)', faqs: [
    ['What should an invoice include?', 'Your name and address, the customer, an invoice number, the date, the items and the total. GST invoices need more details, such as GSTINs and HSN codes.'],
    ['Is there a watermark?', 'No. The PDF has only your details.'] ] },
  'resume-builder': { title: 'Free Resume Builder (PDF, No Watermark)', faqs: [
    ['What does ATS-friendly mean?', 'Many companies read resumes with software first. Simple headings and real text help it read yours correctly.'],
    ['How long should my resume be?', 'One page suits freshers and most people with under 10 years of experience. Two pages are fine for more.'] ] },
  'word-counter': { title: 'Word Counter and Character Counter Free', faqs: [
    ['What does it count?', 'Words, characters, sentences and reading time. The numbers change as you type.'],
    ['Does it work for Hindi and Marathi?', 'Words are separated by spaces, so yes. One Hindi letter with its vowel sign can count as more than one character.'] ] },
  'password-generator': { title: 'Strong Password Generator Free', faqs: [
    ['How long should my password be?', 'At least 12 characters, and 16 or more for email and banking. Use a different one for every site.'],
    ['Do you save the passwords?', 'No. They are made in your browser and never sent to us.'] ] },
  'json-formatter': { title: 'JSON Formatter and Validator Free', faqs: [
    ['Why does it say my JSON is not valid?', 'Common reasons are a comma after the last item, single quotes, or a missing bracket. The error points to the place.'],
    ['Can I make JSON smaller?', 'Yes. Minify removes the spaces and line breaks.'] ] },
  'text-to-speech': { title: 'Text to Speech Online Free', faqs: [
    ['Which voices can I use?', 'The voices on your phone or computer. Many devices have Hindi, and you can add more in your language settings.'],
    ['Why is there no Marathi voice?', 'Your device may not have one yet. Add it under text-to-speech in the settings, then reload the page.'] ] },
  'ai-summarizer': { title: 'AI PDF Summarizer Free', faqs: [
    ['What kind of summary do I get?', 'A short overview, the main points and any action items.'],
    ['Can I trust the summary?', 'Use it as a quick guide. AI can miss or misread details, so check important facts in the document.'] ] },
  'ai-ask-pdf': { title: 'Chat with PDF: Ask Your Document Free', faqs: [
    ['What can I ask?', 'Ask about dates, amounts, duties or meanings. Answers come with quotes from your document.'],
    ['Is it legal advice?', 'No. For contracts and disputes, ask a qualified person.'] ] },
  'ai-writer': { title: 'AI Rewriter and Grammar Checker Free', faqs: [
    ['What can it fix?', 'Grammar, long sentences and tone. Choose a professional, friendly or formal style.'],
    ['Will it change my meaning?', 'It tries not to, but read the result before you send it.'] ] },
  'ai-resume-coach': { title: 'AI Resume Checker and Cover Letter Free', faqs: [
    ['How does it help with my resume?', 'It points out weak lines, suggests stronger ones and can draft a cover letter for a job.'],
    ['Should I copy the suggestions as they are?', 'Keep only what is true for you, and add your own numbers and results.'] ] },
  'ai-translator': { title: 'AI Document Translator Free', faqs: [
    ['Can I translate a whole PDF?', 'Yes. Its text is taken out and translated into the language you choose.'],
    ['Can I use it for official papers?', 'Use it to understand a document. Offices usually ask for a certified translation.'] ] },
  'age-calculator': { title: 'Age Calculator by Date of Birth', faqs: [
    ['How do I find my exact age for a form?', 'Enter your date of birth and the cut-off date in the form. You see years, months and days.'],
    ['Are leap years counted?', 'Yes. The result uses the real calendar.'] ] },
  'emi-calculator': { title: 'EMI Calculator: Home, Car, Personal Loan', faqs: [
    ['How is EMI calculated?', 'EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1). P is the loan, r the monthly interest rate and n the number of months.'],
    ['How can I pay less interest?', 'Choose a shorter loan or pay extra early. Ask your bank about part-payment charges.'] ] },
  'bmi-calculator': { title: 'BMI Calculator (kg, cm, feet)', faqs: [
    ['How is BMI calculated?', 'BMI is your weight in kilograms divided by your height in metres, squared.'],
    ['Is BMI right for everyone?', 'No. It does not fit children, pregnant women or very muscular people well. Ask a doctor about your health.'] ] },
  'percentage-calculator': { title: 'Percentage Calculator Online', faqs: [
    ['How do I find the percentage of marks?', 'Divide your marks by the total and multiply by 100. For example, 450 out of 600 is 75%.'],
    ['How do I work out a percentage increase?', 'Subtract the old value from the new one, divide by the old value and multiply by 100.'] ] },
  'case-converter': { title: 'Case Converter: Upper, Lower, Title Case', faqs: [
    ['How do I change capital letters to small ones?', 'Paste your text and choose lowercase. You do not need to type it again.'],
    ['What are camelCase and snake_case?', 'Ways to join words in code, such as firstName and first_name.'] ] },
  'text-diff-checker': { title: 'Compare Text Online: Find Differences', faqs: [
    ['How do I compare two texts?', 'Paste the old one and the new one. Added and removed lines are marked.'],
    ['Is my text sent anywhere?', 'No. The comparison runs in your browser.'] ] },
  'gst-calculator': { title: 'GST Calculator: Add or Remove GST', faqs: [
    ['How do I remove GST from a price?', 'Divide the price by 1 plus the rate. At 18%, ₹1,180 ÷ 1.18 = ₹1,000, so the GST is ₹180.'],
    ['What are the GST rates now?', 'Since 22 September 2025 the main rates are 5% and 18%, with 40% for some luxury and sin goods. A few items have special rates.'],
    ['When do I use CGST and SGST, and when IGST?', 'For a sale within one state, GST is split equally into CGST and SGST. For a sale to another state, it is charged as IGST.'] ] },
  'sip-calculator': { title: 'SIP Calculator with Yearly Step-up', faqs: [
    ['How much will ₹5,000 a month become in 10 years?', 'At 12% a year it would be about ₹11.6 lakh, from ₹6 lakh invested. Real returns will be different.'],
    ['What is a step-up SIP?', 'You raise the monthly amount every year, for example by 10% when your salary grows.'] ] },
  'fd-calculator': { title: 'FD Calculator: Maturity and Interest', faqs: [
    ['How much will ₹1 lakh become in 5 years?', 'At 7% added every 3 months, about ₹1,41,478 before tax.'],
    ['Is FD interest taxed?', 'Yes, it is added to your income. Your bank may also deduct TDS above a yearly limit.'] ] },
  'discount-calculator': { title: 'Discount Calculator: Final Sale Price', faqs: [
    ['Is 20% plus 10% off the same as 30% off?', 'No. The 10% is taken from the reduced price, so the total is 28% off.'],
    ['How do I work out 20% off in my head?', 'Find 10% by moving the decimal point, double it and subtract. For ₹1,500 that is ₹300, so you pay ₹1,200.'] ] },
  'cgpa-to-percentage': { title: 'CGPA to Percentage Calculator', faqs: [
    ['How do I convert CGPA to percentage?', 'The old CBSE formula is CGPA × 9.5, so 8.5 becomes 80.75%. Many universities use their own formula.'],
    ['Which formula should I use on a job form?', 'The one printed on your marksheet or your university website. Keep a copy as proof.'] ] },
  'days-calculator': { title: 'Days Calculator: Days Between Dates', faqs: [
    ['Is the last day counted?', 'Only if you tick "Count the last day too". Notice periods and leave often include it, so check the rule.'],
    ['Are holidays removed from working days?', 'Saturdays and Sundays are left out. Public holidays differ by state, so subtract them yourself.'] ] },
  'unit-converter': { title: 'Unit Converter: Length, Weight, Area', faqs: [
    ['How many square feet are in a guntha?', 'One guntha is 1,089 square feet, and 40 guntha make one acre.'],
    ['How many cm are in a foot?', 'One foot is 30.48 cm.'] ] },
  'number-to-words': { title: 'Number to Words in Rupees (Lakh, Crore)', faqs: [
    ['How do I write 1,25,000 on a cheque?', 'One Lakh Twenty Five Thousand Rupees Only.'],
    ['Why end with "Only"?', 'It shows the amount is complete, so nobody can add more words after it.'] ] },
  'typing-test': { title: 'Typing Test: English, Hindi and Marathi', faqs: [
    ['How is typing speed measured?', 'Five correct characters count as one word. Your speed is the words you type in a minute.'],
    ['What is a good typing speed?', 'Around 40 words a minute is a common average. Government typing tests set their own speed, so check the notice.'],
    ['Can I practise with my own text?', 'Yes. Under Text choose My own text and paste it. You can practise an old exam passage or an article this way.'],
    ['Are my results saved?', 'Your latest and best results are kept in your browser only. Press Clear to remove them.'] ] },
  'encoder-decoder': { title: 'Base64 Encode, Decode and URL Encoder', faqs: [
    ['Is Base64 a way to hide data?', 'No. Anyone can decode it. Use real encryption for secrets.'],
    ['Why do web addresses contain %20?', 'Spaces and some characters are not allowed in addresses, so they are written as codes. %20 is a space.'] ] },
};
