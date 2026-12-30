import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AMCHI_ALL_BRANDS, AmchiLogo, resolveBrandForPath } from './AmchiLogo';
import { AuthFormPanel } from './AuthFormPanel';
import { useFirebaseAuth, type AuthModalInitialTab } from './FirebaseAuthContext';

export function AuthModal() {
  const { authModalOpen, authModalReason, authModalTab, closeAuthModal } = useFirebaseAuth();
  const [mode, setMode] = useState<AuthModalInitialTab>('signin');
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!authModalOpen) return;
    setMode(authModalTab);
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, authModalTab, closeAuthModal]);

  if (!authModalOpen) return null;

  const { brand, labelOverride } = resolveBrandForPath(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const brandName = labelOverride || AMCHI_ALL_BRANDS[brand].name;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="amchi-panel-in relative w-full max-w-[460px] bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] overflow-hidden my-auto">
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-[var(--amchi-accent)] via-[var(--amchi-word-solid)] to-[var(--amchi-ocr-solid)]"
        />

        <div className="p-6 sm:p-7">
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign-in dialog"
            className="absolute right-3.5 top-4 w-9 h-9 rounded-[var(--radius-control)] inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-raised cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="mb-3.5">
            <AmchiLogo product={brand} labelOverride={labelOverride} size="sm" />
          </div>

          <h2 id="auth-modal-title" className="font-display text-[23px] font-bold text-ink leading-snug">
            {mode === 'signup' ? `Create your ${brandName} account` : `Welcome back to ${brandName}`}
          </h2>
          <p className="text-[13.5px] text-ink-muted mt-1 mb-5 leading-relaxed">
            {authModalReason ||
              'Sync favorite tools, recent history, and preferences across desktop and mobile.'}
          </p>

          <AuthFormPanel
            initialMode={authModalTab}
            recaptchaContainerId="amchi-modal-phone-recaptcha"
            onModeChange={setMode}
          />
        </div>
      </div>
    </div>
  );
}
