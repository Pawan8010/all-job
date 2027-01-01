import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  History,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { AMCHI_ALL_BRANDS, AmchiLogo, resolveBrandForPath, type AmchiProductId } from './AmchiLogo';
import { PRODUCT_PAGES } from '../data/productPages';
import { TOOL_BY_ID, TOOL_CATALOG } from '../data/catalog';
import { ProductIconBadge, ToolIconBadge } from './ToolIconBadge';
import { useFirebaseAuth } from './FirebaseAuthContext';
import { GoogleDriveMark } from './GoogleDrivePickerButton';

interface HeaderProps {
  currentPath: string;
  darkMode: boolean;
  onToggleDark: () => void;
  onNavigate: (path: string) => void;
}

type OpenMenu = null | 'ai' | 'convert' | 'utils' | 'all' | 'recent' | 'apps' | 'account';

interface NavToolItem {
  id: string;
  path: string;
  label: string;
  product: AmchiProductId;
}

const CONVERT_TO_PDF: NavToolItem[] = [
  { id: 'jpg-to-pdf', path: '/jpg-to-pdf', label: 'JPG to PDF', product: 'image' },
  { id: 'word-to-pdf', path: '/word-to-pdf', label: 'Word to PDF', product: 'word' },
  { id: 'powerpoint-to-pdf', path: '/powerpoint-to-pdf', label: 'PowerPoint to PDF', product: 'slides' },
  { id: 'excel-to-pdf', path: '/excel-to-pdf', label: 'Excel to PDF', product: 'excel' },
  { id: 'html-to-pdf', path: '/html-to-pdf', label: 'HTML to PDF', product: 'pdf' },
  { id: 'markdown-to-pdf', path: '/markdown-to-pdf', label: 'Markdown to PDF', product: 'word' },
  { id: 'png-to-pdf', path: '/png-to-pdf', label: 'PNG to PDF', product: 'image' },
];

const CONVERT_FROM_PDF: NavToolItem[] = [
  { id: 'pdf-to-jpg', path: '/pdf-to-jpg', label: 'PDF to JPG', product: 'image' },
  { id: 'pdf-to-word', path: '/pdf-to-word', label: 'PDF to Word', product: 'word' },
  { id: 'pdf-to-powerpoint', path: '/pdf-to-powerpoint', label: 'PDF to PowerPoint', product: 'slides' },
  { id: 'pdf-to-excel', path: '/pdf-to-excel', label: 'PDF to Excel', product: 'excel' },
  { id: 'pdf-to-png', path: '/pdf-to-png', label: 'PDF to PNG', product: 'image' },
  { id: 'pdf-to-text', path: '/pdf-to-text', label: 'PDF to Text', product: 'ocr' },
];

const BUSINESS_UTILITIES: NavToolItem[] = [
  { id: 'gif-memes', path: '/gif-memes', label: 'GIFs and Memes', product: 'image' },
  { id: 'gst-calculator', path: '/gst-calculator', label: 'GST Calculator', product: 'tools' },
  { id: 'sip-calculator', path: '/sip-calculator', label: 'SIP Calculator', product: 'tools' },
  { id: 'unit-converter', path: '/unit-converter', label: 'Unit Converter', product: 'tools' },
  { id: 'qr-code-scanner', path: '/qr-code-scanner', label: 'QR Code Scanner', product: 'tools' },
  { id: 'invoice-generator', path: '/invoice-generator', label: 'Invoice Generator', product: 'excel' },
  { id: 'resume-builder', path: '/resume-builder', label: 'Resume / CV Builder', product: 'word' },
  { id: 'qr-code-generator', path: '/qr-code-generator', label: 'QR Code Generator', product: 'image' },
  { id: 'word-counter', path: '/word-counter', label: 'Word Counter', product: 'word' },
  { id: 'password-generator', path: '/password-generator', label: 'Password Generator', product: 'sign' },
  { id: 'json-formatter', path: '/json-formatter', label: 'JSON Formatter', product: 'excel' },
  { id: 'text-to-speech', path: '/text-to-speech', label: 'Text to Speech', product: 'ocr' },
  { id: 'compare-pdf', path: '/compare-pdf', label: 'Compare PDF', product: 'pdf' },
];

