import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  RefreshCw,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  evaluatePasswordStrength,
  normalizePhoneE164,
  useFirebaseAuth,
  type AuthModalInitialTab,
  type AuthProviderKind,
} from './FirebaseAuthContext';

const FIREBASE_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;
const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

const PROVIDER_SETUP_GUIDE: Record<
  AuthProviderKind,
  { title: string; steps: string[] }
> = {
  phone: {
    title: 'Enable Phone Sign-In in Firebase',
    steps: [
      'Open Authentication → Sign-in method and toggle Phone ON.',
      'For free testing without billing, add test phone numbers (e.g. +918010927311) inside the Phone section.',
      'For live SMS codes, enable Blaze billing and keep this domain in Authorized domains.',
    ],
  },
  email: {
    title: 'Enable Email / Password in Firebase',
    steps: [
      'Open Authentication → Sign-in method.',
      'Select Email/Password, toggle Enable ON, and click Save.',
    ],
  },
  apple: {
    title: 'Enable Apple Sign-In in Firebase',
    steps: [
      'Open Authentication → Sign-in method and select Apple.',
      'Toggle Enable ON and enter your Apple Developer Services ID, Team ID, Key ID, and Private Key.',
    ],
  },
  google: {
    title: 'Enable Google Sign-In in Firebase',
    steps: [
      'Open Authentication → Sign-in method and toggle Google ON.',
      'Select a project support email and click Save.',
    ],
  },
};

const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'US / CA (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+49', label: 'Germany (+49)' },
  { code: '+33', label: 'France (+33)' },
  { code: '+81', label: 'Japan (+81)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+971', label: 'UAE (+971)' },
];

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
  recaptchaContainerId: string;
  onModeChange?: (mode: AuthModalInitialTab) => void;
  onSuccess?: () => void;
}

