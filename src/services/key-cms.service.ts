import { randomUUID } from 'node:crypto';
import { getAllCircuitSnapshots } from '@/lib/ai/circuit-breaker';
import {
  ALL_CMS_POOLS,
  entryFingerprint,
  getKeyTelemetry,
  getPoolPolicy,
  getRotationEvents,
  getVaultRuntimeKeys,
  maskKeyFingerprint,
  recordRotationEvent,
  replaceRotationEventsForHydration,
  resetKeyCooldown,
  resetPoolCooldowns,
  resolveEnvPoolKeys,
  rotatePoolCursor,
  setVaultRuntimeKeys,
  updatePoolPolicy,
  type RuntimeVaultKeyEntry,
} from '@/lib/ai/key-rotator';
import { BriefReadyError } from '@/lib/ai/types';
import {
  authorizeCmsOwnerRequest,
  type CmsOwnerIdentity,
} from '@/lib/auth/cms-auth';
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb/client';
import type {
  CmsDashboardResponse,
  CmsPoolKeyView,
  CmsPoolName,
  CmsPoolProbeResultItem,
  CmsPoolSummary,
  CmsRotationEvent,
  RotationStrategy,
} from '@/lib/schemas/key-cms';
import {
  decryptApiKey,
  encryptApiKey,
  hashApiKeyForDedup,
  isVaultEncryptionConfigured,
  maskSecretSuffix,
} from '@/lib/security/key-vault';
import { getSupabaseAdminClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

interface PersistedKeyRow {
  id: string;
  pool: CmsPoolName;
  slot: number;
  label: string;
  ciphertext: string;
  iv: string;
  auth_tag: string;
  key_version: string;
  key_dedup_hash?: string | null;
  masked_suffix: string;
  fingerprint: string;
  enabled: boolean;
  updated_by: string;
  updated_at: string;
}

const globalForCms = globalThis as unknown as {
  __briefreadyCmsHydratedAtMs?: number;
};

export interface CmsAuthResult {
  authMode: 'token' | 'rbac' | 'unconfigured_readonly';
  mutationsAllowed: boolean;
  actor: string;
}

export function resolveCmsStorageMode(): {
  mode: 'supabase' | 'mongodb' | 'runtime_memory';
  durable: boolean;
} {
  const vaultReady = isVaultEncryptionConfigured();
  if (vaultReady && isSupabaseServerConfigured()) {
    return { mode: 'supabase', durable: true };
  }
  if (vaultReady && isMongoConfigured()) {
    return { mode: 'mongodb', durable: true };
  }
  return { mode: 'runtime_memory', durable: false };
}

export async function authorizeCmsRequest(
  request: Request
): Promise<CmsAuthResult> {
  const owner: CmsOwnerIdentity = await authorizeCmsOwnerRequest(request);
  return {
    authMode: owner.authMode === 'token' ? 'token' : 'rbac',
    mutationsAllowed: true,
    actor: owner.actor,
  };
}

export async function ensureCmsKeysHydrated(force = false): Promise<void> {
  const { mode } = resolveCmsStorageMode();
  if (mode === 'runtime_memory') return;

  const now = Date.now();
  if (!force && globalForCms.__briefreadyCmsHydratedAtMs && now - globalForCms.__briefreadyCmsHydratedAtMs < 15_000) {
    return;
  }

  if (mode === 'supabase') {
    try {
      const supabase = getSupabaseAdminClient();
      const { data: rows } = await supabase
        .from('api_key_pool_entries')
        .select('*')
        .order('slot', { ascending: true });

      const byPool = new Map<CmsPoolName, RuntimeVaultKeyEntry[]>();
      for (const pool of ALL_CMS_POOLS) byPool.set(pool, []);

      for (const raw of (rows ?? []) as PersistedKeyRow[]) {
        try {
          const decrypted = decryptApiKey({
            ciphertext: raw.ciphertext,
            iv: raw.iv,
            authTag: raw.auth_tag,
            keyVersion: raw.key_version,
          });
          const list = byPool.get(raw.pool) ?? [];
          list.push({
            id: raw.id,
            pool: raw.pool,
            slot: raw.slot,
            label: raw.label,
            apiKey: decrypted,
            enabled: raw.enabled,
            source: 'cms',
            updatedAt: raw.updated_at,
          });
          byPool.set(raw.pool, list);
        } catch {
          // Skip undecryptable entry rather than crashing all pools
        }
      }

      for (const pool of ALL_CMS_POOLS) {
        setVaultRuntimeKeys(pool, byPool.get(pool) ?? []);
      }

      const { data: policies } = await supabase.from('api_key_pool_policies').select('*');
      for (const p of policies ?? []) {
        updatePoolPolicy(p.pool as CmsPoolName, {
          target_slots: p.target_slots,
          strategy: p.strategy as RotationStrategy,
          auto_rotate_on_limit: Boolean(p.auto_rotate_on_limit),
          base_cooldown_seconds: p.base_cooldown_seconds,
          max_failures_before_quarantine: p.max_failures_before_quarantine,
          include_env_fallback: Boolean(p.include_env_fallback),
          cursor_index: p.cursor_index ?? 0,
        });
      }

      const { data: persistedEvents } = await supabase
        .from('api_key_rotation_events')
        .select('id, ts, pool, slot, fingerprint, event_type, reason, actor')
        .order('ts', { ascending: false })
        .limit(50);
      if (Array.isArray(persistedEvents) && persistedEvents.length > 0) {
        replaceRotationEventsForHydration(persistedEvents as CmsRotationEvent[]);
      }
      globalForCms.__briefreadyCmsHydratedAtMs = now;
    } catch {
      // Fall through cleanly without exposing secrets
    }
    return;
  }

  if (mode === 'mongodb') {
    try {
      const db = await getMongoDb();
      const rows = await db
        .collection<PersistedKeyRow>('api_key_pool_entries')
        .find({})
        .sort({ slot: 1 })
        .toArray();

      const byPool = new Map<CmsPoolName, RuntimeVaultKeyEntry[]>();
      for (const pool of ALL_CMS_POOLS) byPool.set(pool, []);

      for (const raw of rows) {
        try {
          const decrypted = decryptApiKey({
            ciphertext: raw.ciphertext,
            iv: raw.iv,
            authTag: raw.auth_tag,
            keyVersion: raw.key_version,
          });
          const list = byPool.get(raw.pool) ?? [];
          list.push({
            id: raw.id,
            pool: raw.pool,
            slot: raw.slot,
            label: raw.label,
            apiKey: decrypted,
            enabled: raw.enabled,
            source: 'cms',
            updatedAt: raw.updated_at,
          });
          byPool.set(raw.pool, list);
        } catch {
          // Skip undecryptable entry
        }
      }
      for (const pool of ALL_CMS_POOLS) {
        setVaultRuntimeKeys(pool, byPool.get(pool) ?? []);
      }

      const policyDocs = await db.collection('api_key_pool_policies').find({}).toArray();
      for (const p of policyDocs) {
        updatePoolPolicy(p.pool as CmsPoolName, {
          target_slots: Number(p.target_slots),
          strategy: p.strategy as RotationStrategy,
          auto_rotate_on_limit: Boolean(p.auto_rotate_on_limit),
          base_cooldown_seconds: Number(p.base_cooldown_seconds),
          max_failures_before_quarantine: Number(p.max_failures_before_quarantine),
          include_env_fallback: Boolean(p.include_env_fallback),
          cursor_index: Number(p.cursor_index ?? 0),
        });
      }

      const evDocs = await db
        .collection<CmsRotationEvent>('api_key_rotation_events')
        .find({}, { projection: { _id: 0 } })
        .sort({ ts: -1 })
        .limit(50)
        .toArray();
      if (evDocs.length > 0) {
        replaceRotationEventsForHydration(evDocs);
      }
      globalForCms.__briefreadyCmsHydratedAtMs = now;
    } catch {
      // Non-fatal
    }
  }
}

async function persistRotationEvent(event: CmsRotationEvent): Promise<void> {
  const { mode } = resolveCmsStorageMode();
  if (mode === 'runtime_memory') return;
  try {
    if (mode === 'supabase') {
      const supabase = getSupabaseAdminClient();
      await supabase.from('api_key_rotation_events').insert(event);
      return;
    }
    const db = await getMongoDb();
    await db.collection<CmsRotationEvent>('api_key_rotation_events').insertOne({ ...event });
  } catch {
    // Non-fatal: event remains recorded in memory
  }
}

async function emitAndPersistRotationEvent(
  event: Omit<CmsRotationEvent, 'id' | 'ts'> & { id?: string; ts?: string }
): Promise<CmsRotationEvent> {
  const entry = recordRotationEvent(event);
  await persistRotationEvent(entry);
  return entry;
}

function assertNoDuplicateKeyInPool(
  pool: CmsPoolName,
  candidateApiKey: string,
  excludeSlot?: number,
  excludeKeyId?: string
): void {
  const candidateHash = hashApiKeyForDedup(candidateApiKey);
  const existing = getVaultRuntimeKeys(pool);
  for (const entry of existing) {
    if (excludeSlot !== undefined && entry.slot === excludeSlot) continue;
    if (excludeKeyId !== undefined && entry.id === excludeKeyId) continue;
    if (hashApiKeyForDedup(entry.apiKey) === candidateHash) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: `This API key is already assigned to Slot #${entry.slot} in "${pool}". Use distinct keys for real rotation redundancy.`,
        status: 409,
        retryable: false,
      });
    }
  }
}

