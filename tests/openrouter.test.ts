import { afterEach, describe, expect, it, vi } from 'vitest';
import { OpenRouterProvider } from '@/lib/ai/providers/openrouter';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('OpenRouterProvider', () => {
  it('sends Authorization, HTTP-Referer, and X-Title headers and returns content', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"ok":true}' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const provider = new OpenRouterProvider({
      apiKey: 'test-or-key',
      model: 'test/free-model:free',
      siteUrl: 'http://127.0.0.1:3000',
      appTitle: 'BriefReady',
    });

    const out = await provider.generateStructured({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      timeoutMs: 5000,
    });

    expect(out.provider).toBe('openrouter');
    expect(out.model).toBe('test/free-model:free');
    expect(out.rawText).toBe('{"ok":true}');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer test-or-key');
    expect(headers['HTTP-Referer']).toBe('http://127.0.0.1:3000');
    expect(headers['X-Title']).toBe('BriefReady');
  });

  it('rejects multimodal attachments cleanly with 422', async () => {
    const provider = new OpenRouterProvider({
      apiKey: 'test-or-key',
      model: 'test/free-model:free',
    });

    await expect(
      provider.generateStructured({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        timeoutMs: 5000,
        attachments: [
          {
            name: 'shot.png',
            mimeType: 'image/png',
            base64Data: 'AAAA',
            sizeBytes: 3,
            kind: 'image',
          },
        ],
      })
    ).rejects.toMatchObject({
      code: 'AI_PROVIDER_REJECTED',
      status: 422,
    });
  });

  it('maps HTTP 429 to retryable RATE_LIMITED error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('rate limited', {
          status: 429,
          headers: { 'retry-after': '5' },
        })
      )
    );

    const provider = new OpenRouterProvider({
      apiKey: 'test-or-key',
      model: 'test/free-model:free',
    });

    await expect(
      provider.generateStructured({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        timeoutMs: 5000,
      })
    ).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      status: 429,
      retryable: true,
    });
  });
});
