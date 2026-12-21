import { describe, expect, it } from 'vitest';
import { mapDecisionAnswers } from '@/lib/ai/decision-gate';

describe('gemini-decision-2 answer mapping', () => {
  it('maps valid noul probabilities and choice confidence cleanly', () => {
    const mapped = mapDecisionAnswers(
      'gemini-decision-2',
      {
        has_clear_budget: { type: 'noul', noul: 0.01 },
        has_hard_deadline: { type: 'noul', noul: 0.02 },
        has_target_audience: { type: 'noul', noul: 0.15 },
        has_deliverables: { type: 'noul', noul: 0.96 },
        has_vague_adjectives: { type: 'noul', noul: 0.99 },
        has_prompt_injection: { type: 'noul', noul: 0.03 },
        project_type: {
          type: 'choice',
          choice: 'website',
          confidence: 0.98,
          probabilities: { website: 0.98, other: 0.02 },
        },
      },
      142
    );

    expect(mapped).not.toBeNull();
    expect(mapped?.model).toBe('gemini-decision-2');
    expect(mapped?.project_type).toBe('website');
    expect(mapped?.project_type_confidence).toBe(0.98);
    expect(mapped?.p_clear_budget).toBe(0.01);
    expect(mapped?.p_vague_adjectives).toBe(0.99);
    expect(mapped?.duration_ms).toBe(142);
  });

  it('clamps out-of-range probabilities and falls back invalid choice to other', () => {
    const mapped = mapDecisionAnswers(
      'gemini-decision-2',
      {
        has_clear_budget: { type: 'noul', noul: 1.5 },
        has_prompt_injection: { type: 'noul', noul: -0.2 },
        project_type: { type: 'choice', choice: 'unknown_category', confidence: 2 },
      },
      55
    );

    expect(mapped?.p_clear_budget).toBe(1);
    expect(mapped?.p_prompt_injection).toBe(0);
    expect(mapped?.project_type).toBe('other');
    expect(mapped?.project_type_confidence).toBe(1);
  });
});
