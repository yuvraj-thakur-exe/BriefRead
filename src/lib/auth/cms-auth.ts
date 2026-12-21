import { createRemoteJWKSet, jwtVerify } from 'jose';
import { BriefReadyError } from '@/lib/ai/types';
import {
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from '@/lib/auth/firebase-admin';
import { extractBearerToken } from '@/lib/auth/request-auth';
import { constantTimeTokenMatch } from '@/lib/security/key-vault';

export const DEFAULT_CMS_OWNER_EMAIL = 'yuvrajlaptop2000@gmail.com';

const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);
const FIREBASE_JWKS = createRemoteJWKSet(FIREBASE_JWKS_URL);

export function resolveCmsOwnerEmail(): string {
  const configured = (process.env.CMS_OWNER_EMAIL ?? '').trim().toLowerCase();
  return configured || DEFAULT_CMS_OWNER_EMAIL;
}

function resolveFirebaseProjectId(): string | null {
  const id = (
    process.env.FIREBASE_PROJECT_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
    ''
  ).trim();
  return id.length > 0 ? id : null;
}

export interface CmsOwnerIdentity {
  authMode: 'token' | 'owner_google';
  actor: string;
  email: string | null;
  firebaseUid: string | null;
}

export interface CmsAuthDeps {
  verifyIdToken?: (token: string) => Promise<{
    firebaseUid: string;
    email: string | null;
    emailVerified: boolean;
  }>;
}

async function verifyFirebaseJwtViaGoogleJwks(
  token: string,
  projectId: string
): Promise<{ firebaseUid: string; email: string | null; emailVerified: boolean }> {
  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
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

    const email =
      typeof payload.email === 'string' && payload.email.trim()
        ? payload.email.trim().toLowerCase()
        : null;
    const emailVerified = payload.email_verified === true;

    return { firebaseUid: uid, email, emailVerified };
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

/**
 * Strictly fail-closed authorization gate for the private API Key CMS.
 * ONLY permits:
 *   1. Verified Firebase Google account matching CMS_OWNER_EMAIL (default: yuvrajlaptop2000@gmail.com)
 *      with email_verified === true.
 *   2. Optional server-side CMS_ADMIN_TOKEN header (constant-time comparison) for headless CLI ops.
 * Never falls back to anonymous read/write access.
 */
export async function authorizeCmsOwnerRequest(
  request: Request,
  deps: CmsAuthDeps = {}
): Promise<CmsOwnerIdentity> {
  const adminToken = (process.env.CMS_ADMIN_TOKEN ?? '').trim();
  const providedToken = (request.headers.get('x-cms-admin-token') ?? '').trim();

  if (adminToken && providedToken) {
    if (constantTimeTokenMatch(providedToken, adminToken)) {
      return {
        authMode: 'token',
        actor: 'cms_admin_token',
        email: null,
        firebaseUid: null,
      };
    }
    throw new BriefReadyError({
      code: 'FORBIDDEN',
      message: 'Access denied.',
      status: 403,
      retryable: false,
    });
  }

  const bearer = extractBearerToken(request);
  if (!bearer) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Owner sign-in is required to access this private dashboard.',
      status: 401,
      retryable: false,
    });
  }

  let identity: { firebaseUid: string; email: string | null; emailVerified: boolean };
  if (deps.verifyIdToken) {
    identity = await deps.verifyIdToken(bearer);
  } else if (isFirebaseAdminConfigured()) {
    const verified = await verifyFirebaseIdToken(bearer);
    identity = {
      firebaseUid: verified.firebaseUid,
      email: verified.email,
      emailVerified: verified.emailVerified,
    };
  } else {
    const projectId = resolveFirebaseProjectId();
    if (!projectId) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message: 'Server Firebase project configuration is missing.',
        status: 503,
        retryable: false,
      });
    }
    identity = await verifyFirebaseJwtViaGoogleJwks(bearer, projectId);
  }

  const ownerEmail = resolveCmsOwnerEmail();
  const normalizedEmail = (identity.email ?? '').trim().toLowerCase();

  if (!identity.emailVerified || !normalizedEmail || normalizedEmail !== ownerEmail) {
    throw new BriefReadyError({
      code: 'FORBIDDEN',
      message: 'This private CMS dashboard is restricted to the authorized owner account.',
      status: 403,
      retryable: false,
    });
  }

  return {
    authMode: 'owner_google',
    actor: normalizedEmail,
    email: normalizedEmail,
    firebaseUid: identity.firebaseUid,
  };
}
