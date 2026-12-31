import {
  FileText,
  Globe,
  Image as ImageIcon,
  PenLine,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { AmchiLogo, resolveBrandForPath } from './AmchiLogo';
import { PRODUCT_PAGES } from '../data/productPages';

interface FooterProps {
  currentPath?: string;
  onNavigate: (path: string) => void;
}

interface FooterLink {
  path: string;
  label: string;
}

const PRODUCT_LINKS: FooterLink[] = [
  { path: '/', label: 'Home' },
  { path: '/merge-pdf', label: 'Merge PDF' },
  { path: '/split-pdf', label: 'Split PDF' },
  { path: '/compress-pdf', label: 'Compress PDF' },
  { path: '/edit-pdf', label: 'Edit PDF' },
  { path: '/organize-pdf', label: 'Organize PDF' },
];

const CONVERT_LINKS: FooterLink[] = [
  { path: '/pdf-to-word', label: 'PDF to Word' },
  { path: '/pdf-to-excel', label: 'PDF to Excel' },
  { path: '/pdf-to-powerpoint', label: 'PDF to PowerPoint' },
  { path: '/word-to-pdf', label: 'Word to PDF' },
  { path: '/jpg-to-pdf', label: 'JPG to PDF' },
  { path: '/pdf-to-jpg', label: 'PDF to JPG' },
];

const LEGAL_LINKS: FooterLink[] = [
  { path: '/about', label: 'About us' },
  { path: '/contact', label: 'Contact us' },
  { path: '/privacy', label: 'Privacy policy' },
  { path: '/terms', label: 'Terms of service' },
  { path: '/protect-pdf', label: 'Security & encrypt' },
  { path: '/diagnostics', label: 'System status' },
  { path: '/guides', label: 'Helpful guides' },
];

const WORKSPACE_LINKS: FooterLink[] = [
  { path: '/google-workspace', label: 'Google Drive' },
  { path: '/ai-directory', label: 'AI tools guide' },
  { path: '/word-editor', label: 'Word Editor' },
  { path: '/sign-pdf', label: 'Sign PDF' },
  { path: '/ocr-pdf', label: 'OCR PDF' },
  { path: '/admin', label: 'Owner admin' },
];

interface QuickBadge {
  path: string;
  eyebrow: string;
  title: string;
  Icon: LucideIcon;
}

const QUICK_BADGES: QuickBadge[] = [
  { path: '/pdf-tools', eyebrow: 'OPEN IN BROWSER', title: 'AmchiPDF', Icon: FileText },
  { path: '/ai-directory', eyebrow: '64 AI TOOLS & CLIS', title: 'AmchiAI', Icon: Sparkles },
  { path: '/word-editor', eyebrow: 'CREATE & EXPORT', title: 'AmchiWord', Icon: PenLine },
  { path: '/image-tools', eyebrow: 'CONVERT & RESIZE', title: 'AmchiImage', Icon: ImageIcon },
  { path: '/privacy', eyebrow: '100% FREE & PRIVATE', title: 'Privacy First', Icon: ShieldCheck },
];

function FooterColumn({
  heading,
  links,
  onNavigate,
}: {
  heading: string;
  links: FooterLink[];
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="min-w-0">
      <h3 className="font-display text-[13px] font-bold uppercase tracking-wider text-[var(--footer-ink)] mb-4">
        {heading}
      </h3>
      <ul className="space-y-2.5 text-[14px] leading-[20px]">
        {links.map((item) => (
          <li key={item.path + item.label}>
            <button
              type="button"
              onClick={() => onNavigate(item.path)}
              className="text-left text-[var(--footer-muted)] hover:text-[var(--footer-ink)] hover:underline underline-offset-4 cursor-pointer transition-colors duration-[var(--motion-duration-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer({ currentPath = '/', onNavigate }: FooterProps) {
  const { brand, labelOverride } = resolveBrandForPath(currentPath);

  return (
    <footer
      className="w-full bg-[var(--footer-bg)] text-[var(--footer-ink)] mt-16 border-t border-[var(--footer-line)]"
      data-no-print="true"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 pt-14 pb-10">
        {/* Upper multi-column nav + right outlined quick-launch stack */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8">
          <nav
            aria-label="Footer"
            className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-6 gap-y-8"
          >
            <FooterColumn heading="Product" links={PRODUCT_LINKS} onNavigate={onNavigate} />
            <FooterColumn
              heading="Resources"
              links={PRODUCT_PAGES.map((p) => ({ path: p.slug, label: p.label }))}
              onNavigate={onNavigate}
            />
            <FooterColumn heading="Convert" links={CONVERT_LINKS} onNavigate={onNavigate} />
            <FooterColumn heading="Legal" links={LEGAL_LINKS} onNavigate={onNavigate} />
            <FooterColumn heading="Tools" links={WORKSPACE_LINKS} onNavigate={onNavigate} />
          </nav>

          {/* Right stacked outlined badge buttons mirroring reference silhouette */}
          <div className="lg:col-span-3 flex flex-col sm:grid sm:grid-cols-2 lg:flex lg:flex-col gap-3 lg:items-end">
            {QUICK_BADGES.map(({ path, eyebrow, title, Icon }) => (
              <button
                key={title}
                type="button"
                onClick={() => onNavigate(path)}
                className="w-full lg:w-[205px] px-4 py-2.5 rounded-[var(--radius-xs)] border border-[var(--footer-badge-border)] bg-transparent hover:bg-[var(--footer-bg-hover)] hover:border-[var(--footer-ink)] active:scale-[0.98] motion-reduce:transform-none flex items-center gap-3 text-left cursor-pointer transition-all duration-[var(--motion-duration-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)]"
              >
                <Icon className="w-5 h-5 shrink-0 text-[var(--footer-ink)]" strokeWidth={1.85} />
                <span className="min-w-0 leading-tight">
                  <span className="block text-[9px] font-semibold uppercase tracking-wider text-[var(--footer-subtle)]">
                    {eyebrow}
                  </span>
                  <span className="block font-display text-[15px] font-bold text-[var(--footer-ink)] truncate">
                    {title}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Hairline divider */}
        <div className="mt-12 pt-7 border-t border-[var(--footer-line)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          {/* Left locale/tier badge matching reference */}
          <div className="flex flex-wrap items-center gap-4">
            <span
              className="inline-flex items-center gap-2 min-h-[38px] px-3.5 rounded-[var(--radius-xs)] border border-[var(--footer-badge-border)] text-[13px] font-medium text-[var(--footer-ink)]"
              aria-label="Language: English, always free"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span>English · Free</span>
            </span>
            <AmchiLogo product={brand} labelOverride={labelOverride} size="sm" />
          </div>

          {/* Right compact navigation + copyright */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 text-[13px] text-[var(--footer-subtle)]">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="hover:text-[var(--footer-ink)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="hover:text-[var(--footer-ink)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/guides')}
                className="hover:text-[var(--footer-ink)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                Guides
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/diagnostics')}
                className="hover:text-[var(--footer-ink)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                Status
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/terms')}
                className="hover:text-[var(--footer-ink)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/privacy')}
                className="hover:text-[var(--footer-ink)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                Privacy
              </button>
              <a
                href="https://www.linkedin.com/in/pawanrajput8010/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--footer-ink)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                LinkedIn
              </a>
              <a
                href="https://github.com/Pawan8010/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--footer-ink)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                GitHub
              </a>
              <a
                href="https://www.instagram.com/rajputpawan8010/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--footer-ink)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--footer-ink)] rounded-[4px]"
              >
                Instagram
              </a>
            </div>
            <p className="whitespace-nowrap">
              © {new Date().getFullYear()} AmchiPDF · Pawan Rajput · Jalgaon, India
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
