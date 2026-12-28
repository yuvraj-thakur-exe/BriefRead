import type { ApiErrorCode, ProviderId } from '@/lib/schemas/brief';

export interface MediaAttachment {
  name: string;
  mimeType: string;
  base64Data: string;
  sizeBytes: number;
  kind: 'image' | 'audio' | 'pdf';
}

export interface ProviderGenerationInput {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs: number;
  signal?: AbortSignal;
  /** Transient in-memory multimodal attachments (never logged or persisted). */
  attachments?: MediaAttachment[];
  /** Safe JSON schema hint for providers that support structured output. */
  jsonSchema?: Record<string, unknown>;
  /** Controls reasoning depth, temperature, token budget, and model preference. */
  reasoningMode?: 'lite' | 'think' | 'deep';
}

export interface ProviderGenerationOutput {
  rawText: string;
  provider: ProviderId;
  model: string;
  durationMs: number;
}

export interface AIProvider {
  readonly id: ProviderId;
  readonly model: string;
  isConfigured(): boolean;
  generateStructured(input: ProviderGenerationInput): Promise<ProviderGenerationOutput>;
}

export class BriefReadyError extends Error {
  public readonly code: ApiErrorCode;
  public readonly status: number;
  public readonly retryable: boolean;
  public readonly retryAfterMs?: number;
  public readonly latestVersion?: number;
  public readonly details?: Record<string, unknown>;

  constructor(options: {
    code: ApiErrorCode;
    message: string;
    status: number;
    retryable: boolean;
    retryAfterMs?: number;
    latestVersion?: number;
    details?: Record<string, unknown>;
  }) {
    super(options.message);
    this.name = 'BriefReadyError';
    this.code = options.code;
    this.status = options.status;
    this.retryable = options.retryable;
    this.retryAfterMs = options.retryAfterMs;
    this.latestVersion = options.latestVersion;
    this.details = options.details;
  }
}

export function isTransientStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export function parseRetryAfterMs(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue.trim());
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 60_000);
  }
  const dateMs = Date.parse(headerValue);
  if (Number.isFinite(dateMs)) {
    const diff = dateMs - Date.now();
    return diff > 0 ? Math.min(diff, 60_000) : 0;
  }
  return undefined;
}
