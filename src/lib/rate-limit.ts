import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { logStructured } from '@/lib/logger';

export type RateLimitTier =
  | 'ai_decision'
  | 'ai_extract'
  | 'ai_prompt_gen'
  | 'write'
  | 'read';

export interface TierLimitPolicy {
  limit: number;
  windowMs: number;
  windowString: `${number} s` | `${number} m` | `${number} h` | `${number} d`;
  dailyLimit?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  tier: RateLimitTier;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
  backend: 'upstash' | 'memory';
  headers: Record<string, string>;
}

const DEFAULT_POLICIES: Record<RateLimitTier, { guest: TierLimitPolicy; auth: TierLimitPolicy }> = {
  ai_decision: {
    guest: { limit: 20, windowMs: 60_000, windowString: '60 s' },
    auth: { limit: 60, windowMs: 60_000, windowString: '60 s' },
  },
  ai_extract: {
    guest: { limit: 10, windowMs: 60_000, windowString: '60 s' },
    auth: { limit: 30, windowMs: 60_000, windowString: '60 s' },
  },
  ai_prompt_gen: {
    guest: { limit: 5, windowMs: 60_000, windowString: '60 s', dailyLimit: 30 },
    auth: { limit: 15, windowMs: 60_000, windowString: '60 s', dailyLimit: 100 },
  },
  write: {
    guest: { limit: 20, windowMs: 60_000, windowString: '60 s' },
    auth: { limit: 30, windowMs: 60_000, windowString: '60 s' },
  },
  read: {
    guest: { limit: 60, windowMs: 60_000, windowString: '60 s' },
    auth: { limit: 120, windowMs: 60_000, windowString: '60 s' },
  },
};

function readPositiveEnvInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw.trim());
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export function resolveTierPolicy(tier: RateLimitTier, isAuthenticated: boolean): TierLimitPolicy {
  const base = isAuthenticated ? DEFAULT_POLICIES[tier].auth : DEFAULT_POLICIES[tier].guest;
  const envPrefix = `RATE_LIMIT_${tier.toUpperCase()}_${isAuthenticated ? 'AUTH' : 'GUEST'}`;
  const limit = readPositiveEnvInt(`${envPrefix}_RPM`, base.limit);
  const dailyLimit =
    base.dailyLimit !== undefined
      ? readPositiveEnvInt(`${envPrefix}_DAILY`, base.dailyLimit)
      : undefined;
  return {
    ...base,
    limit,
    ...(dailyLimit !== undefined ? { dailyLimit } : {}),
  };
}

// Module-level ephemeral cache so blocked keys short-circuit across warm invocations
const ephemeralBlockCache = new Map<string, number>();

// In-memory sliding-window log for local/test fallback when Upstash is unconfigured or times out
const memoryWindows = new Map<string, number[]>();
const MAX_MEMORY_BUCKETS = 5_000;

function pruneMemoryCaches(nowMs: number): void {
  if (memoryWindows.size > MAX_MEMORY_BUCKETS) {
    for (const [k, list] of memoryWindows.entries()) {
      const latest = list[list.length - 1] ?? 0;
      if (nowMs - latest > 86_400_000) {
        memoryWindows.delete(k);
      }
    }
    if (memoryWindows.size > MAX_MEMORY_BUCKETS) {
      const overflow = memoryWindows.size - MAX_MEMORY_BUCKETS;
      let removed = 0;
      for (const k of memoryWindows.keys()) {
        memoryWindows.delete(k);
        removed += 1;
        if (removed >= overflow) break;
      }
    }
  }
  if (ephemeralBlockCache.size > MAX_MEMORY_BUCKETS) {
    for (const [k, expiresAt] of ephemeralBlockCache.entries()) {
      if (expiresAt <= nowMs) ephemeralBlockCache.delete(k);
    }
  }
}

export function resetRateLimiterForTests(): void {
  ephemeralBlockCache.clear();
  memoryWindows.clear();
}

export function extractClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return '127.0.0.1';
}

let cachedRedis: Redis | null | undefined;
const upstashLimiters = new Map<string, Ratelimit>();

export function getUpstashRedisClient(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  const url = (process.env.UPSTASH_REDIS_REST_URL ?? '').trim();
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN ?? '').trim();
  if (!url || !token) {
    cachedRedis = null;
    return null;
  }
  cachedRedis = new Redis({ url, token });
  return cachedRedis;
}

function getUpstashLimiter(
  redis: Redis,
  prefix: string,
  limit: number,
  windowString: `${number} s` | `${number} m` | `${number} h` | `${number} d`,
  mode: 'sliding' | 'fixed'
): Ratelimit {
  const cacheKey = `${prefix}:${mode}:${limit}:${windowString}`;
  const existing = upstashLimiters.get(cacheKey);
  if (existing) return existing;

  const limiter = new Ratelimit({
    redis,
    limiter:
      mode === 'sliding'
        ? Ratelimit.slidingWindow(limit, windowString)
        : Ratelimit.fixedWindow(limit, windowString),
    prefix: `briefready:rl:${prefix}`,
    ephemeralCache: ephemeralBlockCache,
    analytics: false,
  });
  upstashLimiters.set(cacheKey, limiter);
  return limiter;
}

function checkMemoryWindow(
  bucketKey: string,
  policy: TierLimitPolicy,
  nowMs: number
): { allowed: boolean; remaining: number; resetAtMs: number } {
  pruneMemoryCaches(nowMs);
  const cutoff = nowMs - policy.windowMs;
  const existing = (memoryWindows.get(bucketKey) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= policy.limit) {
    memoryWindows.set(bucketKey, existing);
    const oldest = existing[0] ?? nowMs;
    return {
      allowed: false,
      remaining: 0,
      resetAtMs: oldest + policy.windowMs,
    };
  }
  existing.push(nowMs);
  memoryWindows.set(bucketKey, existing);
  return {
    allowed: true,
    remaining: Math.max(0, policy.limit - existing.length),
    resetAtMs: nowMs + policy.windowMs,
  };
}

