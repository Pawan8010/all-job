import { SiteLink } from './SiteLink';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Pause, Play } from 'lucide-react';
import { AI_TOOL_BY_ID } from '../data/aiDirectory';
import { AiBrandMark } from './AiBrandMark';

interface AiLogoMarqueeProps {
  toolIds: string[];
  label?: string;
  durationSec?: number;
  reverse?: boolean;
  wave?: boolean;
  showControls?: boolean;
  onNavigate: (path: string) => void;
  variant?: 'minimal' | 'band';
}

/**
 * Seamless infinite horizontal logo marquee driven by requestAnimationFrame + translate3d
 * so both horizontal gliding (left-to-right / right-to-left) and staggered up-and-down
 * sine-wave bobbing run smoothly at 60fps in every browser, including Windows setups with
 * OS animation throttling. Always provides pause-on-hover and explicit Pause/Direction controls.
 */
export function AiLogoMarquee({
  toolIds,
  label,
  durationSec = 26,
  reverse = false,
  wave = true,
  showControls = false,
  onNavigate,
  variant = 'minimal',
}: AiLogoMarqueeProps) {
  const [isReversed, setIsReversed] = useState(reverse);
  const [isPaused, setIsPaused] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pausedRef = useRef(isPaused);
  const hoverPausedRef = useRef(false);
  const reversedRef = useRef(isReversed);
  const offsetRef = useRef(0);
  const waveTimeRef = useRef(0);

  pausedRef.current = isPaused;
  reversedRef.current = isReversed;

  const tools = toolIds
    .map((id) => AI_TOOL_BY_ID.get(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  useEffect(() => {
    if (tools.length === 0) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const track = trackRef.current;
      if (track) {
        const halfWidth = track.scrollWidth / 2;
        if (halfWidth > 0 && !pausedRef.current && !hoverPausedRef.current) {
          const speedPxPerSec = halfWidth / Math.max(durationSec, 8);
          const dir = reversedRef.current ? 1 : -1;
          let nextOffset = offsetRef.current + dir * speedPxPerSec * dt;

          // Seamless modulo wrap in both directions
          if (nextOffset <= -halfWidth) {
            nextOffset += halfWidth;
          } else if (nextOffset > 0) {
            nextOffset -= halfWidth;
          }
          offsetRef.current = nextOffset;
          waveTimeRef.current += dt;

          track.style.transform = `translate3d(${nextOffset}px, 0, 0)`;

          if (wave) {
            const t = waveTimeRef.current;
            const els = itemRefs.current;
            for (let i = 0; i < els.length; i += 1) {
              const el = els[i];
              if (!el) continue;
              const phase = (i % tools.length) * 0.72;
              const y = Math.sin(t * 2.4 + phase) * 8;
              el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    // Set initial staggered wave positions immediately on mount
    if (wave) {
      const els = itemRefs.current;
      for (let i = 0; i < els.length; i += 1) {
        const el = els[i];
        if (!el) continue;
        const phase = (i % tools.length) * 0.72;
        const y = Math.sin(phase) * 8;
        el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
      }
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [durationSec, tools.length, wave]);

  if (tools.length === 0) return null;

  const renderGroup = (prefix: string, groupOffset: number, ariaHidden?: boolean) => (
    <div
      className="flex items-center gap-4 sm:gap-5 pr-4 sm:pr-5 shrink-0"
      aria-hidden={ariaHidden || undefined}
    >
      {tools.map((tool, index) => {
        const refIdx = groupOffset + index;

        const inner = (
          <>
            <span className="inline-flex transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
              <AiBrandMark toolId={tool.id} name={tool.name} size="sm" />
            </span>
            <span className="font-display text-[14px] sm:text-[15px] font-bold tracking-[-0.02em] whitespace-nowrap">
              {tool.name}
            </span>
          </>
        );

        const cls =
          'group inline-flex items-center gap-2.5 px-3.5 py-2 rounded-[12px] bg-surface border border-line hover:border-line-strong hover:shadow-[var(--shadow-1)] text-ink/90 hover:text-ink transition-colors transition-shadow duration-200 whitespace-nowrap cursor-pointer select-none shadow-xs';

        const wrappedItem = tool.isInternal ? (
          <SiteLink to={tool.url} onNavigate={onNavigate}
            tabIndex={ariaHidden ? -1 : undefined}
            className={cls}
          >
            {inner}
          </SiteLink>
        ) : (
          <a
            href={tool.url}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={ariaHidden ? -1 : undefined}
            className={cls}
          >
            {inner}
          </a>
        );

        return (
          <div
            key={`${prefix}-${tool.id}`}
            ref={(el) => {
              itemRefs.current[refIdx] = el;
            }}
            className="shrink-0 will-change-transform"
          >
            {wrappedItem}
          </div>
        );
      })}
    </div>
  );

  const wrapperCls =
    variant === 'band'
      ? 'w-full bg-surface-raised/45 border-y border-line py-6 sm:py-8'
      : 'w-full py-2 sm:py-3';

  return (
    <div className={wrapperCls}>
      {(label || showControls) && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 mb-3 flex flex-wrap items-center justify-center gap-3">
          {label && (
            <p className="text-center text-[13px] font-medium text-ink-subtle">
              {label}
            </p>
          )}
          {showControls && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsReversed((r) => !r)}
                aria-label={isReversed ? 'Scroll left' : 'Scroll right'}
                title={isReversed ? 'Move right to left' : 'Move left to right'}
                className="inline-flex items-center gap-1 min-h-[28px] px-2.5 rounded-[7px] border border-line bg-surface text-[11.5px] font-semibold text-ink-muted hover:text-ink hover:border-line-strong cursor-pointer transition-colors"
              >
                <ArrowLeftRight className="w-3 h-3" />
                <span>{isReversed ? 'L → R' : 'R → L'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Resume motion' : 'Pause motion'}
                title={isPaused ? 'Play' : 'Pause'}
                className="inline-flex items-center justify-center w-7 h-7 rounded-[7px] border border-line bg-surface text-ink-muted hover:text-ink hover:border-line-strong cursor-pointer transition-colors"
              >
                {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              </button>
            </div>
          )}
        </div>
      )}
      <div
        className="relative overflow-hidden w-full py-3.5"
        style={{
          maskImage: 'linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%)',
        }}
        onMouseEnter={() => {
          hoverPausedRef.current = true;
        }}
        onMouseLeave={() => {
          hoverPausedRef.current = false;
        }}
        onFocusCapture={() => {
          hoverPausedRef.current = true;
        }}
        onBlurCapture={() => {
          hoverPausedRef.current = false;
        }}
      >
        <div
          ref={trackRef}
          className="flex items-center w-max will-change-transform"
        >
          {renderGroup('a', 0, false)}
          {renderGroup('b', tools.length, true)}
        </div>
      </div>
    </div>
  );
}
