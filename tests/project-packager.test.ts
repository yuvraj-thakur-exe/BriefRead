import { describe, expect, it } from 'vitest';
import {
  analyzeProjectPackageNeeds,
  buildTailoredProjectPack,
} from '@/lib/domain/project-packager';
import { extractUniversalBrief } from '@/lib/domain/universal-engine';
import { generateBlueprintPromptPack } from '@/lib/ai/blueprint-service';
import { SCHEMA_VERSION, type BriefResponse } from '@/lib/schemas/brief';

function makeBaseBrief(
  originalRequest: string,
  overrides?: Partial<BriefResponse>
): BriefResponse {
  return {
    schema_version: SCHEMA_VERSION,
    request_id: 'req_test_pack',
    original_request: originalRequest,
    decision_gate: {
      project_type: 'other',
      ambiguity_severity: 3,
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
        detail: originalRequest.slice(0, 80),
        source_quote: originalRequest.slice(0, 80),
        verified: true,
        human_edited: false,
      },
    ],
    unclear_items: [],
    missing_decisions: [
      {
        id: 'm1',
        field: 'Target delivery deadline',
        status: 'To be confirmed',
        why_it_matters: 'Prevents rush disputes.',
      },
    ],
    definition_of_done: [
      {
        id: 'd1',
        text: 'Deliver approved scope matching verified items.',
        derived_from_item_ids: ['c1'],
        checked: false,
      },
    ],
    client_questions: [
      {
        id: 'q1',
        question: 'Please confirm final delivery format and deadline.',
        priority: 'high',
        reason: 'Required to schedule production.',
        source_refs: ['c1'],
      },
    ],
    risk_alerts: [],
    conflicts: [],
    exclusions: [
      {
        id: 'e1',
        item: 'Unrequested extra variations',
        reason: 'Not present in verified scope.',
        source: 'deterministic_gap',
      },
    ],
    validation_warnings: [],
    provider_metadata: {
      provider: 'fake',
      model: 'test-model',
      schema_version: SCHEMA_VERSION,
    },
    ...overrides,
  };
}

