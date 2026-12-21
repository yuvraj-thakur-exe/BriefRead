import { logStructured } from '@/lib/logger';
import { getUpstashRedisClient } from '@/lib/rate-limit';
import {
  canAttemptCircuit,
  recordCircuitFailure,
  recordCircuitSuccess,
  type CircuitPoolName,
} from '@/lib/ai/circuit-breaker';
import { BriefReadyError } from '@/lib/ai/types';

export type KeyPoolName = CircuitPoolName;
export type KeyHealthStatus = 'healthy' | 'cooling_down' | 'degraded';

export interface RotatedKeyLease {
  pool: KeyPoolName;
  fingerprint: string;
  apiKey: string;
  index: number;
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

interface InternalKeyState {
  status: KeyHealthStatus;
  failureCount: number;
  cooldownUntilMs: number;
  lastUsedAtMs: number;
}

const BACKOFF_SCHEDULE_MS = [30_000, 60_000, 180_000, 300_000];
const DEGRADED_QUARANTINE_MS = 15 * 60_000;

const globalForKeys = globalThis as unknown as {
  __briefreadyKeyStates?: Map<string, InternalKeyState>;
};

function getKeyStates(): Map<string, InternalKeyState> {
  if (!globalForKeys.__briefreadyKeyStates) {
    globalForKeys.__briefreadyKeyStates = new Map();
  }
  return globalForKeys.__briefreadyKeyStates;
}

export function resetKeyRotatorForTests(): void {
  getKeyStates().clear();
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

export function resolvePoolKeys(pool: KeyPoolName): string[] {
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

export function maskKeyFingerprint(pool: KeyPoolName, index: number, apiKey: string): string {
  const suffix = apiKey.length >= 4 ? apiKey.slice(-4) : 'xxxx';
  return `${pool}:key_#${index + 1}_...${suffix}`;
}

function stateKey(pool: KeyPoolName, fingerprint: string): string {
  return `${pool}::${fingerprint}`;
}

function getOrInitState(pool: KeyPoolName, fingerprint: string): InternalKeyState {
  const map = getKeyStates();
  const k = stateKey(pool, fingerprint);
  let rec = map.get(k);
  if (!rec) {
    rec = { status: 'healthy', failureCount: 0, cooldownUntilMs: 0, lastUsedAtMs: 0 };
    map.set(k, rec);
  }
  return rec;
}

function computeJitteredMs(baseMs: number, jitterRatio = 0.2): number {
  const factor = 1 + (Math.random() * 2 - 1) * jitterRatio;
  return Math.max(1000, Math.round(baseMs * factor));
}

async function isRedisKeyInCooldown(pool: KeyPoolName, fingerprint: string): Promise<boolean> {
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
  pool: KeyPoolName,
  fingerprint: string,
  ttlSeconds: number
): Promise<void> {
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
  pool: KeyPoolName,
  excludeFingerprints: Set<string> = new Set(),
  nowMs = Date.now()
): Promise<RotatedKeyLease | null> {
  const keys = resolvePoolKeys(pool);
  if (keys.length === 0) return null;

  const candidates: Array<{
    index: number;
    apiKey: string;
    fingerprint: string;
    state: InternalKeyState;
  }> = [];

  for (let i = 0; i < keys.length; i += 1) {
    const apiKey = keys[i]!;
    const fingerprint = maskKeyFingerprint(pool, i, apiKey);
    if (excludeFingerprints.has(fingerprint)) continue;

    const st = getOrInitState(pool, fingerprint);
    if (st.status !== 'healthy' && nowMs >= st.cooldownUntilMs) {
      st.status = 'healthy';
      st.cooldownUntilMs = 0;
    }

    if (st.status === 'healthy') {
      const redisBlocked = await isRedisKeyInCooldown(pool, fingerprint);
      if (!redisBlocked) {
        candidates.push({ index: i, apiKey, fingerprint, state: st });
      }
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.state.lastUsedAtMs - b.state.lastUsedAtMs || a.index - b.index);
  const chosen = candidates[0]!;
  chosen.state.lastUsedAtMs = nowMs;

  return {
    pool,
    fingerprint: chosen.fingerprint,
    apiKey: chosen.apiKey,
    index: chosen.index,
  };
}

export async function reportKeySuccess(lease: RotatedKeyLease): Promise<void> {
  const st = getOrInitState(lease.pool, lease.fingerprint);
  st.status = 'healthy';
  st.failureCount = 0;
  st.cooldownUntilMs = 0;
  recordCircuitSuccess(lease.pool);
}

export async function reportKeyFailure(
  lease: RotatedKeyLease,
  reason: 'rate_limit' | 'unavailable' | 'timeout' | 'auth_rejected',
  nowMs = Date.now()
): Promise<void> {
  const st = getOrInitState(lease.pool, lease.fingerprint);
  st.failureCount += 1;

  if (reason === 'auth_rejected') {
    st.status = 'degraded';
    st.cooldownUntilMs = nowMs + DEGRADED_QUARANTINE_MS;
    await setRedisKeyCooldown(lease.pool, lease.fingerprint, DEGRADED_QUARANTINE_MS / 1000);
    logStructured('warn', 'ai_key_degraded', {
      pool: lease.pool,
      fingerprint: lease.fingerprint,
      reason,
    });
    return;
  }

  const poolSize = resolvePoolKeys(lease.pool).length;
  const scheduleIndex = Math.min(st.failureCount - 1, BACKOFF_SCHEDULE_MS.length - 1);
  // In single-key pools, avoid locking out every user for 30s on one transient blip;
  // rely on circuit-breaker threshold for sustained outages while preserving multi-key backoff.
  const cooldownMs =
    poolSize <= 1
      ? 1_500
      : computeJitteredMs(BACKOFF_SCHEDULE_MS[scheduleIndex] ?? 30_000);
  st.status = 'cooling_down';
  st.cooldownUntilMs = nowMs + cooldownMs;
  if (poolSize > 1) {
    await setRedisKeyCooldown(lease.pool, lease.fingerprint, cooldownMs / 1000);
  }
  recordCircuitFailure(lease.pool, { nowMs });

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
 * rotating to one backup healthy key if the primary hits 429/503/timeout/401/403.
 */
export async function runWithRotatedKey<T>(
  pool: KeyPoolName,
  executor: (lease: RotatedKeyLease) => Promise<T>,
  options: { maxKeyAttempts?: number; requestId?: string } = {}
): Promise<T> {
  const circuit = canAttemptCircuit(pool);
  if (!circuit.allowed) {
    throw new BriefReadyError({
      code: 'AI_PROVIDER_UNAVAILABLE',
      message: `Upstream circuit breaker is temporarily open for the "${pool}" AI pool. Please retry shortly.`,
      status: 503,
      retryable: true,
    });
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

  const maxAttempts = Math.min(Math.max(options.maxKeyAttempts ?? 2, 1), keys.length);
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
      await reportKeyFailure(lease, reason);
    }
  }

  if (lastError instanceof BriefReadyError) {
    throw lastError;
  }

  throw new BriefReadyError({
    code: 'AI_PROVIDER_UNAVAILABLE',
    message: `All healthy keys in "${pool}" pool are cooling down or unavailable. Please retry shortly.`,
    status: 503,
    retryable: true,
  });
}

export function getKeyPoolsSummary(nowMs = Date.now()): KeyPoolStatusSummary[] {
  return (['decision', 'extraction', 'prompt_gen'] as const).map((pool) => {
    const keys = resolvePoolKeys(pool);
    let healthyCount = 0;
    let coolingCount = 0;
    let degradedCount = 0;

    const fingerprints = keys.map((apiKey, index) => {
      const fp = maskKeyFingerprint(pool, index, apiKey);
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
      configured_count: keys.length,
      healthy_count: healthyCount,
      cooling_down_count: coolingCount,
      degraded_count: degradedCount,
      fingerprints,
    };
  });
}
