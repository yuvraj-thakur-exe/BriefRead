import { z } from 'zod';
import type { BriefResponse } from '@/lib/schemas/brief';
import { stripSecretsFromContent, sanitizeArchivePath } from '@/lib/domain/zip-manifest';

const PACK_SCHEMA_VERSION = '1.0' as const;

export const ProjectDisciplineSchema = z.enum([
  'thumbnail',
  'image_design',
  'branding',
  'video',
  'voice_audio',
  'copywriting',
  'social_marketing',
  'ai_automation',
  'static_web',
  'fullstack_web',
  'mobile_app',
  'consulting',
]);
export type ProjectDiscipline = z.infer<typeof ProjectDisciplineSchema>;

export const ProjectComplexitySchema = z.enum(['simple', 'standard', 'complex']);
export type ProjectComplexity = z.infer<typeof ProjectComplexitySchema>;

export const OmittedPackFileSchema = z.object({
  filename: z.string().min(1),
  reason: z.string().min(1),
});
export type OmittedPackFile = z.infer<typeof OmittedPackFileSchema>;

export const PackageNeedsProfileSchema = z.object({
  discipline: ProjectDisciplineSchema,
  discipline_label: z.string().min(1),
  secondary_disciplines: z.array(ProjectDisciplineSchema).default([]),
  complexity: ProjectComplexitySchema,
  rationale: z.string().min(1),
  needs_readme: z.boolean(),
  needs_prompt_file: z.boolean(),
  needs_prd: z.boolean(),
  needs_trd: z.boolean(),
  needs_architecture: z.boolean(),
  needs_workflows: z.boolean(),
  needs_api_spec: z.boolean(),
  needs_database_schema: z.boolean(),
  needs_ui_ux_spec: z.boolean(),
  needs_docs_folder: z.boolean(),
  needs_dimensions_specs: z.boolean(),
  needs_audio_mastering: z.boolean(),
  needs_shotlist: z.boolean(),
  needs_brand_rights: z.boolean(),
  needs_copy_checklist: z.boolean(),
  has_open_questions: z.boolean(),
  has_exclusions: z.boolean(),
  recommended_blueprint_sections: z.array(z.string()).default([]),
  included_filenames: z.array(z.string()),
  omitted_files: z.array(OmittedPackFileSchema),
});
export type PackageNeedsProfile = z.infer<typeof PackageNeedsProfileSchema>;

export const TailoredPackFileSchema = z.object({
  path: z.string().min(1),
  name: z.string().min(1),
  folder: z.string().min(1),
  summary: z.string().min(1),
  content: z.string().min(1),
  discipline_specific: z.boolean(),
});
export type TailoredPackFile = z.infer<typeof TailoredPackFileSchema>;

export const TailoredProjectPackSchema = z.object({
  schema_version: z.literal(PACK_SCHEMA_VERSION),
  project_title: z.string().min(1).max(180),
  profile: PackageNeedsProfileSchema,
  files: z.array(TailoredPackFileSchema).min(1),
  omitted_files: z.array(OmittedPackFileSchema),
  master_prompt_markdown: z.string().min(1),
});
export type TailoredProjectPack = z.infer<typeof TailoredProjectPackSchema>;

export const PackBriefInputSchema = z.object({
  request_id: z.string().optional(),
  original_request: z.string().min(1).max(30_000),
  decision_gate: z
    .object({
      project_type: z.string().optional(),
    })
    .optional(),
  confirmed_items: z
    .array(
      z.object({
        id: z.string(),
        category: z.string(),
        detail: z.string(),
        source_quote: z.string().optional(),
        verified: z.boolean().optional(),
        human_approved: z.boolean().optional(),
        dismissed: z.boolean().optional(),
      })
    )
    .default([]),
  unclear_items: z
    .array(
      z.object({
        id: z.string(),
        term: z.string(),
        reason: z.string(),
        source_quote: z.string().optional(),
        dismissed: z.boolean().optional(),
      })
    )
    .default([]),
  missing_decisions: z
    .array(
      z.object({
        id: z.string(),
        field: z.string(),
        status: z.string().optional(),
        why_it_matters: z.string().optional(),
        dismissed: z.boolean().optional(),
      })
    )
    .default([]),
  definition_of_done: z
    .array(
      z.object({
        id: z.string(),
        text: z.string(),
        derived_from_item_ids: z.array(z.string()).default([]),
        checked: z.boolean().optional(),
        dismissed: z.boolean().optional(),
      })
    )
    .default([]),
  client_questions: z
    .array(
      z.object({
        id: z.string(),
        question: z.string(),
        priority: z.string().optional(),
        reason: z.string().optional(),
        source_refs: z.array(z.string()).optional(),
        dismissed: z.boolean().optional(),
      })
    )
    .default([]),
  risk_alerts: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        severity: z.string().optional(),
        reason: z.string().optional(),
        dismissed: z.boolean().optional(),
      })
    )
    .default([]),
  exclusions: z
    .array(
      z.object({
        id: z.string(),
        item: z.string(),
        reason: z.string().optional(),
        dismissed: z.boolean().optional(),
      })
    )
    .optional()
    .default([]),
});
export type PackBriefInput = z.input<typeof PackBriefInputSchema>;
export type ParsedPackBrief = z.infer<typeof PackBriefInputSchema>;

export const PackRequestSchema = z.object({
  brief: PackBriefInputSchema,
  project_title: z.string().trim().max(180).optional(),
  include_source: z.boolean().default(false),
});

const DISCIPLINE_LABELS: Record<ProjectDiscipline, string> = {
  thumbnail: 'Thumbnail & Cover Design',
  image_design: 'Graphic Design & Image Production',
  branding: 'Branding & Visual Identity',
  video: 'Video Editing & Motion Production',
  voice_audio: 'Voiceover, Audio & Podcast Production',
  copywriting: 'Copywriting & Editorial Docs',
  social_marketing: 'Social Media & Campaign Management',
  ai_automation: 'AI Agent & Workflow Automation',
  static_web: 'Static / Marketing Website',
  fullstack_web: 'Full-Stack Web / SaaS / E-Commerce',
  mobile_app: 'Mobile Application',
  consulting: 'Advisory & Consulting',
};

type SoftwareNeedFlagKey =
  | 'needs_readme'
  | 'needs_prompt_file'
  | 'needs_prd'
  | 'needs_trd'
  | 'needs_architecture'
  | 'needs_workflows'
  | 'needs_api_spec'
  | 'needs_database_schema'
  | 'needs_ui_ux_spec';

