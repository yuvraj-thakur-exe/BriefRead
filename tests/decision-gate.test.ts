import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  INTAKE_DECISION_QUESTIONS,
  assertValidDecisionQuestionKeys,
  auditExtractedClaimsWithDecision2,
  auditPromptBoundariesWithDecision2,
  detectBimodalScoreDistribution,
  evaluateChangeOrderDecision2,
  evaluateDecision2,
  mapDecisionAnswers,
  mapScoreAnswer,
  resolveDecisionThresholds,
  sanitizeDecisionQuestionKey,
  type DecisionClientFactory,
} from '@/lib/ai/decision-gate';

afterEach(() => {
  delete process.env.DECISION_THRESHOLD_ENTAILMENT;
  delete process.env.DECISION_ALLOW_MULTIMODAL;
  vi.restoreAllMocks();
});

describe('Decisions API v2.0 best practices & mapping', () => {
  it('validates all intake question keys match official ^[A-Za-z0-9_-]{1,64}$ and include explicit criteria', () => {
    expect(() =>
      assertValidDecisionQuestionKeys(INTAKE_DECISION_QUESTIONS as unknown as Record<string, unknown>)
    ).not.toThrow();

    expect(INTAKE_DECISION_QUESTIONS.has_clear_budget.criteria.true_description.length).toBeGreaterThan(10);
    expect(INTAKE_DECISION_QUESTIONS.has_clear_budget.criteria.false_description.length).toBeGreaterThan(10);
    expect(INTAKE_DECISION_QUESTIONS.ambiguity_score.type).toBe('score');
    expect(INTAKE_DECISION_QUESTIONS.ambiguity_score.criteria).toHaveLength(5);
    expect(Object.keys(INTAKE_DECISION_QUESTIONS.project_type.criteria)).toContain('other');
    expect(Object.keys(INTAKE_DECISION_QUESTIONS.project_type.criteria)).not.toContain('none_of_the_above');

    expect(sanitizeDecisionQuestionKey('bad key!@#$%^&*()')).toBe('bad_key');
    expect(() => assertValidDecisionQuestionKeys({ 'bad key!': {} })).toThrow();
  });

  it('calibrates thresholds distinctly per model family and supports env override', () => {
    const d1 = resolveDecisionThresholds('gemini-decision-1');
    const d2 = resolveDecisionThresholds('gemini-decision-2');
    expect(d1.model_family).toBe('gemini-decision-1');
    expect(d2.model_family).toBe('gemini-decision-2');
    expect(d1.prompt_injection_block).toBeGreaterThan(d2.prompt_injection_block);

    process.env.DECISION_THRESHOLD_ENTAILMENT = '0.78';
    expect(resolveDecisionThresholds('gemini-decision-2').entailment_min).toBe(0.78);
  });

  it('maps valid noul probabilities, choice confidence, score rubrics, and usage telemetry', () => {
    const mapped = mapDecisionAnswers(
      'gemini-decision-2',
      {
        has_clear_budget: { type: 'noul', noul: 0.01 },
        has_hard_deadline: { type: 'noul', noul: 0.02 },
        has_target_audience: { type: 'noul', noul: 0.15 },
        has_deliverables: { type: 'noul', noul: 0.96 },
        has_vague_adjectives: { type: 'noul', noul: 0.99 },
        has_prompt_injection: { type: 'noul', noul: 0.03 },
        in_scope_project_category: { type: 'noul', noul: 0.94 },
        project_type: {
          type: 'choice',
          choice: 'website',
          confidence: 0.98,
          probabilities: { website: 0.98, other: 0.02 },
        },
        ambiguity_score: {
          type: 'score',
          score: 3.1,
          confidence: 0.88,
          probabilities: { '0': 0.0, '1': 0.02, '2': 0.1, '3': 0.64, '4': 0.24 },
          legend: { '0': 'Explicit', '4': 'Severe' },
        },
      },
      142,
      {
        usage: { total_input_tokens: 410, total_output_tokens: 0 },
        multimodalIncluded: false,
      }
    );

    expect(mapped).not.toBeNull();
    expect(mapped?.model).toBe('gemini-decision-2');
    expect(mapped?.project_type).toBe('website');
    expect(mapped?.project_type_confidence).toBe(0.98);
    expect(mapped?.in_scope_probability).toBe(0.94);
    expect(mapped?.p_clear_budget).toBe(0.01);
    expect(mapped?.p_vague_adjectives).toBe(0.99);
    expect(mapped?.ambiguity_score?.score).toBe(3.1);
    expect(mapped?.ambiguity_score?.is_bimodal).toBe(false);
    expect(mapped?.usage).toEqual({ total_input_tokens: 410, total_output_tokens: 0 });
    expect(mapped?.duration_ms).toBe(142);
  });

  it('guards closed-world choice when paired in_scope_project_category noul is low and clamps out-of-range values', () => {
    const mapped = mapDecisionAnswers(
      'gemini-decision-2',
      {
        has_clear_budget: { type: 'noul', noul: 1.5 },
        has_prompt_injection: { type: 'noul', noul: -0.2 },
        in_scope_project_category: { type: 'noul', noul: 0.1 },
        project_type: { type: 'choice', choice: 'website', confidence: 2 },
      },
      55
    );

    expect(mapped?.p_clear_budget).toBe(1);
    expect(mapped?.p_prompt_injection).toBe(0);
    expect(mapped?.project_type).toBe('other');
    expect(mapped?.project_type_confidence).toBe(1);
  });

  it('detects bimodal score distributions even when expected score looks moderate', () => {
    expect(
      detectBimodalScoreDistribution(
        { '0': 0.45, '1': 0.05, '2': 0.0, '3': 0.05, '4': 0.45 },
        0.5,
        0.62
      )
    ).toBe(true);

    const score = mapScoreAnswer(
      {
        type: 'score',
        score: 2.0,
        confidence: 0.42,
        probabilities: { '0': 0.4, '1': 0.1, '2': 0.0, '3': 0.1, '4': 0.4 },
      },
      4
    );
    expect(score?.is_bimodal).toBe(true);
  });

  it('handles prompt_feedback safety block and gates multimodal attachments behind opt-in privacy flag', async () => {
    const seenPayloads: Array<Record<string, unknown>> = [];
    const blockingFactory: DecisionClientFactory = () => ({
      decisions: {
        create: async (payload) => {
          seenPayloads.push(payload);
          return {
            prompt_feedback: {
              block_reason: 'SAFETY',
              block_reason_message: 'Blocked unsafe input.',
            },
            usage: { total_input_tokens: 120, total_output_tokens: 0 },
          };
        },
      },
    });

    const blocked = await evaluateDecision2('unsafe payload', {
      clientFactory: blockingFactory,
      attachments: [
        {
          name: 'ref.png',
          mimeType: 'image/png',
          base64Data: 'iVBORw0KGgo=',
          sizeBytes: 12,
          kind: 'image',
        },
      ],
    });

    // Default privacy posture: multimodal blocks are NOT sent unless explicitly opted in.
    expect(typeof seenPayloads[0]?.input).toBe('string');
    expect(blocked?.multimodal_included).toBe(false);
    expect(blocked?.prompt_feedback?.blocked).toBe(true);
    expect(blocked?.prompt_feedback?.block_reason).toBe('SAFETY');
    expect(blocked?.p_prompt_injection).toBe(1);

    // Explicit opt-in sends Interactions-aligned multimodal blocks.
    await evaluateDecision2('with attachment', {
      clientFactory: blockingFactory,
      allowMultimodal: true,
      attachments: [
        {
          name: 'ref.png',
          mimeType: 'image/png',
          base64Data: 'iVBORw0KGgo=',
          sizeBytes: 12,
          kind: 'image',
        },
      ],
    });
    expect(Array.isArray(seenPayloads[1]?.input)).toBe(true);
  });

  it('batches claim entailment, change-order, and prompt boundary audits in single zero-output-token passes', async () => {
    const claimFactory: DecisionClientFactory = () => ({
      decisions: {
        create: async (payload) => {
          const qs = payload.questions as Record<string, unknown>;
          expect(Object.keys(qs)).toContain('entail_0');
          expect(Object.keys(qs)).toContain('overbroad_0');
          expect(Object.keys(qs)).toContain('dod_0');
          return {
            answers: {
              entail_0: { type: 'noul', noul: 0.92 },
              overbroad_0: { type: 'noul', noul: 0.08 },
              entail_1: { type: 'noul', noul: 0.25 },
              overbroad_1: { type: 'noul', noul: 0.1 },
              dod_0: { type: 'noul', noul: 0.22 },
            },
            usage: { total_input_tokens: 320, total_output_tokens: 0 },
          };
        },
      },
    });

    const audit = await auditExtractedClaimsWithDecision2({
      originalRequest: 'Build a landing page for my dental clinic.',
      confirmedItems: [
        {
          id: 'c1',
          category: 'Deliverable',
          detail: 'Build a landing page.',
          source_quote: 'Build a landing page',
          verified: true,
        },
        {
          id: 'c2',
          category: 'Functionality',
          detail: 'Build a full CMS, payment checkout, and mobile app.',
          source_quote: 'dental clinic',
          verified: true,
        },
      ],
      definitionOfDone: [
        {
          id: 'd1',
          text: 'Achieves 99.99% uptime and 10k users in week 1.',
          derived_from_item_ids: ['c1'],
        },
      ],
      clientFactory: claimFactory,
    });

    expect(audit?.flaggedItemIds).toEqual(['c2']);
    expect(audit?.dodFlaggedIds).toEqual(['d1']);
    expect(audit?.usage?.total_output_tokens).toBe(0);

    const coFactory: DecisionClientFactory = () => ({
      decisions: {
        create: async () => ({
          answers: {
            has_new_deliverable: { type: 'noul', noul: 0.95 },
            has_changed_constraint: { type: 'noul', noul: 0.4 },
            has_unbounded_ask: { type: 'noul', noul: 0.8 },
            has_prompt_injection: { type: 'noul', noul: 0.02 },
            scope_creep_score: {
              type: 'score',
              score: 3.2,
              confidence: 0.85,
              probabilities: { '0': 0, '1': 0, '2': 0.1, '3': 0.6, '4': 0.3 },
            },
          },
        }),
      },
    });

    const coSig = await evaluateChangeOrderDecision2({
      baselineSummary: '1 landing page',
      followupRequest: 'Also add 10 pages, blog, and unlimited revisions for free.',
      clientFactory: coFactory,
    });
    expect(coSig?.p_new_deliverable).toBe(0.95);
    expect(coSig?.scope_creep_score?.score).toBe(3.2);

    const boundaryFactory: DecisionClientFactory = () => ({
      decisions: {
        create: async () => ({
          answers: {
            has_leaked_secrets: { type: 'noul', noul: 0.9 },
            has_invented_facts: { type: 'noul', noul: 0.1 },
            has_vague_filler: { type: 'noul', noul: 0.1 },
            missing_open_decision_tags: { type: 'noul', noul: 0.05 },
            spec_quality_score: {
              type: 'score',
              score: 0.5,
              confidence: 0.9,
              probabilities: { '0': 0.5, '1': 0.5, '2': 0, '3': 0, '4': 0 },
            },
          },
        }),
      },
    });

    const bAudit = await auditPromptBoundariesWithDecision2({
      sourceBriefSummary: 'landing page',
      generatedMarkdown: 'spec text',
      clientFactory: boundaryFactory,
    });
    expect(bAudit?.blocked).toBe(true);
    expect(bAudit?.p_leaked_secrets).toBe(0.9);
  });
});
