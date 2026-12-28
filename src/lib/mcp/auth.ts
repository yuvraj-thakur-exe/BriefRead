import type { AuthInfo } from '@modelcontextprotocol/server';
import { BriefReadyError } from '@/lib/ai/types';
import {
  isMcpSigningConfigured,
  isMcpTokenRevokedDurable,
  markMcpTokenUsed,
  resolveMcpAudience,
  resolveMcpIssuer,
  verifyScopedMcpAccessToken,
} from '@/lib/auth/mcp-token';
import { parseScopeList } from '@/lib/mcp/permissions';
import type { McpAuthContext } from '@/lib/mcp/types';
import { UUIDSchema, WorkspaceRoleSchema, type WorkspaceRole } from '@/lib/schemas/persistence';
import { getSupabaseAdminClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export interface McpUserStatus {
  exists: boolean;
  active: boolean;
  status?: string | null;
}

export interface McpAuthDependencies {
  isTokenRevoked?: (jti: string) => Promise<boolean>;
  getUserStatus?: (userId: string, firebaseUid?: string | null) => Promise<McpUserStatus>;
  getWorkspaceMemberRole?: (workspaceId: string, userId: string) => Promise<WorkspaceRole | null>;
}

export function extractBearerHeaderStrict(request: Request): string {
  const url = new URL(request.url);
  if (
    url.searchParams.has('token') ||
    url.searchParams.has('access_token') ||
    url.searchParams.has('api_key') ||
    url.searchParams.has('authorization')
  ) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Bearer tokens must be sent in the Authorization header, never in query parameters.',
      status: 401,
      retryable: false,
    });
  }

  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Missing Authorization: Bearer <token> header.',
      status: 401,
      retryable: false,
    });
  }

  const token = match[1]?.trim() ?? '';
  if (!token) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Bearer token is empty.',
      status: 401,
      retryable: false,
    });
  }
  return token;
}

async function defaultGetUserStatus(userId: string, firebaseUid?: string | null): Promise<McpUserStatus> {
  if (!isSupabaseServerConfigured()) {
    return { exists: true, active: true, status: 'stateless_verified' };
  }
  const supabase = getSupabaseAdminClient();
  const byId = await supabase
    .from('profiles')
    .select('id, status')
    .eq('id', userId)
    .maybeSingle();

  let row = byId.data;
  let error = byId.error;
  if (!row && !error && firebaseUid) {
    const byFb = await supabase
      .from('profiles')
      .select('id, status')
      .eq('firebase_uid', firebaseUid)
      .maybeSingle();
    row = byFb.data;
    error = byFb.error;
  }

  if (error) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Failed to verify MCP user status.',
      status: 503,
      retryable: true,
    });
  }
  if (!row) return { exists: false, active: false, status: null };
  const status = String(row.status ?? 'active');
  return {
    exists: true,
    active: status !== 'deleting' && status !== 'disabled' && status !== 'suspended',
    status,
  };
}

async function defaultGetWorkspaceMemberRole(
  workspaceId: string,
  userId: string
): Promise<WorkspaceRole | null> {
  if (!isSupabaseServerConfigured()) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Workspace membership store is not configured on this deployment.',
      status: 503,
      retryable: false,
    });
  }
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
      message: 'Failed to verify workspace membership.',
      status: 503,
      retryable: true,
    });
  }
  if (!data) return null;
  const parsed = WorkspaceRoleSchema.safeParse(data.role);
  return parsed.success ? parsed.data : null;
}

/**
 * Verifies MCP request authentication strictly from the Authorization header:
 * - Fail-closed if signing config is absent (503)
 * - Strictly requires `typ === 'mcp_access'` & `alg === 'HS256'` (Firebase/Supabase user JWTs rejected)
 * - Validates iss, aud, exp, iat, nbf, jti revocation, sub active status, and workspace membership
 */
