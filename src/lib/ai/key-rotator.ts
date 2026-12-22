import { randomUUID } from 'node:crypto';
import { logStructured } from '@/lib/logger';
import { getUpstashRedisClient } from '@/lib/rate-limit';
import {
  canAttemptCircuit,
  recordCircuitFailure,
  recordCircuitSuccess,
  type CircuitPoolName,
} from '@/lib/ai/circuit-breaker';
import { BriefReadyError } from '@/lib/ai/types';
import type {
  CmsPoolName,
  CmsPoolPolicy,
  CmsRotationEvent,
  RotationStrategy,
} from '@/lib/schemas/key-cms';

export type KeyPoolName = CircuitPoolName;
export type AnyKeyPoolName = CmsPoolName;
export type KeyHealthStatus = 'healthy' | 'cooling_down' | 'degraded';

export interface RuntimeVaultKeyEntry {
  id: string;
  pool: CmsPoolName;
  slot: number;
  label: string;
  apiKey: string;
  enabled: boolean;
  source: 'cms' | 'env';
  updatedAt: string;
}

export interface RotatedKeyLease {
  pool: CmsPoolName;
  id: string;
  slot: number;
  label: string;
  fingerprint: string;
  apiKey: string;
  index: number;
  source: 'cms' | 'env';
  startedAtMs: number;
}

export interface KeyPoolStatusSummary {
  pool: KeyPoolName;
  configured_count: number;
  healthy_count: number;
  cooling_down_count: number;
  degraded_count: number;
  fingerprints: Array<{
    fingerprint: string;
    status: KeyHealthStatus;
    cooldown_remaining_ms: number;
  }>;
}

export interface KeyTelemetrySnapshot {
  status: KeyHealthStatus;
  cooldown_remaining_ms: number;
  total_requests: number;
  success_count: number;
  rate_limit_hits: number;
  error_count: number;
  avg_latency_ms: number;
  last_latency_ms: number | null;
  last_error_reason: string | null;
  last_used_at: string | null;
}

interface InternalKeyState {
  status: KeyHealthStatus;
  failureCount: number;
  cooldownUntilMs: number;
  lastUsedAtMs: number;
  totalRequests: number;
  successCount: number;
  rateLimitHits: number;
  errorCount: number;
  latencySamplesSumMs: number;
  latencySamplesCount: number;
  lastLatencyMs: number | null;
  lastErrorReason: string | null;
}

export const POOL_DEFAULTS: Record<
  CmsPoolName,
  { label: string; description: string; targetSlots: number; strategy: RotationStrategy }
> = {
  decision: {
    label: 'Decision Making Model',
    description: '3 rotating API keys dedicated to Gemini Decision 2 intake, claim entailment, and boundary checks.',
    targetSlots: 3,
    strategy: 'round_robin',
  },
  extraction: {
    label: 'Primary LLM (Extraction)',
    description: '5 rotating API keys for structured brief extraction, change-orders, and Universal V2/V2.1.',
    targetSlots: 5,
    strategy: 'round_robin',
  },
  prompt_gen: {
    label: 'Blueprint & Prompt LLM',
    description: '5 rotating API keys for 30-section implementation prompts and 17-file IDE Blueprint packs.',
    targetSlots: 5,
    strategy: 'round_robin',
  },
  openrouter: {
    label: 'OpenRouter Fallback Pool',
    description: 'Optional fallback rotating keys for OpenRouter text models.',
    targetSlots: 2,
    strategy: 'round_robin',
  },
  groq: {
    label: 'Groq Fallback Pool',
    description: 'Optional fallback rotating keys for Groq fast-inference models.',
    targetSlots: 2,
    strategy: 'round_robin',
  },
};

export const ALL_CMS_POOLS: readonly CmsPoolName[] = [
  'decision',
  'extraction',
  'prompt_gen',
  'openrouter',
  'groq',
];

const BACKOFF_MULTIPLIERS = [1, 2, 6, 10];
const DEGRADED_QUARANTINE_MS = 15 * 60_000;
const MAX_ROTATION_EVENTS = 120;

