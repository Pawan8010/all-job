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
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  auth,
  googleProvider,
  googleWorkspaceProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { ToolDefinition } from '../data/catalog';
import {
  clearWorkspaceAccessToken,
  setWorkspaceAccessToken,
} from '../lib/googleWorkspace';

const loadStore = () => import('../firebaseStore');

export interface SavedToolRef {
  toolId: string;
  title: string;
  slug: string;
  timestampMs: number;
  /** Kept on this device because the account database did not accept it yet. */
  pending?: boolean;
}

export type AuthModalInitialTab = 'signin' | 'signup';
export type AuthProviderKind = 'google' | 'email';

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
  authInfoMessage: string | null;
  clearAuthError: () => void;
  authModalOpen: boolean;
  authModalReason: string | null;
  authModalTab: AuthModalInitialTab;
  openAuthModal: (reason?: string, tab?: AuthModalInitialTab) => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  refreshVerificationStatus: () => Promise<boolean>;
  updateDisplayName: (fullName: string) => Promise<boolean>;
  clearRecentHistory: () => Promise<boolean>;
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

const favoritesKey = (uid: string) => `amchipdf_favorites_v1_${uid}`;

function readLocalFavorites(uid: string): SavedToolRef[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(favoritesKey(uid)) || '[]') as unknown;
    return Array.isArray(list) ? (list as SavedToolRef[]).filter((f) => SAFE_ID_RE.test(f?.toolId) && SAFE_SLUG_RE.test(f?.slug)) : [];
  } catch {
    return [];
  }
}

function writeLocalFavorites(uid: string, items: SavedToolRef[]): void {
  try {
    window.localStorage.setItem(favoritesKey(uid), JSON.stringify(items));
  } catch {
    // Storage can be full or blocked. The list still works until the page is closed.
  }
}

async function saveFavoriteToCloud(uid: string, tool: SavedToolRef): Promise<void> {
  const { db, doc, serverTimestamp, setDoc } = await loadStore();
  await setDoc(doc(db, 'users', uid, 'favorites', tool.toolId), {
    ownerId: uid,
    toolId: tool.toolId,
    title: tool.title,
    slug: tool.slug,
    createdAt: serverTimestamp(),
  });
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
  return Boolean(u?.emailVerified);
}

function getAuthErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code)
    : '';
}

