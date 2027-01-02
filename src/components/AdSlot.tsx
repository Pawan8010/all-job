import { useEffect, useRef } from 'react';
import { AD_SCRIPT_ID, getAdSlotId, pageLoadsAds, type AdPlacement } from '../config/adsConfig';
import { useAdsConfig } from './AdProvider';

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
  }
}

/**
 * One AdSense display unit. Shows nothing unless the server put the AdSense script on this page
 * and this placement has an ad unit ID. Place it between blocks of text, never beside controls.
 */
export function AdSlot({ placement, pathname }: { placement: AdPlacement; pathname: string }) {
  const ads = useAdsConfig();
  const unitRef = useRef<HTMLModElement>(null);
  const slotId = getAdSlotId(ads, placement);
  // The sidebar is not rendered on small screens: a hidden ad must not be requested.
  const fits = placement !== 'sidebar' || window.matchMedia('(min-width: 1280px)').matches;
  const show = slotId !== '' && fits && pageLoadsAds(ads, pathname) && document.getElementById(AD_SCRIPT_ID) !== null;
  const unitKey = `${pathname}:${placement}:${slotId}`;

  useEffect(() => {
    const unit = unitRef.current;
    // Each unit is requested once, also when React runs the effect twice.
    if (!show || !unit || unit.dataset.requested) return;
    unit.dataset.requested = 'true';
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers must never break the tools.
    }
  }, [show, unitKey]);

  if (!show) return null;

  return (
    <aside
      aria-label="Advertisements"
      data-ad-safe-zone={placement}
      data-no-print="true"
      className={placement === 'sidebar' ? 'w-[300px] shrink-0' : 'w-full max-w-[1120px] mx-auto my-10'}
    >
      {/* Google allows only "Advertisements" or "Sponsored Links" as the label. */}
      <p className="text-[11px] text-ink-subtle mb-1 text-center">Advertisements</p>
      {/* The reserved height stops the page from jumping when the ad arrives. */}
      <div className={placement === 'sidebar' ? 'min-h-[250px]' : 'min-h-[280px] sm:min-h-[120px]'}>
        <ins
          ref={unitRef}
          key={unitKey}
          className="adsbygoogle"
          style={{ display: 'block' }}
          data-ad-client={ads.clientId}
          data-ad-slot={slotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