async function persistKeyRow(entry: RuntimeVaultKeyEntry, actor: string): Promise<void> {
  const { mode } = resolveCmsStorageMode();
  if (mode === 'runtime_memory') return;

  const encrypted = encryptApiKey(entry.apiKey);
  const fingerprint = entryFingerprint(entry);
  const row: PersistedKeyRow = {
    id: entry.id,
    pool: entry.pool,
    slot: entry.slot,
    label: entry.label,
    ciphertext: encrypted.ciphertext,
    iv: encrypted.iv,
    auth_tag: encrypted.authTag,
    key_version: encrypted.keyVersion,
    key_dedup_hash: hashApiKeyForDedup(entry.apiKey),
    masked_suffix: maskSecretSuffix(entry.apiKey),
    fingerprint,
    enabled: entry.enabled,
    updated_by: actor,
    updated_at: entry.updatedAt,
  };

  if (mode === 'supabase') {
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from('api_key_pool_entries')
      .upsert(row, { onConflict: 'pool,slot' });
    if (error) {
      // Fallback safely if migration 008 (key_dedup_hash) has not yet been applied
      if (String(error.message ?? '').includes('key_dedup_hash')) {
        const legacyRow = { ...row };
        delete legacyRow.key_dedup_hash;
        const retry = await supabase
          .from('api_key_pool_entries')
          .upsert(legacyRow, { onConflict: 'pool,slot' });
        if (!retry.error) return;
      }
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message: 'Failed to persist encrypted API key entry.',
        status: 503,
        retryable: true,
      });
    }
    return;
  }

  const db = await getMongoDb();
  await db.collection<PersistedKeyRow>('api_key_pool_entries').updateOne(
    { pool: entry.pool, slot: entry.slot },
    { $set: row },
    { upsert: true }
  );
}

