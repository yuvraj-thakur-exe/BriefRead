import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

function readFirebasePublicConfig(): FirebasePublicConfig | null {
  const apiKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '').trim();
  const authDomain = (process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '').trim();
  const projectId = (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '').trim();
  const appId = (process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '').trim();

  if (!apiKey || !authDomain || !projectId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    appId: appId || `${projectId}:web:briefready`,
  };
}

export function isFirebaseBrowserConfigured(): boolean {
  return readFirebasePublicConfig() !== null;
}

let cachedAuth: Auth | null = null;

export function getBrowserFirebaseAuth(): Auth | null {
  if (typeof window === 'undefined') return null;
  if (cachedAuth) return cachedAuth;

  const config = readFirebasePublicConfig();
  if (!config) return null;

  const app: FirebaseApp =
    getApps().find((a) => a.name === 'briefready-client') ??
    initializeApp(config, 'briefready-client');

  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function formatFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in window was closed before finishing. Click again to retry.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Auth settings. Add it under Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is disabled in Firebase Console. Enable Google under Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Could not reach Google authentication servers. Check your internet connection.';
    case 'auth/invalid-api-key':
      return 'Firebase API key is invalid. Verify NEXT_PUBLIC_FIREBASE_API_KEY.';
    default:
      return error instanceof Error
        ? error.message
        : 'Google sign-in failed. Please try again.';
  }
}

export async function completeGoogleRedirectIfPending(): Promise<{
  user: User;
  idToken: string;
} | null> {
  const auth = getBrowserFirebaseAuth();
  if (!auth) return null;
  try {
    const credential = await getRedirectResult(auth);
    if (!credential?.user) return null;
    const idToken = await credential.user.getIdToken();
    return { user: credential.user, idToken };
  } catch {
    return null;
  }
}

export async function signInWithGoogleBrowser(): Promise<
  | { status: 'signed_in'; user: User; idToken: string }
  | { status: 'redirecting' }
  | { status: 'unavailable'; message: string }
> {
  const auth = getBrowserFirebaseAuth();
  if (!auth) {
    return {
      status: 'unavailable',
      message: 'Firebase Google Sign-In is not configured in this environment.',
    };
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const credential = await signInWithPopup(auth, provider);
    const idToken = await credential.user.getIdToken();
    return { status: 'signed_in', user: credential.user, idToken };
  } catch (error) {
    const code = (error as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return { status: 'redirecting' };
    }
    throw error;
  }
}

export async function getFirebaseBrowserIdToken(forceRefresh = false): Promise<string | null> {
  const auth = getBrowserFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export function subscribeFirebaseAuthChanges(
  callback: (user: User | null) => void
): (() => void) | null {
  const auth = getBrowserFirebaseAuth();
  if (!auth) return null;
  return onAuthStateChanged(auth, callback);
}

export async function signOutFirebaseBrowser(): Promise<void> {
  const auth = getBrowserFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}
