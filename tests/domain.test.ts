import { describe, expect, it } from 'vitest';
import { computeCacheKey, countSemanticWords, normalizeText } from '@/lib/domain/normalize';
import { runLocalPrecheck } from '@/lib/domain/precheck';
import { verifyExtractionOutput, verifySourceQuote } from '@/lib/domain/quote-verifier';
import { ModelExtractionOutputSchema } from '@/lib/schemas/brief';

describe('normalize and cache key', () => {
  it('collapses whitespace, lowercases, and normalizes curly quotes without removing words', () => {
    expect(normalizeText('  Build\n\ta  “Modern”   Website!  ')).toBe('build a "modern" website!');
  });

  it('produces identical SHA-256 keys for whitespace variants and different keys on schema change', async () => {
    const a = await computeCacheKey({
      originalRequest: 'Build a modern website.',
      schemaVersion: '1.0',
      promptVersion: '1.0.0',
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
    });
    const b = await computeCacheKey({
      originalRequest: '  build  a\nmodern   website. ',
      schemaVersion: '1.0',
      promptVersion: '1.0.0',
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
    });
    const c = await computeCacheKey({
      originalRequest: 'Build a modern website.',
      schemaVersion: '1.1',
      promptVersion: '1.0.0',
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
    });

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(64);
  });
});

describe('local precheck', () => {
  it('flags empty and whitespace-only requests', () => {
    const res = runLocalPrecheck('   \n\t  ');
    expect(res.is_empty).toBe(true);
    expect(res.word_count).toBe(0);
    expect(res.matched_terms).toEqual([]);
  });

  it('detects vague terms and missing categories for vague website request', () => {
    const res = runLocalPrecheck('Build a modern website quickly for my business.');
    expect(res.is_empty).toBe(false);
    expect(res.project_type_hint).toBe('website');
    expect(res.matched_terms).toContain('modern');
    expect(res.matched_terms).toContain('quickly');
    expect(res.has_clear_budget).toBe(false);
    expect(res.has_hard_deadline).toBe(false);
    expect(res.ambiguity_severity_hint).toBeGreaterThanOrEqual(4);
  });

  it('recognizes explicit budget, deadline, and project types', () => {
    const video = runLocalPrecheck(
      'Edit a promo video for YouTube. Budget is $1,500 and deadline is May 10, 2027.'
    );
    expect(video.project_type_hint).toBe('video_production');
    expect(video.has_clear_budget).toBe(true);
    expect(video.has_hard_deadline).toBe(true);

    const branding = runLocalPrecheck('Need a clean logo and brand identity package.');
    expect(branding.project_type_hint).toBe('branding_design');

    const mobile = runLocalPrecheck('Build an iOS mobile app for students.');
    expect(mobile.project_type_hint).toBe('mobile_app');
  });
});

describe('verifySourceQuote', () => {
  const source = 'Build a   modern\nwebsite quickly for my business.';

  it('matches exact quote verbatim', () => {
    const res = verifySourceQuote(source, 'for my business.');
    expect(res.matched).toBe(true);
    expect(res.span?.match_type).toBe('exact');
    expect(source.slice(res.span!.start, res.span!.end)).toBe('for my business.');
  });

  it('matches with whitespace and case normalization and maps back to original offsets', () => {
    const res = verifySourceQuote(source, 'BUILD A MODERN WEBSITE');
    expect(res.matched).toBe(true);
    expect(res.span?.match_type).toBe('normalized');
    expect(source.slice(res.span!.start, res.span!.end)).toBe('Build a   modern\nwebsite');
  });

  it('rejects empty quote', () => {
    const res = verifySourceQuote(source, '   ');
    expect(res.matched).toBe(false);
    expect(res.reason).toBe('EMPTY_QUOTE');
  });

  it('rejects invented quote', () => {
    const res = verifySourceQuote(source, 'budget is $5,000 with 10 pages');
    expect(res.matched).toBe(false);
    expect(res.reason).toBe('QUOTE_NOT_FOUND');
  });

  it('rejects partial mismatched quote', () => {
    const res = verifySourceQuote(source, 'modern e-commerce website');
    expect(res.matched).toBe(false);
    expect(res.reason).toBe('QUOTE_NOT_FOUND');
  });
});

