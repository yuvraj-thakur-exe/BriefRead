import { createHash } from 'node:crypto';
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

  // Full SHA-256 hash avoids JWT header prefix collisions (all JWTs share `eyJhbGci...`).
  const cacheKey = createHash('sha256')
    .update(`${config.url}::${config.serviceRoleKey}`, 'utf8')
    .digest('hex');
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

/**
 * Lightweight Supabase readiness check. Never leaks URLs, keys, or raw error details.
 */
export async function pingSupabase(
  timeoutMs = 2_000
): Promise<{ ok: boolean; latency_ms: number }> {
  if (!isSupabaseServerConfigured()) return { ok: false, latency_ms: 0 };
  const started = Date.now();
  try {
    const client = getSupabaseAdminClient();
    const { error } = await Promise.race([
      client.from('profiles').select('id', { head: true, count: 'exact' }).limit(1),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('SUPABASE_PING_TIMEOUT')), timeoutMs)
      ),
    ]);
    return { ok: !error, latency_ms: Math.max(0, Date.now() - started) };
  } catch {
    return { ok: false, latency_ms: Math.max(0, Date.now() - started) };
  }
}
