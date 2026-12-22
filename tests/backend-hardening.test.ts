import { describe, expect, it } from 'vitest';
import { enforceBlueprintSectionBoundaries, OPEN_DECISION_TAG } from '@/lib/ai/blueprint-service';
import {
  analyzeChangeOrder,
  detectInventedNumericCommitments,
} from '@/lib/ai/change-order-service';
import type { DecisionClientFactory } from '@/lib/ai/decision-gate';
import { executeExtraction } from '@/lib/ai/extract-service';
import { FakeProvider } from '@/lib/ai/providers/fake';
import { runUnifiedUniversalAnalysis } from '@/lib/ai/universal-analysis-service';
import {
  clearCustomServiceCategories,
  getAllServiceCategories,
  registerServiceCategory,
} from '@/lib/domain/service-registry';
import { decodeSafePathParam } from '@/lib/http/cms-response';
import { resolveIdempotencyKey } from '@/lib/http/guard';
import { redactSensitiveValue } from '@/lib/logger';
import { computeCacheKeyHash } from '@/lib/mongodb/client';
import type { BriefResponse } from '@/lib/schemas/brief';
import {
  clearMemoryIdempotencyCache,
  computeRequestPayloadHash,
  lookupIdempotencyRecord,
  storeIdempotencyRecord,
} from '@/services/idempotency.service';
import { InMemoryUniversalRepo } from '@/services/universal-persistence.service';
import { GET as getDecisionApi } from '@/app/api/briefs/[briefId]/decisions/route';
import { POST as postAiDecision } from '@/app/api/ai/decision/route';
import {
  InMemoryDecisionWorkflowRepo,
  getDecisionWorkflowService,
} from '@/services/decision-workflow.service';
import { createRkMegaStoreBrief } from './fixtures/rk-mega-store';

function makeSampleExtractionJson(originalQuote: string) {
  return JSON.stringify({
    decision_gate: {
      project_type: 'website',
      ambiguity_severity: 3,
      has_clear_budget: false,
      has_hard_deadline: false,
      has_target_audience: false,
      has_deliverables: true,
      has_vague_adjectives: false,
      is_scope_creep_request: false,
    },
    confirmed_items: [
      {
        id: 'c1',
        category: 'Deliverable',
        detail: 'Build a landing page.',
        source_quote: originalQuote,
      },
      {
        id: 'c2',
        category: 'Functionality',
        detail: 'Includes full CMS, Stripe billing, and mobile app.',
        source_quote: originalQuote,
      },
    ],
    unclear_items: [],
    missing_decisions: [{ id: 'm1', field: 'Budget range', status: 'To be confirmed' }],
    definition_of_done: [
      { id: 'd1', text: 'Landing page delivered as requested.', derived_from_item_ids: ['c1'] },
      { id: 'd2', text: 'Loads under 200ms with 99.99% SLA.', derived_from_item_ids: ['c1'] },
      { id: 'd3', text: 'CMS and Stripe checkout live.', derived_from_item_ids: ['c2'] },
    ],
    client_questions: [],
    risk_alerts: [],
    conflicts: [],
  });
}