const globalForKeys = globalThis as unknown as {
  __briefreadyKeyStates?: Map<string, InternalKeyState>;
  __briefreadyVaultKeys?: Map<CmsPoolName, RuntimeVaultKeyEntry[]>;
  __briefreadyPoolPolicies?: Map<CmsPoolName, CmsPoolPolicy>;
  __briefreadyRotationEvents?: CmsRotationEvent[];
};

function getKeyStates(): Map<string, InternalKeyState> {
  if (!globalForKeys.__briefreadyKeyStates) {
    globalForKeys.__briefreadyKeyStates = new Map();
  }
  return globalForKeys.__briefreadyKeyStates;
}

function getVaultMap(): Map<CmsPoolName, RuntimeVaultKeyEntry[]> {
  if (!globalForKeys.__briefreadyVaultKeys) {
    globalForKeys.__briefreadyVaultKeys = new Map();
  }
  return globalForKeys.__briefreadyVaultKeys;
}

function getPolicyMap(): Map<CmsPoolName, CmsPoolPolicy> {
  if (!globalForKeys.__briefreadyPoolPolicies) {
    globalForKeys.__briefreadyPoolPolicies = new Map();
  }
  return globalForKeys.__briefreadyPoolPolicies;
}

function getEventLog(): CmsRotationEvent[] {
  if (!globalForKeys.__briefreadyRotationEvents) {
    globalForKeys.__briefreadyRotationEvents = [];
  }
  return globalForKeys.__briefreadyRotationEvents;
}

export function resetKeyRotatorForTests(): void {
  getKeyStates().clear();
  getVaultMap().clear();
  getPolicyMap().clear();
  getEventLog().length = 0;
}

export function getPoolPolicy(pool: CmsPoolName): CmsPoolPolicy {
  const map = getPolicyMap();
  let policy = map.get(pool);
  if (!policy) {
    const def = POOL_DEFAULTS[pool];
    policy = {
      pool,
      label: def.label,
      description: def.description,
      target_slots: def.targetSlots,
      strategy: def.strategy,
      auto_rotate_on_limit: true,
      base_cooldown_seconds: 30,
      max_failures_before_quarantine: 3,
      include_env_fallback: true,
      cursor_index: 0,
    };
    map.set(pool, policy);
  }
  return { ...policy };
}

export function updatePoolPolicy(
  pool: CmsPoolName,
  patch: Partial<
    Pick<
      CmsPoolPolicy,
      | 'target_slots'
      | 'strategy'
      | 'auto_rotate_on_limit'
      | 'base_cooldown_seconds'
      | 'max_failures_before_quarantine'
      | 'include_env_fallback'
      | 'cursor_index'
    >
  >
): CmsPoolPolicy {
  const current = getPoolPolicy(pool);
  const next: CmsPoolPolicy = {
    ...current,
    ...(patch.target_slots !== undefined ? { target_slots: patch.target_slots } : {}),
    ...(patch.strategy !== undefined ? { strategy: patch.strategy } : {}),
    ...(patch.auto_rotate_on_limit !== undefined
      ? { auto_rotate_on_limit: patch.auto_rotate_on_limit }
      : {}),
    ...(patch.base_cooldown_seconds !== undefined
      ? { base_cooldown_seconds: patch.base_cooldown_seconds }
      : {}),
    ...(patch.max_failures_before_quarantine !== undefined
      ? { max_failures_before_quarantine: patch.max_failures_before_quarantine }
      : {}),
    ...(patch.include_env_fallback !== undefined
      ? { include_env_fallback: patch.include_env_fallback }
      : {}),
    ...(patch.cursor_index !== undefined ? { cursor_index: Math.max(0, patch.cursor_index) } : {}),
  };
  getPolicyMap().set(pool, next);
  return { ...next };
}

export function setVaultRuntimeKeys(pool: CmsPoolName, entries: RuntimeVaultKeyEntry[]): void {
  const sorted = [...entries].sort((a, b) => a.slot - b.slot);
  getVaultMap().set(pool, sorted);
}

export function getVaultRuntimeKeys(pool: CmsPoolName): RuntimeVaultKeyEntry[] {
  return [...(getVaultMap().get(pool) ?? [])];
}

