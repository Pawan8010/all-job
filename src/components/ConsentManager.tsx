import { useAdContext } from './AdProvider';

/**
 * Only displays when AdSense is configured and the visitor has not yet picked a preference.
 */
export function ConsentManager() {
  const { config, consent, setConsent } = useAdContext();
  const validClient = /^ca-pub-\d{10,20}$/.test(config.clientId);

  if (!config.enabled || !validClient || consent !== 'unset') {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Advertising privacy choice"
      data-no-print="true"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 bg-surface border border-line rounded-[var(--radius-card)] p-4 shadow-[var(--shadow-1)]"
    >
      <p className="text-sm font-semibold text-ink">Ad preferences</p>
      <p className="text-xs text-ink-muted mt-1 leading-relaxed">
        AmchiPDF stays free with Google ads. Your files are never used for advertising.
      </p>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setConsent('non_personalized')}
          className="min-h-[36px] px-3 rounded-[var(--radius-xs)] border border-line text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
        >
          Non-personalized
        </button>
        <button
          type="button"
          onClick={() => setConsent('granted')}
          className="min-h-[36px] px-3.5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold cursor-pointer"
        >
          Allow ads
        </button>
      </div>
    </div>
  );
}