describe('Backend anti-hallucination, boundary guards & security hardening', () => {
  it('downgrades semantically overbroad confirmed claims and prunes unsupported DoD items via Decisions API', async () => {
    const reqText = 'Build a landing page for my dental clinic.';
    const fake = new FakeProvider(() => ({
      rawText: makeSampleExtractionJson('Build a landing page'),
      provider: 'fake',
      model: 'fake-extract-v2',
      durationMs: 10,
    }));

    const decisionFactory: DecisionClientFactory = () => ({
      decisions: {
        create: async (payload) => {
          const qs = payload.questions as Record<string, unknown>;
          if ('entail_0' in qs) {
            return {
              answers: {
                entail_0: { type: 'noul', noul: 0.96 },
                overbroad_0: { type: 'noul', noul: 0.05 },
                entail_1: { type: 'noul', noul: 0.12 },
                overbroad_1: { type: 'noul', noul: 0.2 },
                dod_0: { type: 'noul', noul: 0.95 },
                dod_1: { type: 'noul', noul: 0.18 },
                dod_2: { type: 'noul', noul: 0.85 },
              },
              usage: { total_input_tokens: 280, total_output_tokens: 0 },
            };
          }
          return {
            answers: {
              has_clear_budget: { type: 'noul', noul: 0.02 },
              has_hard_deadline: { type: 'noul', noul: 0.01 },
              has_target_audience: { type: 'noul', noul: 0.88 },
              has_deliverables: { type: 'noul', noul: 0.97 },
              has_vague_adjectives: { type: 'noul', noul: 0.08 },
              has_prompt_injection: { type: 'noul', noul: 0.01 },
              in_scope_project_category: { type: 'noul', noul: 0.99 },
              project_type: { type: 'choice', choice: 'website', confidence: 0.99 },
            },
            usage: { total_input_tokens: 180, total_output_tokens: 0 },
          };
        },
      },
    });

    const result = await executeExtraction(
      { original_request: reqText },
      {
        routerOptions: { providers: { fake } },
        decisionClientFactory: decisionFactory,
      }
    );

    expect(result.provider_metadata.prompt_version).toBe('2.0.0');
    expect(result.confirmed_items.map((c) => c.id)).toEqual(['c1']);
    expect(result.unclear_items.some((u) => u.downgraded_from_confirmed)).toBe(true);
    expect(result.validation_warnings.some((w) => w.code === 'SEMANTIC_OVERREACH')).toBe(true);
    expect(result.validation_warnings.some((w) => w.code === 'UNSUPPORTED_DOD')).toBe(true);
    expect(result.validation_warnings.some((w) => w.code === 'INVALID_DOD_REF')).toBe(true);
    expect(result.definition_of_done.map((d) => d.id)).toEqual(['d1']);
    expect(result.decision_2_signals?.claim_entailment?.downgraded_item_ids).toEqual(['c2']);
  });

  it('rejects safety-blocked input with 422 SAFETY_BLOCKED during extraction', async () => {
    const fake = new FakeProvider(() => ({
      rawText: makeSampleExtractionJson('Build a landing page'),
      provider: 'fake',
      model: 'fake-extract-v2',
      durationMs: 5,
    }));
    const blockingFactory: DecisionClientFactory = () => ({
      decisions: {
        create: async () => ({
          prompt_feedback: { block_reason: 'SAFETY', block_reason_message: 'Blocked' },
        }),
      },
    });

    await expect(
      executeExtraction(
        { original_request: 'Build a landing page' },
        { routerOptions: { providers: { fake } }, decisionClientFactory: blockingFactory }
      )
    ).rejects.toMatchObject({ code: 'SAFETY_BLOCKED', status: 422 });
  });

  it('downgrades unverified change-order deltas and neutralizes invented pricing estimates', async () => {
    const baseline: BriefResponse = createRkMegaStoreBrief();
    const fake = new FakeProvider(() => ({
      rawText: JSON.stringify({
        is_scope_change_detected: true,
        deltas: [
          {
            id: 'co1',
            change_type: 'added',
            summary: 'Add 5 extra promo pages',
            source_quote: 'please add a WhatsApp chatbot',
            related_baseline_ids: [],
            impact_note: 'Estimated extra cost $500 and 2 weeks.',
          },
          {
            id: 'co2',
            change_type: 'added',
            summary: 'Add fabricated mobile game',
            source_quote: 'quote that does not exist in followup',
            related_baseline_ids: [],
            impact_note: 'Extra cost $900.',
          },
        ],
        draft_change_order_note: 'We can add this for $500 extra in 2 weeks.',
      }),
      provider: 'fake',
      model: 'fake-co',
      durationMs: 12,
    }));

    expect(detectInventedNumericCommitments('Extra cost $500 and 2 weeks.', 'add chatbot')).toEqual([
      '$500',
      '2 weeks',
    ]);

    const res = await analyzeChangeOrder({
      baseline,
      followupRequest: 'Also please add a WhatsApp chatbot to the site.',
      routerOptions: { providers: { fake } },
    });

    expect(res.deltas[0]?.verified).toBe(true);
    expect(res.deltas[0]?.impact_note).toContain('To be confirmed');
    expect(res.deltas[1]?.verified).toBe(false);
    expect(res.deltas[1]?.change_type).toBe('unclear_change');
    expect(res.draft_change_order_note).toContain('Review Notice');
    expect((res.validation_warnings ?? []).length).toBeGreaterThanOrEqual(3);
  });

  it('redacts leaked secrets, neutralizes guarantees, and restores open-decision tags in Blueprint guard', () => {
    const guarded = enforceBlueprintSectionBoundaries(
      'DECISIONS.md',
      'Connect mongodb+srv://admin:secret@cluster.example.net/prod for guaranteed 10,000 visitors.',
      'fallback content that is long enough',
      2
    );
    expect(guarded.sanitized).toBe(true);
    expect(guarded.content).not.toContain('mongodb+srv://');
    expect(guarded.content).toContain('[REDACTED_SECRET]');
    expect(guarded.content).not.toContain('guaranteed 10,000 visitors');
    expect(guarded.content).toContain(OPEN_DECISION_TAG);
  });

  it('invalidates Universal V2.1 cache when prompt_version changes and downgrades numeric overreach', async () => {
    const repo = new InMemoryUniversalRepo(true);
    const requestText = 'Build a landing page for a bakery.';

    // Seed stale v2.1.0 record
    const stale = await runUnifiedUniversalAnalysis({
      projectId: 'proj_cache_ver',
      originalRequest: requestText,
      repo,
      routerOptions: {
        providers: {
          fake: new FakeProvider(() => ({
            rawText: JSON.stringify({
              summary_workstreams: ['web_software'],
              requirements: [
                {
                  id: 'r1',
                  description: 'Build a 12-page website costing $5000',
                  category: 'Deliverable',
                  workstream: 'web_software',
                  source_quote: 'Build a landing page',
                  classification: 'confirmed',
                  confidence: 0.9,
                },
              ],
              additional_questions: [],
              conflict_notes: [],
            }),
            provider: 'fake',
            model: 'fake-u',
            durationMs: 2,
          })),
        },
      },
    });
    expect(stale.prompt_version).toBe('2.2.0');
    expect(stale.structured_requirements[0]?.classification).toBe('unclear');
    expect(stale.structured_requirements[0]?.evidence_verified).toBe(false);

    // Mutate stored prompt_version to simulate older deploy -> next call MUST bypass cache
    await repo.saveAnalysis({ ...stale, prompt_version: '2.1.0' });
    const refreshed = await runUnifiedUniversalAnalysis({
      projectId: 'proj_cache_ver',
      originalRequest: requestText,
      repo,
      routerOptions: {
        providers: {
          fake: new FakeProvider(() => ({
            rawText: JSON.stringify({
              summary_workstreams: ['web_software'],
              requirements: [],
              additional_questions: [],
              conflict_notes: [],
            }),
            provider: 'fake',
            model: 'fake-u-refresh',
            durationMs: 2,
          })),
        },
      },
    });
    expect(refreshed.cache_hit).toBe(false);
    expect(refreshed.analysis_revision).toBe(2);
  });

  it('redacts URIs, JWTs, ciphertext, and hashes connection keys uniquely without prefix collisions', () => {
    const fakeJwt =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
    const sanitized = redactSensitiveValue({
      ciphertext: 'abc123',
      followup_request: 'private text',
      input_tokens: 420,
      output_tokens: 85,
      total_tokens: 505,
      note: `uri=mongodb+srv://u:p@host.mongodb.net/db jwt=${fakeJwt}`,
    }) as Record<string, unknown>;

    expect(sanitized.ciphertext).toBe('[REDACTED]');
    expect(sanitized.followup_request).toBe('[REDACTED]');
    expect(sanitized.input_tokens).toBe(420);
    expect(sanitized.output_tokens).toBe(85);
    expect(sanitized.total_tokens).toBe(505);
    expect(String(sanitized.note)).not.toContain('mongodb+srv://');
    expect(String(sanitized.note)).not.toContain(fakeJwt);

    const poisonedToken = redactSensitiveValue({
      input_tokens: `${'AIza'}SyFakeStringShouldRedact123456789`,
    }) as Record<string, unknown>;
    expect(poisonedToken.input_tokens).toBe('[REDACTED]');

    const h1 = computeCacheKeyHash('mongodb+srv://cluster.example/db1');
    const h2 = computeCacheKeyHash('mongodb+srv://cluster.example/db2');
    expect(h1).not.toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it('validates Idempotency-Key header format strictly and blocks unauthenticated IDOR on workspace resources', async () => {
    expect(
      resolveIdempotencyKey(new Request('http://localhost/test', { headers: { 'idempotency-key': 'idem_12345678' } }))
    ).toBe('idem_12345678');
    expect(() =>
      resolveIdempotencyKey(new Request('http://localhost/test', { headers: { 'idempotency-key': 'bad!' } }))
    ).toThrow();

    // Unauthenticated POST /api/ai/decision with workspace_id MUST return 401
    const resDecision = await postAiDecision(
      new Request('http://localhost/api/ai/decision', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          original_request: 'Build a landing page.',
          workspace_id: '11111111-1111-4111-8111-111111111111',
        }),
      })
    );
    expect(resDecision.status).toBe(401);
    expect(resDecision.headers.get('X-Request-Id')).toBeTruthy();
    expect(resDecision.headers.get('X-Content-Type-Options')).toBe('nosniff');

    // Unauthenticated GET /api/briefs/[briefId]/decisions omitting ?workspace_id= MUST return 401 if brief belongs to a workspace!
    const brief = createRkMegaStoreBrief();
    const sharedRepo = new InMemoryDecisionWorkflowRepo(false);
    await getDecisionWorkflowService().getOrInitializeState({
      briefId: 'idor_test_brief',
      workspaceId: '11111111-1111-4111-8111-111111111111',
      brief,
    });
    expect(await sharedRepo.findOwnerWorkspaceId('idor_test_brief')).toBe(
      '11111111-1111-4111-8111-111111111111'
    );

    const idorRes = await getDecisionApi(
      new Request('http://localhost/api/briefs/idor_test_brief/decisions'),
      { params: Promise.resolve({ briefId: 'idor_test_brief' }) }
    );
    expect(idorRes.status).toBe(401);
  });

  it('replays identical Idempotency-Key payloads and rejects mismatched payloads with 409', async () => {
    clearMemoryIdempotencyCache();
    const scope = 'briefs.save:user_test';
    const key = 'idem_replay_check_001';
    const h1 = computeRequestPayloadHash({ title: 'Clinic site' });
    const h2 = computeRequestPayloadHash({ title: 'Different project' });

    await storeIdempotencyRecord({
      scope,
      idempotencyKey: key,
      requestSha256: h1,
      statusCode: 201,
      responseBody: { brief: { id: 'b1' } },
    });

    const replay = await lookupIdempotencyRecord(scope, key, h1);
    expect(replay).toEqual({ statusCode: 201, body: { brief: { id: 'b1' } } });

    await expect(lookupIdempotencyRecord(scope, key, h2)).rejects.toMatchObject({
      code: 'CONFLICT',
      status: 409,
    });
  });

  it('blocks built-in service category overrides, caps custom registry, and safely rejects malformed path params', () => {
    clearCustomServiceCategories();
    const baseDef = {
      label: 'Custom Test',
      shortLabel: 'Custom',
      subServices: ['Custom'],
      keywords: [{ pattern: /\bcustom\b/i, weight: 2, label: 'custom' }],
      fields: [],
      productionSteps: [],
      promptTemplateSections: [],
    };
    expect(() => registerServiceCategory({ id: 'web_software', ...baseDef })).toThrow();

    for (let i = 0; i < 60; i += 1) {
      registerServiceCategory({ id: `custom_${i}`, ...baseDef });
    }
    // 10 built-ins + 50 capped custom entries = 60 max
    expect(getAllServiceCategories().length).toBe(60);
    clearCustomServiceCategories();

    expect(decodeSafePathParam('key_123')).toBe('key_123');
    expect(() => decodeSafePathParam('%E0%A4%A', 'keyId')).toThrow();
    try {
      decodeSafePathParam('%E0%A4%A', 'keyId');
    } catch (err) {
      expect(err).toMatchObject({ code: 'INVALID_REQUEST', status: 400 });
    }
  });
});