async function deletePersistedKeyRow(id: string): Promise<void> {
  const { mode } = resolveCmsStorageMode();
  if (mode === 'runtime_memory') return;

  if (mode === 'supabase') {
    const supabase = getSupabaseAdminClient();
    await supabase.from('api_key_pool_entries').delete().eq('id', id);
    return;
  }
  const db = await getMongoDb();
  await db.collection('api_key_pool_entries').deleteOne({ id });
}

async function persistPoolPolicy(pool: CmsPoolName): Promise<void> {
  const { mode } = resolveCmsStorageMode();
  if (mode === 'runtime_memory') return;
  const p = getPoolPolicy(pool);
  const row = {
    pool: p.pool,
    target_slots: p.target_slots,
    strategy: p.strategy,
    auto_rotate_on_limit: p.auto_rotate_on_limit,
    base_cooldown_seconds: p.base_cooldown_seconds,
    max_failures_before_quarantine: p.max_failures_before_quarantine,
    include_env_fallback: p.include_env_fallback,
    cursor_index: p.cursor_index,
    updated_at: new Date().toISOString(),
  };

  if (mode === 'supabase') {
    const supabase = getSupabaseAdminClient();
    await supabase.from('api_key_pool_policies').upsert(row, { onConflict: 'pool' });
    return;
  }
  const db = await getMongoDb();
  await db
    .collection('api_key_pool_policies')
    .updateOne({ pool }, { $set: row }, { upsert: true });
}

