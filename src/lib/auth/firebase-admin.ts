import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { BriefReadyError } from '@/lib/ai/types';

export interface VerifiedFirebaseIdentity {
  firebaseUid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
}

const globalForFirebaseAdmin = globalThis as unknown as {
  __briefreadyFirebaseAdminApp?: App;
  __briefreadyFirebaseAdminKey?: string;
};

interface FirebaseServiceAccountConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

function resolveFirebaseServiceAccount(): FirebaseServiceAccountConfig | null {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id.trim(),
          clientEmail: parsed.client_email.trim(),
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
    } catch {
      return null;
    }
  }

  const projectId = (
    process.env.FIREBASE_PROJECT_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
    ''
  ).trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL ?? '').trim();
  const rawPrivateKey = (process.env.FIREBASE_PRIVATE_KEY ?? '').trim();

  if (!projectId || !clientEmail || !rawPrivateKey) return null;
  return {
    projectId,
    clientEmail,
    privateKey: rawPrivateKey.replace(/\\n/g, '\n'),
  };
}

export function isFirebaseAdminConfigured(): boolean {
  return resolveFirebaseServiceAccount() !== null;
}

export function getFirebaseAdminAuth(): Auth {
  const config = resolveFirebaseServiceAccount();
  if (!config) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Firebase Admin authentication is not configured on this server.',
      status: 503,
      retryable: false,
    });
  }

  const cacheKey = `${config.projectId}::${config.clientEmail}`;
  if (
    globalForFirebaseAdmin.__briefreadyFirebaseAdminApp &&
    globalForFirebaseAdmin.__briefreadyFirebaseAdminKey === cacheKey
  ) {
    return getAuth(globalForFirebaseAdmin.__briefreadyFirebaseAdminApp);
  }

  const existingNamed = getApps().find((a) => a.name === 'briefready-admin');
  const app =
    existingNamed ??
    initializeApp(
      {
        credential: cert({
          projectId: config.projectId,
          clientEmail: config.clientEmail,
          privateKey: config.privateKey,
        }),
      },
      'briefready-admin'
    );

  globalForFirebaseAdmin.__briefreadyFirebaseAdminApp = app;
  globalForFirebaseAdmin.__briefreadyFirebaseAdminKey = cacheKey;
  return getAuth(app);
}

export async function verifyFirebaseIdToken(
  token: string,
  authOverride?: Auth
): Promise<VerifiedFirebaseIdentity> {
  const trimmed = token.trim();
  if (!trimmed) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Authentication token is required.',
      status: 401,
      retryable: false,
    });
  }

  const auth = authOverride ?? getFirebaseAdminAuth();
  try {
    // Pass checkRevoked = true explicitly since revocation checks default to false
    const decoded = await auth.verifyIdToken(trimmed, true);
    if (!decoded?.uid || typeof decoded.uid !== 'string') {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Invalid Firebase ID token.',
        status: 401,
        retryable: false,
      });
    }

    return {
      firebaseUid: decoded.uid,
      email: typeof decoded.email === 'string' && decoded.email.trim() ? decoded.email.trim().toLowerCase() : null,
      emailVerified: decoded.email_verified === true,
      displayName: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : null,
      avatarUrl: typeof decoded.picture === 'string' && decoded.picture.trim() ? decoded.picture.trim() : null,
    };
  } catch (error) {
    if (error instanceof BriefReadyError) throw error;
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Invalid, expired, or revoked Firebase session token.',
      status: 401,
      retryable: false,
    });
  }
}

export async function deleteFirebaseAuthUser(
  firebaseUid: string,
  authOverride?: Auth
): Promise<void> {
  const auth = authOverride ?? getFirebaseAdminAuth();
  try {
    await auth.deleteUser(firebaseUid);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    // Idempotent recovery: if already deleted on a prior retry, succeed cleanly
    if (code === 'auth/user-not-found') return;
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to delete Firebase authentication user.',
      status: 503,
      retryable: true,
    });
  }
}