const POPULAR_SHORTCUTS: NavToolItem[] = [
  { id: 'merge-pdf', path: '/merge-pdf', label: 'Merge PDF', product: 'pdf' },
  { id: 'split-pdf', path: '/split-pdf', label: 'Split PDF', product: 'pdf' },
  { id: 'compress-pdf', path: '/compress-pdf', label: 'Compress PDF', product: 'pdf' },
  { id: 'edit-pdf', path: '/edit-pdf', label: 'Edit PDF', product: 'pdf' },
  { id: 'sign-pdf', path: '/sign-pdf', label: 'Sign PDF', product: 'sign' },
  { id: 'grayscale-pdf', path: '/grayscale-pdf', label: 'PDF to Grayscale', product: 'pdf' },
  { id: 'flatten-pdf', path: '/flatten-pdf', label: 'Flatten PDF', product: 'pdf' },
  { id: 'pdf-metadata', path: '/pdf-metadata', label: 'Metadata Editor', product: 'pdf' },
  { id: 'compress-image-to-kb', path: '/compress-image-to-kb', label: 'Compress Image to KB', product: 'image' },
  { id: 'image-resizer', path: '/image-resizer', label: 'Image Resizer', product: 'image' },
  { id: 'bulk-image-resizer', path: '/bulk-image-resizer', label: 'Bulk Image Resizer', product: 'image' },
  { id: 'heic-to-jpg', path: '/heic-to-jpg', label: 'HEIC to JPG', product: 'image' },
  { id: 'passport-photo-maker', path: '/passport-photo-maker', label: 'Passport Photo Maker', product: 'image' },
  { id: 'crop-image', path: '/crop-image', label: 'Crop Image', product: 'image' },
];

const AI_STUDIO_ITEMS: NavToolItem[] = [
  { id: 'ai-summarizer', path: '/ai-summarizer', label: 'AI PDF Summarizer', product: 'ocr' },
  { id: 'ai-ask-pdf', path: '/ai-ask-pdf', label: 'AI Ask Your Document', product: 'pdf' },
  { id: 'ai-writer', path: '/ai-writer', label: 'AI Rewriter & Proofreader', product: 'word' },
  { id: 'ai-resume-coach', path: '/ai-resume-coach', label: 'AI Resume & Cover Letter', product: 'word' },
  { id: 'ai-translator', path: '/ai-translator', label: 'AI Document Translator', product: 'ocr' },
];