function buildPoolSummary(pool: CmsPoolName, nowMs = Date.now()): CmsPoolSummary {
  const policy = getPoolPolicy(pool);
  const cmsEntries = getVaultRuntimeKeys(pool);
  const activeCmsCount = cmsEntries.filter((e) => e.enabled).length;
  const envFallbackActive = activeCmsCount === 0 && policy.include_env_fallback;
  const envEntries: RuntimeVaultKeyEntry[] = envFallbackActive
    ? resolveEnvPoolKeys(pool).map((apiKey, idx) => ({
        id: `env:${pool}:${idx + 1}`,
        pool,
        slot: idx + 1,
        label: `Env Slot #${idx + 1}`,
        apiKey,
        enabled: true,
        source: 'env' as const,
        updatedAt: new Date(nowMs).toISOString(),
      }))
    : [];

  const combined = [...cmsEntries, ...envEntries].sort((a, b) => a.slot - b.slot);
  const enabledList = combined.filter((e) => e.enabled);
  const cursorIdx = enabledList.length > 0 ? policy.cursor_index % enabledList.length : -1;
  const nextId = cursorIdx >= 0 ? enabledList[cursorIdx]?.id : null;

  let healthyCount = 0;
  let coolingCount = 0;
  let degradedCount = 0;
  let pausedCount = 0;
  let totalRequests = 0;
  let totalRateLimitHits = 0;

  const keys: CmsPoolKeyView[] = combined.map((entry) => {
    const fp = entryFingerprint(entry);
    const telemetry = getKeyTelemetry(pool, fp, nowMs);
    const status = !entry.enabled ? 'paused' : telemetry.status;

    if (status === 'paused') pausedCount += 1;
    else if (status === 'healthy') healthyCount += 1;
    else if (status === 'cooling_down') coolingCount += 1;
    else degradedCount += 1;

    totalRequests += telemetry.total_requests;
    totalRateLimitHits += telemetry.rate_limit_hits;

    return {
      id: entry.id,
      pool,
      slot: entry.slot,
      label: entry.label,
      fingerprint: fp,
      masked_suffix: maskSecretSuffix(entry.apiKey),
      source: entry.source,
      enabled: entry.enabled,
      is_next: entry.id === nextId,
      status,
      cooldown_remaining_ms: status === 'paused' ? 0 : telemetry.cooldown_remaining_ms,
      total_requests: telemetry.total_requests,
      success_count: telemetry.success_count,
      rate_limit_hits: telemetry.rate_limit_hits,
      error_count: telemetry.error_count,
      avg_latency_ms: telemetry.avg_latency_ms,
      last_latency_ms: telemetry.last_latency_ms,
      last_error_reason: telemetry.last_error_reason,
      last_used_at: telemetry.last_used_at,
      updated_at: entry.updatedAt || new Date(nowMs).toISOString(),
    };
  });

  const circuits = getAllCircuitSnapshots(nowMs);
  const circuit = circuits.find((c) => c.pool === pool);

  return {
    policy,
    active_count: enabledList.length,
    healthy_count: healthyCount,
    cooling_down_count: coolingCount,
    degraded_count: degradedCount,
    paused_count: pausedCount,
    circuit_state: circuit?.state ?? 'CLOSED',
    consecutive_failures: circuit?.consecutiveFailures ?? 0,
    total_requests: totalRequests,
    total_rate_limit_hits: totalRateLimitHits,
    keys,
  };
}

export async function getCmsDashboard(auth: CmsAuthResult): Promise<CmsDashboardResponse> {
  await ensureCmsKeysHydrated();
  const storage = resolveCmsStorageMode();
  const nowMs = Date.now();

  return {
    storage_mode: storage.mode,
    durable: storage.durable,
    vault_encryption_configured: isVaultEncryptionConfigured(),
    auth_mode: auth.authMode,
    mutations_allowed: auth.mutationsAllowed,
    generated_at: new Date(nowMs).toISOString(),
    pools: ALL_CMS_POOLS.map((pool) => buildPoolSummary(pool, nowMs)),
    events: getRotationEvents(50),
  };
}

