import { useEffect, useRef } from 'react';
import {
  ADSENSE_CLIENT_ID,
  AD_SLOTS,
  ENABLE_ADS,
  isAdExcludedPath,
  isValidAdSenseClientId,
  isValidAdSlotId,
  type AdSlotName,
} from '../config/adsConfig';
import { useAdContext } from './AdProvider';

export type AdBannerFormat = 'horizontal' | 'rectangle' | 'auto';

interface AdBannerProps {
  slotName: AdSlotName;
  format?: AdBannerFormat;
  pathname?: string;
  className?: string;
}

const FORMAT_META: Record<AdBannerFormat, { minHeightClass: string; sizeLabel: string; adFormat: string }> = {
  horizontal: {
    minHeightClass: 'min-h-[90px]',
    sizeLabel: 'Responsive horizontal (min 90px)',
    adFormat: 'horizontal',
  },
  rectangle: {
    minHeightClass: 'min-h-[250px]',
    sizeLabel: 'Rectangle (min 250px)',
    adFormat: 'rectangle',
  },
  auto: {
    minHeightClass: 'min-h-[90px]',
    sizeLabel: 'Responsive auto (min 90px)',
    adFormat: 'auto',
  },
};

/**
 * Reusable, CLS-safe, Google AdSense policy-compliant ad unit.
 * - Guards against React Strict Mode double-pushes using ref + DOM status check.
 * - Wraps adsbygoogle.push({}) in try/catch so ad-blockers never break the app.
 * - Reserves minimum height to eliminate Cumulative Layout Shift (CLS).
 * - Displays a subtle "Advertisement" label and 24px vertical breathing room.
 * - Renders a lightweight preview box in dev mode or when ENABLE_ADS is false.
 */
export function AdBanner({
  slotName,
  format = 'horizontal',
  pathname,
  className = '',
}: AdBannerProps) {
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedKeyRef = useRef<string | null>(null);

  const currentPath =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const excluded = isAdExcludedPath(currentPath);

  const { config: runtimeConfig } = useAdContext();
  const rawBuildClient = ADSENSE_CLIENT_ID;
  const rawBuildSlot = AD_SLOTS[slotName];
  const runtimeSlot =
    slotName === 'HOME_BANNER'
      ? runtimeConfig.slotHome
      : slotName === 'SIDEBAR'
      ? runtimeConfig.slotSidebar
      : runtimeConfig.slotTool;

  const clientId = isValidAdSenseClientId(rawBuildClient)
    ? rawBuildClient
    : (runtimeConfig.clientId || '').trim();
  const slotId = isValidAdSlotId(rawBuildSlot)
    ? rawBuildSlot
    : (runtimeSlot || '').trim();

  const showPlaceholder = import.meta.env.DEV || !ENABLE_ADS;
  const hasRealIds = isValidAdSenseClientId(clientId) && isValidAdSlotId(slotId);
  const canPushRealAd = !excluded && !showPlaceholder && hasRealIds;
  const pushKey = `${currentPath}:${slotName}:${slotId}:${format}`;
  const meta = FORMAT_META[format];

  useEffect(() => {
    if (!canPushRealAd) return;
    if (pushedKeyRef.current === pushKey) return;

    const insEl = insRef.current;
    if (!insEl) return;
    if (insEl.getAttribute('data-adsbygoogle-status')) {
      pushedKeyRef.current = pushKey;
      return;
    }

    pushedKeyRef.current = pushKey;
    try {
      const w = window as Window & { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      // Gracefully ignore ad-blocker or blocked network errors
    }
  }, [canPushRealAd, pushKey]);

  if (excluded) return null;

  if (showPlaceholder) {
    return (
      <aside
        aria-label="Advertisement placeholder"
        data-ad-safe-zone="outside-workspace"
        data-no-print="true"
        className={`w-full my-6 ${
          format === 'rectangle' ? 'max-w-[336px] mx-auto' : 'max-w-[1120px] mx-auto'
        } ${className}`}
      >
        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle mb-1.5 text-center">
          Advertisement
        </p>
        <div
          className={`w-full ${meta.minHeightClass} rounded-[var(--radius-xs)] border border-dashed border-line-strong bg-surface-raised/60 flex flex-col items-center justify-center px-4 py-3 text-center`}
        >
          <span className="font-mono text-[12px] font-semibold text-ink-muted">
            Ad Slot: {slotName}
          </span>
          <span className="text-[11.5px] text-ink-subtle mt-0.5">
            {meta.sizeLabel} &middot; {ENABLE_ADS ? 'Preview (DEV)' : 'Ads disabled'}
          </span>
        </div>
      </aside>
    );
  }

  // In production with unapproved placeholder IDs, stay invisible rather than showing broken boxes
  if (!hasRealIds) return null;

  return (
    <aside
      aria-label="Advertisement"
      data-ad-safe-zone="outside-workspace"
      data-no-print="true"
      className={`w-full my-6 ${
        format === 'rectangle' ? 'max-w-[336px] mx-auto' : 'max-w-[1120px] mx-auto'
      } ${className}`}
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle mb-1.5 text-center">
        Advertisement
      </p>
      <div
        className={`w-full ${meta.minHeightClass} rounded-[var(--radius-xs)] border border-line bg-surface-muted/40 flex items-center justify-center overflow-hidden`}
      >
        <ins
          ref={insRef}
          key={pushKey}
          className="adsbygoogle block w-full text-center"
          data-ad-client={clientId}
          data-ad-slot={slotId}
          data-ad-format={meta.adFormat}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
