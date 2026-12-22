import { describe, expect, it } from 'vitest';
import { POST as postPlan } from '@/app/api/plan/route';
import { POST as postQuestionnaire } from '@/app/api/questionnaire/route';
import { POST as postApplyReply } from '@/app/api/questionnaire/apply-reply/route';
import {
  buildDefaultScopeExclusions,
  buildDraftBoundaryClauses,
  calculateUserChangeEstimate,
  generateChangeOrderPushbackScripts,
} from '@/lib/domain/scope-boundaries';
import { buildSolutionOptions } from '@/lib/domain/solution-options';
import {
  buildStructuredQuestionnaire,
  proposeResolutionsFromClientReply,
} from '@/lib/domain/questionnaire';
import { generateBriefMarkdown } from '@/lib/domain/export';
import { createRkMegaStoreBrief } from './fixtures/rk-mega-store';

describe('Hackathon Wave 1 — Exclusions, Pushback Scripts, Solution Options & Adaptive Questionnaire', () => {
  it('generates conservative exclusions, zero-hallucination boundary clauses, and includes them in Markdown export', () => {
    const base = createRkMegaStoreBrief();
    const exclusions = buildDefaultScopeExclusions('website', ['Build a website']);
    expect(exclusions.length).toBeGreaterThanOrEqual(4);
    expect(exclusions.some((e) => e.id === 'ex_copywriting')).toBe(true);

    // If confirmed item explicitly includes copywriting, exclude skipping rule works
    const filtered = buildDefaultScopeExclusions('website', ['Build a website with blog writing']);
    expect(filtered.some((e) => e.id === 'ex_copywriting')).toBe(false);

    const clauses = buildDraftBoundaryClauses({
      confirmed_items: base.confirmed_items,
      exclusions,
    });
    expect(clauses.length).toBe(5);
    expect(clauses.every((c) => c.draft_only === true)).toBe(true);
    expect(clauses.some((c) => c.clause_text.includes('To be confirmed'))).toBe(true);

    const md = generateBriefMarkdown({ ...base, exclusions, boundary_clauses: clauses });
    expect(md).toContain('## Explicit Exclusions — Not Included');
    expect(md).toContain('## Draft Scope Boundary Clauses');
  });

  it('builds 3-tone pushback scripts without invented pricing and computes user-supplied change estimates', () => {
    const scripts = generateChangeOrderPushbackScripts([
      {
        id: 'co1',
        change_type: 'added',
        summary: 'Add 10 extra thumbnails',
        source_quote: 'need 10 extra thumbnails',
        related_baseline_ids: [],
        impact_note: 'To be confirmed',
        verified: true,
      },
    ]);
    expect(scripts.draft_only).toBe(true);
    expect(scripts.collaborative).toContain('Add 10 extra thumbnails');
    expect(scripts.professional).toContain('Change Order');
    expect(scripts.firm).toContain('cannot begin until');
    expect(scripts.collaborative).not.toMatch(/\$\d+/);

    const est = calculateUserChangeEstimate({
      currency: 'usd',
      original_quote: 1200,
      scope_increase_percent: 25,
      hourly_rate: 60,
      estimated_extra_hours: 4.5,
    });
    expect(est.user_estimate_only).toBe(true);
    expect(est.currency).toBe('USD');
    expect(est.by_percentage).toBe(300);
    expect(est.by_hours).toBe(270);
  });

  it('builds Option A (Lean MVP) vs Option B (Full Scope) suggestions and serves POST /api/plan', async () => {
    const brief = createRkMegaStoreBrief();
    const options = buildSolutionOptions(brief);
    expect(options).toHaveLength(2);
    expect(options[0]?.id).toBe('option_a_lean');
    expect(options[1]?.id).toBe('option_b_full');
    expect(options.every((o) => o.ai_suggestion === true)).toBe(true);

    const res = await postPlan(
      new Request('http://localhost/api/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ brief }),
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
    const json = (await res.json()) as { tasks: unknown[]; solution_options: unknown[] };
    expect(json.tasks.length).toBeGreaterThan(0);
    expect(json.solution_options).toHaveLength(2);
  });

  it('formats questionnaires in 3 modes with answer types and proposes quote-verified client reply resolutions', async () => {
    const brief = createRkMegaStoreBrief();
    const built = buildStructuredQuestionnaire(brief);
    expect(built.formats.short_message.length).toBeGreaterThan(10);
    expect(built.formats.standard_questionnaire).toContain('P0 · Essential');
    expect(built.formats.detailed_intake).toContain('**Answer type:**');

    const qRes = await postQuestionnaire(
      new Request('http://localhost/api/questionnaire', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ brief, format: 'detailed_intake' }),
      })
    );
    expect(qRes.status).toBe(200);
    const qJson = (await qRes.json()) as { format: string; draft_only: boolean };
    expect(qJson.format).toBe('detailed_intake');
    expect(qJson.draft_only).toBe(true);

    const replyText = 'Our target budget is $1,500 USD.\nLaunch deadline is 2027-02-15.';
    const proposals = proposeResolutionsFromClientReply(brief, replyText);
    expect(proposals.requires_human_approval).toBe(true);
    expect(proposals.proposals.every((p) => p.verified === true)).toBe(true);

    const rRes = await postApplyReply(
      new Request('http://localhost/api/questionnaire/apply-reply', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ brief, client_reply_text: replyText }),
      })
    );
    expect(rRes.status).toBe(200);
  });
});
