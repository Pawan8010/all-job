/**
 * Help text for every tool page: steps, examples and more questions. The server prints it in the page
 * source and the page shows the same words. It is loaded apart from the main app because it is long.
 * Titles and the first questions are in toolSeo.ts. Keep every line true to what the tool does.
 */
type Pair = [string, string];

export interface ToolHelp {
  steps: Pair[];
  uses: string[];
  faqs: Pair[];
  /** The guide that explains this task. */
  guide?: string;
}

const G = '/guides/how-to-';

export const TOOL_HELP: Record<string, ToolHelp> = {
  // PDF
  'merge-pdf': { guide: `${G}merge-pdf`,
    steps: [['Add your PDFs', 'Choose two or more files, or drop them into the box.'], ['Set the order', 'Move each file up or down until the list matches the order you want to read.'], ['Merge and download', 'Press Merge, then save the single PDF.']],
    uses: ['Join a mark sheet, ID proof and certificate when a form accepts only one file.', 'Put monthly bank statements together for a loan or visa application.', 'Combine the chapters of a project report before printing.'],
    faqs: [['Can I merge a PDF that has a password?', 'Remove the password first with Unlock PDF, then add the file here.'], ['Can I merge only some pages of each file?', 'Merge the full files first, then delete the extra pages with Remove Pages. You can also take out the pages you need with Extract Pages before merging.']] },
  'split-pdf': { guide: `${G}split-pdf`,
    steps: [['Choose a PDF', 'The pages appear as small previews.'], ['Say what to take out', 'Type a range such as 1-3, 7, or choose to save every page separately.'], ['Download', 'Save one new PDF, or a ZIP when there are several files.']],
    uses: ['Send only the signed page of a long agreement.', 'Separate one month from a yearly statement.', 'Break a scanned book into chapters for students.'],
    faqs: [['Does splitting lower the quality?', 'No. The pages are copied exactly as they are.'], ['What is the difference between Split and Extract Pages?', 'Split can make many files at once. Extract Pages makes one new PDF from the pages you pick.']] },
  'compress-pdf': { guide: `${G}compress-pdf`,
    steps: [['Choose a PDF', 'The file is sent over a secure connection.'], ['Pick a level', 'Screen is smallest, eBook is the middle choice and print keeps the most detail.'], ['Compare and download', 'Look at the size before and after, then save the new file.']],
    uses: ['Make a scanned agreement small enough to email.', 'Shrink a photo report before sharing it on WhatsApp.', 'Save space when you keep years of bills and statements.'],
    faqs: [['How long is my file kept on the server?', 'The temporary copy is deleted automatically after a short time, normally 15 minutes. You can also press Delete now.'], ['Can I compress a PDF more than once?', 'You can, but each round lowers the picture quality. Start again from the original and choose a stronger level instead.']] },
  'compress-pdf-to-kb': { guide: `${G}compress-pdf-to-200kb`,
    steps: [['Read the limit in the form', 'Note the largest size allowed and any smallest size.'], ['Choose your PDF and the size', 'Tap 50, 100, 200, 300 or 500 KB, or type your own number.'], ['Compress and check', 'Download the file, open it and read the smallest text before you upload it.']],
    uses: ['Upload a certificate to an exam or job form with a fixed limit.', 'Send KYC papers to a bank website that refuses large files.', 'Attach documents to a government application from your phone.'],
    faqs: [['What if the size I want is not possible?', 'You get the smallest readable version and a message that says so. Remove extra pages or split the PDF, then try again.'], ['Is it better to scan again than to compress more?', 'Often, yes. A grayscale scan at 150 to 200 DPI starts smaller and stays clearer than a colour scan that has been squeezed hard.']] },
  'edit-pdf': { guide: `${G}edit-pdf`,
    steps: [['Open your PDF', 'Use the small page pictures to jump to the right page.'], ['Add what you need', 'Place text, shapes, highlights, drawings or a signature, then change the size and colour.'], ['Download', 'Save the PDF. What you added shows in every PDF reader.']],
    uses: ['Type on a form that has no fillable boxes.', 'Mark corrections on a student’s assignment.', 'Add a missing date or reference number to a letter.'],
    faqs: [['Can I undo a mistake?', 'Yes. The editor has undo and redo for everything you add.'], ['Can I hide private text with a black box?', 'Use Redact PDF for that. A box drawn in an editor only covers the words, and they can still be copied.']] },
  'organize-pdf': { guide: `${G}merge-front-and-back-scans`,
    steps: [['Choose a PDF', 'Every page appears as a small preview.'], ['Arrange the pages', 'Move, turn, copy or delete pages, or add a blank one.'], ['Save', 'Download the PDF in its new order.']],
    uses: ['Fix pages that were scanned in the wrong order.', 'Put the cover letter in front of a resume.', 'Add a blank page so a chapter starts on the right-hand side when printed.'],
    faqs: [['Can I add pages from another PDF?', 'Join the files with Merge PDF first, then arrange all the pages here.'], ['Does this change my original file?', 'No. You download a new PDF and the original stays as it was.']] },
  'rotate-pdf': {
    steps: [['Choose a PDF', 'Look at the previews to find the sideways pages.'], ['Turn the pages', 'Rotate one page or all of them by 90 degrees at a time.'], ['Download', 'The new file opens the right way up everywhere.']],
    uses: ['Fix a phone scan that came out sideways.', 'Turn wide tables so they can be read on screen.', 'Straighten an upside-down certificate before you upload it.'],
    faqs: [['Can I turn a page by a few degrees to straighten it?', 'No, pages turn in steps of 90 degrees. Scan a tilted page again for the best result.'], ['Why does my PDF reader forget the rotation?', 'Many readers turn only the view on your screen. This tool saves the rotation in the file.']] },
  'crop-pdf': {
    steps: [['Choose a PDF', 'Open the file whose edges you want to trim.'], ['Set the margins', 'Enter how much to take off the top, bottom, left and right.'], ['Download', 'Save the PDF with the smaller pages.']],
    uses: ['Remove the black edges left by a scanner.', 'Cut wide margins so text is larger on a phone.', 'Trim a shipping label page before you print it.'],
    faqs: [['Can I crop each page differently?', 'The same trim is used on every page. Split the PDF first if some pages need another crop.'], ['Does cropping make the file smaller?', 'Hardly. The hidden edges stay in the file. Use Compress PDF to reduce the size.']] },
  'extract-pages': { guide: `${G}split-pdf`,
    steps: [['Choose a PDF', 'Open the document that holds the pages you need.'], ['Type the pages', 'Write single pages and ranges, such as 2, 5-8.'], ['Download', 'Save the new PDF with only those pages.']],
    uses: ['Take one certificate out of a long scan.', 'Share two pages of a contract and nothing else.', 'Pull a chapter from a textbook PDF for revision.'],
    faqs: [['Will the pages stay in my order?', 'Check the new file after you download it. Use Organize PDF if you want to change the order.'], ['Do links and text still work?', 'The page itself is copied, so text can still be selected.']] },
  'remove-pages': { guide: `${G}split-pdf`,
    steps: [['Choose a PDF', 'Open the file that has pages you do not want.'], ['Pick the pages', 'Select them, or type their numbers.'], ['Download', 'Save the PDF without those pages.']],
    uses: ['Drop an old cover page before you send a report.', 'Remove advertisement pages from a statement.', 'Cut extra pages so a file fits under an upload limit.'],
    faqs: [['Can I get a deleted page back?', 'Your original file still has it, because this tool makes a new copy.'], ['Can I remove every page?', 'No. A PDF needs at least one page.']] },
  'page-numbers': {
    steps: [['Choose a PDF', 'Use the final version, with every page in its place.'], ['Choose the position', 'Put the numbers at the top or bottom of the page.'], ['Download', 'Save the numbered PDF.']],
    uses: ['Number a project report before spiral binding.', 'Make a long contract easy to discuss by page.', 'Number papers that a court or office wants in order.'],
    faqs: [['Should I number before or after merging?', 'After. Merge the files first so the numbers run from start to end.'], ['Can I remove the numbers later?', 'They become part of the page, so keep a copy of the PDF without numbers.']] },
  'watermark-pdf': {
    steps: [['Choose a PDF', 'Open the file you want to mark.'], ['Write the text', 'Type a word or name and set how faint it should be.'], ['Download', 'Every page now carries your mark.']],
    uses: ['Mark a contract as DRAFT while it is still being discussed.', 'Write the purpose on a copy of an ID, such as “For hotel check-in only”.', 'Put your name on notes you share with a class.'],
    faqs: [['Will the watermark hide my text?', 'Not if you keep it faint. Around 15 to 25 percent is easy to see and easy to read through.'], ['Can I add a watermark to a photo?', 'Yes, with Watermark Image.']] },
  'protect-pdf': { guide: `${G}protect-pdf`,
    steps: [['Choose a PDF', 'It is sent over a secure connection to be encrypted.'], ['Enter a password', 'Choose one that is long and hard to guess, and note it down.'], ['Download and test', 'Open the new file to make sure it asks for the password.']],
    uses: ['Send salary slips or tax papers by email.', 'Share medical reports with a family member.', 'Lock a price offer so only the customer can read it.'],
    faqs: [['How strong is the protection?', 'The file is encrypted with AES-256. Its strength then depends on how hard your password is to guess.'], ['How should I send the password?', 'Use another way, such as a phone call. Do not write it in the same email as the PDF.']] },
  'unlock-pdf': { guide: `${G}protect-pdf`,
    steps: [['Choose the locked PDF', 'Use only files that belong to you or that you may open.'], ['Enter its password', 'Type the password that opens the file today.'], ['Download', 'Save a copy that opens without asking.']],
    uses: ['Print a bank statement at a shop without sharing your password.', 'Upload an e-Aadhaar PDF to a form that refuses locked files.', 'Merge or compress a statement that has a password.'],
    faqs: [['What is the password of my bank statement?', 'Each bank uses its own rule, which it explains in the email that came with the statement. We cannot look it up.'], ['Is my password stored?', 'No. It is used once to open the file and is not kept.']] },
  'redact-pdf': { guide: `${G}protect-pdf`,
    steps: [['Open your PDF', 'Go to the page with private details.'], ['Draw boxes over them', 'Cover names, numbers or signatures completely.'], ['Save and check', 'Download the PDF, then try to select or search for the hidden words.']],
    uses: ['Hide an account number before you share a statement.', 'Cover most digits of an ID number on a copy.', 'Remove names from a document before publishing it.'],
    faqs: [['Why not use a black highlighter in an editor?', 'That only lays a shape over the words. They stay in the file and can be copied out.'], ['Is hidden information removed from the file details too?', 'Check the title and author with PDF Metadata Editor, because those can hold a name.']] },
  'html-to-pdf': {
    steps: [['Paste your HTML', 'Use the code of the page, invoice or report.'], ['Check the preview', 'Change the code until it looks right.'], ['Save as PDF', 'Download the finished document.']],
    uses: ['Turn an email template into a PDF for approval.', 'Save an invoice made by your own software.', 'Hand in web design homework as a document.'],
    faqs: [['Will my CSS work?', 'Styles written inside the HTML are used. Files linked from another website may not load.'], ['Does JavaScript run?', 'The preview is kept in a closed frame for safety, so do not rely on scripts to draw your page.']] },
  'compare-pdf': {
    steps: [['Add the old version', 'Choose the first PDF.'], ['Add the new version', 'Choose the PDF that may have changed.'], ['Read the differences', 'Added, removed and edited lines are marked side by side.']],
    uses: ['See what changed in a contract before you sign it.', 'Check a new version of a policy or syllabus.', 'Confirm that only the agreed lines were edited.'],
    faqs: [['Are changed pictures or colours shown?', 'No. Only the text is compared, so look at pictures yourself.'], ['Why are many lines marked when little changed?', 'If a new line moves the text, the lines after it can break in other places. Compare the meaning, not only the count.']] },
  'grayscale-pdf': { guide: `${G}compress-pdf-to-200kb`,
    steps: [['Choose a colour PDF', 'Open the file you want to print or upload.'], ['Convert it', 'Colours become shades of grey.'], ['Check and download', 'Make sure stamps and light text are still clear.']],
    uses: ['Avoid colour charges at a print shop.', 'Prepare a scan for a form that asks for black and white.', 'Make a colour scan smaller before you compress it.'],
    faqs: [['Is grayscale the same as black and white?', 'Nearly. Grayscale keeps many shades of grey, which is better for photos and stamps than pure black and white.'], ['Does it reduce the file size?', 'It can for colour scans. For an exact limit, use Compress PDF to KB after this.']] },
  'flatten-pdf': {
    steps: [['Choose a PDF', 'Use a filled form or a page with notes.'], ['Choose how to flatten', 'Lock only the form fields, or the whole look of the page.'], ['Download', 'Save the version that can no longer be edited as fields.']],
    uses: ['Lock your answers before you email a form.', 'Make comments visible to someone who uses an old PDF reader.', 'Stop a printer from leaving out form answers.'],
    faqs: [['Can I edit the form again later?', 'Not in the flattened copy. Keep the original if you may need changes.'], ['Is flattening the same as a password?', 'No. Anyone can still open the file. Use Protect PDF to limit who can read it.']] },
  'pdf-metadata': {
    steps: [['Choose a PDF', 'Its title, author and keywords are shown.'], ['Edit or clear them', 'Write new details, or remove them all.'], ['Download', 'Save the cleaned PDF.']],
    uses: ['Remove your name before you publish a document.', 'Fix a wrong title that shows in the browser tab.', 'Add keywords so a report is easier to find.'],
    faqs: [['Why does my PDF show a strange title?', 'Programs often save an old file name as the title. Change it here and the tab shows the new one.'], ['Does this change the pages?', 'No. Only the hidden details are changed.']] },
  'ai-ask-pdf': {
    steps: [['Add a document', 'Choose a PDF or paste its text.'], ['Ask a clear question', 'For example: “What is the notice period?”'], ['Check the quote', 'Find the quoted words in the document before you rely on the answer.']],
    uses: ['Find the lock-in period in a rent agreement.', 'Ask what a policy covers without reading 40 pages.', 'Prepare for an exam by asking about your notes.'],
    faqs: [['What if the answer is not in the document?', 'The AI is told to say so. If an answer has no quote, treat it with care.'], ['Can it read a scanned PDF?', 'Only if the scan has text. Run it through OCR PDF first.']] },
  'resize-pdf': {
    steps: [['Choose a PDF', 'Open the file whose page size is wrong.'], ['Pick a paper size', 'Choose A4, A3, A5, Letter, Legal or type a size in mm.'], ['Download', 'Save the PDF, with a margin if you want one.']],
    uses: ['Turn US Letter pages into A4 before printing in India.', 'Make mixed page sizes the same in one file.', 'Shrink A3 drawings to A4.'],
    faqs: [['Does this reduce the file size in KB?', 'No, it changes the paper size. Use Compress PDF to KB for a smaller file.'], ['Will anything be cut off?', 'The page is scaled to fit the new paper, so the content stays on it.']] },
  'pages-per-sheet': {
    steps: [['Choose a PDF', 'Slides and notes work best.'], ['Choose how many pages', 'Put 2, 4, 6 or 9 on each sheet.'], ['Download and print', 'Print the new PDF at normal size.']],
    uses: ['Print lecture slides on fewer sheets.', 'Make a small booklet of notes for revision.', 'Put both sides of an ID card on one page.'],
    faqs: [['How many pages can I still read?', 'Two or four suit normal text. Six and nine suit slides with large letters.'], ['Why not use the printer’s own setting?', 'You can, but a shop’s printer may not offer it. A ready PDF prints the same everywhere.']] },
  'extract-images-from-pdf': {
    steps: [['Choose a PDF', 'The pictures stored in the file are found.'], ['Look through them', 'See which ones you need.'], ['Download', 'Save single PNG files, or all of them in a ZIP.']],
    uses: ['Get product photos out of a catalogue.', 'Reuse a chart picture in your slides.', 'Save family photos that were sent as a PDF.'],
    faqs: [['Are the pictures full size?', 'You get them as they are stored in the PDF. If the PDF was compressed, they may be smaller than the originals.'], ['May I use any picture I find?', 'Not always. Ask the owner if the picture is not yours.']] },
  'fill-pdf-form': {
    steps: [['Choose the form', 'Its boxes, ticks and lists are shown.'], ['Fill it in', 'Type your answers and check the spelling of names.'], ['Lock and download', 'Lock the answers if the form is final, then save it.']],
    uses: ['Complete a bank or insurance form without printing it.', 'Fill a school admission form neatly.', 'Keep a form you fill every month and change only the dates.'],
    faqs: [['Can I save a half-filled form?', 'Yes. Download it without locking the answers, then open it here again later.'], ['How do I sign the form?', 'Download it, then use Sign PDF to place your signature.']] },
  'repair-pdf': {
    steps: [['Choose the damaged file', 'Use the original, not a copy that was changed by another tool.'], ['Repair it', 'The tool rebuilds the file’s index and recovers the pages it can read.'], ['Check every page', 'Compare the page count with what you expected.']],
    uses: ['Open a PDF from a download that stopped early.', 'Recover a file copied from a failing USB drive.', 'Fix a PDF that one program opens and another refuses.'],
    faqs: [['Nothing was recovered. What now?', 'Ask the sender for the file again or download it once more. Missing data cannot be created.'], ['Can it open a PDF with a forgotten password?', 'No. A locked PDF is not damaged, and it needs its password.']] },
  'header-footer-pdf': {
    steps: [['Choose a PDF', 'Use the final version of your document.'], ['Write the header and footer', 'Type in English, Hindi or Marathi. Use {page} and {pages} for the page count.'], ['Download', 'Save the PDF with the text on every page.']],
    uses: ['Put a company name and date on each page of a report.', 'Add a Marathi heading to school papers.', 'Show “Page 3 of 12” on legal papers.'],
    faqs: [['Is Hindi and Marathi text shown correctly?', 'Yes. Joined letters and vowel signs are supported.'], ['Will the header cover my text?', 'It is placed in the margin. If your page has almost no margin, add some with Resize PDF first.']] },
  'remove-blank-pages': { guide: `${G}merge-front-and-back-scans`,
    steps: [['Choose a scanned PDF', 'Every page is checked for marks.'], ['Look at the ticked pages', 'Untick any page you want to keep.'], ['Remove and download', 'Save the PDF without the empty pages.']],
    uses: ['Clean up a pile scanned on both sides.', 'Save paper before printing a long scan.', 'Make a file smaller for an upload.'],
    faqs: [['Why is an empty page not ticked?', 'Shadows, dirt or text showing through the paper can look like marks. Tick it yourself.'], ['Can I use it for PDFs that are not scans?', 'Yes. Empty pages in any PDF are found in the same way.']] },
  'mix-pdf': { guide: `${G}merge-front-and-back-scans`,
    steps: [['Add the front sides', 'Choose the PDF with the odd pages first.'], ['Add the back sides', 'Tick “Reverse the second file” if the backs were scanned last page first.'], ['Mix and check', 'Look at the first few pages to confirm the order.']],
    uses: ['Put a two-sided scan in order.', 'Place a translation after each original page.', 'Alternate question and answer pages.'],
    faqs: [['What if one file has more pages?', 'The extra pages come at the end. If you expected equal files, a sheet was probably missed.'], ['Is this the same as Merge PDF?', 'No. Merge adds whole files one after the other. Mix takes one page from each in turn.']] },
  // Word and writing
  'word-editor': { guide: `${G}convert-word-to-pdf`,
    steps: [['Start or open a file', 'Begin with a blank page or template, or open a .docx file.'], ['Write and format', 'Add headings, lists and tables.'], ['Save', 'Download the document as .docx.']],
    uses: ['Write an application letter on a shared computer.', 'Correct a Word file on a laptop without Microsoft Office.', 'Prepare notes at a cyber cafe without signing in.'],
    faqs: [['Is my draft saved if I close the tab?', 'Your draft is kept in this browser. Download the file as well, and clear the draft on a shared computer.'], ['Can I type in Marathi or Hindi?', 'Yes. Switch on a Hindi or Marathi keyboard on your device.']] },
  'pdf-to-word': { guide: `${G}convert-pdf-to-word`,
    steps: [['Choose a PDF with real text', 'Try to select a word in the PDF. If you can, it will convert well.'], ['Convert it', 'The file is sent over a secure connection and changed to .docx.'], ['Open and tidy up', 'Check headings, tables and line breaks in Word or our Word Editor.']],
    uses: ['Edit an old resume when you only have the PDF.', 'Reuse text from a notice without typing it again.', 'Change the dates in a letter format.'],
    faqs: [['Why does the layout look different?', 'A PDF stores where letters sit, not paragraphs. Columns and complex tables may need small corrections.'], ['Will a Marathi or Hindi PDF convert correctly?', 'It works when the PDF uses Unicode text. Older fonts such as Kruti Dev can turn into wrong letters.']] },
  'word-to-pdf': { guide: `${G}convert-word-to-pdf`,
    steps: [['Finish your document', 'Accept changes and remove comments first.'], ['Choose the .docx file', 'It is sent over a secure connection and converted.'], ['Check the PDF', 'Look at page breaks and tables before you send it.']],
    uses: ['Send a resume that looks the same on every phone.', 'Submit an assignment in the format a college asks for.', 'Share a quotation that is harder to change by accident.'],
    faqs: [['How do I keep my fonts?', 'Common fonts work best. A rare font may be replaced by a similar one.'], ['Can I add a password?', 'Yes. Convert the file, then use Protect PDF.']] },
  'word-to-text': {
    steps: [['Choose a .docx file', 'It is read on your device.'], ['Check the text', 'Formatting and pictures are left out.'], ['Copy or download', 'Use the plain text wherever you need it.']],
    uses: ['Paste an article into a website without strange formatting.', 'Count the words of a story.', 'Move text into a program that accepts only .txt.'],
    faqs: [['Are tables kept?', 'The words in them are kept, but not the lines and columns.'], ['Will Hindi and Marathi text survive?', 'Yes, if the document uses Unicode. Text in older fonts may look wrong.']] },
  'text-to-word': {
    steps: [['Paste your text', 'Use notes, a draft or a copied message.'], ['Add a title', 'It appears at the top of the document.'], ['Download', 'Save the .docx file and open it in any word processor.']],
    uses: ['Turn phone notes into a document for the office.', 'Make a Word file when a form refuses plain text.', 'Start a report from copied points.'],
    faqs: [['Are line breaks kept?', 'Yes. Your paragraphs stay separate.'], ['Can I add pictures?', 'Not here. Open the file in Word Editor or Microsoft Word to add them.']] },
  'markdown-to-pdf': {
    steps: [['Write or paste Markdown', 'Use # for headings and - for lists.'], ['Look at the preview', 'Check lists, quotes and code blocks.'], ['Save as PDF', 'Download the formatted document.']],
    uses: ['Share a README with someone who does not use GitHub.', 'Print study notes written in a Markdown app.', 'Hand in a technical report with code.'],
    faqs: [['How do I make a checklist?', 'Write - [ ] for an open item and - [x] for a finished one.'], ['How do I show code?', 'Put three backticks on the line before and after it.']] },
  'resume-builder': {
    steps: [['Enter your details', 'Start with your name, contact details and the work you want.'], ['Add experience and skills', 'Put the newest job first and begin each point with an action.'], ['Check and download', 'Read the preview once more, then save the PDF.']],
    uses: ['Make a first resume for campus placement.', 'Update your CV before a walk-in interview.', 'Write a shorter version for one special job.'],
    faqs: [['What should a fresher write under experience?', 'Internships, college projects, part-time work and volunteering all count. Say what you did and what came out of it.'], ['Should I add a photo or my date of birth?', 'Only if the employer asks. Many companies prefer a resume without them.']] },
  'word-counter': {
    steps: [['Paste or type your text', 'The numbers change at once.'], ['Read the counts', 'See words, characters, sentences and reading time.'], ['Edit to fit', 'Shorten or add until you reach the limit.']],
    uses: ['Keep an essay within its word limit.', 'Fit a title or description into a fixed number of characters.', 'Estimate how long a speech will take.'],
    faqs: [['Are spaces counted as characters?', 'The counter shows both numbers, with and without spaces. Many forms count the spaces too.'], ['How many words is a five-minute speech?', 'About 600 to 700 at a calm speaking speed.']] },
  'ai-writer': {
    steps: [['Paste your text', 'Use a message, email or essay.'], ['Choose a style', 'Proofread only, or make it professional, friendly, formal, shorter or simpler.'], ['Compare and copy', 'Read the new text and keep what sounds like you.']],
    uses: ['Correct an English email before you send it to a client.', 'Shorten a long complaint to the main points.', 'Make a leave request sound polite.'],
    faqs: [['Can I add my own instruction?', 'Yes. Write it in the notes box, for example “keep it under 80 words”.'], ['Is it fine for schoolwork?', 'Follow your teacher’s rules. Using it to fix grammar is often allowed, but handing in AI writing as your own may not be.']] },
  'ai-resume-coach': {
    steps: [['Paste your resume', 'Leave out your address and ID numbers.'], ['Add the job', 'Write the role and paste the job description for better advice.'], ['Choose the help you need', 'Get a review, stronger points, a summary or a cover letter.']],
    uses: ['Find out which skills from a job advert are missing in your resume.', 'Turn plain duties into clear results.', 'Write a first draft of a cover letter.'],
    faqs: [['Why are there [X] marks in the result?', 'They show where a real number would help. Fill them in yourself, or remove them.'], ['Does it promise an interview?', 'No. It gives suggestions. The employer decides.']] },
  'case-converter': {
    steps: [['Paste your text', 'Any length of plain text works.'], ['Choose a style', 'Pick UPPERCASE, lowercase, Title Case or a code style.'], ['Copy the result', 'Use it in your document or form.']],
    uses: ['Fix a paragraph typed with Caps Lock on.', 'Write your name in capitals for a form.', 'Change a heading into a file or variable name.'],
    faqs: [['Can I change the case of Hindi or Marathi text?', 'These scripts have no capital letters, so that text stays the same.'], ['What does removing duplicates do?', 'It keeps the first copy of each repeated line in a list.']] },
  'text-diff-checker': {
    steps: [['Paste the old text', 'Put it in the first box.'], ['Paste the new text', 'Put it in the second box.'], ['Read the marks', 'Added and removed lines are shown in different colours.']],
    uses: ['See what an editor changed in your article.', 'Compare two versions of a clause.', 'Find the changed line in a settings file.'],
    faqs: [['Can it compare two PDFs?', 'Use Compare PDF, which takes the text out for you.'], ['Do spaces count as a change?', 'An extra space makes a line different, so it can be marked even if the words are equal.']] },
  // Excel and data
  'excel-to-pdf': {
    steps: [['Prepare the sheet', 'Hide columns you do not need and check the print area.'], ['Choose the file', 'It is sent over a secure connection and converted.'], ['Check the pages', 'Make sure no column was cut off.']],
    uses: ['Send a price list that nobody can change by accident.', 'Attach accounts to an email for your CA.', 'Print a class timetable at a shop.'],
    faqs: [['Are all the sheets included?', 'Sheets with content become pages. Delete or hide the ones you do not want before you convert.'], ['Are formulas kept?', 'The PDF shows the results, not the formulas.']] },
  'csv-to-excel': {
    steps: [['Choose a CSV file', 'It is read on your device.'], ['Check the columns', 'Make sure dates and long numbers look right.'], ['Download', 'Save the .xlsx workbook.']],
    uses: ['Open a bank or UPI export in Excel.', 'Clean up a contact list from your phone.', 'Share survey answers in a familiar format.'],
    faqs: [['Why did a zero at the start disappear?', 'Spreadsheets can treat a code such as 00123 as a number. Check phone numbers and PIN codes after converting.'], ['My text looks broken. Why?', 'The CSV was probably not saved as UTF-8. Export it again with UTF-8 selected.']] },
  'excel-to-csv': {
    steps: [['Choose an Excel file', 'XLSX and XLS files work.'], ['Pick the sheet', 'A CSV can hold only one.'], ['Download', 'Save the CSV and use it in another program.']],
    uses: ['Import products into an online shop.', 'Load contacts into an email or SMS service.', 'Prepare data for a program that reads only CSV.'],
    faqs: [['Are formulas saved?', 'No. The CSV holds the values you see.'], ['Why does Excel show strange letters when I open the CSV?', 'Use Data, then From Text/CSV in Excel, and choose UTF-8.']] },
  'pdf-to-excel': {
    steps: [['Choose a PDF with a table', 'Text you can select gives the best result.'], ['Convert it', 'Rows and columns are found and placed in cells.'], ['Check the numbers', 'Compare the totals with the PDF.']],
    uses: ['Move a bank statement into Excel for accounts.', 'Work with a price list a supplier sent as a PDF.', 'Sort exam results by marks.'],
    faqs: [['Why are two columns joined?', 'There was too little space between them in the PDF. Split the column in Excel with Text to Columns.'], ['Can I add up the amounts at once?', 'Check first that they are numbers. Commas or currency signs can turn them into text.']] },
  'spreadsheet-viewer': {
    steps: [['Choose a file', 'XLSX, XLS and CSV files open in your browser.'], ['Move between sheets', 'Pick the sheet you want to read.'], ['Find what you need', 'Scroll through the rows and columns.']],
    uses: ['Look at an Excel file on a phone without an app.', 'Check an attachment before you download other software.', 'Read a large CSV without changing it.'],
    faqs: [['Can I edit the cells?', 'No, this is for reading. Nothing in your file is changed.'], ['Are charts shown?', 'The viewer shows the data in the cells. Open the file in Excel for charts.']] },
  'invoice-generator': { guide: `${G}calculate-gst`,
    steps: [['Enter both parties', 'Write your details and your customer’s name and address.'], ['Add the items', 'Enter quantity, price, tax and any discount. The total is worked out for you.'], ['Download the PDF', 'Check the number and date, then send it.']],
    uses: ['Bill a client for freelance work.', 'Give a proper bill for a small home business.', 'Send an invoice in another currency.'],
    faqs: [['How should I number invoices?', 'Use numbers that follow each other, such as 2026-001 and 2026-002, and never use one twice.'], ['Is this enough for a GST invoice?', 'Check the GST rules for your business. You may need GSTINs, HSN or SAC codes and the place of supply.']] },
  'json-formatter': {
    steps: [['Paste your JSON', 'Use an API answer or a settings file.'], ['Format or check it', 'See it with clear spacing, or find the error.'], ['Copy the result', 'Use the neat or the minified version.']],
    uses: ['Read an API answer that came on one line.', 'Find the missing comma in a settings file.', 'Sort keys so two files are easy to compare.'],
    faqs: [['Can JSON have comments?', 'No. Standard JSON does not allow them, so remove them first.'], ['Is it safe to paste API keys?', 'The text stays in your browser, but it is still a good habit to remove keys and passwords first.']] },
  'emi-calculator': {
    steps: [['Enter the loan', 'Type the amount, the yearly interest rate and the time.'], ['Read the result', 'See the monthly EMI and the total interest.'], ['Compare', 'Change the years or the rate and save the yearly table as CSV.']],
    uses: ['Check whether a home loan fits your salary.', 'Compare a five-year and a seven-year car loan.', 'See how much interest a phone on EMI really costs.'],
    faqs: [['Why does my bank’s EMI differ a little?', 'Banks may round differently, add fees or count the first month in another way.'], ['How much EMI can I afford?', 'Many lenders like all EMIs together to stay below about 40 to 50 percent of take-home pay. Your own costs matter more than any rule.']] },
  'percentage-calculator': {
    steps: [['Choose the question', 'For example X% of Y, or an increase.'], ['Enter the numbers', 'The answer appears at once.'], ['Check it', 'Make sure you divided by the right total.']],
    uses: ['Find your percentage from exam marks.', 'Work out a salary rise.', 'See how much a price fell in a sale.'],
    faqs: [['What is the difference between percent and percentage points?', 'A rate that goes from 5% to 6% rises by one percentage point, but by 20 percent.'], ['How do I find the original price before a discount?', 'Divide the sale price by 1 minus the discount. ₹800 after 20% off was ₹800 ÷ 0.8 = ₹1,000.']] },
  // Slides
  'powerpoint-to-pdf': {
    steps: [['Choose a .pptx file', 'It is sent over a secure connection and converted.'], ['Check the slides', 'Each slide is now one page.'], ['Download and share', 'Send the PDF or print it.']],
    uses: ['Submit a seminar presentation to college.', 'Share slides with people who have no PowerPoint.', 'Print a deck as handouts.'],
    faqs: [['What happens to videos?', 'A PDF cannot play them here. Only a still picture may be shown.'], ['How do I print four slides on a page?', 'Convert the file, then use Pages per Sheet.']] },
  'pdf-to-powerpoint': {
    steps: [['Choose a PDF', 'Wide pages suit slides best.'], ['Convert it', 'Each page becomes a 16:9 slide.'], ['Edit', 'Open the .pptx file and adjust text boxes where needed.']],
    uses: ['Reuse slides when the original file is lost.', 'Present a report page by page.', 'Add your own notes to a shared PDF deck.'],
    faqs: [['Why are there white areas beside the page?', 'An upright A4 page is narrower than a 16:9 slide, so space is left at the sides.'], ['Can a scanned PDF become editable slides?', 'Run OCR PDF first. Without text, a slide can only show a picture.']] },
  'slide-preview': {
    steps: [['Choose a PDF deck', 'It opens on your device.'], ['Move through the slides', 'Go forward and back one page at a time.'], ['Note what to fix', 'Look for small text and missing pictures.']],
    uses: ['Practise before a seminar.', 'Check that an exported deck looks right.', 'Show slides on a computer without PowerPoint.'],
    faqs: [['Is the file changed?', 'No. It is only shown.'], ['What text size works on a projector?', 'Keep it at 24 points or more so the last row can read it.']] },
  // Images
  'pdf-to-jpg': {
    steps: [['Choose a PDF', 'The pages are drawn in your browser.'], ['Pick the quality', 'Higher quality is sharper but larger.'], ['Download', 'Save the pictures you need.']],
    uses: ['Upload a certificate to a form that accepts only JPG.', 'Share one page on WhatsApp as a picture.', 'Put a PDF page in a presentation.'],
    faqs: [['How do I make the JPG small enough for a form?', 'Use Compress Image to KB on the picture you downloaded.'], ['Can I copy text from the JPG?', 'No, it is a picture. Use PDF to Text if you need the words.']] },
  'pdf-to-png': {
    steps: [['Choose a PDF', 'The pages are drawn in your browser.'], ['Pick the pages', 'Convert all of them or only a range.'], ['Download', 'Save the PNG files.']],
    uses: ['Use a chart from a report without blurred edges.', 'Show a form in a help article.', 'Save a drawing with thin lines.'],
    faqs: [['Why are the PNG files large?', 'PNG keeps every detail. Choose PDF to JPG if size matters more.'], ['Will the background be transparent?', 'No. A PDF page is drawn on white.']] },
  'jpg-to-pdf': { guide: `${G}convert-images-to-pdf`,
    steps: [['Add your JPG photos', 'Choose one or many.'], ['Arrange them', 'Set the order, the page size and the margins.'], ['Create the PDF', 'Download one file with a picture on each page.']],
    uses: ['Send photos of a mark sheet as one document.', 'Hand in homework written on paper.', 'Keep bills and receipts together.'],
    faqs: [['How do I take a clear photo of a document?', 'Use daylight, hold the phone flat above the page and keep your shadow away. Crop the edges before you make the PDF.'], ['Can I add a page later?', 'Make a PDF of the new photo, then join both files with Merge PDF.']] },
  'png-to-pdf': { guide: `${G}convert-images-to-pdf`,
    steps: [['Add your PNG files', 'Screenshots and drawings work well.'], ['Put them in order', 'Choose the page size too.'], ['Create the PDF', 'Download the finished document.']],
    uses: ['Keep payment screenshots as proof in one file.', 'Send app screens to a developer.', 'Print a set of drawings.'],
    faqs: [['What happens to transparent areas?', 'They show as the white page behind the picture.'], ['Why is my PDF so large?', 'PNG files keep full quality. Use Compress PDF afterwards, or change the pictures to JPG first.']] },
  'images-to-pdf': { guide: `${G}convert-images-to-pdf`,
    steps: [['Add your pictures', 'JPG, PNG and WebP can be mixed.'], ['Choose the layout', 'Set the order, page size, direction and margins.'], ['Create the PDF', 'Save one file with every picture.']],
    uses: ['Put both sides of an ID card in one file.', 'Collect receipts for an expense claim.', 'Make a simple photo portfolio.'],
    faqs: [['Can I add iPhone HEIC photos?', 'Change them with HEIC to JPG first, then add them here.'], ['Are my photos uploaded?', 'No. The PDF is made inside your browser.']] },
  'compress-image-to-kb': {
    steps: [['Check the form’s rules', 'Note the KB limit and the size in pixels, if there is one.'], ['Choose the photo and the KB', 'Pick 20, 50, 100 or 200 KB, or enter your own number.'], ['Download and upload', 'Make sure the face or signature is still clear.']],
    uses: ['Prepare a photo and signature for an exam form.', 'Upload an ID picture to a bank website.', 'Meet the photo limit of a job portal.'],
    faqs: [['The form asks for a size in pixels as well. What do I do?', 'Use Image Resizer first and set the pixels. Then bring the result under the KB limit here.'], ['Why is my PNG still too large?', 'PNG cannot be squeezed like a photo. Save it as JPG.']] },
  'image-compressor': {
    steps: [['Choose a picture', 'JPG, PNG and WebP files work.'], ['Set the quality', 'Or enter a size in KB.'], ['Compare and download', 'Look at the preview and the space you save.']],
    uses: ['Make a website load faster.', 'Send photos on a slow connection.', 'Free up space on a phone.'],
    faqs: [['Is the size in pixels changed?', 'Use Image Resizer if you want fewer pixels. Compressing mostly lowers the detail, not the width.'], ['Is the location saved in my photo removed?', 'The picture is drawn again when it is saved, which normally leaves such details behind. Check the file if this matters to you.']] },
  'image-resizer': {
    steps: [['Choose a picture', 'Its present size is shown.'], ['Enter the new size', 'Use pixels, cm, mm, inches or percent.'], ['Download', 'Add a KB limit first if your form has one.']],
    uses: ['Make a photo exactly 200 × 230 pixels for a form.', 'Prepare a picture of 3.5 × 4.5 cm for printing.', 'Reduce a camera photo for a blog.'],
    faqs: [['What does DPI mean?', 'It says how many pixels are printed on each inch. 300 is good for photos, and screens ignore it.'], ['Why does my photo look stretched?', 'The shape was changed. Keep the aspect lock on, or crop the photo to the right shape first.']] },
  'bulk-image-resizer': {
    steps: [['Add up to 50 pictures', 'Different sizes and types can be mixed.'], ['Set one size', 'Choose percent, pixels, cm or inches, and how to fit the picture.'], ['Download', 'Save them one by one or as a ZIP.']],
    uses: ['Prepare product photos for an online shop.', 'Shrink a wedding album before sharing it.', 'Give all pictures in a report the same width.'],
    faqs: [['Can I change the format too?', 'Yes. Save everything as JPG, PNG, GIF or WebP.'], ['Why is it slow on my phone?', 'Large photos use a lot of memory. Do 10 to 15 at a time on an older phone.']] },
  'crop-image': {
    steps: [['Choose a picture', 'It opens with a crop box.'], ['Move the box', 'Drag it, or choose a fixed shape.'], ['Download', 'Save the part inside the box.']],
    uses: ['Cut a signature out of a photo of a page.', 'Make a square profile picture.', 'Remove other people from the edge of a photo.'],
    faqs: [['Can I crop a circle?', 'Crop a square. Most apps then show it as a circle by themselves.'], ['Will a cropped photo be big enough to print?', 'Check the pixels. A 4 × 6 inch print looks good from about 1200 × 1800.']] },
  'rotate-flip-image': {
    steps: [['Choose a picture', 'It appears in the preview.'], ['Turn, flip or adjust', 'Change direction, brightness, contrast or colour.'], ['Download', 'Save the new version.']],
    uses: ['Turn a sideways phone photo.', 'Brighten a dark picture of a document.', 'Make a photo black and white for a newsletter.'],
    faqs: [['Why does my photo turn again on another device?', 'Some phones only store a note that says how to turn it. Saving it here turns the picture itself.'], ['How do I make a document photo easier to read?', 'Raise the contrast and brightness a little, then set it to black and white.']] },
  'watermark-image': {
    steps: [['Choose a photo', 'It stays on your device.'], ['Write your text', 'Set the colour, angle, place and strength.'], ['Download', 'Save the marked copy and keep the original.']],
    uses: ['Put your shop name on product photos.', 'Write “For KYC only” on a picture of an ID.', 'Mark sample photos before a client pays.'],
    faqs: [['How strong should the text be?', 'Start near 40 to 50 percent. It should be easy to see without hiding the photo.'], ['Can I write in Hindi or Marathi?', 'Yes. Type it with the keyboard on your device.']] },
  'passport-photo-maker': {
    steps: [['Take a good photo', 'Face the camera in even light, with a plain wall behind you.'], ['Choose the country', 'The size is set for you. Move and zoom until the face fits.'], ['Save or print', 'Download one photo, or a 4×6 inch sheet with several.']],
    uses: ['Make ID photos for a college or job form.', 'Prepare a visa photo at home.', 'Print spare passport-size photos cheaply.'],
    faqs: [['Can I wear glasses?', 'Many countries ask you to take them off. Read the official photo rules before you take the picture.'], ['Does the tool remove the background?', 'It fills empty space with a colour, but it does not cut you out of a busy background. Stand in front of a plain wall.']] },
  'image-to-base64': {
    steps: [['Choose a picture', 'Small icons work best.'], ['Choose the output', 'Pick a data URI, plain Base64, HTML or CSS.'], ['Copy the code', 'Paste it into your file.']],
    uses: ['Put a logo inside an HTML email.', 'Keep a small icon in a CSS file.', 'Send a picture in an API test.'],
    faqs: [['How do I turn Base64 back into a picture?', 'Paste the full data URI into the address bar of your browser, then save the picture.'], ['Is there a good size limit?', 'Stay below about 10 KB. Larger code slows the page down.']] },
  'jpg-to-png': { 
    steps: [['Choose a JPG', 'It opens on your device.'], ['Check the preview', 'Change the size if you need to.'], ['Download', 'Save the PNG file.']],
    uses: ['Edit a picture many times without losing more quality.', 'Upload to a program that accepts only PNG.', 'Add text to a screenshot and keep it sharp.'],
    faqs: [['Why is the PNG larger?', 'PNG keeps every pixel exactly, so photos take much more space.'], ['Can I change it back to JPG?', 'Yes, with PNG to JPG.']] },
  'png-to-jpg': {
    steps: [['Choose a PNG', 'It opens on your device.'], ['Set the background and quality', 'Pick the colour for transparent parts.'], ['Download', 'Add a KB limit if a form asks for one.']],
    uses: ['Upload a screenshot to a form that wants JPG.', 'Make a large PNG photo easier to send.', 'Put a white background behind a logo.'],
    faqs: [['Why do letters look a little blurred?', 'JPG is made for photos. Raise the quality, or keep PNG for text.'], ['Is renaming the file enough?', 'No. Changing .png to .jpg does not convert the picture.']] },
  'webp-converter': {
    steps: [['Choose a picture', 'WebP, JPG and PNG files work.'], ['Pick the new format', 'Set the quality or a size in KB.'], ['Download', 'Save the converted file.']],
    uses: ['Open a picture saved from a website in an older app.', 'Prepare lighter pictures for your own website.', 'Upload a WebP photo to a form that wants JPG.'],
    faqs: [['Why do websites save pictures as WebP?', 'The files are smaller, so pages load faster.'], ['Are moving WebP pictures supported?', 'Only a still picture is saved.']] },
  'qr-code-generator': {
    steps: [['Choose the type', 'Use a link, Wi-Fi details or plain text.'], ['Enter the details', 'Check every letter, because the code cannot be changed later.'], ['Download and test', 'Scan it with your own phone before you print it.']],
    uses: ['Put a menu link on restaurant tables.', 'Let guests join your Wi-Fi without typing.', 'Add a map link to a wedding card.'],
    faqs: [['How large should I print it?', 'At least 2 × 2 cm for something held in the hand. For a poster, make it about one tenth of the distance people stand away.'], ['PNG or SVG?', 'Use SVG for large prints, because it stays sharp. PNG suits chats and documents.']] },
  'heic-to-jpg': { guide: `${G}convert-heic-to-jpg`,
    steps: [['Choose your HEIC photos', 'Add up to 30 at once.'], ['Wait a moment', 'They are converted on your device.'], ['Download', 'Save single photos or one ZIP.']],
    uses: ['Open iPhone photos on a Windows computer.', 'Upload an iPhone picture to a form.', 'Send photos to a print shop.'],
    faqs: [['Should I choose JPG or PNG?', 'JPG for sharing and forms. PNG only when you plan to edit the picture a lot.'], ['Is the photo turned the right way?', 'Look at the result. If it is sideways, use Rotate, Flip & Filters.']] },
  'svg-to-png': {
    steps: [['Choose an SVG', 'It is drawn in your browser.'], ['Enter the width', 'Pick a transparent, white or black background.'], ['Download', 'Save the PNG.']],
    uses: ['Use a logo in Word or PowerPoint.', 'Upload an icon to a site that refuses SVG.', 'Make a large, sharp picture for a banner.'],
    faqs: [['Why does the text look different?', 'The SVG uses a font your device does not have. Ask the designer to change the text to shapes.'], ['Can PNG be turned back into SVG?', 'Not with this tool. A PNG holds dots, not shapes.']] },
  'image-color-picker': {
    steps: [['Choose a picture', 'It stays on your device.'], ['Tap a colour', 'Its HEX, RGB and HSL codes appear.'], ['Copy the code', 'Paste it into your design or website.']],
    uses: ['Match a wall paint to a photo.', 'Copy the exact colour of a brand logo.', 'Build a colour set from a picture you like.'],
    faqs: [['What is a HEX code?', 'A short code for a colour, such as #FF0000 for pure red.'], ['Why does the colour look different in print?', 'Screens mix light and printers mix ink. Ask the print shop for a test.']] },
  'gif-memes': {
    steps: [['Look for a template', 'Search for a word such as exam or Monday.'], ['Pick one', 'It opens in the meme maker.'], ['Add your words', 'Download the picture and share it.']],
    uses: ['Find an idea for a group chat.', 'Start a meme about exams or office life.', 'Go to the GIF and video makers from one page.'],
    faqs: [['Can I share the memes anywhere?', 'Yes, for templates drawn by us and your own words. Respect other people’s photos.'], ['Why do some searches show few results?', 'Our own templates are a small set. Try a simple word such as happy, work or money.']] },
  'meme-generator': {
    steps: [['Pick a template or photo', 'Photos stay on your device.'], ['Write your text', 'Use English, Hindi or Marathi and choose the text size.'], ['Download', 'Save the picture without any watermark.']],
    uses: ['Make a joke for a college group.', 'Create a light post for a shop’s page.', 'Turn a family photo into a birthday meme.'],
    faqs: [['How do I keep a meme easy to read?', 'Use few words, about six to eight on each line, and large text.'], ['May I use a photo of a friend?', 'Ask first. Do not use pictures to shame someone or to make up something they said.']] },
  'gif-maker': {
    steps: [['Add your pictures', 'Choose 2 to 60.'], ['Set the speed and size', 'Put them in order too.'], ['Create the GIF', 'Check the preview and download it.']],
    uses: ['Show the steps of a recipe.', 'Turn burst photos into a moving picture.', 'Make a small product slideshow.'],
    faqs: [['Do all pictures need the same size?', 'It looks best when they do. Use Bulk Image Resizer first.'], ['Why do colours look rough?', 'A GIF can hold only 256 colours in each picture.']] },
  'video-to-gif': {
    steps: [['Choose a video', 'It stays on your device.'], ['Pick the part', 'Set the start and up to 15 seconds.'], ['Create the GIF', 'Lower the width if the file is too large.']],
    uses: ['Show how a button works in an app.', 'Share a funny moment in a chat.', 'Add a short demo to a README.'],
    faqs: [['Which videos work?', 'Videos your browser can play, such as most MP4 files. Some phone videos need to be changed to MP4 (H.264) first.'], ['What width should I use?', 'Around 320 to 480 pixels is enough for chats.']] },
  // Sign and security
  'sign-pdf': { guide: `${G}sign-pdf`,
    steps: [['Open your PDF', 'Go to the page with the signature line.'], ['Add your signature', 'Draw it, or upload a picture of it.'], ['Place and download', 'Move it to the line, set its size and save the PDF.']],
    uses: ['Sign a rent agreement without a printer.', 'Return a signed offer letter from your phone.', 'Sign a school permission form.'],
    faqs: [['How do I make a clean signature picture?', 'Sign with a black pen on white paper, take a photo in daylight and crop it close.'], ['Is a drawn signature accepted everywhere?', 'No. Many everyday papers accept it, but some offices need an original or a certified digital signature. Ask first.']] },
  'password-generator': {
    steps: [['Choose the length', 'Use 16 characters or more for important accounts.'], ['Choose the characters', 'Mix letters, numbers and symbols.'], ['Copy and save it', 'Keep it in a password manager.']],
    uses: ['Make a new password after a website was hacked.', 'Set a strong Wi-Fi password.', 'Create a password for a protected PDF.'],
    faqs: [['How do I remember so many passwords?', 'Use a password manager. You then need to remember only one.'], ['Is a long phrase better than a short mix?', 'Length helps most. Four or more random words can be as strong as a short password with symbols.']] },
  // OCR, speech and AI
  'ocr-pdf': { guide: `${G}make-scanned-pdfs-searchable`,
    steps: [['Choose a scanned PDF', 'Clear, straight pages give the best result.'], ['Pick the language', 'Choose the main language of the page.'], ['Download and test', 'Search for a word you can see in the scan.']],
    uses: ['Search old office files by name.', 'Copy a paragraph from a scanned book.', 'Prepare a scan before you turn it into Word.'],
    faqs: [['Does the page look different afterwards?', 'No. The text is placed behind the picture, so the page looks the same.'], ['Why are some words wrong?', 'Faint print, stamps and folds confuse the reader. Always check names and numbers.']] },
  'pdf-to-text': { guide: `${G}make-scanned-pdfs-searchable`,
    steps: [['Choose a PDF', 'Its text is read on your device.'], ['Check the result', 'Look for missing lines.'], ['Copy or download', 'Use the plain text anywhere.']],
    uses: ['Quote from a report without typing it.', 'Count the words in a PDF.', 'Move text into a translation tool.'],
    faqs: [['Why are the lines broken in odd places?', 'A PDF stores each line on its own. Join them in a text editor.'], ['Why do Hindi or Marathi letters look wrong?', 'The PDF uses an older font that is not Unicode. OCR PDF may give a better result.']] },
  'text-to-speech': {
    steps: [['Paste your text', 'Use an article, notes or a speech.'], ['Choose a voice', 'Set the speed until it is easy to follow.'], ['Press play', 'Pause and continue whenever you like.']],
    uses: ['Listen to notes while you do other work.', 'Hear your own essay to find mistakes.', 'Learn how English words are spoken.'],
    faqs: [['Can I save the sound as MP3?', 'No. The voice comes from your device and is only played.'], ['Why does it stop in the middle?', 'Some phones stop long texts. Play one section at a time and keep the screen on.']] },
  'ai-summarizer': {
    steps: [['Add a PDF or text', 'The text is taken out on your device.'], ['Choose the kind of summary', 'Short, detailed, points only or in simple words.'], ['Check the facts', 'Compare dates and amounts with the document.']],
    uses: ['Get the main points of a long circular.', 'Prepare for a meeting from a report.', 'Understand a policy in simple words.'],
    faqs: [['Can I get the summary in Marathi or Hindi?', 'Yes, choose the language if it is listed before you start.'], ['How long can the document be?', 'Up to about 45,000 characters at once, which is roughly 15 to 20 pages. Use the important part of longer files.']] },
  'ai-translator': {
    steps: [['Add a PDF or text', 'Check that the text was read correctly.'], ['Choose the language', 'Pick the one you want to read.'], ['Read and copy', 'Ask someone who knows the language to check important text.']],
    uses: ['Understand a letter in another language.', 'Translate a product description for customers.', 'Write a first version of a bilingual notice.'],
    faqs: [['Is the layout of my PDF kept?', 'You get translated text with its paragraphs and lists, not a finished copy of the PDF page.'], ['Are names translated?', 'Names should stay as they are. Check them, because spellings can change between scripts.']] },
  // Calculators and everyday tools
  'age-calculator': {
    steps: [['Enter your date of birth', 'Use the date on your certificate.'], ['Choose the other date', 'Leave today, or enter the cut-off date.'], ['Read your age', 'See years, months and days.']],
    uses: ['Check the age limit for an exam on its cut-off date.', 'Find a child’s age for school admission.', 'Count the days to the next birthday.'],
    faqs: [['Which date of birth should I use?', 'The one on the document the form asks for, often the Class 10 certificate.'], ['Does age relaxation change the result?', 'No. Work out your age first, then compare it with the limit for your category in the official notice.']] },
  'bmi-calculator': {
    steps: [['Choose the units', 'Use kg and cm, or pounds and feet.'], ['Enter height and weight', 'Measure without shoes.'], ['Read the result', 'See your BMI and its WHO group.']],
    uses: ['Keep track of your weight over some months.', 'Fill a health form that asks for BMI.', 'Learn what a healthy range is for your height.'],
    faqs: [['Are the limits the same for Indian adults?', 'Indian guidelines often call 23 and above overweight, which is lower than the WHO’s 25. Ask a doctor what suits you.'], ['How often should I check?', 'Once a month is enough. Weight changes a little every day.']] },
  'gst-calculator': { guide: `${G}calculate-gst`,
    steps: [['Enter the amount', 'Type the price of the item or the bill.'], ['Choose add or remove', 'Say whether the amount already includes GST, and pick the rate.'], ['Copy the split', 'Use CGST and SGST, or IGST, on your bill.']],
    uses: ['Find the GST inside a shop’s printed price.', 'Prepare a quotation with tax.', 'Check a supplier’s invoice.'],
    faqs: [['Does MRP include GST?', 'Yes. The MRP on a packet already includes all taxes, so a shop may not add GST to it.'], ['Can a rate other than 5, 18 or 40 be used?', 'Yes. Type any rate. Gold, for example, has its own rate.']] },
  'sip-calculator': {
    steps: [['Enter the monthly amount', 'Use what you can keep paying every month.'], ['Set the return and years', 'Try a low and a high return to see the range.'], ['Read the result', 'Compare the money you put in with the estimated total.']],
    uses: ['Plan for a child’s education.', 'See what a yearly increase can add.', 'Compare starting now with starting in five years.'],
    faqs: [['Is the return certain?', 'No. Mutual funds can fall as well as rise. The result is only an estimate.'], ['Are tax and charges included?', 'No. The amount you receive can be lower after tax and fund costs.']] },
  'fd-calculator': {
    steps: [['Enter the deposit', 'Type the amount and the yearly rate.'], ['Set the time', 'Choose how often interest is added.'], ['Read the result', 'See the maturity amount and the interest.']],
    uses: ['Compare the offers of two banks.', 'See what a senior citizen rate adds.', 'Plan when a deposit should end.'],
    faqs: [['What happens if I close the FD early?', 'Banks usually pay a lower rate and may take a penalty. Ask before you deposit.'], ['Why is the bank’s amount a little different?', 'The bank may count exact days or round the interest each quarter.']] },
  'discount-calculator': {
    steps: [['Enter the price', 'Use the price before the offer.'], ['Enter the discount', 'Add a second discount if there is one.'], ['Read the final price', 'See what you pay and what you save.']],
    uses: ['Check a festival sale offer.', 'Compare “50% off” with “buy one, get one”.', 'Set a sale price in your own shop.'],
    faqs: [['Is buy one, get one free the same as 50% off?', 'Only if you wanted two. For one item, 50% off costs less in total.'], ['How do I add a bank card discount?', 'Enter it as the second discount. Check if the offer has a highest amount.']] },
  'cgpa-to-percentage': {
    steps: [['Enter your CGPA', 'Use the number on your grade card.'], ['Choose the formula', 'Pick the one your board or university uses.'], ['Copy the percentage', 'Write it in the form with the same number of decimals it asks for.']],
    uses: ['Fill a job form that asks only for a percentage.', 'Check if you meet a cut-off such as 60%.', 'Compare results from two universities.'],
    faqs: [['Is multiplying by 9.5 always right?', 'No. It came from CBSE’s old Class 10 system. Your university may use another rule, so look for its circular.'], ['What about SGPA?', 'SGPA is for one semester. Use the CGPA for the whole course unless the form asks for a semester.']] },
  'days-calculator': {
    steps: [['Choose what to find', 'Count days between dates, or find a date after some days.'], ['Enter the dates', 'Decide if the last day counts.'], ['Read the result', 'See all days and working days.']],
    uses: ['Find the last day of a 60-day notice period.', 'Count leave days for an application.', 'See how many days are left until an exam.'],
    faqs: [['Is 90 days the same as three months?', 'Not always. Three months can be 89 to 92 days, so read how the rule is written.'], ['Are Saturdays working days?', 'They are left out here. Add them back if your office works on Saturdays.']] },
  'unit-converter': {
    steps: [['Choose the type', 'For example length, weight or area.'], ['Enter the number and unit', 'All the other units appear at once.'], ['Use the result', 'Round it to what you need.']],
    uses: ['Change guntha into acres for a land paper.', 'Turn feet and inches into cm for a form.', 'Convert quintals into kilograms at the market.'],
    faqs: [['How many kg are in a quintal?', 'One quintal is 100 kg, and ten quintals make one tonne.'], ['Is a bigha the same everywhere?', 'No. Its size changes from state to state, so ask the local land office.']] },
  'number-to-words': {
    steps: [['Type the amount', 'Commas are fine, as in 1,25,000.'], ['Choose the system', 'Use lakh and crore, or million.'], ['Copy the words', 'Write them on the cheque or bill.']],
    uses: ['Write a cheque without a spelling mistake.', 'Add the amount in words to an invoice.', 'Fill a bank deposit slip.'],
    faqs: [['How do I write paise?', 'Add them after the rupees, as in “One Hundred Rupees and Fifty Paise Only”.'], ['What if the words and numbers on a cheque differ?', 'Indian law goes by the words, but banks often return such a cheque. Make sure both match.']] },
  'typing-test': {
    steps: [['Choose language, text and time', 'Use easy words, sentences, numbers or your own text.'], ['Start typing', 'The clock starts with your first letter. Mistakes turn red.'], ['Practise weak words', 'Repeat the words you missed and watch your best score grow.']],
    uses: ['Get ready for a clerk or data entry typing test.', 'Practise Marathi or Hindi typing with a Unicode keyboard.', 'Measure your progress every week.'],
    faqs: [] },
  'encoder-decoder': {
    steps: [['Choose Base64 or URL', 'Then choose encode or decode.'], ['Paste your text', 'The result appears at once.'], ['Copy it', 'Use it in your code or browser.']],
    uses: ['Read a value from an API or a token.', 'Put Hindi text safely in a web link.', 'Check what a long encoded link says.'],
    faqs: [['Why does Base64 end with = signs?', 'They fill the last group so the length is right. They carry no data.'], ['Why can’t my text be decoded?', 'A letter is missing, or it was not Base64. Copy the full text again, without extra words.']] },
  'qr-code-scanner': {
    steps: [['Choose camera or picture', 'Your browser asks before it uses the camera.'], ['Point at the code', 'Hold steady in good light.'], ['Read before you open', 'Look at the full address first.']],
    uses: ['Open a code that is on the same phone’s screen.', 'Check a parking or menu code for a strange link.', 'Read a Wi-Fi code on a laptop.'],
    faqs: [['Is the camera picture stored?', 'No. The code is read on your device.'], ['Why is my code not found?', 'Clean the lens, move closer and avoid shine. In a picture, crop close to the code.']] },
  'barcode-generator': {
    steps: [['Choose the type', 'Use EAN-13 for shop products in India.'], ['Enter the number', 'It is checked for the right length.'], ['Download and test', 'Save PNG or SVG and scan a printed sample.']],
    uses: ['Label stock in a small shop.', 'Put library numbers on books.', 'Print carton labels for a warehouse.'],
    faqs: [['How large should a barcode be?', 'About 37 × 26 mm is the normal size for EAN-13. Much smaller codes may not scan.'], ['Which colours work?', 'Dark bars on a light background. Scanners see red as white, so never print red bars.']] },
};

