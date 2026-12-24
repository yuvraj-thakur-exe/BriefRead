import { BriefReadyError } from '@/lib/ai/types';
import {
  isFirebaseTokenVerificationConfigured,
  verifyFirebaseIdToken,
} from '@/lib/auth/firebase-admin';
import { verifyScopedMcpAccessToken } from '@/lib/auth/mcp-token';
import {
  getSupabaseAdminClient,
  isSupabaseServerConfigured,
  verifySupabaseAccessToken,
  type VerifiedSupabaseIdentity,
} from '@/lib/supabase/server';
import {
  UUIDSchema,
  UserProfileSchema,
  WorkspaceRoleSchema,
  type UserProfile,
  type WorkspaceRole,
} from '@/lib/schemas/persistence';

export interface AuthenticatedUser {
  id: string;
  firebaseUid?: string | null;
  authProvider?: 'firebase' | 'supabase';
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  profile: UserProfile | null;
}

export interface RequestAuthDependencies {
  verifyToken?: (token: string) => Promise<VerifiedSupabaseIdentity>;
  getProfileById?: (userId: string) => Promise<UserProfile | null>;
  getProfileByFirebaseUid?: (firebaseUid: string) => Promise<UserProfile | null>;
  getWorkspaceMemberRole?: (workspaceId: string, userId: string) => Promise<WorkspaceRole | null>;
  allowDeleting?: boolean;
  allowMissingProfile?: boolean;
}

export function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) return null;
  const token = match[1]?.trim() ?? '';
  return token.length > 0 ? token : null;
}

async function defaultGetProfileById(userId: string): Promise<UserProfile | null> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, firebase_uid, display_name, avatar_url, status, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to load user profile.',
      status: 503,
      retryable: true,
    });
  }
  if (!data) return null;

  const parsed = UserProfileSchema.safeParse(data);
  if (!parsed.success) {
    throw new BriefReadyError({
      code: 'INTERNAL_ERROR',
      message: 'User profile record is invalid.',
      status: 500,
      retryable: false,
    });
  }
  return parsed.data;
}

async function defaultGetProfileByFirebaseUid(firebaseUid: string): Promise<UserProfile | null> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, firebase_uid, display_name, avatar_url, status, created_at, updated_at')
    .eq('firebase_uid', firebaseUid)
    .maybeSingle();

  if (error) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to resolve Firebase profile mapping.',
      status: 503,
      retryable: true,
    });
  }
  if (!data) return null;

  const parsed = UserProfileSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

function isLikelyFirebaseJwt(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return false;
  try {
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    const claims = JSON.parse(json) as { iss?: unknown };
    return typeof claims.iss === 'string' && claims.iss.includes('securetoken.google.com');
  } catch {
    return false;
  }
}

async function defaultGetWorkspaceMemberRole(
  workspaceId: string,
  userId: string
): Promise<WorkspaceRole | null> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to verify workspace permissions.',
      status: 503,
      retryable: true,
    });
  }
  if (!data) return null;

  const parsed = WorkspaceRoleSchema.safeParse(data.role);
  return parsed.success ? parsed.data : null;
}

