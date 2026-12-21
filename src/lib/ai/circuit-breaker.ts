export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type CircuitPoolName = 'decision' | 'extraction' | 'prompt_gen';

export interface CircuitStatusSnapshot {
  pool: CircuitPoolName;
  state: CircuitState;
  consecutiveFailures: number;
  openedUntilMs: number | null;
}

const DEFAULT_TIMEOUTS_MS: Record<CircuitPoolName, number> = {
  decision: 15_000,
  extraction: 35_000,
  prompt_gen: 60_000,
};

interface InternalCircuitRecord {
  state: CircuitState;
  consecutiveFailures: number;
  openedUntilMs: number | null;
}

const globalForCircuits = globalThis as unknown as {
  __briefreadyCircuits?: Map<CircuitPoolName, InternalCircuitRecord>;
};

function getRegistry(): Map<CircuitPoolName, InternalCircuitRecord> {
  if (!globalForCircuits.__briefreadyCircuits) {
    globalForCircuits.__briefreadyCircuits = new Map();
  }
  return globalForCircuits.__briefreadyCircuits;
}

function getRecord(pool: CircuitPoolName): InternalCircuitRecord {
  const reg = getRegistry();
  let rec = reg.get(pool);
  if (!rec) {
    rec = { state: 'CLOSED', consecutiveFailures: 0, openedUntilMs: null };
    reg.set(pool, rec);
  }
  return rec;
}

export function resetCircuitsForTests(): void {
  getRegistry().clear();
}

export function resolvePoolTimeoutMs(pool: CircuitPoolName): number {
  const envKey =
    pool === 'decision'
      ? 'DECISION_TIMEOUT_MS'
      : pool === 'extraction'
        ? 'EXTRACTION_TIMEOUT_MS'
        : 'PROMPT_GEN_TIMEOUT_MS';
  const raw = process.env[envKey];
  if (raw) {
    const parsed = Number(raw.trim());
    if (Number.isFinite(parsed) && parsed >= 1000) return Math.floor(parsed);
  }
  return DEFAULT_TIMEOUTS_MS[pool];
}

export function canAttemptCircuit(
  pool: CircuitPoolName,
  nowMs = Date.now()
): { allowed: boolean; state: CircuitState } {
  const rec = getRecord(pool);
  if (rec.state === 'OPEN') {
    if (rec.openedUntilMs && nowMs >= rec.openedUntilMs) {
      rec.state = 'HALF_OPEN';
      return { allowed: true, state: 'HALF_OPEN' };
    }
    return { allowed: false, state: 'OPEN' };
  }
  return { allowed: true, state: rec.state };
}

export function recordCircuitSuccess(pool: CircuitPoolName): void {
  const rec = getRecord(pool);
  rec.state = 'CLOSED';
  rec.consecutiveFailures = 0;
  rec.openedUntilMs = null;
}

export function recordCircuitFailure(
  pool: CircuitPoolName,
  options: { failureThreshold?: number; cooldownMs?: number; nowMs?: number } = {}
): CircuitStatusSnapshot {
  const threshold = Math.max(1, options.failureThreshold ?? 4);
  const cooldownMs = Math.max(1_000, options.cooldownMs ?? 30_000);
  const nowMs = options.nowMs ?? Date.now();

  const rec = getRecord(pool);
  rec.consecutiveFailures += 1;
  if (rec.state === 'HALF_OPEN' || rec.consecutiveFailures >= threshold) {
    rec.state = 'OPEN';
    rec.openedUntilMs = nowMs + cooldownMs;
  }
  return {
    pool,
    state: rec.state,
    consecutiveFailures: rec.consecutiveFailures,
    openedUntilMs: rec.openedUntilMs,
  };
}

export function getAllCircuitSnapshots(nowMs = Date.now()): CircuitStatusSnapshot[] {
  return (['decision', 'extraction', 'prompt_gen'] as const).map((pool) => {
    canAttemptCircuit(pool, nowMs);
    const rec = getRecord(pool);
    return {
      pool,
      state: rec.state,
      consecutiveFailures: rec.consecutiveFailures,
      openedUntilMs: rec.openedUntilMs,
    };
  });
}
