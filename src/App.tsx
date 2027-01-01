import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AdBanner } from './components/AdBanner';
import { AdProvider } from './components/AdProvider';
import { AdSlot } from './components/AdSlot';
import { RelatedTools } from './components/RelatedTools';
import { ToolContentSection } from './components/ToolContentSection';
import { AuthModal } from './components/AuthModal';
import { ConsentManager } from './components/ConsentManager';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DisabledToolPage, NotFoundPage } from './components/ErrorPage';
import { FirebaseAuthProvider, useFirebaseAuth } from './components/FirebaseAuthContext';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { OverviewPage } from './components/OverviewPage';
import { TOOL_BY_SLUG, TOOL_CATALOG } from './data/catalog';
import { GUIDE_BY_SLUG } from './data/guides';
import { PRODUCT_PAGE_BY_SLUG } from './data/productPages';
import { fetchPublicConfig, trackAnalyticsEvent, type PublicSiteConfig } from './lib/api';

const MergeTool = lazy(() => import('./components/tools/MergeTool').then((m) => ({ default: m.MergeTool })));
const SplitTool = lazy(() => import('./components/tools/SplitTool').then((m) => ({ default: m.SplitTool })));
const RotateTool = lazy(() => import('./components/tools/RotateTool').then((m) => ({ default: m.RotateTool })));
const OrganizeTool = lazy(() => import('./components/tools/OrganizeTool').then((m) => ({ default: m.OrganizeTool })));
const ImageConvertTool = lazy(() =>
  import('./components/tools/ImageConvertTool').then((m) => ({ default: m.ImageConvertTool }))
);
const ConvertTool = lazy(() => import('./components/tools/ConvertTool').then((m) => ({ default: m.ConvertTool })));
const PdfEditorTool = lazy(() =>
  import('./components/tools/PdfEditorTool').then((m) => ({ default: m.PdfEditorTool }))
);
const WordEditorTool = lazy(() =>
  import('./components/tools/WordEditorTool').then((m) => ({ default: m.WordEditorTool }))
);
const QuickPdfTools = lazy(() =>
  import('./components/tools/QuickPdfTools').then((m) => ({ default: m.QuickPdfTools }))
);
const OfficeSuiteTools = lazy(() =>
  import('./components/tools/OfficeSuiteTools').then((m) => ({ default: m.OfficeSuiteTools }))
);
const ImageSuiteTools = lazy(() =>
  import('./components/tools/ImageSuiteTools').then((m) => ({ default: m.ImageSuiteTools }))
);
const BulkImageResizer = lazy(() =>
  import('./components/tools/BulkImageResizer').then((m) => ({ default: m.BulkImageResizer }))
);
const EverydayTools = lazy(() =>
  import('./components/tools/EverydayTools').then((m) => ({ default: m.EverydayTools }))
);
const ImageCodeTools = lazy(() =>
  import('./components/tools/ImageCodeTools').then((m) => ({ default: m.ImageCodeTools }))
);
const TrendingTools = lazy(() =>
  import('./components/tools/TrendingTools').then((m) => ({ default: m.TrendingTools }))
);
const GlobalUtilityTools = lazy(() =>
  import('./components/tools/GlobalUtilityTools').then((m) => ({ default: m.GlobalUtilityTools }))
);
const AiToolsWorkspace = lazy(() =>
  import('./components/tools/AiToolsWorkspace').then((m) => ({ default: m.AiToolsWorkspace }))
);
const HighReachTools = lazy(() =>
  import('./components/tools/HighReachTools').then((m) => ({ default: m.HighReachTools }))
);
const GuidesPage = lazy(() => import('./components/GuidesPage').then((m) => ({ default: m.GuidesPage })));
const DiagnosticsPage = lazy(() =>
  import('./components/DiagnosticsPage').then((m) => ({ default: m.DiagnosticsPage }))
);
const PrivacyPage = lazy(() => import('./components/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const AboutPage = lazy(() => import('./components/SiteInfoPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./components/SiteInfoPages').then((m) => ({ default: m.ContactPage })));
const TermsPage = lazy(() => import('./components/SiteInfoPages').then((m) => ({ default: m.TermsPage })));
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AccountPage = lazy(() =>
  import('./components/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const AiDirectoryPage = lazy(() =>
  import('./components/AiDirectoryPage').then((m) => ({ default: m.AiDirectoryPage }))
);
const GoogleWorkspacePage = lazy(() =>
  import('./components/GoogleWorkspacePage').then((m) => ({ default: m.GoogleWorkspacePage }))
);

const DARK_MODE_KEY = 'amchipdf_theme_v1';
const SESSION_VISIT_KEY = 'amchipdf_visit_logged';

const VALID_ADMIN_PATHS = new Set([
  '/admin',
  '/admin/analytics',
  '/admin/ads',
  '/admin/tools',
  '/admin/branding',
  '/admin/content',
  '/admin/processing',
  '/admin/settings',
  '/admin/logs',
]);

const VALID_ACCOUNT_PATHS = new Set(['/account', '/signin', '/login', '/signup']);

function isKnownAppRoute(pathname: string): boolean {
  if (
    pathname === '/' ||
    pathname === '/tools' ||
    pathname === '/ai-directory' ||
    pathname === '/google-workspace' ||
    pathname === '/guides' ||
    pathname === '/diagnostics' ||
    pathname === '/about' ||
    pathname === '/contact' ||
    pathname === '/terms' ||
    pathname === '/privacy'
  ) {
    return true;
  }
  if (VALID_ADMIN_PATHS.has(pathname)) return true;
  if (VALID_ACCOUNT_PATHS.has(pathname)) return true;
  if (PRODUCT_PAGE_BY_SLUG.has(pathname)) return true;
  if (TOOL_BY_SLUG.has(pathname)) return true;
  if (GUIDE_BY_SLUG.has(pathname)) return true;
  return false;
}

function normalizePath(raw: string): string {
  const pathOnly = raw.split('?')[0].split('#')[0];
  if (!pathOnly || pathOnly === '/') return '/';
  return pathOnly.replace(/\/+$/, '') || '/';
}

function getInitialPath(): string {
  const legacyHash = window.location.hash.replace(/^#\/?/, '').trim();
  if (legacyHash) {
    const legacyMap: Record<string, string> = {
      merge: '/merge-pdf',
      split: '/split-pdf',
      rotate: '/rotate-pdf',
      organize: '/organize-pdf',
      images: '/images-to-pdf',
      editor: '/edit-pdf',
      convert: '/pdf-to-word',
      diagnostics: '/diagnostics',
      privacy: '/privacy',
    };
    const mapped = legacyMap[legacyHash];
    if (mapped) {
      window.history.replaceState({}, '', mapped);
      return mapped;
    }
  }
  return normalizePath(window.location.pathname);
}

function RouteFallback() {
  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-16 text-center">
      <div className="inline-block w-6 h-6 rounded-full border-2 border-accent border-t-transparent animate-spin" />
      <p className="text-sm text-ink-muted mt-3">Loading tool workspace...</p>
    </div>
  );
}

function AppShell({
  darkMode,
  onToggleDark,
}: {
  darkMode: boolean;
  onToggleDark: () => void;
}) {
  const { recordToolVisit, syncThemePreference, syncNotice, clearSyncNotice } = useFirebaseAuth();
  const [pathname, setPathname] = useState<string>(() => getInitialPath());
  const [pubConfig, setPubConfig] = useState<PublicSiteConfig | null>(null);

  useEffect(() => {
    fetchPublicConfig()
      .then(setPubConfig)
      .catch(() => {
        // App remains usable with defaults if public config endpoint is temporarily unreachable
      });

    try {
      if (!window.sessionStorage.getItem(SESSION_VISIT_KEY)) {
        window.sessionStorage.setItem(SESSION_VISIT_KEY, '1');
        trackAnalyticsEvent({ type: 'visit', page: getInitialPath() });
      }
    } catch {
      // sessionStorage optional
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const domain = pubConfig?.branding.domain || 'amchi.novesta.online';
    const tool = TOOL_BY_SLUG.get(pathname);
    const guide = GUIDE_BY_SLUG.get(pathname);
    const productPage = PRODUCT_PAGE_BY_SLUG.get(pathname);

    const knownRoute = isKnownAppRoute(pathname);
    let title = 'AmchiPDF — Free PDF, AI Document Studio, Resume & Utility Tools | AmchiTools';
    let description =
      'Merge, edit, convert, build 6-template resumes, generate invoices, and summarize or translate PDFs with AI. Free forever with browser-first privacy.';

    if (!knownRoute) {
      title = 'Page Not Found (404) | AmchiPDF';
      description = 'The page you requested could not be found. Browse all free PDF, Image, Word, Excel, and AI tools on AmchiPDF.';
    } else if (pathname === '/tools') {
      title = `All ${TOOL_CATALOG.length} Free PDF, AI, Office & Utility Tools | AmchiPDF`;
      description =
        `Search and launch all ${TOOL_CATALOG.length} free AmchiPDF tools including AI Document Studio, PDF editor, converters, 6-template resume builder, invoice generator, and QR creator.`;
    } else if (productPage) {
      title = `${productPage.label} Tools — ${productPage.headline} | AmchiPDF`;
      description = productPage.description;
    } else if (tool) {
      title = `${tool.title} — Free Online Tool | AmchiPDF`;
      description = tool.description;
    } else if (guide) {
      title = `${guide.title} | AmchiPDF Guides`;
      description = guide.summary;
    } else if (pathname === '/guides') {
      title = 'Helpful Document Guides & Tutorials | AmchiPDF';
      description =
        'Original step-by-step guides for merging, splitting, compressing, converting, signing, and protecting documents.';
    } else if (pathname === '/diagnostics') {
      title = 'System Diagnostics & Engine Status | AmchiPDF';
      description = 'Live status of browser and server document conversion engines powering AmchiPDF.';
    } else if (pathname === '/about') {
      title = 'About Us | AmchiPDF';
      description = 'Learn about AmchiPDF, our mission to provide free, watermark-free document and utility tools, and our browser-first privacy model.';
    } else if (pathname === '/contact') {
      title = 'Contact Us | AmchiPDF';
      description = 'Contact AmchiPDF for bug reports, feature requests, privacy inquiries, or advertising questions.';
    } else if (pathname === '/terms') {
      title = 'Terms of Service | AmchiPDF';
      description = 'Terms governing your use of AmchiPDF free online document, office, image, and utility tools.';
    } else if (pathname === '/privacy') {
      title = 'Privacy & Security Policy | AmchiPDF';
      description = 'How AmchiPDF processes files locally, discloses Google AdSense cookies and opt-out settings, and isolates temporary server conversions.';
    } else if (pathname.startsWith('/admin')) {
      title = 'Owner Admin Console | AmchiPDF';
      description = 'Owner-only configuration, analytics, processing health, and ad placement dashboard.';
    } else if (pathname === '/ai-directory') {
      title = 'All AI Tools, Coding CLIs & Best AI for Each Task | AmchiPDF';
      description =
        'Compare ChatGPT, Claude, Gemini, DeepSeek, Claude Code, OpenAI Codex, Gemini CLI, Cursor, Midjourney, Ollama, and 50+ more AI tools with verified links and best-for recommendations.';
    } else if (pathname === '/google-workspace') {
      title = 'Google Drive, Docs, Sheets & Slides Hub | AmchiPDF';
      description =
        'Connect your Google Workspace to browse Drive files, preview Docs, Sheets, and Slides, export to PDF or Office, and save files back to Drive.';
    } else if (VALID_ACCOUNT_PATHS.has(pathname)) {
      title = pathname === '/signup' ? 'Create Account | AmchiPDF' : 'Account & Sign In | AmchiPDF';
      description = 'Manage your AmchiPDF profile, synced favorites, recent tools, and preferences.';
    }

    document.title = title;
    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    setMeta(
      'meta[name="robots"]',
      !knownRoute ||
        pathname.startsWith('/admin') ||
        pathname === '/diagnostics' ||
        VALID_ACCOUNT_PATHS.has(pathname)
        ? 'noindex, follow'
        : 'index, follow, max-image-preview:large, max-snippet:-1'
    );
    const liveOrigin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : `https://${domain}`;
    const canonicalUrl = `${liveOrigin}${pathname === '/' ? '/' : pathname}`;
    setMeta('meta[name="description"]', description);
    if (tool && tool.keywords.length > 0) {
      setMeta('meta[name="keywords"]', [tool.title, ...tool.keywords, 'free online tool', 'AmchiPDF'].join(', '));
    }
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:url"]', canonicalUrl);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    let routeLd = document.getElementById('amchi-route-ldjson') as HTMLScriptElement | null;
    if (tool || productPage || guide) {
      if (!routeLd) {
        routeLd = document.createElement('script');
        routeLd.id = 'amchi-route-ldjson';
        routeLd.type = 'application/ld+json';
        document.head.appendChild(routeLd);
      }
      const suite = tool ? PRODUCT_PAGE_BY_SLUG.get(`/${tool.category}-tools`) : productPage;
      const items: Array<Record<string, unknown>> = [
        { '@type': 'ListItem', position: 1, name: 'AmchiPDF', item: `${liveOrigin}/` },
      ];
      if (guide) {
        items.push({ '@type': 'ListItem', position: 2, name: 'Guides', item: `${liveOrigin}/guides` });
        items.push({ '@type': 'ListItem', position: 3, name: guide.title, item: canonicalUrl });
      } else {
        if (suite) {
          items.push({ '@type': 'ListItem', position: 2, name: suite.label, item: `${liveOrigin}${suite.slug}` });
        }
        if (tool) {
          items.push({ '@type': 'ListItem', position: suite ? 3 : 2, name: tool.title, item: canonicalUrl });
        }
      }
      const graph: Array<Record<string, unknown>> = [
        { '@type': 'BreadcrumbList', itemListElement: items },
      ];
      if (tool) {
        graph.push({
          '@type': 'SoftwareApplication',
          name: tool.title,
          description: tool.description,
          url: canonicalUrl,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'All',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        });
        graph.push({
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `Is ${tool.title} free to use without watermarks?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: `Yes. ${tool.title} is completely free on desktop and mobile with no watermarks, subscriptions, or paywalls.`,
              },
            },
            {
              '@type': 'Question',
              name: `Are my documents kept private when using ${tool.title}?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text:
                  tool.execution === 'device'
                    ? `${tool.title} runs directly inside your browser memory. Your files are not uploaded to a remote server.`
                    : `${tool.title} processes files securely over HTTPS and removes temporary files automatically after you download your result.`,
              },
            },
            {
              '@type': 'Question',
              name: `What does ${tool.title} do?`,
              acceptedAnswer: { '@type': 'Answer', text: tool.description },
            },
          ],
        });
      } else if (guide) {
        graph.push({
          '@type': 'HowTo',
          name: guide.title,
          description: guide.summary,
          step: guide.steps.map((s, idx) => ({
            '@type': 'HowToStep',
            position: idx + 1,
            name: s.heading,
            text: s.body,
          })),
        });
        graph.push({
          '@type': 'FAQPage',
          mainEntity: guide.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        });
      }
      routeLd.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
    } else if (routeLd) {
      routeLd.remove();
    }

    if (tool) {
      void recordToolVisit(tool);
    }

    if (knownRoute && !pathname.startsWith('/admin')) {
      trackAnalyticsEvent({
        type: 'pageview',
        page: pathname,
        toolId: tool?.id,
      });
    }
  }, [pathname, pubConfig, recordToolVisit]);

  const navigate = (nextRaw: string) => {
    const next = normalizePath(nextRaw);
    if (next !== pathname) {
      window.history.pushState({}, '', next);
      setPathname(next);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleDark = () => {
    const next = !darkMode;
    onToggleDark();
    void syncThemePreference(next ? 'dark' : 'light');
  };

  const renderRoute = () => {
    if (pathname === '/') {
      return <LandingPage onNavigate={navigate} disabledTools={pubConfig?.tools} />;
    }

    if (pathname === '/tools') {
      return <OverviewPage onNavigate={navigate} disabledTools={pubConfig?.tools} />;
    }

    const productPage = PRODUCT_PAGE_BY_SLUG.get(pathname);
    if (productPage) {
      return (
        <OverviewPage
          pageProduct={productPage.id}
          onNavigate={navigate}
          disabledTools={pubConfig?.tools}
        />
      );
    }

    if (VALID_ADMIN_PATHS.has(pathname)) {
      return <AdminDashboard currentPath={pathname} onNavigate={navigate} />;
    }

    if (pathname === '/guides' || pathname.startsWith('/guides/')) {
      return <GuidesPage currentPath={pathname} onNavigate={navigate} />;
    }

    if (pathname === '/diagnostics') {
      return <DiagnosticsPage />;
    }

    if (pathname === '/about') {
      return <AboutPage onNavigate={navigate} />;
    }

    if (pathname === '/contact') {
      return <ContactPage onNavigate={navigate} />;
    }

    if (pathname === '/terms') {
      return <TermsPage onNavigate={navigate} />;
    }

    if (pathname === '/privacy') {
      return <PrivacyPage onNavigate={navigate} />;
    }

    if (VALID_ACCOUNT_PATHS.has(pathname)) {
      return (
        <AccountPage
          initialMode={pathname === '/signup' ? 'signup' : 'signin'}
          darkMode={darkMode}
          onToggleDark={onToggleDark}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/ai-directory') {
      return (
        <>
          <AiDirectoryPage onNavigate={navigate} />
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 mt-6">
            <AdSlot key="ai-dir-ad-bottom" placement="home" pathname={pathname} format="auto" />
          </div>
        </>
      );
    }

    if (pathname === '/google-workspace') {
      return <GoogleWorkspacePage onNavigate={navigate} />;
    }

    const tool = TOOL_BY_SLUG.get(pathname);
    if (tool && pubConfig?.tools && pubConfig.tools[tool.id] === false) {
      return (
        <DisabledToolPage
          tool={tool}
          onNavigate={navigate}
          disabledTools={pubConfig?.tools}
        />
      );
    }

    let content: React.ReactNode = null;
    switch (pathname) {
      case '/merge-pdf':
        content = <MergeTool />;
        break;
      case '/split-pdf':
      case '/extract-pages':
        content = <SplitTool />;
        break;
      case '/rotate-pdf':
        content = <RotateTool />;
        break;
      case '/organize-pdf':
        content = <OrganizeTool />;
        break;
      case '/edit-pdf':
        content = <PdfEditorTool />;
        break;
      case '/sign-pdf':
        content = <PdfEditorTool initialTool="select" />;
        break;
      case '/word-editor':
        content = <WordEditorTool />;
        break;
      case '/pdf-to-word':
        content = <ConvertTool initialTab="docx" />;
        break;
      case '/compress-pdf':
        content = <ConvertTool initialTab="compress" />;
        break;
      case '/jpg-to-pdf':
      case '/png-to-pdf':
      case '/images-to-pdf':
        content = <ImageConvertTool initialTab="img-to-pdf" />;
        break;
      case '/pdf-to-jpg':
      case '/pdf-to-png':
        content = (
          <ImageConvertTool
            initialTab="pdf-to-img"
            initialFormat={pathname === '/pdf-to-jpg' ? 'jpeg' : 'png'}
          />
        );
        break;
      case '/crop-pdf':
      case '/remove-pages':
      case '/page-numbers':
      case '/watermark-pdf':
      case '/pdf-to-text':
      case '/redact-pdf':
      case '/protect-pdf':
      case '/unlock-pdf':
      case '/ocr-pdf':
        content = (
          <QuickPdfTools
            key={pathname}
            toolId={
              pathname.slice(1) as
                | 'crop-pdf'
                | 'remove-pages'
                | 'page-numbers'
                | 'watermark-pdf'
                | 'pdf-to-text'
                | 'redact-pdf'
                | 'protect-pdf'
                | 'unlock-pdf'
                | 'ocr-pdf'
            }
            onNavigate={navigate}
          />
        );
        break;
      case '/csv-to-excel':
      case '/excel-to-csv':
      case '/spreadsheet-viewer':
      case '/word-to-text':
      case '/text-to-word':
      case '/pdf-to-excel':
      case '/pdf-to-powerpoint':
      case '/word-to-pdf':
      case '/excel-to-pdf':
      case '/powerpoint-to-pdf':
      case '/slide-preview':
        content = (
          <OfficeSuiteTools
            key={pathname}
            toolId={
              pathname.slice(1) as
                | 'csv-to-excel'
                | 'excel-to-csv'
                | 'spreadsheet-viewer'
                | 'word-to-text'
                | 'text-to-word'
                | 'pdf-to-excel'
                | 'pdf-to-powerpoint'
                | 'word-to-pdf'
                | 'excel-to-pdf'
                | 'powerpoint-to-pdf'
                | 'slide-preview'
            }
          />
        );
        break;
      case '/gst-calculator':
      case '/sip-calculator':
      case '/fd-calculator':
      case '/discount-calculator':
      case '/cgpa-to-percentage':
      case '/days-calculator':
      case '/unit-converter':
      case '/number-to-words':
      case '/typing-test':
      case '/encoder-decoder':
        content = <EverydayTools key={pathname} toolId={pathname.slice(1)} />;
        break;
      case '/heic-to-jpg':
      case '/svg-to-png':
      case '/image-color-picker':
      case '/qr-code-scanner':
      case '/barcode-generator':
        content = <ImageCodeTools key={pathname} toolId={pathname.slice(1)} />;
        break;
      case '/bulk-image-resizer':
        content = <BulkImageResizer />;
        break;
      case '/compress-image-to-kb':
      case '/image-compressor':
      case '/image-resizer':
      case '/crop-image':
      case '/rotate-flip-image':
      case '/watermark-image':
      case '/passport-photo-maker':
      case '/image-to-base64':
      case '/jpg-to-png':
      case '/png-to-jpg':
      case '/webp-converter':
        content = (
          <ImageSuiteTools
            key={pathname}
            toolId={
              pathname.slice(1) as
                | 'compress-image-to-kb'
                | 'image-compressor'
                | 'image-resizer'
                | 'crop-image'
                | 'rotate-flip-image'
                | 'watermark-image'
                | 'passport-photo-maker'
                | 'image-to-base64'
                | 'jpg-to-png'
                | 'png-to-jpg'
                | 'webp-converter'
            }
            onNavigate={navigate}
          />
        );
        break;
      case '/html-to-pdf':
      case '/markdown-to-pdf':
      case '/grayscale-pdf':
      case '/flatten-pdf':
      case '/pdf-metadata':
      case '/compare-pdf':
      case '/qr-code-generator':
        content = (
          <TrendingTools
            key={pathname}
            toolId={
              pathname.slice(1) as
                | 'html-to-pdf'
                | 'markdown-to-pdf'
                | 'grayscale-pdf'
                | 'flatten-pdf'
                | 'pdf-metadata'
                | 'compare-pdf'
                | 'qr-code-generator'
            }
          />
        );
        break;
      case '/invoice-generator':
      case '/resume-builder':
      case '/word-counter':
      case '/password-generator':
      case '/json-formatter':
      case '/text-to-speech':
        content = (
          <GlobalUtilityTools
            key={pathname}
            toolId={
              pathname.slice(1) as
                | 'invoice-generator'
                | 'resume-builder'
                | 'word-counter'
                | 'password-generator'
                | 'json-formatter'
                | 'text-to-speech'
            }
          />
        );
        break;
      case '/ai-summarizer':
      case '/ai-ask-pdf':
      case '/ai-writer':
      case '/ai-resume-coach':
      case '/ai-translator':
        content = (
          <AiToolsWorkspace
            key={pathname}
            toolId={
              pathname.slice(1) as
                | 'ai-summarizer'
                | 'ai-ask-pdf'
                | 'ai-writer'
                | 'ai-resume-coach'
                | 'ai-translator'
            }
            onNavigate={navigate}
          />
        );
        break;
      case '/age-calculator':
      case '/emi-calculator':
      case '/bmi-calculator':
      case '/percentage-calculator':
      case '/case-converter':
      case '/text-diff-checker':
        content = (
          <HighReachTools
            key={pathname}
            toolId={
              pathname.slice(1) as
                | 'age-calculator'
                | 'emi-calculator'
                | 'bmi-calculator'
                | 'percentage-calculator'
                | 'case-converter'
                | 'text-diff-checker'
            }
          />
        );
        break;
      default:
        return <NotFoundPage currentPath={pathname} onNavigate={navigate} />;
    }

    const showToolAds =
      pathname !== '/edit-pdf' &&
      pathname !== '/sign-pdf' &&
      pathname !== '/word-editor' &&
      pathname !== '/redact-pdf';

    return (
      <>
        {showToolAds && (
          <div className="max-w-[1040px] mx-auto px-4 sm:px-6 pt-2">
            <AdBanner
              key={`tool-top-${pathname}`}
              slotName="TOOL_TOP"
              format="horizontal"
              pathname={pathname}
            />
          </div>
        )}
        {content}
        {showToolAds && tool && <ToolContentSection tool={tool} />}
        {tool && <RelatedTools tool={tool} onNavigate={navigate} />}
        {/* Kept below the help text so it is never next to convert or download buttons */}
        {showToolAds && (
          <div className="max-w-[1040px] mx-auto px-4 sm:px-6 mt-4">
            <AdBanner
              key={`tool-bottom-${pathname}`}
              slotName="TOOL_BOTTOM"
              format="horizontal"
              pathname={pathname}
            />
          </div>
        )}
      </>
    );
  };

  return (
    <AdProvider serverConfig={pubConfig?.ads} siteDomain={pubConfig?.branding?.domain}>
      <div className="min-h-screen flex flex-col bg-canvas text-ink">
        <Header
          currentPath={pathname}
          darkMode={darkMode}
          onToggleDark={handleToggleDark}
          onNavigate={navigate}
        />

        <main className="flex-1 w-full">
          <ErrorBoundary key={pathname}>
            <div key={pathname} className="amchi-page-enter">
              <Suspense fallback={<RouteFallback />}>{renderRoute()}</Suspense>
            </div>
          </ErrorBoundary>
        </main>

        <Footer currentPath={pathname} onNavigate={navigate} />
        <ConsentManager />
        <AuthModal />

        {syncNotice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] bg-surface-inverse text-surface px-4 py-2.5 rounded-[var(--radius-sm)] shadow-[var(--shadow-1)] flex items-center gap-3 text-[13px] font-medium"
          >
            <span>{syncNotice}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={clearSyncNotice}
              className="opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </AdProvider>
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DARK_MODE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(DARK_MODE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const applyRemoteTheme = useCallback((theme: 'light' | 'dark') => {
    setDarkMode(theme === 'dark');
  }, []);

  return (
    <ErrorBoundary>
      <FirebaseAuthProvider
        currentTheme={darkMode ? 'dark' : 'light'}
        onApplyRemoteTheme={applyRemoteTheme}
      >
        <AppShell darkMode={darkMode} onToggleDark={() => setDarkMode((d) => !d)} />
      </FirebaseAuthProvider>
    </ErrorBoundary>
  );
}
