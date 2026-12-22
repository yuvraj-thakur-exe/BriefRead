import { createHash } from 'node:crypto';
import { BriefReadyError } from '@/lib/ai/types';
import { logStructured } from '@/lib/logger';
import { getMongoDb, isMongoConfigured, isMongoDuplicateKeyError } from '@/lib/mongodb/client';
import { getSupabaseAdminClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_MEMORY_ENTRIES = 2_000;

export interface StoredIdempotencyRecord {
  scope: string;
  idempotency_key: string;
  request_sha256: string;
  status_code: number;
  response_body: unknown;
  created_at: Date;
  expires_at: Date;
}

const globalForIdem = globalThis as unknown as {
  __briefreadyIdempotencyCache?: Map<string, StoredIdempotencyRecord>;
};

function getMemoryCache(): Map<string, StoredIdempotencyRecord> {
  if (!globalForIdem.__briefreadyIdempotencyCache) {
    globalForIdem.__briefreadyIdempotencyCache = new Map();
  }
  return globalForIdem.__briefreadyIdempotencyCache;
}

function cacheKey(scope: string, key: string): string {
  return `${scope}::${key}`;
}

function pruneMemoryCache(cache: Map<string, StoredIdempotencyRecord>, nowMs: number): void {
  for (const [k, v] of cache.entries()) {
    if (v.expires_at.getTime() <= nowMs) {
      cache.delete(k);
    }
  }
  while (cache.size > MAX_MEMORY_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    cache.delete(oldest);
  }
}

export function computeRequestPayloadHash(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload ?? null), 'utf8').digest('hex');
}

export async function lookupIdempotencyRecord(
  scope: string,
  idempotencyKey: string,
  requestSha256: string
): Promise<{ statusCode: number; body: unknown } | null> {
  const now = new Date();
  let found: StoredIdempotencyRecord | null = null;

  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      const doc = await db.collection<StoredIdempotencyRecord>('idempotency_records').findOne({
        scope,
        idempotency_key: idempotencyKey,
        expires_at: { $gt: now },
      });
      if (doc) found = doc;
    } catch (err) {
      logStructured('warn', 'idempotency_mongo_lookup_failed', {
        scope,
        error_name: err instanceof Error ? err.name : 'unknown',
      });
    }
  }

  if (!found && isSupabaseServerConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      const { data } = await supabase
        .from('idempotency_keys')
        .select('scope, idempotency_key, request_sha256, status_code, response_body, created_at, expires_at')
        .eq('scope', scope)
        .eq('idempotency_key', idempotencyKey)
        .gt('expires_at', now.toISOString())
        .maybeSingle();
      if (data) {
        found = {
          scope: data.scope,
          idempotency_key: data.idempotency_key,
          request_sha256: data.request_sha256,
          status_code: data.status_code,
          response_body: data.response_body,
          created_at: new Date(data.created_at),
          expires_at: new Date(data.expires_at),
        };
      }
    } catch (err) {
      logStructured('warn', 'idempotency_supabase_lookup_failed', {
        scope,
        error_name: err instanceof Error ? err.name : 'unknown',
      });
    }
  }

  if (!found) {
    const cache = getMemoryCache();
    pruneMemoryCache(cache, now.getTime());
    const mem = cache.get(cacheKey(scope, idempotencyKey));
    if (mem && mem.expires_at.getTime() > now.getTime()) {
      found = mem;
    }
  }

  if (!found) return null;

  if (found.request_sha256 !== requestSha256) {
    throw new BriefReadyError({
      code: 'CONFLICT',
      message: 'Idempotency-Key was already used with a different request payload.',
      status: 409,
      retryable: false,
    });
  }

  return { statusCode: found.status_code, body: found.response_body };
}

export async function storeIdempotencyRecord(input: {
  scope: string;
  idempotencyKey: string;
  requestSha256: string;
  statusCode: number;
  responseBody: unknown;
  ttlMs?: number;
}): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (input.ttlMs ?? DEFAULT_TTL_MS));
  const record: StoredIdempotencyRecord = {
    scope: input.scope,
    idempotency_key: input.idempotencyKey,
    request_sha256: input.requestSha256,
    status_code: input.statusCode,
    response_body: input.responseBody,
    created_at: now,
    expires_at: expiresAt,
  };

  const cache = getMemoryCache();
  cache.set(cacheKey(record.scope, record.idempotency_key), record);
  pruneMemoryCache(cache, now.getTime());

  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      await db.collection<StoredIdempotencyRecord>('idempotency_records').insertOne(record);
    } catch (err) {
      if (!isMongoDuplicateKeyError(err)) {
        logStructured('warn', 'idempotency_mongo_store_failed', {
          scope: input.scope,
          error_name: err instanceof Error ? err.name : 'unknown',
        });
      }
    }
  }

  if (isSupabaseServerConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      await supabase.from('idempotency_keys').upsert(
        {
          scope: record.scope,
          idempotency_key: record.idempotency_key,
          request_sha256: record.request_sha256,
          status_code: record.status_code,
          response_body: record.response_body,
          created_at: record.created_at.toISOString(),
          expires_at: record.expires_at.toISOString(),
        },
        { onConflict: 'scope,idempotency_key', ignoreDuplicates: true }
      );
    } catch (err) {
      logStructured('warn', 'idempotency_supabase_store_failed', {
        scope: input.scope,
        error_name: err instanceof Error ? err.name : 'unknown',
      });
    }
  }
}

export function clearMemoryIdempotencyCache(): void {
  getMemoryCache().clear();
}
