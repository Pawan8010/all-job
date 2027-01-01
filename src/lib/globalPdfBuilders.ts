import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { drawText, graphemes, prepareText, textWidth } from './pdfText';
import { sanitizeWinAnsi, type DocPageSize } from './trendingEngine';
import type { ExtendedResumeData } from './resumeTemplates';

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  rate: number;
}

export interface InvoiceData {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY' | 'CAD' | 'AUD';
  fromName: string;
  fromAddress: string;
  toName: string;
  toAddress: string;
  items: InvoiceLineItem[];
  taxPercent: number;
  discountAmount: number;
  shippingAmount?: number;
  statusBadge?: 'UNPAID' | 'PAID' | 'DRAFT';
  accentHex?: string;
  logoDataUrl?: string;
  paymentQrDataUrl?: string;
  paymentLink?: string;
  notes: string;
  pageSize?: DocPageSize;
}

export interface ResumeExperience {
  role: string;
  company: string;
  location?: string;
  period: string;
  bullets: string;
}

export interface ResumeEducation {
  degree: string;
  school: string;
  year: string;
  details?: string;
}

export interface ResumeData {
  fullName: string;
  headline: string;
  contact: string;
  summary: string;
  experience: ResumeExperience[];
  education: ResumeEducation[];
  skills: string;
  pageSize?: DocPageSize;
}

const CURRENCY_PREFIX: Record<InvoiceData['currency'], string> = {
  USD: '$',
  EUR: 'EUR ',
  GBP: 'GBP ',
  INR: 'INR ',
  JPY: 'JPY ',
  CAD: 'CA$',
  AUD: 'AU$',
};

