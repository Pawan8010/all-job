import { useEffect, useState } from 'react';
import { AD_CHOICE_KEY, AD_SCRIPT_ID } from '../config/adsConfig';

interface ConsentWindow {
  googlefc?: { callbackQueue?: unknown[]; showRevocationMessage?: () => void };
  __tcfapi?: (command: string, version: number, done: (data: { gdprApplies?: boolean } | null, ok: boolean) => void) => void;
}

/**
 * Reopens Google's consent message. It appears only where that message applies (EEA, UK and
 * Switzerland) and only once it is published in AdSense > Privacy & messaging.
 * https://developers.google.com/funding-choices/fc-api-docs
 */
export function AdConsentLink({ className }: { className?: string }) {
  const [applies, setApplies] = useState(false);

  useEffect(() => {
    if (!document.getElementById(AD_SCRIPT_ID)) return;
    const w = window as ConsentWindow;
    w.googlefc = w.googlefc || {};
    w.googlefc.callbackQueue = w.googlefc.callbackQueue || [];
    w.googlefc.callbackQueue.push({
      CONSENT_API_READY: () =>
        w.__tcfapi?.('addEventListener', 2, (data, ok) => setApplies(ok && data?.gdprApplies === true)),
    });
  }, []);

  if (!applies) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        const fc = (window as ConsentWindow).googlefc;
        fc?.callbackQueue?.push(() => fc.showRevocationMessage?.());
      }}
    >
      Privacy and cookie settings
    </button>
  );
}

/** For visitors everywhere: asks Google for non-personalized ads in this browser. */
export function NonPersonalizedAdsChoice() {
  const [checked, setChecked] = useState(() => {
    try {
      return window.localStorage.getItem(AD_CHOICE_KEY) === 'non_personalized';
    } catch {
      return false;
    }
  });
  return (
    <label className="mt-3 flex items-start gap-2.5 text-[15px] leading-[1.65] text-ink cursor-pointer">
      <input
        type="checkbox"
        className="mt-1.5"
        checked={checked}
        onChange={(e) => {
          try {
            if (e.target.checked) window.localStorage.setItem(AD_CHOICE_KEY, 'non_personalized');
            else window.localStorage.removeItem(AD_CHOICE_KEY);
            setChecked(e.target.checked);
          } catch {
            // Storage is blocked, so the choice cannot be kept. Leave the box as it was.
          }
        }}
      />
      <span>Show me only non-personalized ads in this browser. It applies from the next page you open.</span>
    </label>
  );
}
