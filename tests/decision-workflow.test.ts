import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildPreGenerationValidationReport,
  computeDecisionCompletionPct,
  computeSourceSha256,
  extractBudgetAndTimelineSignals,
} from '@/lib/domain/decision-builder';
import { PROMPT_SECTION_DEFINITIONS } from '@/lib/schemas/decision-workflow';
import { FakeProvider } from '@/lib/ai/providers/fake';
import { BriefReadyError } from '@/lib/ai/types';
import {
  DecisionWorkflowService,
  InMemoryDecisionWorkflowRepo,
} from '@/services/decision-workflow.service';
import { createRkMegaStoreBrief, RK_MEGA_STORE_REQUEST } from './fixtures/rk-mega-store';

function buildValid30SectionsJson(overrides?: Partial<Record<string, string>>): string {
  const sections = PROMPT_SECTION_DEFINITIONS.map((def) => {
    let content = `Concrete implementation requirements for ${def.title}. Must pass automated integration checks with HTTP 200 responses and WCAG AA contrast. [REQ-c1]`;
    if (def.id === 'business_objectives') {
      content =
        'Use organic marketing/SEO foundations only without paid advertising expenditure and without promising guaranteed monthly traffic numbers. [DEC-dec_conflict_conf1]';
    }
    if (def.id === 'approved_functional_requirements') {
      content =
        'Build the RK Mega Store online storefront for groceries and household products [REQ-c1]. Support UPI/cards/net banking/wallets via a standard-fee payment gateway [DEC-dec_missing_m1]. Include GST-compliant PDF invoice download on every completed order [USER-user_req_gst].';
    }
    if (def.id === 'integrations_and_external_dependencies') {
      content =
        'Payment Gateway: integrate gateway with standard transaction fees [DEC-dec_missing_m1]. Delivery & Fulfillment: DEFERRED (Phase 2 — launch store pickup initially) [DEC-dec_missing_m2].';
    }
    if (def.id === 'development_phases') {
      content =
        'Phase 1 (MVP): Storefront, standard-fee payment gateway [DEC-dec_missing_m1], GST PDF invoice [USER-user_req_gst]. Phase 2 (DEFERRED): Delivery & order fulfillment integration [DEC-dec_missing_m2].';
    }
    if (def.id === 'acceptance_criteria') {
      content =
        '1. When checkout completes, system must return HTTP 200 and generate a GST PDF invoice within 2 seconds. 2. WCAG 2.2 AA contrast >= 4.5:1 verified on all storefront views. [REQ-c1]';
    }
    if (def.id === 'budget_and_timeline_constraints') {
      content =
        'Project budget range and launch deadline remain unresolved pending client approval. Zero paid advertising spend is prioritized. [DEC-dec_conflict_conf1]';
    }
    if (def.id === 'unresolved_decisions') {
      content =
        'Pending / Unresolved (To be confirmed before launch): Product Catalogue Source (SKUs, pricing, photos), Project Budget Range, and final launch date. Do not invent vendor names or pricing.';
    }
    if (def.id === 'assumptions_and_recommendations') {
      content =
        '[AI-REC] Recommendation (not user-approved): Start with Razorpay or Stripe standard pricing after merchant KYC; treat organic SEO as a long-term acquisition channel rather than a fixed visitor guarantee.';
    }
    if (overrides?.[def.id]) {
      content = overrides[def.id]!;
    }
    return {
      id: def.id,
      content,
      source_refs: ['REQ-c1', 'DEC-dec_conflict_conf1', 'DEC-dec_missing_m1', 'AI-REC'],
    };
  });
  return JSON.stringify({ sections });
}

function makeSeqFakeProvider(responses: string[], model: string): FakeProvider {
  let idx = 0;
  return new FakeProvider(
    () => {
      const rawText = responses[Math.min(idx, responses.length - 1)]!;
      idx += 1;
      return { rawText, provider: 'fake', model, durationMs: 5 };
    },
    { model }
  );
}