export function formatInvoiceMoney(amount: number, currency: InvoiceData['currency']): string {
  const prefix = CURRENCY_PREFIX[currency];
  const decimals = currency === 'JPY' ? 0 : 2;
  const formatted = (Number.isFinite(amount) ? amount : 0).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${prefix}${formatted}`;
}

export function calculateInvoiceTotals(
  data: Pick<InvoiceData, 'items' | 'taxPercent' | 'discountAmount' | 'shippingAmount'>
) {
  const subtotal = data.items.reduce(
    (sum, item) => sum + Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.rate) || 0),
    0
  );
  const discount = Math.min(subtotal, Math.max(0, Number(data.discountAmount) || 0));
  const taxable = Math.max(0, subtotal - discount);
  const tax = taxable * (Math.max(0, Number(data.taxPercent) || 0) / 100);
  const shipping = Math.max(0, Number(data.shippingAmount) || 0);
  const total = taxable + tax + shipping;
  return { subtotal, discount, tax, shipping, total };
}

const DIMS: Record<DocPageSize, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

function hexToRgbColor(hex: string, fallback = [0.76, 0.22, 0.14] as const) {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return rgb(fallback[0], fallback[1], fallback[2]);
  return rgb(
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255
  );
}

function tintHex(hex: string, ratioToWhite = 0.92) {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return rgb(0.96, 0.96, 0.98);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r + (1 - r) * ratioToWhite, g + (1 - g) * ratioToWhite, b + (1 - b) * ratioToWhite);
}

async function embedDataUrlImage(pdf: PDFDocument, dataUrl?: string): Promise<PDFImage | null> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  try {
    const base64 = dataUrl.split(',')[1];
    if (!base64) return null;
    const raw = atob(base64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    if (dataUrl.startsWith('data:image/png')) return await pdf.embedPng(bytes);
    if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
      return await pdf.embedJpg(bytes);
    }
    return null;
  } catch {
    return null;
  }
}

function truncateToWidth(text: string, font: PDFFont, size: number, maxWidth: number): string {
  const safe = sanitizeWinAnsi(text);
  if (maxWidth <= 0) return '';
  if (textWidth(font, safe, size) <= maxWidth) return safe;
  const ell = '...';
  let out = safe;
  while (out.length > 0 && textWidth(font, out + ell, size) > maxWidth) {
    out = graphemes(out).slice(0, -1).join('');
  }
  return out ? out + ell : '';
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = sanitizeWinAnsi(text);
  const rawWords = safe.split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [''];

  const breakOversized = (word: string): string[] => {
    if (textWidth(font, word, size) <= maxWidth) return [word];
    const parts: string[] = [];
    let chunk = '';
    for (const ch of graphemes(word)) {
      const next = chunk + ch;
      if (chunk && textWidth(font, next, size) > maxWidth) {
        parts.push(chunk);
        chunk = ch;
      } else {
        chunk = next;
      }
    }
    if (chunk) parts.push(chunk);
    return parts;
  };

  const words = rawWords.flatMap(breakOversized);
  const out: string[] = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const cand = `${cur} ${words[i]}`;
    if (textWidth(font, cand, size) <= maxWidth) {
      cur = cand;
    } else {
      out.push(cur);
      cur = words[i];
    }
  }
  out.push(cur);
  return out;
}

/** Generate a crisp international invoice PDF via pdf-lib (with logo, accent color, shipping & payment QR) */
export async function buildInvoicePdf(data: InvoiceData): Promise<Uint8Array> {
  const [pageW, pageH] = DIMS[data.pageSize ?? 'a4'];
  const margin = 46;
  const contentW = pageW - margin * 2;
  const accent = hexToRgbColor(data.accentHex || '#c23824');
  const pdf = await PDFDocument.create();
  pdf.setTitle(sanitizeWinAnsi(`Invoice ${data.invoiceNumber}`));
  pdf.setCreator('AmchiPDF Invoice Generator');
  await prepareText(pdf, data);

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([pageW, pageH]);

  const logoImg = await embedDataUrlImage(pdf, data.logoDataUrl);
  const qrImg = await embedDataUrlImage(pdf, data.paymentQrDataUrl);

  // Accent header strip
  page.drawRectangle({ x: 0, y: pageH - 12, width: pageW, height: 12, color: accent });

  let y = pageH - 54;
  if (logoImg) {
    const maxH = 38;
    const scale = Math.min(maxH / logoImg.height, 130 / logoImg.width);
    const lw = logoImg.width * scale;
    const lh = logoImg.height * scale;
    page.drawImage(logoImg, { x: margin, y: y - lh + 24, width: lw, height: lh });
    drawText(page, 'INVOICE', { x: margin + lw + 12, y: y + 2, size: 22, font: bold, color: rgb(0.14, 0.14, 0.18) });
  } else {
    drawText(page, 'INVOICE', { x: margin, y, size: 28, font: bold, color: rgb(0.14, 0.14, 0.18) });
  }

  const invLabel = sanitizeWinAnsi(`#${data.invoiceNumber || '0001'}`);
  const invW = textWidth(bold, invLabel, 14);
  drawText(page, invLabel, {
    x: pageW - margin - invW,
    y: y + 10,
    size: 14,
    font: bold,
    color: accent,
  });

  if (data.statusBadge) {
    const bTxt = data.statusBadge;
    const bColor =
      bTxt === 'PAID'
        ? rgb(0.08, 0.5, 0.24)
        : bTxt === 'DRAFT'
        ? rgb(0.4, 0.4, 0.48)
        : rgb(0.76, 0.22, 0.14);
    const bw = textWidth(bold, bTxt, 8) + 12;
    page.drawRectangle({
      x: pageW - margin - bw,
      y: y - 24,
      width: bw,
      height: 14,
      color: bColor,
    });
    drawText(page, bTxt, {
      x: pageW - margin - bw + 6,
      y: y - 20,
      size: 8,
      font: bold,
      color: rgb(1, 1, 1),
    });
  }

  const dateLine = sanitizeWinAnsi(`Issued: ${data.issueDate}  |  Due: ${data.dueDate}`);
  const dateW = textWidth(regular, dateLine, 9.5);
  drawText(page, dateLine, {
    x: pageW - margin - dateW,
    y: y - 6,
    size: 9.5,
    font: regular,
    color: rgb(0.38, 0.38, 0.44),
  });

  y -= 44;
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageW - margin, y },
    thickness: 0.8,
    color: rgb(0.86, 0.86, 0.9),
  });

  y -= 24;
  const colW = (contentW - 24) / 2;
  drawText(page, 'FROM', { x: margin, y, size: 8.5, font: bold, color: rgb(0.45, 0.45, 0.5) });
  drawText(page, 'BILL TO', { x: margin + colW + 24, y, size: 8.5, font: bold, color: rgb(0.45, 0.45, 0.5) });

  y -= 16;
  drawText(page, truncateToWidth(data.fromName || 'Your Business', bold, 12, colW), {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.14, 0.14, 0.18),
  });
  drawText(page, truncateToWidth(data.toName || 'Client Name', bold, 12, colW), {
    x: margin + colW + 24,
    y,
    size: 12,
    font: bold,
    color: rgb(0.14, 0.14, 0.18),
  });

  y -= 15;
  const fromLines = sanitizeWinAnsi(data.fromAddress || '').split('\n').slice(0, 4);
  const toLines = sanitizeWinAnsi(data.toAddress || '').split('\n').slice(0, 4);
  const addrCount = Math.max(fromLines.length, toLines.length);
  for (let i = 0; i < addrCount; i++) {
    if (fromLines[i]) {
      drawText(page, fromLines[i].slice(0, 48), { x: margin, y, size: 9.5, font: regular, color: rgb(0.32, 0.32, 0.38) });
    }
    if (toLines[i]) {
      drawText(page, toLines[i].slice(0, 48), {
        x: margin + colW + 24,
        y,
        size: 9.5,
        font: regular,
        color: rgb(0.32, 0.32, 0.38),
      });
    }
    y -= 13;
  }

  // Table header helper (reused when line items spill onto additional pages)
  const drawInvoiceFooter = () => {
    drawText(page, 'Generated free with AmchiPDF', {
      x: margin,
      y: 24,
      size: 8,
      font: regular,
      color: rgb(0.55, 0.55, 0.6),
    });
  };

  const drawTableHeader = () => {
    page.drawRectangle({
      x: margin,
      y: y - 8,
      width: contentW,
      height: 24,
      color: rgb(0.15, 0.15, 0.19),
    });
    drawText(page, 'DESCRIPTION', { x: margin + 10, y, size: 8.5, font: bold, color: rgb(1, 1, 1) });
    drawText(page, 'QTY', { x: margin + contentW - 210, y, size: 8.5, font: bold, color: rgb(1, 1, 1) });
    drawText(page, 'RATE', { x: margin + contentW - 148, y, size: 8.5, font: bold, color: rgb(1, 1, 1) });
    drawText(page, 'AMOUNT', { x: margin + contentW - 76, y, size: 8.5, font: bold, color: rgb(1, 1, 1) });
    y -= 26;
  };

  const startContinuationPage = (repeatTableHeader: boolean) => {
    drawInvoiceFooter();
    page = pdf.addPage([pageW, pageH]);
    page.drawRectangle({ x: 0, y: pageH - 8, width: pageW, height: 8, color: accent });
    y = pageH - 44;
    drawText(page, sanitizeWinAnsi(`INVOICE #${data.invoiceNumber || '0001'} (continued)`), {
      x: margin,
      y,
      size: 9.5,
      font: bold,
      color: rgb(0.45, 0.45, 0.5),
    });
    y -= 22;
    if (repeatTableHeader) {
      drawTableHeader();
    }
  };

  // Table header
  y -= 18;
  drawTableHeader();

  // Table rows (all items paginated cleanly — none silently dropped)
  for (const item of data.items) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const rate = Math.max(0, Number(item.rate) || 0);
    const amt = qty * rate;
    const desc = sanitizeWinAnsi(item.description || 'Service');
    const wrapped = wrapLines(desc, regular, 10, contentW - 230);
    const extraLines = Math.max(0, wrapped.length - 1);
    const rowHeight = 26 + extraLines * 13 + 4;
    if (y - rowHeight < 52) {
      startContinuationPage(true);
    }

    drawText(page, wrapped[0], { x: margin + 10, y, size: 10, font: regular, color: rgb(0.18, 0.18, 0.22) });
    drawText(page, String(qty), { x: margin + contentW - 210, y, size: 10, font: regular, color: rgb(0.25, 0.25, 0.3) });
    drawText(page, formatInvoiceMoney(rate, data.currency), {
      x: margin + contentW - 148,
      y,
      size: 10,
      font: regular,
      color: rgb(0.25, 0.25, 0.3),
    });
    const amtTxt = formatInvoiceMoney(amt, data.currency);
    const amtW = textWidth(bold, amtTxt, 10);
    drawText(page, amtTxt, {
      x: pageW - margin - 10 - amtW,
      y,
      size: 10,
      font: bold,
      color: rgb(0.14, 0.14, 0.18),
    });

    for (let li = 1; li < wrapped.length; li++) {
      y -= 13;
      drawText(page, wrapped[li], { x: margin + 10, y, size: 9.5, font: regular, color: rgb(0.32, 0.32, 0.38) });
    }
    y -= 10;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageW - margin, y },
      thickness: 0.5,
      color: rgb(0.9, 0.9, 0.93),
    });
    y -= 16;
  }

  // Totals block (ensure enough vertical room before drawing)
  const totals = calculateInvoiceTotals(data);
  const labelX = pageW - margin - 195;
  const totalLinesNeeded =
    1 +
    (totals.discount > 0 ? 1 : 0) +
    (data.taxPercent > 0 ? 1 : 0) +
    (totals.shipping > 0 ? 1 : 0);
  const totalsBlockHeight = totalLinesNeeded * 17 + 44;
  if (y - totalsBlockHeight < 52) {
    startContinuationPage(false);
  }
  y -= 8;
  const drawTotalRow = (label: string, val: string, isGrand = false) => {
    const f = isGrand ? bold : regular;
    const s = isGrand ? 12.5 : 10;
    const c = isGrand ? accent : rgb(0.3, 0.3, 0.35);
    drawText(page, label, { x: labelX, y, size: s, font: f, color: isGrand ? rgb(0.14, 0.14, 0.18) : c });
    const w = textWidth(f, val, s);
    drawText(page, val, { x: pageW - margin - 10 - w, y, size: s, font: f, color: c });
    y -= isGrand ? 24 : 17;
  };

  drawTotalRow('Subtotal', formatInvoiceMoney(totals.subtotal, data.currency));
  if (totals.discount > 0) {
    drawTotalRow('Discount', `-${formatInvoiceMoney(totals.discount, data.currency)}`);
  }
  if (data.taxPercent > 0) {
    drawTotalRow(`Tax (${data.taxPercent}%)`, formatInvoiceMoney(totals.tax, data.currency));
  }
  if (totals.shipping > 0) {
    drawTotalRow('Shipping', formatInvoiceMoney(totals.shipping, data.currency));
  }
  page.drawLine({
    start: { x: labelX, y: y + 8 },
    end: { x: pageW - margin, y: y + 8 },
    thickness: 1.2,
    color: rgb(0.15, 0.15, 0.19),
  });
  y -= 4;
  drawTotalRow('Total Due', formatInvoiceMoney(totals.total, data.currency), true);

  // Payment QR + Notes side by side (move to next page if close to bottom margin)
  const hasFooterExtras = Boolean(qrImg || data.notes.trim() || data.paymentLink?.trim());
  if (hasFooterExtras && y < 140) {
    startContinuationPage(false);
  }
  const footerY = y - 14;
  if (qrImg) {
    page.drawImage(qrImg, { x: pageW - margin - 78, y: footerY - 68, width: 78, height: 78 });
    drawText(page, 'Scan to pay', {
      x: pageW - margin - 66,
      y: footerY - 79,
      size: 7.5,
      font: bold,
      color: rgb(0.35, 0.35, 0.42),
    });
  }

  if (data.notes.trim() || data.paymentLink?.trim()) {
    let ny = footerY;
    const notesW = qrImg ? contentW - 100 : contentW;
    drawText(page, 'NOTES & PAYMENT TERMS', { x: margin, y: ny, size: 8.5, font: bold, color: rgb(0.45, 0.45, 0.5) });
    ny -= 14;
    if (data.notes.trim()) {
      for (const line of wrapLines(data.notes, regular, 9.5, notesW).slice(0, 5)) {
        drawText(page, line, { x: margin, y: ny, size: 9.5, font: regular, color: rgb(0.32, 0.32, 0.38) });
        ny -= 13;
      }
    }
    if (data.paymentLink?.trim()) {
      for (const ln of wrapLines(`Pay online: ${data.paymentLink.trim()}`, regular, 8.5, notesW).slice(0, 2)) {
        drawText(page, ln, {
          x: margin,
          y: ny - 2,
          size: 8.5,
          font: regular,
          color: accent,
        });
        ny -= 11.5;
      }
    }
  }

  drawInvoiceFooter();

  return pdf.save();
}