export async function addOrReplaceCmsKey(
  input: {
    pool: CmsPoolName;
    slot?: number;
    label: string;
    apiKey: string;
    replaceSlot?: boolean;
    enabled?: boolean;
    verifyBeforeSave?: boolean;
  },
  actor: string
): Promise<CmsPoolSummary> {
  await ensureCmsKeysHydrated();
  const existing = getVaultRuntimeKeys(input.pool);
  const usedSlots = new Set(existing.map((e) => e.slot));

  let targetSlot = input.slot;
  if (!targetSlot) {
    targetSlot = 1;
    while (usedSlots.has(targetSlot) && targetSlot <= 20) targetSlot += 1;
  }

  const slotEntry = existing.find((e) => e.slot === targetSlot);
  if (slotEntry && !input.replaceSlot) {
    throw new BriefReadyError({
      code: 'CONFLICT',
      message: `Slot #${targetSlot} in "${input.pool}" is already occupied. Enable replaceSlot or use Replace Key.`,
      status: 409,
      retryable: false,
    });
  }

  const cleanKey = input.apiKey.trim();
  assertNoDuplicateKeyInPool(input.pool, cleanKey, input.replaceSlot ? targetSlot : undefined);

  if (input.verifyBeforeSave) {
    const probe = await probeCmsApiKey({ pool: input.pool, apiKey: cleanKey }, actor);
    if (!probe.ok) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: `Key verification failed before saving: ${probe.message}`,
        status: 422,
        retryable: false,
      });
    }
  }

  const nowIso = new Date().toISOString();
  const nextEntry: RuntimeVaultKeyEntry = {
    id: slotEntry?.id ?? `ck_${randomUUID().replace(/-/g, '').slice(0, 14)}`,
    pool: input.pool,
    slot: targetSlot,
    label: input.label,
    apiKey: cleanKey,
    enabled: input.enabled ?? true,
    source: 'cms',
    updatedAt: nowIso,
  };

  await persistKeyRow(nextEntry, actor);

  if (slotEntry) {
    resetKeyCooldown(input.pool, entryFingerprint(slotEntry), actor);
  }
  resetKeyCooldown(input.pool, entryFingerprint(nextEntry), actor);

  const updatedList = existing.filter((e) => e.slot !== targetSlot);
  updatedList.push(nextEntry);
  setVaultRuntimeKeys(input.pool, updatedList);

  const fp = entryFingerprint(nextEntry);
  await emitAndPersistRotationEvent({
    pool: input.pool,
    slot: targetSlot,
    fingerprint: fp,
    event_type: slotEntry ? 'key_replaced' : 'key_added',
    reason: slotEntry ? 'Replaced existing slot key' : 'Added new encrypted key slot',
    actor,
  });

  return buildPoolSummary(input.pool);
}

/**
 * Parses newline, comma, semicolon, or whitespace-separated API keys from a bulk paste box,
 * strips quotes/comments, preserves order, and removes in-batch duplicates.
 */
