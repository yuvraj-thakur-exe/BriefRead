import { describe, expect, it } from 'vitest';
import { extractJsonText } from '@/lib/ai/prompt';
import { normalizeRawModelOutput } from '@/lib/ai/response-normalizer';
import { executeExtraction } from '@/lib/ai/extract-service';
import { FakeProvider } from '@/lib/ai/providers/fake';
import { ModelExtractionOutputSchema, type BriefResponse } from '@/lib/schemas/brief';
import {
  parseDuckDuckGoHtml,
  sanitizeSearchQuery,
} from '@/lib/domain/web-research';
import { buildDeterministicTaskPlan } from '@/lib/domain/planner';

describe('extractJsonText resilience', () => {
  it('strips think blocks, markdown fences, and surrounding commentary', () => {
    const messy = `<think>reasoning about json {"ignored": true}</think>
Here is the structured output:
\`\`\`json
{"decision_gate":{"project_type":"website"},"note":"brace } inside string"}
\`\`\`
Hope that helps!`;

    const extracted = extractJsonText(messy);
    expect(JSON.parse(extracted)).toEqual({
      decision_gate: { project_type: 'website' },
      note: 'brace } inside string',
    });
  });
});

describe('normalizeRawModelOutput zero-assumption coercions', () => {
  it('normalizes harmless enum/casing/alias variations while keeping strict TBC status', () => {
    const normalized = normalizeRawModelOutput({
      brief: {
        decision_gate: {
          project_type: 'landing_page',
          ambiguity_severity: 4.6,
          has_clear_budget: 'false',
          has_deliverables: 'yes',
        },
        confirmed_items: [
          { category: 'Features', detail: 'Needs booking form', quote: 'booking form' },
        ],
        unclear_items: [
          { phrase: 'premium', explanation: 'Subjective visual style', quote: 'premium' },
        ],
        missing_decisions: [
          { topic: 'Budget range', status: 'TBC' },
        ],
        definition_of_done: [
          { criterion: 'Deliver booking form', derived_from: ['c1'] },
        ],
        client_questions: [
          { question: 'What is your budget?', priority: 'P0 - Essential', refs: ['m1'] },
        ],
        conflicts: [
          { summary: 'Malformed single-quote conflict dropped safely', source_quotes: ['only one'] },
        ],
      },
    });

    const parsed = ModelExtractionOutputSchema.parse(normalized);
    expect(parsed.decision_gate.project_type).toBe('website');
    expect(parsed.decision_gate.ambiguity_severity).toBe(5);
    expect(parsed.decision_gate.has_clear_budget).toBe(false);
    expect(parsed.decision_gate.has_deliverables).toBe(true);
    expect(parsed.confirmed_items[0]?.category).toBe('Functionality');
    expect(parsed.missing_decisions[0]?.status).toBe('To be confirmed');
    expect(parsed.client_questions[0]?.priority).toBe('high');
    expect(parsed.conflicts).toHaveLength(0);
  });
});

describe('executeExtraction bounded JSON repair retry', () => {
  it('retries once when first response is truncated JSON and succeeds on valid retry', async () => {
    let calls = 0;
    const flakyJson = new FakeProvider(() => {
      calls += 1;
      if (calls === 1) {
        return {
          rawText: '{"decision_gate":{"project_type":"website"},"confirmed_items":[{"id":"c1"',
          provider: 'fake',
          model: 'fake-repair',
          durationMs: 10,
        };
      }
      return {
        rawText: JSON.stringify({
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
            { id: 'c1', category: 'Deliverable', detail: 'Website build', source_quote: 'modern website' },
          ],
          unclear_items: [
            { id: 'u1', term: 'modern', reason: 'No style reference', source_quote: 'modern' },
          ],
          missing_decisions: [
            { id: 'm1', field: 'Budget', status: 'To be confirmed' },
          ],
          definition_of_done: [
            { id: 'd1', text: 'Website delivered', derived_from_item_ids: ['c1'] },
          ],
          client_questions: [
            { id: 'q1', question: 'What is your budget?', priority: 'high', reason: 'Unstated', source_refs: ['m1'] },
          ],
          risk_alerts: [],
          conflicts: [],
        }),
        provider: 'fake',
        model: 'fake-repair',
        durationMs: 15,
      };
    });

    const result = await executeExtraction(
      { original_request: 'Build a modern website.' },
      { routerOptions: { providers: { fake: flakyJson } }, maxRepairAttempts: 1 }
    );

    expect(calls).toBe(2);
    expect(result.confirmed_items).toHaveLength(1);
    expect(result.provider_metadata.attempts).toBe(2);
  });
});

describe('DuckDuckGo free research helpers', () => {
  it('strips sensitive emails, phone numbers, URLs, and prices from search queries', () => {
    const res = sanitizeSearchQuery(
      'clinic website checklist client@secret.com https://private.test $15,000 +1 555 234 5678'
    );
    expect(res.sanitized).toBe(true);
    expect(res.query).not.toContain('client@secret.com');
    expect(res.query).not.toContain('https://private.test');
    expect(res.query).not.toContain('$15,000');
    expect(res.query).not.toContain('555');
  });

  it('parses DuckDuckGo HTML results and unwraps uddg redirect URLs', () => {
    const html = `
      <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fscope">Website Scope Guide</a>
      <a class="result__snippet">Checklist for deliverables and acceptance criteria.</a>
    `;
    const items = parseDuckDuckGoHtml(html, 5);
    expect(items).toEqual([
      {
        title: 'Website Scope Guide',
        url: 'https://example.com/scope',
        snippet: 'Checklist for deliverables and acceptance criteria.',
      },
    ]);
  });
});

describe('deterministic task planner', () => {
  it('derives P0 discovery blockers, P1 traceable build tasks, and P2 DoD acceptance checks', () => {
    const brief: BriefResponse = {
      schema_version: '1.0',
      request_id: 'req_plan',
      original_request: 'Build a modern website.',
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
        { id: 'c1', category: 'Deliverable', detail: 'Build website', source_quote: 'website', verified: true },
      ],
      unclear_items: [
        { id: 'u1', term: 'modern', reason: 'Needs visual reference', source_quote: 'modern' },
      ],
      missing_decisions: [
        { id: 'm1', field: 'Budget range', status: 'To be confirmed' },
      ],
      definition_of_done: [
        { id: 'd1', text: 'Website accepted by client', derived_from_item_ids: ['c1'] },
      ],
      client_questions: [],
      risk_alerts: [],
      conflicts: [],
      validation_warnings: [],
      provider_metadata: { provider: 'gemini', model: 'gemini-3.5-flash-lite', schema_version: '1.0' },
    };

    const tasks = buildDeterministicTaskPlan(brief);
    expect(tasks.filter((t) => t.priority === 'P0')).toHaveLength(2);
    expect(tasks.filter((t) => t.priority === 'P1')[0]?.source_refs).toEqual(['c1']);
    expect(tasks.filter((t) => t.priority === 'P2')[0]?.depends_on).toEqual(['t_c1']);
  });
});
