/**
 * Centralized Google AdSense configuration for AmchiPDF.
 *
 * Replace `ADSENSE_CLIENT_ID` and each value inside `AD_SLOTS` with your
 * approved Publisher ID and Ad Unit Slot IDs from Google AdSense.
 */

const env = (typeof import.meta !== 'undefined' && import.meta.env) || ({} as Record<string, string | undefined>);

export const ADSENSE_CLIENT_ID =
  (env.VITE_ADSENSE_CLIENT_ID || '').trim() || 'ca-pub-4698892959376775';

/** Master toggle to enable/disable ads across the app (placeholders still show in dev). */
export const ENABLE_ADS = env.VITE_ADSENSE_ENABLED !== 'false';

export const AD_SLOTS = {
  HOME_BANNER: (env.VITE_ADSENSE_SLOT_HOME || '').trim() || 'XXXXXXXXXX',
  TOOL_TOP: (env.VITE_ADSENSE_SLOT_TOOL || '').trim() || 'XXXXXXXXXX',
  TOOL_BOTTOM: (env.VITE_ADSENSE_SLOT_TOOL || '').trim() || 'XXXXXXXXXX',
  SIDEBAR: (env.VITE_ADSENSE_SLOT_SIDEBAR || '').trim() || 'XXXXXXXXXX',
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