/** Generate a multi-template, ATS-ready international Resume / CV PDF via pdf-lib */
export async function buildTemplateResumePdf(data: ExtendedResumeData): Promise<Uint8Array> {
  const [pageW, pageH] = DIMS[data.pageSize ?? 'a4'];
  const accentHex = data.accentHex || '#c23824';
  const accent = hexToRgbColor(accentHex);
  const accentTint = tintHex(accentHex, 0.93);
  const darkInk = rgb(0.11, 0.12, 0.16);
  const bodyInk = rgb(0.22, 0.23, 0.28);
  const mutedInk = rgb(0.42, 0.44, 0.5);

  const pdf = await PDFDocument.create();
  pdf.setTitle(sanitizeWinAnsi(`${data.fullName || 'Resume'} - CV`));
  pdf.setCreator('AmchiPDF Resume Builder');
  await prepareText(pdf, data);

  const regular = await pdf.embedFont(
    data.fontId === 'serif'
      ? StandardFonts.TimesRoman
      : data.fontId === 'mono'
      ? StandardFonts.Courier
      : StandardFonts.Helvetica
  );
  const bold = await pdf.embedFont(
    data.fontId === 'serif'
      ? StandardFonts.TimesRomanBold
      : data.fontId === 'mono'
      ? StandardFonts.CourierBold
      : StandardFonts.HelveticaBold
  );

  const photoImg = await embedDataUrlImage(pdf, data.photoDataUrl);
  const contactParts = [data.email, data.phone, data.location, data.linkedin, data.website]
    .map((s) => s.trim())
    .filter(Boolean);
  const contactLine = contactParts.join('  |  ');

  // Helper to render experience/projects/education blocks cleanly inside any column
  const drawRichSection = (
    pageRef: { page: PDFPage; y: number },
    title: string,
    x: number,
    width: number,
    minBottom: number,
    onNewPage: () => void,
    style: 'rule' | 'pill' | 'underline'
  ) => {
    if (pageRef.y - 34 < minBottom) onNewPage();
    if (style === 'pill') {
      pageRef.page.drawRectangle({ x, y: pageRef.y - 4, width, height: 18, color: accentTint });
      drawText(pageRef.page, title.toUpperCase(), { x: x + 6, y: pageRef.y + 1, size: 9, font: bold, color: accent });
      pageRef.y -= 18;
    } else {
      drawText(pageRef.page, title.toUpperCase(), {
        x,
        y: pageRef.y,
        size: 9.8,
        font: bold,
        color: style === 'underline' ? accent : darkInk,
      });
      pageRef.y -= 5;
      pageRef.page.drawLine({
        start: { x, y: pageRef.y },
        end: { x: x + width, y: pageRef.y },
        thickness: style === 'underline' ? 1.1 : 0.6,
        color: style === 'underline' ? accent : rgb(0.83, 0.84, 0.89),
      });
      pageRef.y -= 13;
    }
  };

  // EXECUTIVE SIDEBAR (2-column layout)
  if (data.templateId === 'executive-sidebar') {
    const sideW = 178;
    const mainX = sideW + 24;
    const mainW = pageW - mainX - 34;
    const page = pdf.addPage([pageW, pageH]);

    // Left sidebar fill
    page.drawRectangle({ x: 0, y: 0, width: sideW, height: pageH, color: rgb(0.11, 0.13, 0.18) });
    page.drawRectangle({ x: sideW - 3, y: 0, width: 3, height: pageH, color: accent });

    let sy = pageH - 46;
    if (photoImg) {
      const sz = 78;
      page.drawImage(photoImg, { x: (sideW - sz) / 2, y: sy - sz, width: sz, height: sz });
      sy -= sz + 18;
    }

    const sideMinY = 28;
    const sideHeading = (txt: string): boolean => {
      if (sy < sideMinY + 26) return false;
      drawText(page, txt.toUpperCase(), { x: 18, y: sy, size: 8.5, font: bold, color: rgb(0.95, 0.96, 0.98) });
      sy -= 5;
      page.drawLine({ start: { x: 18, y: sy }, end: { x: sideW - 20, y: sy }, thickness: 0.7, color: accent });
      sy -= 13;
      return true;
    };

    if (contactParts.length > 0 && sideHeading('Contact')) {
      for (const part of contactParts) {
        if (sy < sideMinY) break;
        for (const ln of wrapLines(part, regular, 8.2, sideW - 34)) {
          if (sy < sideMinY) break;
          drawText(page, ln, { x: 18, y: sy, size: 8.2, font: regular, color: rgb(0.82, 0.84, 0.9) });
          sy -= 11.5;
        }
        sy -= 2;
      }
      sy -= 12;
    }

    const skillTokens = data.skills.split(',').map((s) => s.trim()).filter(Boolean);
    if (skillTokens.length > 0 && sideHeading('Skills')) {
      for (const sk of skillTokens.slice(0, 24)) {
        if (sy < sideMinY) break;
        for (const ln of wrapLines(`- ${sk}`, regular, 8.4, sideW - 34)) {
          if (sy < sideMinY) break;
          drawText(page, ln, { x: 18, y: sy, size: 8.4, font: regular, color: rgb(0.86, 0.88, 0.93) });
          sy -= 12;
        }
      }
      sy -= 12;
    }

    if (data.languages.length > 0 && sideHeading('Languages')) {
      for (const lang of data.languages) {
        if (!lang.name.trim() || sy < sideMinY) continue;
        drawText(page, truncateToWidth(`${lang.name} (${lang.level})`, regular, 8.4, sideW - 34), {
          x: 18,
          y: sy,
          size: 8.4,
          font: regular,
          color: rgb(0.86, 0.88, 0.93),
        });
        sy -= 12.5;
      }
      sy -= 12;
    }

    if (data.certifications.length > 0 && sideHeading('Certifications')) {
      for (const cert of data.certifications) {
        if (!cert.name.trim() || sy < sideMinY) continue;
        for (const ln of wrapLines(`${cert.name}${cert.year ? ` (${cert.year})` : ''}`, bold, 8, sideW - 34)) {
          if (sy < sideMinY) break;
          drawText(page, ln, { x: 18, y: sy, size: 8, font: bold, color: rgb(0.95, 0.96, 0.98) });
          sy -= 10.5;
        }
        if (cert.issuer.trim() && sy >= sideMinY) {
          drawText(page, truncateToWidth(cert.issuer, regular, 7.5, sideW - 34), {
            x: 18,
            y: sy,
            size: 7.5,
            font: regular,
            color: rgb(0.75, 0.78, 0.85),
          });
          sy -= 12;
        }
      }
    }

    // Main column
    const ref = { page, y: pageH - 48 };
    const ensureMain = () => {
      ref.page = pdf.addPage([pageW, pageH]);
      ref.page.drawRectangle({ x: 0, y: 0, width: sideW, height: pageH, color: rgb(0.11, 0.13, 0.18) });
      ref.page.drawRectangle({ x: sideW - 3, y: 0, width: 3, height: pageH, color: accent });
      ref.y = pageH - 44;
    };

    drawText(ref.page, sanitizeWinAnsi(data.fullName || 'Your Name'), {
      x: mainX,
      y: ref.y,
      size: 22,
      font: bold,
      color: darkInk,
    });
    ref.y -= 18;
    if (data.headline.trim()) {
      drawText(ref.page, sanitizeWinAnsi(data.headline), {
        x: mainX,
        y: ref.y,
        size: 11.5,
        font: bold,
        color: accent,
      });
      ref.y -= 22;
    }

    if (data.summary.trim()) {
      drawRichSection(ref, 'Profile Summary', mainX, mainW, 40, ensureMain, 'underline');
      for (const ln of wrapLines(data.summary, regular, 9.5, mainW)) {
        if (ref.y < 42) ensureMain();
        drawText(ref.page, ln, { x: mainX, y: ref.y, size: 9.5, font: regular, color: bodyInk });
        ref.y -= 13;
      }
      ref.y -= 12;
    }

    if (data.experience.some((e) => e.role.trim() || e.company.trim())) {
      drawRichSection(ref, 'Experience', mainX, mainW, 46, ensureMain, 'underline');
      for (const exp of data.experience) {
        if (!exp.role.trim() && !exp.company.trim()) continue;
        if (ref.y < 60) ensureMain();
        const periodTxt = sanitizeWinAnsi(exp.period.trim());
        const pw = periodTxt ? textWidth(regular, periodTxt, 8.5) : 0;
        const maxLeftW = periodTxt ? mainW - pw - 10 : mainW;
        drawText(ref.page, truncateToWidth(`${exp.role}${exp.company ? ` — ${exp.company}` : ''}`, bold, 10.2, maxLeftW), {
          x: mainX,
          y: ref.y,
          size: 10.2,
          font: bold,
          color: darkInk,
        });
        if (periodTxt) {
          drawText(ref.page, periodTxt, {
            x: mainX + mainW - pw,
            y: ref.y,
            size: 8.5,
            font: regular,
            color: mutedInk,
          });
        }
        ref.y -= 13.5;
        for (const b of exp.bullets.split('\n').map((l) => l.replace(/^[-*•]\s*/, '').trim()).filter(Boolean)) {
          const wrapped = wrapLines(b, regular, 9, mainW - 12);
          for (let i = 0; i < wrapped.length; i++) {
            if (ref.y < 40) ensureMain();
            if (i === 0) drawText(ref.page, '-', { x: mainX + 1, y: ref.y, size: 9, font: bold, color: accent });
            drawText(ref.page, wrapped[i], { x: mainX + 11, y: ref.y, size: 9, font: regular, color: bodyInk });
            ref.y -= 12.2;
          }
        }
        ref.y -= 9;
      }
    }

    if (data.projects.some((p) => p.name.trim())) {
      drawRichSection(ref, 'Key Projects', mainX, mainW, 42, ensureMain, 'underline');
      for (const proj of data.projects) {
        if (!proj.name.trim()) continue;
        if (ref.y < 52) ensureMain();
        drawText(ref.page, sanitizeWinAnsi(`${proj.name}${proj.tech ? ` · ${proj.tech}` : ''}`), {
          x: mainX,
          y: ref.y,
          size: 9.8,
          font: bold,
          color: darkInk,
        });
        ref.y -= 12.5;
        for (const ln of wrapLines(proj.description, regular, 8.9, mainW)) {
          if (ref.y < 40) ensureMain();
          drawText(ref.page, ln, { x: mainX, y: ref.y, size: 8.9, font: regular, color: bodyInk });
          ref.y -= 12;
        }
        ref.y -= 6;
      }
    }

    if (data.education.some((e) => e.degree.trim() || e.school.trim())) {
      drawRichSection(ref, 'Education', mainX, mainW, 40, ensureMain, 'underline');
      for (const ed of data.education) {
        if (!ed.degree.trim() && !ed.school.trim()) continue;
        if (ref.y < 44) ensureMain();
        const yearTxt = sanitizeWinAnsi(ed.year.trim());
        const yw = yearTxt ? textWidth(regular, yearTxt, 8.5) : 0;
        drawText(ref.page, truncateToWidth(ed.degree, bold, 9.8, yearTxt ? mainW - yw - 10 : mainW), {
          x: mainX,
          y: ref.y,
          size: 9.8,
          font: bold,
          color: darkInk,
        });
        if (yearTxt) {
          drawText(ref.page, yearTxt, { x: mainX + mainW - yw, y: ref.y, size: 8.5, font: regular, color: mutedInk });
        }
        ref.y -= 12.5;
        drawText(ref.page, sanitizeWinAnsi(`${ed.school}${ed.details ? ` · ${ed.details}` : ''}`), {
          x: mainX,
          y: ref.y,
          size: 9,
          font: regular,
          color: mutedInk,
        });
        ref.y -= 15;
      }
    }

    if (data.awards.trim()) {
      drawRichSection(ref, 'Awards & Recognition', mainX, mainW, 38, ensureMain, 'underline');
      for (const ln of wrapLines(data.awards, regular, 9, mainW)) {
        if (ref.y < 40) ensureMain();
        drawText(ref.page, ln, { x: mainX, y: ref.y, size: 9, font: regular, color: bodyInk });
        ref.y -= 12;
      }
    }

    return pdf.save();
  }

  // SINGLE-COLUMN & BANNER TEMPLATES
  const margin = 44;
  const contentW = pageW - margin * 2;
  const ref = { page: pdf.addPage([pageW, pageH]), y: pageH - 48 };
  const onNewPage = () => {
    ref.page = pdf.addPage([pageW, pageH]);
    ref.y = pageH - 44;
  };

  const sectionStyle: 'rule' | 'pill' | 'underline' =
    data.templateId === 'tech-developer'
      ? 'pill'
      : data.templateId === 'modern-accent' || data.templateId === 'creative-bold'
      ? 'underline'
      : 'rule';

  if (data.templateId === 'creative-bold') {
    const bannerH = 98;
    ref.page.drawRectangle({ x: 0, y: pageH - bannerH, width: pageW, height: bannerH, color: rgb(0.11, 0.12, 0.17) });
    ref.page.drawRectangle({ x: 0, y: pageH - bannerH - 4, width: pageW, height: 4, color: accent });
    const textX = photoImg ? margin + 74 : margin;
    if (photoImg) {
      ref.page.drawImage(photoImg, { x: margin, y: pageH - bannerH + 17, width: 62, height: 62 });
    }
    drawText(ref.page, sanitizeWinAnsi(data.fullName || 'Your Name'), {
      x: textX,
      y: pageH - 42,
      size: 24,
      font: bold,
      color: rgb(1, 1, 1),
    });
    if (data.headline.trim()) {
      drawText(ref.page, sanitizeWinAnsi(data.headline), {
        x: textX,
        y: pageH - 61,
        size: 11.5,
        font: bold,
        color: accentTint,
      });
    }
    if (contactLine) {
      let cy = pageH - 78;
      for (const ln of wrapLines(contactLine, regular, 8.3, pageW - textX - margin).slice(0, 2)) {
        drawText(ref.page, ln, {
          x: textX,
          y: cy,
          size: 8.3,
          font: regular,
          color: rgb(0.84, 0.86, 0.91),
        });
        cy -= 10.5;
      }
    }
    ref.y = pageH - bannerH - 26;
  } else if (data.templateId === 'modern-accent') {
    ref.page.drawRectangle({ x: 0, y: pageH - 12, width: pageW, height: 12, color: accent });
    const textW = photoImg ? contentW - 72 : contentW;
    if (photoImg) {
      ref.page.drawImage(photoImg, { x: pageW - margin - 58, y: pageH - 84, width: 58, height: 58 });
    }
    drawText(ref.page, sanitizeWinAnsi(data.fullName || 'Your Name'), {
      x: margin,
      y: ref.y,
      size: 24,
      font: bold,
      color: darkInk,
    });
    ref.y -= 19;
    if (data.headline.trim()) {
      drawText(ref.page, sanitizeWinAnsi(data.headline), {
        x: margin,
        y: ref.y,
        size: 11.5,
        font: bold,
        color: accent,
      });
      ref.y -= 15;
    }
    if (contactLine) {
      for (const ln of wrapLines(contactLine, regular, 9, textW)) {
        drawText(ref.page, ln, { x: margin, y: ref.y, size: 9, font: regular, color: mutedInk });
        ref.y -= 12.5;
      }
    }
    ref.y -= 10;
  } else if (data.templateId === 'minimal-nordic') {
    const nm = sanitizeWinAnsi(data.fullName || 'Your Name');
    const nmW = textWidth(bold, nm, 22);
    drawText(ref.page, nm, { x: (pageW - nmW) / 2, y: ref.y, size: 22, font: bold, color: darkInk });
    ref.y -= 18;
    if (data.headline.trim()) {
      const hl = sanitizeWinAnsi(data.headline);
      const hlW = textWidth(regular, hl, 11);
      drawText(ref.page, hl, { x: (pageW - hlW) / 2, y: ref.y, size: 11, font: regular, color: accent });
      ref.y -= 15;
    }
    if (contactLine) {
      for (const cLine of wrapLines(contactLine, regular, 8.8, contentW).slice(0, 2)) {
        const cw = textWidth(regular, cLine, 8.8);
        drawText(ref.page, cLine, { x: Math.max(margin, (pageW - cw) / 2), y: ref.y, size: 8.8, font: regular, color: mutedInk });
        ref.y -= 12.5;
      }
      ref.y -= 2;
    }
    ref.page.drawLine({ start: { x: margin, y: ref.y }, end: { x: pageW - margin, y: ref.y }, thickness: 0.7, color: rgb(0.75, 0.76, 0.82) });
    ref.y -= 20;
  } else {
    // classic-ats & tech-developer
    if (photoImg && data.templateId === 'tech-developer') {
      ref.page.drawImage(photoImg, { x: pageW - margin - 54, y: pageH - 86, width: 54, height: 54 });
    }
    drawText(ref.page, sanitizeWinAnsi(data.fullName || 'Your Name'), {
      x: margin,
      y: ref.y,
      size: 23,
      font: bold,
      color: darkInk,
    });
    ref.y -= 19;
    if (data.headline.trim()) {
      drawText(ref.page, sanitizeWinAnsi(data.headline), {
        x: margin,
        y: ref.y,
        size: 11.5,
        font: bold,
        color: accent,
      });
      ref.y -= 15;
    }
    if (contactLine) {
      for (const ln of wrapLines(contactLine, regular, 9, contentW)) {
        drawText(ref.page, ln, { x: margin, y: ref.y, size: 9, font: regular, color: mutedInk });
        ref.y -= 12.5;
      }
    }
    ref.y -= 6;
    ref.page.drawLine({
      start: { x: margin, y: ref.y },
      end: { x: pageW - margin, y: ref.y },
      thickness: 1.4,
      color: accent,
    });
    ref.y -= 18;
  }

  // Body Sections
  if (data.summary.trim()) {
    drawRichSection(ref, 'Professional Summary', margin, contentW, 44, onNewPage, sectionStyle);
    for (const ln of wrapLines(data.summary, regular, 9.7, contentW)) {
      if (ref.y < 44) onNewPage();
      drawText(ref.page, ln, { x: margin, y: ref.y, size: 9.7, font: regular, color: bodyInk });
      ref.y -= 13.5;
    }
    ref.y -= 10;
  }

  if (data.experience.some((e) => e.role.trim() || e.company.trim())) {
    drawRichSection(ref, 'Experience', margin, contentW, 48, onNewPage, sectionStyle);
    for (const exp of data.experience) {
      if (!exp.role.trim() && !exp.company.trim()) continue;
      if (ref.y < 58) onNewPage();
      const head = `${exp.role}${exp.company ? ` — ${exp.company}` : ''}${exp.location ? ` (${exp.location})` : ''}`;
      const periodTxt = sanitizeWinAnsi(exp.period.trim());
      const pw = periodTxt ? textWidth(regular, periodTxt, 9) : 0;
      drawText(ref.page, truncateToWidth(head, bold, 10.6, periodTxt ? contentW - pw - 10 : contentW), {
        x: margin,
        y: ref.y,
        size: 10.6,
        font: bold,
        color: darkInk,
      });
      if (periodTxt) {
        drawText(ref.page, periodTxt, {
          x: pageW - margin - pw,
          y: ref.y,
          size: 9,
          font: regular,
          color: mutedInk,
        });
      }
      ref.y -= 14;
      for (const b of exp.bullets.split('\n').map((l) => l.replace(/^[-*•]\s*/, '').trim()).filter(Boolean)) {
        const wrapped = wrapLines(b, regular, 9.4, contentW - 14);
        for (let i = 0; i < wrapped.length; i++) {
          if (ref.y < 44) onNewPage();
          if (i === 0) drawText(ref.page, '-', { x: margin + 2, y: ref.y, size: 9.5, font: bold, color: accent });
          drawText(ref.page, wrapped[i], { x: margin + 13, y: ref.y, size: 9.4, font: regular, color: bodyInk });
          ref.y -= 12.8;
        }
      }
      ref.y -= 8;
    }
  }

  if (data.projects.some((p) => p.name.trim())) {
    drawRichSection(ref, 'Projects', margin, contentW, 44, onNewPage, sectionStyle);
    for (const proj of data.projects) {
      if (!proj.name.trim()) continue;
      if (ref.y < 52) onNewPage();
      const linkTxt = proj.link?.trim() ? truncateToWidth(proj.link.trim(), regular, 8.5, contentW * 0.42) : '';
      const lw = linkTxt ? textWidth(regular, linkTxt, 8.5) : 0;
      drawText(ref.page, 
        truncateToWidth(`${proj.name}${proj.tech ? ` · ${proj.tech}` : ''}`, bold, 10.2, linkTxt ? contentW - lw - 10 : contentW),
        {
          x: margin,
          y: ref.y,
          size: 10.2,
          font: bold,
          color: darkInk,
        }
      );
      if (linkTxt) {
        drawText(ref.page, linkTxt, {
          x: pageW - margin - lw,
          y: ref.y,
          size: 8.5,
          font: regular,
          color: accent,
        });
      }
      ref.y -= 13;
      for (const ln of wrapLines(proj.description, regular, 9.3, contentW)) {
        if (ref.y < 42) onNewPage();
        drawText(ref.page, ln, { x: margin, y: ref.y, size: 9.3, font: regular, color: bodyInk });
        ref.y -= 12.5;
      }
      ref.y -= 6;
    }
  }

  if (data.education.some((e) => e.degree.trim() || e.school.trim())) {
    drawRichSection(ref, 'Education', margin, contentW, 42, onNewPage, sectionStyle);
    for (const ed of data.education) {
      if (!ed.degree.trim() && !ed.school.trim()) continue;
      if (ref.y < 46) onNewPage();
      const edYear = sanitizeWinAnsi(ed.year.trim());
      const yw = edYear ? textWidth(regular, edYear, 9) : 0;
      drawText(ref.page, truncateToWidth(ed.degree, bold, 10.2, edYear ? contentW - yw - 10 : contentW), {
        x: margin,
        y: ref.y,
        size: 10.2,
        font: bold,
        color: darkInk,
      });
      if (edYear) {
        drawText(ref.page, edYear, { x: pageW - margin - yw, y: ref.y, size: 9, font: regular, color: mutedInk });
      }
      ref.y -= 13;
      drawText(ref.page, sanitizeWinAnsi(`${ed.school}${ed.details ? ` · ${ed.details}` : ''}`), {
        x: margin,
        y: ref.y,
        size: 9.4,
        font: regular,
        color: mutedInk,
      });
      ref.y -= 15;
    }
    ref.y -= 4;
  }

  if (data.skills.trim()) {
    drawRichSection(ref, 'Skills', margin, contentW, 42, onNewPage, sectionStyle);
    for (const ln of wrapLines(data.skills, regular, 9.4, contentW)) {
      if (ref.y < 42) onNewPage();
      drawText(ref.page, ln, { x: margin, y: ref.y, size: 9.4, font: regular, color: bodyInk });
      ref.y -= 13;
    }
    ref.y -= 8;
  }

  if (data.certifications.some((c) => c.name.trim())) {
    drawRichSection(ref, 'Certifications', margin, contentW, 42, onNewPage, sectionStyle);
    for (const cert of data.certifications) {
      if (!cert.name.trim()) continue;
      const certLine = `${cert.name}${cert.issuer ? ` — ${cert.issuer}` : ''}${cert.year ? ` (${cert.year})` : ''}`;
      for (const ln of wrapLines(certLine, regular, 9.3, contentW)) {
        if (ref.y < 42) onNewPage();
        drawText(ref.page, ln, { x: margin, y: ref.y, size: 9.3, font: regular, color: bodyInk });
        ref.y -= 13;
      }
    }
    ref.y -= 6;
  }

  if (data.languages.some((l) => l.name.trim())) {
    drawRichSection(ref, 'Languages', margin, contentW, 40, onNewPage, sectionStyle);
    const line = data.languages
      .filter((l) => l.name.trim())
      .map((l) => `${l.name} (${l.level})`)
      .join('  ·  ');
    for (const ln of wrapLines(line, regular, 9.3, contentW)) {
      if (ref.y < 42) onNewPage();
      drawText(ref.page, ln, { x: margin, y: ref.y, size: 9.3, font: regular, color: bodyInk });
      ref.y -= 13;
    }
    ref.y -= 6;
  }

  if (data.awards.trim()) {
    drawRichSection(ref, 'Awards & Recognition', margin, contentW, 40, onNewPage, sectionStyle);
    for (const ln of wrapLines(data.awards, regular, 9.3, contentW)) {
      if (ref.y < 42) onNewPage();
      drawText(ref.page, ln, { x: margin, y: ref.y, size: 9.3, font: regular, color: bodyInk });
      ref.y -= 13;
    }
  }

  return pdf.save();
}

