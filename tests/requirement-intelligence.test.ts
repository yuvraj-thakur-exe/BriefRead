import { describe, expect, it } from 'vitest';
import {
  RequirementAnalysisSnapshotSchema,
  analyzeRequirementIntelligence,
  buildLayeredHighlightSegments,
  detectIntelligenceProjectType,
  findAllQuoteOccurrences,
  generateClarificationQuestions,
  mapQuoteToSpan,
  rebuildSnapshotOutputs,
  verifyRequirementEvidence,
  type RequirementItem,
} from '@/lib/requirement-analysis';

const EXACT_DEMO_TEXT =
  'Need a modern website ASAP. It should have a home page, menu and contact page. Online orders if possible. Budget is around 40k.';

describe('Evidence-Based Requirement Intelligence', () => {
  it('1. extracts confirmed requirements for the exact default demonstration message', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const confirmedTitles = snap.requirements.filter((r) => r.status === 'confirmed').map((r) => r.title);

    expect(confirmedTitles).toContain('Deliverable: Website');
    expect(confirmedTitles.some((t) => /Home, Menu, Contact/i.test(t))).toBe(true);
    for (const c of snap.requirements.filter((r) => r.status === 'confirmed')) {
      expect(c.evidence.length).toBeGreaterThan(0);
      expect(['verified_exact', 'verified_normalized']).toContain(c.evidence[0]?.verificationStatus);
    }
  });

  it('2. flags ambiguous subjective style terms as unclear', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    expect(snap.requirements.some((r) => r.status === 'unclear' && /modern/i.test(r.title))).toBe(true);
    expect(snap.vagueTerms).toContain('modern');
  });

  it('3. flags approximate budgets as unclear with currency question', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const budget = snap.requirements.find((r) => r.category === 'Budget');
    expect(budget?.status).toBe('unclear');
    expect(budget?.evidence[0]?.quote.toLowerCase()).toBe('around 40k');
    expect(budget?.suggestedQuestion).toMatch(/currency/i);
  });

  it('4. flags relative deadlines (ASAP / soon) as unclear', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const dl = snap.requirements.find((r) => r.category === 'Timeline');
    expect(dl?.status).toBe('unclear');
    expect(dl?.evidence[0]?.quote).toBe('ASAP');
  });

  it('5. flags conditional features as unclear instead of confirmed', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const cond = snap.requirements.find((r) => /online orders/i.test(r.title) || /online orders/i.test(r.statement));
    expect(cond?.status).toBe('unclear');
    expect(cond?.evidence[0]?.quote).toMatch(/online orders if possible/i);
  });

  it('6. detects project-appropriate missing decisions with ZERO fabricated evidence', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const titles = snap.missingItems.map((m) => m.title);
    expect(titles).toContain('Who writes the page copy?');
    expect(titles).toContain('How many revision rounds are included?');
    for (const m of snap.missingItems) {
      expect(m.status).toBe('missing');
      expect(m.evidence).toEqual([]);
    }
  });

  it('7. downgrades invalid or fabricated confirmed evidence to unclear', () => {
    const fakeItem: RequirementItem = {
      id: 'C_FAKE',
      title: 'Guaranteed SEO ranking #1',
      statement: 'Client asked for guaranteed #1 SEO ranking for $500.',
      status: 'confirmed',
      category: 'Features',
      evidence: [{ quote: 'guaranteed #1 SEO ranking', start: 0, end: 10, verificationStatus: 'verified_exact' }],
      explanation: 'AI hallucination test',
      priority: 'high',
      impact: ['scope'],
      sourceType: 'ai',
      reviewed: false,
      edited: false,
    };

    const res = verifyRequirementEvidence(EXACT_DEMO_TEXT, [fakeItem], []);
    expect(res.requirements[0]?.status).toBe('unclear');
    expect(res.requirements[0]?.downgradedFromConfirmed).toBe(true);
    expect(res.warnings.some((w) => w.code === 'QUOTE_NOT_FOUND')).toBe(true);
  });

  it('8. handles repeated quotations accurately via occurrenceIndex', () => {
    const text = 'Need fast loading on mobile. Also make checkout fast.';
    const all = findAllQuoteOccurrences(text, 'fast');
    expect(all.length).toBe(2);

    const first = mapQuoteToSpan(text, 'fast', { occurrenceIndex: 0 });
    const second = mapQuoteToSpan(text, 'fast', { occurrenceIndex: 1 });
    expect(first?.start).toBeLessThan(second?.start ?? 0);
    expect(text.slice(second!.start, second!.end)).toBe('fast');
  });

  it('9. builds non-destructive layered segments for overlapping offsets', () => {
    const text = 'Need a modern website ASAP.';
    const segments = buildLayeredHighlightSegments(text, [
      { itemId: 'U1', start: 7, end: 21, status: 'unclear' }, // "modern website"
      { itemId: 'C1', start: 14, end: 21, status: 'confirmed' }, // "website"
    ]);

    const overlapped = segments.find((s) => s.hasOverlap);
    expect(overlapped).toBeDefined();
    expect(overlapped?.itemIds).toEqual(expect.arrayContaining(['U1', 'C1']));
    expect(overlapped?.primaryStatus).toBe('unclear'); // safer status wins visual priority
  });

  it('10. preserves manual classification & edits during rebuild', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const updated = rebuildSnapshotOutputs({
      ...snap,
      requirements: snap.requirements.map((r) =>
        r.category === 'Budget'
          ? { ...r, title: 'Budget: $40,000 USD max', edited: true, reviewed: true }
          : r
      ),
    });

    expect(updated.requirements.some((r) => r.title === 'Budget: $40,000 USD max' && r.reviewed)).toBe(true);
  });

  it('11. syncs Project Brief keeping Unclear & Missing marked "To be confirmed"', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    expect(snap.projectBriefMarkdown).toContain('## Confirmed');
    expect(snap.projectBriefMarkdown).toContain('Deliverable: Website');
    expect(snap.projectBriefMarkdown).toContain('## To be confirmed');
    expect(snap.projectBriefMarkdown).toMatch(/Who writes the page copy\? — To be confirmed/);
    expect(snap.projectBriefMarkdown).not.toMatch(/## Confirmed[\s\S]*Online orders if possible/);
  });

  it('12. builds Deliverables Checklist strictly from verified confirmed items', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const confirmedIds = new Set(snap.requirements.filter((r) => r.status === 'confirmed').map((r) => r.id));
    expect(snap.checklist.length).toBeGreaterThan(0);
    for (const task of snap.checklist) {
      expect(task.derivedFromIds.every((id) => confirmedIds.has(id))).toBe(true);
    }
  });

  it('13. updates Client Questions tone cleanly (friendly / professional / formal)', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT, { tone: 'friendly' });
    expect(snap.questions.length).toBeGreaterThan(0);
    expect(snap.questions.every((q) => q.tone === 'friendly')).toBe(true);
    const formal = generateClarificationQuestions(snap.requirements, snap.missingItems, 'formal');
    expect(formal[0]?.question).toMatch(/Kindly/i);
  });

  it('14. serializes and parses cleanly across storage refresh', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const roundTripped = RequirementAnalysisSnapshotSchema.parse(JSON.parse(JSON.stringify(snap)));
    expect(roundTripped.counts).toEqual(snap.counts);
    expect(roundTripped.originalRequest).toBe(EXACT_DEMO_TEXT);
  });

  it('15. records AI fallback cleanly without losing deterministic analysis', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT, { aiFallbackUsed: true });
    expect(snap.analysisMode).toBe('rule_fallback');
    expect(snap.warnings.some((w) => w.code === 'AI_FALLBACK_USED')).toBe(true);
    expect(snap.counts.confirmed).toBeGreaterThan(0);
  });

  it('16. handles long multiline client messages safely', () => {
    const longMsg = `${EXACT_DEMO_TEXT}\n\n${'Additional context about store opening hours and neighborhood customers. '.repeat(60)}`;
    const snap = analyzeRequirementIntelligence(longMsg);
    expect(snap.originalRequest.length).toBe(longMsg.length);
    expect(snap.counts.confirmed).toBeGreaterThan(0);
  });

  it('17. detects multiple project types accurately', () => {
    expect(detectIntelligenceProjectType('Build an iOS and Android mobile app with Flutter').projectType).toBe('mobile_app');
    expect(detectIntelligenceProjectType('Need an analytics dashboard with KPI reports').projectType).toBe('dashboard');
    expect(detectIntelligenceProjectType('SaaS subscription platform with workspace roles').projectType).toBe('saas');
    expect(detectIntelligenceProjectType('Rebrand logo identity and color palette').projectType).toBe('branding');
    expect(detectIntelligenceProjectType('YouTube promo video and vertical reels').projectType).toBe('content_creation');
  });

  it('18. prevents duplicate clarification questions', () => {
    const snap = analyzeRequirementIntelligence(EXACT_DEMO_TEXT);
    const normalized = snap.questions.map((q) => q.question.toLowerCase().trim());
    expect(new Set(normalized).size).toBe(normalized.length);
  });
});
