/**
 * Centralized Google AdSense configuration for AmchiPDF.
 *
 * Publisher ID, slot IDs and the on/off switch come from the server config
 * (/admin/ads or ADSENSE_* variables). VITE_ADSENSE_SLOT_* values are only a
 * fallback for slots the server leaves empty.
 */

const env = (typeof import.meta !== 'undefined' && import.meta.env) || ({} as Record<string, string | undefined>);

/** Build-time kill switch. Ads also need the server switch and a consent choice. */
export const ENABLE_ADS = env.VITE_ADSENSE_ENABLED !== 'false';

export const AD_SLOTS = {
  HOME_BANNER: (env.VITE_ADSENSE_SLOT_HOME || '').trim(),
  TOOL_TOP: (env.VITE_ADSENSE_SLOT_TOOL || '').trim(),
  TOOL_BOTTOM: (env.VITE_ADSENSE_SLOT_TOOL || '').trim(),
  SIDEBAR: (env.VITE_ADSENSE_SLOT_SIDEBAR || '').trim(),
} as const;

export type AdSlotName = keyof typeof AD_SLOTS;

/**
 * Policy-safe route exclusions: never render ads on empty screens, policy/legal
 * pages, contact forms, authentication/account screens, admin panels, or
 * precision canvas editors where accidental clicks are likely.
 */
export const AD_EXCLUDED_PATH_PREFIXES = [
  '/admin',
  '/privacy',
  '/terms',
  '/contact',
  '/account',
  '/signin',
  '/signup',
  '/login',
  '/diagnostics',
  '/edit-pdf',
  '/sign-pdf',
  '/word-editor',
  '/redact-pdf',
] as const;

export function isValidAdSenseClientId(clientId: string): boolean {
  return /^ca-pub-\d{10,20}$/.test(clientId.trim());
}

export function isValidAdSlotId(slotId: string): boolean {
  return /^\d{6,20}$/.test(slotId.trim());
}

export function isAdExcludedPath(pathname: string): boolean {
  const normalized = pathname.toLowerCase();
  return AD_EXCLUDED_PATH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

/** Ads must run in AdSense test mode everywhere except the live domain. */
export function isAdTestHost(hostname: string, siteDomain: string | undefined): boolean {
  const live = (siteDomain || '').trim().toLowerCase();
  const host = hostname.toLowerCase();
  return !live || (host !== live && host !== `www.${live}`);
}

/** The single rule for showing a real ad; AdBanner and AdSlot both use it. */
export function canShowAd(input: {
  enabled: boolean;
  consent: 'unset' | 'granted' | 'non_personalized';
  clientId: string;
  slotId: string;
  pathname: string;
}): boolean {
  return (
    ENABLE_ADS &&
    input.enabled &&
    input.consent !== 'unset' &&
    isValidAdSenseClientId(input.clientId) &&
    isValidAdSlotId(input.slotId) &&
    !isAdExcludedPath(input.pathname)
  );
}
