import { useEffect, useRef } from 'react';
import { useAdContext } from './AdProvider';

export type AdPlacement = 'home' | 'tool' | 'guide' | 'sidebar';
export type AdFormat = 'auto' | 'horizontal' | 'rectangle' | 'in-article';

interface AdSlotProps {
  placement: AdPlacement;
  pathname: string;
  format?: AdFormat;
}

const EXCLUDED_PATH_PREFIXES = ['/admin', '/edit-pdf', '/word-editor', '/diagnostics', '/redact-pdf'];

/**
 * High-viewability, policy-compliant Google AdSense slot.
 * - Supports personalized and non-personalized modes cleanly.
 * - Re-initializes cleanly on route changes for full SPA monetization.
 * - Reserves layout height to prevent CLS and never overlaps controls.
 */
export function AdSlot({ placement, pathname, format }: AdSlotProps) {
  const { config, consent } = useAdContext();
  const pushedKeyRef = useRef<string | null>(null);

  const isExcluded = EXCLUDED_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const slotId =
    placement === 'home'
      ? config.slotHome
      : placement === 'tool'
      ? config.slotTool
      : placement === 'guide'
      ? config.slotGuide
      : config.slotSidebar;

  const validClient = /^ca-pub-\d{10,20}$/.test(config.clientId);
  const canRenderRealAd =
    !isExcluded && config.enabled && validClient && Boolean(slotId) && consent !== 'unset';

  const resolvedFormat: AdFormat =
    format || (placement === 'sidebar' ? 'rectangle' : placement === 'guide' ? 'in-article' : 'auto');
  const pushKey = `${pathname}:${placement}:${slotId}:${resolvedFormat}:${consent}`;

  useEffect(() => {
    if (!canRenderRealAd || pushedKeyRef.current === pushKey) return;
    pushedKeyRef.current = pushKey;
    try {
      const w = window as Window & { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      // Blocked by browser privacy extension; never interrupt document tools
    }
  }, [canRenderRealAd, pushKey]);

  if (isExcluded || !canRenderRealAd) return null;

  const minHeightClass =
    resolvedFormat === 'rectangle'
      ? 'min-h-[250px]'
      : resolvedFormat === 'horizontal'
      ? 'min-h-[90px] sm:min-h-[100px]'
      : 'min-h-[120px]';

  return (
    <aside
      aria-label="Advertisement"
      data-ad-safe-zone="outside-workspace"
      data-no-print="true"
      className={`amchi-ad-safe-frame my-4 ${
        placement === 'sidebar' ? 'w-[300px] hidden xl:block shrink-0' : 'w-full max-w-[1120px] mx-auto'
      }`}
    >
      <p className="text-[11px] text-ink-subtle mb-1">Advertisement</p>
      <div
        className={`w-full rounded-[var(--radius-xs)] border border-line bg-surface-muted/40 flex items-center justify-center overflow-hidden ${minHeightClass}`}
      >
        <ins
          key={pushKey}
          className="adsbygoogle block w-full text-center"
          data-ad-client={config.clientId}
          data-ad-slot={slotId}
          data-ad-layout={resolvedFormat === 'in-article' ? 'in-article' : undefined}
          data-ad-format={resolvedFormat === 'in-article' ? 'fluid' : resolvedFormat}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