export function recordRotationEvent(
  event: Omit<CmsRotationEvent, 'id' | 'ts'> & { id?: string; ts?: string }
): CmsRotationEvent {
  const entry: CmsRotationEvent = {
    id: event.id ?? `rot_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
    ts: event.ts ?? new Date().toISOString(),
    pool: event.pool,
    slot: event.slot,
    fingerprint: event.fingerprint,
    event_type: event.event_type,
    ...(event.reason ? { reason: event.reason } : {}),
    actor: event.actor,
  };
  const log = getEventLog();
  log.unshift(entry);
  if (log.length > MAX_ROTATION_EVENTS) {
    log.length = MAX_ROTATION_EVENTS;
  }
  return entry;
}

export function replaceRotationEventsForHydration(events: CmsRotationEvent[]): void {
  const log = getEventLog();
  log.length = 0;
  log.push(...events.slice(0, MAX_ROTATION_EVENTS));
}

export function getRotationEvents(limit = 50): CmsRotationEvent[] {
  return getEventLog().slice(0, Math.max(1, Math.min(limit, MAX_ROTATION_EVENTS)));
}

function splitKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      keys.push(trimmed);
    }
  }
  return keys;
}

export function resolveEnvPoolKeys(pool: CmsPoolName): string[] {
  if (pool === 'openrouter') {
    const dedicated = splitKeys(process.env.OPENROUTER_API_KEYS);
    return dedicated.length > 0 ? dedicated : splitKeys(process.env.OPENROUTER_API_KEY);
  }
  if (pool === 'groq') {
    const dedicated = splitKeys(process.env.GROQ_API_KEYS);
    return dedicated.length > 0 ? dedicated : splitKeys(process.env.GROQ_API_KEY);
  }

  const poolEnv =
    pool === 'decision'
      ? process.env.DECISION_API_KEYS
      : pool === 'extraction'
        ? process.env.EXTRACTION_API_KEYS
        : process.env.PROMPT_GEN_API_KEYS;

  const dedicated = splitKeys(poolEnv);
  if (dedicated.length > 0) return dedicated;

  const shared = splitKeys(process.env.GEMINI_API_KEYS);
  if (shared.length > 0) return shared;

  return splitKeys(process.env.GEMINI_API_KEY);
}

/**
 * Resolves ordered active key entries for any pool:
 * - Active CMS-managed keys take priority (in slot order).
 * - When `include_env_fallback` is true (default) and no active CMS keys exist,
 *   falls back seamlessly to env-configured keys.
 */
export function resolvePoolEntries(pool: CmsPoolName): RuntimeVaultKeyEntry[] {
  const policy = getPoolPolicy(pool);
  const cmsActive = getVaultRuntimeKeys(pool).filter((e) => e.enabled && e.apiKey.trim().length > 0);
  if (cmsActive.length > 0) return cmsActive;
  if (!policy.include_env_fallback) return [];

  return resolveEnvPoolKeys(pool).map((apiKey, idx) => ({
    id: `env:${pool}:${idx + 1}`,
    pool,
    slot: idx + 1,
    label: `Env Slot #${idx + 1}`,
    apiKey,
    enabled: true,
    source: 'env' as const,
    updatedAt: '',
  }));
}

export function resolvePoolKeys(pool: CmsPoolName): string[] {
  return resolvePoolEntries(pool).map((e) => e.apiKey);
}

export function maskKeyFingerprint(pool: CmsPoolName, slotIndexZeroBased: number, apiKey: string): string {
  const suffix = apiKey.length >= 4 ? apiKey.slice(-4) : 'xxxx';
  return `${pool}:key_#${slotIndexZeroBased + 1}_...${suffix}`;
}

export function entryFingerprint(entry: Pick<RuntimeVaultKeyEntry, 'pool' | 'slot' | 'apiKey'>): string {
  return maskKeyFingerprint(entry.pool, Math.max(0, entry.slot - 1), entry.apiKey);
}

function stateKey(pool: CmsPoolName, fingerprint: string): string {
  return `${pool}::${fingerprint}`;
}

function getOrInitState(pool: CmsPoolName, fingerprint: string): InternalKeyState {
  const map = getKeyStates();
  const k = stateKey(pool, fingerprint);
  let rec = map.get(k);
  if (!rec) {
    rec = {
      status: 'healthy',
      failureCount: 0,
      cooldownUntilMs: 0,
      lastUsedAtMs: 0,
      totalRequests: 0,
      successCount: 0,
      rateLimitHits: 0,
      errorCount: 0,
      latencySamplesSumMs: 0,
      latencySamplesCount: 0,
      lastLatencyMs: null,
      lastErrorReason: null,
    };
    map.set(k, rec);
  }
  return rec;
}

