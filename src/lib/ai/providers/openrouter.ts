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

export class OpenRouterProvider implements AIProvider {
  public readonly id = 'openrouter' as const;
  public readonly model: string;
  private readonly pinnedApiKey?: string;
  private readonly siteUrl: string;
  private readonly appTitle: string;

  constructor(options?: {
    apiKey?: string;
    model?: string;
    siteUrl?: string;
    appTitle?: string;
  }) {
    this.pinnedApiKey = options?.apiKey?.trim() || undefined;
    this.model = (options?.model ?? process.env.OPENROUTER_MODEL ?? '').trim();
    this.siteUrl = (
      options?.siteUrl ??
      process.env.OPENROUTER_SITE_URL ??
      'http://127.0.0.1:3000'
    ).trim();
    this.appTitle = (
      options?.appTitle ??
      process.env.OPENROUTER_APP_TITLE ??
      'BriefReady'
    ).trim();
  }

  public isConfigured(): boolean {
    if (this.model.length === 0) return false;
    return Boolean(this.pinnedApiKey) || resolvePoolKeys('openrouter').length > 0;
  }

  public async generateStructured(
    input: ProviderGenerationInput
  ): Promise<ProviderGenerationOutput> {
    if (!this.isConfigured()) {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'OpenRouter provider is not configured on the server.',
        status: 503,
        retryable: false,
      });
    }
    if (this.pinnedApiKey) {
      return this.callWithKey(this.pinnedApiKey, input);
    }
    return runWithRotatedKey('openrouter', (lease) => this.callWithKey(lease.apiKey, input));
  }

  private async callWithKey(
    apiKey: string,
    input: ProviderGenerationInput
  ): Promise<ProviderGenerationOutput> {
    if (input.attachments && input.attachments.length > 0) {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_REJECTED',
        message:
          'OpenRouter text routing is configured for text-extractable documents only. Switch to Gemini for image, audio, or scanned PDF attachments.',
        status: 422,
        retryable: false,
      });
    }

    const start = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), input.timeoutMs);
    const onExternalAbort = () => controller.abort();
    input.signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const payloadBase = {
        model: this.model,
        temperature: 0.1,
        max_tokens: 4096,
        messages: [
          { role: 'system', content: input.systemPrompt },
          { role: 'user', content: input.userPrompt },
        ],
      };

      let response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': this.siteUrl,
          'X-Title': this.appTitle,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          ...payloadBase,
          response_format: { type: 'json_object' },
        }),
      });

      // Some free OpenRouter models reject `response_format` with HTTP 400; retry cleanly once without it.
      if (response.status === 400) {
        response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'HTTP-Referer': this.siteUrl,
            'X-Title': this.appTitle,
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
          body: JSON.stringify(payloadBase),
        });
      }

      if (!response.ok) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get('retry-after'));
        if (response.status === 429) {
          throw new BriefReadyError({
            code: 'RATE_LIMITED',
            message: 'OpenRouter rate limit reached. Please wait before retrying.',
            status: 429,
            retryable: true,
            retryAfterMs,
          });
        }
        if (isTransientStatus(response.status)) {
          throw new BriefReadyError({
            code: 'AI_PROVIDER_UNAVAILABLE',
            message: 'OpenRouter service is temporarily unavailable. Your original request is preserved.',
            status: 503,
            retryable: true,
            retryAfterMs,
          });
        }
        throw new BriefReadyError({
          code: 'AI_PROVIDER_REJECTED',
          message: 'OpenRouter rejected the request. Check server API key, credits, and model ID.',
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
          message: 'OpenRouter returned an empty response. Your original request is preserved.',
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
          message: 'OpenRouter timed out before completing analysis. Your original request is preserved.',
          status: 504,
          retryable: true,
        });
      }
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'Unable to reach OpenRouter service. Your original request is preserved.',
        status: 503,
        retryable: true,
      });
    } finally {
      clearTimeout(timeoutId);
      input.signal?.removeEventListener('abort', onExternalAbort);
    }
  }
}
