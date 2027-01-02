import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import {
  evaluatePasswordStrength,
  useFirebaseAuth,
  type AuthModalInitialTab,
} from './FirebaseAuthContext';

const STRENGTH_BAR_CLASSES: Record<1 | 2 | 3 | 4, string> = {
  1: 'bg-bad',
  2: 'bg-warn',
  3: 'bg-[var(--icon-blue)]',
  4: 'bg-ok',
};

const STRENGTH_TEXT_CLASSES: Record<1 | 2 | 3 | 4, string> = {
  1: 'text-bad-text',
  2: 'text-warn-text',
  3: 'text-amchi-word-text',
  4: 'text-ok-text',
};

interface AuthFormPanelProps {
  initialMode?: AuthModalInitialTab;
  /** Keeps field ids unique when the sign-in window opens over the account page. */
  idPrefix: string;
  onModeChange?: (mode: AuthModalInitialTab) => void;
  onSuccess?: () => void;
}

export function AuthFormPanel({
  initialMode = 'signin',
  idPrefix,
  onModeChange,
  onSuccess,
}: AuthFormPanelProps) {
  const {
    authBusy,
    activeAuthProvider,
    authError,
    authInfoMessage,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
  } = useFirebaseAuth();

  const [mode, setMode] = useState<AuthModalInitialTab>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const switchMode = (next: AuthModalInitialTab) => {
    setMode(next);
    clearAuthError();
    onModeChange?.(next);
  };

  const passwordStrength = evaluatePasswordStrength(password);

  const handleGoogle = async () => {
    const ok = await signInWithGoogle();
    if (ok) onSuccess?.();
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok =
      mode === 'signup'
        ? await signUpWithEmail(fullName, email, password)
        : await signInWithEmail(email, password);
    if (ok) onSuccess?.();
  };

  return (
    <div className="space-y-4">
      {/* Sign in / Create Account switcher */}
      <div
        role="tablist"
        aria-label="Account mode"
        className="grid grid-cols-2 p-1 rounded-[var(--radius-xs)] bg-surface-raised border border-line"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          onClick={() => switchMode('signin')}
          className={`min-h-[38px] rounded-[6px] text-[13px] font-semibold cursor-pointer transition-all duration-150 ${
            mode === 'signin'
              ? 'bg-surface text-ink shadow-sm'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          onClick={() => switchMode('signup')}
          className={`min-h-[38px] rounded-[6px] text-[13px] font-semibold cursor-pointer transition-all duration-150 ${
            mode === 'signup'
              ? 'bg-surface text-ink shadow-sm'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          Create account
        </button>
      </div>

      <button
        type="button"
        onClick={() => void handleGoogle()}
        disabled={authBusy}
        className="w-full min-h-[44px] px-3.5 rounded-[var(--radius-xs)] bg-surface border border-line-strong hover:bg-surface-raised text-ink text-[13.5px] font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 transition-colors"
      >
        {authBusy && activeAuthProvider === 'google' ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0 text-ink-muted" />
        ) : (
          <svg aria-hidden="true" className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
        )}
        <span>Continue with Google</span>
      </button>

      {/* Divider */}
      <div className="flex items-center gap-3 text-[12px] text-ink-subtle">
        <span className="h-px flex-1 bg-line" />
        <span>or use your email</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {authError && (
        <div
          role="alert"
          className="amchi-panel-in rounded-[var(--radius-xs)] border border-bad/40 bg-[var(--icon-rose-soft)] px-3.5 py-2.5 text-[12.5px] font-medium text-bad-text leading-snug"
        >
          {authError}
        </div>
      )}

      {authInfoMessage && (
        <div
          role="status"
          className="amchi-panel-in rounded-[var(--radius-xs)] border border-ok/40 bg-[var(--icon-emerald-soft)] px-3.5 py-2.5 text-[12.5px] font-medium text-ok-text flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{authInfoMessage}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3 amchi-panel-in">
        {mode === 'signup' && (
          <div>
            <label htmlFor={`${idPrefix}-name`} className="block text-[12px] font-semibold text-ink-muted mb-1">
              Full name
            </label>
            <input
              id={`${idPrefix}-name`}
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Sharma"
              className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
            />
          </div>
        )}

        <div>
          <label htmlFor={`${idPrefix}-email`} className="block text-[12px] font-semibold text-ink-muted mb-1">
            Email address
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor={`${idPrefix}-password`} className="text-[12px] font-semibold text-ink-muted">
              Password
            </label>
            {mode === 'signin' && (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void sendPasswordReset(email)}
                className="text-[12px] font-medium text-accent-text hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative">
            <input
              id={`${idPrefix}-password`}
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
              className="w-full min-h-[42px] pl-3 pr-10 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded inline-flex items-center justify-center text-ink-subtle hover:text-ink cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {mode === 'signup' && password.length > 0 && passwordStrength.score > 0 && (
            <div className="mt-2 space-y-1">
              <div className="grid grid-cols-4 gap-1" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1 rounded-full transition-colors ${
                      step <= passwordStrength.score
                        ? STRENGTH_BAR_CLASSES[passwordStrength.score as 1 | 2 | 3 | 4]
                        : 'bg-line'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11.5px] text-ink-subtle flex items-center justify-between">
                <span>Use 10+ characters with uppercase, numbers, or symbols</span>
                <span
                  className={`font-semibold ${
                    STRENGTH_TEXT_CLASSES[passwordStrength.score as 1 | 2 | 3 | 4]
                  }`}
                >
                  {passwordStrength.label}
                </span>
              </p>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={authBusy}
          className="mt-1 w-full min-h-[44px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-60 text-on-accent text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          {authBusy && activeAuthProvider === 'email' && (
            <Loader2 className="w-4 h-4 animate-spin" />
          )}
          <span>
            {authBusy && activeAuthProvider === 'email'
              ? mode === 'signup'
                ? 'Creating account...'
                : 'Signing in...'
              : mode === 'signup'
              ? 'Create account with Email'
              : 'Sign in with Email'}
          </span>
        </button>
      </form>

      {/* Honest privacy footer note */}
      <div className="pt-3 border-t border-line flex items-start gap-2 text-[12px] text-ink-subtle leading-relaxed">
        <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-ok-text" />
        <span>
          Optional and free. Your files are <strong className="text-ink font-semibold">never</strong> stored in your account — all tools stay open without signing in.
        </span>
      </div>
    </div>
  );
}