function buildRateLimitHeaders(input: {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
}): { headers: Record<string, string>; retryAfterSeconds: number } {
  const retryAfterSeconds = input.allowed
    ? 0
    : Math.max(1, Math.ceil((input.resetAtMs - Date.now()) / 1000));
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(input.limit),
    'X-RateLimit-Remaining': String(Math.max(0, input.remaining)),
    'X-RateLimit-Reset': String(Math.ceil(input.resetAtMs / 1000)),
  };
  if (!input.allowed) {
    headers['Retry-After'] = String(retryAfterSeconds);
  }
  return { headers, retryAfterSeconds };
}

export async function enforceRateLimit(input: {
  request: Request;
  tier: RateLimitTier;
  userId?: string | null;
}): Promise<RateLimitResult> {
  if ((process.env.BRIEFREADY_DISABLE_RATE_LIMIT ?? '').toLowerCase() === 'true') {
    const resetAtMs = Date.now() + 60_000;
    return {
      allowed: true,
      tier: input.tier,
      limit: 10_000,
      remaining: 10_000,
      resetAtMs,
      retryAfterSeconds: 0,
      backend: 'memory',
      headers: {
        'X-RateLimit-Limit': '10000',
        'X-RateLimit-Remaining': '10000',
        'X-RateLimit-Reset': String(Math.ceil(resetAtMs / 1000)),
      },
    };
  }

  const isAuthenticated = Boolean(input.userId);
  const policy = resolveTierPolicy(input.tier, isAuthenticated);
  const subjectKey = isAuthenticated
    ? `uid:${input.userId}`
    : `ip:${extractClientIp(input.request)}`;
  const scopedKey = `${input.tier}:${subjectKey}`;

  const redis = getUpstashRedisClient();
  if (redis) {
    try {
      const minuteLimiter = getUpstashLimiter(
        redis,
        `${input.tier}:rpm`,
        policy.limit,
        policy.windowString,
        'sliding'
      );

      const result = await Promise.race([
        minuteLimiter.limit(subjectKey),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('UPSTASH_TIMEOUT')), 1500)
        ),
      ]);

      if (!result.success) {
        const { headers, retryAfterSeconds } = buildRateLimitHeaders({
          allowed: false,
          limit: result.limit,
          remaining: result.remaining,
          resetAtMs: result.reset,
        });
        return {
          allowed: false,
          tier: input.tier,
          limit: result.limit,
          remaining: result.remaining,
          resetAtMs: result.reset,
          retryAfterSeconds,
          backend: 'upstash',
          headers,
        };
      }

      if (policy.dailyLimit !== undefined) {
        const dailyLimiter = getUpstashLimiter(
          redis,
          `${input.tier}:daily`,
          policy.dailyLimit,
          '24 h',
          'fixed'
        );
        const dailyRes = await Promise.race([
          dailyLimiter.limit(subjectKey),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('UPSTASH_TIMEOUT')), 1500)
          ),
        ]);
        if (!dailyRes.success) {
          const { headers, retryAfterSeconds } = buildRateLimitHeaders({
            allowed: false,
            limit: dailyRes.limit,
            remaining: 0,
            resetAtMs: dailyRes.reset,
          });
          return {
            allowed: false,
            tier: input.tier,
            limit: dailyRes.limit,
            remaining: 0,
            resetAtMs: dailyRes.reset,
            retryAfterSeconds,
            backend: 'upstash',
            headers,
          };
        }
      }

      const { headers, retryAfterSeconds } = buildRateLimitHeaders({
        allowed: true,
        limit: result.limit,
        remaining: result.remaining,
        resetAtMs: result.reset,
      });
      return {
        allowed: true,
        tier: input.tier,
        limit: result.limit,
        remaining: result.remaining,
        resetAtMs: result.reset,
        retryAfterSeconds,
        backend: 'upstash',
        headers,
      };
    } catch {
      logStructured('warn', 'rate_limit_redis_fallback', { tier: input.tier });
    }
  }

  const nowMs = Date.now();
  const mem = checkMemoryWindow(scopedKey, policy, nowMs);
  if (mem.allowed && policy.dailyLimit !== undefined) {
    const dailyMem = checkMemoryWindow(
      `${scopedKey}:daily`,
      { limit: policy.dailyLimit, windowMs: 86_400_000, windowString: '24 h' },
      nowMs
    );
    if (!dailyMem.allowed) {
      const { headers, retryAfterSeconds } = buildRateLimitHeaders({
        allowed: false,
        limit: policy.dailyLimit,
        remaining: 0,
        resetAtMs: dailyMem.resetAtMs,
      });
      return {
        allowed: false,
        tier: input.tier,
        limit: policy.dailyLimit,
        remaining: 0,
        resetAtMs: dailyMem.resetAtMs,
        retryAfterSeconds,
        backend: 'memory',
        headers,
      };
    }
  }

  const { headers, retryAfterSeconds } = buildRateLimitHeaders({
    allowed: mem.allowed,
    limit: policy.limit,
    remaining: mem.remaining,
    resetAtMs: mem.resetAtMs,
  });
  return {
    allowed: mem.allowed,
    tier: input.tier,
    limit: policy.limit,
    remaining: mem.remaining,
    resetAtMs: mem.resetAtMs,
    retryAfterSeconds,
    backend: 'memory',
    headers,
  };
}