export function getKeyTelemetry(
  pool: CmsPoolName,
  fingerprint: string,
  nowMs = Date.now()
): KeyTelemetrySnapshot {
  const st = getOrInitState(pool, fingerprint);
  if (st.status !== 'healthy' && nowMs >= st.cooldownUntilMs) {
    st.status = 'healthy';
    st.cooldownUntilMs = 0;
  }
  return {
    status: st.status,
    cooldown_remaining_ms:
      st.status === 'healthy' ? 0 : Math.max(0, st.cooldownUntilMs - nowMs),
    total_requests: st.totalRequests,
    success_count: st.successCount,
    rate_limit_hits: st.rateLimitHits,
    error_count: st.errorCount,
    avg_latency_ms:
      st.latencySamplesCount > 0
        ? Math.round(st.latencySamplesSumMs / st.latencySamplesCount)
        : 0,
    last_latency_ms: st.lastLatencyMs,
    last_error_reason: st.lastErrorReason,
    last_used_at: st.lastUsedAtMs > 0 ? new Date(st.lastUsedAtMs).toISOString() : null,
  };
}

export function resetKeyCooldown(pool: CmsPoolName, fingerprint: string, actor = 'cms_admin'): void {
  const st = getOrInitState(pool, fingerprint);
  st.status = 'healthy';
  st.failureCount = 0;
  st.cooldownUntilMs = 0;
  st.lastErrorReason = null;
  recordRotationEvent({
    pool,
    slot: null,
    fingerprint,
    event_type: 'cooldown_reset',
    actor,
  });
}

export function resetPoolCooldowns(pool: CmsPoolName, actor = 'cms_admin'): number {
  const entries = resolvePoolEntries(pool);
  let count = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const e = entries[i]!;
    const fp = maskKeyFingerprint(pool, e.slot - 1, e.apiKey);
    const st = getOrInitState(pool, fp);
    if (st.status !== 'healthy' || st.failureCount > 0) {
      st.status = 'healthy';
      st.failureCount = 0;
      st.cooldownUntilMs = 0;
      st.lastErrorReason = null;
      count += 1;
    }
  }
  recordRotationEvent({
    pool,
    slot: null,
    fingerprint: `${pool}:all`,
    event_type: 'cooldown_reset',
    reason: `Reset ${count} key(s)`,
    actor,
  });
  return count;
}

export function rotatePoolCursor(pool: CmsPoolName, actor = 'cms_admin'): CmsPoolPolicy {
  const entries = resolvePoolEntries(pool);
  const current = getPoolPolicy(pool);
  const nextCursor = entries.length > 0 ? (current.cursor_index + 1) % entries.length : 0;
  const updated = updatePoolPolicy(pool, { cursor_index: nextCursor });
  const target = entries[nextCursor];
  recordRotationEvent({
    pool,
    slot: target ? target.slot : null,
    fingerprint: target ? maskKeyFingerprint(pool, target.slot - 1, target.apiKey) : `${pool}:none`,
    event_type: 'key_rotated',
    reason: 'Manual rotation cursor advance',
    actor,
  });
  return updated;
}

function computeJitteredMs(baseMs: number, jitterRatio = 0.2): number {
  const factor = 1 + (Math.random() * 2 - 1) * jitterRatio;
  return Math.max(1000, Math.round(baseMs * factor));
}

async function isRedisKeyInCooldown(pool: CmsPoolName, fingerprint: string): Promise<boolean> {
  if (pool === 'openrouter' || pool === 'groq') return false;
  const redis = getUpstashRedisClient();
  if (!redis) return false;
  try {
    const val = await Promise.race([
      redis.get<string>(`ai:key_cooldown:${pool}:${fingerprint}`),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 600)),
    ]);
    return Boolean(val);
  } catch {
    return false;
  }
}

