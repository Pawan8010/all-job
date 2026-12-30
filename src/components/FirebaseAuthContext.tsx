import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  appleProvider,
  auth,
  db,
  googleProvider,
  googleWorkspaceProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../firebase';
import type { ToolDefinition } from '../data/catalog';
import {
  clearWorkspaceAccessToken,
  setWorkspaceAccessToken,
} from '../lib/googleWorkspace';

export interface SavedToolRef {
  toolId: string;
  title: string;
  slug: string;
  timestampMs: number;
}

export type AuthModalInitialTab = 'signin' | 'signup';
export type AuthProviderKind = 'google' | 'apple' | 'email' | 'phone';

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: '' | 'Weak' | 'Fair' | 'Good' | 'Strong';
}

/** Pure password strength evaluator based on real length and character diversity. */
export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) return { score: 0, label: '' };
  let points = 0;
  if (password.length >= 6) points += 1;
  if (password.length >= 10) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^a-zA-Z0-9]/.test(password)) points += 1;

  if (password.length < 6 || points <= 1) return { score: 1, label: 'Weak' };
  if (points === 2) return { score: 2, label: 'Fair' };
  if (points === 3 || points === 4) return { score: 3, label: 'Good' };
  return { score: 4, label: 'Strong' };
}

interface FirebaseAuthContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  activeAuthProvider: AuthProviderKind | null;
  authError: string | null;
  authDisabledProvider: AuthProviderKind | null;
  authUnauthorizedDomain: string | null;
  authInfoMessage: string | null;
  clearAuthError: () => void;
  authModalOpen: boolean;
  authModalReason: string | null;
  authModalTab: AuthModalInitialTab;
  openAuthModal: (reason?: string, tab?: AuthModalInitialTab) => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithApple: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  refreshVerificationStatus: () => Promise<boolean>;
  updateDisplayName: (fullName: string) => Promise<boolean>;
  clearRecentHistory: () => Promise<boolean>;
  phoneCodeSent: boolean;
  startPhoneSignIn: (phoneE164: string, containerId: string) => Promise<boolean>;
  confirmPhoneCode: (code: string) => Promise<boolean>;
  resetPhoneChallenge: () => void;
  signOutUser: () => Promise<void>;
  favorites: SavedToolRef[];
  favoriteIds: Set<string>;
  recentTools: SavedToolRef[];
  toggleFavorite: (tool: Pick<ToolDefinition, 'id' | 'title' | 'slug'>) => Promise<void>;
  recordToolVisit: (tool: Pick<ToolDefinition, 'id' | 'title' | 'slug'>) => Promise<void>;
  syncThemePreference: (theme: 'light' | 'dark') => Promise<void>;
  syncNotice: string | null;
  clearSyncNotice: () => void;
  workspaceToken: string | null;
  connectGoogleWorkspace: () => Promise<string | null>;
  clearWorkspaceToken: () => void;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_SLUG_RE = /^\/[a-z0-9-]{1,79}$/;
const RECENT_STORAGE_KEY = 'amchipdf_recent_tools_v1';
const MAX_RECENT_TOOLS = 8;
const FIRESTORE_RECENT_THROTTLE_MS = 60_000;

export function readLocalRecentTools(): SavedToolRef[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedToolRef => {
        if (!item || typeof item !== 'object') return false;
        const r = item as Record<string, unknown>;
        return (
          typeof r.toolId === 'string' &&
          SAFE_ID_RE.test(r.toolId) &&
          typeof r.slug === 'string' &&
          SAFE_SLUG_RE.test(r.slug) &&
          typeof r.title === 'string' &&
          typeof r.timestampMs === 'number'
        );
      })
      .sort((a, b) => b.timestampMs - a.timestampMs)
      .slice(0, MAX_RECENT_TOOLS);
  } catch {
    return [];
  }
}

export function writeLocalRecentTools(items: SavedToolRef[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_RECENT_TOOLS))
    );
  } catch {
    // ignore quota/private mode errors
  }
}