/** More questions for the guides. */
export const GUIDE_FAQS: Record<string, Pair[]> = {
  [`${G}merge-pdf`]: [['What should I do if the merged file is too large?', 'Use Compress PDF, or Compress PDF to KB when a website has an exact limit. Compress after merging, not before, so the quality drops only once.'], ['Can I change the order after merging?', 'Yes. Open the merged file in Organize PDF and move the pages.']],
  [`${G}compress-pdf`]: [['Which level should I use for WhatsApp or email?', 'Start with eBook. It is clear on phones and much smaller than the original scan. Use Screen only if the file is still too large.'], ['How do I reach an exact size such as 200 KB?', 'Use Compress PDF to KB. It tries different settings until the file is under the size you choose.'], ['Why is my text blurred?', 'The pages are scans, so the letters are pictures too. Compress the original again with a higher level.']],
  [`${G}split-pdf`]: [['How do I split a large PDF into equal parts?', 'Type ranges such as 1-10, 11-20, 21-30 and save them as a ZIP. Each range becomes its own file.'], ['Can I split a PDF with a password?', 'Remove the password first with Unlock PDF. You need to know it.'], ['Is the original file changed?', 'No. Splitting makes new files and leaves the original alone.']],
  [`${G}edit-pdf`]: [['How do I correct a wrong word in a PDF?', 'For one word, cover it with a white box and type the new word on top. For larger changes, use PDF to Word and edit the text there.'], ['Is the white box a safe way to hide private data?', 'No. The old word is still in the file. Use Redact PDF for private details.'], ['Can I edit a PDF on my phone?', 'Yes, in the browser. Small boxes are easier to place if you zoom in first.']],
  [`${G}sign-pdf`]: [['How do I sign on a phone?', 'Turn the phone sideways for more room and draw with your finger. A slow, large signature looks better when it is made smaller.'], ['How do I stop others from changing the signed PDF?', 'Flatten it with Flatten PDF, and add a password with Protect PDF if only one person should open it.'], ['When is a picture of a signature not enough?', 'Company filings, some tenders and some government services need a digital signature certificate or Aadhaar eSign. Check the instructions of the office.'], ['Can two people sign the same PDF?', 'Yes. The first person signs and sends the file, and the second person opens that copy and adds their signature.']],
  [`${G}convert-word-to-pdf`]: [['Why did my page breaks move?', 'A different font or paper size was used. Set the paper to A4 in Word and use common fonts before you convert.'], ['How do I make the PDF smaller?', 'Large photos are the usual cause. Compress them in Word, or use Compress PDF on the result.'], ['Can I turn the PDF back into Word?', 'Yes, with PDF to Word, but keep the original .docx. It is always easier to edit.']],
  [`${G}convert-pdf-to-word`]: [['How can I tell if my PDF is a scan?', 'Try to select a word. If the whole page is selected like a photo, it is a scan and needs OCR PDF first.'], ['Are pictures included in the Word file?', 'Text and headings come first. If a picture is missing, save it with Extract Images from PDF and add it yourself.'], ['Why are Marathi or Hindi letters wrong?', 'The PDF uses an old font that is not Unicode. Running OCR PDF with the right language may help.']],
  [`${G}convert-images-to-pdf`]: [['Which page size should I use?', 'A4 for anything that will be printed in India. Choose the image size for photos that are only viewed on a screen.'], ['How do I make the PDF small enough for a form?', 'Crop away the table around the paper, then use Compress PDF to KB with the limit from the form.'], ['How do I get clean document photos?', 'Use daylight, keep the phone flat above the page and avoid shadows. Raise the contrast a little if the paper looks grey.'], ['Can I use iPhone photos?', 'Yes. Change HEIC photos to JPG first with HEIC to JPG.']],
  [`${G}make-scanned-pdfs-searchable`]: [['Does OCR work for Marathi and Hindi?', 'Only for the languages listed in the tool. Choose the right one, because a wrong choice gives wrong letters.'], ['How do I check the result?', 'Search for a few names and numbers that you can see on the page. Correct important ones by hand.'], ['Will the file become larger?', 'A little, because the text is added to the pictures. Use Compress PDF if you need it smaller.']],
  [`${G}protect-pdf`]: [['What makes a good PDF password?', 'Length. Use four random words or at least 12 mixed characters. Avoid birthdays, names and phone numbers.'], ['Can someone still copy a protected PDF?', 'Anyone who has the password can open it and share it. Send it only to people you trust.'], ['How do I remove the password later?', 'Use Unlock PDF and enter the password once. The new copy opens freely.']],
  [`${G}compress-pdf-to-200kb`]: [['Is a file of 200 KB always accepted when the limit is 200 KB?', 'Stay a little lower, such as 190 KB. Some websites count 1 KB as 1,000 bytes and others as 1,024.'], ['The form asks for at least 50 KB and mine is smaller. What now?', 'Compress the original again and choose a larger size, such as 150 KB. This also looks better.']],
  [`${G}convert-heic-to-jpg`]: [['Do I need an app or a computer?', 'No. Open the page in Safari or Chrome on the phone and choose the photos there.'], ['Are the date and place of the photo kept?', 'They may be lost during conversion, so keep the original HEIC files if you need them.']],
  [`${G}calculate-gst`]: [['What is the difference between CGST, SGST and IGST?', 'CGST goes to the central government and SGST to the state, for sales inside one state. IGST is used for sales between states. The total tax is the same.'], ['Does a small seller have to charge GST?', 'Only registered businesses may charge it. The turnover limit for registration depends on what you sell and where, so check the GST website.']],
  [`${G}merge-front-and-back-scans`]: [['Can I do this without turning the pile over?', 'Yes. If you scan the backs in the normal order, leave “Reverse the second file” off.'], ['Some pages are upside down. How do I fix them?', 'Open the mixed PDF in Organize PDF or Rotate PDF and turn those pages by 180 degrees.']],
};