export async function requireAuthenticatedUser(
  request: Request,
  deps: RequestAuthDependencies = {}
): Promise<AuthenticatedUser> {
  const token = extractBearerToken(request);
  if (!token) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Missing Authorization Bearer token.',
      status: 401,
      retryable: false,
    });
  }

  if (deps.verifyToken) {
    const identity = await deps.verifyToken(token);
    const loadProfile = deps.getProfileById ?? defaultGetProfileById;
    const profile = await loadProfile(identity.id);

    if (!profile && !deps.allowMissingProfile) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'User account no longer exists or has not been initialized.',
        status: 401,
        retryable: false,
      });
    }

    if (profile && profile.status === 'deleting' && !deps.allowDeleting) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'This account is scheduled for deletion and cannot perform this action.',
        status: 403,
        retryable: false,
      });
    }

    return {
      id: identity.id,
      firebaseUid: profile?.firebase_uid ?? null,
      authProvider: 'supabase',
      email: identity.email,
      emailVerified: identity.emailVerified,
      displayName: profile?.display_name ?? identity.displayName,
      avatarUrl: profile?.avatar_url ?? identity.avatarUrl,
      profile,
    };
  }

  if (token.startsWith('brmcp_')) {
    const claims = verifyScopedMcpAccessToken(token);
    return {
      id: claims.sub,
      firebaseUid: claims.firebase_uid ?? null,
      authProvider: 'firebase',
      email: claims.email,
      emailVerified: Boolean(claims.email),
      displayName: claims.display_name,
      avatarUrl: null,
      profile: null,
    };
  }

  const firebaseConfigured = isFirebaseTokenVerificationConfigured();
  const supabaseConfigured = isSupabaseServerConfigured();
  const useFirebase = firebaseConfigured && (!supabaseConfigured || isLikelyFirebaseJwt(token));

  if (useFirebase) {
    const fbIdentity = await verifyFirebaseIdToken(token);
    if (!supabaseConfigured && !deps.getProfileByFirebaseUid) {
      return {
        id: `fb_${fbIdentity.firebaseUid}`,
        firebaseUid: fbIdentity.firebaseUid,
        authProvider: 'firebase',
        email: fbIdentity.email,
        emailVerified: fbIdentity.emailVerified,
        displayName: fbIdentity.displayName,
        avatarUrl: fbIdentity.avatarUrl,
        profile: null,
      };
    }

    const loadByFb = deps.getProfileByFirebaseUid ?? defaultGetProfileByFirebaseUid;
    const profile = await loadByFb(fbIdentity.firebaseUid);

    if (!profile && !deps.allowMissingProfile) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'User account no longer exists or has not been initialized.',
        status: 401,
        retryable: false,
      });
    }

    if (profile && profile.status === 'deleting' && !deps.allowDeleting) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'This account is scheduled for deletion and cannot perform this action.',
        status: 403,
        retryable: false,
      });
    }

    return {
      id: profile?.id ?? '',
      firebaseUid: fbIdentity.firebaseUid,
      authProvider: 'firebase',
      email: fbIdentity.email,
      emailVerified: fbIdentity.emailVerified,
      displayName: profile?.display_name ?? fbIdentity.displayName,
      avatarUrl: profile?.avatar_url ?? fbIdentity.avatarUrl,
      profile,
    };
  }

  const identity = await verifySupabaseAccessToken(token);

  const loadProfile = deps.getProfileById ?? defaultGetProfileById;
  const profile = await loadProfile(identity.id);

  if (!profile && !deps.allowMissingProfile) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'User account no longer exists or has not been initialized.',
      status: 401,
      retryable: false,
    });
  }

  if (profile && profile.status === 'deleting' && !deps.allowDeleting) {
    throw new BriefReadyError({
      code: 'FORBIDDEN',
      message: 'This account is scheduled for deletion and cannot perform this action.',
      status: 403,
      retryable: false,
    });
  }

  return {
    id: identity.id,
    firebaseUid: profile?.firebase_uid ?? null,
    authProvider: 'supabase',
    email: identity.email,
    emailVerified: identity.emailVerified,
    displayName: profile?.display_name ?? identity.displayName,
    avatarUrl: profile?.avatar_url ?? identity.avatarUrl,
    profile,
  };
}

export async function requireWorkspaceRole(
  user: AuthenticatedUser,
  workspaceId: string,
  allowedRoles: readonly WorkspaceRole[],
  deps: RequestAuthDependencies = {}
): Promise<WorkspaceRole> {
  const parsedWorkspaceId = UUIDSchema.safeParse(workspaceId);
  if (!parsedWorkspaceId.success) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'Invalid workspace_id format.',
      status: 400,
      retryable: false,
    });
  }

  const getRole = deps.getWorkspaceMemberRole ?? defaultGetWorkspaceMemberRole;
  const role = await getRole(parsedWorkspaceId.data, user.id);

  if (!role || !allowedRoles.includes(role)) {
    throw new BriefReadyError({
      code: 'FORBIDDEN',
      message: 'You do not have permission to perform this action in this workspace.',
      status: 403,
      retryable: false,
    });
  }

  return role;
}