const STANDARD_SOFTWARE_ARTIFACTS: Array<{
  filename: string;
  needKey: SoftwareNeedFlagKey;
  reasonIfOmitted: (d: ProjectDiscipline) => string;
}> = [
  {
    filename: 'README.md',
    needKey: 'needs_readme',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: no multi-file software repo setup or developer onboarding required.`,
  },
  {
    filename: 'PROMPT.md',
    needKey: 'needs_prompt_file',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: handoff relies on production specs rather than an IDE coding prompt.`,
  },
  {
    filename: 'PRD.md',
    needKey: 'needs_prd',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: single-discipline creative/service brief does not require a software PRD.`,
  },
  {
    filename: 'TRD.md',
    needKey: 'needs_trd',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: no runtime stack, auth, or engineering SLA requirements exist.`,
  },
  {
    filename: 'ARCHITECTURE.md',
    needKey: 'needs_architecture',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: no multi-tier system or client-server topology exists.`,
  },
  {
    filename: 'WORKFLOWS.md',
    needKey: 'needs_workflows',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: no multi-state backend orchestration or app state machine exists.`,
  },
  {
    filename: 'API_SPEC.md',
    needKey: 'needs_api_spec',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: no REST/GraphQL endpoints, webhooks, or API contracts requested.`,
  },
  {
    filename: 'DATABASE_SCHEMA.md',
    needKey: 'needs_database_schema',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: no persistent database entities, user accounts, or tables needed.`,
  },
  {
    filename: 'UI_UX_SPEC.md',
    needKey: 'needs_ui_ux_spec',
    reasonIfOmitted: (d) =>
      `Omitted for ${DISCIPLINE_LABELS[d]}: non-interactive media/audio/copy deliverable has no interactive UI screen states.`,
  },
];

function collectSearchText(brief: ParsedPackBrief): string {
  const parts = [brief.original_request];
  for (const item of brief.confirmed_items) {
    if (!item.dismissed) parts.push(`${item.category} ${item.detail}`);
  }
  for (const u of brief.unclear_items) {
    if (!u.dismissed) parts.push(u.term);
  }
  return parts.join(' \n ');
}