/** Help for the special pages in toolVariants.ts. The questions here replace those of the tool. */
export const VARIANT_HELP: Record<string, ToolHelp> = {
  '/compress-pdf-to-50kb': { guide: `${G}compress-pdf-to-200kb`,
    steps: [['Keep one page', '50 KB is very small. Remove every page the form does not ask for.'], ['Choose the PDF', '50 KB is already selected.'], ['Compress and zoom in', 'Read the smallest line before you upload the file.']],
    uses: ['Upload one certificate where the form allows only 50 KB.', 'Send a signed declaration page.', 'Attach a single receipt to a claim.'],
    faqs: [['How many pages fit in 50 KB?', 'For a scan, usually one. A PDF made from Word can hold several pages, because real text takes little space.'], ['My scan is unreadable at 50 KB. What can I do?', 'Scan again in black and white at 150 DPI, crop the empty edges and compress that file. It will look much better than a colour photo of the page.'], ['Does 50 KB mean 50,000 bytes?', 'Here it means 51,200 bytes (50 × 1,024). If a website still refuses the file, type 48 and try again.'], ['Is my certificate uploaded to your server?', 'No. The PDF is made smaller inside your browser.']] },
  '/compress-pdf-to-100kb': { guide: `${G}compress-pdf-to-200kb`,
    steps: [['Check the form', 'See if it also sets a smallest size or a file name.'], ['Choose the PDF', '100 KB is already selected.'], ['Compress and check', 'Look at seals, signatures and roll numbers in the new file.']],
    uses: ['Scholarship forms that ask for an income certificate.', 'Job portals with a 100 KB limit for each paper.', 'College forms that want a mark sheet.'],
    faqs: [['Is 100 KB enough for a mark sheet?', 'Yes for one page, if the scan is clean. Two pages can work in grayscale.'], ['Should I compress first or merge first?', 'Merge first, then compress once. The limit counts for the whole file.'], ['Why is the result much smaller than 100 KB?', 'The next better setting was over the limit. The tool always stays below the size you choose.'], ['Can I do this on a phone?', 'Yes. Open this page in the phone’s browser and choose the PDF from your files.']] },
  '/compress-pdf-to-200kb': { guide: `${G}compress-pdf-to-200kb`,
    steps: [['Collect the right pages', 'Put only the needed pages in the PDF, in the right order.'], ['Choose the PDF', '200 KB is already selected.'], ['Compress and open it', 'Check the photo, stamp and dates, then upload.']],
    uses: ['Exam forms that ask for a caste or domicile certificate.', 'Bank KYC pages with a 200 KB limit.', 'Both sides of an ID card in one PDF.'],
    faqs: [['How many scanned pages fit in 200 KB?', 'One to three pages stay readable. For more, ask whether you can upload them in parts.'], ['Is the limit the same for every exam?', 'No. UPSC, MPSC, SSC, IBPS and other bodies set their own sizes and can change them each year. Follow the newest official notice.'], ['Will my text stay selectable?', 'Yes when only the pictures had to be reduced. If pages were saved as pictures, the result tells you.'], ['The website says “invalid file”. Why?', 'The size may be fine, but the PDF could have a password or a name with spaces or symbols. Unlock it and use a short, simple file name.']] },
  '/compress-pdf-to-500kb': { guide: `${G}compress-pdf`,
    steps: [['Choose the PDF', '500 KB is already selected.'], ['Compress it', 'Pictures are reduced and text is left alone where possible.'], ['Check every page', 'Look for blurred tables or small print.']],
    uses: ['A bank statement of several pages for KYC.', 'Admission papers joined in one file.', 'A short report with photos for email.'],
    faqs: [['How many pages fit in 500 KB?', 'About three to eight scanned pages, depending on the photos and colours.'], ['Is 500 KB good enough to print?', 'For a few pages, yes. Photos may look a little soft, but text should be clear.'], ['My PDF has 30 pages. What should I do?', 'Split it, or remove pages nobody asked for. Thirty scanned pages in 500 KB would be hard to read.'], ['Which is better, this page or Compress PDF?', 'Use this page when a website gives an exact limit. Use Compress PDF when you only want a smaller file.']] },
  '/compress-image-to-20kb': {
    steps: [['Crop first', 'Cut away the empty paper around the signature.'], ['Choose the picture', '20 KB is already selected and it is saved as JPG.'], ['Download and look', 'The lines should still be dark and clear.']],
    uses: ['A scanned signature for an exam form.', 'A small profile photo for an old website.', 'A thumb impression picture when a form asks for one.'],
    faqs: [['How do I take a good signature photo?', 'Sign with a black pen on plain white paper, hold the phone flat above it in daylight and avoid your own shadow.'], ['The form says 10 KB to 20 KB. Will this work?', 'Yes, most signatures land in that range. If yours is under 10 KB, use a larger picture or a slightly higher number.'], ['What size in pixels should a signature be?', 'Many Indian forms ask for about 140 × 60 pixels, but follow your own form. Set it with Image Resizer first.'], ['Is my signature uploaded?', 'No. It is changed on your own device, which matters for something this private.']] },
  '/compress-image-to-50kb': {
    steps: [['Crop to the face', 'Use the shape the form asks for.'], ['Choose the photo', '50 KB is already selected and it is saved as JPG.'], ['Download and check', 'Eyes and hair should still look natural.']],
    uses: ['The photo in an SSC, bank or state exam form.', 'A picture for a job portal profile.', 'An ID card photo for school or college.'],
    faqs: [['The form asks for 20 KB to 50 KB. What should I choose?', 'Keep 50 KB here. The result is a little below it and looks better than a 20 KB photo.'], ['How do I also get 200 × 230 pixels?', 'Set the pixels with Image Resizer first, then compress that picture here.'], ['Can I use a selfie?', 'Most exam bodies want a recent photo with a plain background and no filters. Read the photo rules in the notice.'], ['Why was my photo refused even at 45 KB?', 'Check the format, the pixels and the background. Some forms accept only .jpg or .jpeg files.']] },
  '/compress-image-to-100kb': {
    steps: [['Choose the picture', '100 KB is already selected.'], ['Check the preview', 'Reduce the pixels if it looks rough.'], ['Download', 'Save the smaller picture.']],
    uses: ['A photo of an ID card for a website.', 'Product pictures for an online shop.', 'Blog pictures that load quickly.'],
    faqs: [['Will a 5 MB phone photo look good at 100 KB?', 'On a screen, yes, after it is made smaller to about 1000 pixels wide. It will not be good for a large print.'], ['Is 100 KB enough to read an ID card?', 'Yes, if you crop away the table around the card first.'], ['Can I do many photos together?', 'This page does one at a time. Use Bulk Image Resizer for up to 50.'], ['JPG, PNG or WebP?', 'Use JPG for forms. WebP is smaller, but many forms refuse it.']] },
  '/india-passport-photo-maker-35x45': {
    steps: [['Take the photo', 'Stand in front of a plain white wall in even light and look straight ahead.'], ['Fit the face', 'The 35×45 mm size is already selected. Zoom until the face fills about three quarters of the height.'], ['Save or print', 'Download one photo, or a 4×6 inch sheet.']],
    uses: ['Forms that ask for a 3.5 × 4.5 cm photo.', 'PAN, school and college papers.', 'Spare photos for an interview.'],
    faqs: [['Is 35×45 mm right for an Indian passport?', 'It is a common size in India, but not for every service. At a Passport Seva Kendra the photo is usually taken there, and Indian missions abroad may ask for 2×2 inches. Check the instructions for your application.'], ['How many pixels is 35×45 mm?', 'At 300 DPI it is 413 × 531 pixels. That is what this page makes.'], ['What should I wear?', 'Dark clothes stand out well on a white background. Avoid white, caps and dark glasses. Religious head coverings are normally allowed if the whole face can be seen.'], ['How do I print the sheet?', 'Ask the shop for a 4×6 inch print on photo paper at 100%, without “fit to page”. Then cut along the edges.']] },
  '/guntha-to-acre-converter': {
    steps: [['Enter the guntha', 'Guntha is already selected.'], ['Read the other units', 'Acre, hectare, square feet, gaj and square metres appear at once.'], ['Compare with your papers', 'Use the same unit as the 7/12 extract or sale deed.']],
    uses: ['Understand the area on a 7/12 extract (सातबारा उतारा).', 'Work out a price per guntha from a price per acre.', 'Check the size of a plot before a sale.'],
    faqs: [['How many guntha are in one acre?', '40 guntha. One guntha is 0.025 acre.'], ['How many square feet are in one guntha?', '1,089 square feet, the same as a plot of 33 × 33 feet.'], ['How many guntha are in one hectare?', 'About 98.84 guntha, because one hectare is about 2.471 acres.'], ['What does 0.40.50 mean on a 7/12 extract?', 'It is hectare, are and square metre: 0 hectare, 40 are and 50 square metres, or 4,050 square metres. That is about 40 guntha, close to one acre.'], ['Is a guntha the same as an are?', 'Almost. One are is 100 square metres and one guntha is about 101.17 square metres.']] },
  '/marathi-meme-generator': {
    steps: [['Choose a template or photo', 'The sample already has Marathi text.'], ['Write in Marathi', 'Use a Marathi keyboard such as Gboard, or paste your text.'], ['Download', 'Share the picture on WhatsApp or Instagram.']],
    uses: ['Jokes about exams, college and the monsoon.', 'A funny birthday wish for a friend.', 'Posts for a local page or shop.'],
    faqs: [['मराठीत कसे टाइप करायचे?', 'फोनमध्ये Gboard सुरू करा, भाषांमध्ये मराठी जोडा आणि इथे थेट लिहा. Gboard मध्ये इंग्रजी अक्षरांतूनही मराठी लिहिता येते.'], ['Do joined letters such as क्ष and ज्ञ show correctly?', 'Yes. The text is drawn with the Devanagari font on your device.'], ['Can I mix Marathi and English?', 'Yes, in the same line too.'], ['Can I use film pictures?', 'The film’s owner has rights in them. Our own templates and your own photos are the safe choice.']] },
  '/hindi-meme-generator': {
    steps: [['Choose a template or photo', 'The sample already has Hindi text.'], ['Write in Hindi', 'Use a Hindi keyboard, or paste your text.'], ['Download', 'Save the picture and share it.']],
    uses: ['Jokes about office, exams and Mondays.', 'A light reply in a family group.', 'Posts for a Hindi page.'],
    faqs: [['हिंदी में कैसे लिखें?', 'फोन में Gboard की भाषाओं में हिंदी जोड़ें और यहीं लिखें। आप अंग्रेजी अक्षरों से भी हिंदी लिख सकते हैं।'], ['Can I write Hinglish?', 'Yes. Hindi words in English letters work just as well.'], ['How much text should I use?', 'Keep each line under about eight words, so it can be read on a small phone.'], ['Is the meme saved on your website?', 'No. It is made on your device and only you have it.']] },
  '/lakh-crore-number-to-words': { guide: `${G}calculate-gst`,
    steps: [['Type the amount', 'Commas are fine. Lakh and crore are already selected.'], ['Read the words', 'They end with “Only”, as banks expect.'], ['Copy them', 'Write or paste them on your cheque or bill.']],
    uses: ['A cheque for a house or car payment.', 'The amount line in a sale deed or rent agreement.', 'The total in words on a GST invoice.'],
    faqs: [['How many zeros are in a lakh and a crore?', 'One lakh is 1,00,000 with five zeros. One crore is 1,00,00,000 with seven.'], ['How many lakh are in a crore, and in a million?', 'One crore is 100 lakh. One million is 10 lakh, so one crore is 10 million.'], ['Where do the commas go?', 'After the first three digits from the right, then after every two: 12,34,56,789.'], ['How is ₹1,25,50,000 written?', 'One Crore Twenty Five Lakh Fifty Thousand Rupees Only.']] },
};
