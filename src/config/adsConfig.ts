/**
 * Where Google AdSense may appear. The server uses these rules to decide which pages get the
 * AdSense script, and the browser uses them to decide which pages show an ad unit.
 * Setup guide: ADSENSE.md
 */
import { TOOL_BY_SLUG } from '../data/catalog';
import { GUIDE_BY_SLUG, type GuideArticle } from '../data/guides';
import { PRODUCT_PAGE_BY_SLUG } from '../data/productPages';
import { getToolFaqs } from '../lib/seo';

/**
 * Every ad unit in the AdSense account. `id` is used unless the server has VITE_ADSENSE_<env>, or the
 * older ADSENSE_<olderEnv>. Ad unit numbers are public: they are in the source of every page with ads.
 */
export const AD_UNITS = {
  slotHome: { label: 'Home', id: '1696224309', env: 'HOME_SLOT', olderEnv: 'SLOT_HOME' },
  slotHomeTop: { label: 'Home Top', id: '8108967294', env: 'HOME_TOP_SLOT' },
  slotHomeBottom: { label: 'Home Bottom', id: '6859610592', env: 'HOME_BOTTOM_SLOT' },
  slotGuide: { label: 'Article', id: '9422048966', env: 'ARTICLE_SLOT', olderEnv: 'SLOT_GUIDE' },
  slotTool: { label: 'Tool', id: '1379219052', env: 'TOOL_SLOT', olderEnv: 'SLOT_TOOL' },
  slotSidebar: { label: 'Tool Sidebar', id: '3076278255', env: 'SIDEBAR_SLOT', olderEnv: 'SLOT_SIDEBAR' },
  slotToolBottom: { label: 'Tool Bottom', id: '2314549289', env: 'TOOL_BOTTOM_SLOT' },
  slotGuideFooter: { label: 'Guide Footer', id: '4106143107', env: 'GUIDE_FOOTER_SLOT' },
  slotImageTools: { label: 'Image Tools', id: '8137033245', env: 'IMAGE_TOOLS_SLOT' },
  slotOcrTools: { label: 'OCR Tools', id: '7375304277', env: 'OCR_TOOLS_SLOT' },
  slotRelatedTools: { label: 'Related Tools', id: '4233447259', env: 'RELATED_TOOLS_SLOT' },
  slotWordGuides: { label: 'Word Guides', id: '2242397098', env: 'WORD_GUIDES_SLOT' },
  slotExcelGuides: { label: 'Excel Guides', id: '8616233758', env: 'EXCEL_GUIDES_SLOT' },
  slotCalculatorGuides: { label: 'Calculator Guides', id: '4749140930', env: 'CALCULATOR_GUIDES_SLOT' },
  slotPdfGuides: { label: 'PDF Guides', id: '9191570946', env: 'PDF_GUIDES_SLOT' },
  slotConversionGuides: { label: 'Conversion Guides', id: '3391138872', env: 'CONVERSION_GUIDES_SLOT' },
} as const satisfies Record<string, { label: string; id: string; env: string; olderEnv?: string }>;

export type AdUnitKey = keyof typeof AD_UNITS;
export const AD_UNIT_KEYS = Object.keys(AD_UNITS) as AdUnitKey[];

/** One value for every ad unit. */
export const mapAdUnits = <T>(value: (key: AdUnitKey) => T) =>
  Object.fromEntries(AD_UNIT_KEYS.map((key) => [key, value(key)])) as Record<AdUnitKey, T>;

export interface AdsConfig extends Record<AdUnitKey, string> {
  enabled: boolean;
  clientId: string;
  /** Set when Auto ads are switched on for this site in AdSense. */
  autoAdsEnabled: boolean;
}

export const NO_ADS: AdsConfig = { enabled: false, clientId: '', autoAdsEnabled: false, ...mapAdUnits(() => '') };

/** A place on a page. Which ad unit it shows depends on the page, see getAdUnitKey. */
export type AdPlacement =
  | 'home-top'
  | 'home-bottom'
  | 'category'
  | 'category-help'
  | 'tool'
  | 'tool-bottom'
  | 'tool-sidebar'
  | 'guide'
  | 'guide-footer';

/** From this width there is room for an ad beside the help text of a tool. */
export const SIDEBAR_MIN_WIDTH = 1440;

/** Marks the AdSense script that the server puts in the page head. */
export const AD_SCRIPT_ID = 'amchi-adsense';
/** Set to 'non_personalized' by the choice on the privacy page. */
export const AD_CHOICE_KEY = 'amchipdf_ad_consent_v1';

/**
 * Tools that never show ads: editors where a stray click is likely, pages that ask for a
 * password, and GIF search, whose results come from other people.
 */
const TOOLS_WITHOUT_ADS = new Set([
  '/edit-pdf',
  '/sign-pdf',
  '/word-editor',
  '/redact-pdf',
  '/protect-pdf',
  '/unlock-pdf',
  '/password-generator',
  '/gif-memes',
]);

export const isValidAdSenseClientId = (id: string) => /^ca-pub-\d{16}$/.test(id.trim());
export const isValidAdSlotId = (id: string) => /^\d{6,20}$/.test(id.trim());

