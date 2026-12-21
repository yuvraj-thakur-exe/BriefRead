import {
  BriefReadyError,
  type AIProvider,
  type ProviderGenerationInput,
  type ProviderGenerationOutput,
} from '@/lib/ai/types';
import { GeminiProvider } from '@/lib/ai/providers/gemini';
import { GroqProvider } from '@/lib/ai/providers/groq';
import { OpenRouterProvider } from '@/lib/ai/providers/openrouter';
import type { ProviderId } from '@/lib/schemas/brief';

export interface RouterOptions {
  preferredProvider?: Exclude<ProviderId, 'fake'>;
  allowCloudFallback?: boolean;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  /** Override for automated tests only. */
  providers?: Partial<Record<ProviderId, AIProvider>>;
  /** Override sleep for deterministic fast unit tests. */
  sleepFn?: (ms: number) => Promise<void>;
}

/**
 * Process-local cooldown tracker (single-instance dev/demo convenience only;
 * not a distributed rate limiter across serverless instances).
 */
const cooldownUntil = new Map<string, number>();

export function clearCooldownsForTests(): void {
  cooldownUntil.clear();
}

export function isProviderInCooldown(providerId: string): boolean {
  const until = cooldownUntil.get(providerId);
  if (!until) return false;
  if (Date.now() >= until) {
    cooldownUntil.delete(providerId);
    return false;
  }
  return true;
}

export function setProviderCooldown(providerId: string, durationMs: number): void {
  cooldownUntil.set(providerId, Date.now() + Math.min(Math.max(durationMs, 1000), 60_000));
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function envFallbackAllowed(): boolean {
  return (process.env.ALLOW_CLOUD_FALLBACK ?? 'false').toLowerCase() === 'true';
}

export function resolveConfiguredProviderName(): 'gemini' | 'groq' | 'openrouter' {
  const configured = (process.env.AI_PROVIDER ?? 'gemini').trim().toLowerCase();
  if (configured === 'groq') return 'groq';
  if (configured === 'openrouter') return 'openrouter';
  return 'gemini';
}

export function getProviderRegistry(overrides?: RouterOptions['providers']): Record<string, AIProvider> {
  return {
    gemini: overrides?.gemini ?? new GeminiProvider(),
    groq: overrides?.groq ?? new GroqProvider(),
    openrouter: overrides?.openrouter ?? new OpenRouterProvider(),
    ...(overrides?.fake ? { fake: overrides.fake } : {}),
  };
}

export interface RoutedResult extends ProviderGenerationOutput {
  attempts: number;
}

/**
 * Executes a single structured extraction via server-side providers only:
 * - Gemini (`gemini-3.5-flash-lite`) is the default provider.
 * - Cross-provider fallback (Groq / OpenRouter) NEVER runs unless BOTH
 *   ALLOW_CLOUD_FALLBACK=true AND the caller explicitly opted in.
 * - Transient failures (429 / 502 / 503 / 504 / timeout) are retried bounded times.
 * - Non-transient errors (400 / 401 / 403 / rejected / invalid JSON) fail fast.
 */
export async function routeStructuredGeneration(
  input: Omit<ProviderGenerationInput, 'timeoutMs'>,
  options: RouterOptions = {}
): Promise<RoutedResult> {
  const registry = getProviderRegistry(options.providers);
  const envProvider = resolveConfiguredProviderName();
  const primaryId = options.providers?.fake
    ? 'fake'
    : (options.preferredProvider ?? envProvider);

  const allowFallback = envFallbackAllowed() && Boolean(options.allowCloudFallback);
  const candidateIds: string[] = [primaryId];

  if (allowFallback && primaryId !== 'fake') {
    for (const candidate of ['gemini', 'openrouter', 'groq']) {
      if (candidate !== primaryId && registry[candidate]?.isConfigured()) {
        candidateIds.push(candidate);
      }
    }
  }

  const maxRetries = Math.min(Math.max(options.maxRetries ?? 1, 0), 3);
  const baseDelayMs = options.baseDelayMs ?? 350;
  const timeoutMs =
    options.timeoutMs ?? Number(process.env.AI_TIMEOUT_MS ?? 45_000);
  const sleep = options.sleepFn ?? defaultSleep;

  let lastError: BriefReadyError | null = null;
  let totalAttempts = 0;

  for (const providerId of candidateIds) {
    const provider = registry[providerId];
    if (!provider || !provider.isConfigured()) {
      lastError = new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: `Server provider "${providerId}" is not configured yet. Add its API key in .env.local to enable extraction.`,
        status: 503,
        retryable: false,
      });
      continue;
    }

    if (isProviderInCooldown(providerId)) {
      lastError = new BriefReadyError({
        code: 'RATE_LIMITED',
        message: `Provider "${providerId}" is temporarily cooling down after rate limits. Your original request is preserved.`,
        status: 429,
        retryable: true,
      });
      continue;
    }

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      totalAttempts += 1;
      try {
        const result = await provider.generateStructured({
          ...input,
          timeoutMs,
        });
        return { ...result, attempts: totalAttempts };
      } catch (err) {
        const normalizedErr =
          err instanceof BriefReadyError
            ? err
            : new BriefReadyError({
                code: 'INTERNAL_ERROR',
                message: 'Unexpected provider error. Your original request is preserved.',
                status: 500,
                retryable: false,
              });

        lastError = normalizedErr;

        if (normalizedErr.code === 'RATE_LIMITED') {
          setProviderCooldown(providerId, normalizedErr.retryAfterMs ?? 30_000);
        }

        if (!normalizedErr.retryable) {
          throw normalizedErr;
        }

        if (attempt < maxRetries) {
          const jitter = Math.floor(Math.random() * 120);
          const delay =
            normalizedErr.retryAfterMs !== undefined
              ? Math.min(normalizedErr.retryAfterMs, 5_000)
              : Math.min(baseDelayMs * 2 ** attempt + jitter, 5_000);
          await sleep(delay);
        }
      }
    }
  }

  throw (
    lastError ??
    new BriefReadyError({
      code: 'AI_PROVIDER_UNAVAILABLE',
      message: 'No AI provider is available. Your original request is preserved.',
      status: 503,
      retryable: true,
    })
  );
}
