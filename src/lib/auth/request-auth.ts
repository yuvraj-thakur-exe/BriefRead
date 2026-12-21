import { BriefReadyError } from '@/lib/ai/types';
import {
  getSupabaseAdminClient,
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
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  profile: UserProfile | null;
}

export interface RequestAuthDependencies {
  verifyToken?: (token: string) => Promise<VerifiedSupabaseIdentity>;
  getProfileById?: (userId: string) => Promise<UserProfile | null>;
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
    .select('id, display_name, avatar_url, status, created_at, updated_at')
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

  const verify = deps.verifyToken ?? verifySupabaseAccessToken;
  const identity = await verify(token);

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
