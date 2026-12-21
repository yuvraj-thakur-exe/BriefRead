import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { BriefReadyError } from '@/lib/ai/types';
import { UUIDSchema } from '@/lib/schemas/persistence';

export interface VerifiedSupabaseIdentity {
  id: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
}

const globalForSupabase = globalThis as unknown as {
  __briefreadySupabaseAdmin?: SupabaseClient;
  __briefreadySupabaseAdminKey?: string;
};

function resolveSupabaseConfig(): { url: string; serviceRoleKey: string } | null {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!url || !serviceRoleKey) return null;
  return { url, serviceRoleKey };
}

export function isSupabaseServerConfigured(): boolean {
  return resolveSupabaseConfig() !== null;
}

export function getSupabaseAdminClient(): SupabaseClient {
  const config = resolveSupabaseConfig();
  if (!config) {
    throw new BriefReadyError({
      code: 'PERSISTENCE_UNAVAILABLE',
      message: 'Authentication and workspace persistence are not configured on this server.',
      status: 503,
      retryable: false,
    });
  }

  const cacheKey = `${config.url}::${config.serviceRoleKey.slice(0, 8)}`;
  if (
    globalForSupabase.__briefreadySupabaseAdmin &&
    globalForSupabase.__briefreadySupabaseAdminKey === cacheKey
  ) {
    return globalForSupabase.__briefreadySupabaseAdmin;
  }

  const client = createClient(config.url, config.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  globalForSupabase.__briefreadySupabaseAdmin = client;
  globalForSupabase.__briefreadySupabaseAdminKey = cacheKey;
  return client;
}

function readOptionalString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function verifySupabaseAccessToken(
  token: string,
  clientOverride?: SupabaseClient
): Promise<VerifiedSupabaseIdentity> {
  const trimmed = token.trim();
  if (!trimmed) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Authentication token is required.',
      status: 401,
      retryable: false,
    });
  }

  const supabase = clientOverride ?? getSupabaseAdminClient();

  let sub: string | null = null;
  let email: string | null = null;
  let emailVerified = false;
  let displayName: string | null = null;
  let avatarUrl: string | null = null;

  const authApi = supabase.auth as unknown as {
    getClaims?: (jwt: string) => Promise<{
      data?: { claims?: Record<string, unknown> | null } | null;
      error?: { message?: string } | null;
    }>;
    getUser: (jwt: string) => Promise<{
      data?: {
        user?: {
          id?: string;
          email?: string | null;
          email_confirmed_at?: string | null;
          user_metadata?: Record<string, unknown>;
        } | null;
      } | null;
      error?: { message?: string } | null;
    }>;
  };

  if (typeof authApi.getClaims === 'function') {
    try {
      const { data, error } = await authApi.getClaims(trimmed);
      const claims = data?.claims;
      if (!error && claims && typeof claims === 'object') {
        sub = readOptionalString(claims, 'sub');
        email = readOptionalString(claims, 'email');
        emailVerified = claims.email_verified === true;
        const userMeta = claims.user_metadata;
        if (userMeta && typeof userMeta === 'object' && !Array.isArray(userMeta)) {
          const metaRecord = userMeta as Record<string, unknown>;
          displayName =
            readOptionalString(metaRecord, 'display_name') ??
            readOptionalString(metaRecord, 'full_name') ??
            readOptionalString(metaRecord, 'name');
          avatarUrl = readOptionalString(metaRecord, 'avatar_url');
        }
      }
    } catch {
      // Fall through to getUser only for symmetric/legacy tokens or unavailable getClaims.
    }
  }

  if (!sub) {
    const { data, error } = await authApi.getUser(trimmed);
    const user = data?.user;
    if (error || !user || typeof user.id !== 'string') {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired authentication token.',
        status: 401,
        retryable: false,
      });
    }
    sub = user.id;
    email = typeof user.email === 'string' && user.email.trim() ? user.email.trim() : null;
    emailVerified = Boolean(user.email_confirmed_at);
    if (user.user_metadata && typeof user.user_metadata === 'object') {
      displayName =
        readOptionalString(user.user_metadata, 'display_name') ??
        readOptionalString(user.user_metadata, 'full_name') ??
        readOptionalString(user.user_metadata, 'name');
      avatarUrl = readOptionalString(user.user_metadata, 'avatar_url');
    }
  }

  const parsedSub = UUIDSchema.safeParse(sub);
  if (!parsedSub.success) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Authentication token subject is invalid.',
      status: 401,
      retryable: false,
    });
  }

  return {
    id: parsedSub.data,
    email: email ? email.toLowerCase() : null,
    emailVerified,
    displayName,
    avatarUrl,
  };
}
