import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeExtraction } from '@/lib/ai/extract-service';
import { FakeProvider } from '@/lib/ai/providers/fake';
import { clearCooldownsForTests, routeStructuredGeneration } from '@/lib/ai/router';
import { BriefReadyError } from '@/lib/ai/types';
import { MAX_REQUEST_CHARS } from '@/lib/schemas/brief';

function validModelJson(quote = 'Build a modern website quickly for my business.') {
  return JSON.stringify({
    decision_gate: {
      project_type: 'website',
      ambiguity_severity: 4,
      has_clear_budget: false,
      has_hard_deadline: false,
      has_target_audience: false,
      has_deliverables: true,
      has_vague_adjectives: true,
      is_scope_creep_request: false,
    },
    confirmed_items: [
      {
        id: 'c1',
        category: 'Deliverable',
        detail: 'A website is requested for the business.',
        source_quote: quote,
      },
    ],
    unclear_items: [
      {
        id: 'u1',
        term: 'modern',
        reason: 'Style reference missing.',
        source_quote: 'modern',
      },
    ],
    missing_decisions: [
      { id: 'm1', field: 'Budget range', status: 'To be confirmed' },
    ],
    definition_of_done: [
      {
        id: 'd1',
        text: 'Website deliverable matches confirmed requirements.',
        derived_from_item_ids: ['c1'],
      },
    ],
    client_questions: [
      {
        id: 'q1',
        question: 'What budget range do you have in mind?',
        priority: 'high',
        reason: 'Budget is absent.',
        source_refs: ['m1'],
      },
    ],
    risk_alerts: [],
    conflicts: [],
  });
}

afterEach(() => {
  clearCooldownsForTests();
  vi.restoreAllMocks();
});

describe('executeExtraction integration', () => {
  it('returns verified canonical brief for valid fake provider output', async () => {
    const fake = new FakeProvider(() => ({
      rawText: validModelJson(),
      provider: 'fake',
      model: 'fake-1',
      durationMs: 12,
    }));

    const result = await executeExtraction(
      { original_request: 'Build a modern website quickly for my business.' },
      { routerOptions: { providers: { fake } } }
    );

    expect(result.schema_version).toBe('1.0');
    expect(result.confirmed_items).toHaveLength(1);
    expect(result.confirmed_items[0]?.verified).toBe(true);
    expect(result.missing_decisions[0]?.status).toBe('To be confirmed');
    expect(result.decision_gate.is_scope_creep_request).toBe(false);
  });

  it('rejects empty input with INVALID_REQUEST', async () => {
    await expect(executeExtraction({ original_request: '   ' })).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
      status: 400,
    });
  });

  it('rejects oversized input with REQUEST_TOO_LARGE', async () => {
    await expect(
      executeExtraction({ original_request: 'x'.repeat(MAX_REQUEST_CHARS + 1) })
    ).rejects.toMatchObject({
      code: 'REQUEST_TOO_LARGE',
      status: 413,
    });
  });

  it('returns 422 MODEL_OUTPUT_INVALID for malformed JSON', async () => {
    const fake = new FakeProvider(() => ({
      rawText: 'not valid json {{{',
      provider: 'fake',
      model: 'fake-1',
      durationMs: 5,
    }));

    await expect(
      executeExtraction(
        { original_request: 'Build a website.' },
        { routerOptions: { providers: { fake } } }
      )
    ).rejects.toMatchObject({
      code: 'MODEL_OUTPUT_INVALID',
      status: 422,
    });
  });

  it('never logs raw client text in operational logs', async () => {
    const secretPhrase = 'CONFIDENTIAL_PROJECT_OMEGA_9981';
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const fake = new FakeProvider(() => ({
      rawText: validModelJson(secretPhrase),
      provider: 'fake',
      model: 'fake-1',
      durationMs: 4,
    }));

    await executeExtraction(
      { original_request: `${secretPhrase} modern website` },
      { routerOptions: { providers: { fake } } }
    );

    const allLogs = [...logSpy.mock.calls, ...warnSpy.mock.calls].flat().join(' ');
    expect(allLogs).not.toContain(secretPhrase);
  });
});

describe('provider router safety & retries', () => {
  it('never falls back across providers when ALLOW_CLOUD_FALLBACK is false', async () => {
    process.env.ALLOW_CLOUD_FALLBACK = 'false';

    const geminiDown = new FakeProvider(() => {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'Gemini unavailable',
        status: 503,
        retryable: true,
      });
    });

    const groqSecondary = new FakeProvider(() => ({
      rawText: validModelJson(),
      provider: 'groq',
      model: 'qwen/qwen3.8-27b',
      durationMs: 10,
    }));

    await expect(
      routeStructuredGeneration(
        { systemPrompt: 'sys', userPrompt: 'usr' },
        {
          preferredProvider: 'gemini',
          allowCloudFallback: true,
          maxRetries: 0,
          providers: { gemini: geminiDown, groq: groqSecondary },
        }
      )
    ).rejects.toMatchObject({ code: 'AI_PROVIDER_UNAVAILABLE' });

    expect(geminiDown.callCount).toBe(1);
    expect(groqSecondary.callCount).toBe(0);
  });

  it('retries transient timeout errors with bounded attempts', async () => {
    let calls = 0;
    const flaky = new FakeProvider(() => {
      calls += 1;
      if (calls === 1) {
        throw new BriefReadyError({
          code: 'AI_PROVIDER_TIMEOUT',
          message: 'Timed out',
          status: 504,
          retryable: true,
        });
      }
      return {
        rawText: validModelJson(),
        provider: 'fake',
        model: 'fake-1',
        durationMs: 8,
      };
    });

    const result = await routeStructuredGeneration(
      { systemPrompt: 'sys', userPrompt: 'usr' },
      {
        maxRetries: 2,
        baseDelayMs: 1,
        sleepFn: async () => {},
        providers: { fake: flaky },
      }
    );

    expect(result.attempts).toBe(2);
    expect(flaky.callCount).toBe(2);
  });

  it('does not retry non-retryable rejection errors and sets cooldown on 429', async () => {
    const rejected = new FakeProvider(() => {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_REJECTED',
        message: 'Bad auth',
        status: 502,
        retryable: false,
      });
    });

    await expect(
      routeStructuredGeneration(
        { systemPrompt: 'sys', userPrompt: 'usr' },
        {
          maxRetries: 3,
          sleepFn: async () => {},
          providers: { fake: rejected },
        }
      )
    ).rejects.toMatchObject({ code: 'AI_PROVIDER_REJECTED' });
    expect(rejected.callCount).toBe(1);

    const rateLimited = new FakeProvider(() => {
      throw new BriefReadyError({
        code: 'RATE_LIMITED',
        message: '429',
        status: 429,
        retryable: true,
        retryAfterMs: 5000,
      });
    });

    await expect(
      routeStructuredGeneration(
        { systemPrompt: 'sys', userPrompt: 'usr' },
        {
          maxRetries: 0,
          sleepFn: async () => {},
          providers: { fake: rateLimited },
        }
      )
    ).rejects.toMatchObject({ code: 'RATE_LIMITED' });

    // Second call immediately hits process-local cooldown without invoking provider
    await expect(
      routeStructuredGeneration(
        { systemPrompt: 'sys', userPrompt: 'usr' },
        {
          maxRetries: 0,
          sleepFn: async () => {},
          providers: { fake: rateLimited },
        }
      )
    ).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(rateLimited.callCount).toBe(1);
  });
});
