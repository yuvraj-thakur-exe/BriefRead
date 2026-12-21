import {
  BriefReadyError,
  type AIProvider,
  type ProviderGenerationInput,
  type ProviderGenerationOutput,
  isTransientStatus,
  parseRetryAfterMs,
} from '@/lib/ai/types';

export class GeminiProvider implements AIProvider {
  public readonly id = 'gemini' as const;
  public readonly model: string;
  private readonly apiKey: string;

  constructor(options?: { apiKey?: string; model?: string }) {
    this.apiKey = (options?.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
    this.model = (options?.model ?? process.env.GEMINI_EXTRACT_MODEL ?? 'gemini-3.5-flash-lite').trim();
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0 && this.model.length > 0;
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

    const start = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), input.timeoutMs);
    const onExternalAbort = () => controller.abort();
    input.signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        this.model
      )}:generateContent`;

      const userParts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [{ text: input.userPrompt }];

      if (input.attachments && input.attachments.length > 0) {
        for (const attachment of input.attachments) {
          userParts.push({
            inlineData: {
              mimeType: attachment.mimeType,
              data: attachment.base64Data,
            },
          });
        }
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.systemPrompt }] },
          contents: [{ role: 'user', parts: userParts }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get('retry-after'));
        if (response.status === 429) {
          throw new BriefReadyError({
            code: 'RATE_LIMITED',
            message: 'Gemini rate limit reached. Please wait before retrying.',
            status: 429,
            retryable: true,
            retryAfterMs,
          });
        }
        if (isTransientStatus(response.status)) {
          throw new BriefReadyError({
            code: 'AI_PROVIDER_UNAVAILABLE',
            message: 'Gemini service is temporarily unavailable. Your original request is preserved.',
            status: 503,
            retryable: true,
            retryAfterMs,
          });
        }
        throw new BriefReadyError({
          code: 'AI_PROVIDER_REJECTED',
          message: 'Gemini rejected the request. Check server configuration and quota.',
          status: 502,
          retryable: false,
        });
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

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
        model: this.model,
        durationMs: Date.now() - start,
      };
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
}