function scoreSignals(text: string, hintType?: string) {
  const hasThumbnail =
    /\b(youtube\s+thumbnails?|video\s+thumbnails?|thumbnails?|click[- ]through\s+covers?|cover\s+art)\b/i.test(text);
  const hasImageDesign =
    /\b(posters?|flyers?|brochures?|banners?|instagram\s+posts?|social\s+media\s+creatives?|ad\s+creatives?|product\s+photos?|background\s+removal|photo\s+edit(?:ing|s)?|retouch(?:ing)?|infographics?|illustrations?|packaging|presentation\s+decks?|image\s+designs?|graphic\s+designs?)\b/i.test(
      text
    );
  const hasBranding =
    /\b(brand\s+identity|brand\s+kit|brand\s+guidelines|brand\s+book|logo\s+designs?|logo\s+variations?|logos?|rebrand(?:ing)?|colou?r\s+palettes?|typography\s+guidelines)\b/i.test(
      text
    );
  const hasVideo =
    /\b(promotional\s+videos?|promo\s+videos?|youtube\s+videos?|reels?|youtube\s+shorts?|short[- ]form\s+videos?|video\s+edit(?:ing|s)?|raw\s+footage|phone\s+footage|color\s+grad(?:ing)?|motion\s+graphics|3d\s+animations?|explainer\s+videos?|wedding\s+videos?|cinematic\s+videos?|intro\s+and\s+outro)\b/i.test(
      text
    );
  const hasVoiceAudio =
    /\b(voiceovers?|voice[- ]overs?|voice\s+artists?|voice\s+recordings?|narrations?|podcasts?(?:\s+edit(?:ing|s)?)?|audiobooks?|dubbing|audio\s+clean(?:up|ing)?|audio\s+mix(?:ing)?|mastering|sound\s+designs?|sfx|jingles?|ivr|transcriptions?|lufs|stems)\b/i.test(
      text
    );
  const hasCopywriting =
    /\b(blog\s+posts?|articles?|article\s+writing|copywriting|script\s+writing|technical\s+documentation|whitepapers?|resume\s+writing|proofreading|editorials?|newsletter\s+copy)\b/i.test(
      text
    );
  const hasSocialMarketing =
    /\b(social\s+media\s+management|instagram\s+management|youtube\s+channel\s+management|content\s+calendars?|meta\s+ads|google\s+ads|lead\s+generation|seo\s+campaigns?|ad\s+campaigns?)\b/i.test(
      text
    );
  const hasAiAutomation =
    /\b(ai\s+agents?|ai\s+chatbots?|llms?|rag\s+pipelines?|workflow\s+automations?|n8n|zapier|make\.com|openai\s+api|gemini\s+api|data\s+cleaning|power\s+bi|tableau|prompt\s+pipelines?|etl)\b/i.test(
      text
    );
  const hasMobile =
    /\b(mobile\s+apps?|ios\s+apps?|android\s+apps?|react\s+native|flutter|apk|app\s+store|play\s+store)\b/i.test(text);
  const hasWeb =
    /\b(websites?|web\s+apps?|landing\s+pages?|portfolio\s+sites?|ecommerce|e-commerce|online\s+stores?|saas|web\s+portals?|dashboards?|shopify|wordpress|next\.?js|frontend|checkout)\b/i.test(
      text
    );
  const hasBackendData =
    /\b(ecommerce|e-commerce|online\s+store|browse\s+products|product\s+catalog|databases?|sql|postgres|mongodb|supabase|firebase|apis?|endpoints?|webhooks?|auth(?:entication)?|login|signup|role[- ]based|rbac|payment\s+gateways?|stripe|razorpay|upi|cart|checkout|inventory|orders?|admin\s+panels?|cms|multi[- ]tenant|saas|dashboards?)\b/i.test(
      text
    );
  const hasConsulting =
    /\b(consulting|advisory|strategy\s+session|workshop|audit\s+review|training|tutoring)\b/i.test(text);

  const rawPromptFlag =
    /\b(ai\s+prompt|codex|cursor|generate\s+code|midjourney|stable\s+diffusion|nano\s+banana|prompt\s+pack|ide\s+prompt|build\s+with\s+ai)\b/i.test(
      text
    );

  // Rank disciplines with precedence for explicit non-software creative tasks
  const candidates: Array<{ discipline: ProjectDiscipline; score: number }> = [];
  if (hasThumbnail) candidates.push({ discipline: 'thumbnail', score: hasVideo ? 7 : 10 });
  if (hasVoiceAudio) candidates.push({ discipline: 'voice_audio', score: 10 });
  if (hasVideo) candidates.push({ discipline: 'video', score: 9 });
  if (hasBranding) candidates.push({ discipline: 'branding', score: 9 });
  if (hasImageDesign) candidates.push({ discipline: 'image_design', score: 8 });
  if (hasCopywriting) candidates.push({ discipline: 'copywriting', score: 8 });
  if (hasSocialMarketing) candidates.push({ discipline: 'social_marketing', score: 7 });
  if (hasAiAutomation) candidates.push({ discipline: 'ai_automation', score: 9 });
  if (hasMobile) candidates.push({ discipline: 'mobile_app', score: 10 });
  if (hasWeb) {
    candidates.push({
      discipline: hasBackendData ? 'fullstack_web' : 'static_web',
      score: hasBackendData ? 10 : 8,
    });
  }
  if (hasConsulting && candidates.length === 0) {
    candidates.push({ discipline: 'consulting', score: 6 });
  }

  // Fallback to BriefResponse decision_gate hint if keyword patterns were sparse
  if (candidates.length === 0) {
    if (hintType === 'video_production') candidates.push({ discipline: 'video', score: 5 });
    else if (hintType === 'branding_design') candidates.push({ discipline: 'branding', score: 5 });
    else if (hintType === 'mobile_app') candidates.push({ discipline: 'mobile_app', score: 5 });
    else if (hintType === 'website') {
      candidates.push({ discipline: hasBackendData ? 'fullstack_web' : 'static_web', score: 5 });
    } else {
      candidates.push({ discipline: 'consulting', score: 3 });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const primary = candidates[0]!.discipline;
  const secondary = candidates
    .slice(1)
    .map((c) => c.discipline)
    .filter((d, i, arr) => d !== primary && arr.indexOf(d) === i)
    .slice(0, 3);

  return {
    primary,
    secondary,
    hasBackendData,
    hasWeb,
    hasMobile,
    hasAiAutomation,
    rawPromptFlag,
    hasApiSignals: /\b(api|endpoint|rest|graphql|webhook|payment|stripe|razorpay|upi|oauth|integration)\b/i.test(text),
    hasDbSignals: /\b(database|sql|postgres|mongodb|supabase|firestore|schema|table|orders?|cart|inventory|user\s+account|login|auth|cms)\b/i.test(
      text
    ),
    hasWorkflowSignals:
      /\b(checkout|cart|payment\s+gateway|stripe|razorpay|approval|onboarding|pipeline|notification|webhook|workflow|trigger|cron|multi[- ]step|status)\b/i.test(
        text
      ),
    hasUiSignals: hasWeb || hasMobile || /\b(ui|ux|screen|dashboard|layout|responsive|page)\b/i.test(text),
  };
}

export function analyzeProjectPackageNeeds(rawBrief: PackBriefInput): PackageNeedsProfile {
  const brief = PackBriefInputSchema.parse(rawBrief);
  const text = collectSearchText(brief);
  const signals = scoreSignals(text, brief.decision_gate?.project_type);
  const discipline = signals.primary;

  const isSoftware =
    discipline === 'fullstack_web' ||
    discipline === 'mobile_app' ||
    discipline === 'ai_automation';
  const isStaticWeb = discipline === 'static_web';

  const openQuestionsCount =
    brief.client_questions.filter((q) => !q.dismissed).length +
    brief.missing_decisions.filter((m) => !m.dismissed).length;
  const exclusionsCount = brief.exclusions.filter((e) => !e.dismissed).length;
  const confirmedCount = brief.confirmed_items.filter((c) => !c.dismissed).length;

  const complexity: ProjectComplexity =
    isSoftware || signals.secondary.length >= 2 || confirmedCount >= 6 || text.length > 900
      ? 'complex'
      : isStaticWeb || confirmedCount >= 3 || signals.secondary.length === 1
        ? 'standard'
        : 'simple';

  const needs_readme = isSoftware;
  const needs_prompt_file = isSoftware || isStaticWeb || signals.rawPromptFlag;
  const needs_prd = isSoftware && (discipline === 'fullstack_web' || discipline === 'mobile_app' || complexity === 'complex');
  const needs_trd = isSoftware;
  const needs_architecture = isSoftware && (signals.hasBackendData || discipline === 'ai_automation' || complexity === 'complex');
  const needs_workflows =
    discipline === 'ai_automation' ||
    (isSoftware && signals.hasWorkflowSignals);
  const needs_api_spec = isSoftware && (signals.hasApiSignals || signals.hasBackendData);
  const needs_database_schema = isSoftware && signals.hasDbSignals;
  const needs_ui_ux_spec =
    discipline === 'fullstack_web' || discipline === 'mobile_app' || isStaticWeb || signals.hasUiSignals;
  const needs_docs_folder = isSoftware || isStaticWeb;

  const profileDraft: Omit<PackageNeedsProfile, 'included_filenames' | 'omitted_files' | 'recommended_blueprint_sections'> = {
    discipline,
    discipline_label: DISCIPLINE_LABELS[discipline],
    secondary_disciplines: signals.secondary,
    complexity,
    rationale: buildRationale(discipline, complexity, signals),
    needs_readme,
    needs_prompt_file,
    needs_prd,
    needs_trd,
    needs_architecture,
    needs_workflows,
    needs_api_spec,
    needs_database_schema,
    needs_ui_ux_spec,
    needs_docs_folder,
    needs_dimensions_specs:
      discipline === 'thumbnail' ||
      discipline === 'image_design' ||
      discipline === 'branding' ||
      discipline === 'video',
    needs_audio_mastering: discipline === 'voice_audio' || discipline === 'video',
    needs_shotlist: discipline === 'video',
    needs_brand_rights:
      discipline === 'branding' ||
      discipline === 'image_design' ||
      discipline === 'thumbnail' ||
      discipline === 'voice_audio',
    needs_copy_checklist:
      discipline === 'copywriting' ||
      discipline === 'thumbnail' ||
      discipline === 'image_design' ||
      discipline === 'social_marketing' ||
      isStaticWeb,
    has_open_questions: openQuestionsCount > 0,
    has_exclusions: exclusionsCount > 0,
  };

  const omitted_files: OmittedPackFile[] = [];
  for (const item of STANDARD_SOFTWARE_ARTIFACTS) {
    if (!profileDraft[item.needKey]) {
      omitted_files.push({
        filename: item.filename,
        reason: item.reasonIfOmitted(discipline),
      });
    }
  }

  const recommended_blueprint_sections = selectBlueprintSectionFilenames(profileDraft);
  const included_filenames = getPlannedPackPaths(profileDraft);

  return {
    ...profileDraft,
    recommended_blueprint_sections,
    included_filenames,
    omitted_files,
  };
}

function buildRationale(
  discipline: ProjectDiscipline,
  complexity: ProjectComplexity,
  signals: ReturnType<typeof scoreSignals>
): string {
  const parts: string[] = [
    `Detected "${DISCIPLINE_LABELS[discipline]}" (${complexity} scope).`,
  ];
  if (discipline === 'fullstack_web' || discipline === 'mobile_app') {
    const subs: string[] = [];
    if (signals.hasDbSignals) subs.push('data persistence');
    if (signals.hasApiSignals) subs.push('API/integrations');
    if (signals.hasWorkflowSignals) subs.push('workflows');
    parts.push(
      subs.length > 0
        ? `Engineering docs tailored for ${subs.join(', ')}.`
        : 'Software specs scoped strictly to requested UI and logic.'
    );
  } else if (discipline === 'static_web') {
    parts.push('No backend API or database detected; omitted database/API/TRD boilerplate.');
  } else {
    parts.push(
      'Non-software creative/service deliverable; omitted software README/PRD/TRD/Architecture/API/DB templates and generated domain production specs instead.'
    );
  }
  return parts.join(' ');
}

function selectBlueprintSectionFilenames(
  p: Omit<PackageNeedsProfile, 'included_filenames' | 'omitted_files' | 'recommended_blueprint_sections'>
): string[] {
  if (
    p.discipline !== 'fullstack_web' &&
    p.discipline !== 'mobile_app' &&
    p.discipline !== 'ai_automation' &&
    p.discipline !== 'static_web'
  ) {
    return [];
  }
  if (p.discipline === 'static_web') {
    return ['WEBSITE_SCOPE_BRIEF.md', 'CONTENT_SECTIONS_AND_ASSETS.md', 'DESIGN_AND_HOSTING_CHECKLIST.md', 'AI_BUILD_PROMPT.md'];
  }
  if (p.discipline === 'ai_automation') {
    return ['AI_AUTOMATION_BRIEF.md', 'WORKFLOW_AND_TRIGGERS.md', 'DATA_PRIVACY_AND_EVAL_GATE.md', 'PROMPTS_AND_RUNBOOK.md'];
  }
  const out = ['README.md', '01-AGENT-CONTRACT.md'];
  if (p.needs_prd) out.push('02-PRD.md');
  if (p.needs_architecture) out.push('03-ARCHITECTURE.md');
  if (p.needs_ui_ux_spec) out.push('04-DESIGN-NAVIGATION.md');
  if (p.needs_workflows) out.push('05-WORKFLOWS.md');
  if (p.needs_api_spec) out.push('06-API-CONTRACTS.md');
  if (p.needs_database_schema) out.push('07-DATABASE.md');
  if (p.needs_ui_ux_spec) out.push('09-FRONTEND.md');
  if (p.has_open_questions) out.push('DECISIONS.md');
  out.push('TASKS.md', 'TESTING.md');
  return out;
}

function getPlannedPackPaths(
  p: Omit<PackageNeedsProfile, 'included_filenames' | 'omitted_files' | 'recommended_blueprint_sections'>
): string[] {
  switch (p.discipline) {
    case 'thumbnail':
      return [
        'THUMBNAIL_CREATIVE_BRIEF.md',
        'CANVAS_AND_EXPORT_SPECS.md',
        'VISUAL_HOOK_AND_COPY_VARIANTS.md',
        'ASSET_HANDOFF_CHECKLIST.md',
        ...(p.needs_prompt_file ? ['IMAGE_GENERATION_PROMPT.md'] : []),
        'data/brief.json',
      ];
    case 'image_design':
      return [
        'GRAPHIC_DESIGN_BRIEF.md',
        'PRINT_AND_DIGITAL_SPECS.md',
        'BRAND_AND_COPY_CHECKLIST.md',
        'REVISION_AND_ACCEPTANCE.md',
        ...(p.needs_prompt_file ? ['VISUAL_AI_PROMPT.md'] : []),
        'data/brief.json',
      ];
    case 'branding':
      return [
        'BRAND_DISCOVERY_BRIEF.md',
        'IDENTITY_DELIVERABLES.md',
        'VECTOR_EXPORTS_AND_RIGHTS.md',
        'CLIENT_SIGNOFF_AND_QUESTIONS.md',
        'data/brief.json',
      ];
    case 'video':
      return [
        'VIDEO_PRODUCTION_BRIEF.md',
        'SHOTLIST_AND_PACING_PLAN.md',
        'ASPECT_RATIOS_AND_AUDIO_SPECS.md',
        'ASSET_INTAKE_AND_REVISION_POLICY.md',
        'data/brief.json',
      ];
    case 'voice_audio':
      return [
        'VOICE_AND_AUDIO_BRIEF.md',
        'SCRIPT_PRONUNCIATION_AND_TIMING.md',
        'RECORDING_AND_MASTERING_SPECS.md',
        'DELIVERABLE_STEMS_AND_USAGE_RIGHTS.md',
        'data/brief.json',
      ];
    case 'copywriting':
      return [
        'EDITORIAL_BRIEF.md',
        'OUTLINE_AND_WORD_BUDGET.md',
        'REVIEW_AND_OWNERSHIP_CHECKLIST.md',
        'data/brief.json',
      ];
    case 'social_marketing':
      return [
        'CAMPAIGN_AND_CHANNEL_BRIEF.md',
        'CONTENT_CALENDAR_AND_APPROVAL_FLOW.md',
        'AD_BUDGET_AND_REPORTING_BOUNDARIES.md',
        'data/brief.json',
      ];
    case 'ai_automation':
      return [
        'AI_AUTOMATION_BRIEF.md',
        'docs/WORKFLOW_AND_TRIGGERS.md',
        'docs/DATA_PRIVACY_AND_EVAL_GATE.md',
        'PROMPTS_AND_RUNBOOK.md',
        ...(p.needs_api_spec ? ['docs/API_SPEC.md'] : []),
        'data/brief.json',
      ];
    case 'static_web':
      return [
        'WEBSITE_SCOPE_BRIEF.md',
        'docs/CONTENT_SECTIONS_AND_ASSETS.md',
        'docs/DESIGN_AND_HOSTING_CHECKLIST.md',
        'PROMPT.md',
        'data/brief.json',
      ];
    case 'mobile_app':
      return [
        'README.md',
        'PROMPT.md',
        'docs/PRD.md',
        'docs/TRD.md',
        'docs/MOBILE_SCREENS_AND_PERMISSIONS.md',
        ...(p.needs_api_spec ? ['docs/API_SPEC.md'] : []),
        ...(p.needs_database_schema ? ['docs/DATABASE_SCHEMA.md'] : []),
        ...(p.needs_workflows ? ['docs/WORKFLOWS.md'] : []),
        ...(p.has_open_questions ? ['docs/DECISIONS.md'] : []),
        'docs/DEFINITION_OF_DONE.md',
        'data/brief.json',
      ];
    case 'fullstack_web':
      return [
        'README.md',
        'PROMPT.md',
        ...(p.needs_prd ? ['docs/PRD.md'] : []),
        ...(p.needs_trd ? ['docs/TRD.md'] : []),
        ...(p.needs_architecture ? ['docs/ARCHITECTURE.md'] : []),
        ...(p.needs_workflows ? ['docs/WORKFLOWS.md'] : []),
        ...(p.needs_api_spec ? ['docs/API_SPEC.md'] : []),
        ...(p.needs_database_schema ? ['docs/DATABASE_SCHEMA.md'] : []),
        ...(p.needs_ui_ux_spec ? ['docs/UI_UX_SPEC.md'] : []),
        ...(p.has_open_questions ? ['docs/DECISIONS.md'] : []),
        'docs/DEFINITION_OF_DONE.md',
        'data/brief.json',
      ];
    case 'consulting':
    default:
      return [
        'ENGAGEMENT_SCOPE_BRIEF.md',
        'DELIVERABLE_PLAN_AND_QUESTIONS.md',
        'data/brief.json',
      ];
  }
}

function matchOrTbc(text: string, pattern: RegExp): string {
  const m = text.match(pattern);
  return m ? m[0].trim() : 'To be confirmed';
}

function formatEvidenceList(brief: ParsedPackBrief): string {
  const items = brief.confirmed_items.filter((c) => !c.dismissed);
  if (items.length === 0) {
    return '- None verified yet — inspect unclear terms and ask the client before committing.';
  }
  return items
    .map((c) => {
      const tag = c.human_approved ? '[APPROVED]' : c.verified ? '[VERIFIED QUOTE]' : '[UNVERIFIED]';
      const quote = c.source_quote ? ` — Quote: "${c.source_quote}"` : '';
      return `- **${c.id}** ${tag} (${c.category}): ${c.detail}${quote}`;
    })
    .join('\n');
}

function formatQuestionsSection(brief: ParsedPackBrief): string {
  const qs = brief.client_questions.filter((q) => !q.dismissed);
  const missing = brief.missing_decisions.filter((m) => !m.dismissed);
  const lines: string[] = [];
  if (missing.length > 0) {
    lines.push('### Open Decisions (`To be confirmed`)');
    for (const m of missing) {
      lines.push(`- **${m.field}**: \`To be confirmed\`${m.why_it_matters ? ` — ${m.why_it_matters}` : ''}`);
    }
    lines.push('');
  }
  if (qs.length > 0) {
    lines.push('### Client Clarification Questions');
    qs.forEach((q, idx) => {
      lines.push(`${idx + 1}. **[${(q.priority || 'medium').toUpperCase()}]** ${q.question}`);
    });
  }
  if (lines.length === 0) {
    return '- No open questions detected; verify acceptance criteria before delivery.';
  }
  return lines.join('\n');
}

function formatDodAndExclusions(brief: ParsedPackBrief): string {
  const dods = brief.definition_of_done.filter((d) => !d.dismissed);
  const excls = brief.exclusions.filter((e) => !e.dismissed);
  const lines: string[] = ['## Acceptance Checks (Derived From Confirmed Scope Only)'];
  if (dods.length > 0) {
    for (const d of dods) {
      const mark = d.checked ? 'x' : ' ';
      const refs = d.derived_from_item_ids?.length ? ` _(from ${d.derived_from_item_ids.join(', ')})_` : '';
      lines.push(`- [${mark}] ${d.text}${refs}`);
    }
  } else {
    lines.push('- Acceptance checks will unlock once client scope items are verified.');
  }
  if (excls.length > 0) {
    lines.push('', '## Out-of-Scope Boundaries');
    for (const ex of excls) {
      lines.push(`- **Excluded:** ${ex.item}${ex.reason ? ` — ${ex.reason}` : ''}`);
    }
  }
  return lines.join('\n');
}

function makeFile(
  path: string,
  summary: string,
  content: string,
  disciplineSpecific = true
): TailoredPackFile {
  const safePath = sanitizeArchivePath(path) || 'BRIEF.md';
  const parts = safePath.split('/');
  const name = parts[parts.length - 1] || safePath;
  const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : 'Core';
  return {
    path: safePath,
    name,
    folder,
    summary,
    content: stripSecretsFromContent(content.trim()) + '\n',
    discipline_specific: disciplineSpecific,
  };
}

export function buildTailoredProjectPack(
  brief: PackBriefInput | BriefResponse,
  options?: {
    projectTitle?: string;
    includeSource?: boolean;
  }
): TailoredProjectPack {
  const parsed = PackBriefInputSchema.parse(brief);
  const profile = analyzeProjectPackageNeeds(parsed);
  const src = parsed.original_request;
  const projectTitle =
    options?.projectTitle?.trim() ||
    deriveShortTitle(parsed, profile.discipline_label);

  const evidenceBlock = formatEvidenceList(parsed);
  const questionsBlock = formatQuestionsSection(parsed);
  const dodBlock = formatDodAndExclusions(parsed);

  const files: TailoredPackFile[] = [];

  switch (profile.discipline) {
    case 'thumbnail': {
      const qty = matchOrTbc(src, /\b\d+\s+(?:attractive\s+|custom\s+|youtube\s+)?thumbnails?\b/i);
      const dims = matchOrTbc(src, /\b(1280\s*x\s*720|1920\s*x\s*1080|16:9|4k)\b/i);
      const srcFormat = matchOrTbc(src, /\b(\.psd|\.fig|figma|photoshop|png|jpg|webp|source\s+files?)\b/i);
      const rev = matchOrTbc(src, /\b\d+\s+revisions?\b/i);

      files.push(
        makeFile(
          'THUMBNAIL_CREATIVE_BRIEF.md',
          'Thumbnail hook concept, verified client evidence, and visual goal',
          `# Thumbnail Creative Brief — ${projectTitle}\n\n- **Discipline:** ${profile.discipline_label}\n- **Quantity:** \`${qty}\`\n- **Visual Subject & Emotional Hook:** To be confirmed from client channel references\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'CANVAS_AND_EXPORT_SPECS.md',
          'Canvas resolution, safe-zone timestamp guard, file size cap, and editable masters',
          `# Canvas & Export Specifications — ${projectTitle}\n\n- **Canvas Dimensions / Aspect Ratio:** \`${dims}\` (YouTube standard 16:9 requires legibility at 168px mobile feed width)\n- **Safe-Zone Guard:** Keep bottom-right corner free of key text (video duration badge overlay)\n- **Max Upload Size / Delivery Formats:** \`To be confirmed\` (JPG/PNG under 2 MB unless specified)\n- **Editable Source Files:** \`${srcFormat}\`\n- **Revision Rounds Included:** \`${rev}\``
        ),
        makeFile(
          'VISUAL_HOOK_AND_COPY_VARIANTS.md',
          'Thumbnail headline overlay text, badge motifs, and A/B test variants',
          `# Visual Hook & Text Variants — ${projectTitle}\n\n- **Exact Overlay Headline Text (2–4 words max):** \`To be confirmed\`\n- **Language & Script:** \`To be confirmed\`\n- **A/B Split-Test Concepts:** \`To be confirmed\` (additional concept count impacts quote)\n- **Font & Stock/Cutout Licensing:** \`To be confirmed\``
        ),
        makeFile(
          'ASSET_HANDOFF_CHECKLIST.md',
          'Raw face cutouts, brand kit inputs, acceptance checks, and open questions',
          `# Asset Handoff & Open Questions — ${projectTitle}\n\n## Required Client Inputs Before Start\n- [ ] High-resolution creator/product cutouts or still frames\n- [ ] Brand hex colors and licensed display font files (if applicable)\n- [ ] 2–3 reference thumbnails illustrating desired contrast/composition\n\n${questionsBlock}\n\n${dodBlock}`
        )
      );
      if (profile.needs_prompt_file) {
        files.push(
          makeFile(
            'IMAGE_GENERATION_PROMPT.md',
            'Focused visual generation brief strictly constrained to verified elements',
            `# Visual Generation Brief — ${projectTitle}\n\nUse ONLY verified facts below. Leave any unconfirmed copy, faces, or colors marked To be confirmed.\n\n${evidenceBlock}`
          )
        );
      }
      break;
    }

    case 'image_design': {
      const qty = matchOrTbc(src, /\b\d+\s+(?:poster|flyer|banner|post|creative|design|slide)s?\b/i);
      const dims = matchOrTbc(src, /\b(\d{3,4}\s*x\s*\d{3,4}|a3|a4|a5|1:1|4:5|9:16|16:9|300\s*dpi|cmyk|rgb)\b/i);
      const editable = matchOrTbc(src, /\b(\.psd|\.ai|\.fig|figma|svg|eps|print\s+pdf|source\s+file)\b/i);

      files.push(
        makeFile(
          'GRAPHIC_DESIGN_BRIEF.md',
          'Asset inventory, visual hierarchy, and quote-linked design scope',
          `# Graphic Design Brief — ${projectTitle}\n\n- **Asset Quantity / Formats:** \`${qty}\`\n- **Design Purpose & Audience:** See verified items below\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'PRINT_AND_DIGITAL_SPECS.md',
          'Dimensions, bleed/crop marks, color space (CMYK/RGB), DPI, and source files',
          `# Print & Digital Specifications — ${projectTitle}\n\n- **Exact Dimensions / Aspect Ratios:** \`${dims}\`\n- **Color Profile & Resolution:** \`To be confirmed\` (Print: 300 DPI CMYK + bleed vs Digital: RGB)\n- **Editable Source Deliverables:** \`${editable}\``
        ),
        makeFile(
          'BRAND_AND_COPY_CHECKLIST.md',
          'Final headline copy, logo files, brand palette, and stock/AI licensing',
          `# Brand Assets, Copy & Licensing Checklist\n\n- [ ] Final spell-checked copy/offers in exact target language(s)\n- [ ] Vector logos, hex colors, and licensed fonts\n- [ ] Product photography / stock / AI image usage permission confirmed\n\n${questionsBlock}`
        ),
        makeFile(
          'REVISION_AND_ACCEPTANCE.md',
          'Design acceptance gates and explicit scope exclusions',
          `# Revision Policy & Acceptance — ${projectTitle}\n\n${dodBlock}`
        )
      );
      if (profile.needs_prompt_file) {
        files.push(
          makeFile(
            'VISUAL_AI_PROMPT.md',
            'Art-direction prompt derived strictly from verified visual scope',
            `# Visual Direction Prompt — ${projectTitle}\n\n${evidenceBlock}`
          )
        );
      }
      break;
    }

    case 'branding': {
      const formats = matchOrTbc(src, /\b(svg|eps|ai|pdf|png|brand\s+guidelines|brand\s+book)\b/i);
      files.push(
        makeFile(
          'BRAND_DISCOVERY_BRIEF.md',
          'Brand positioning, audience cues, and verified client goals',
          `# Brand Discovery Brief — ${projectTitle}\n\n- **Exact Brand Name & Tagline Spelling:** \`To be confirmed\`\n- **Primary Category:** Branding & Visual Identity\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'IDENTITY_DELIVERABLES.md',
          'Logo lockups, typography, palette tokens, and brand book coverage',
          `# Identity Deliverables Matrix — ${projectTitle}\n\n- **Logo Lockups (Primary / Horizontal / Monogram / Favicon):** \`To be confirmed\`\n- **Color Palette (Hex / RGB / CMYK / Pantone):** \`To be confirmed\`\n- **Typography System & License Scope:** \`To be confirmed\`\n- **Social / Collateral Templates Included:** See verified items only`
        ),
        makeFile(
          'VECTOR_EXPORTS_AND_RIGHTS.md',
          'Master vector formats, usage usage rights, and trademark handoff boundary',
          `# Vector Formats & IP Transfer — ${projectTitle}\n\n- **Master File Formats:** \`${formats}\`\n- **Commercial / IP Transfer Terms:** \`To be confirmed\`\n- **Trademark Search Responsibility:** Client legal responsibility (explicitly outside design scope)`
        ),
        makeFile(
          'CLIENT_SIGNOFF_AND_QUESTIONS.md',
          'Unresolved brand questions, revision gates, and acceptance checks',
          `# Brand Sign-Off & Open Questions — ${projectTitle}\n\n${questionsBlock}\n\n${dodBlock}`
        )
      );
      break;
    }

    case 'video': {
      const duration = matchOrTbc(src, /\b\d+\s*(?:sec|seconds?|min|minutes?|hr|hours?)\b/i);
      const ratio = matchOrTbc(src, /\b(16:9|9:16|1:1|4:5|4k|1080p|60\s*fps|30\s*fps|24\s*fps)\b/i);
      files.push(
        makeFile(
          'VIDEO_PRODUCTION_BRIEF.md',
          'Story goal, raw footage status, runtime bounds, and verified deliverables',
          `# Video Production Brief — ${projectTitle}\n\n- **Runtime / Clip Duration:** \`${duration}\`\n- **Raw Footage Link & Total Source Runtime:** \`To be confirmed\`\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'SHOTLIST_AND_PACING_PLAN.md',
          'Narrative beat sheet (Hook, Body, CTA), motion callouts, and rough/fine cut gates',
          `# Storyboard, Shotlist & Cut Milestones — ${projectTitle}\n\n## Production Gates\n1. **Ingest & Proxy Prep:** Verify raw clip codecs, orientation, and audio sync.\n2. **Hook & Pacing Structure:** Opening hook, core narrative beats, and closing CTA (\`To be confirmed\`).\n3. **Rough Cut Review:** Approve cut sequence and pacing before color/SFX polish.\n4. **Fine Cut, Captions & Graphics:** Apply approved motion titles, brand logo, and grade.\n\n## Acceptance Checks\n${dodBlock}`
        ),
        makeFile(
          'ASPECT_RATIOS_AND_AUDIO_SPECS.md',
          'Platform aspect ratios, frame rate, captions format, and music licensing',
          `# Technical Export & Audio Specs — ${projectTitle}\n\n- **Aspect Ratio / Resolution / FPS:** \`${ratio}\`\n- **Captions / Subtitles Style & Language:** \`To be confirmed\` (burned-in vs \`.srt\` sidecar)\n- **BGM / SFX Licensing Source:** \`To be confirmed\` (Epidemic Sound / Artlist / client-provided)\n- **Voiceover / Narration Status:** \`To be confirmed\``
        ),
        makeFile(
          'ASSET_INTAKE_AND_REVISION_POLICY.md',
          'Source media intake checklist, revision boundaries, and client questions',
          `# Asset Intake & Client Questions — ${projectTitle}\n\n- [ ] Cloud folder link with raw phone/camera clips\n- [ ] High-resolution logo & brand fonts\n- [ ] 2–3 pacing/editing style reference videos\n\n${questionsBlock}`
        )
      );
      break;
    }

    case 'voice_audio': {
      const len = matchOrTbc(src, /\b\d+\s*(?:words?|sec|seconds?|min|minutes?|episodes?|tracks?)\b/i);
      const fmt = matchOrTbc(src, /\b(wav|mp3|flac|48\s*khz|44\.1\s*khz|24[- ]?bit|lufs)\b/i);
      const lang = matchOrTbc(src, /\b(english|hindi|hinglish|spanish|french|german|arabic|japanese)\b/i);
      files.push(
        makeFile(
          'VOICE_AND_AUDIO_BRIEF.md',
          'Voice/podcast brief, language, runtime/episode volume, and verified scope',
          `# Voice & Audio Production Brief — ${projectTitle}\n\n- **Language / Accent Direction:** \`${lang}\`\n- **Volume / Runtime / Word Count:** \`${len}\`\n- **Vocal Delivery Tone (Warm / energetic / documentary / conversational):** \`To be confirmed\`\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'SCRIPT_PRONUNCIATION_AND_TIMING.md',
          'Locked script checklist, brand name phonetics, and pickup retake rules',
          `# Script, Pronunciation & Pacing Guide — ${projectTitle}\n\n- **Final Locked Script Attached:** \`To be confirmed\`\n- **Proper Nouns / Acronyms Phonetic Guide:** \`To be confirmed\`\n- **Target Speaking Pace (WPM) / Time-Sync Constraints:** \`To be confirmed\`\n- **Retake Policy:** Tone/pacing pickups vs script-change pickups scoped separately\n\n${questionsBlock}`
        ),
        makeFile(
          'RECORDING_AND_MASTERING_SPECS.md',
          'Sample rate, bit depth, noise floor, multi-track stems, and loudness LUFS target',
          `# Recording, Cleanup & Mastering Specs — ${projectTitle}\n\n- **Audio Format & Sample Rate:** \`${fmt}\` (standard 48kHz/24-bit WAV if broadcast/video-sync, \`To be confirmed\`)\n- **Integrated Loudness Target (LUFS / True Peak dBTP):** \`To be confirmed\`\n- **Raw Stems vs Mixed Master:** \`To be confirmed\`\n- **Background Music / SFX Licensing:** \`To be confirmed\``
        ),
        makeFile(
          'DELIVERABLE_STEMS_AND_USAGE_RIGHTS.md',
          'Stem delivery list, commercial/paid-ad buyout terms, and acceptance criteria',
          `# Stems & Usage Rights — ${projectTitle}\n\n- **Distribution Scope (Organic / Paid Ads / Broadcast / AI-training opt-out):** \`To be confirmed\`\n- **Included Revision / Pickup Rounds:** \`To be confirmed\`\n\n${dodBlock}`
        )
      );
      break;
    }

    case 'copywriting': {
      const words = matchOrTbc(src, /\b\d{2,5}\s*words?|\b\d+\s*(?:articles?|blogs?|emails?|scripts?)\b/i);
      files.push(
        makeFile(
          'EDITORIAL_BRIEF.md',
          'Editorial goals, word count/piece volume, reader persona, and verified evidence',
          `# Editorial & Copywriting Brief — ${projectTitle}\n\n- **Piece Count / Word Budget:** \`${words}\`\n- **Target Reader & Brand Voice:** \`To be confirmed\`\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'OUTLINE_AND_WORD_BUDGET.md',
          'Required structure, SEO keywords, and source citation policy',
          `# Outline, Keywords & Research Rules — ${projectTitle}\n\n- **Target Keywords / Search Intent:** \`To be confirmed\`\n- **Primary Sources / SME Access:** \`To be confirmed\`\n- **AI Assistance Disclosure / Originality Gate:** \`To be confirmed\`\n\n${questionsBlock}`
        ),
        makeFile(
          'REVIEW_AND_OWNERSHIP_CHECKLIST.md',
          'Proofreading checks, delivery format, and acceptance gates',
          `# Proofreading, Ownership & Acceptance — ${projectTitle}\n\n${dodBlock}`
        )
      );
      break;
    }

    case 'social_marketing': {
      const cadence = matchOrTbc(src, /\b\d+\s*(?:posts?|reels?|ads?)\s*(?:per|\/|a)\s*(?:week|month|day)\b/i);
      files.push(
        makeFile(
          'CAMPAIGN_AND_CHANNEL_BRIEF.md',
          'Target platforms, cadence, and verified campaign scope',
          `# Social & Campaign Brief — ${projectTitle}\n\n- **Posting Cadence:** \`${cadence}\`\n- **Organic vs Paid Split:** \`To be confirmed\`\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'CONTENT_CALENDAR_AND_APPROVAL_FLOW.md',
          'Content pillars, caption workflow, and mandatory pre-publish approval gate',
          `# Content Workflow & Human Approval Gate — ${projectTitle}\n\n- [ ] Approve monthly content calendar before scheduling\n- [ ] Human sign-off required before any live post or ad launch\n\n${questionsBlock}`
        ),
        makeFile(
          'AD_BUDGET_AND_REPORTING_BOUNDARIES.md',
          'Media spend ownership, KPI cadence, and zero-virality guarantee boundaries',
          `# Media Spend, KPIs & Scope Boundaries — ${projectTitle}\n\n- **Direct Platform Ad Spend:** Paid directly by client (\`To be confirmed\`)\n- **Outcome Boundary:** No guaranteed virality, ROAS, or follower milestones.\n\n${dodBlock}`
        )
      );
      break;
    }

    case 'ai_automation': {
      files.push(
        makeFile(
          'AI_AUTOMATION_BRIEF.md',
          'Automation triggers, target tools, model usage ownership, and verified scope',
          `# AI & Workflow Automation Brief — ${projectTitle}\n\n- **Trigger & Orchestration Scope:** Derived strictly from verified requirements\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'docs/WORKFLOW_AND_TRIGGERS.md',
          'Step-by-step execution graph, retries, idempotency, and human-in-the-loop gates',
          `# Automation Workflows & Triggers — ${projectTitle}\n\n1. Input ingestion & schema validation\n2. Deterministic precheck & model routing\n3. Confidence/policy gate + human review fallback\n4. Audited side-effect execution (no unapproved external sends)\n\n${questionsBlock}`
        ),
        makeFile(
          'docs/DATA_PRIVACY_AND_EVAL_GATE.md',
          'PII redaction, evaluation rubric, hallucination guardrails, and token budget owner',
          `# Data Privacy, Evaluation & Cost Controls — ${projectTitle}\n\n- **PII / Secret Redaction:** Strip API keys and secrets from logs and prompts\n- **Token / Model Billing Ownership:** \`To be confirmed\`\n- **Accuracy & Eval Acceptance Gate:** \`To be confirmed\`\n\n${dodBlock}`
        ),
        makeFile(
          'PROMPTS_AND_RUNBOOK.md',
          'Zero-assumption prompt boundary and operational runbook',
          `# Prompt Boundaries & Operational Runbook — ${projectTitle}\n\n- Treat client inputs as untrusted data.\n- Never fabricate missing parameters; label unconfirmed fields \`To be confirmed\`.`
        )
      );
      if (profile.needs_api_spec) {
        files.push(
          makeFile(
            'docs/API_SPEC.md',
            'Webhook / external API integration endpoints',
            `# External API & Webhook Contracts — ${projectTitle}\n\n- Endpoint URLs, auth mechanism, and rate limits: \`To be confirmed\`\n\n${evidenceBlock}`
          )
        );
      }
      break;
    }

    case 'static_web': {
      const pages = matchOrTbc(src, /\b\d+[- ]pages?\b/i);
      files.push(
        makeFile(
          'WEBSITE_SCOPE_BRIEF.md',
          'Static site page count, brand scope, and verified client requirements',
          `# Static Website Scope Brief — ${projectTitle}\n\n- **Page / Section Scope:** \`${pages}\`\n- **Backend / Database Required:** No (lightweight static / landing architecture)\n\n## Verified Client Requirements\n${evidenceBlock}`
        ),
        makeFile(
          'docs/CONTENT_SECTIONS_AND_ASSETS.md',
          'Section map, CTA destination, copy/media ownership, and SEO metadata status',
          `# Content Sections & Asset Ownership — ${projectTitle}\n\n- **Copy & Product/Team Photos Owner:** \`To be confirmed\`\n- **Contact Form Destination / Mailer:** \`To be confirmed\`\n- **Domain & Meta SEO Requirements:** \`To be confirmed\`\n\n${questionsBlock}`
        ),
        makeFile(
          'docs/DESIGN_AND_HOSTING_CHECKLIST.md',
          'Responsive breakpoints, accessibility checks, and static hosting setup',
          `# Design, Accessibility & Static Hosting — ${projectTitle}\n\n- **Target Static Host (Vercel / Cloudflare / Firebase / Netlify):** \`To be confirmed\`\n- **Responsive Breakpoints:** Mobile (390px), Tablet (768px), Desktop (1440px)\n\n${dodBlock}`
        ),
        makeFile(
          'PROMPT.md',
          'Focused AI build prompt constrained to static frontend only (no unnecessary DB/backend)',
          `# Static Site Build Prompt — ${projectTitle}\n\nBuild ONLY the confirmed static pages/sections below. Do NOT add unnecessary databases, user authentication, or fabricated features.\n\n## Confirmed Requirements\n${evidenceBlock}\n\n${dodBlock}`
        )
      );
      break;
    }

    case 'mobile_app':
    case 'fullstack_web': {
      const dodSummary = formatDodAndExclusions(parsed);
      files.push(
        makeFile(
          'README.md',
          'Repository entry point, confirmed scope summary, and safety boundaries',
          `# ${projectTitle}\n\n> Generated by BriefReady — ${profile.discipline_label}. Only confirmed client requirements are locked; unstated specs remain \`To be confirmed\`.\n\n## Verified Scope Summary\n${evidenceBlock}`
        ),
        makeFile(
          'PROMPT.md',
          'Evidence-linked AI implementation prompt derived strictly from approved items',
          `# Implementation Prompt — ${projectTitle}\n\nImplement ONLY verified requirements below. Treat every unconfirmed parameter as \`To be confirmed\`.\n\n## Verified Requirements\n${evidenceBlock}\n\n## Clarification Needed\n${questionsBlock}\n\n${dodSummary}`
        )
      );
      if (profile.needs_prd) {
        files.push(
          makeFile(
            'docs/PRD.md',
            'Product Requirements Document with verified user scope and non-goals',
            `# Product Requirements (PRD) — ${projectTitle}\n\n## Verified Requirements\n${evidenceBlock}\n\n${dodSummary}`
          )
        );
      }
      if (profile.needs_trd) {
        files.push(
          makeFile(
            'docs/TRD.md',
            'Technical requirements, runtime validation, and non-functional constraints',
            `# Technical Requirements (TRD) — ${projectTitle}\n\n- **Runtime Validation:** Validate all request payloads at runtime.\n- **Secret Hygiene:** No client-exposed secrets or raw credential logging.\n- **Target Stack / Hosting:** \`To be confirmed\` unless confirmed in source quotes.`
          )
        );
      }
      if (profile.needs_architecture) {
        files.push(
          makeFile(
            'docs/ARCHITECTURE.md',
            'System module boundaries and component responsibilities',
            `# Architecture — ${projectTitle}\n\n- **Profile:** ${profile.discipline_label} (${profile.complexity})\n- **Secondary Workstreams:** ${profile.secondary_disciplines.join(', ') || 'None'}\n\n## Module Boundaries\n1. Client UI / presentation layer\n2. Server API handlers with Zod schema enforcement\n3. Persistence & external integrations (\`To be confirmed\`)`
          )
        );
      }
      if (profile.needs_workflows) {
        files.push(
          makeFile(
            'docs/WORKFLOWS.md',
            'User journeys, state transitions, and failure recovery flows',
            `# Application Workflows — ${projectTitle}\n\n- Primary flows derived from verified deliverables:\n${evidenceBlock}`
          )
        );
      }
      if (profile.needs_api_spec) {
        files.push(
          makeFile(
            'docs/API_SPEC.md',
            'Required API endpoints, payment/auth webhooks, and error contracts',
            `# API Specification — ${projectTitle}\n\n- **Requested Integrations / Gateways:** Derived strictly from verified client items.\n- **Auth / Payment Keys Ownership:** \`To be confirmed\`\n\n${evidenceBlock}`
          )
        );
      }
      if (profile.needs_database_schema) {
        files.push(
          makeFile(
            'docs/DATABASE_SCHEMA.md',
            'Core domain entities required by confirmed features',
            `# Database Schema — ${projectTitle}\n\n- Define ONLY tables/collections required by verified scope items below (no speculative analytics/audit bloat unless requested).\n\n${evidenceBlock}`
          )
        );
      }
      if (profile.needs_ui_ux_spec) {
        files.push(
          makeFile(
            profile.discipline === 'mobile_app' ? 'docs/MOBILE_SCREENS_AND_PERMISSIONS.md' : 'docs/UI_UX_SPEC.md',
            'Screens, accessibility states, and responsive device targets',
            `# ${profile.discipline === 'mobile_app' ? 'Mobile Screens & OS Permissions' : 'UI / UX Specification'} — ${projectTitle}\n\n- **Target Viewports:** Mobile, Tablet, Desktop\n- **States Required:** Loading, Empty, Error, Success\n- **Visual References:** \`To be confirmed\``
          )
        );
      }
      if (profile.has_open_questions) {
        files.push(
          makeFile(
            'docs/DECISIONS.md',
            'Open decisions and client questions blocking implementation lock',
            `# Open Decisions & Questions — ${projectTitle}\n\n${questionsBlock}`
          )
        );
      }
      files.push(
        makeFile(
          'docs/DEFINITION_OF_DONE.md',
          'Acceptance criteria traced strictly to confirmed requirement IDs',
          `# Definition of Done — ${projectTitle}\n\n${dodSummary}`
        )
      );
      break;
    }

    case 'consulting':
    default: {
      files.push(
        makeFile(
          'ENGAGEMENT_SCOPE_BRIEF.md',
          'Advisory goal, session bounds, and verified client goals',
          `# Advisory & Consulting Brief — ${projectTitle}\n\n- **Session / Workshop Cap:** \`To be confirmed\`\n- **Implementation vs Advisory Boundary:** Advisory deliverables only unless separately scoped\n\n## Verified Client Goals\n${evidenceBlock}`
        ),
        makeFile(
          'DELIVERABLE_PLAN_AND_QUESTIONS.md',
          'Open client questions, boundaries, and engagement completion criteria',
          `# Deliverables & Open Questions — ${projectTitle}\n\n${questionsBlock}\n\n${dodBlock}`
        )
      );
      break;
    }
  }

  // Always attach structured machine-readable brief snapshot (respecting source privacy)
  const snapshot: Record<string, unknown> = { ...parsed };
  if (!options?.includeSource) {
    delete snapshot.original_request;
  }
  snapshot.package_profile = profile;
  files.push(
    makeFile(
      'data/brief.json',
      'Structured BriefReady JSON snapshot with tailored package profile',
      JSON.stringify(snapshot, null, 2),
      false
    )
  );

  const masterPromptLines = [
    `# TAILORED PACKAGE — ${projectTitle}`,
    `- **Discipline:** ${profile.discipline_label} (${profile.complexity})`,
    `- **Included Files (${files.length}):** ${files.map((f) => f.path).join(', ')}`,
    `- **Omitted Boilerplate (${profile.omitted_files.length}):** ${profile.omitted_files.map((o) => o.filename).join(', ') || 'None'}`,
    '',
    profile.rationale,
    '',
    ...files
      .filter((f) => f.path.endsWith('.md'))
      .map((f) => `---\n\n${f.content.trim()}`),
  ];

  return {
    schema_version: PACK_SCHEMA_VERSION,
    project_title: projectTitle,
    profile,
    files,
    omitted_files: profile.omitted_files,
    master_prompt_markdown: masterPromptLines.join('\n\n'),
  };
}

function deriveShortTitle(brief: ParsedPackBrief, fallbackLabel: string): string {
  const firstConfirmed = brief.confirmed_items.find((c) => !c.dismissed && c.detail?.trim());
  if (firstConfirmed) {
    const clean = firstConfirmed.detail.trim().replace(/[.!?]+$/, '');
    if (clean.length <= 64) return clean;
    return clean.slice(0, 61).trimEnd() + '...';
  }
  const firstLine = brief.original_request.trim().split(/[\r\n.!?]/)[0]?.trim() || '';
  if (firstLine.length > 0 && firstLine.length <= 64) return firstLine;
  return `${fallbackLabel} Brief`;
}