describe('verifyExtractionOutput', () => {
  it('downgrades missing/invented/overbroad claims and prunes orphaned DoD items', () => {
    const source = 'Build a modern website quickly for my bakery.';
    const raw = ModelExtractionOutputSchema.parse({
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
        },
        {
          id: 'c2',
          category: 'Constraint',
          detail: 'Budget is $10,000.',
          source_quote: 'budget is $10,000',
        },
        {
          id: 'c3',
          category: 'Deliverable',
          detail: 'No quote attached item',
          source_quote: '',
        },
        {
          id: 'c4',
          category: 'Deliverable',
          detail: 'Deliver a 12 pages website with 3 revisions.',
          source_quote: 'Build a modern website',
        },
      ],
      unclear_items: [
        {
          id: 'u1',
          term: 'modern',
          reason: 'No visual style reference supplied.',
          source_quote: 'modern',
        },
      ],
      missing_decisions: [
        {
          id: 'm1',
          field: 'Budget range',
          status: 'To be confirmed',
        },
      ],
      definition_of_done: [
        {
          id: 'd1',
          text: 'Deliver the requested bakery website.',
          derived_from_item_ids: ['c1'],
        },
        {
          id: 'd2',
          text: 'Invoice the $10,000 budget.',
          derived_from_item_ids: ['c2'],
        },
        {
          id: 'd3',
          text: 'Deliver unlinked feature.',
          derived_from_item_ids: ['missing_id'],
        },
      ],
      client_questions: [
        {
          id: 'q1',
          question: 'What budget range should we plan around?',
          priority: 'high',
          reason: 'Budget is not stated.',
          source_refs: ['m1'],
        },
      ],
      risk_alerts: [],
      conflicts: [],
    });

    const verified = verifyExtractionOutput(source, raw);

    // Only c1 survives as Confirmed
    expect(verified.confirmed_items).toHaveLength(1);
    expect(verified.confirmed_items[0]?.id).toBe('c1');
    expect(verified.confirmed_items[0]?.verified).toBe(true);

    // c2 (invented), c3 (empty), c4 (numeric overreach) downgraded to unclear
    expect(verified.unclear_items.filter((u) => u.downgraded_from_confirmed)).toHaveLength(3);

    // Only d1 survives because d2 depended on downgraded c2 and d3 on nonexistent ID
    expect(verified.definition_of_done).toHaveLength(1);
    expect(verified.definition_of_done[0]?.id).toBe('d1');

    // All warnings explicitly recorded
    const codes = verified.validation_warnings.map((w) => w.code);
    expect(codes).toContain('QUOTE_NOT_FOUND');
    expect(codes).toContain('EMPTY_QUOTE');
    expect(codes).toContain('OVERBROAD_CLAIM');
    expect(codes).toContain('INVALID_DOD_REF');
  });
});

describe('multi-language and non-plan text processing', () => {
  it('verifies Hindi/Devanagari verbatim quotes and NFC/NFD accented Latin quotes', () => {
    const hindiReq = 'हमें अपने डेंटल क्लिनिक के लिए वेबसाइट चाहिए। बजट ₹50,000 है और 2 हफ्ते में तैयार करनी है।';
    const hindiMatch = verifySourceQuote(hindiReq, 'डेंटल क्लिनिक के लिए वेबसाइट');
    expect(hindiMatch.matched).toBe(true);
    expect(hindiReq.slice(hindiMatch.span!.start, hindiMatch.span!.end)).toBe('डेंटल क्लिनिक के लिए वेबसाइट');

    const nfdSpanish = 'Necesitamos un disen\u0303o moderno para nuestra tienda.';
    const nfcMatch = verifySourceQuote(nfdSpanish, 'diseño moderno');
    expect(nfcMatch.matched).toBe(true);
  });

  it('detects multilingual cues and tokenizes non-spaced CJK scripts accurately', () => {
    const hindiPre = runLocalPrecheck('हमें दुकान के लिए मॉडर्न वेबसाइट जल्दी चाहिए, बजट ₹५०,००० है और 2 हफ्ते में देनी है।');
    expect(hindiPre.project_type_hint).toBe('website');
    expect(hindiPre.has_clear_budget).toBe(true);
    expect(hindiPre.has_hard_deadline).toBe(true);
    expect(hindiPre.has_deliverables).toBe(true);
    expect(hindiPre.matched_terms).toContain('जल्दी');

    const jaText = '歯科クリニックの予約サイトを作りたいです。予算は未定です。';
    expect(countSemanticWords(jaText)).toBeGreaterThanOrEqual(8);
    expect(runLocalPrecheck(jaText).word_count).toBeGreaterThanOrEqual(8);
  });
});
