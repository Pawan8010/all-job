import { useState, type FormEvent } from 'react';
import { Check, Copy, ExternalLink, Mail, ShieldCheck } from 'lucide-react';

interface SiteInfoPageProps {
  onNavigate: (path: string) => void;
}

const SUPPORT_EMAIL = 'novesta111@gmail.com';
const OWNER_NAME = 'Pawan Rajput';
const OWNER_LOCATION = 'Jalgaon, Maharashtra, India';
const SOCIAL_LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/pawanrajput8010/' },
  { label: 'GitHub', href: 'https://github.com/Pawan8010/' },
  { label: 'Instagram', href: 'https://www.instagram.com/rajputpawan8010/' },
] as const;

export function AboutPage({ onNavigate }: SiteInfoPageProps) {
  return (
    <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[13px] text-ink-muted">AmchiPDF · About Us</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
        Fast, private document & utility tools for everyone
      </h1>
      <p className="text-[16px] leading-[1.65] text-ink-muted mt-4">
        AmchiPDF (part of the AmchiTools suite) is an independent web platform founded and operated by{' '}
        <span className="font-medium text-ink">{OWNER_NAME}</span> in {OWNER_LOCATION}. It is built to make everyday PDF, Office, image, writing, and calculation tasks quick, free, and respectful of your privacy — with no watermarks, subscriptions, or forced accounts.
      </p>

      <div className="mt-10 divide-y divide-line border-t border-b border-line">
        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            What we offer
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Our catalog brings together 70 focused tools under one clean interface: PDF merging, splitting, compression, rotation, organization, annotation, signing, watermarking, encryption, Word/Excel/PowerPoint conversion, image resizing and format conversion, resume and invoice builders, calculators, text utilities, and optional AI document helpers.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            Browser-first privacy by design
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Most AmchiPDF tools run directly inside your browser memory so your files never leave your device. When a conversion requires a server engine (such as PDF compression, Office conversion, or password encryption), uploads are verified by file signature, stored inside isolated temporary directories with a private access token, and deleted automatically shortly after processing.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            How the site stays free
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            We keep core tools free without paywalls by displaying clearly labeled advertisements in safe, content-surrounded areas. Ads are never placed inside file editors, upload dropzones, privacy pages, terms of service, contact pages, or account dashboards.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            Original guides & ongoing reliability
          </h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Alongside our interactive tools, we maintain step-by-step tutorials covering practical document workflows, troubleshooting, and security basics. Every tool is regularly checked to make sure conversions produce real, usable output files.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            Explore more
          </h2>
          <div className="mt-3 flex flex-wrap gap-3 text-[14px] font-medium">
            <button
              type="button"
              onClick={() => onNavigate('/tools')}
              className="px-4 py-2 rounded-lg bg-[#C23824] hover:bg-[#A52E1D] text-white cursor-pointer transition-colors"
            >
              Browse all tools
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/guides')}
              className="px-4 py-2 rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Helpful guides
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className="px-4 py-2 rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Privacy policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className="px-4 py-2 rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Terms of service
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="px-4 py-2 rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Contact us
            </button>
          </div>
          <div className="mt-5 pt-4 border-t border-line flex flex-wrap items-center gap-4 text-[13.5px]">
            <span className="text-ink-subtle">Connect with {OWNER_NAME}:</span>
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-ink hover:text-[#C23824] underline underline-offset-4 transition-colors"
              >
                {link.label}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
}

export function ContactPage({ onNavigate }: SiteInfoPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Bug report / tool issue');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mailtoHref, setMailtoHref] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const buildEmailBody = () =>
    [
      `Topic: ${topic}`,
      `Name: ${name.trim()}`,
      `Reply email: ${email.trim()}`,
      '',
      message.trim(),
    ].join('\n');

  const handlePrepare = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);

    if (name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address so we can reply.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please include at least a short description of your question or issue.');
      return;
    }

    const subject = `[AmchiPDF] ${topic} — ${name.trim()}`;
    const href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(buildEmailBody())}`;
    setMailtoHref(href);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`To: ${SUPPORT_EMAIL}\nSubject: [AmchiPDF] ${topic}\n\n${buildEmailBody()}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Could not copy automatically. Please select and email us at ' + SUPPORT_EMAIL);
    }
  };

  return (
    <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[13px] text-ink-muted">AmchiPDF · Support & Feedback</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
        Contact us
      </h1>
      <p className="text-[16px] leading-[1.65] text-ink-muted mt-4">
        Have a question about a tool, spotted a bug, want to suggest a new feature, or have a privacy/advertising inquiry? Reach out directly and we aim to respond within 1–2 business days.
      </p>

      <div className="mt-8 p-5 rounded-xl bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">Direct email</p>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-[17px] font-semibold text-ink hover:underline underline-offset-4 mt-1 inline-flex items-center gap-2"
          >
            <Mail className="w-4 h-4 text-[#C23824]" />
            {SUPPORT_EMAIL}
          </a>
          <p className="text-xs text-ink-muted mt-1">
            Operated by <span className="font-medium text-ink">{OWNER_NAME}</span> · {OWNER_LOCATION}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            Please do not email confidential or sensitive documents. Mention the tool name and browser instead.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-medium">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ink hover:text-[#C23824] underline underline-offset-4 transition-colors"
              >
                {link.label}
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/diagnostics')}
          className="shrink-0 min-h-[40px] px-4 rounded-lg border border-line text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer transition-colors"
        >
          Check system status
        </button>
      </div>

      <form onSubmit={handlePrepare} className="mt-8 bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-ink">Prepare a support message</h2>
        <p className="text-[13.5px] text-ink-muted">
          Fill out the details below to generate a pre-addressed email draft for your mail app, or copy the message directly.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-sm">
            <span className="block text-xs font-medium text-ink-muted mb-1">Your name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink text-sm"
            />
          </label>
          <label className="block text-sm">
            <span className="block text-xs font-medium text-ink-muted mb-1">Reply email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink text-sm"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="block text-xs font-medium text-ink-muted mb-1">Topic</span>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-lg border border-line bg-canvas text-ink text-sm"
          >
            <option>Bug report / tool issue</option>
            <option>Feature request</option>
            <option>Privacy & data question</option>
            <option>Advertising & partnerships</option>
            <option>General feedback</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="block text-xs font-medium text-ink-muted mb-1">Message</span>
          <textarea
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us which tool you used, what happened, and your browser/device."
            className="w-full p-3 rounded-lg border border-line bg-canvas text-ink text-sm leading-relaxed"
          />
        </label>

        {error && (
          <p role="alert" className="text-sm font-medium text-bad-text">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-lg bg-[#C23824] hover:bg-[#A52E1D] text-white text-sm font-medium cursor-pointer transition-colors"
          >
            Prepare email draft
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[42px] px-4 rounded-lg border border-line text-sm font-medium text-ink hover:bg-surface-muted inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copied ? <Check className="w-4 h-4 text-ok-text" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied message' : 'Copy message'}
          </button>
        </div>

        {mailtoHref && (
          <div className="p-4 rounded-lg bg-surface-muted border border-line text-sm text-ink flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-ok-text font-medium">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Your email draft is ready.
            </span>
            <a
              href={mailtoHref}
              className="min-h-[38px] px-4 rounded-lg bg-[#156E44] hover:bg-[#115A37] text-white text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <Mail className="w-4 h-4" /> Open in email app
            </a>
          </div>
        )}
      </form>

      <div className="mt-8 pt-6 border-t border-line flex flex-wrap gap-4 text-[14px] text-ink-muted">
        <button type="button" onClick={() => onNavigate('/about')} className="hover:text-ink hover:underline cursor-pointer">
          About us
        </button>
        <button type="button" onClick={() => onNavigate('/privacy')} className="hover:text-ink hover:underline cursor-pointer">
          Privacy policy
        </button>
        <button type="button" onClick={() => onNavigate('/terms')} className="hover:text-ink hover:underline cursor-pointer">
          Terms of service
        </button>
        <button type="button" onClick={() => onNavigate('/guides')} className="hover:text-ink hover:underline cursor-pointer">
          Helpful guides
        </button>
      </div>
    </article>
  );
}

export function TermsPage({ onNavigate }: SiteInfoPageProps) {
  return (
    <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[13px] text-ink-muted">AmchiPDF · Terms of Service · Updated December 2026</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mt-1">
        Terms of service
      </h1>
      <p className="text-[16px] leading-[1.65] text-ink-muted mt-4">
        By accessing or using AmchiPDF (<span className="text-ink font-medium">amchi.novesta.online</span>), you agree to these terms. Please read them carefully alongside our{' '}
        <button
          type="button"
          onClick={() => onNavigate('/privacy')}
          className="text-ink underline underline-offset-4 cursor-pointer"
        >
          Privacy policy
        </button>
        .
      </p>

      <div className="mt-10 divide-y divide-line border-t border-b border-line">
        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">1. Acceptance & use of service</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            AmchiPDF provides free online tools for editing, converting, inspecting, and managing documents, images, and text. You may use the service for lawful personal, educational, and business purposes.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">2. Your files & intellectual property</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            You retain full ownership and copyright of every document, image, or text snippet you process. You are responsible for ensuring you have the right to process, modify, convert, or unlock any file you upload.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">3. Acceptable use</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            You agree not to upload malware, attempt to bypass server rate limits or upload caps, reverse-engineer private endpoints, use automated scrapers that degrade availability, or process unlawful content through AmchiPDF.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">4. Privacy & temporary storage</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            Browser-only tools process files strictly inside your device memory. Server conversion endpoints temporarily store output files with a private download token and remove them automatically upon expiration or manual deletion. Always keep your own backup copies of important documents.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">5. Advertising & third-party services</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            AmchiPDF may display advertisements served by Google AdSense and third-party partners to keep tools free. Third-party vendors may use cookies to serve ads based on your visits to this and other sites. We do not endorse advertised products or control external websites linked from ads or directories.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">6. Disclaimer & limitation of liability</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            AmchiPDF is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of uninterrupted operation or exact layout fidelity for complex documents (for example, visual redaction flattens pages to raster images and should always be verified before distribution). To the fullest extent permitted by law, AmchiPDF is not liable for indirect or consequential damages arising from use of the service.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-xl font-semibold text-ink">7. Changes & contact</h2>
          <p className="text-[15px] leading-[1.65] text-ink-muted mt-2">
            We may update these terms as new tools or legal requirements emerge. Continued use after updates constitutes acceptance. Questions about these terms can be sent via our{' '}
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="text-ink underline underline-offset-4 cursor-pointer"
            >
              Contact page
            </button>{' '}
            or to <a href={`mailto:${SUPPORT_EMAIL}`} className="text-ink underline underline-offset-4">{SUPPORT_EMAIL}</a>. AmchiPDF is operated by {OWNER_NAME} ({OWNER_LOCATION}).
          </p>
        </section>
      </div>
    </article>
  );
}
