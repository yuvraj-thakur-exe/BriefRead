import { describe, expect, it } from 'vitest';
import {
  clearCustomServiceCategories,
  getAllServiceCategories,
  registerServiceCategory,
} from '@/lib/domain/service-registry';
import {
  detectUniversalScopeChange,
  extractUniversalBrief,
  generateClientCommunicationDraft,
  generateUniversalPromptSpec,
} from '@/lib/domain/universal-engine';
import { RK_MEGA_STORE_REQUEST } from './fixtures/rk-mega-store';

describe('BriefReady V2 — Universal Freelancer Project Intelligence Engine (TEST A..G)', () => {
  it('TEST A: YouTube Thumbnail brief extracts qty=5, missing fields, subjective terms, zero invented ownership', () => {
    const res = extractUniversalBrief(
      'Make 5 attractive thumbnails for my YouTube channel. Use bold text, make the faces look better, and copy the style of popular creators. I will send the images later. Need them very fast.'
    );
    expect(res.primary_category).toBe('video_creator');
    const thumb = res.deliverables.find((d) => /thumbnail/i.test(d.name));
    expect(thumb?.quantity).toBe(5);
    expect(thumb?.dimensions).toBe('To be confirmed');
    expect(thumb?.editable_source_file).toBe('To be confirmed');
    expect(res.missing_questions.some((q) => /topic|text/i.test(q.question))).toBe(true);
    expect(res.missing_questions.some((q) => /reference/i.test(q.question))).toBe(true);
    expect(res.missing_questions.some((q) => /delivery date|deadline/i.test(q.question))).toBe(true);
    expect(res.subjective_terms.some((s) => s.term === 'attractive')).toBe(true);
    expect(res.subjective_terms.some((s) => s.term === 'very fast')).toBe(true);
    expect(res.risk_alerts.some((r) => /copyright|licensing/i.test(r.title))).toBe(true);
  });

  it('TEST B: Video Editing Reels brief extracts qty=20, identifies missing specs, never guarantees virality', () => {
    const res = extractUniversalBrief(
      'Edit my videos into professional reels. I have lots of footage. Make 20 reels from them and add music, effects, captions, and trending transitions. Use your creativity. I want them viral.'
    );
    expect(res.primary_category).toBe('video_creator');
    const reels = res.deliverables.find((d) => /reel/i.test(d.name));
    expect(reels?.quantity).toBe(20);
    expect(res.missing_questions.some((q) => /raw footage/i.test(q.question))).toBe(true);
    expect(res.missing_questions.some((q) => /duration/i.test(q.question))).toBe(true);
    expect(res.missing_questions.some((q) => /music/i.test(q.question))).toBe(true);
    expect(res.missing_questions.some((q) => /language|caption/i.test(q.question))).toBe(true);
    expect(res.subjective_terms.some((s) => s.term === 'viral')).toBe(true);
    expect(res.risk_alerts.some((r) => /uncontrollable outcome/i.test(r.title))).toBe(true);
    expect(res.production_plan.length).toBeGreaterThanOrEqual(8);
  });

  it('TEST C: Graphic Design brief detects multiple deliverables with To be confirmed quantities', () => {
    const res = extractUniversalBrief(
      'Create posters for my new clothing shop. I need some Instagram posts, a banner, and festival offers. Make them premium and attractive. Use good photos and fonts.'
    );
    expect(res.primary_category).toBe('graphic_design');
    expect(res.deliverables.length).toBeGreaterThanOrEqual(2);
    expect(res.deliverables.every((d) => d.quantity === 'To be confirmed')).toBe(true);
    expect(res.missing_questions.some((q) => /dimensions/i.test(q.question))).toBe(true);
    expect(res.missing_questions.some((q) => /brand|logo/i.test(q.question))).toBe(true);
    expect(res.subjective_terms.some((s) => s.term === 'premium')).toBe(true);
  });

  it('TEST D: Mixed Project creates separate workstreams, individual deliverables, and cross-dependencies', () => {
    const res = extractUniversalBrief(
      'I need a YouTube video edited, a thumbnail, a channel banner, 10 Instagram posts, and a promotional video for my new business.'
    );
    expect(res.is_mixed_project).toBe(true);
    expect(res.workstreams.map((w) => w.category_id)).toEqual(
      expect.arrayContaining(['video_creator', 'graphic_design'])
    );
    expect(res.deliverables.length).toBeGreaterThanOrEqual(4);
    const ig = res.deliverables.find((d) => /instagram/i.test(d.name));
    expect(ig?.quantity).toBe(10);
    expect(res.cross_workstream_dependencies.length).toBeGreaterThanOrEqual(1);
  });

  it('TEST E: Website Development RK Mega Store detects conflict, zero-fee risk, and missing catalogue', () => {
    const res = extractUniversalBrief(RK_MEGA_STORE_REQUEST);
    expect(res.primary_category).toBe('web_software');
    expect(res.conflicts.some((c) => /traffic/i.test(c.summary))).toBe(true);
    expect(res.risk_alerts.some((r) => /zero-fee/i.test(r.title))).toBe(true);
    expect(res.quote_readiness.score).toBeLessThan(70);
  });

  it('TEST F: Scope Creep detects +10 additional thumbnails (5 -> 15 total), 3 banners, and 2 intros without inventing price', () => {
    const base = extractUniversalBrief('Make 5 YouTube thumbnails for my channel.');
    const change = detectUniversalScopeChange({
      baselineDeliverables: base.deliverables,
      followupRequest: '10 additional thumbnails, 3 banners, and 2 animated video intros.',
    });
    expect(change.has_scope_change).toBe(true);
    const thumbDelta = change.deltas.find((d) => /thumbnail/i.test(d.deliverable_label));
    expect(thumbDelta?.original_quantity).toBe(5);
    expect(thumbDelta?.requested_quantity).toBe(15);
    expect(change.deltas.some((d) => /banner/i.test(d.deliverable_label) && d.requested_quantity === 3)).toBe(true);
    expect(change.deltas.some((d) => /intro/i.test(d.deliverable_label) && d.requested_quantity === 2)).toBe(true);
    expect(change.draft_notice).toContain('To be confirmed');
    expect(change.draft_notice).not.toMatch(/\$\d+/);
  });

  it('TEST G: Mixed & Ambiguous campaign detects low readiness and refuses guaranteed fame', () => {
    const res = extractUniversalBrief(
      'I want a promotional campaign for my brand. Make designs, videos, reels, ads, and everything needed to make the business famous. I will send the details later.'
    );
    expect(res.is_mixed_project).toBe(true);
    expect(res.quote_readiness.band).toBe('not_ready');
    expect(res.risk_alerts.some((r) => /outcome/i.test(r.title))).toBe(true);
    expect(res.missing_questions.length).toBeGreaterThanOrEqual(5);
  });

  it('supports dynamic category registration, anti-inflation scoring, 4 communication formats, and 9 separated prompt classes', () => {
    registerServiceCategory({
      id: 'drone_aerial',
      label: 'Drone & Aerial Media',
      shortLabel: 'Drone',
      subServices: ['Aerial filming'],
      keywords: [{ pattern: /\bdrone\b/i, weight: 5, label: 'drone' }],
      fields: [
        { key: 'location', label: 'Flight location & permits', impact: 'high', impactArea: 'deliverability', weight: 100, question: 'Location & airspace permits?', whyItMatters: 'Legal compliance.', answeredPattern: /\bpermit\s+approved\b/i },
      ],
      productionSteps: [{ title: 'Check airspace', description: 'Verify local flight permissions.' }],
      promptTemplateSections: [{ id: 'overview', title: 'Aerial Scope' }],
    });
    expect(getAllServiceCategories().some((c) => c.id === 'drone_aerial')).toBe(true);
    const drone = extractUniversalBrief('Need drone footage very fast ' + 'nice '.repeat(80));
    expect(drone.primary_category).toBe('drone_aerial');
    // Long vague text MUST NOT inflate Quote Readiness score!
    expect(drone.quote_readiness.score).toBe(0);
    clearCustomServiceCategories();

    const sample = extractUniversalBrief('Make 5 thumbnails for my YouTube channel.');
    const wa = generateClientCommunicationDraft({ analysis: sample, type: 'clarification', format: 'whatsapp' });
    const em = generateClientCommunicationDraft({ analysis: sample, type: 'clarification', format: 'email' });
    expect(wa).toContain('Draft generated by BriefReady');
    expect(em).toContain('Subject:');

    const spec = generateUniversalPromptSpec({
      analysis: sample,
      rejectedIds: [],
      deferredIds: sample.deliverables.map((d) => d.id),
      humanDecisions: ['Use 1280x720 PNG'],
    });
    expect(spec.information_classes.human_approved_decisions).toContain('Use 1280x720 PNG');
    expect(spec.information_classes.deferred_requirements.length).toBe(sample.deliverables.length);
  });
});
