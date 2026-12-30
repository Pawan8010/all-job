import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ImagePlus,
  Pause,
  Play,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { ToolIconBadge } from '../ToolIconBadge';
import { ResumeBuilderWorkspace } from './ResumeBuilderWorkspace';
import { downloadBlob, formatBytes, sanitizeClientFilename } from '../../lib/files';
import {
  analyzeTextStats,
  buildInvoicePdf,
  calculateInvoiceTotals,
  estimatePasswordEntropy,
  formatInvoiceMoney,
  generatePassphrase,
  jsonArrayToCsv,
  sortJsonKeys,
  type InvoiceData,
} from '../../lib/globalPdfBuilders';
import type { DocPageSize } from '../../lib/trendingEngine';

export type GlobalUtilityToolId =
  | 'invoice-generator'
  | 'resume-builder'
  | 'word-counter'
  | 'password-generator'
  | 'json-formatter'
  | 'text-to-speech';

export function GlobalUtilityTools({ toolId }: { toolId: GlobalUtilityToolId }) {
  if (toolId === 'invoice-generator') return <InvoiceGeneratorWorkspace />;
  if (toolId === 'resume-builder') return <ResumeBuilderWorkspace />;
  if (toolId === 'word-counter') return <WordCounterWorkspace />;
  if (toolId === 'password-generator') return <PasswordGeneratorWorkspace />;
  if (toolId === 'json-formatter') return <JsonFormatterWorkspace />;
  return <TextToSpeechWorkspace />;
}

function HeaderBar({
  toolId,
  product,
  eyebrow,
  title,
  description,
}: {
  toolId: string;
  product: 'pdf' | 'word' | 'excel' | 'slides' | 'image' | 'sign' | 'ocr';
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-4" data-no-print="true">
      <ToolIconBadge toolId={toolId} product={product} size="lg" />
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-ink-muted">{eyebrow}</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-0.5 break-words">
          {title}
        </h1>
        <p className="text-[15px] text-ink-muted mt-1.5 max-w-2xl">{description}</p>
      </div>
    </div>
  );
}

const INVOICE_ACCENTS = ['#c23824', '#1d4ed8', '#15803d', '#4338ca', '#1e293b', '#0f766e'];
const INVOICE_DRAFT_KEY = 'amchipdf_invoice_draft_v2';

