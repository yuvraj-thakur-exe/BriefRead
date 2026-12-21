import { describe, expect, it } from 'vitest';
import {
  generateBriefMarkdown,
  generateBriefReadyPrompt,
  generateClientQuestionsMessage,
} from '@/lib/domain/export';
import type { BriefResponse } from '@/lib/schemas/brief';

const sampleBrief: BriefResponse = {
  schema_version: '1.0',
  request_id: 'req_test01',
  original_request: 'Build a modern website quickly for my bakery.',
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
      detail: 'A website is requested for a bakery.',
      source_quote: 'website quickly for my bakery',
      verified: true,
    },
  ],
  unclear_items: [
    {
      id: 'u1',
      term: 'modern',
      reason: 'Desired style reference not provided.',
      source_quote: 'modern',
    },
  ],
  missing_decisions: [
    { id: 'm1', field: 'Budget range', status: 'To be confirmed' },
  ],
  definition_of_done: [
    {
      id: 'd1',
      text: 'Bakery website deliverable matches confirmed scope.',
      derived_from_item_ids: ['c1'],
      checked: false,
    },
  ],
  client_questions: [
    {
      id: 'q1',
      question: 'What budget range should we plan around?',
      priority: 'high',
      reason: 'Budget is absent.',
      source_refs: ['m1'],
    },
    {
      id: 'q2',
      question: 'Are there visual reference sites you like?',
      priority: 'medium',
      reason: 'Clarifies "modern".',
      source_refs: ['u1'],
    },
  ],
  risk_alerts: [],
  conflicts: [],
  validation_warnings: [],
  provider_metadata: {
    provider: 'gemini',
    model: 'gemini-3.5-flash-lite',
    schema_version: '1.0',
  },
};

describe('export formatters', () => {
  it('retains To be confirmed items and omits original request unless opted in', () => {
    const mdWithoutSource = generateBriefMarkdown(sampleBrief, {
      includeOriginalRequest: false,
    });
    expect(mdWithoutSource).toContain('To be confirmed');
    expect(mdWithoutSource).toContain('derived from: c1');
    expect(mdWithoutSource).not.toContain('## Original Client Request');

    const mdWithSource = generateBriefMarkdown(sampleBrief, {
      includeOriginalRequest: true,
      hasHumanEdits: true,
    });
    expect(mdWithSource).toContain('## Original Client Request');
    expect(mdWithSource).toContain('Human-edited draft');
  });

  it('orders client questions by priority in copy-ready message', () => {
    const msg = generateClientQuestionsMessage(sampleBrief.client_questions);
    const highPos = msg.indexOf('What budget range');
    const medPos = msg.indexOf('visual reference sites');
    expect(highPos).toBeGreaterThan(-1);
    expect(medPos).toBeGreaterThan(highPos);
  });

  it('builds a zero-assumption BriefReady prompt preserving evidence and To be confirmed gaps', () => {
    const prompt = generateBriefReadyPrompt(sampleBrief);
    expect(prompt).toContain('Use ONLY the confirmed requirements below.');
    expect(prompt).toContain('website quickly for my bakery');
    expect(prompt).toContain('Budget range: To be confirmed');
    expect(prompt).toContain('derived from: c1');
  });
});