export function mergeRecentToolLists(
  primary: SavedToolRef[],
  secondary: SavedToolRef[]
): SavedToolRef[] {
  const byId = new Map<string, SavedToolRef>();
  for (const item of [...primary, ...secondary]) {
    if (!SAFE_ID_RE.test(item.toolId) || !SAFE_SLUG_RE.test(item.slug)) continue;
    const prev = byId.get(item.toolId);
    if (!prev || item.timestampMs > prev.timestampMs) {
      byId.set(item.toolId, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, MAX_RECENT_TOOLS);
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw || 'AmchiPDF User').trim().slice(0, 120);
  return cleaned.length > 0 ? cleaned : 'AmchiPDF User';
}

function sanitizePhotoUrl(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim().slice(0, 500);
  if (trimmed.startsWith('https://') && !/\s/.test(trimmed)) return trimmed;
  return '';
}

function sanitizeToolTitle(raw: string): string {
  const trimmed = raw.trim().slice(0, 100);
  return trimmed.length > 0 ? trimmed : 'Tool';
}

function isAccountVerified(u: User | null): boolean {
  if (!u) return false;
  if (u.emailVerified) return true;
  if (u.phoneNumber && u.providerData.some((p) => p.providerId === 'phone')) return true;
  return false;
}

/**
 * Normalizes a country code + national phone number input into E.164 format.
 * Handles pasted "+91 80109 27311", leading "0" ("08010927311"), and repeated country digits.
 */
export function normalizePhoneE164(countryCode: string, localInput: string): string {
  const ccDigits = (countryCode || '+1').replace(/\D/g, '');
  const trimmed = (localInput || '').trim();
  if (!trimmed) return '';

  // User pasted full international number starting with +
  if (trimmed.startsWith('+')) {
    const intlDigits = trimmed.replace(/\D/g, '');
    return intlDigits ? `+${intlDigits}` : '';
  }

  let digits = trimmed.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';

  // Avoid doubling country code if user pasted e.g. "918010927311" while "+91" is selected
  if (ccDigits && digits.startsWith(ccDigits) && digits.length >= ccDigits.length + 9) {
    digits = digits.slice(ccDigits.length);
  }

  return `+${ccDigits}${digits}`;
}

function getAuthErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code)
    : '';
}

function formatReadableAuthError(err: unknown, providerLabel = 'Sign-In'): string {
  const code = getAuthErrorCode(err);
  const host =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'this domain';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Firebase Authentication. Check your connection and retry.';
    case 'auth/unauthorized-domain':
      return `"${host}" is not listed under Authorized domains in Firebase Console → Authentication → Settings.`;
    case 'auth/operation-not-allowed':
      return `${providerLabel} is not turned on yet in Firebase Console.`;
    case 'auth/billing-not-enabled':
      return 'Live SMS requires the Firebase Blaze plan, or add a test phone number under Authentication → Sign-in method → Phone for free testing.';
    case 'auth/quota-exceeded':
      return 'SMS quota limit reached for this project right now. Try again later or sign in with Google.';
    case 'auth/captcha-check-failed':
    case 'auth/missing-client-identifier':
    case 'auth/app-not-authorized':
      return `reCAPTCHA verification failed for "${host}". Confirm this domain is added to Firebase Authorized domains and try again.`;
    case 'auth/invalid-oauth-provider':
      return `${providerLabel} is not fully configured in Firebase Console yet.`;
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Incorrect email or password. Double-check your details or reset your password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts right now. Please wait a minute and try again.';
    case 'auth/missing-phone-number':
    case 'auth/invalid-phone-number':
      return 'Please enter a valid phone number including country code (e.g. +918010927311).';
    case 'auth/invalid-verification-code':
      return 'That verification code is invalid or expired. Check the SMS and try again.';
    case 'auth/code-expired':
      return 'Verification code expired. Request a new SMS code.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using another sign-in method (such as Google). Sign in with that method first.';
    default:
      return `Could not complete ${providerLabel} right now. You can continue using all tools free without signing in.`;
  }
}