/* 1. FREE INVOICE GENERATOR (Logo, Payment QR, Shipping, Status Badge, Multi-Currency PDF) */
function InvoiceGeneratorWorkspace() {
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
  const [data, setData] = useState<InvoiceData>(() => {
    try {
      const saved = window.localStorage.getItem(INVOICE_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<InvoiceData>;
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          return {
            invoiceNumber: parsed.invoiceNumber || 'INV-2026-101',
            issueDate: parsed.issueDate || today,
            dueDate: parsed.dueDate || due,
            currency: parsed.currency || 'USD',
            fromName: parsed.fromName || '',
            fromAddress: parsed.fromAddress || '',
            toName: parsed.toName || '',
            toAddress: parsed.toAddress || '',
            items: parsed.items,
            taxPercent: parsed.taxPercent ?? 0,
            discountAmount: parsed.discountAmount ?? 0,
            shippingAmount: parsed.shippingAmount ?? 0,
            statusBadge: parsed.statusBadge || 'UNPAID',
            accentHex: parsed.accentHex || '#c23824',
            logoDataUrl: parsed.logoDataUrl,
            paymentLink: parsed.paymentLink || '',
            notes: parsed.notes || '',
            pageSize: parsed.pageSize || 'a4',
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      invoiceNumber: 'INV-2026-101',
      issueDate: today,
      dueDate: due,
      currency: 'USD',
      fromName: 'Studio Meridian LLC',
      fromAddress: '120 Harbor Avenue, Suite 400\nSan Francisco, CA 94105\nbilling@example.com',
      toName: 'Global Client Corp',
      toAddress: '45 King Street\nLondon EC2V 8BB, UK',
      items: [
        { description: 'Web Design & UI Development', quantity: 1, rate: 1200 },
        { description: 'SEO Setup & Speed Optimization', quantity: 1, rate: 450 },
      ],
      taxPercent: 0,
      discountAmount: 0,
      shippingAmount: 0,
      statusBadge: 'UNPAID',
      accentHex: '#c23824',
      paymentLink: '',
      notes: 'Payment due within 14 days via bank transfer. Thank you for your business!',
      pageSize: 'a4',
    };
  });
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(INVOICE_DRAFT_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data]);

  useEffect(() => {
    const link = (data.paymentLink || '').trim();
    if (!link) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(link, { width: 220, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [data.paymentLink]);

  const totals = useMemo(() => calculateInvoiceTotals(data), [data]);

  const updateItem = (idx: number, patch: Partial<InvoiceData['items'][number]>) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  };

  const handleLogoUpload = (file: File) => {
    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setStatus('Please upload a PNG or JPG logo image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setData((prev) => ({ ...prev, logoDataUrl: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const handleDownload = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const bytes = await buildInvoicePdf({ ...data, paymentQrDataUrl: qrDataUrl || undefined });
      const out = sanitizeClientFilename(`invoice-${data.invoiceNumber || 'draft'}`, 'pdf');
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), out);
      setStatus(`Downloaded ${out} (${formatBytes(bytes.byteLength)})`);
    } finally {
      setBusy(false);
    }
  };

  const accent = data.accentHex || '#c23824';

  return (
    <section className="max-w-[1260px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <HeaderBar
        toolId="invoice-generator"
        product="excel"
        eyebrow="Browser tool · Logo, Payment QR, Tax, Shipping & PDF"
        title="Free Invoice Generator (PDF)"
        description="Create branded multi-currency invoices with your logo, automatic tax/discount/shipping math, payment status badge, and an embedded Scan-to-Pay QR code."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface border border-line rounded-[var(--radius-xs)] p-5 space-y-5" data-no-print="true">
          {/* Brand Logo + Accent Color + Status */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="min-h-[38px] px-3.5 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:border-line-strong text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" /> {data.logoDataUrl ? 'Change Logo' : 'Upload Logo'}
              </button>
              {data.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setData((prev) => ({ ...prev, logoDataUrl: undefined }))}
                  className="text-[12px] text-bad-text hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" /> Remove
                </button>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.[0]) handleLogoUpload(e.target.files[0]);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {INVOICE_ACCENTS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Set invoice color ${hex}`}
                  onClick={() => setData((prev) => ({ ...prev, accentHex: hex }))}
                  className={`w-5 h-5 rounded-full cursor-pointer ${
                    accent === hex ? 'ring-2 ring-offset-2 ring-ink' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <select
                value={data.statusBadge || 'UNPAID'}
                onChange={(e) =>
                  setData({ ...data, statusBadge: e.target.value as InvoiceData['statusBadge'] })
                }
                aria-label="Invoice payment status"
                className="ml-2 min-h-[32px] px-2 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12px] font-semibold text-ink"
              >
                <option value="UNPAID">UNPAID</option>
                <option value="PAID">PAID</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Invoice #</label>
              <input
                type="text"
                value={data.invoiceNumber}
                onChange={(e) => setData({ ...data, invoiceNumber: e.target.value })}
                className="w-full min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Issue Date</label>
              <input
                type="date"
                value={data.issueDate}
                onChange={(e) => setData({ ...data, issueDate: e.target.value })}
                className="w-full min-h-[38px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Due Date</label>
              <input
                type="date"
                value={data.dueDate}
                onChange={(e) => setData({ ...data, dueDate: e.target.value })}
                className="w-full min-h-[38px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Currency</label>
              <select
                value={data.currency}
                onChange={(e) => setData({ ...data, currency: e.target.value as InvoiceData['currency'] })}
                className="w-full min-h-[38px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              >
                {['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-ink-muted">From (Your Business)</label>
              <input
                type="text"
                value={data.fromName}
                onChange={(e) => setData({ ...data, fromName: e.target.value })}
                className="w-full min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink font-medium"
              />
              <textarea
                rows={3}
                value={data.fromAddress}
                onChange={(e) => setData({ ...data, fromAddress: e.target.value })}
                className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-ink-muted">Bill To (Client)</label>
              <input
                type="text"
                value={data.toName}
                onChange={(e) => setData({ ...data, toName: e.target.value })}
                className="w-full min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink font-medium"
              />
              <textarea
                rows={3}
                value={data.toAddress}
                onChange={(e) => setData({ ...data, toAddress: e.target.value })}
                className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold text-ink-muted uppercase tracking-wider">Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setData((prev) => ({
                    ...prev,
                    items: [...prev.items, { description: 'New Service', quantity: 1, rate: 100 }],
                  }))
                }
                className="text-[13px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add row
              </button>
            </div>
            <div className="space-y-2">
              {data.items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateItem(idx, { description: e.target.value })}
                    aria-label="Item description"
                    className="col-span-6 min-h-[38px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
                  />
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={item.quantity}
                    onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                    aria-label="Quantity"
                    className="col-span-2 min-h-[38px] px-2 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={item.rate}
                    onChange={(e) => updateItem(idx, { rate: Number(e.target.value) })}
                    aria-label="Unit rate"
                    className="col-span-3 min-h-[38px] px-2 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Remove item"
                    disabled={data.items.length <= 1}
                    onClick={() =>
                      setData((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))
                    }
                    className="col-span-1 h-9 inline-flex items-center justify-center text-ink-subtle hover:text-bad-text disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Tax (%)</label>
              <input
                type="number"
                min={0}
                max={60}
                step={0.5}
                value={data.taxPercent}
                onChange={(e) => setData({ ...data, taxPercent: Number(e.target.value) || 0 })}
                className="w-full min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Discount</label>
              <input
                type="number"
                min={0}
                step={1}
                value={data.discountAmount}
                onChange={(e) => setData({ ...data, discountAmount: Number(e.target.value) || 0 })}
                className="w-full min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Shipping</label>
              <input
                type="number"
                min={0}
                step={1}
                value={data.shippingAmount || 0}
                onChange={(e) => setData({ ...data, shippingAmount: Number(e.target.value) || 0 })}
                className="w-full min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Page size</label>
              <select
                value={data.pageSize}
                onChange={(e) => setData({ ...data, pageSize: e.target.value as DocPageSize })}
                className="w-full min-h-[38px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              >
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-ink-muted mb-1">
              Payment Link / UPI URI (auto-generates Scan-to-Pay QR code on PDF)
            </label>
            <input
              type="text"
              value={data.paymentLink || ''}
              onChange={(e) => setData({ ...data, paymentLink: e.target.value })}
              placeholder="https://paypal.me/yourname  or  upi://pay?pa=name@bank&pn=Business"
              className="w-full min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-ink-muted mb-1">Notes / Payment Terms</label>
            <textarea
              rows={2}
              value={data.notes}
              onChange={(e) => setData({ ...data, notes: e.target.value })}
              className="w-full p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
            />
          </div>
        </div>

        {/* Live invoice paper preview */}
        <div className="lg:col-span-5 flex flex-col gap-4 sticky top-[76px]">
          <div className="bg-white text-[#1b1d24] border border-line rounded-[var(--radius-xs)] overflow-hidden shadow-[var(--shadow-1)]">
            <div className="h-2.5" style={{ backgroundColor: accent }} />
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {data.logoDataUrl && (
                    <img src={data.logoDataUrl} alt="Business logo" className="h-10 w-auto max-w-[90px] object-contain" />
                  )}
                  <div>
                    <p className="font-display text-2xl font-bold text-[#12151e]">INVOICE</p>
                    <p className="text-[11.5px] text-gray-500 mt-0.5 tabular-nums">
                      Issued {data.issueDate} · Due {data.dueDate}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[13px] font-bold tabular-nums" style={{ color: accent }}>
                    #{data.invoiceNumber}
                  </p>
                  <span
                    className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold text-white"
                    style={{
                      backgroundColor:
                        data.statusBadge === 'PAID'
                          ? '#15803d'
                          : data.statusBadge === 'DRAFT'
                          ? '#64748b'
                          : accent,
                    }}
                  >
                    {data.statusBadge || 'UNPAID'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-[12px] border-y border-gray-200 py-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">From</p>
                  <p className="font-semibold text-[#12151e] mt-0.5">{data.fromName}</p>
                  <p className="text-gray-600 whitespace-pre-line">{data.fromAddress}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Bill To</p>
                  <p className="font-semibold text-[#12151e] mt-0.5">{data.toName}</p>
                  <p className="text-gray-600 whitespace-pre-line">{data.toAddress}</p>
                </div>
              </div>

              <div className="space-y-2 text-[12.5px]">
                {data.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2">
                    <span className="text-[#1f2937] truncate">
                      {it.description} <span className="text-gray-400">×{it.quantity}</span>
                    </span>
                    <span className="font-semibold text-[#12151e] tabular-nums">
                      {formatInvoiceMoney(it.quantity * it.rate, data.currency)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-200 pt-3 space-y-1.5 text-[12.5px]">
                <div className="flex justify-between text-gray-600 tabular-nums">
                  <span>Subtotal</span>
                  <span>{formatInvoiceMoney(totals.subtotal, data.currency)}</span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-gray-600 tabular-nums">
                    <span>Discount</span>
                    <span>-{formatInvoiceMoney(totals.discount, data.currency)}</span>
                  </div>
                )}
                {data.taxPercent > 0 && (
                  <div className="flex justify-between text-gray-600 tabular-nums">
                    <span>Tax ({data.taxPercent}%)</span>
                    <span>{formatInvoiceMoney(totals.tax, data.currency)}</span>
                  </div>
                )}
                {totals.shipping > 0 && (
                  <div className="flex justify-between text-gray-600 tabular-nums">
                    <span>Shipping</span>
                    <span>{formatInvoiceMoney(totals.shipping, data.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[16px] font-bold text-[#12151e] pt-1.5 border-t border-gray-300 tabular-nums">
                  <span>Total Due</span>
                  <span style={{ color: accent }}>{formatInvoiceMoney(totals.total, data.currency)}</span>
                </div>
              </div>

              {(qrDataUrl || data.notes) && (
                <div className="pt-2 border-t border-gray-200 flex items-end justify-between gap-3">
                  <p className="text-[11px] text-gray-600 leading-relaxed flex-1">{data.notes}</p>
                  {qrDataUrl && (
                    <div className="text-center shrink-0">
                      <img src={qrDataUrl} alt="Scan to pay QR" className="w-16 h-16 border border-gray-200 rounded p-0.5" />
                      <span className="block text-[9px] font-bold text-gray-500 mt-0.5">Scan to pay</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2.5" data-no-print="true">
            <button
              type="button"
              disabled={busy}
              onClick={handleDownload}
              className="flex-1 min-h-[46px] rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" /> {busy ? 'Building PDF...' : 'Download Invoice PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[46px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Print
            </button>
          </div>
          {status && (
            <p className="text-[13px] font-medium text-ok-text flex items-center gap-1.5 justify-center" data-no-print="true">
              <CheckCircle2 className="w-4 h-4" /> {status}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/* 2. WORD & CHARACTER COUNTER (Case transforms + SEO/Social character limit meters) */
function WordCounterWorkspace() {
  const [text, setText] = useState(
    'AmchiPDF makes everyday document work simple, fast, and free for everyone worldwide. Paste or type your article, essay, or email here to count words, characters, reading time, and top keywords in real time.'
  );
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => analyzeTextStats(text), [text]);

  const toTitleCase = (str: string) => str.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  const toSentenceCase = (str: string) => str.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
  const toCamelCase = (str: string) =>
    str
      .toLowerCase()
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr: string) => chr.toUpperCase());
  const toSnakeCase = (str: string) =>
    str.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const toKebabCase = (str: string) =>
    str.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const handleCopy = () => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const socialLimits = [
    { label: 'SEO Meta Title', max: 60 },
    { label: 'SEO Meta Desc', max: 160 },
    { label: 'X / Twitter Post', max: 280 },
    { label: 'LinkedIn Post', max: 3000 },
  ];

  return (
    <section className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <HeaderBar
        toolId="word-counter"
        product="word"
        eyebrow="Browser tool · SEO limits · Case converter & keyword density"
        title="Word & Character Counter"
        description="Count words, characters, sentences, paragraphs, reading/speaking time, SEO & social length limits, and convert text case privately in your browser."
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        {[
          ['Words', stats.words],
          ['Characters', stats.charsWithSpaces],
          ['No Spaces', stats.charsWithoutSpaces],
          ['Sentences', stats.sentences],
          ['Paragraphs', stats.paragraphs],
          ['Read Time', `${stats.readingMinutes} min`],
        ].map(([label, val]) => (
          <div key={String(label)} className="bg-surface border border-line rounded-[var(--radius-xs)] p-4 text-center">
            <p className="font-display text-2xl font-bold text-ink tabular-nums">{val}</p>
            <p className="text-[12px] text-ink-subtle mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-surface border border-line rounded-[var(--radius-xs)] p-4 space-y-3">
          <textarea
            rows={11}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type or paste your text here..."
            aria-label="Text to analyze"
            className="w-full p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[15px] leading-relaxed text-ink resize-y"
          />
          <div className="flex flex-wrap gap-1.5">
            {[
              ['UPPERCASE', () => setText(text.toUpperCase())],
              ['lowercase', () => setText(text.toLowerCase())],
              ['Title Case', () => setText(toTitleCase(text))],
              ['Sentence case', () => setText(toSentenceCase(text))],
              ['camelCase', () => setText(toCamelCase(text))],
              ['snake_case', () => setText(toSnakeCase(text))],
              ['kebab-case', () => setText(toKebabCase(text))],
              ['Clean Spaces', () => setText(text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim())],
            ].map(([label, fn]) => (
              <button
                key={String(label)}
                type="button"
                onClick={fn as () => void}
                className="min-h-[32px] px-2.5 rounded-[var(--radius-sm)] border border-line bg-surface-raised hover:border-line-strong text-[12px] font-medium text-ink cursor-pointer"
              >
                {String(label)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[36px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy text'}
            </button>
            <button
              type="button"
              onClick={() => downloadBlob(new Blob([text], { type: 'text/plain' }), sanitizeClientFilename('notes', 'txt'))}
              className="min-h-[36px] px-3.5 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[13px] font-medium text-ink cursor-pointer"
            >
              Download .txt
            </button>
            <button
              type="button"
              onClick={() => setText('')}
              className="min-h-[36px] px-3 rounded-[var(--radius-xs)] text-[13px] font-medium text-bad-text hover:bg-[var(--icon-rose-soft)] ml-auto cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-5">
            <h2 className="font-display text-[15px] font-bold text-ink mb-3">SEO &amp; Social Length</h2>
            <div className="space-y-3">
              {socialLimits.map((lim) => {
                const pct = Math.min(100, Math.round((stats.charsWithSpaces / lim.max) * 100));
                const over = stats.charsWithSpaces > lim.max;
                return (
                  <div key={lim.label}>
                    <div className="flex justify-between text-[12px] mb-1 tabular-nums">
                      <span className="font-medium text-ink">{lim.label}</span>
                      <span className={over ? 'font-bold text-bad-text' : 'text-ink-subtle'}>
                        {stats.charsWithSpaces}/{lim.max}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-raised overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${over ? 'bg-bad' : 'bg-ok'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-5">
            <h2 className="font-display text-[15px] font-bold text-ink mb-3">Top Keyword Density</h2>
            {stats.topKeywords.length === 0 ? (
              <p className="text-[13px] text-ink-subtle">Type a few words to analyze keyword frequency.</p>
            ) : (
              <ul className="space-y-2">
                {stats.topKeywords.map((kw) => (
                  <li key={kw.word} className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-ink truncate">{kw.word}</span>
                    <span className="text-ink-subtle tabular-nums shrink-0">
                      {kw.count}× ({kw.pct}%)
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 pt-3 border-t border-line text-[12.5px] text-ink-muted">
              Speaking time (~140 wpm): <strong className="text-ink tabular-nums">{stats.speakingMinutes} min</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* 3. STRONG PASSWORD & PASSPHRASE GENERATOR */
function PasswordGeneratorWorkspace() {
  const [mode, setMode] = useState<'random' | 'passphrase'>('random');
  const [length, setLength] = useState(18);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [noAmbiguous, setNoAmbiguous] = useState(true);
  const [wordCount, setWordCount] = useState(4);
  const [separator, setSeparator] = useState('-');
  const [capitalizeWords, setCapitalizeWords] = useState(true);
  const [includeNum, setIncludeNum] = useState(true);
  const [passwords, setPasswords] = useState<string[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const pool = useMemo(() => {
    let chars = '';
    if (lower) chars += noAmbiguous ? 'abcdefghijkmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
    if (upper) chars += noAmbiguous ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (digits) chars += noAmbiguous ? '23456789' : '0123456789';
    if (symbols) chars += '!@#$%^&*()-_=+[]{}?';
    return chars || 'abcdefghijkmnopqrstuvwxyz';
  }, [upper, lower, digits, symbols, noAmbiguous]);

  const generateBatch = () => {
    const arr: string[] = [];
    for (let k = 0; k < 5; k++) {
      if (mode === 'passphrase') {
        arr.push(
          generatePassphrase({
            wordCount,
            separator,
            capitalize: capitalizeWords,
            includeNumber: includeNum,
          })
        );
      } else {
        const rand = new Uint32Array(length);
        crypto.getRandomValues(rand);
        let pw = '';
        for (let i = 0; i < length; i++) pw += pool[rand[i] % pool.length];
        arr.push(pw);
      }
    }
    setPasswords(arr);
    setCopiedIdx(null);
  };

  useEffect(() => {
    generateBatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, length, pool, wordCount, separator, capitalizeWords, includeNum]);

  const entropy =
    mode === 'passphrase'
      ? Math.round(wordCount * Math.log2(96) + (includeNum ? 6.5 : 0))
      : estimatePasswordEntropy(passwords[0] || '', pool.length);
  const strength =
    entropy >= 90 ? 'Very Strong' : entropy >= 65 ? 'Strong' : entropy >= 45 ? 'Moderate' : 'Weak';

  return (
    <section className="max-w-[940px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <HeaderBar
        toolId="password-generator"
        product="sign"
        eyebrow="Browser tool · Random & Passphrase CSPRNG · Never stored"
        title="Strong Password Generator"
        description="Generate cryptographically random passwords or memorable high-entropy passphrases locally using Web Crypto. Zero values ever leave your browser."
      />

      <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-[var(--radius-xs)] bg-surface-raised border border-line">
            <button
              type="button"
              onClick={() => setMode('random')}
              className={`min-h-[34px] px-4 rounded-[6px] text-[13px] font-semibold cursor-pointer ${
                mode === 'random' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Random Password
            </button>
            <button
              type="button"
              onClick={() => setMode('passphrase')}
              className={`min-h-[34px] px-4 rounded-[6px] text-[13px] font-semibold cursor-pointer ${
                mode === 'passphrase' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Memorable Passphrase
            </button>
          </div>
          <button
            type="button"
            onClick={generateBatch}
            className="min-h-[40px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Regenerate
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <p className="font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-ok-text" /> Strength: <span className="text-ink">{strength}</span>
          </p>
          <p className="text-ink-muted tabular-nums">Estimated entropy: ~{entropy} bits</p>
        </div>

        <div className="space-y-2">
          {passwords.map((pw, idx) => (
            <div
              key={`${pw}-${idx}`}
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[var(--radius-xs)] border ${
                idx === 0 ? 'border-accent bg-surface-raised' : 'border-line bg-surface'
              }`}
            >
              <code className="font-mono text-[14px] sm:text-[15px] text-ink break-all">{pw}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(pw);
                  setCopiedIdx(idx);
                  setTimeout(() => setCopiedIdx(null), 1600);
                }}
                className="min-h-[34px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedIdx === idx ? <Check className="w-3.5 h-3.5 text-ok-text" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedIdx === idx ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-line space-y-4">
          {mode === 'random' ? (
            <>
              <div>
                <label className="block text-[13px] font-semibold text-ink mb-1.5 tabular-nums">
                  Password length: {length} characters
                </label>
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div className="flex flex-wrap gap-4 text-[13.5px] text-ink">
                {[
                  ['Uppercase (A-Z)', upper, setUpper],
                  ['Lowercase (a-z)', lower, setLower],
                  ['Numbers (0-9)', digits, setDigits],
                  ['Symbols (!@#$)', symbols, setSymbols],
                  ['Avoid ambiguous (0/O, 1/l)', noAmbiguous, setNoAmbiguous],
                ].map(([label, checked, setter]) => (
                  <label key={String(label)} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked as boolean}
                      onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                    />
                    <span>{String(label)}</span>
                  </label>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-end gap-5">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[13px] font-semibold text-ink mb-1.5 tabular-nums">
                  Word count: {wordCount} words
                </label>
                <input
                  type="range"
                  min={3}
                  max={8}
                  value={wordCount}
                  onChange={(e) => setWordCount(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-ink-muted mb-1">Separator</label>
                <select
                  value={separator}
                  onChange={(e) => setSeparator(e.target.value)}
                  className="min-h-[38px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
                >
                  <option value="-">Hyphen (-)</option>
                  <option value=".">Dot (.)</option>
                  <option value="_">Underscore (_)</option>
                  <option value=" ">Space</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-[13px] text-ink cursor-pointer pb-2">
                <input type="checkbox" checked={capitalizeWords} onChange={(e) => setCapitalizeWords(e.target.checked)} />
                <span>Capitalize</span>
              </label>
              <label className="inline-flex items-center gap-2 text-[13px] text-ink cursor-pointer pb-2">
                <input type="checkbox" checked={includeNum} onChange={(e) => setIncludeNum(e.target.checked)} />
                <span>Add number</span>
              </label>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* Recursive collapsible JSON Tree node */
function JsonTreeNode({ name, value, depth = 0 }: { name?: string; value: unknown; depth?: number }) {
  const [open, setOpen] = useState(depth < 2);
  const isArr = Array.isArray(value);
  const isObj = value !== null && typeof value === 'object';

  if (!isObj) {
    const color =
      typeof value === 'string'
        ? 'text-ok-text'
        : typeof value === 'number'
        ? 'text-amchi-word-text'
        : typeof value === 'boolean'
        ? 'text-accent-text'
        : 'text-ink-subtle';
    return (
      <div className="py-0.5 pl-4 font-mono text-[12.5px]">
        {name !== undefined && <span className="text-ink font-semibold">"{name}": </span>}
        <span className={color}>{typeof value === 'string' ? `"${value}"` : String(value)}</span>
      </div>
    );
  }

  const entries = isArr
    ? (value as unknown[]).map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div className="font-mono text-[12.5px] pl-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 py-0.5 hover:bg-surface-muted rounded px-1 cursor-pointer"
      >
        {open ? <ChevronDown className="w-3.5 h-3.5 text-ink-subtle" /> : <ChevronRight className="w-3.5 h-3.5 text-ink-subtle" />}
        {name !== undefined && <span className="text-ink font-semibold">"{name}": </span>}
        <span className="text-ink-subtle">
          {isArr ? `Array [${entries.length}]` : `Object {${entries.length}}`}
        </span>
      </button>
      {open && (
        <div className="border-l border-line ml-2 pl-2">
          {entries.map(([k, v]) => (
            <JsonTreeNode key={k} name={isArr ? undefined : k} value={v} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

/* 4. JSON FORMATTER, VALIDATOR, TREE VIEW & CSV EXPORT */
function JsonFormatterWorkspace() {
  const [input, setInput] = useState(
    '[\n  {"name": "Merge PDF", "category": "pdf", "local": true},\n  {"name": "Resume Builder", "category": "word", "local": true},\n  {"name": "Invoice Generator", "category": "excel", "local": true}\n]'
  );
  const [view, setView] = useState<'editor' | 'tree'>('editor');
  const [indent, setIndent] = useState<'2' | '4' | 'tab'>('2');
  const [copied, setCopied] = useState(false);

  const check = useMemo(() => {
    try {
      const parsed = JSON.parse(input);
      return { ok: true as const, parsed };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : 'Invalid JSON' };
    }
  }, [input]);

  const csvReady = useMemo(() => (check.ok ? jsonArrayToCsv(check.parsed) : null), [check]);
  const spaceVal = indent === 'tab' ? '\t' : Number(indent);

  const applyFormat = (mode: 'pretty' | 'minify' | 'sort') => {
    if (!check.ok) return;
    if (mode === 'pretty') setInput(JSON.stringify(check.parsed, null, spaceVal));
    if (mode === 'minify') setInput(JSON.stringify(check.parsed));
    if (mode === 'sort') setInput(JSON.stringify(sortJsonKeys(check.parsed), null, spaceVal));
  };

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <HeaderBar
        toolId="json-formatter"
        product="excel"
        eyebrow="Browser tool · Tree view · Validator · JSON → CSV"
        title="JSON Formatter & Validator"
        description="Beautify, minify, sort keys, inspect nested objects in an interactive collapsible tree view, and convert JSON arrays straight to CSV."
      />

      <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line mr-1">
            <button
              type="button"
              onClick={() => setView('editor')}
              className={`min-h-[34px] px-3 rounded-[6px] text-[12.5px] font-semibold cursor-pointer ${
                view === 'editor' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted'
              }`}
            >
              Editor
            </button>
            <button
              type="button"
              disabled={!check.ok}
              onClick={() => setView('tree')}
              className={`min-h-[34px] px-3 rounded-[6px] text-[12.5px] font-semibold cursor-pointer disabled:opacity-40 ${
                view === 'tree' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted'
              }`}
            >
              Tree View
            </button>
          </div>
          <button
            type="button"
            disabled={!check.ok}
            onClick={() => applyFormat('pretty')}
            className="min-h-[36px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-40 text-on-accent text-[13px] font-semibold cursor-pointer"
          >
            Beautify
          </button>
          <button
            type="button"
            disabled={!check.ok}
            onClick={() => applyFormat('minify')}
            className="min-h-[36px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised disabled:opacity-40 text-[13px] font-medium text-ink cursor-pointer"
          >
            Minify
          </button>
          <button
            type="button"
            disabled={!check.ok}
            onClick={() => applyFormat('sort')}
            className="min-h-[36px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised disabled:opacity-40 text-[13px] font-medium text-ink cursor-pointer"
          >
            Sort Keys
          </button>
          <select
            value={indent}
            onChange={(e) => setIndent(e.target.value as '2' | '4' | 'tab')}
            aria-label="Indentation style"
            className="min-h-[36px] px-2 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[12.5px] text-ink"
          >
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
            <option value="tab">Tab</option>
          </select>
          <button
            type="button"
            onClick={async () => {
              try {
                if (!navigator.clipboard) throw new Error('Clipboard unavailable');
                await navigator.clipboard.writeText(input);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              } catch {
                setCopied(false);
              }
            }}
            className="min-h-[36px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[12.5px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer ml-auto"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-ok-text" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          {csvReady && (
            <button
              type="button"
              onClick={() => downloadBlob(new Blob([csvReady], { type: 'text/csv' }), sanitizeClientFilename('data', 'csv'))}
              className="min-h-[36px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[12.5px] font-semibold text-amchi-excel-text cursor-pointer"
            >
              Export CSV
            </button>
          )}
          <button
            type="button"
            disabled={!check.ok}
            onClick={() => downloadBlob(new Blob([input], { type: 'application/json' }), sanitizeClientFilename('data', 'json'))}
            className="min-h-[36px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised disabled:opacity-40 text-[12.5px] font-medium text-ink cursor-pointer"
          >
            .json
          </button>
        </div>

        {view === 'editor' ? (
          <textarea
            rows={14}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            aria-label="JSON input"
            className="w-full p-3.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line font-mono text-[13px] leading-relaxed text-ink resize-y"
          />
        ) : (
          <div className="min-h-[320px] max-h-[520px] overflow-auto p-4 rounded-[var(--radius-xs)] bg-surface-raised border border-line">
            {check.ok && <JsonTreeNode value={check.parsed} />}
          </div>
        )}

        {check.ok ? (
          <p className="text-[13px] font-semibold text-ok-text flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Valid JSON ({formatBytes(input.length)})
          </p>
        ) : (
          <p className="text-[13px] font-semibold text-bad-text">Invalid JSON: {check.error}</p>
        )}
      </div>
    </section>
  );
}

/* 5. TEXT TO SPEECH READER */
function TextToSpeechWorkspace() {
  const [text, setText] = useState(
    'Welcome to AmchiPDF. Paste any document, article, or study notes here and listen aloud in natural voices across multiple languages.'
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceFilter, setVoiceFilter] = useState('');
  const [voiceURI, setVoiceURI] = useState('');
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!supported) return;
    const load = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      setVoiceURI((prev) => prev || list[0]?.voiceURI || '');
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  const filteredVoices = useMemo(() => {
    const q = voiceFilter.trim().toLowerCase();
    if (!q) return voices;
    return voices.filter((v) => v.name.toLowerCase().includes(q) || v.lang.toLowerCase().includes(q));
  }, [voices, voiceFilter]);

  const handleSpeak = () => {
    if (!supported || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    const chosen = voices.find((v) => v.voiceURI === voiceURI);
    if (chosen) utt.voice = chosen;
    utt.rate = rate;
    utt.pitch = pitch;
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utt);
  };

  return (
    <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <HeaderBar
        toolId="text-to-speech"
        product="ocr"
        eyebrow="Browser tool · International voices · Zero upload"
        title="Text to Speech Reader"
        description="Listen to articles, PDFs, study notes, and emails read aloud directly using your browser's built-in multilingual voices."
      />

      {!supported ? (
        <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-6 text-center text-[14px] text-ink-muted">
          Your current browser does not support Web Speech synthesis. Try Chrome, Edge, Safari, or Firefox.
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-[var(--radius-xs)] p-6 space-y-4">
          <textarea
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Text to read aloud"
            className="w-full p-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[15px] leading-relaxed text-ink resize-y"
          />
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Filter language</label>
              <input
                type="text"
                value={voiceFilter}
                onChange={(e) => setVoiceFilter(e.target.value)}
                placeholder="e.g. en, hi, es, fr..."
                className="w-full min-h-[40px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">Voice / Language</label>
              <select
                value={voiceURI}
                onChange={(e) => setVoiceURI(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
              >
                {filteredVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1 tabular-nums">
                Speed ({rate.toFixed(1)}×)
              </label>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1 tabular-nums">
                Pitch ({pitch.toFixed(1)})
              </label>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.1}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleSpeak}
              className="min-h-[42px] px-5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" /> {speaking ? 'Restart Reading' : 'Read Aloud'}
            </button>
            <button
              type="button"
              onClick={() => window.speechSynthesis.pause()}
              className="min-h-[42px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pause className="w-4 h-4" /> Pause
            </button>
            <button
              type="button"
              onClick={() => window.speechSynthesis.resume()}
              className="min-h-[42px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-medium text-ink cursor-pointer"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={() => {
                window.speechSynthesis.cancel();
                setSpeaking(false);
              }}
              className="min-h-[42px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[14px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" /> Stop
            </button>
            <button
              type="button"
              onClick={() => downloadBlob(new Blob([text], { type: 'text/plain' }), sanitizeClientFilename('speech-script', 'txt'))}
              className="min-h-[42px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[13px] font-medium text-ink ml-auto cursor-pointer"
            >
              Save .txt
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