function getInitials(name: string | null | undefined, email: string | null | undefined): string {
  const src = (name || email || 'U').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestampMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function Header({ currentPath, darkMode, onToggleDark, onNavigate }: HeaderProps) {
  const {
    user,
    authReady,
    authBusy,
    openAuthModal,
    signOutUser,
    resendVerificationEmail,
    refreshVerificationStatus,
    favorites,
    favoriteIds,
    toggleFavorite,
    recentTools,
    clearRecentHistory,
  } = useFirebaseAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const headerRef = useRef<HTMLElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const aiBtnRef = useRef<HTMLButtonElement>(null);
  const convertBtnRef = useRef<HTMLButtonElement>(null);
  const utilsBtnRef = useRef<HTMLButtonElement>(null);
  const allBtnRef = useRef<HTMLButtonElement>(null);
  const recentBtnRef = useRef<HTMLButtonElement>(null);
  const appsBtnRef = useRef<HTMLButtonElement>(null);
  const accountBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (openMenu && headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openMenu) {
          e.preventDefault();
          const prev = openMenu;
          setOpenMenu(null);
          if (prev === 'ai') aiBtnRef.current?.focus();
          if (prev === 'convert') convertBtnRef.current?.focus();
          if (prev === 'utils') utilsBtnRef.current?.focus();
          if (prev === 'all') allBtnRef.current?.focus();
          if (prev === 'recent') recentBtnRef.current?.focus();
          if (prev === 'apps') appsBtnRef.current?.focus();
          if (prev === 'account') accountBtnRef.current?.focus();
        } else if (mobileOpen) {
          e.preventDefault();
          setMobileOpen(false);
          mobileToggleRef.current?.focus();
        }
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu, mobileOpen]);

  const go = (path: string) => {
    setMobileOpen(false);
    setOpenMenu(null);
    onNavigate(path);
  };

  const { brand: activeBrand, labelOverride: activeBrandLabel } = resolveBrandForPath(currentPath);
  const activeBrandName = activeBrandLabel || AMCHI_ALL_BRANDS[activeBrand].name;

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full bg-surface/95 backdrop-blur-md border-b border-line"
      data-no-print="true"
    >
      <div className="max-w-[1440px] mx-auto h-[64px] px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-5 lg:gap-7 min-w-0">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              go('/');
            }}
            aria-label={`${activeBrandName} Home`}
            className="shrink-0 rounded-[var(--radius-control)] inline-flex items-center transition-opacity duration-150 hover:opacity-95 active:scale-[0.97] motion-reduce:transform-none"
          >
            <AmchiLogo product={activeBrand} labelOverride={activeBrandLabel} size="md" />
          </a>

          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-4 xl:gap-5 text-[13.5px] font-semibold text-ink"
          >
            {[
              { path: '/merge-pdf', label: 'Merge PDF' },
              { path: '/compress-pdf', label: 'Compress PDF' },
            ].map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    go(item.path);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1.5 border-b-2 whitespace-nowrap shrink-0 transition-colors duration-[var(--motion-duration-fast)] ${
                    active ? 'border-accent text-accent-text' : 'border-transparent hover:text-accent-text'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}

            {/* AI Studio dropdown */}
            <div className="relative">
              <button
                ref={aiBtnRef}
                type="button"
                aria-expanded={openMenu === 'ai'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((m) => (m === 'ai' ? null : 'ai'))}
                className={`py-1.5 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                  openMenu === 'ai' || AI_STUDIO_ITEMS.some((i) => i.path === currentPath)
                    ? 'text-accent-text'
                    : 'hover:text-accent-text'
                }`}
              >
                AI Studio
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-[var(--motion-duration-fast)] ${
                    openMenu === 'ai' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'ai' && (
                <div
                  role="menu"
                  aria-label="AI Document Studio tools"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-3 w-[320px] max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] p-4 z-50"
                >
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-surface border-l border-t border-line"
                  />
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle mb-2 px-2">
                    AI Document Studio
                  </p>
                  <ul className="space-y-0.5">
                    {AI_STUDIO_ITEMS.map((item) => {
                      const active = currentPath === item.path;
                      return (
                        <li key={item.path}>
                          <button
                            type="button"
                            role="menuitem"
                            aria-current={active ? 'page' : undefined}
                            onClick={() => go(item.path)}
                            className={`group w-full text-left px-2 py-2 rounded-[var(--radius-control)] flex items-center gap-2.5 text-[13px] font-semibold cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                              active
                                ? 'bg-surface-raised text-accent-text'
                                : 'text-ink hover:bg-surface-raised hover:text-accent-text'
                            }`}
                          >
                            <ToolIconBadge toolId={item.id} product={item.product} size="xs" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-2.5 pt-2.5 border-t border-line px-2">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => go('/ai-directory')}
                      className="w-full text-left py-1 text-[12.5px] font-semibold text-accent-text hover:underline cursor-pointer"
                    >
                      All AI tools, CLIs &amp; task guide →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Convert PDF dropdown */}
            <div className="relative">
              <button
                ref={convertBtnRef}
                type="button"
                aria-expanded={openMenu === 'convert'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((m) => (m === 'convert' ? null : 'convert'))}
                className={`py-1.5 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                  openMenu === 'convert' ? 'text-accent-text' : 'hover:text-accent-text'
                }`}
              >
                Convert PDF
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-[var(--motion-duration-fast)] ${
                    openMenu === 'convert' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'convert' && (
                <div
                  role="menu"
                  aria-label="Convert PDF tools"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-3 w-[440px] max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] p-5 grid grid-cols-2 gap-6 z-50"
                >
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-surface border-l border-t border-line"
                  />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle mb-2.5 px-2">
                      Convert to PDF
                    </p>
                    <ul className="space-y-0.5">
                      {CONVERT_TO_PDF.map((item) => {
                        const active = currentPath === item.path;
                        return (
                          <li key={item.path}>
                            <button
                              type="button"
                              role="menuitem"
                              aria-current={active ? 'page' : undefined}
                              onClick={() => go(item.path)}
                              className={`group w-full text-left px-2 py-2 rounded-[var(--radius-control)] flex items-center gap-2.5 text-[13px] font-semibold cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                                active
                                  ? 'bg-surface-raised text-accent-text'
                                  : 'text-ink hover:bg-surface-raised hover:text-accent-text'
                              }`}
                            >
                              <ToolIconBadge toolId={item.id} product={item.product} size="xs" />
                              <span className="truncate">{item.label}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle mb-2.5 px-2">
                      Convert from PDF
                    </p>
                    <ul className="space-y-0.5">
                      {CONVERT_FROM_PDF.map((item) => {
                        const active = currentPath === item.path;
                        return (
                          <li key={item.path}>
                            <button
                              type="button"
                              role="menuitem"
                              aria-current={active ? 'page' : undefined}
                              onClick={() => go(item.path)}
                              className={`group w-full text-left px-2 py-2 rounded-[var(--radius-control)] flex items-center gap-2.5 text-[13px] font-semibold cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                                active
                                  ? 'bg-surface-raised text-accent-text'
                                  : 'text-ink hover:bg-surface-raised hover:text-accent-text'
                              }`}
                            >
                              <ToolIconBadge toolId={item.id} product={item.product} size="xs" />
                              <span className="truncate">{item.label}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Business & Utilities dropdown */}
            <div className="relative">
              <button
                ref={utilsBtnRef}
                type="button"
                aria-expanded={openMenu === 'utils'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((m) => (m === 'utils' ? null : 'utils'))}
                className={`py-1.5 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                  openMenu === 'utils' ? 'text-accent-text' : 'hover:text-accent-text'
                }`}
              >
                Utilities
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-[var(--motion-duration-fast)] ${
                    openMenu === 'utils' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'utils' && (
                <div
                  role="menu"
                  aria-label="Global utilities and business tools"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-3 w-[380px] max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] p-4 z-50"
                >
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-surface border-l border-t border-line"
                  />
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle mb-2.5 px-2">
                    Business &amp; Global Utilities
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {BUSINESS_UTILITIES.map((item) => {
                      const active = currentPath === item.path;
                      return (
                        <button
                          key={item.path}
                          type="button"
                          role="menuitem"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => go(item.path)}
                          className={`group w-full text-left px-2 py-2 rounded-[var(--radius-control)] flex items-center gap-2 text-[12.5px] font-semibold cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                            active
                              ? 'bg-surface-raised text-accent-text'
                              : 'text-ink hover:bg-surface-raised hover:text-accent-text'
                          }`}
                        >
                          <ToolIconBadge toolId={item.id} product={item.product} size="xs" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* All Tools mega-dropdown */}
            <div className="relative">
              <button
                ref={allBtnRef}
                type="button"
                aria-expanded={openMenu === 'all'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((m) => (m === 'all' ? null : 'all'))}
                className={`py-1.5 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-[var(--motion-duration-fast)] ${
                  openMenu === 'all' ? 'text-accent-text' : 'hover:text-accent-text'
                }`}
              >
                All Tools
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-[var(--motion-duration-fast)] ${
                    openMenu === 'all' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'all' && (
                <div
                  role="menu"
                  aria-label="All AmchiTools suites and quick tools"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-3 w-[560px] max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] p-5 z-50"
                >
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-surface border-l border-t border-line"
                  />
                  {recentTools.length > 0 && (
                    <div className="mb-4 pb-3.5 border-b border-line">
                      <div className="flex items-center justify-between px-2 mb-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                          <History className="w-3 h-3" />
                          Recent Tools
                        </p>
                        <button
                          type="button"
                          onClick={() => void clearRecentHistory()}
                          className="text-[11px] font-semibold text-ink-subtle hover:text-bad-text inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Clear</span>
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 px-1">
                        {recentTools.slice(0, 4).map((rec) => {
                          const t = TOOL_BY_ID.get(rec.toolId);
                          return (
                            <button
                              key={`all-rec-${rec.toolId}`}
                              type="button"
                              role="menuitem"
                              onClick={() => go(rec.slug)}
                              className="min-h-[34px] px-2.5 rounded-[var(--radius-control)] bg-surface-raised hover:bg-surface-muted border border-line inline-flex items-center gap-2 text-[12px] font-semibold text-ink cursor-pointer transition-colors max-w-[200px]"
                            >
                              <ToolIconBadge toolId={rec.toolId} product={t?.product || 'pdf'} size="xs" />
                              <span className="truncate">{rec.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle mb-2.5 px-2">
                        Dedicated Tool Pages
                      </p>
                      <div className="space-y-0.5">
                        {PRODUCT_PAGES.map((p) => {
                          const active = currentPath === p.slug;
                          return (
                            <button
                              key={p.slug}
                              type="button"
                              role="menuitem"
                              aria-current={active ? 'page' : undefined}
                              onClick={() => go(p.slug)}
                              className={`group w-full text-left px-2 py-1.5 rounded-[var(--radius-control)] flex items-center gap-2.5 cursor-pointer transition-colors ${
                                active ? 'bg-surface-raised text-accent-text' : 'hover:bg-surface-raised text-ink'
                              }`}
                            >
                              <ProductIconBadge product={p.id} size="xs" />
                              <span className="text-[13px] font-semibold truncate">{p.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle mb-2.5 px-2">
                        Popular PDF Actions
                      </p>
                      <div className="space-y-0.5">
                        {POPULAR_SHORTCUTS.map((item) => {
                          const active = currentPath === item.path;
                          return (
                            <button
                              key={item.path}
                              type="button"
                              role="menuitem"
                              aria-current={active ? 'page' : undefined}
                              onClick={() => go(item.path)}
                              className={`group w-full text-left px-2 py-1.5 rounded-[var(--radius-control)] flex items-center gap-2.5 cursor-pointer transition-colors ${
                                active
                                  ? 'bg-surface-raised text-accent-text'
                                  : 'hover:bg-surface-raised text-ink hover:text-accent-text'
                              }`}
                            >
                              <ToolIconBadge toolId={item.id} product={item.product} size="xs" />
                              <span className="text-[13px] font-semibold truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-line flex items-center justify-between px-2 text-[12px]">
                    <button
                      type="button"
                      onClick={() => go('/tools')}
                      className="font-semibold text-accent-text hover:underline cursor-pointer"
                    >
                      Browse all {TOOL_CATALOG.length} tools →
                    </button>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => go('/google-workspace')}
                        className="font-semibold text-ink hover:text-accent-text inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <GoogleDriveMark className="w-3.5 h-3.5" />
                        <span>Google Drive</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => go('/guides')}
                        className="font-medium text-ink-muted hover:text-ink cursor-pointer"
                      >
                        Guides
                      </button>
                      <button
                        type="button"
                        onClick={() => go('/diagnostics')}
                        className="font-medium text-ink-muted hover:text-ink cursor-pointer"
                      >
                        System Status
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Right utilities: Recent Tray + Theme toggle + Sign In / Account + 9-dot Switcher + Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Dedicated Recent Tools History Tray Dropdown */}
          <div className="relative hidden sm:block">
            <button
              ref={recentBtnRef}
              type="button"
              aria-label={`Recent tools history (${recentTools.length})`}
              aria-expanded={openMenu === 'recent'}
              aria-haspopup="menu"
              title="Recent Tools"
              onClick={() => setOpenMenu((m) => (m === 'recent' ? null : 'recent'))}
              className={`relative w-10 h-10 inline-flex items-center justify-center rounded-[var(--radius-control)] active:scale-[0.96] motion-reduce:transform-none transition-all duration-[var(--motion-duration-fast)] cursor-pointer ${
                openMenu === 'recent'
                  ? 'bg-surface-muted text-accent-text'
                  : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
              }`}
            >
              <History className="w-4 h-4" />
              {recentTools.length > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent ring-2 ring-surface"
                />
              )}
            </button>

            {openMenu === 'recent' && (
              <div
                role="menu"
                aria-label="Recent tools history"
                className="absolute right-0 top-full mt-3 w-[320px] max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] p-3.5 z-50"
              >
                <div className="flex items-center justify-between px-1.5 pb-2.5 border-b border-line">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" />
                    Recent Tools ({recentTools.length})
                  </p>
                  {recentTools.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void clearRecentHistory()}
                      className="text-[11.5px] font-semibold text-ink-subtle hover:text-bad-text inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>

                {recentTools.length === 0 ? (
                  <div className="py-5 px-2 text-center space-y-3">
                    <p className="text-[13px] font-semibold text-ink">No recent tools yet</p>
                    <p className="text-[12px] text-ink-subtle leading-relaxed">
                      Tools you open appear here automatically for quick one-click return.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                      {POPULAR_SHORTCUTS.slice(0, 3).map((item) => (
                        <button
                          key={`empty-${item.id}`}
                          type="button"
                          role="menuitem"
                          onClick={() => go(item.path)}
                          className="min-h-[30px] px-2.5 rounded-[7px] bg-surface-raised border border-line hover:border-line-strong text-[12px] font-semibold text-ink cursor-pointer"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 space-y-0.5 max-h-[300px] overflow-y-auto amchi-scroll">
                    {recentTools.map((rec) => {
                      const t = TOOL_BY_ID.get(rec.toolId);
                      const isFav = favoriteIds.has(rec.toolId);
                      return (
                        <div
                          key={`tray-${rec.toolId}`}
                          className="group flex items-center gap-1.5 rounded-[var(--radius-control)] hover:bg-surface-raised px-1.5 py-1 transition-colors"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => go(rec.slug)}
                            className="flex-1 min-w-0 text-left flex items-center gap-2.5 py-1 cursor-pointer"
                          >
                            <ToolIconBadge toolId={rec.toolId} product={t?.product || 'pdf'} size="xs" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-ink group-hover:text-accent-text truncate">
                                {rec.title}
                              </p>
                              <p className="text-[11px] text-ink-subtle">
                                {formatRelativeTime(rec.timestampMs)}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label={isFav ? `Unpin ${rec.title}` : `Pin ${rec.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void toggleFavorite({ id: rec.toolId, title: rec.title, slug: rec.slug });
                            }}
                            className={`w-7 h-7 rounded-[6px] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                              isFav
                                ? 'text-[var(--icon-amber)]'
                                : 'text-ink-subtle hover:text-ink hover:bg-surface-muted'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-2.5 pt-2.5 border-t border-line flex items-center justify-between px-1.5 text-[12px]">
                  <button
                    type="button"
                    onClick={() => go('/tools')}
                    className="font-semibold text-accent-text hover:underline cursor-pointer"
                  >
                    Browse all {TOOL_CATALOG.length} tools →
                  </button>
                  <button
                    type="button"
                    onClick={() => go('/google-workspace')}
                    className="font-medium text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Drive
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 inline-flex items-center justify-center rounded-[var(--radius-control)] text-ink-muted hover:text-ink hover:bg-surface-muted active:scale-[0.96] motion-reduce:transform-none transition-all duration-[var(--motion-duration-fast)] cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Firebase Google Sign-In / Account Dropdown */}
          {authReady && !user && (
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover active:scale-[0.98] motion-reduce:transform-none text-on-accent text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-all duration-[var(--motion-duration-fast)]"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in</span>
            </button>
          )}

          {authReady && user && (
            <div className="relative hidden sm:block">
              <button
                ref={accountBtnRef}
                type="button"
                aria-expanded={openMenu === 'account'}
                aria-haspopup="menu"
                aria-label="Open account menu"
                onClick={() => setOpenMenu((m) => (m === 'account' ? null : 'account'))}
                className="min-h-[38px] pl-1.5 pr-2.5 rounded-[var(--radius-sm)] border border-line bg-surface hover:bg-surface-raised inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-line"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-accent text-on-accent text-[11px] font-bold inline-flex items-center justify-center">
                    {getInitials(user.displayName, user.email || user.phoneNumber)}
                  </span>
                )}
                <span className="text-[13px] font-semibold text-ink max-w-[110px] truncate hidden md:inline">
                  {(user.displayName || user.email || user.phoneNumber || 'Account').split(' ')[0]}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-[var(--motion-duration-fast)] ${
                    openMenu === 'account' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'account' && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 top-full mt-3 w-[300px] bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] p-4 z-50"
                >
                  <div className="flex items-center gap-3 pb-3 border-b border-line">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border border-line shrink-0"
                      />
                    ) : (
                      <span className="w-10 h-10 rounded-full bg-accent text-on-accent text-sm font-bold inline-flex items-center justify-center shrink-0">
                        {getInitials(user.displayName, user.email)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-ink truncate">
                        {user.displayName || 'AmchiPDF User'}
                      </p>
                      <p className="text-[12px] text-ink-subtle truncate">
                        {user.email || user.phoneNumber || 'Signed in'}
                      </p>
                      {user.email && !user.emailVerified && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              void resendVerificationEmail();
                            }}
                            className="text-[11.5px] font-semibold text-accent-text hover:underline cursor-pointer"
                          >
                            Resend link
                          </button>
                          <span className="text-[11px] text-ink-subtle" aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              void refreshVerificationStatus();
                            }}
                            className="text-[11.5px] font-semibold text-ok-text hover:underline cursor-pointer"
                          >
                            Refresh status
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Favorites quick list */}
                  <div className="pt-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5 px-1 mb-1.5">
                      <Star className="w-3 h-3 text-[var(--icon-amber)]" />
                      Saved Favorites ({favorites.length})
                    </p>
                    {favorites.length === 0 ? (
                      <p className="text-[12px] text-ink-subtle px-1 py-1">
                        Click the star on any tool card to pin it here.
                      </p>
                    ) : (
                      <div className="space-y-0.5 max-h-[140px] overflow-y-auto amchi-scroll">
                        {favorites.slice(0, 5).map((fav) => {
                          const t = TOOL_BY_ID.get(fav.toolId);
                          return (
                            <button
                              key={fav.toolId}
                              type="button"
                              role="menuitem"
                              onClick={() => go(fav.slug)}
                              className="w-full text-left px-2 py-1.5 rounded-[var(--radius-control)] flex items-center gap-2 text-[12.5px] font-semibold text-ink hover:bg-surface-raised cursor-pointer"
                            >
                              <ToolIconBadge toolId={fav.toolId} product={t?.product || 'pdf'} size="xs" />
                              <span className="truncate">{fav.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Recent Tools quick list */}
                  {recentTools.length > 0 && (
                    <div className="pt-3 mt-2 border-t border-line">
                      <div className="flex items-center justify-between px-1 mb-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                          <History className="w-3 h-3" />
                          Recent Tools
                        </p>
                        <button
                          type="button"
                          onClick={() => void clearRecentHistory()}
                          className="text-[11px] font-semibold text-ink-subtle hover:text-bad-text cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="space-y-0.5">
                        {recentTools.slice(0, 4).map((rec) => {
                          const t = TOOL_BY_ID.get(rec.toolId);
                          return (
                            <button
                              key={rec.toolId}
                              type="button"
                              role="menuitem"
                              onClick={() => go(rec.slug)}
                              className="w-full text-left px-2 py-1.5 rounded-[var(--radius-control)] flex items-center justify-between gap-2 text-[12.5px] font-medium text-ink-muted hover:text-ink hover:bg-surface-raised cursor-pointer"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <ToolIconBadge toolId={rec.toolId} product={t?.product || 'pdf'} size="xs" />
                                <span className="truncate">{rec.title}</span>
                              </span>
                              <span className="text-[10.5px] text-ink-subtle shrink-0">
                                {formatRelativeTime(rec.timestampMs)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 pt-2.5 border-t border-line space-y-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => go('/account')}
                      className="w-full min-h-[38px] px-2.5 rounded-[var(--radius-control)] flex items-center gap-2 text-[13px] font-semibold text-ink hover:bg-surface-raised cursor-pointer transition-colors"
                    >
                      <Settings className="w-4 h-4 text-ink-muted" />
                      <span>Manage account</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={authBusy}
                      onClick={() => {
                        setOpenMenu(null);
                        void signOutUser();
                      }}
                      className="w-full min-h-[38px] px-2.5 rounded-[var(--radius-control)] flex items-center gap-2 text-[13px] font-semibold text-bad-text hover:bg-[var(--icon-rose-soft)] cursor-pointer transition-colors disabled:opacity-60"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 9-dot AmchiTools Suite Switcher */}
          <div className="relative hidden sm:block">
            <button
              ref={appsBtnRef}
              type="button"
              aria-label="Open AmchiTools app switcher"
              aria-expanded={openMenu === 'apps'}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((m) => (m === 'apps' ? null : 'apps'))}
              className="w-10 h-10 inline-flex items-center justify-center rounded-[var(--radius-control)] text-ink hover:bg-surface-muted active:scale-[0.96] motion-reduce:transform-none transition-all duration-[var(--motion-duration-fast)] cursor-pointer"
            >
              <LayoutGrid className="w-5 h-5" />
            </button>

            {openMenu === 'apps' && (
              <div
                role="menu"
                aria-label="AmchiTools app switcher"
                className="absolute right-0 top-full mt-3 w-[320px] bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] p-3.5 z-50"
              >
                <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                  AmchiTools Apps
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRODUCT_PAGES.map((p) => {
                    const active = currentPath === p.slug;
                    return (
                      <button
                        key={p.slug}
                        type="button"
                        role="menuitem"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => go(p.slug)}
                        className={`px-2.5 py-2 rounded-[var(--radius-control)] text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                          active ? 'bg-surface-raised ring-1 ring-line-strong' : 'hover:bg-surface-raised'
                        }`}
                      >
                        <ProductIconBadge product={p.id} size="xs" />
                        <span className="text-[13px] font-semibold text-ink truncate">{p.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => go('/google-workspace')}
                    className={`px-2.5 py-2 rounded-[var(--radius-control)] text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                      currentPath === '/google-workspace' ? 'bg-surface-raised ring-1 ring-line-strong' : 'hover:bg-surface-raised'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center shrink-0 bg-surface border border-line"
                    >
                      <GoogleDriveMark className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[13px] font-semibold text-ink truncate">Google Drive</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => go('/guides')}
                    className="px-2.5 py-2 rounded-[var(--radius-control)] text-left flex items-center gap-2.5 hover:bg-surface-raised cursor-pointer transition-colors"
                  >
                    <span
                      aria-hidden="true"
                      className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center shrink-0 bg-[var(--icon-slate)] text-white"
                    >
                      <BookOpen className="w-3.5 h-3.5" strokeWidth={2} />
                    </span>
                    <span className="text-[13px] font-semibold text-ink">Guides</span>
                  </button>
                </div>
                <div className="mt-2.5 pt-2.5 border-t border-line flex items-center justify-between px-2 text-[12px]">
                  <button type="button" onClick={() => go('/diagnostics')} className="text-ink-muted hover:text-ink cursor-pointer">
                    Status
                  </button>
                  <button type="button" onClick={() => go('/privacy')} className="text-ink-muted hover:text-ink cursor-pointer">
                    Privacy
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            ref={mobileToggleRef}
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-drawer"
            onClick={() => setMobileOpen((p) => !p)}
            className="lg:hidden w-11 h-11 inline-flex items-center justify-center rounded-[var(--radius-control)] text-ink hover:bg-surface-muted active:scale-[0.96] motion-reduce:transform-none transition-all duration-[var(--motion-duration-fast)] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-primary-drawer"
          aria-label="Mobile Primary"
          className="lg:hidden bg-surface border-t border-line px-4 py-4 shadow-[var(--shadow-1)] max-h-[82vh] overflow-y-auto"
        >
          {/* Mobile Account / Sign In card */}
          {authReady && (
            <div className="mb-3 pb-3 border-b border-line">
              {user ? (
                <div className="flex items-center justify-between gap-3 px-2 py-2 rounded-[var(--radius-xs)] bg-surface-raised">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-line shrink-0"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-accent text-on-accent text-xs font-bold inline-flex items-center justify-center shrink-0">
                        {getInitials(user.displayName, user.email || user.phoneNumber)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-ink truncate">
                        {user.displayName || user.email || user.phoneNumber || 'Account'}
                      </p>
                      <p className="text-[11.5px] text-ink-subtle truncate">
                        {favorites.length} favorite{favorites.length === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => go('/account')}
                      className="min-h-[36px] px-2.5 rounded-[var(--radius-control)] text-[12px] font-semibold text-ink hover:bg-surface cursor-pointer"
                    >
                      Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        void signOutUser();
                      }}
                      className="min-h-[36px] px-2.5 rounded-[var(--radius-control)] text-[12px] font-semibold text-bad-text hover:bg-[var(--icon-rose-soft)] cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal();
                  }}
                  className="w-full min-h-[44px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in / Create account</span>
                </button>
              )}
            </div>
          )}

          {recentTools.length > 0 && (
            <div className="mb-3 pb-3 border-b border-line">
              <div className="flex items-center justify-between px-2 py-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                  <History className="w-3 h-3" />
                  Recent Tools
                </p>
                <button
                  type="button"
                  onClick={() => void clearRecentHistory()}
                  className="text-[11px] font-semibold text-ink-subtle hover:text-bad-text cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto amchi-scroll px-1 pb-1">
                {recentTools.slice(0, 5).map((rec) => {
                  const t = TOOL_BY_ID.get(rec.toolId);
                  return (
                    <button
                      key={`mob-rec-${rec.toolId}`}
                      type="button"
                      onClick={() => go(rec.slug)}
                      className="min-h-[36px] px-2.5 rounded-[var(--radius-control)] bg-surface-raised border border-line inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ToolIconBadge toolId={rec.toolId} product={t?.product || 'pdf'} size="xs" />
                      <span>{rec.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            AI Document Studio
          </p>
          <div className="grid grid-cols-1 gap-1 mb-3">
            {AI_STUDIO_ITEMS.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className="min-h-[42px] px-2.5 rounded-[var(--radius-control)] text-left flex items-center gap-2.5 text-[13px] font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                <ToolIconBadge toolId={item.id} product={item.product} size="xs" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => go('/ai-directory')}
              className="min-h-[42px] px-2.5 rounded-[var(--radius-control)] text-left flex items-center justify-between text-[13px] font-semibold text-accent-text hover:bg-surface-muted cursor-pointer"
            >
              <span>All AI tools, CLIs &amp; task guide</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            Dedicated Tool Pages
          </p>
          <div className="grid grid-cols-2 gap-1 mb-3">
            {PRODUCT_PAGES.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => go(p.slug)}
                className="min-h-[44px] px-2.5 rounded-[var(--radius-control)] text-left flex items-center gap-2 text-[13.5px] font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                <ProductIconBadge product={p.id} size="xs" />
                <span className="truncate">{p.label}</span>
              </button>
            ))}
          </div>

          <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            Convert PDF
          </p>
          <div className="grid grid-cols-2 gap-1 mb-3">
            {[...CONVERT_TO_PDF.slice(0, 4), ...CONVERT_FROM_PDF.slice(0, 4)].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className="min-h-[42px] px-2.5 rounded-[var(--radius-control)] text-left flex items-center gap-2 text-[13px] font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                <ToolIconBadge toolId={item.id} product={item.product} size="xs" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>

          <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            Business &amp; Global Utilities
          </p>
          <div className="grid grid-cols-2 gap-1 mb-3">
            {BUSINESS_UTILITIES.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className="min-h-[42px] px-2.5 rounded-[var(--radius-control)] text-left flex items-center gap-2 text-[13px] font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                <ToolIconBadge toolId={item.id} product={item.product} size="xs" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>

          <div className="border-t border-line pt-2 flex flex-col gap-0.5">
            {[
              ['/', 'Home'],
              ['/google-workspace', 'Google Drive, Docs, Sheets & Slides'],
              ['/tools', `All ${TOOL_CATALOG.length} Tools`],
              ['/merge-pdf', 'Merge PDF'],
              ['/split-pdf', 'Split PDF'],
              ['/compress-pdf', 'Compress PDF'],
              ['/edit-pdf', 'Edit PDF'],
              ['/guides', 'Helpful Guides'],
              ['/diagnostics', 'System Status'],
              ['/privacy', 'Privacy & Security'],
            ].map(([path, label]) => (
              <button
                key={path}
                type="button"
                onClick={() => go(path)}
                className="w-full text-left min-h-[44px] px-3 rounded-[var(--radius-control)] text-[14px] font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