/** Backward-compatible single-call ATS Resume PDF generator used by tests & external callers */
export async function buildResumePdf(data: ResumeData): Promise<Uint8Array> {
  return buildTemplateResumePdf({
    templateId: 'classic-ats',
    accentHex: '#c23824',
    fontId: 'sans',
    pageSize: data.pageSize ?? 'a4',
    fullName: data.fullName,
    headline: data.headline,
    email: data.contact,
    phone: '',
    location: '',
    linkedin: '',
    website: '',
    summary: data.summary,
    experience: data.experience,
    education: data.education,
    projects: [],
    skills: data.skills,
    certifications: [],
    languages: [],
    awards: '',
  });
}

/** Calculate cryptographically secure password entropy in bits */
export function estimatePasswordEntropy(password: string, poolSize: number): number {
  if (!password || poolSize <= 1) return 0;
  return Math.round(password.length * Math.log2(poolSize));
}

const PASSPHRASE_WORDS = [
  'amber', 'anchor', 'apple', 'atlas', 'aurora', 'beacon', 'breeze', 'bridge', 'canyon', 'cedar',
  'citadel', 'cloud', 'clover', 'cobalt', 'comet', 'copper', 'coral', 'crest', 'crystal', 'cypress',
  'delta', 'drift', 'ember', 'emerald', 'falcon', 'feather', 'fjord', 'forest', 'garden', 'glacier',
  'granite', 'harbor', 'hazel', 'horizon', 'island', 'ivory', 'jasmine', 'juniper', 'lantern', 'laurel',
  'legend', 'lemon', 'linen', 'lotus', 'marble', 'meadow', 'meteor', 'mirror', 'nectar', 'nebula',
  'nimbus', 'oak', 'oasis', 'olive', 'opal', 'orbit', 'orchid', 'pebble', 'phoenix', 'pine',
  'planet', 'prism', 'quartz', 'quiet', 'rapids', 'raven', 'redwood', 'ridge', 'ripple', 'river',
  'saffron', 'sailor', 'satin', 'shadow', 'sierra', 'silver', 'skyline', 'solace', 'spark', 'spruce',
  'summit', 'sunset', 'temple', 'thistle', 'thunder', 'timber', 'topaz', 'trail', 'tulip', 'valley',
  'velvet', 'voyage', 'willow', 'winter', 'wonder', 'zephyr',
];