/** Only pages with their own content are listed, so errors, sign-in, admin and policy pages get none. */
export function getAdPageKind(path: string, tools: Record<string, boolean> = {}): 'home' | 'category' | 'guide' | 'tool' | null {
  if (path === '/') return 'home';
  if (path === '/tools' || path === '/ai-directory' || PRODUCT_PAGE_BY_SLUG.has(path)) return 'category';
  if (GUIDE_BY_SLUG.has(path)) return 'guide';
  const tool = TOOL_BY_SLUG.get(path);
  return tool && tools[tool.id] !== false && !TOOLS_WITHOUT_ADS.has(path) ? 'tool' : null;
}

/**
 * Whether the page may load the AdSense script. Google chooses where Auto ads go, which could be
 * next to an upload or download button, so with Auto ads on the tool pages do not load it.
 */
export function pageLoadsAds(ads: AdsConfig, path: string, tools?: Record<string, boolean>): boolean {
  if (!ads.enabled || !isValidAdSenseClientId(ads.clientId)) return false;
  const kind = getAdPageKind(path, tools);
  return kind !== null && !(kind === 'tool' && ads.autoAdsEnabled);
}

/**
 * Whether moving between two pages needs a real page load. A loaded ad script cannot be removed,
 * so pages with and without ads never share a document. Auto ads also only scan a loaded page.
 */
export function needsPageLoad(ads: AdsConfig, from: string, to: string, tools?: Record<string, boolean>): boolean {
  const next = pageLoadsAds(ads, to, tools);
  return pageLoadsAds(ads, from, tools) !== next || (next && ads.autoAdsEnabled);
}

/** Real ads run on the official address only: not on localhost, previews or onrender.com. */
export function isAdHost(hostname: string, siteDomain: string | undefined): boolean {
  const live = (siteDomain || '').trim().toLowerCase();
  const host = hostname.toLowerCase();
  return live !== '' && (host === live || host === `www.${live}`);
}

/**
 * The main domain above the site, such as novesta.online. AdSense verifies that one, so it shows
 * the home page with the AdSense tags and sends every other page to the site itself.
 */
export function isParentHost(hostname: string, siteDomain: string | undefined): boolean {
  const parent = hostname.toLowerCase().replace(/^www\./, '');
  return parent.includes('.') && (siteDomain || '').trim().toLowerCase().endsWith(`.${parent}`);
}

const GUIDE_UNITS: Record<GuideArticle['category'], AdUnitKey> = {
  PDF: 'slotPdfGuides',
  Word: 'slotWordGuides',
  Excel: 'slotExcelGuides',
  Money: 'slotCalculatorGuides',
  Images: 'slotConversionGuides',
  OCR: 'slotGuide',
  Security: 'slotGuide',
};

const countWords = (texts: string[]) => texts.join(' ').split(/\s+/).length;

/**
 * The ad unit for a place on a page, or null when the page has too little text for another ad.
 * No page shows more than two units at once.
 */
export function getAdUnitKey(placement: AdPlacement, path: string): AdUnitKey | null {
  const tool = TOOL_BY_SLUG.get(path);
  const guide = GUIDE_BY_SLUG.get(path);
  switch (placement) {
    case 'home-top':
      return path === '/' ? 'slotHomeTop' : null;
    case 'home-bottom':
      return path === '/' ? 'slotHomeBottom' : null;
    case 'category':
      return 'slotHome';
    case 'category-help':
      return PRODUCT_PAGE_BY_SLUG.has(path) ? 'slotRelatedTools' : null;
    case 'tool':
      if (!tool) return null;
      return tool.product === 'image' ? 'slotImageTools' : tool.product === 'ocr' ? 'slotOcrTools' : 'slotTool';
    case 'tool-bottom':
      return tool && getToolFaqs(tool).length >= 4 ? 'slotToolBottom' : null;
    case 'tool-sidebar':
      return tool ? 'slotSidebar' : null;
    case 'guide':
      return guide ? GUIDE_UNITS[guide.category] : null;
    case 'guide-footer': {
      if (!guide) return null;
      const words = countWords([
        guide.intro,
        ...guide.steps.flatMap((s) => [s.heading, s.body]),
        ...guide.commonErrors,
        ...guide.faqs.flatMap((f) => [f.question, f.answer]),
      ]);
      return words >= 170 ? 'slotGuideFooter' : null;
    }
  }
}

/** The ad unit number to show, or '' for no ad. */
export function getAdSlotId(ads: AdsConfig, placement: AdPlacement, path: string, screenWidth: number): string {
  const idOf = (place: AdPlacement) => {
    const key = getAdUnitKey(place, path);
    return key && isValidAdSlotId(ads[key]) ? ads[key].trim() : '';
  };
  const wide = screenWidth >= SIDEBAR_MIN_WIDTH;
  // A hidden ad must not be requested, so small screens get no sidebar at all.
  if (placement === 'tool-sidebar' && !wide) return '';
  // Where the sidebar shows, it takes the place of the unit below the questions.
  if (placement === 'tool-bottom' && wide && idOf('tool-sidebar')) return '';
  return idOf(placement);
}