export function AuthFormPanel({
  initialMode = 'signin',
  recaptchaContainerId,
  onModeChange,
  onSuccess,
}: AuthFormPanelProps) {
  const {
    authBusy,
    activeAuthProvider,
    authError,
    authDisabledProvider,
    authUnauthorizedDomain,
    authInfoMessage,
    clearAuthError,
    signInWithGoogle,
    signInWithApple,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    phoneCodeSent,
    startPhoneSignIn,
    confirmPhoneCode,
    resetPhoneChallenge,
  } = useFirebaseAuth();

  const [mode, setMode] = useState<AuthModalInitialTab>(initialMode);
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (phoneCodeSent) {
      setResendSeconds(30);
    } else {
      setResendSeconds(0);
      setSmsCode('');
    }
  }, [phoneCodeSent]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  const switchMode = (next: AuthModalInitialTab) => {
    setMode(next);
    clearAuthError();
    onModeChange?.(next);
  };

  const formattedPhonePreview = normalizePhoneE164(countryCode, phoneLocal);
  const passwordStrength = evaluatePasswordStrength(password);

  const handleCopyDomain = async () => {
    if (!authUnauthorizedDomain) return;
    try {
      await navigator.clipboard.writeText(authUnauthorizedDomain);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleGoogle = async () => {
    const ok = await signInWithGoogle();
    if (ok) onSuccess?.();
  };

  const handleApple = async () => {
    const ok = await signInWithApple();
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

  const handlePhoneSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (phoneCodeSent) {
      const ok = await confirmPhoneCode(smsCode);
      if (ok) onSuccess?.();
    } else {
      await startPhoneSignIn(formattedPhonePreview, recaptchaContainerId);
    }
  };

  const handleResendSms = async () => {
    if (resendSeconds > 0 || authBusy) return;
    resetPhoneChallenge();
    const ok = await startPhoneSignIn(formattedPhonePreview, recaptchaContainerId);
    if (ok) setResendSeconds(30);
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

      {/* Social Providers: Google & Apple */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => void handleGoogle()}
          disabled={authBusy}
          className="min-h-[44px] px-3.5 rounded-[var(--radius-xs)] bg-surface border border-line-strong hover:bg-surface-raised text-ink text-[13.5px] font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 transition-colors"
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
          <span>Google</span>
        </button>

        <button
          type="button"
          onClick={() => void handleApple()}
          disabled={authBusy}
          className="min-h-[44px] px-3.5 rounded-[var(--radius-xs)] bg-surface-inverse text-surface hover:opacity-90 text-[13.5px] font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 transition-opacity"
        >
          {authBusy && activeAuthProvider === 'apple' ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <svg aria-hidden="true" className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24">
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
            </svg>
          )}
          <span>Apple</span>
        </button>
      </div>

      {/* Divider */}
      <div className="flex items-center gap-3 text-[12px] text-ink-subtle">
        <span className="h-px flex-1 bg-line" />
        <span>or continue with</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {/* Method Selector: Email vs Phone */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setMethod('email');
            resetPhoneChallenge();
          }}
          className={`min-h-[38px] px-3 rounded-[var(--radius-xs)] border text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            method === 'email'
              ? 'border-ink bg-surface-raised text-ink'
              : 'border-line bg-surface text-ink-muted hover:text-ink'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Email</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMethod('phone');
            clearAuthError();
          }}
          className={`min-h-[38px] px-3 rounded-[var(--radius-xs)] border text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            method === 'phone'
              ? 'border-ink bg-surface-raised text-ink'
              : 'border-line bg-surface text-ink-muted hover:text-ink'
          }`}
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Phone OTP</span>
        </button>
      </div>

      {/* Guided Error / Status Messages */}
      {authError && authUnauthorizedDomain ? (
        <div
          role="alert"
          className="amchi-panel-in rounded-[var(--radius-xs)] border border-warn/40 bg-[var(--icon-amber-soft)]/50 px-3.5 py-3 text-[12.5px] text-ink space-y-2"
        >
          <p className="font-semibold text-warn-text">
            Add this domain to Firebase Authorized domains
          </p>
          <div className="flex items-center gap-1.5 rounded-[6px] border border-line bg-surface px-2.5 py-1.5">
            <code className="flex-1 text-[11.5px] font-mono text-ink break-all select-all">
              {authUnauthorizedDomain}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyDomain()}
              aria-label="Copy domain"
              className="shrink-0 min-h-[28px] px-2 rounded border border-line bg-surface-raised hover:bg-surface text-[11.5px] font-semibold text-ink inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              {copiedDomain ? (
                <>
                  <Check className="w-3.5 h-3.5 text-ok-text" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-ink-muted leading-snug">
            <li>Open Firebase Authentication → Settings → Authorized domains.</li>
            <li>Click Add domain, paste the address above, and save.</li>
            <li>Return here and sign in again.</li>
          </ol>
          <div className="pt-0.5 flex flex-wrap items-center gap-2">
            <a
              href={FIREBASE_AUTH_SETTINGS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[34px] px-3 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Open Authorized domains</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      ) : authError && authDisabledProvider ? (
        <div
          role="alert"
          className="amchi-panel-in rounded-[var(--radius-xs)] border border-warn/40 bg-[var(--icon-amber-soft)]/50 px-3.5 py-3 text-[12.5px] text-ink space-y-2"
        >
          <p className="font-semibold text-warn-text">
            {PROVIDER_SETUP_GUIDE[authDisabledProvider].title}
          </p>
          <ol className="list-decimal list-inside space-y-1 text-ink-muted leading-snug">
            {PROVIDER_SETUP_GUIDE[authDisabledProvider].steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="pt-1 flex flex-wrap items-center gap-2">
            <a
              href={FIREBASE_PROVIDERS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[34px] px-3 rounded-[var(--radius-xs)] border border-line-strong bg-surface hover:bg-surface-raised text-[12px] font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Open Firebase settings</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {authDisabledProvider !== 'google' && (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogle()}
                className="min-h-[34px] px-3 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover text-on-accent text-[12px] font-semibold cursor-pointer transition-colors"
              >
                Continue with Google
              </button>
            )}
          </div>
        </div>
      ) : authError ? (
        <div
          role="alert"
          className="amchi-panel-in rounded-[var(--radius-xs)] border border-bad/40 bg-[var(--icon-rose-soft)] px-3.5 py-2.5 text-[12.5px] font-medium text-bad-text leading-snug"
        >
          {authError}
        </div>
      ) : null}

      {authInfoMessage && (
        <div
          role="status"
          className="amchi-panel-in rounded-[var(--radius-xs)] border border-ok/40 bg-[var(--icon-emerald-soft)] px-3.5 py-2.5 text-[12.5px] font-medium text-ok-text flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{authInfoMessage}</span>
        </div>
      )}

      {/* Email Form */}
      {method === 'email' ? (
        <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3 amchi-panel-in">
          {mode === 'signup' && (
            <div>
              <label htmlFor={`${recaptchaContainerId}-name`} className="block text-[12px] font-semibold text-ink-muted mb-1">
                Full name
              </label>
              <input
                id={`${recaptchaContainerId}-name`}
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
            <label htmlFor={`${recaptchaContainerId}-email`} className="block text-[12px] font-semibold text-ink-muted mb-1">
              Email address
            </label>
            <input
              id={`${recaptchaContainerId}-email`}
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
              <label htmlFor={`${recaptchaContainerId}-password`} className="text-[12px] font-semibold text-ink-muted">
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
                id={`${recaptchaContainerId}-password`}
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
      ) : (
        /* Phone OTP Form */
        <form onSubmit={(e) => void handlePhoneSubmit(e)} className="space-y-3 amchi-panel-in">
          {!phoneCodeSent ? (
            <>
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-5">
                  <label htmlFor={`${recaptchaContainerId}-country`} className="block text-[12px] font-semibold text-ink-muted mb-1">
                    Country
                  </label>
                  <select
                    id={`${recaptchaContainerId}-country`}
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full min-h-[42px] px-2 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[13px] text-ink"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-7">
                  <label htmlFor={`${recaptchaContainerId}-phone`} className="block text-[12px] font-semibold text-ink-muted mb-1">
                    Mobile number
                  </label>
                  <input
                    id={`${recaptchaContainerId}-phone`}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    required
                    value={phoneLocal}
                    onChange={(e) => setPhoneLocal(e.target.value)}
                    placeholder={countryCode === '+91' ? '80109 27311' : '415 555 0199'}
                    className="w-full min-h-[42px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[14px] text-ink tabular-nums"
                  />
                </div>
              </div>
              {formattedPhonePreview && (
                <p className="text-[12px] text-ink-subtle tabular-nums">
                  SMS code will be sent to{' '}
                  <span className="font-mono text-ink">{formattedPhonePreview}</span>
                </p>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full min-h-[44px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-60 text-on-accent text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {authBusy && activeAuthProvider === 'phone' && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span>
                  {authBusy && activeAuthProvider === 'phone'
                    ? 'Sending SMS...'
                    : 'Send verification code'}
                </span>
              </button>
            </>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor={`${recaptchaContainerId}-otp`} className="text-[12px] font-semibold text-ink-muted">
                    6-digit SMS code
                  </label>
                  <button
                    type="button"
                    disabled={resendSeconds > 0 || authBusy}
                    onClick={() => void handleResendSms()}
                    className="text-[12px] font-medium text-accent-text hover:underline disabled:text-ink-subtle disabled:no-underline inline-flex items-center gap-1 cursor-pointer tabular-nums"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend code'}</span>
                  </button>
                </div>
                <input
                  id={`${recaptchaContainerId}-otp`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={smsCode}
                  onChange={(e) => setSmsCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full min-h-[48px] px-3 rounded-[var(--radius-xs)] bg-surface-raised border border-line text-[20px] tracking-[0.35em] text-center font-mono text-ink tabular-nums"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={resetPhoneChallenge}
                  className="min-h-[44px] px-3.5 rounded-[var(--radius-xs)] border border-line bg-surface hover:bg-surface-raised text-[13px] font-semibold text-ink cursor-pointer transition-colors"
                >
                  Change number
                </button>
                <button
                  type="submit"
                  disabled={authBusy || smsCode.length !== 6}
                  className="flex-1 min-h-[44px] px-4 rounded-[var(--radius-xs)] bg-accent hover:bg-accent-hover disabled:opacity-60 text-on-accent text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {authBusy && activeAuthProvider === 'phone' && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>
                    {authBusy && activeAuthProvider === 'phone' ? 'Verifying...' : 'Verify & sign in'}
                  </span>
                </button>
              </div>
            </>
          )}
          <div id={recaptchaContainerId} />
        </form>
      )}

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
