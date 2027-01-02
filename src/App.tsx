import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AdProvider } from './components/AdProvider';
import { AdSlot } from './components/AdSlot';
import { RelatedTools } from './components/RelatedTools';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DisabledToolPage, NotFoundPage } from './components/ErrorPage';
import { FirebaseAuthProvider, useFirebaseAuth } from './components/FirebaseAuthContext';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { OverviewPage } from './components/OverviewPage';
import { AD_SCRIPT_ID, isAdHost, isParentHost, needsPageLoad } from './config/adsConfig';
import { TOOL_BY_SLUG, TOOL_CATALOG } from './data/catalog';
import { GUIDE_BY_SLUG } from './data/guides';
import { PRODUCT_PAGE_BY_SLUG } from './data/productPages';
import { VariantContext } from './components/tools/VariantContext';
import { VARIANT_BY_SLUG, toolForPath } from './data/toolVariants';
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
const PdfMoreTools = lazy(() =>
  import('./components/tools/PdfMoreTools').then((m) => ({ default: m.PdfMoreTools }))
);
const GifMemeTools = lazy(() =>
  import('./components/tools/GifMemeTools').then((m) => ({ default: m.GifMemeTools }))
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
/** The help texts are long, so they load apart from the app. The server has already sent them to the reader. */
const ToolContentSection = lazy(() =>
  import('./components/ToolContentSection').then((m) => ({ default: m.ToolContentSection }))
);
const GuidesPage = lazy(() => import('./components/GuidesPage').then((m) => ({ default: m.GuidesPage })));
const DiagnosticsPage = lazy(() =>
  import('./components/DiagnosticsPage').then((m) => ({ default: m.DiagnosticsPage }))
);
const PrivacyPage = lazy(() => import('./components/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const AboutPage = lazy(() => import('./components/AboutPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./components/SiteInfoPages').then((m) => ({ default: m.ContactPage })));
const TermsPage = lazy(() => import('./components/TermsPage').then((m) => ({ default: m.TermsPage })));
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

/** Full-screen editors: the help text below would sit under the workspace. */
const TOOLS_WITHOUT_HELP = new Set(['/edit-pdf', '/sign-pdf', '/word-editor', '/redact-pdf']);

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
  if (toolForPath(pathname)) return true;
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
    <div className="min-h-screen max-w-[960px] mx-auto px-4 sm:px-6 py-16 text-center">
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
    let current = true;
    void import('./lib/seo').then((seo) => {
      if (current) updateHead(seo);
    });
    return () => {
      current = false;
    };

    function updateHead({ getPageMeta, getStructuredData }: typeof import('./lib/seo')) {
    const domain = pubConfig?.branding.domain || 'amchipdf.novesta.online';
    const knownRoute = isKnownAppRoute(pathname);
    const { title, description } = getPageMeta(pathname, knownRoute);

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
    // The server writes the official address into the page, which can differ from the one in use.
    const official = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
    const liveOrigin = official ? new URL(official).origin : `https://${domain}`;
    const canonicalUrl = `${liveOrigin}${pathname === '/' ? '/' : pathname}`;
    setMeta('meta[name="description"]', description);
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
    const graph = getStructuredData(pathname, liveOrigin);
    if (graph.length > 0) {
      if (!routeLd) {
        routeLd = document.createElement('script');
        routeLd.id = 'amchi-route-ldjson';
        routeLd.type = 'application/ld+json';
        document.head.appendChild(routeLd);
      }
      routeLd.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
    } else if (routeLd) {
      routeLd.remove();
    }
    }
  }, [pathname, pubConfig]);

  useEffect(() => {
    const tool = toolForPath(pathname);
    const knownRoute = isKnownAppRoute(pathname);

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
      // Until the settings arrive, a page that has the ad script is left with a real page load.
      const reload = pubConfig
        ? isParentHost(window.location.hostname, pubConfig.branding.domain) ||
          (isAdHost(window.location.hostname, pubConfig.branding.domain) && needsPageLoad(pubConfig.ads, pathname, next, pubConfig.tools))
        : document.getElementById(AD_SCRIPT_ID) !== null;
      if (reload) {
        window.location.assign(next);
        return;
      }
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
            <AdSlot placement="category" pathname={pathname} />
          </div>
        </>
      );
    }

    if (pathname === '/google-workspace') {
      return <GoogleWorkspacePage onNavigate={navigate} />;
    }

    const variant = VARIANT_BY_SLUG.get(pathname);
    const tool = toolForPath(pathname);
    /** Special pages show the same component as their tool. */
    const toolPath = tool?.slug ?? pathname;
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
    switch (toolPath) {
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
              toolPath.slice(1) as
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
              toolPath.slice(1) as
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
        content = <EverydayTools key={pathname} toolId={toolPath.slice(1)} />;
        break;
      case '/heic-to-jpg':
      case '/svg-to-png':
      case '/image-color-picker':
      case '/qr-code-scanner':
      case '/barcode-generator':
        content = <ImageCodeTools key={pathname} toolId={toolPath.slice(1)} />;
        break;
      case '/resize-pdf':
      case '/compress-pdf-to-kb':
      case '/pages-per-sheet':
      case '/extract-images-from-pdf':
      case '/fill-pdf-form':
      case '/repair-pdf':
      case '/header-footer-pdf':
      case '/remove-blank-pages':
      case '/mix-pdf':
        content = <PdfMoreTools key={pathname} toolId={toolPath.slice(1)} />;
        break;
      case '/gif-memes':
      case '/meme-generator':
      case '/gif-maker':
      case '/video-to-gif':
        content = <GifMemeTools key={pathname} toolId={toolPath.slice(1)} onNavigate={navigate} />;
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
              toolPath.slice(1) as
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
              toolPath.slice(1) as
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
              toolPath.slice(1) as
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
              toolPath.slice(1) as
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
              toolPath.slice(1) as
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

    return (
      <>
        <VariantContext.Provider key={variant?.slug ?? 'tool'} value={variant ?? null}>{content}</VariantContext.Provider>
        {tool && !TOOLS_WITHOUT_HELP.has(pathname) && (
          <Suspense fallback={null}>
            <ToolContentSection path={pathname} onNavigate={navigate} />
          </Suspense>
        )}
        {tool && <RelatedTools tool={tool} onNavigate={navigate} />}
      </>
    );
  };

  return (
    <AdProvider config={pubConfig?.ads}>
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