function extractTimestampMs(value: unknown): number {
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function FirebaseAuthProvider({
  children,
  currentTheme,
  onApplyRemoteTheme,
}: {
  children: ReactNode;
  currentTheme: 'light' | 'dark';
  onApplyRemoteTheme?: (theme: 'light' | 'dark') => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [activeAuthProvider, setActiveAuthProvider] = useState<AuthProviderKind | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authDisabledProvider, setAuthDisabledProvider] = useState<AuthProviderKind | null>(null);
  const [authUnauthorizedDomain, setAuthUnauthorizedDomain] = useState<string | null>(null);
  const [authInfoMessage, setAuthInfoMessage] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);
  const [authModalTab, setAuthModalTab] = useState<AuthModalInitialTab>('signin');
  const [phoneCodeSent, setPhoneCodeSent] = useState(false);
  const [favorites, setFavorites] = useState<SavedToolRef[]>([]);
  const [recentTools, setRecentTools] = useState<SavedToolRef[]>(() => readLocalRecentTools());
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);

  const lastRecordedSlugRef = useRef<{ slug: string; at: number } | null>(null);
  const lastCloudSyncRef = useRef<Map<string, number>>(new Map());
  const profileReadyUidRef = useRef<string | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerIdRef = useRef<string | null>(null);
  const currentThemeRef = useRef(currentTheme);
  currentThemeRef.current = currentTheme;

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.toolId)), [favorites]);

  const showNotice = useCallback((msg: string) => {
    setSyncNotice(msg);
    window.setTimeout(() => {
      setSyncNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const clearRecaptcha = useCallback(() => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // ignore clear error if DOM already detached
      }
      recaptchaRef.current = null;
    }
    if (recaptchaContainerIdRef.current && typeof document !== 'undefined') {
      const el = document.getElementById(recaptchaContainerIdRef.current);
      if (el) el.innerHTML = '';
    }
  }, []);

  const applyAuthFailure = useCallback((err: unknown, provider: AuthProviderKind, label: string) => {
    const code = getAuthErrorCode(err);
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : '';
    if (code === 'auth/operation-not-allowed' || code === 'auth/invalid-oauth-provider') {
      setAuthDisabledProvider(provider);
      setAuthUnauthorizedDomain(null);
    } else if (
      code === 'auth/unauthorized-domain' ||
      code === 'auth/captcha-check-failed' ||
      code === 'auth/app-not-authorized'
    ) {
      setAuthDisabledProvider(null);
      setAuthUnauthorizedDomain(host || 'this domain');
    } else {
      setAuthDisabledProvider(null);
      setAuthUnauthorizedDomain(null);
    }
    setAuthError(formatReadableAuthError(err, label));
  }, []);

  useEffect(() => {
    void testConnection();
    return () => clearRecaptcha();
  }, [clearRecaptcha]);

  // Real-time cross-tab sync for Recent Tools history tray
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === RECENT_STORAGE_KEY) {
        setRecentTools(readLocalRecentTools());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const loadUserWorkspace = useCallback(
    async (activeUser: User) => {
      const uid = activeUser.uid;
      if (!SAFE_ID_RE.test(uid)) return;

      const userPath = `users/${uid}`;
      const favPath = `users/${uid}/favorites`;
      const recentPath = `users/${uid}/recent`;

      try {
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          if (isAccountVerified(activeUser)) {
            await setDoc(userRef, {
              ownerId: uid,
              displayName: sanitizeDisplayName(activeUser.displayName || activeUser.phoneNumber || activeUser.email),
              photoURL: sanitizePhotoUrl(activeUser.photoURL),
              theme: currentThemeRef.current,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          const data = userSnap.data();
          if (data.theme === 'light' || data.theme === 'dark') {
            onApplyRemoteTheme?.(data.theme);
          }
        }
        profileReadyUidRef.current = uid;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, userPath);
        } catch {
          showNotice('Cloud profile sync is temporarily unavailable.');
        }
      }

      if (!isAccountVerified(activeUser)) {
        return;
      }

      try {
        const favQ = query(collection(db, 'users', uid, 'favorites'), where('ownerId', '==', uid), limit(100));
        const favSnap = await getDocs(favQ);
        const nextFavs: SavedToolRef[] = favSnap.docs
          .map((d) => {
            const data = d.data();
            return {
              toolId: String(data.toolId || d.id),
              title: String(data.title || d.id),
              slug: String(data.slug || '/'),
              timestampMs: extractTimestampMs(data.createdAt),
            };
          })
          .sort((a, b) => b.timestampMs - a.timestampMs);
        setFavorites(nextFavs);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, favPath);
        } catch {
          // Non-blocking fallback
        }
      }

      try {
        const recQ = query(collection(db, 'users', uid, 'recent'), where('ownerId', '==', uid), limit(12));
        const recSnap = await getDocs(recQ);
        const nextRec: SavedToolRef[] = recSnap.docs
          .map((d) => {
            const data = d.data();
            return {
              toolId: String(data.toolId || d.id),
              title: String(data.title || d.id),
              slug: String(data.slug || '/'),
              timestampMs: extractTimestampMs(data.lastUsedAt),
            };
          })
          .sort((a, b) => b.timestampMs - a.timestampMs)
          .slice(0, MAX_RECENT_TOOLS);
        setRecentTools((prev) => {
          const merged = mergeRecentToolLists(nextRec, prev);
          writeLocalRecentTools(merged);
          return merged;
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, recentPath);
        } catch {
          // Non-blocking fallback
        }
      }
    },
    [onApplyRemoteTheme, showNotice]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadUserWorkspace(nextUser);
      } else {
        profileReadyUidRef.current = null;
        clearWorkspaceAccessToken();
        setWorkspaceToken(null);
        setFavorites([]);
      }
    });
    return () => unsubscribe();
  }, [loadUserWorkspace]);

  const openAuthModal = useCallback((reason?: string, tab: AuthModalInitialTab = 'signin') => {
    setAuthError(null);
    setAuthDisabledProvider(null);
    setAuthUnauthorizedDomain(null);
    setAuthInfoMessage(null);
    setPhoneCodeSent(false);
    confirmationRef.current = null;
    setAuthModalReason(reason || null);
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalReason(null);
    setAuthError(null);
    setAuthDisabledProvider(null);
    setAuthUnauthorizedDomain(null);
    setAuthInfoMessage(null);
    setPhoneCodeSent(false);
    confirmationRef.current = null;
    clearRecaptcha();
  }, [clearRecaptcha]);

  const resetPhoneChallenge = useCallback(() => {
    setPhoneCodeSent(false);
    confirmationRef.current = null;
    setAuthError(null);
    setAuthDisabledProvider(null);
    setAuthUnauthorizedDomain(null);
    setAuthInfoMessage(null);
    clearRecaptcha();
  }, [clearRecaptcha]);

  const finishAuthSuccess = useCallback(
    (msg: string) => {
      setAuthModalOpen(false);
      setAuthModalReason(null);
      setAuthError(null);
      setAuthDisabledProvider(null);
      setAuthUnauthorizedDomain(null);
      setAuthInfoMessage(null);
      setPhoneCodeSent(false);
      confirmationRef.current = null;
      clearRecaptcha();
      showNotice(msg);
    },
    [clearRecaptcha, showNotice]
  );

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setActiveAuthProvider('google');
    setAuthError(null);
    setAuthDisabledProvider(null);
    setAuthUnauthorizedDomain(null);
    setAuthInfoMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
      finishAuthSuccess('Signed in with Google. Your favorites and recent tools are synced.');
      return true;
    } catch (err) {
      applyAuthFailure(err, 'google', 'Google Sign-In');
      return false;
    } finally {
      setAuthBusy(false);
      setActiveAuthProvider(null);
    }
  }, [applyAuthFailure, finishAuthSuccess]);

  const connectGoogleWorkspace = useCallback(async (): Promise<string | null> => {
    setAuthBusy(true);
    setActiveAuthProvider('google');
    setAuthError(null);
    setAuthDisabledProvider(null);
    setAuthUnauthorizedDomain(null);
    setAuthInfoMessage(null);
    try {
      const result = await signInWithPopup(auth, googleWorkspaceProvider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      const token = cred?.accessToken || null;
      if (token) {
        setWorkspaceAccessToken(token);
        setWorkspaceToken(token);
        showNotice('Connected to Google Drive, Docs, Sheets & Slides.');
      } else {
        setAuthError('Google did not return a Workspace access token. Please try again and approve access.');
      }
      return token;
    } catch (err) {
      applyAuthFailure(err, 'google', 'Google Workspace');
      return null;
    } finally {
      setAuthBusy(false);
      setActiveAuthProvider(null);
    }
  }, [applyAuthFailure, showNotice]);

  const clearWorkspaceToken = useCallback(() => {
    clearWorkspaceAccessToken();
    setWorkspaceToken(null);
  }, []);

  const signInWithApple = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setActiveAuthProvider('apple');
    setAuthError(null);
    setAuthDisabledProvider(null);
    setAuthUnauthorizedDomain(null);
    setAuthInfoMessage(null);
    try {
      await signInWithPopup(auth, appleProvider);
      finishAuthSuccess('Signed in with Apple.');
      return true;
    } catch (err) {
      applyAuthFailure(err, 'apple', 'Apple Sign-In');
      return false;
    } finally {
      setAuthBusy(false);
      setActiveAuthProvider(null);
    }
  }, [applyAuthFailure, finishAuthSuccess]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthBusy(true);
      setActiveAuthProvider('email');
      setAuthError(null);
      setAuthDisabledProvider(null);
      setAuthUnauthorizedDomain(null);
      setAuthInfoMessage(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        finishAuthSuccess(
          cred.user.emailVerified
            ? 'Signed in successfully. Your workspace is synced.'
            : 'Signed in! Verify your email link to enable cross-device favorite sync.'
        );
        return true;
      } catch (err) {
        applyAuthFailure(err, 'email', 'Email Sign-In');
        return false;
      } finally {
        setAuthBusy(false);
        setActiveAuthProvider(null);
      }
    },
    [applyAuthFailure, finishAuthSuccess]
  );

  const signUpWithEmail = useCallback(
    async (fullName: string, email: string, password: string): Promise<boolean> => {
      setAuthBusy(true);
      setActiveAuthProvider('email');
      setAuthError(null);
      setAuthDisabledProvider(null);
      setAuthUnauthorizedDomain(null);
      setAuthInfoMessage(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanName = sanitizeDisplayName(fullName);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        }
        await sendEmailVerification(cred.user).catch(() => {});
        finishAuthSuccess('Account created! We sent a verification link to your email.');
        return true;
      } catch (err) {
        applyAuthFailure(err, 'email', 'Email Account Creation');
        return false;
      } finally {
        setAuthBusy(false);
        setActiveAuthProvider(null);
      }
    },
    [applyAuthFailure, finishAuthSuccess]
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    if (!email.trim()) {
      setAuthDisabledProvider(null);
      setAuthUnauthorizedDomain(null);
      setAuthError('Enter your email address first so we can send a reset link.');
      return false;
    }
    setAuthBusy(true);
    setActiveAuthProvider('email');
    setAuthError(null);
    setAuthDisabledProvider(null);
    setAuthUnauthorizedDomain(null);
    setAuthInfoMessage(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setAuthInfoMessage('Password reset email sent. Check your inbox and spam folder.');
      return true;
    } catch (err) {
      applyAuthFailure(err, 'email', 'Password Reset');
      return false;
    } finally {
      setAuthBusy(false);
      setActiveAuthProvider(null);
    }
  }, [applyAuthFailure]);

  const resendVerificationEmail = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    try {
      await sendEmailVerification(auth.currentUser);
      showNotice('Verification email sent. Check your inbox, then click Refresh status.');
      return true;
    } catch (err) {
      showNotice(formatReadableAuthError(err, 'Email Verification'));
      return false;
    }
  }, [showNotice]);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    try {
      await auth.currentUser.reload();
      const reloaded = auth.currentUser;
      if (reloaded && reloaded.emailVerified) {
        setUser(reloaded);
        await loadUserWorkspace(reloaded);
        showNotice('Email verified! Favorites and recent tools now sync across devices.');
        return true;
      }
      showNotice('Email is not verified yet. Open the link in your inbox and try again.');
      return false;
    } catch (err) {
      showNotice(formatReadableAuthError(err, 'Verification Check'));
      return false;
    }
  }, [loadUserWorkspace, showNotice]);

  const updateDisplayName = useCallback(
    async (fullName: string): Promise<boolean> => {
      const current = auth.currentUser;
      if (!current) return false;
      const cleanName = sanitizeDisplayName(fullName);
      if (!fullName.trim()) {
        showNotice('Display name cannot be empty.');
        return false;
      }
      setAuthBusy(true);
      try {
        await updateProfile(current, { displayName: cleanName });
        if (isAccountVerified(current) && profileReadyUidRef.current === current.uid) {
          await updateDoc(doc(db, 'users', current.uid), {
            displayName: cleanName,
            updatedAt: serverTimestamp(),
          });
        }
        // Trigger React re-render with updated profile snapshot
        await current.reload().catch(() => {});
        setUser(auth.currentUser);
        showNotice('Profile name updated.');
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `users/${current.uid}`);
        } catch {
          showNotice('Could not save profile name right now.');
        }
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [showNotice]
  );

  const clearRecentHistory = useCallback(async (): Promise<boolean> => {
    writeLocalRecentTools([]);
    setRecentTools([]);
    lastRecordedSlugRef.current = null;
    lastCloudSyncRef.current.clear();

    const current = auth.currentUser;
    if (!current || !isAccountVerified(current)) {
      showNotice('Recent tool history cleared.');
      return true;
    }
    setAuthBusy(true);
    try {
      const recQ = query(
        collection(db, 'users', current.uid, 'recent'),
        where('ownerId', '==', current.uid),
        limit(50)
      );
      const snap = await getDocs(recQ);
      await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      showNotice('Recent tool history cleared.');
      return true;
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `users/${current.uid}/recent`);
      } catch {
        showNotice('Could not clear cloud history right now.');
      }
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [showNotice]);

  const startPhoneSignIn = useCallback(
    async (phoneE164: string, containerId: string): Promise<boolean> => {
      const normalized = phoneE164.replace(/[^\d+]/g, '');
      if (!/^\+\d{8,15}$/.test(normalized)) {
        setAuthDisabledProvider(null);
        setAuthUnauthorizedDomain(null);
        setAuthError('Enter a valid phone number with country code, e.g. +918010927311 or +14155550199.');
        return false;
      }
      setAuthBusy(true);
      setActiveAuthProvider('phone');
      setAuthError(null);
      setAuthDisabledProvider(null);
      setAuthUnauthorizedDomain(null);
      setAuthInfoMessage(null);
      recaptchaContainerIdRef.current = containerId;
      try {
        clearRecaptcha();
        const containerEl = document.getElementById(containerId);
        if (!containerEl) {
          setAuthError('Verification widget could not initialize. Close and reopen the sign-in dialog.');
          return false;
        }
        containerEl.innerHTML = '';
        const verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
        recaptchaRef.current = verifier;
        const result = await signInWithPhoneNumber(auth, normalized, verifier);
        confirmationRef.current = result;
        setPhoneCodeSent(true);
        setAuthInfoMessage(`6-digit SMS code sent to ${normalized}.`);
        return true;
      } catch (err) {
        clearRecaptcha();
        applyAuthFailure(err, 'phone', 'Phone Sign-In');
        return false;
      } finally {
        setAuthBusy(false);
        setActiveAuthProvider(null);
      }
    },
    [applyAuthFailure, clearRecaptcha]
  );

  const confirmPhoneCode = useCallback(
    async (code: string): Promise<boolean> => {
      const cleanCode = code.trim();
      if (!confirmationRef.current) {
        setAuthError('Please request an SMS verification code first.');
        return false;
      }
      if (!/^\d{6}$/.test(cleanCode)) {
        setAuthError('Enter the 6-digit SMS verification code.');
        return false;
      }
      setAuthBusy(true);
      setActiveAuthProvider('phone');
      setAuthError(null);
      setAuthInfoMessage(null);
      try {
        await confirmationRef.current.confirm(cleanCode);
        finishAuthSuccess('Signed in with your phone number.');
        return true;
      } catch (err) {
        setAuthError(formatReadableAuthError(err, 'SMS Verification'));
        return false;
      } finally {
        setAuthBusy(false);
        setActiveAuthProvider(null);
      }
    },
    [finishAuthSuccess]
  );

  const signOutUser = useCallback(async (): Promise<void> => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      clearWorkspaceAccessToken();
      setWorkspaceToken(null);
      setFavorites([]);
      setRecentTools([]);
      writeLocalRecentTools([]);
      lastCloudSyncRef.current.clear();
      profileReadyUidRef.current = null;
      showNotice('Signed out. All tools remain free to use.');
    } catch (err) {
      console.error('Sign out error:', err);
    } finally {
      setAuthBusy(false);
    }
  }, [showNotice]);

  const toggleFavorite = useCallback(
    async (tool: Pick<ToolDefinition, 'id' | 'title' | 'slug'>): Promise<void> => {
      if (!user) {
        openAuthModal(`Sign in to pin "${tool.title}" to your favorites.`);
        return;
      }
      if (!isAccountVerified(user)) {
        showNotice('Verify your email address (or sign in with Google or Phone OTP) to sync favorites across devices.');
        return;
      }
      if (!SAFE_ID_RE.test(tool.id) || !SAFE_SLUG_RE.test(tool.slug)) return;

      const docPath = `users/${user.uid}/favorites/${tool.id}`;
      const docRef = doc(db, 'users', user.uid, 'favorites', tool.id);
      const currentlySaved = favoriteIds.has(tool.id);

      if (currentlySaved) {
        setFavorites((prev) => prev.filter((f) => f.toolId !== tool.id));
        try {
          await deleteDoc(docRef);
          showNotice(`Removed "${tool.title}" from favorites.`);
        } catch (err) {
          void loadUserWorkspace(user);
          try {
            handleFirestoreError(err, OperationType.DELETE, docPath);
          } catch {
            showNotice('Could not update favorite. Please try again.');
          }
        }
      } else {
        const title = sanitizeToolTitle(tool.title);
        setFavorites((prev) => [
          { toolId: tool.id, title, slug: tool.slug, timestampMs: Date.now() },
          ...prev.filter((f) => f.toolId !== tool.id),
        ]);
        try {
          await setDoc(docRef, {
            ownerId: user.uid,
            toolId: tool.id,
            title,
            slug: tool.slug,
            createdAt: serverTimestamp(),
          });
          showNotice(`Pinned "${title}" to your favorites.`);
        } catch (err) {
          setFavorites((prev) => prev.filter((f) => f.toolId !== tool.id));
          try {
            handleFirestoreError(err, OperationType.CREATE, docPath);
          } catch {
            showNotice('Could not save favorite. Please try again.');
          }
        }
      }
    },
    [favoriteIds, loadUserWorkspace, openAuthModal, showNotice, user]
  );

  const recordToolVisit = useCallback(
    async (tool: Pick<ToolDefinition, 'id' | 'title' | 'slug'>): Promise<void> => {
      if (!SAFE_ID_RE.test(tool.id) || !SAFE_SLUG_RE.test(tool.slug)) return;

      const now = Date.now();
      if (
        lastRecordedSlugRef.current &&
        lastRecordedSlugRef.current.slug === tool.slug &&
        now - lastRecordedSlugRef.current.at < 2000
      ) {
        return;
      }
      lastRecordedSlugRef.current = { slug: tool.slug, at: now };

      const title = sanitizeToolTitle(tool.title);
      const entry: SavedToolRef = { toolId: tool.id, title, slug: tool.slug, timestampMs: now };

      setRecentTools((prev) => {
        const next = [entry, ...prev.filter((r) => r.toolId !== tool.id)].slice(0, MAX_RECENT_TOOLS);
        writeLocalRecentTools(next);
        return next;
      });

      if (!authReady || !user || !isAccountVerified(user)) return;

      // Throttle Firestore writes per tool (60s) to protect write quotas at scale
      const lastSync = lastCloudSyncRef.current.get(tool.id) || 0;
      if (now - lastSync < FIRESTORE_RECENT_THROTTLE_MS) return;
      lastCloudSyncRef.current.set(tool.id, now);

      const docPath = `users/${user.uid}/recent/${tool.id}`;
      const docRef = doc(db, 'users', user.uid, 'recent', tool.id);

      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          await updateDoc(docRef, {
            title,
            slug: tool.slug,
            lastUsedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: user.uid,
            toolId: tool.id,
            title,
            slug: tool.slug,
            lastUsedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, docPath);
        } catch {
          // Non-blocking background update
        }
      }
    },
    [authReady, user]
  );

  const syncThemePreference = useCallback(
    async (theme: 'light' | 'dark'): Promise<void> => {
      if (!authReady || !user || !isAccountVerified(user) || profileReadyUidRef.current !== user.uid) return;
      const userPath = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          theme,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        } catch {
          // Theme remains saved in localStorage
        }
      }
    },
    [authReady, user]
  );

  const value = useMemo<FirebaseAuthContextValue>(
    () => ({
      user,
      authReady,
      authBusy,
      activeAuthProvider,
      authError,
      authDisabledProvider,
      authUnauthorizedDomain,
      authInfoMessage,
      clearAuthError: () => {
        setAuthError(null);
        setAuthDisabledProvider(null);
        setAuthUnauthorizedDomain(null);
        setAuthInfoMessage(null);
      },
      authModalOpen,
      authModalReason,
      authModalTab,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signInWithApple,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshVerificationStatus,
      updateDisplayName,
      clearRecentHistory,
      phoneCodeSent,
      startPhoneSignIn,
      confirmPhoneCode,
      resetPhoneChallenge,
      signOutUser,
      favorites,
      favoriteIds,
      recentTools,
      toggleFavorite,
      recordToolVisit,
      syncThemePreference,
      syncNotice,
      clearSyncNotice: () => setSyncNotice(null),
      workspaceToken,
      connectGoogleWorkspace,
      clearWorkspaceToken,
    }),
    [
      activeAuthProvider,
      authBusy,
      authDisabledProvider,
      authError,
      authInfoMessage,
      authUnauthorizedDomain,
      authModalOpen,
      authModalReason,
      authModalTab,
      authReady,
      clearRecentHistory,
      clearWorkspaceToken,
      closeAuthModal,
      confirmPhoneCode,
      connectGoogleWorkspace,
      favoriteIds,
      favorites,
      openAuthModal,
      phoneCodeSent,
      recentTools,
      recordToolVisit,
      refreshVerificationStatus,
      resendVerificationEmail,
      resetPhoneChallenge,
      sendPasswordReset,
      signInWithApple,
      signInWithEmail,
      signInWithGoogle,
      signOutUser,
      signUpWithEmail,
      startPhoneSignIn,
      syncNotice,
      syncThemePreference,
      toggleFavorite,
      updateDisplayName,
      user,
      workspaceToken,
    ]
  );

  return <FirebaseAuthContext.Provider value={value}>{children}</FirebaseAuthContext.Provider>;
}

export function useFirebaseAuth(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseAuthProvider');
  }
  return ctx;
}