describe('Problem-aware Project Packager (no one-size-fits-all templates)', () => {
  it('generates thumbnail-only specs and omits software boilerplate (README/PROMPT/PRD/TRD/API/DB)', () => {
    const req = 'Need 3 YouTube thumbnails with bold text and face cutouts asap.';
    const brief = makeBaseBrief(req, {
      decision_gate: {
        project_type: 'branding_design',
        ambiguity_severity: 3,
        has_clear_budget: false,
        has_hard_deadline: false,
        has_target_audience: false,
        has_deliverables: true,
        has_vague_adjectives: true,
        is_scope_creep_request: false,
      },
    });

    const pack = buildTailoredProjectPack(brief, { projectTitle: 'Creator Thumbnails' });
    const paths = pack.files.map((f) => f.path);

    expect(pack.profile.discipline).toBe('thumbnail');
    expect(paths).toContain('THUMBNAIL_CREATIVE_BRIEF.md');
    expect(paths).toContain('CANVAS_AND_EXPORT_SPECS.md');
    expect(paths).toContain('VISUAL_HOOK_AND_COPY_VARIANTS.md');
    expect(paths).toContain('ASSET_HANDOFF_CHECKLIST.md');
    expect(paths).toContain('data/brief.json');

    expect(paths).not.toContain('README.md');
    expect(paths).not.toContain('PROMPT.md');
    expect(paths).not.toContain('docs/PRD.md');
    expect(paths).not.toContain('docs/TRD.md');
    expect(paths).not.toContain('docs/API_SPEC.md');
    expect(paths).not.toContain('docs/DATABASE_SCHEMA.md');
    expect(paths).not.toContain('docs/ARCHITECTURE.md');

    const canvas = pack.files.find((f) => f.path === 'CANVAS_AND_EXPORT_SPECS.md')!;
    expect(canvas.content).toContain('To be confirmed');
  });

  it('generates video production files without PRD/TRD/API/DB bloat', () => {
    const req = 'Create an engaging promotional video for our new cafe with phone footage and logo.';
    const pack = buildTailoredProjectPack(
      makeBaseBrief(req, {
        decision_gate: {
          project_type: 'video_production',
          ambiguity_severity: 3,
          has_clear_budget: false,
          has_hard_deadline: false,
          has_target_audience: false,
          has_deliverables: true,
          has_vague_adjectives: true,
          is_scope_creep_request: false,
        },
      })
    );
    const paths = pack.files.map((f) => f.path);

    expect(pack.profile.discipline).toBe('video');
    expect(paths).toContain('VIDEO_PRODUCTION_BRIEF.md');
    expect(paths).toContain('SHOTLIST_AND_PACING_PLAN.md');
    expect(paths).toContain('ASPECT_RATIOS_AND_AUDIO_SPECS.md');
    expect(paths).toContain('ASSET_INTAKE_AND_REVISION_POLICY.md');
    expect(paths).not.toContain('README.md');
    expect(paths).not.toContain('docs/DATABASE_SCHEMA.md');
  });

  it('classifies voice/audio & podcast requests cleanly across packager and universal engine', () => {
    const req = 'Need 2 Hindi podcast episodes cleaned and a 60 sec commercial voiceover in WAV stems.';
    const brief = makeBaseBrief(req);
    const pack = buildTailoredProjectPack(brief);
    const paths = pack.files.map((f) => f.path);

    expect(pack.profile.discipline).toBe('voice_audio');
    expect(paths).toContain('VOICE_AND_AUDIO_BRIEF.md');
    expect(paths).toContain('SCRIPT_PRONUNCIATION_AND_TIMING.md');
    expect(paths).toContain('RECORDING_AND_MASTERING_SPECS.md');
    expect(paths).toContain('DELIVERABLE_STEMS_AND_USAGE_RIGHTS.md');
    expect(paths).not.toContain('README.md');
    expect(paths).not.toContain('docs/UI_UX_SPEC.md');
    expect(paths).not.toContain('docs/API_SPEC.md');

    const universal = extractUniversalBrief(req);
    expect(universal.workstreams.some((w) => w.category_id === 'audio_podcast')).toBe(true);
    expect(universal.deliverables.some((d) => d.service_category === 'audio_podcast')).toBe(true);
  });

  it('distinguishes graphic design posters and branding kits from one another', () => {
    const posterPack = buildTailoredProjectPack(
      makeBaseBrief('Design 4 festival promotional posters in A4 CMYK print PDF.')
    );
    expect(posterPack.profile.discipline).toBe('image_design');
    expect(posterPack.files.map((f) => f.path)).toContain('PRINT_AND_DIGITAL_SPECS.md');
    expect(posterPack.files.map((f) => f.path)).not.toContain('BRAND_DISCOVERY_BRIEF.md');

    const brandPack = buildTailoredProjectPack(
      makeBaseBrief('Create a complete logo design and brand identity guidelines book with color palette.')
    );
    expect(brandPack.profile.discipline).toBe('branding');
    expect(brandPack.files.map((f) => f.path)).toContain('BRAND_DISCOVERY_BRIEF.md');
    expect(brandPack.files.map((f) => f.path)).toContain('VECTOR_EXPORTS_AND_RIGHTS.md');
    expect(brandPack.files.map((f) => f.path)).not.toContain('docs/API_SPEC.md');
  });

  it('omits DB/API/TRD for a simple 4-page portfolio site while keeping fullstack docs for E-commerce SaaS', () => {
    const staticBrief = makeBaseBrief('Build a clean 4-page photography portfolio website.');
    const staticPack = buildTailoredProjectPack(staticBrief);
    const staticPaths = staticPack.files.map((f) => f.path);

    expect(staticPack.profile.discipline).toBe('static_web');
    expect(staticPaths).toContain('WEBSITE_SCOPE_BRIEF.md');
    expect(staticPaths).toContain('PROMPT.md');
    expect(staticPaths).not.toContain('docs/DATABASE_SCHEMA.md');
    expect(staticPaths).not.toContain('docs/API_SPEC.md');
    expect(staticPaths).not.toContain('docs/TRD.md');

    const ecomBrief = makeBaseBrief(
      'Build an e-commerce store with customer login, product database, shopping cart, and Razorpay payment gateway.'
    );
    const ecomPack = buildTailoredProjectPack(ecomBrief);
    const ecomPaths = ecomPack.files.map((f) => f.path);

    expect(ecomPack.profile.discipline).toBe('fullstack_web');
    expect(ecomPaths).toContain('README.md');
    expect(ecomPaths).toContain('PROMPT.md');
    expect(ecomPaths).toContain('docs/PRD.md');
    expect(ecomPaths).toContain('docs/API_SPEC.md');
    expect(ecomPaths).toContain('docs/DATABASE_SCHEMA.md');
    expect(ecomPaths).toContain('docs/WORKFLOWS.md');
  });

  it('blueprint generator emits domain-tailored sections under tailored preset without forcing 17 software docs', async () => {
    const voiceBrief = makeBaseBrief('Record 3 English corporate training voiceovers in 48kHz WAV.');
    const pack = await generateBlueprintPromptPack({
      requestId: 'req_bp_voice',
      brief: voiceBrief,
      lockedBaseline: null,
      preset: 'tailored',
      gateMode: 'allow_open_placeholders',
      stack: {},
      projectTitle: 'Training Voiceovers',
      preferAi: false,
    });

    const names = pack.sections.map((s) => s.filename);
    expect(pack.package_profile?.discipline).toBe('voice_audio');
    expect(names).toContain('VOICE_AND_AUDIO_BRIEF.md');
    expect(names).not.toContain('06-API-CONTRACTS.md');
    expect(names).not.toContain('07-DATABASE.md');
    expect(pack.omitted_files?.some((o) => o.filename === 'DATABASE_SCHEMA.md')).toBe(true);
  });

  it('POST /api/pack returns tailored pack and strips original_request when include_source=false', async () => {
    const mod = await import('@/app/api/pack/route');
    const reqBody = {
      brief: makeBaseBrief('Design 2 gaming YouTube thumbnails with bold text.'),
      project_title: 'Gaming Thumbnails',
      include_source: false,
    };
    const res = await mod.POST(
      new Request('http://127.0.0.1:3000/api/pack', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(reqBody),
      })
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      pack: {
        profile: ReturnType<typeof analyzeProjectPackageNeeds>;
        files: Array<{ path: string; content: string }>;
      };
      latency_ms: number;
    };
    expect(data.pack.profile.discipline).toBe('thumbnail');
    expect(data.latency_ms).toBeGreaterThanOrEqual(1);
    const briefJsonFile = data.pack.files.find((f) => f.path === 'data/brief.json')!;
    expect(briefJsonFile).toBeTruthy();
    const parsedJson = JSON.parse(briefJsonFile.content);
    expect(parsedJson.original_request).toBeUndefined();

    const badRes = await mod.POST(
      new Request('http://127.0.0.1:3000/api/pack', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      })
    );
    expect(badRes.status).toBe(400);
  });
});
