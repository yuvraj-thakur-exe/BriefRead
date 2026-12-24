import { createSign } from 'node:crypto';
import type { Auth } from 'firebase-admin/auth';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { BriefReadyError } from '@/lib/ai/types';

export interface VerifiedFirebaseIdentity {
  firebaseUid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
}

interface FirebaseServiceAccountConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);
const FIREBASE_JWKS = createRemoteJWKSet(FIREBASE_JWKS_URL);

const globalForGoogleToken = globalThis as unknown as {
  __briefreadyFirebaseOAuthToken?: {
    accessToken: string;
    expiresAtMs: number;
    cacheKey: string;
  };
};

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

export function resolveFirebasePublicProjectId(): string | null {
  const id = (
    process.env.FIREBASE_PROJECT_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
    ''
  ).trim();
  return id.length > 0 ? id : null;
}

export function isFirebaseTokenVerificationConfigured(): boolean {
  return isFirebaseAdminConfigured() || resolveFirebasePublicProjectId() !== null;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getGoogleIdentityToolkitAccessToken(
  config: FirebaseServiceAccountConfig
): Promise<string> {
  const cacheKey = `${config.projectId}::${config.clientEmail}`;
  const cached = globalForGoogleToken.__briefreadyFirebaseOAuthToken;
  if (cached && cached.cacheKey === cacheKey && Date.now() < cached.expiresAtMs - 60_000) {
    return cached.accessToken;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: config.clientEmail,
      scope: 'https://www.googleapis.com/auth/identitytoolkit',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    })
  );

  const signingInput = `${header}.${claimSet}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(config.privateKey));
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to authenticate Firebase Admin service account.',
      status: 503,
      retryable: true,
    });
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!tokenJson.access_token) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Invalid Google OAuth2 token response for Firebase Admin.',
      status: 503,
      retryable: true,
    });
  }

  const expiresInMs = Math.max(60, Number(tokenJson.expires_in ?? 3600)) * 1000;
  globalForGoogleToken.__briefreadyFirebaseOAuthToken = {
    accessToken: tokenJson.access_token,
    expiresAtMs: Date.now() + expiresInMs,
    cacheKey,
  };
  return tokenJson.access_token;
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

  if (authOverride) {
    try {
      // Pass checkRevoked = true explicitly since revocation checks default to false
      const decoded = await authOverride.verifyIdToken(trimmed, true);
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
        email:
          typeof decoded.email === 'string' && decoded.email.trim()
            ? decoded.email.trim().toLowerCase()
            : null,
        emailVerified: decoded.email_verified === true,
        displayName:
          typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : null,
        avatarUrl:
          typeof decoded.picture === 'string' && decoded.picture.trim()
            ? decoded.picture.trim()
            : null,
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

  const config = resolveFirebaseServiceAccount();
  if (!config) {
    const projectId = resolveFirebasePublicProjectId();
    if (!projectId) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message: 'Firebase authentication is not configured on this server.',
        status: 503,
        retryable: false,
      });
    }
    try {
      const { payload } = await jwtVerify(trimmed, FIREBASE_JWKS, {
        algorithms: ['RS256'],
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
      });
      const uid = typeof payload.sub === 'string' ? payload.sub.trim() : '';
      const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : 0;
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (!uid || uid.length > 128 || authTime <= 0 || authTime > nowSeconds + 300) {
        throw new BriefReadyError({
          code: 'UNAUTHORIZED',
          message: 'Invalid Firebase ID token claims.',
          status: 401,
          retryable: false,
        });
      }
      return {
        firebaseUid: uid,
        email: typeof payload.email === 'string' && payload.email.trim() ? payload.email.trim().toLowerCase() : null,
        emailVerified: payload.email_verified === true,
        displayName: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : null,
        avatarUrl: typeof payload.picture === 'string' && payload.picture.trim() ? payload.picture.trim() : null,
      };
    } catch (error) {
      if (error instanceof BriefReadyError) throw error;
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired Firebase session token.',
        status: 401,
        retryable: false,
      });
    }
  }

  try {
    const { payload } = await jwtVerify(trimmed, FIREBASE_JWKS, {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${config.projectId}`,
      audience: config.projectId,
    });

    const uid = typeof payload.sub === 'string' ? payload.sub.trim() : '';
    const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : 0;
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (!uid || uid.length > 128 || authTime <= 0 || authTime > nowSeconds + 300) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Invalid Firebase ID token claims.',
        status: 401,
        retryable: false,
      });
    }

    // Revocation parity with checkRevoked=true: verify account is not disabled and tokens not revoked
    const accessToken = await getGoogleIdentityToolkitAccessToken(config);
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/accounts:lookup`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken: trimmed }),
      }
    );

    if (!lookupRes.ok) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Invalid, expired, or revoked Firebase session token.',
        status: 401,
        retryable: false,
      });
    }

    const lookupJson = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        disabled?: boolean;
        validSince?: string;
        displayName?: string;
        photoUrl?: string;
      }>;
    };
    const account = lookupJson.users?.[0];
    if (!account || account.disabled === true || account.localId !== uid) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Firebase account is disabled or missing.',
        status: 401,
        retryable: false,
      });
    }

    const validSinceSeconds = account.validSince ? Number(account.validSince) : 0;
    if (Number.isFinite(validSinceSeconds) && validSinceSeconds > 0 && authTime < validSinceSeconds) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Firebase session token has been revoked.',
        status: 401,
        retryable: false,
      });
    }

    const claimEmail =
      typeof payload.email === 'string' && payload.email.trim()
        ? payload.email.trim().toLowerCase()
        : account.email?.trim().toLowerCase() ?? null;
    const claimEmailVerified =
      payload.email_verified === true || account.emailVerified === true;
    const claimName =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim()
        : account.displayName?.trim() || null;
    const claimPicture =
      typeof payload.picture === 'string' && payload.picture.trim()
        ? payload.picture.trim()
        : account.photoUrl?.trim() || null;

    return {
      firebaseUid: uid,
      email: claimEmail,
      emailVerified: claimEmailVerified,
      displayName: claimName,
      avatarUrl: claimPicture,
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
  if (authOverride) {
    try {
      await authOverride.deleteUser(firebaseUid);
      return;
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

  const config = resolveFirebaseServiceAccount();
  if (!config) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Firebase authentication service account is not configured on this server.',
      status: 503,
      retryable: false,
    });
  }

  try {
    const accessToken = await getGoogleIdentityToolkitAccessToken(config);
    const deleteRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/accounts:delete`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ localId: firebaseUid }),
      }
    );

    if (deleteRes.ok) return;

    const errJson = (await deleteRes.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    if (errJson.error?.message?.includes('USER_NOT_FOUND')) {
      return;
    }

    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to delete Firebase authentication user.',
      status: 503,
      retryable: true,
    });
  } catch (error) {
    if (error instanceof BriefReadyError) throw error;
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to delete Firebase authentication user.',
      status: 503,
      retryable: true,
    });
  }
}
