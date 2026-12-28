import { GoogleGenAI, type Part } from '@google/genai';
import {
  resolvePoolKeys,
  runWithRotatedKey,
  type KeyPoolName,
} from '@/lib/ai/key-rotator';
import { resolvePoolTimeoutMs } from '@/lib/ai/circuit-breaker';
import {
  BriefReadyError,
  type AIProvider,
  type ProviderGenerationInput,
  type ProviderGenerationOutput,
} from '@/lib/ai/types';

import { logStructured } from '@/lib/logger';

const GEMINI_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
] as const;

export class GeminiProvider implements AIProvider {
  public readonly id = 'gemini' as const;
  public readonly model: string;
  private readonly pinnedApiKey?: string;
  private readonly pinnedModel: boolean;
  private readonly pool: KeyPoolName;

  constructor(options?: { apiKey?: string; model?: string; pool?: KeyPoolName }) {
    this.pinnedApiKey = options?.apiKey?.trim() || undefined;
    this.pinnedModel = Boolean(options?.model?.trim());
    this.pool = options?.pool ?? 'extraction';
    const envModel =
      this.pool === 'prompt_gen'
        ? process.env.PROMPT_GEN_MODEL ?? process.env.GEMINI_STUDIO_MODEL ?? process.env.GEMINI_EXTRACT_MODEL
        : process.env.EXTRACTION_MODEL ?? process.env.GEMINI_EXTRACT_MODEL;
    this.model = (options?.model ?? envModel ?? 'gemini-3.5-flash-lite').trim();
  }

  private getCandidateModels(reasoningMode?: 'lite' | 'think' | 'deep'): string[] {
    if (this.pinnedModel) return [this.model];
    const preferred =
      reasoningMode === 'deep'
        ? ['gemini-3-flash-preview', this.model, ...GEMINI_FALLBACK_MODELS]
        : reasoningMode === 'lite'
          ? ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', this.model, ...GEMINI_FALLBACK_MODELS]
          : [this.model, ...GEMINI_FALLBACK_MODELS];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const candidate of preferred) {
      if (candidate && !seen.has(candidate)) {
        seen.add(candidate);
        out.push(candidate);
      }
    }
    return out;
  }

  public isConfigured(): boolean {
    if (this.model.length === 0) return false;
    if (this.pinnedApiKey) return true;
    return resolvePoolKeys(this.pool).length > 0;
  }

  private async callWithKey(
    apiKey: string,
    input: ProviderGenerationInput
  ): Promise<ProviderGenerationOutput> {
    const start = Date.now();
    const timeoutMs = input.timeoutMs || resolvePoolTimeoutMs(this.pool);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    input.signal?.addEventListener('abort', onExternalAbort, { once: true });

    const candidateModels = this.getCandidateModels(input.reasoningMode);

    try {
      const ai = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
      const parts: Part[] = [{ text: input.userPrompt }];

      if (input.attachments && input.attachments.length > 0) {
        for (const attachment of input.attachments) {
          parts.push({
            inlineData: {
              mimeType: attachment.mimeType,
              data: attachment.base64Data,
            },
          });
        }
      }

      let lastError: unknown = null;

      for (let i = 0; i < candidateModels.length; i += 1) {
        const candidateModel = candidateModels[i]!;
        const hasNext = i < candidateModels.length - 1;
        const maxOutputTokens =
          input.reasoningMode === 'lite'
            ? 3_072
            : input.reasoningMode === 'deep'
              ? 12_288
              : this.pool === 'prompt_gen'
                ? 12_288
                : 8_192;
        const temperature =
          input.reasoningMode === 'deep' ? 0.25 : input.reasoningMode === 'think' ? 0.18 : 0.1;

        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: [{ role: 'user', parts }],
            config: {
              systemInstruction: input.systemPrompt,
              temperature,
              maxOutputTokens,
              responseMimeType: 'application/json',
              ...(input.jsonSchema ? { responseJsonSchema: input.jsonSchema } : {}),
              abortSignal: controller.signal,
            },
          });

          const text = response.text;
          if (typeof text !== 'string' || text.trim().length === 0) {
            throw new BriefReadyError({
              code: 'MODEL_OUTPUT_INVALID',
              message: 'Gemini returned an empty response. Your original request is preserved.',
              status: 422,
              retryable: false,
            });
          }

          return {
            rawText: text,
            provider: this.id,
            model: candidateModel,
            durationMs: Date.now() - start,
          };
        } catch (err) {
          if (err instanceof BriefReadyError) throw err;
          if (err instanceof Error && err.name === 'AbortError') throw err;

          const errStatus =
            typeof (err as { status?: unknown })?.status === 'number'
              ? (err as { status: number }).status
              : 503;

          lastError = err;
          const hasMultiplePoolKeys = !this.pinnedApiKey && resolvePoolKeys(this.pool).length > 1;
          // In multi-key pools (e.g. 5 rotated LLM keys), 429 is typically key/project-scoped:
          // fail fast to runWithRotatedKey so the next healthy key handles the call immediately.
          if (errStatus === 429 && hasMultiplePoolKeys) {
            throw err;
          }
          if (hasNext && (errStatus === 404 || errStatus === 429 || errStatus >= 500)) {
            logStructured('warn', 'gemini_model_fallback', {
              pool: this.pool,
              from_model: candidateModel,
              to_model: candidateModels[i + 1],
              status: errStatus,
            });
            continue;
          }
          throw err;
        }
      }

      throw lastError ?? new Error('All candidate Gemini models failed.');
    } catch (error) {
      if (error instanceof BriefReadyError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new BriefReadyError({
          code: 'AI_PROVIDER_TIMEOUT',
          message: 'Gemini timed out before completing analysis. Your original request is preserved.',
          status: 504,
          retryable: true,
        });
      }

      const status =
        typeof (error as { status?: unknown })?.status === 'number'
          ? (error as { status: number }).status
          : 503;

      if (status === 429) {
        throw new BriefReadyError({
          code: 'RATE_LIMITED',
          message: 'Gemini rate limit reached. Please wait before retrying.',
          status: 429,
          retryable: true,
        });
      }
      if (status === 400 || status === 401 || status === 403 || status === 404) {
        throw new BriefReadyError({
          code: 'AI_PROVIDER_REJECTED',
          message: 'Gemini rejected the request. Check server API key and model configuration.',
          status: status === 401 || status === 403 ? status : 502,
          retryable: false,
        });
      }
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'Unable to reach Gemini service. Your original request is preserved.',
        status: 503,
        retryable: true,
      });
    } finally {
      clearTimeout(timeoutId);
      input.signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  public async generateStructured(
    input: ProviderGenerationInput
  ): Promise<ProviderGenerationOutput> {
    if (!this.isConfigured()) {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'Gemini hosted provider is not configured on the server.',
        status: 503,
        retryable: false,
      });
    }

    if (this.pinnedApiKey) {
      return this.callWithKey(this.pinnedApiKey, input);
    }

    return runWithRotatedKey(this.pool, (lease) => this.callWithKey(lease.apiKey, input));
  }
}
