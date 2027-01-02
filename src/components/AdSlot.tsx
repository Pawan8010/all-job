import { useEffect, useRef, useState } from 'react';
import { AD_SCRIPT_ID, getAdSlotId, pageLoadsAds, type AdPlacement } from '../config/adsConfig';
import { useAdsConfig } from './AdProvider';

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
  }
}

/** Asks Google to fill a unit, once, also when React runs the effect twice. */
export function requestAd(unit: HTMLElement) {
  if (unit.dataset.requested) return;
  unit.dataset.requested = 'true';
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch {
    // Ad blockers must never break the tools.
  }
}

/**
 * One AdSense display unit. Shows nothing unless the server put the AdSense script on this page
 * and this placement has an ad unit ID. Place it between blocks of text, never beside controls.
 */
export function AdSlot({ placement, pathname }: { placement: AdPlacement; pathname: string }) {
  const ads = useAdsConfig();
  const unitRef = useRef<HTMLModElement>(null);
  // Measured once: changing the window size must not swap or reload ads.
  const [screenWidth] = useState(() => window.innerWidth);
  const slotId = getAdSlotId(ads, placement, pathname, screenWidth);
  const sidebar = placement === 'tool-sidebar';
  const show = slotId !== '' && pageLoadsAds(ads, pathname) && document.getElementById(AD_SCRIPT_ID) !== null;
  const unitKey = `${pathname}:${placement}:${slotId}`;

  useEffect(() => {
    if (show && unitRef.current) requestAd(unitRef.current);
  }, [show, unitKey]);

  if (!show) return null;

  return (
    <aside
      aria-label="Advertisements"
      data-ad-safe-zone={placement}
      data-no-print="true"
      className={`amchi-ad ${sidebar ? 'hidden min-[1440px]:block w-[300px] shrink-0 mt-8' : 'w-full max-w-[1120px] mx-auto my-10'}`}
    >
      {/* Google allows only "Advertisements" or "Sponsored Links" as the label. */}
      <p className="text-[11px] text-ink-subtle mb-1 text-center">Advertisements</p>
      {/* The reserved height stops the page from jumping when the ad arrives. */}
      <div className={sidebar ? 'min-h-[250px]' : 'min-h-[280px] sm:min-h-[120px]'}>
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