export async function authenticateMcpRequest(
  request: Request,
  requestId: string,
  deps: McpAuthDependencies = {}
): Promise<McpAuthContext> {
  // Always require Bearer header transport first so unauthenticated probes get standard 401 + RFC 9728 hint.
  const token = extractBearerHeaderStrict(request);

  if (!isMcpSigningConfigured()) {
    throw new BriefReadyError({
      code: 'AUTH_NOT_CONFIGURED',
      message: 'MCP authentication signing key is not configured on this server.',
      status: 503,
      retryable: false,
    });
  }

  const expectedIssuer = resolveMcpIssuer();
  if (!expectedIssuer) {
    throw new BriefReadyError({
      code: 'AUTH_NOT_CONFIGURED',
      message: 'MCP issuer is not configured on this server.',
      status: 503,
      retryable: false,
    });
  }

  const requestOrigin = new URL(request.url).origin.replace(/\/+$/, '');
  const expectedIssuers = Array.from(new Set([expectedIssuer, requestOrigin]));
  const expectedAudiences = Array.from(
    new Set([resolveMcpAudience(requestOrigin), resolveMcpAudience(), `${requestOrigin}/api/mcp`])
  );

  const claims = verifyScopedMcpAccessToken(token, {
    expectedIssuers,
    expectedAudiences,
  });

  const checkRevoked = deps.isTokenRevoked ?? isMcpTokenRevokedDurable;
  if (await checkRevoked(claims.jti)) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'MCP token has been revoked.',
      status: 401,
      retryable: false,
    });
  }

  const checkUser = deps.getUserStatus ?? defaultGetUserStatus;
  const userState = await checkUser(claims.sub, claims.firebase_uid);
  if (!userState.exists) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Token subject user does not exist.',
      status: 401,
      retryable: false,
    });
  }
  if (!userState.active) {
    throw new BriefReadyError({
      code: 'FORBIDDEN',
      message: 'User account is disabled or pending deletion.',
      status: 403,
      retryable: false,
    });
  }

  const boundWorkspace = claims.workspace_id.trim();
  if (boundWorkspace.startsWith('personal:')) {
    if (boundWorkspace !== `personal:${claims.sub}`) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Cross-tenant personal workspace access is forbidden.',
        status: 403,
        retryable: false,
      });
    }
  } else {
    const parsedUuid = UUIDSchema.safeParse(boundWorkspace);
    if (!parsedUuid.success) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Invalid workspace identifier in token.',
        status: 403,
        retryable: false,
      });
    }
    const getRole = deps.getWorkspaceMemberRole ?? defaultGetWorkspaceMemberRole;
    const role = await getRole(parsedUuid.data, claims.sub);
    if (!role) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'User is not an active member of the token workspace.',
        status: 403,
        retryable: false,
      });
    }
  }

  const scopes = parseScopeList(claims.scope);
  if (scopes.size === 0) {
    throw new BriefReadyError({
      code: 'FORBIDDEN',
      message: 'MCP token carries zero authorized scopes.',
      status: 403,
      retryable: false,
    });
  }

  void markMcpTokenUsed(claims.jti);

  const primaryAud = Array.isArray(claims.aud) ? String(claims.aud[0] ?? '') : claims.aud;
  return {
    user: {
      id: claims.sub,
      firebaseUid: claims.firebase_uid ?? null,
      authProvider: 'firebase',
      email: claims.email,
      emailVerified: Boolean(claims.email),
      displayName: claims.display_name,
      avatarUrl: null,
      profile: null,
    },
    workspaceId: boundWorkspace,
    scopes,
    tokenJti: claims.jti,
    tokenType: 'mcp_access',
    requestId,
    issuer: claims.iss,
    audience: primaryAud,
    expiresAt: claims.exp,
  };
}

export function toMcpAuthInfo(ctx: McpAuthContext, rawToken: string): AuthInfo {
  return {
    token: rawToken,
    clientId: ctx.tokenJti ?? ctx.user.id,
    scopes: Array.from(ctx.scopes),
    expiresAt: ctx.expiresAt,
    extra: {
      mcpAuthContext: ctx,
    },
  };
}

export function fromMcpAuthInfo(authInfo?: AuthInfo): McpAuthContext {
  const ctx = authInfo?.extra?.mcpAuthContext as McpAuthContext | undefined;
  if (!ctx) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Missing verified MCP authentication context.',
      status: 401,
      retryable: false,
    });
  }
  return ctx;
}