async function setRedisKeyCooldown(
  pool: CmsPoolName,
  fingerprint: string,
  ttlSeconds: number
): Promise<void> {
  if (pool === 'openrouter' || pool === 'groq') return;
  const redis = getUpstashRedisClient();
  if (!redis) return;
  try {
    await Promise.race([
      redis.set(`ai:key_cooldown:${pool}:${fingerprint}`, '1', {
        ex: Math.max(1, Math.ceil(ttlSeconds)),
      }),
      new Promise<void>((resolve) => setTimeout(() => resolve(), 600)),
    ]);
  } catch {
    // Non-fatal
  }
}

export async function acquireHealthyKey(
  pool: CmsPoolName,
  excludeFingerprints: Set<string> = new Set(),
  nowMs = Date.now()
): Promise<RotatedKeyLease | null> {
  const entries = resolvePoolEntries(pool);
  if (entries.length === 0) return null;

  const policy = getPoolPolicy(pool);
  const candidates: Array<{
    index: number;
    entry: RuntimeVaultKeyEntry;
    fingerprint: string;
    state: InternalKeyState;
  }> = [];

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i]!;
    // Always derive fingerprint from entry.slot (NOT array index) so pausing/deleting
    // Slot #1 never shifts cooldown or telemetry keys for Slots #2..#5!
    const fingerprint = entryFingerprint(entry);
    if (excludeFingerprints.has(fingerprint)) continue;

    const st = getOrInitState(pool, fingerprint);
    if (st.status !== 'healthy' && nowMs >= st.cooldownUntilMs) {
      st.status = 'healthy';
      st.cooldownUntilMs = 0;
    }

    if (st.status === 'healthy') {
      const redisBlocked = await isRedisKeyInCooldown(pool, fingerprint);
      if (!redisBlocked) {
        candidates.push({ index: i, entry, fingerprint, state: st });
      }
    }
  }

  if (candidates.length === 0) return null;

  let chosen = candidates[0]!;
  if (policy.strategy === 'round_robin') {
    const cursor = policy.cursor_index % entries.length;
    const ordered = [...candidates].sort((a, b) => {
      const da = (a.index - cursor + entries.length) % entries.length;
      const db = (b.index - cursor + entries.length) % entries.length;
      return da - db;
    });
    chosen = ordered[0]!;
    updatePoolPolicy(pool, { cursor_index: (chosen.index + 1) % entries.length });
  } else if (policy.strategy === 'least_errors') {
    candidates.sort(
      (a, b) =>
        a.state.errorCount + a.state.rateLimitHits - (b.state.errorCount + b.state.rateLimitHits) ||
        a.state.lastUsedAtMs - b.state.lastUsedAtMs ||
        a.index - b.index
    );
    chosen = candidates[0]!;
  } else {
    candidates.sort((a, b) => a.state.lastUsedAtMs - b.state.lastUsedAtMs || a.index - b.index);
    chosen = candidates[0]!;
  }

  chosen.state.lastUsedAtMs = nowMs;
  chosen.state.totalRequests += 1;

  return {
    pool,
    id: chosen.entry.id,
    slot: chosen.entry.slot,
    label: chosen.entry.label,
    fingerprint: chosen.fingerprint,
    apiKey: chosen.entry.apiKey,
    index: chosen.index,
    source: chosen.entry.source,
    startedAtMs: nowMs,
  };
}

export async function reportKeySuccess(lease: RotatedKeyLease, nowMs = Date.now()): Promise<void> {
  const st = getOrInitState(lease.pool, lease.fingerprint);
  st.status = 'healthy';
  st.failureCount = 0;
  st.cooldownUntilMs = 0;
  st.successCount += 1;
  st.lastErrorReason = null;
  const elapsed = Math.max(1, nowMs - lease.startedAtMs);
  st.lastLatencyMs = elapsed;
  st.latencySamplesSumMs += elapsed;
  st.latencySamplesCount += 1;
  if (lease.pool === 'decision' || lease.pool === 'extraction' || lease.pool === 'prompt_gen') {
    recordCircuitSuccess(lease.pool);
  }
}