function formatReadableAuthError(err: unknown, providerLabel = 'Sign-In'): string {
  const code = getAuthErrorCode(err);
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Could not connect. Check your internet and try again.';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
    case 'auth/invalid-oauth-provider':
      return `${providerLabel} is not available right now. Please use the other way to sign in.`;
    case 'auth/user-disabled':
      return 'This account has been switched off. Please contact us.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Wrong email or password. If you joined with Google, use Continue with Google.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts right now. Please wait a minute and try again.';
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
  const [authInfoMessage, setAuthInfoMessage] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);
  const [authModalTab, setAuthModalTab] = useState<AuthModalInitialTab>('signin');
  const [favorites, setFavorites] = useState<SavedToolRef[]>([]);
  const [recentTools, setRecentTools] = useState<SavedToolRef[]>(() => readLocalRecentTools());
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);

  const lastRecordedSlugRef = useRef<{ slug: string; at: number } | null>(null);
  const lastCloudSyncRef = useRef<Map<string, number>>(new Map());
  const profileReadyUidRef = useRef<string | null>(null);
  const currentThemeRef = useRef(currentTheme);
  currentThemeRef.current = currentTheme;

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.toolId)), [favorites]);

  const showNotice = useCallback((msg: string) => {
    setSyncNotice(msg);
    window.setTimeout(() => {
      setSyncNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const applyAuthFailure = useCallback((err: unknown, label: string) => {
    // The code tells the site owner what to change in Firebase. Visitors see plain words.
    console.error(`[auth] ${label} failed: ${getAuthErrorCode(err) || 'unknown'}`);
    setAuthError(formatReadableAuthError(err, label));
  }, []);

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

  const markFavoriteSynced = useCallback((uid: string, toolId: string) => {
    setFavorites((prev) => {
      const next = prev.map((f) => (f.toolId === toolId ? { ...f, pending: undefined } : f));
      writeLocalFavorites(uid, next);
      return next;
    });
  }, []);

  const loadUserWorkspace = useCallback(
    async (activeUser: User) => {
      const uid = activeUser.uid;
      if (!SAFE_ID_RE.test(uid)) return;

      // The database can be slow or unreachable, so start with the list kept on this device.
      setFavorites(readLocalFavorites(uid));

      const userPath = `users/${uid}`;
      const favPath = `users/${uid}/favorites`;
      const recentPath = `users/${uid}/recent`;

      try {
        const { db, doc, getDoc, serverTimestamp, setDoc } = await loadStore();
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          if (isAccountVerified(activeUser)) {
            await setDoc(userRef, {
              ownerId: uid,
              displayName: sanitizeDisplayName(activeUser.displayName || activeUser.email),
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
        const { collection, db, getDocs, limit, query, where } = await loadStore();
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
        // An unreachable database gives an empty offline copy, which must not replace the real list.
        if (!favSnap.metadata.fromCache) {
          const waiting = readLocalFavorites(uid).filter(
            (f) => f.pending && !nextFavs.some((n) => n.toolId === f.toolId)
          );
          const all = [...waiting, ...nextFavs];
          setFavorites(all);
          writeLocalFavorites(uid, all);
          waiting.forEach((f) => {
            void saveFavoriteToCloud(uid, f).then(() => markFavoriteSynced(uid, f.toolId), () => undefined);
          });
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, favPath);
        } catch {
          // Non-blocking fallback
        }
      }

      try {
        const { collection, db, getDocs, limit, query, where } = await loadStore();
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
    [markFavoriteSynced, onApplyRemoteTheme, showNotice]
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
    setAuthInfoMessage(null);
    setAuthModalReason(reason || null);
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalReason(null);
    setAuthError(null);
    setAuthInfoMessage(null);
  }, []);

  const finishAuthSuccess = useCallback(
    (msg: string) => {
      setAuthModalOpen(false);
      setAuthModalReason(null);
      setAuthError(null);
      setAuthInfoMessage(null);
      showNotice(msg);
    },
    [showNotice]
  );

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setActiveAuthProvider('google');
    setAuthError(null);
    setAuthInfoMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
      finishAuthSuccess('Signed in with Google.');
      return true;
    } catch (err) {
      applyAuthFailure(err, 'Google Sign-In');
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
      applyAuthFailure(err, 'Google Workspace');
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

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthBusy(true);
      setActiveAuthProvider('email');
      setAuthError(null);
      setAuthInfoMessage(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        finishAuthSuccess(
          cred.user.emailVerified
            ? 'Signed in.'
            : 'Signed in. Open the link in your email to save favorites.'
        );
        return true;
      } catch (err) {
        applyAuthFailure(err, 'Email Sign-In');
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
      setAuthInfoMessage(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanName = sanitizeDisplayName(fullName);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        }
        const sent = await sendEmailVerification(cred.user).then(() => true, () => false);
        finishAuthSuccess(
          sent
            ? 'Account created! We sent a link to your email. Open it to save favorites. Check spam too.'
            : 'Account created, but the verification email could not be sent. Use Resend link on your account page.'
        );
        return true;
      } catch (err) {
        applyAuthFailure(err, 'Email Account Creation');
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
      setAuthError('Enter your email address first so we can send a reset link.');
      return false;
    }
    setAuthBusy(true);
    setActiveAuthProvider('email');
    setAuthError(null);
    setAuthInfoMessage(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      const message = 'If this email has an account, a reset link is on its way. Check your inbox and spam folder.';
      setAuthInfoMessage(message);
      // The account page has no sign-in form to show the message in.
      if (auth.currentUser) showNotice(message);
      return true;
    } catch (err) {
      applyAuthFailure(err, 'Password Reset');
      if (auth.currentUser) showNotice(formatReadableAuthError(err, 'Password Reset'));
      return false;
    } finally {
      setAuthBusy(false);
      setActiveAuthProvider(null);
    }
  }, [applyAuthFailure, showNotice]);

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
        // The database checks the sign-in token, which still says "not verified" until it is renewed.
        await reloaded.getIdToken(true);
        setUser(reloaded);
        await loadUserWorkspace(reloaded);
        showNotice('Email verified. You can save favorites now.');
        return true;
      }
      showNotice('Email is not verified yet. Open the link in your inbox and try again.');
      return false;
    } catch (err) {
      showNotice(formatReadableAuthError(err, 'Verification Check'));
      return false;
    }
  }, [loadUserWorkspace, showNotice]);

  // People open the link in another tab. Notice it when they come back.
  const waitingForVerification = Boolean(user && !user.emailVerified);
  useEffect(() => {
    if (!waitingForVerification) return;
    const onReturn = async () => {
      const current = auth.currentUser;
      if (document.visibilityState !== 'visible' || !current) return;
      await current.reload().catch(() => {});
      if (current.emailVerified) await refreshVerificationStatus();
    };
    const listener = () => void onReturn();
    document.addEventListener('visibilitychange', listener);
    return () => document.removeEventListener('visibilitychange', listener);
  }, [refreshVerificationStatus, waitingForVerification]);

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
          const { db, doc, serverTimestamp, updateDoc } = await loadStore();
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
      const { collection, db, deleteDoc, getDocs, limit, query, where } = await loadStore();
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
        showNotice('Verify your email address (or sign in with Google) to sync favorites across devices.');
        return;
      }
      if (!SAFE_ID_RE.test(tool.id) || !SAFE_SLUG_RE.test(tool.slug)) return;

      const { uid } = user;
      const docPath = `users/${uid}/favorites/${tool.id}`;
      const saved = favorites.find((f) => f.toolId === tool.id);
      // Works on the newest list, so pinning two tools quickly keeps both.
      const replaceWith = (item?: SavedToolRef) =>
        setFavorites((prev) => {
          const others = prev.filter((f) => f.toolId !== tool.id);
          const next = item ? [item, ...others] : others;
          writeLocalFavorites(uid, next);
          return next;
        });

      // The list on this device changes at once. The account copy follows when the database answers.
      if (saved) {
        replaceWith();
        showNotice(`Removed "${tool.title}" from favorites.`);
        try {
          const { db, deleteDoc, doc } = await loadStore();
          await deleteDoc(doc(db, 'users', uid, 'favorites', tool.id));
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, docPath);
          } catch {
            // A favorite that only exists on this device is simply gone.
            if (!saved.pending) {
              replaceWith(saved);
              showNotice('Could not update favorite. Please try again.');
            }
          }
        }
        return;
      }

      const title = sanitizeToolTitle(tool.title);
      const added: SavedToolRef = { toolId: tool.id, title, slug: tool.slug, timestampMs: Date.now(), pending: true };
      replaceWith(added);
      showNotice(`Pinned "${title}" to your favorites.`);
      try {
        await saveFavoriteToCloud(uid, added);
        markFavoriteSynced(uid, tool.id);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        } catch {
          // It stays on this device as pending and is sent again at the next visit.
        }
      }
    },
    [favorites, markFavoriteSynced, openAuthModal, showNotice, user]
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

      try {
        const { db, doc, getDoc, serverTimestamp, setDoc, updateDoc } = await loadStore();
        const docRef = doc(db, 'users', user.uid, 'recent', tool.id);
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
        const { db, doc, serverTimestamp, updateDoc } = await loadStore();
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
      authInfoMessage,
      clearAuthError: () => {
        setAuthError(null);
        setAuthInfoMessage(null);
      },
      authModalOpen,
      authModalReason,
      authModalTab,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshVerificationStatus,
      updateDisplayName,
      clearRecentHistory,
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
      authError,
      authInfoMessage,
      authModalOpen,
      authModalReason,
      authModalTab,
      authReady,
      clearRecentHistory,
      clearWorkspaceToken,
      closeAuthModal,
      connectGoogleWorkspace,
      favoriteIds,
      favorites,
      openAuthModal,
      recentTools,
      recordToolVisit,
      refreshVerificationStatus,
      resendVerificationEmail,
      sendPasswordReset,
      signInWithEmail,
      signInWithGoogle,
      signOutUser,
      signUpWithEmail,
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
