import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let initialized = false;

function readSupabaseEnv(): { url: string | null; key: string | null } {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim() || null;
  const key =
    (
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      ''
    ).trim() || null;
  return { url, key };
}

/**
 * True when public Supabase browser credentials are configured in the environment.
 * Static Firebase exports and tests safely return false instead of throwing.
 */
export function isSupabaseBrowserConfigured(): boolean {
  const { url, key } = readSupabaseEnv();
  return Boolean(url && key);
}

/**
 * Returns a singleton browser Supabase client, or `null` when env vars are missing.
 */
export function getBrowserSupabaseClient(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;
  if (initialized) return cachedClient;

  initialized = true;
  const { url, key } = readSupabaseEnv();
  if (!url || !key) {
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}

/**
 * Returns the active Supabase access token for API Authorization headers, or `null`.
 */
export async function getBrowserAccessToken(): Promise<string | null> {
  const client = getBrowserSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session?.access_token) return null;
    return data.session.access_token;
  } catch {
    return null;
  }
}
