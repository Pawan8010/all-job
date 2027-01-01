import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  History,
  KeyRound,
  LogOut,
  Moon,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
} from 'lucide-react';
import { TOOL_BY_ID } from '../data/catalog';
import { AmchiLogo } from './AmchiLogo';
import { AuthFormPanel } from './AuthFormPanel';
import { useFirebaseAuth, type AuthModalInitialTab } from './FirebaseAuthContext';
import { ToolIconBadge } from './ToolIconBadge';

interface AccountPageProps {
  initialMode?: AuthModalInitialTab;
  darkMode: boolean;
  onToggleDark: () => void;
  onNavigate: (path: string) => void;
}

const PROVIDER_LABELS: Record<string, string> = {
  'google.com': 'Google',
  'apple.com': 'Apple',
  password: 'Email & password',
  phone: 'Phone OTP',
};

function getInitials(name: string | null | undefined, fallback: string | null | undefined): string {
  const src = (name || fallback || 'U').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function AccountPage({
  initialMode = 'signin',
  darkMode,
  onToggleDark,
  onNavigate,
}: AccountPageProps) {
  const {
    user,
    authReady,
    authBusy,
    favorites,
    recentTools,
    toggleFavorite,
    resendVerificationEmail,
    refreshVerificationStatus,
    updateDisplayName,
    clearRecentHistory,
    sendPasswordReset,
    signOutUser,
  } = useFirebaseAuth();

  const [mode, setMode] = useState<AuthModalInitialTab>(initialMode);
  const [nameInput, setNameInput] = useState('');
  const [nameSaved, setNameSaved] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (user) {
      setNameInput(user.displayName || '');
    }
  }, [user]);

  if (!authReady) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="inline-block w-6 h-6 rounded-full border-2 border-accent border-t-transparent animate-spin" />
        <p className="text-sm text-ink-muted mt-3">Checking your account status...</p>
      </div>
    );
  }

  // Signed-out view: refined 2-column split with shared AuthFormPanel
  if (!user) {
    return (
      <section className="relative overflow-hidden py-10 sm:py-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 amchi-grid-bg opacity-65" />
        <div
          aria-hidden="true"
          className="pointer-events-none amchi-orb-a absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full blur-3xl opacity-40"
          style={{ background: 'radial-gradient(circle, var(--amchi-accent) 0%, transparent 70%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none amchi-orb-b absolute -bottom-24 -right-24 w-[420px] h-[420px] rounded-full blur-3xl opacity-35"
          style={{ background: 'radial-gradient(circle, var(--amchi-word-solid) 0%, transparent 70%)' }}
        />

        <div className="relative max-w-[1040px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Brand & value column */}
          <div className="lg:col-span-6 space-y-6 amchi-rise">
            <AmchiLogo product="tools" size="md" />
            <div className="space-y-3">
              <p className="text-[13px] font-medium text-ink-subtle">
                Optional free account · Sync across devices · Zero file storage
              </p>
              <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-bold text-ink leading-[1.08] tracking-tight">
                {mode === 'signup'
                  ? 'Keep your favorite tools within reach.'
                  : 'Sign in to your workspace.'}
              </h1>
              <p className="text-[15.5px] text-ink-muted leading-relaxed max-w-[46ch]">
                Save pinned PDF, Image, AI, and Office tools, pick up recent workflows on any device, and keep your light or dark theme preference synced automatically.
              </p>
            </div>

            <div className="pt-2 space-y-3 border-t border-line max-w-[46ch]">
              {[
                {
                  title: 'Instant tool pinning',
                  desc: 'Star any of our 71 tools so they appear right at the top of your home page.',
                },
                {
                  title: 'Recent workflow history',
                  desc: 'Jump straight back into the tools you used last across desktop and mobile.',
                },
                {
                  title: 'Private by default',
                  desc: 'Your uploaded PDFs and images are never saved to your account.',
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-ok-text shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[14px] font-semibold text-ink">{item.title}</p>
                    <p className="text-[13px] text-ink-muted leading-snug">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/tools')}
                className="text-[13.5px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Continue without signing in</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Auth card column */}
          <div className="lg:col-span-6 amchi-rise amchi-rise-1">
            <div className="bg-surface border border-line rounded-[var(--radius-card)] shadow-[var(--shadow-1)] overflow-hidden">
              <div
                aria-hidden="true"
                className="h-[3px] w-full bg-gradient-to-r from-[var(--amchi-accent)] via-[var(--amchi-word-solid)] to-[var(--amchi-ocr-solid)]"
              />
              <div className="p-6 sm:p-8">
                <h2 className="font-display text-[22px] font-bold text-ink">
                  {mode === 'signup' ? 'Create your free account' : 'Welcome back'}
                </h2>
                <p className="text-[13.5px] text-ink-muted mt-1 mb-5">
                  Choose Google, Apple, Email, or Phone OTP.
                </p>

                <AuthFormPanel
                  initialMode={mode}
                  recaptchaContainerId="amchi-page-phone-recaptcha"
                  onModeChange={setMode}
                  onSuccess={() => onNavigate('/account')}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Signed-in workspace view
  const providerNames = user.providerData
    .map((p) => PROVIDER_LABELS[p.providerId] || p.providerId)
    .filter(Boolean);
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  const isPhoneOnly =
    user.providerData.length > 0 && user.providerData.every((p) => p.providerId === 'phone');
  const needsEmailVerification = Boolean(user.email && !user.emailVerified && !isPhoneOnly);

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await updateDisplayName(nameInput);
    if (ok) {
      setNameSaved(true);
      window.setTimeout(() => setNameSaved(false), 2000);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8 amchi-rise">
      {/* Header summary */}
      <div className="bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-line shrink-0"
            />
          ) : (
            <span className="w-14 h-14 rounded-full bg-accent text-on-accent text-[18px] font-bold inline-flex items-center justify-center shrink-0">
              {getInitials(user.displayName, user.email || user.phoneNumber)}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-[24px] font-bold text-ink truncate">
              {user.displayName || 'AmchiPDF User'}
            </h1>
            <p className="text-[14px] text-ink-muted truncate">
              {user.email || user.phoneNumber || 'Signed in'}
            </p>
            <p className="text-[12.5px] text-ink-subtle mt-1">
              {providerNames.join(' · ') || 'Firebase account'}
              <span aria-hidden="true"> · </span>
              <span className={needsEmailVerification ? 'text-warn-text font-medium' : 'text-ok-text font-medium'}>
                {needsEmailVerification ? 'Verification pending' : 'Verified'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/tools')}
            className="min-h-[40px] px-4 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[13px] font-semibold text-ink cursor-pointer transition-colors"
          >
            Browse tools
          </button>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signOutUser()}
            className="min-h-[40px] px-4 rounded-[var(--radius-xs)] border border-bad/30 text-bad-text hover:bg-[var(--icon-rose-soft)] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Verification reminder when email is unverified */}
      {needsEmailVerification && (
        <div
          role="status"
          className="rounded-[var(--radius-card)] border border-warn/40 bg-[var(--icon-amber-soft)]/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-[14px] font-semibold text-warn-text">Verify your email to turn on cloud sync</p>
            <p className="text-[13px] text-ink-muted">
              Open the verification link sent to <strong className="text-ink">{user.email}</strong>, then refresh your status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              className="min-h-[38px] px-3.5 rounded-[var(--radius-xs)] border border-line-strong bg-surface hover:bg-surface-raised text-[12.5px] font-semibold text-ink cursor-pointer transition-colors"
            >
              Resend link
            </button>
            <button
              type="button"
              onClick={() => void refreshVerificationStatus()}
              className="min-h-[38px] px-3.5 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[12.5px] font-semibold cursor-pointer transition-colors"
            >
              Refresh status
            </button>
          </div>
        </div>
      )}

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Favorites + Recent */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-[18px] font-bold text-ink flex items-center gap-2">
                <Star className="w-4 h-4 text-[var(--icon-amber)]" />
                <span>Saved favorites</span>
                <span className="text-[13px] font-normal text-ink-subtle tabular-nums">
                  {favorites.length}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('/tools')}
                className="text-[12.5px] font-semibold text-accent-text hover:underline cursor-pointer"
              >
                Add more
              </button>
            </div>

            {favorites.length === 0 ? (
              <p className="text-[13.5px] text-ink-muted py-4 border-t border-line">
                You have not pinned any tools yet. Click the star icon on any tool card to keep it handy here.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-line">
                {favorites.map((fav) => {
                  const def = TOOL_BY_ID.get(fav.toolId);
                  return (
                    <div
                      key={fav.toolId}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--radius-xs)] bg-surface-raised border border-line hover:border-line-strong transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onNavigate(fav.slug)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <ToolIconBadge toolId={fav.toolId} product={def?.product || 'pdf'} size="xs" />
                        <span className="text-[13.5px] font-semibold text-ink truncate">
                          {fav.title}
                        </span>
                      </button>
                      {def && (
                        <button
                          type="button"
                          onClick={() => void toggleFavorite(def)}
                          aria-label={`Remove ${fav.title} from favorites`}
                          className="w-8 h-8 rounded inline-flex items-center justify-center text-[var(--icon-amber)] hover:bg-surface cursor-pointer shrink-0 transition-colors"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-[18px] font-bold text-ink flex items-center gap-2">
                <History className="w-4 h-4 text-ink-muted" />
                <span>Recent tools</span>
                <span className="text-[13px] font-normal text-ink-subtle tabular-nums">
                  {recentTools.length}
                </span>
              </h2>
              {recentTools.length > 0 && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void clearRecentHistory()}
                  className="text-[12.5px] font-medium text-ink-muted hover:text-bad-text inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear history</span>
                </button>
              )}
            </div>

            {recentTools.length === 0 ? (
              <p className="text-[13.5px] text-ink-muted py-4 border-t border-line">
                Tools you open while signed in will appear here so you can return to them in one click.
              </p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {recentTools.map((rec) => {
                  const def = TOOL_BY_ID.get(rec.toolId);
                  return (
                    <li key={rec.toolId}>
                      <button
                        type="button"
                        onClick={() => onNavigate(rec.slug)}
                        className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:text-accent-text cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <ToolIconBadge toolId={rec.toolId} product={def?.product || 'pdf'} size="xs" />
                          <span className="text-[13.5px] font-semibold text-ink truncate">
                            {rec.title}
                          </span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Profile & Security Preferences */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 space-y-4">
            <h2 className="font-display text-[18px] font-bold text-ink">Profile details</h2>
            <form onSubmit={(e) => void handleSaveName(e)} className="space-y-3 pt-2 border-t border-line">
              <div>
                <label htmlFor="account-display-name" className="block text-[12px] font-semibold text-ink-muted mb-1">
                  Display name
                </label>
                <input
                  id="account-display-name"
                  type="text"
                  maxLength={120}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Your name"
                  className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy || !nameInput.trim() || nameInput.trim() === (user.displayName || '').trim()}
                className="min-h-[40px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {nameSaved ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Save name</span>
                )}
              </button>
            </form>
          </section>

          <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 space-y-4">
            <h2 className="font-display text-[18px] font-bold text-ink">Preferences &amp; security</h2>
            <div className="pt-2 border-t border-line space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13.5px] font-semibold text-ink">Appearance</p>
                  <p className="text-[12.5px] text-ink-muted">Synced to your account automatically</p>
                </div>
                <button
                  type="button"
                  onClick={onToggleDark}
                  className="min-h-[38px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:bg-surface text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{darkMode ? 'Light mode' : 'Dark mode'}</span>
                </button>
              </div>

              {hasPasswordProvider && user.email && (
                <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">Password</p>
                    <p className="text-[12.5px] text-ink-muted">Send a reset link to {user.email}</p>
                  </div>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void sendPasswordReset(user.email || '')}
                    className="min-h-[38px] px-3 rounded-[var(--radius-xs)] border border-line bg-surface-raised hover:bg-surface text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              )}

              <div className="pt-3 border-t border-line flex items-start gap-2 text-[12.5px] text-ink-subtle leading-relaxed">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-ok-text" />
                <span>
                  AmchiPDF never stores uploaded PDFs, Office files, or images inside your account.
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