export async function reportKeyFailure(
  lease: RotatedKeyLease,
  reason: 'rate_limit' | 'unavailable' | 'timeout' | 'auth_rejected',
  nowMs = Date.now(),
  retryAfterMsOverride?: number
): Promise<void> {
  const st = getOrInitState(lease.pool, lease.fingerprint);
  const policy = getPoolPolicy(lease.pool);
  st.failureCount += 1;
  st.lastErrorReason = reason;
  if (reason === 'rate_limit') st.rateLimitHits += 1;
  else st.errorCount += 1;

  if (reason === 'auth_rejected' || st.failureCount >= Math.max(3, policy.max_failures_before_quarantine + 2)) {
    st.status = 'degraded';
    st.cooldownUntilMs = nowMs + DEGRADED_QUARANTINE_MS;
    await setRedisKeyCooldown(lease.pool, lease.fingerprint, DEGRADED_QUARANTINE_MS / 1000);
    recordRotationEvent({
      pool: lease.pool,
      slot: lease.slot,
      fingerprint: lease.fingerprint,
      event_type: 'key_degraded',
      reason,
      actor: 'rotator',
    });
    logStructured('warn', 'ai_key_degraded', {
      pool: lease.pool,
      fingerprint: lease.fingerprint,
      reason,
    });
    return;
  }

  const poolSize = resolvePoolKeys(lease.pool).length;
  const multiplier =
    BACKOFF_MULTIPLIERS[Math.min(st.failureCount - 1, BACKOFF_MULTIPLIERS.length - 1)] ?? 1;
  const baseMs = Math.max(5_000, policy.base_cooldown_seconds * 1000);
  const computedMs =
    retryAfterMsOverride !== undefined && Number.isFinite(retryAfterMsOverride) && retryAfterMsOverride >= 1_000
      ? Math.min(retryAfterMsOverride, 300_000)
      : computeJitteredMs(baseMs * multiplier);
  const cooldownMs = poolSize <= 1 ? 300 : computedMs;
  st.status = 'cooling_down';
  st.cooldownUntilMs = nowMs + cooldownMs;
  if (poolSize > 1) {
    await setRedisKeyCooldown(lease.pool, lease.fingerprint, cooldownMs / 1000);
  }
  if (lease.pool === 'decision' || lease.pool === 'extraction' || lease.pool === 'prompt_gen') {
    recordCircuitFailure(lease.pool, { nowMs });
  }

  recordRotationEvent({
    pool: lease.pool,
    slot: lease.slot,
    fingerprint: lease.fingerprint,
    event_type: reason === 'rate_limit' ? 'rate_limit_hit' : 'key_rotated',
    reason: `${reason} (cooldown ${Math.round(cooldownMs / 1000)}s)`,
    actor: 'rotator',
  });

  logStructured('warn', 'ai_key_cooling_down', {
    pool: lease.pool,
    fingerprint: lease.fingerprint,
    reason,
    cooldown_ms: cooldownMs,
    pool_size: poolSize,
  });
}

export function classifyKeyFailureReason(
  error: unknown
): 'rate_limit' | 'unavailable' | 'timeout' | 'auth_rejected' | null {
  if (error instanceof BriefReadyError) {
    if (error.code === 'RATE_LIMITED' || error.status === 429) return 'rate_limit';
    if (error.code === 'AI_PROVIDER_TIMEOUT' || error.status === 504) return 'timeout';
    if (error.code === 'AI_PROVIDER_REJECTED' || error.status === 401 || error.status === 403) {
      return 'auth_rejected';
    }
    if (error.code === 'AI_PROVIDER_UNAVAILABLE' || error.status === 502 || error.status === 503) {
      return 'unavailable';
    }
    return null;
  }
  const status = (error as { status?: unknown })?.status;
  if (status === 429) return 'rate_limit';
  if (status === 401 || status === 403) return 'auth_rejected';
  if (status === 502 || status === 503 || status === 504) return 'unavailable';
  return null;
}

export function isOllamaFallbackConfigured(): boolean {
  const baseUrl = (process.env.FALLBACK_OLLAMA_BASE_URL ?? '').trim();
  const model = (process.env.FALLBACK_OLLAMA_MODEL ?? '').trim();
  return Boolean(baseUrl && model);
}

/**
 * Executes an AI callback using a healthy key from the requested pool, automatically
 * rotating across healthy keys when a key hits 429/503/timeout/401/403.
 */