describe('Decision Gate + LLM Prompt Generator — RK Mega Store E2E (TEST 1..14)', () => {
  let repo: InMemoryDecisionWorkflowRepo;
  let service: DecisionWorkflowService;

  beforeEach(() => {
    repo = new InMemoryDecisionWorkflowRepo(true);
    service = new DecisionWorkflowService(repo);
  });

  it('TEST 1–14: complete ANALYZE → DECIDE → APPROVE → GENERATE → VALIDATE → INVALIDATE → VERSION COMPARE → PERSIST → RETRY lifecycle', async () => {
    // TEST 1 & 2: Original RK Mega Store request contains conflict + missing decisions + unclear term
    const brief = createRkMegaStoreBrief();
    expect(brief.original_request).toBe(RK_MEGA_STORE_REQUEST);
    expect(brief.conflicts).toHaveLength(1);
    expect(brief.conflicts[0]!.summary).toContain('Marketing Budget');
    expect(brief.missing_decisions.length).toBeGreaterThanOrEqual(3);
    expect(brief.unclear_items[0]!.term).toBe('premium');

    // TEST 3: Open separate Decision Gate state (zero auto-selected decisions!)
    let state = await service.getOrInitializeState({
      briefId: brief.request_id,
      brief,
      projectName: 'RK Mega Store Ecommerce',
    });
    const expectedHash = await computeSourceSha256(RK_MEGA_STORE_REQUEST);
    expect(state.source_sha256).toBe(expectedHash);
    expect(state.decisions.every((d) => d.selected_option_id === null && d.decision_source === 'unanswered')).toBe(true);
    expect(computeDecisionCompletionPct(state.decisions)).toBe(0);

    // TEST 4: Resolve marketing budget conflict
    const conflictDec = state.decisions.find((d) => d.kind === 'conflict')!;
    expect(conflictDec).toBeTruthy();
    state = await service.saveDecisions({
      briefId: brief.request_id,
      updates: [
        {
          decision_id: conflictDec.id,
          selected_option_id: 'organic_only',
          custom_answer: 'Focus on SEO and WhatsApp referral links; zero paid ads.',
          status: 'approved',
        },
      ],
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });
    expect(state.decisions.find((d) => d.id === conflictDec.id)?.status).toBe('approved');
    expect(state.decisions.find((d) => d.id === conflictDec.id)?.history).toHaveLength(1);

    // TEST 5: Resolve payment gateway (approved) and delivery (deferred)
    state = await service.saveDecisions({
      briefId: brief.request_id,
      updates: [
        {
          decision_id: 'dec_missing_m1',
          selected_option_id: 'standard_gateway',
          custom_answer: 'Standard gateway transaction fees accepted by merchant.',
          status: 'approved',
        },
        {
          decision_id: 'dec_missing_m2',
          selected_option_id: 'defer_delivery',
          custom_answer: 'Store pickup in MVP; courier integration deferred to Phase 2.',
          status: 'deferred',
        },
      ],
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });
    expect(state.decisions.find((d) => d.id === 'dec_missing_m1')?.status).toBe('approved');
    expect(state.decisions.find((d) => d.id === 'dec_missing_m2')?.status).toBe('deferred');

    // TEST 6: Add custom user-added requirement (must be flagged origin='user_added', evidence_verified=false)
    state = await service.applyRequirementOperations({
      briefId: brief.request_id,
      operations: [
        {
          action: 'add_custom',
          category: 'Functionality',
          description: 'Include GST-compliant PDF invoice download on every completed order.',
          priority: 'high',
          acceptance_criteria: ['Customer downloads PDF invoice within 2 seconds.'],
        },
      ],
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });
    expect(state.user_added_requirements).toHaveLength(1);
    const customId = state.user_added_requirements[0]!.id;
    expect(state.user_added_requirements[0]!.origin).toBe('user_added');

    // Editing an extracted requirement drops verbatim evidence_verified flag
    state = await service.applyRequirementOperations({
      briefId: brief.request_id,
      operations: [
        {
          action: 'update_approval',
          requirement_id: 'c2',
          description: 'Support UPI and card payments with merchant absorbing standard gateway fees.',
          status: 'approved',
        },
      ],
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });
    const editedC2 = state.approvals.find((a) => a.requirement_id === 'c2')!;
    expect(editedC2.human_edited).toBe(true);
    expect(editedC2.evidence_verified).toBe(false);

    // TEST 7: Explicit Approve Requirements
    state = await service.applyRequirementOperations({
      briefId: brief.request_id,
      operations: [{ action: 'approve_all_ready' }],
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });
    expect(state.requirements_approved_at).toBeTruthy();

    // Check pre-generation validation report honesty
    const report = buildPreGenerationValidationReport(brief, state);
    expect(report.some((r) => r.label.includes('Payment Gateway') && r.status === 'confirmed')).toBe(true);
    expect(report.some((r) => r.label.includes('Delivery') && r.status === 'deferred')).toBe(true);
    expect(report.some((r) => r.label.includes('Catalogue') && r.status === 'unresolved')).toBe(true);

    // TEST 8, 9 & 10: Generate Complete Development Prompt (v1) + validate reflection & disclosures
    const v1Provider = makeSeqFakeProvider(
      [
        buildValid30SectionsJson({
          approved_functional_requirements: `Build the RK Mega Store online storefront for groceries and household products [REQ-c1]. Support UPI and card payments via standard-fee gateway [DEC-dec_missing_m1] [REQ-c2]. Include GST-compliant PDF invoice download on every completed order [USER-${customId}].`,
        }),
      ],
      'fake-llm-v1'
    );

    const genV1 = await service.generatePromptVersion({
      briefId: brief.request_id,
      brief,
      mode: 'complete_development',
      additionalInstructions: 'Keep Phase 1 focused on responsive web storefront.',
      routerOptions: { providers: { fake: v1Provider } },
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });

    expect(genV1.version.version_number).toBe(1);
    expect(genV1.version.sections).toHaveLength(30);
    expect(genV1.version.is_outdated).toBe(false);
    expect(genV1.version.validation_result.status).toBe('passed');
    expect(genV1.version.full_markdown).toContain('organic marketing');
    expect(genV1.version.full_markdown).toContain('standard transaction fees');
    expect(genV1.version.full_markdown).toContain('DEFERRED');
    expect(genV1.version.full_markdown).toContain('Product Catalogue Source');
    expect(genV1.version.full_markdown).toContain(customId);

    // TEST 11: Change an approved decision -> old prompt v1 MUST be marked outdated!
    state = await service.saveDecisions({
      briefId: brief.request_id,
      updates: [
        {
          decision_id: 'dec_missing_m1',
          selected_option_id: 'manual_upi',
          custom_answer: 'Switch Phase 1 to manual UPI QR confirmation.',
          status: 'approved',
        },
      ],
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });
    expect(state.prompt_versions[0]!.is_outdated).toBe(true);
    expect(state.decision_revision).toBeGreaterThan(genV1.version.decision_revision);

    // TEST 12: Generate v2 and verify BOTH versions remain preserved and comparable
    const v2Provider = makeSeqFakeProvider(
      [
        buildValid30SectionsJson({
          approved_functional_requirements: `Build RK Mega Store online storefront [REQ-c1]. Use manual UPI QR confirmation for Phase 1 [DEC-dec_missing_m1] [REQ-c2]. Include GST-compliant PDF invoice download [USER-${customId}].`,
        }),
      ],
      'fake-llm-v2'
    );
    const genV2 = await service.generatePromptVersion({
      briefId: brief.request_id,
      brief,
      mode: 'complete_development',
      routerOptions: { providers: { fake: v2Provider } },
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });

    expect(genV2.version.version_number).toBe(2);
    expect(genV2.state.prompt_versions).toHaveLength(2);
    expect(genV2.state.prompt_versions[0]!.full_markdown).toContain('manual UPI QR');
    expect(genV2.state.prompt_versions[1]!.full_markdown).toContain('standard transaction fees');
    expect(genV2.state.prompt_versions[1]!.is_outdated).toBe(true);

    // TEST 13: Reload from repository (simulating page refresh) -> all decisions & versions persist
    const reloaded = await service.getOrInitializeState({ briefId: brief.request_id });
    expect(reloaded.prompt_versions).toHaveLength(2);
    expect(reloaded.user_added_requirements).toHaveLength(1);
    expect(reloaded.decisions.find((d) => d.id === 'dec_missing_m1')?.selected_option_id).toBe('manual_upi');
    expect(reloaded.audit_events.length).toBeGreaterThanOrEqual(6);

    // TEST 14: Failed LLM request logs failure record without corrupting existing versions, and retry succeeds
    const failingProvider = {
      id: 'fake' as const,
      model: 'fake-fail',
      isConfigured: () => true,
      generateStructured: async () => {
        throw new BriefReadyError({
          code: 'AI_PROVIDER_UNAVAILABLE',
          message: 'Simulated LLM outage',
          status: 503,
          retryable: true,
        });
      },
    };
    await expect(
      service.generatePromptVersion({
        briefId: brief.request_id,
        brief,
        mode: 'mvp_development',
        routerOptions: { providers: { fake: failingProvider }, maxRetries: 0 },
        actor: { id: 'usr_1', name: 'Yuvraj' },
      })
    ).rejects.toMatchObject({ code: 'AI_PROVIDER_UNAVAILABLE', status: 503 });

    const afterFail = await service.getOrInitializeState({ briefId: brief.request_id });
    expect(afterFail.prompt_versions).toHaveLength(2);
    expect(afterFail.prompt_generations[0]!.status).toBe('failed');

    // Retry succeeds -> v3 created cleanly
    const retryProvider = makeSeqFakeProvider(
      [
        buildValid30SectionsJson({
          approved_functional_requirements: `MVP storefront [REQ-c1], manual UPI QR [DEC-dec_missing_m1] [REQ-c2], GST invoice [USER-${customId}].`,
        }),
      ],
      'fake-llm-retry'
    );
    const genV3 = await service.generatePromptVersion({
      briefId: brief.request_id,
      brief,
      mode: 'mvp_development',
      routerOptions: { providers: { fake: retryProvider } },
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });
    expect(genV3.version.version_number).toBe(3);
    expect(genV3.state.prompt_versions).toHaveLength(3);
  });

  it('flags validation failure honestly when LLM introduces unsupported guarantee or omits approved requirement', async () => {
    const brief = createRkMegaStoreBrief();
    await service.getOrInitializeState({ briefId: brief.request_id, brief });
    await service.applyRequirementOperations({
      briefId: brief.request_id,
      operations: [{ action: 'update_approval', requirement_id: 'c1', status: 'approved' }],
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });

    const badJson = buildValid30SectionsJson({
      business_objectives: 'We deliver guaranteed 10,000 visitors in month one.',
    });
    const fake = makeSeqFakeProvider([badJson, badJson], 'fake-bad');
    const result = await service.generatePromptVersion({
      briefId: brief.request_id,
      brief,
      mode: 'complete_development',
      routerOptions: { providers: { fake } },
      actor: { id: 'usr_1', name: 'Yuvraj' },
    });

    expect(result.version.validation_result.status).toBe('failed');
    expect(result.version.validation_result.regenerated_once).toBe(true);
    expect(
      result.version.validation_result.checks.find((c) => c.key === 'no_unsupported_claims')?.status
    ).toBe('failed');
  });

  it('does not falsely match substrings like "Doctors" or "marketing" as budget or timeline signals', () => {
    const brief = createRkMegaStoreBrief();
    brief.confirmed_items = [
      {
        id: 'c_pages',
        category: 'Deliverable',
        detail: 'Home, Services, Doctors, Insurance, and Contact pages',
        source_quote: 'Home, Services, Doctors, Insurance, and Contact pages',
        verified: true,
        dismissed: false,
        human_edited: false,
      },
      {
        id: 'c_site',
        category: 'Deliverable',
        detail: '5-page marketing website',
        source_quote: '5-page marketing website',
        verified: true,
        dismissed: false,
        human_edited: false,
      },
    ];
    brief.missing_decisions = [];

    const signals = extractBudgetAndTimelineSignals(brief);
    expect(signals.budgetConfirmed).toBe(false);
    expect(signals.budget).toBeNull();
    expect(signals.timelineConfirmed).toBe(false);
    expect(signals.timeline).toBeNull();
  });
});