/** Generate high-entropy memorable passphrases using Web Crypto CSPRNG */
export function generatePassphrase(options: {
  wordCount: number;
  separator: string;
  capitalize: boolean;
  includeNumber: boolean;
}): string {
  const count = Math.max(3, Math.min(10, options.wordCount));
  const rand = new Uint32Array(count + 1);
  crypto.getRandomValues(rand);
  const words = [];
  for (let i = 0; i < count; i++) {
    let w = PASSPHRASE_WORDS[rand[i] % PASSPHRASE_WORDS.length];
    if (options.capitalize) w = w.charAt(0).toUpperCase() + w.slice(1);
    words.push(w);
  }
  if (options.includeNumber) {
    words.push(String(rand[count] % 90 + 10));
  }
  return words.join(options.separator);
}

/** Count words, chars, reading/speaking time, and top keyword density */
export function analyzeTextStats(input: string) {
  const trimmed = input.trim();
  const wordsArr = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const words = wordsArr.length;
  const charsWithSpaces = input.length;
  const charsWithoutSpaces = input.replace(/\s+/g, '').length;
  const sentences = trimmed ? (trimmed.match(/[.!?]+(?:\s|$)/g) || []).length || 1 : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim()).length : 0;
  const readingMinutes = Math.max(0, Math.ceil(words / 225));
  const speakingMinutes = Math.max(0, Math.ceil(words / 140));

  const stop = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'are', 'you', 'your', 'from',
    'have', 'was', 'were', 'not', 'but', 'all', 'can', 'has', 'had', 'will',
    'one', 'our', 'their', 'into', 'about', 'they', 'them', 'been', 'what',
    'when', 'which', 'would', 'could', 'should', 'there', 'more', 'some',
    'than', 'then', 'also', 'just', 'over', 'such', 'only', 'very', 'its',
    'who', 'how', 'out', 'now', 'may', 'did', 'get', 'got', 'use', 'used',
    'she', 'her', 'him', 'his', 'any', 'each', 'most', 'other', 'these', 'those',
  ]);
  const freq = new Map<string, number>();
  for (const raw of wordsArr) {
    const clean = raw.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
    if (clean.length < 3 || stop.has(clean)) continue;
    freq.set(clean, (freq.get(clean) || 0) + 1);
  }
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({
      word,
      count,
      pct: words > 0 ? ((count / words) * 100).toFixed(1) : '0.0',
    }));

  return {
    words,
    charsWithSpaces,
    charsWithoutSpaces,
    sentences,
    paragraphs,
    readingMinutes,
    speakingMinutes,
    topKeywords,
  };
}

/** Recursively sort JSON object keys alphabetically */
export function sortJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJsonKeys);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortJsonKeys((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

/** Convert an array of JSON objects into RFC-4180 CSV text */
export function jsonArrayToCsv(value: unknown): string | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const rows = value.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && !Array.isArray(item)));
  if (rows.length === 0) return null;
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) => {
    const str = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  return [
    headers.map(esc).join(','),
    ...rows.map((r) => headers.map((h) => esc(r[h])).join(',')),
  ].join('\n');
}