export async function runWithRotatedKey<T>(
  pool: CmsPoolName,
  executor: (lease: RotatedKeyLease) => Promise<T>,
  options: { maxKeyAttempts?: number; requestId?: string } = {}
): Promise<T> {
  if (pool === 'decision' || pool === 'extraction' || pool === 'prompt_gen') {
    const circuit = canAttemptCircuit(pool);
    if (!circuit.allowed) {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: `Upstream circuit breaker is temporarily open for the "${pool}" AI pool. Please retry shortly.`,
        status: 503,
        retryable: true,
      });
    }
  }

  const keys = resolvePoolKeys(pool);
  if (keys.length === 0) {
    throw new BriefReadyError({
      code: 'AI_PROVIDER_UNAVAILABLE',
      message: `No API keys configured for the "${pool}" AI pool.`,
      status: 503,
      retryable: false,
    });
  }

  const policy = getPoolPolicy(pool);
  // Try ALL healthy keys in the pool (never cap at 4, so 5-key LLM pools fail over cleanly to slot #5!).
  const requestedAttempts =
    options.maxKeyAttempts ?? (policy.auto_rotate_on_limit ? keys.length : 1);
  const maxAttempts = Math.min(Math.max(requestedAttempts, 1), keys.length);
  const tried = new Set<string>();
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const lease = await acquireHealthyKey(pool, tried);
    if (!lease) break;
    tried.add(lease.fingerprint);

    try {
      const value = await executor(lease);
      await reportKeySuccess(lease);
      return value;
    } catch (error) {
      lastError = error;
      const reason = classifyKeyFailureReason(error);
      if (!reason) {
        throw error;
      }
      const retryAfterOverride =
        error instanceof BriefReadyError ? error.retryAfterMs : undefined;
      await reportKeyFailure(lease, reason, Date.now(), retryAfterOverride);
      if (!policy.auto_rotate_on_limit) break;
    }
  }

  if (lastError instanceof BriefReadyError) {
    throw lastError;
  }

  // Compute earliest cooldown recovery so callers receive an accurate Retry-After hint.
  const entries = resolvePoolEntries(pool);
  const nowMs = Date.now();
  let earliestRemainingMs: number | undefined;
  for (const e of entries) {
    const fp = entryFingerprint(e);
    const st = getOrInitState(pool, fp);
    if (st.cooldownUntilMs > nowMs) {
      const rem = st.cooldownUntilMs - nowMs;
      earliestRemainingMs =
        earliestRemainingMs === undefined ? rem : Math.min(earliestRemainingMs, rem);
    }
  }

  throw new BriefReadyError({
    code: 'AI_PROVIDER_UNAVAILABLE',
    message: earliestRemainingMs
      ? `All keys in "${pool}" pool are cooling down. Earliest recovery in ${Math.ceil(earliestRemainingMs / 1000)}s.`
      : `All healthy keys in "${pool}" pool are cooling down or unavailable. Please retry shortly.`,
    status: 503,
    retryable: true,
    ...(earliestRemainingMs !== undefined ? { retryAfterMs: earliestRemainingMs } : {}),
  });
}

export function getKeyPoolsSummary(nowMs = Date.now()): KeyPoolStatusSummary[] {
  return (['decision', 'extraction', 'prompt_gen'] as const).map((pool) => {
    const entries = resolvePoolEntries(pool);
    let healthyCount = 0;
    let coolingCount = 0;
    let degradedCount = 0;

    const fingerprints = entries.map((entry) => {
      const fp = entryFingerprint(entry);
      const st = getOrInitState(pool, fp);
      if (st.status !== 'healthy' && nowMs >= st.cooldownUntilMs) {
        st.status = 'healthy';
        st.cooldownUntilMs = 0;
      }
      if (st.status === 'healthy') healthyCount += 1;
      else if (st.status === 'cooling_down') coolingCount += 1;
      else degradedCount += 1;

      return {
        fingerprint: fp,
        status: st.status,
        cooldown_remaining_ms:
          st.status === 'healthy' ? 0 : Math.max(0, st.cooldownUntilMs - nowMs),
      };
    });

    return {
      pool,
      configured_count: entries.length,
      healthy_count: healthyCount,
      cooling_down_count: coolingCount,
      degraded_count: degradedCount,
      fingerprints,
    };
  });
}