export function parseBulkApiKeysText(rawText: string): { keys: string[]; duplicateCount: number } {
  const tokens = rawText
    .split(/[\r\n,;]+/)
    .map((line) => line.replace(/^#.*$/, '').trim())
    .map((line) => line.replace(/^[A-Za-z0-9_-]+=\s*/, '').replace(/^["']|["']$/g, '').trim())
    .filter((token) => token.length >= 8 && token.length <= 400);

  const seen = new Set<string>();
  const unique: string[] = [];
  let duplicateCount = 0;

  for (const token of tokens) {
    const hash = hashApiKeyForDedup(token);
    if (seen.has(hash)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(hash);
    unique.push(token);
  }

  return { keys: unique, duplicateCount };
}

export async function bulkImportCmsKeys(
  input: {
    pool: CmsPoolName;
    mode: 'fill_empty' | 'replace_pool' | 'append';
    rawKeysText: string;
    labelPrefix?: string;
    verifyBeforeSave?: boolean;
  },
  actor: string
): Promise<{
  pool: CmsPoolSummary;
  imported_count: number;
  skipped_duplicate_count: number;
  replaced_count: number;
}> {
  await ensureCmsKeysHydrated();
  const { keys: parsedKeys, duplicateCount: inBatchDupes } = parseBulkApiKeysText(input.rawKeysText);
  if (parsedKeys.length === 0) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'No valid API keys found (each key must be 8–400 characters).',
      status: 400,
      retryable: false,
    });
  }
  if (parsedKeys.length > 20) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'Bulk import supports up to 20 keys per pool at once.',
      status: 400,
      retryable: false,
    });
  }

  if (input.verifyBeforeSave) {
    const checks = await Promise.all(
      parsedKeys.map((apiKey) => probeCmsApiKey({ pool: input.pool, apiKey }, actor))
    );
    const failedIdx = checks.findIndex((c) => !c.ok);
    if (failedIdx >= 0) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: `Bulk import aborted: key #${failedIdx + 1} failed verification (${checks[failedIdx]?.message}). Existing pool keys were left untouched.`,
        status: 422,
        retryable: false,
      });
    }
  }

  const existing = getVaultRuntimeKeys(input.pool);
  const policy = getPoolPolicy(input.pool);
  const prefix = input.labelPrefix?.trim() || `${policy.label} Key`;
  const nowIso = new Date().toISOString();

  let nextList: RuntimeVaultKeyEntry[] = [];
  let replacedCount = 0;
  let skippedDupes = inBatchDupes;
  let importedCount = 0;

  if (input.mode === 'replace_pool') {
    for (const old of existing) {
      await deletePersistedKeyRow(old.id);
      resetKeyCooldown(input.pool, entryFingerprint(old), actor);
      replacedCount += 1;
    }

    for (let idx = 0; idx < parsedKeys.length; idx += 1) {
      const slot = idx + 1;
      const apiKey = parsedKeys[idx]!;
      const entry: RuntimeVaultKeyEntry = {
        id: `ck_${randomUUID().replace(/-/g, '').slice(0, 14)}`,
        pool: input.pool,
        slot,
        label: `${prefix} #${slot}`,
        apiKey,
        enabled: true,
        source: 'cms',
        updatedAt: nowIso,
      };
      await persistKeyRow(entry, actor);
      resetKeyCooldown(input.pool, entryFingerprint(entry), actor);
      nextList.push(entry);
      importedCount += 1;
    }
  } else {
    nextList = [...existing];
    const existingHashes = new Set(existing.map((e) => hashApiKeyForDedup(e.apiKey)));
    const usedSlots = new Set(existing.map((e) => e.slot));

    for (const apiKey of parsedKeys) {
      const h = hashApiKeyForDedup(apiKey);
      if (existingHashes.has(h)) {
        skippedDupes += 1;
        continue;
      }

      let targetSlot = 1;
      if (input.mode === 'append') {
        targetSlot = existing.reduce((m, e) => Math.max(m, e.slot), 0) + 1;
        while (usedSlots.has(targetSlot)) targetSlot += 1;
      } else {
        while (usedSlots.has(targetSlot)) targetSlot += 1;
      }
      if (targetSlot > 20) break;

      usedSlots.add(targetSlot);
      existingHashes.add(h);

      const entry: RuntimeVaultKeyEntry = {
        id: `ck_${randomUUID().replace(/-/g, '').slice(0, 14)}`,
        pool: input.pool,
        slot: targetSlot,
        label: `${prefix} #${targetSlot}`,
        apiKey,
        enabled: true,
        source: 'cms',
        updatedAt: nowIso,
      };
      await persistKeyRow(entry, actor);
      resetKeyCooldown(input.pool, entryFingerprint(entry), actor);
      nextList.push(entry);
      importedCount += 1;
    }
  }

  setVaultRuntimeKeys(input.pool, nextList);
  updatePoolPolicy(input.pool, {
    cursor_index: 0,
    ...(nextList.length > policy.target_slots ? { target_slots: Math.min(20, nextList.length) } : {}),
  });
  await persistPoolPolicy(input.pool);

  await emitAndPersistRotationEvent({
    pool: input.pool,
    slot: null,
    fingerprint: `${input.pool}:bulk`,
    event_type: 'bulk_imported',
    reason: `mode=${input.mode}, imported=${importedCount}, skipped_dupes=${skippedDupes}`,
    actor,
  });

  return {
    pool: buildPoolSummary(input.pool),
    imported_count: importedCount,
    skipped_duplicate_count: skippedDupes,
    replaced_count: replacedCount,
  };
}

function findEntryById(keyId: string): { pool: CmsPoolName; entry: RuntimeVaultKeyEntry } | null {
  for (const pool of ALL_CMS_POOLS) {
    const found = getVaultRuntimeKeys(pool).find((e) => e.id === keyId);
    if (found) return { pool, entry: found };
  }
  return null;
}

