import {
  resolvePoolKeys,
  runWithRotatedKey,
} from '@/lib/ai/key-rotator';
import {
  BriefReadyError,
  type AIProvider,
  type ProviderGenerationInput,
  type ProviderGenerationOutput,
  isTransientStatus,
  parseRetryAfterMs,
} from '@/lib/ai/types';

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';

export class GroqProvider implements AIProvider {
  public readonly id = 'groq' as const;
  public readonly model: string;
  private readonly pinnedApiKey?: string;

  constructor(options?: { apiKey?: string; model?: string }) {
    this.pinnedApiKey = options?.apiKey?.trim() || undefined;
    const configured = (options?.model ?? process.env.GROQ_MODEL ?? '').trim();
    this.model = configured || DEFAULT_GROQ_MODEL;
  }

  public isConfigured(): boolean {
    if (this.model.length === 0) return false;
    return Boolean(this.pinnedApiKey) || resolvePoolKeys('groq').length > 0;
  }

  public async generateStructured(
    input: ProviderGenerationInput
  ): Promise<ProviderGenerationOutput> {
    if (!this.isConfigured()) {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'Groq hosted provider is not configured on the server.',
        status: 503,
        retryable: false,
      });
    }
    if (this.pinnedApiKey) {
      return this.callWithKey(this.pinnedApiKey, input);
    }
    return runWithRotatedKey('groq', (lease) => this.callWithKey(lease.apiKey, input));
  }

  private async callWithKey(
    apiKey: string,
    input: ProviderGenerationInput
  ): Promise<ProviderGenerationOutput> {
    if (input.attachments && input.attachments.length > 0) {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_REJECTED',
        message:
          'Groq text fallback cannot process image, audio, or scanned PDF attachments. Switch to Gemini or attach text-extractable documents (PDF, DOCX, TXT, MD).',
        status: 422,
        retryable: false,
      });
    }

    const start = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), input.timeoutMs);
    const onExternalAbort = () => controller.abort();
    input.signal?.addEventListener('abort', onExternalAbort, { once: true });

    const reasoningMode = input.reasoningMode ?? 'think';
    const maxTokens =
      reasoningMode === 'lite' ? 3072 : reasoningMode === 'deep' ? 8192 : 6144;
    const temperature =
      reasoningMode === 'lite' ? 0.1 : reasoningMode === 'deep' ? 0.25 : 0.18;

    const extractResponsesText = (payload: {
      output_text?: string;
      output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
    }): string => {
      if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
        return payload.output_text.trim();
      }
      if (Array.isArray(payload.output)) {
        for (const item of payload.output) {
          if (Array.isArray(item.content)) {
            const texts = item.content
              .map((c) => (typeof c.text === 'string' ? c.text : ''))
              .filter(Boolean);
            if (texts.length > 0) return texts.join('\n').trim();
          }
        }
      }
      return '';
    };

    try {
      let response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          temperature,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: input.systemPrompt },
            { role: 'user', content: input.userPrompt },
          ],
        }),
      });

      // Reasoning models (e.g. openai/gpt-oss-20b) can reject strict response_format when output wraps in text;
      // seamlessly fall back to Groq's OpenAI-compatible Responses API before failing.
      if (response.status === 400) {
        const respFallback = await fetch('https://api.groq.com/openai/v1/responses', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: this.model,
            input: `${input.systemPrompt}\n\n${input.userPrompt}\n\nReturn strictly valid JSON matching the requested schema.`,
          }),
        });
        if (respFallback.ok) {
          const respData = (await respFallback.json()) as {
            output_text?: string;
            output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
          };
          const respText = extractResponsesText(respData);
          if (respText.length > 0) {
            return {
              rawText: respText,
              provider: this.id,
              model: this.model,
              durationMs: Date.now() - start,
            };
          }
        }
        response = respFallback;
      }

      if (!response.ok) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get('retry-after'));
        if (response.status === 429) {
          throw new BriefReadyError({
            code: 'RATE_LIMITED',
            message: 'Groq rate limit reached. Please wait before retrying.',
            status: 429,
            retryable: true,
            retryAfterMs,
          });
        }
        if (isTransientStatus(response.status)) {
          throw new BriefReadyError({
            code: 'AI_PROVIDER_UNAVAILABLE',
            message: 'Groq service is temporarily unavailable. Your original request is preserved.',
            status: 503,
            retryable: true,
            retryAfterMs,
          });
        }
        throw new BriefReadyError({
          code: 'AI_PROVIDER_REJECTED',
          message: 'Groq rejected the request. Check server configuration and model ID.',
          status: 502,
          retryable: false,
        });
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content;

      if (typeof text !== 'string' || text.trim().length === 0) {
        throw new BriefReadyError({
          code: 'MODEL_OUTPUT_INVALID',
          message: 'Groq returned an empty response. Your original request is preserved.',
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
          message: 'Groq timed out before completing analysis. Your original request is preserved.',
          status: 504,
          retryable: true,
        });
      }
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'Unable to reach Groq service. Your original request is preserved.',
        status: 503,
        retryable: true,
      });
    } finally {
      clearTimeout(timeoutId);
      input.signal?.removeEventListener('abort', onExternalAbort);
    }
  }
}
