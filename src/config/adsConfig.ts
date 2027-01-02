/**
 * Where Google AdSense may appear. The server uses these rules to decide which pages get the
 * AdSense script, and the browser uses them to decide which pages show an ad unit.
 * Setup guide: ADSENSE.md
 */
import { TOOL_BY_SLUG } from '../data/catalog';
import { GUIDE_BY_SLUG } from '../data/guides';
import { PRODUCT_PAGE_BY_SLUG } from '../data/productPages';

export interface AdsConfig {
  enabled: boolean;
  clientId: string;
  /** Home page and category pages. */
  slotHome: string;
  /** Help text under a tool. */
  slotTool: string;
  slotGuide: string;
  /** Beside a guide, on wide screens only. */
  slotSidebar: string;
  /** Set when Auto ads are switched on for this site in AdSense. */
  autoAdsEnabled: boolean;
}

export const NO_ADS: AdsConfig = {
  enabled: false,
  clientId: '',
  slotHome: '',
  slotTool: '',
  slotGuide: '',
  slotSidebar: '',
  autoAdsEnabled: false,
};

export type AdPlacement = 'home' | 'category' | 'tool' | 'guide' | 'sidebar';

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

export function getAdSlotId(ads: AdsConfig, placement: AdPlacement): string {
  const id = { home: ads.slotHome, category: ads.slotHome, tool: ads.slotTool, guide: ads.slotGuide, sidebar: ads.slotSidebar }[placement];
  return isValidAdSlotId(id) ? id.trim() : '';
}