export async function patchCmsKey(
  keyId: string,
  patch:
    | { action: 'replace'; apiKey: string; label?: string; verifyBeforeSave?: boolean }
    | { action: 'toggle'; enabled: boolean }
    | { action: 'reset_cooldown' }
    | { action: 'update'; label?: string; slot?: number },
  actor: string
): Promise<CmsPoolSummary> {
  await ensureCmsKeysHydrated();

  // Support resetting cooldown on read-only env keys without mutating env values
  if (keyId.startsWith('env:') && patch.action === 'reset_cooldown') {
    const parts = keyId.split(':');
    const pool = parts[1] as CmsPoolName;
    const slotNum = Number(parts[2] ?? '1');
    const envKeys = resolveEnvPoolKeys(pool);
    const keyVal = envKeys[slotNum - 1];
    if (!keyVal) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Environment key slot not found.',
        status: 404,
        retryable: false,
      });
    }
    resetKeyCooldown(pool, maskKeyFingerprint(pool, slotNum - 1, keyVal), actor);
    return buildPoolSummary(pool);
  }

  const found = findEntryById(keyId);
  if (!found) {
    throw new BriefReadyError({
      code: 'NOT_FOUND',
      message: 'CMS API key entry not found (env-backed keys are read-only; add a CMS slot to override).',
      status: 404,
      retryable: false,
    });
  }

  const { pool, entry } = found;
  const list = getVaultRuntimeKeys(pool).filter((e) => e.id !== keyId);

  if (patch.action === 'reset_cooldown') {
    resetKeyCooldown(pool, maskKeyFingerprint(pool, entry.slot - 1, entry.apiKey), actor);
    return buildPoolSummary(pool);
  }

  const nextEntry: RuntimeVaultKeyEntry = {
    ...entry,
    updatedAt: new Date().toISOString(),
  };

  if (patch.action === 'replace') {
    const cleanKey = patch.apiKey.trim();
    assertNoDuplicateKeyInPool(pool, cleanKey, entry.slot, entry.id);
    if (patch.verifyBeforeSave) {
      const probe = await probeCmsApiKey({ pool, apiKey: cleanKey }, actor);
      if (!probe.ok) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: `Replacement aborted: ${probe.message}`,
          status: 422,
          retryable: false,
        });
      }
    }
    resetKeyCooldown(pool, entryFingerprint(entry), actor);
    nextEntry.apiKey = cleanKey;
    if (patch.label) nextEntry.label = patch.label;
    nextEntry.enabled = true;
    resetKeyCooldown(pool, entryFingerprint(nextEntry), actor);
    await emitAndPersistRotationEvent({
      pool,
      slot: nextEntry.slot,
      fingerprint: entryFingerprint(nextEntry),
      event_type: 'key_replaced',
      reason: 'Key rotated/replaced via CMS',
      actor,
    });
  } else if (patch.action === 'toggle') {
    nextEntry.enabled = patch.enabled;
    await emitAndPersistRotationEvent({
      pool,
      slot: nextEntry.slot,
      fingerprint: entryFingerprint(nextEntry),
      event_type: patch.enabled ? 'key_resumed' : 'key_paused',
      actor,
    });
  } else if (patch.action === 'update') {
    if (patch.label) nextEntry.label = patch.label;
    if (patch.slot && patch.slot !== entry.slot) {
      if (list.some((e) => e.slot === patch.slot)) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: `Slot #${patch.slot} is already occupied in "${pool}".`,
          status: 409,
          retryable: false,
        });
      }
      resetKeyCooldown(pool, entryFingerprint(entry), actor);
      nextEntry.slot = patch.slot;
    }
  }

  await persistKeyRow(nextEntry, actor);
  list.push(nextEntry);
  setVaultRuntimeKeys(pool, list);
  return buildPoolSummary(pool);
}

export async function deleteCmsKey(keyId: string, actor: string): Promise<CmsPoolSummary> {
  await ensureCmsKeysHydrated();
  const found = findEntryById(keyId);
  if (!found) {
    throw new BriefReadyError({
      code: 'NOT_FOUND',
      message: 'CMS API key entry not found.',
      status: 404,
      retryable: false,
    });
  }
  await deletePersistedKeyRow(keyId);
  const remaining = getVaultRuntimeKeys(found.pool).filter((e) => e.id !== keyId);
  setVaultRuntimeKeys(found.pool, remaining);
  await emitAndPersistRotationEvent({
    pool: found.pool,
    slot: found.entry.slot,
    fingerprint: entryFingerprint(found.entry),
    event_type: 'key_removed',
    actor,
  });
  return buildPoolSummary(found.pool);
}

export async function probeCmsPool(
  pool: CmsPoolName,
  actor: string
): Promise<{ pool: CmsPoolName; results: CmsPoolProbeResultItem[]; healthy_count: number; total_count: number }> {
  await ensureCmsKeysHydrated();
  const summary = buildPoolSummary(pool);
  const probes = await Promise.all(
    summary.keys.map(async (k): Promise<CmsPoolProbeResultItem> => {
      const res = await probeCmsApiKey({ keyId: k.id, pool }, actor);
      return {
        key_id: k.id,
        slot: k.slot,
        label: k.label,
        fingerprint: k.fingerprint,
        ok: res.ok,
        status_code: res.status_code,
        latency_ms: res.latency_ms,
        message: res.message,
      };
    })
  );
  return {
    pool,
    results: probes,
    healthy_count: probes.filter((p) => p.ok).length,
    total_count: probes.length,
  };
}

export async function handlePoolRotationAction(
  input: {
    action: 'rotate_next' | 'reset_all_cooldowns' | 'update_policy';
    pool: CmsPoolName;
    policy?: Partial<{
      target_slots: number;
      strategy: RotationStrategy;
      auto_rotate_on_limit: boolean;
      base_cooldown_seconds: number;
      max_failures_before_quarantine: number;
      include_env_fallback: boolean;
    }>;
  },
  actor: string
): Promise<CmsPoolSummary> {
  await ensureCmsKeysHydrated();
  if (input.action === 'rotate_next') {
    rotatePoolCursor(input.pool, actor);
    await persistPoolPolicy(input.pool);
  } else if (input.action === 'reset_all_cooldowns') {
    resetPoolCooldowns(input.pool, actor);
  } else if (input.action === 'update_policy' && input.policy) {
    updatePoolPolicy(input.pool, input.policy);
    await persistPoolPolicy(input.pool);
    await emitAndPersistRotationEvent({
      pool: input.pool,
      slot: null,
      fingerprint: `${input.pool}:policy`,
      event_type: 'policy_updated',
      reason: `Strategy=${input.policy.strategy ?? 'unchanged'}, slots=${input.policy.target_slots ?? 'unchanged'}`,
      actor,
    });
  }
  return buildPoolSummary(input.pool);
}

export async function probeCmsApiKey(
  input: { keyId?: string; pool?: CmsPoolName; apiKey?: string },
  actor: string
): Promise<{ ok: boolean; status_code: number; latency_ms: number; message: string; fingerprint: string }> {
  await ensureCmsKeysHydrated();

  let targetPool: CmsPoolName = input.pool ?? 'extraction';
  let secret = input.apiKey?.trim() ?? '';
  let slotNum = 1;

  if (input.keyId) {
    if (input.keyId.startsWith('env:')) {
      const parts = input.keyId.split(':');
      targetPool = parts[1] as CmsPoolName;
      slotNum = Number(parts[2] ?? '1');
      secret = resolveEnvPoolKeys(targetPool)[slotNum - 1] ?? '';
    } else {
      const found = findEntryById(input.keyId);
      if (!found) {
        throw new BriefReadyError({
          code: 'NOT_FOUND',
          message: 'Key entry not found for testing.',
          status: 404,
          retryable: false,
        });
      }
      targetPool = found.pool;
      slotNum = found.entry.slot;
      secret = found.entry.apiKey;
    }
  }

  if (!secret) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'No API key found to test.',
      status: 400,
      retryable: false,
    });
  }

  const fingerprint = maskKeyFingerprint(targetPool, slotNum - 1, secret);
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);

  try {
    let url = 'https://generativelanguage.googleapis.com/v1beta/models';
    const headers: Record<string, string> = {};

    if (targetPool === 'openrouter') {
      url = 'https://openrouter.ai/api/v1/models';
      headers.Authorization = `Bearer ${secret}`;
    } else if (targetPool === 'groq') {
      url = 'https://api.groq.com/openai/v1/models';
      headers.Authorization = `Bearer ${secret}`;
    } else {
      headers['x-goog-api-key'] = secret;
    }

    const res = await fetch(url, { method: 'GET', headers, signal: controller.signal });
    const latencyMs = Math.max(1, Date.now() - started);
    const ok = res.ok;
    const message = ok
      ? `Key responded HTTP ${res.status} (${latencyMs}ms).`
      : res.status === 429
        ? `Rate limited (HTTP 429). Consider rotating or replacing this slot.`
        : res.status === 401 || res.status === 403
          ? `Rejected (HTTP ${res.status}). Check key validity or permissions.`
          : `Provider returned HTTP ${res.status}.`;

    await emitAndPersistRotationEvent({
      pool: targetPool,
      slot: slotNum,
      fingerprint,
      event_type: ok ? 'test_ok' : 'test_failed',
      reason: `HTTP ${res.status} (${latencyMs}ms)`,
      actor,
    });

    return { ok, status_code: res.status, latency_ms: latencyMs, message, fingerprint };
  } catch {
    const latencyMs = Math.max(1, Date.now() - started);
    await emitAndPersistRotationEvent({
      pool: targetPool,
      slot: slotNum,
      fingerprint,
      event_type: 'test_failed',
      reason: 'Timeout or network error',
      actor,
    });
    return {
      ok: false,
      status_code: 504,
      latency_ms: latencyMs,
      message: 'Provider probe timed out or could not be reached.',
      fingerprint,
    };
  } finally {
    clearTimeout(timer);
  }
}
