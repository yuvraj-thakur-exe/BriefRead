import {
  getAllServiceCategories,
  getServiceCategoryById,
  type ServiceCategoryDefinition,
} from '@/lib/domain/service-registry';
import type {
  CommunicationFormat,
  CommunicationType,
  DetectedWorkstream,
  DomainRequirementField,
  PrioritizedQuestion,
  ProductionTask,
  QuoteReadinessV2,
  UniversalAnalysisResult,
  UniversalChangeDelta,
  UniversalChangeOrderResult,
  UniversalDeliverable,
  UniversalPromptSpec,
} from '@/lib/schemas/universal';

const SUBJECTIVE_TERM_RULES: Array<{ pattern: RegExp; term: string; reason: string }> = [
  { pattern: /\battractive\b/i, term: 'attractive', reason: 'Subjective aesthetic adjective; needs reference links or style direction.' },
  { pattern: /\bmake\s+the\s+faces\s+look\s+better\b/i, term: 'make the faces look better', reason: 'Unclear retouching level (natural lighting vs heavy smoothing/cutout).' },
  { pattern: /\bpopular\s+creators?\b/i, term: 'popular creators', reason: 'No specific creator names or reference thumbnail links provided.' },
  { pattern: /\bvery\s+fast\b|\basap\b|\burgently?\b/i, term: 'very fast', reason: 'Unbounded urgency wording; requires exact date and timezone.' },
  { pattern: /\bprofessional\b/i, term: 'professional', reason: 'Qualitative style term; clarify pacing, typography, or reference quality.' },
  { pattern: /\bviral\b/i, term: 'viral', reason: 'Uncontrollable marketing outcome; freelancers cannot guarantee virality.' },
  { pattern: /\btrending\b/i, term: 'trending', reason: 'Shifting style cue; needs concrete reference clips.' },
  { pattern: /\buse\s+your\s+creativity\b/i, term: 'use your creativity', reason: 'Open-ended creative brief increases revision risk.' },
  { pattern: /\bpremium\b/i, term: 'premium', reason: 'Subjective visual positioning; needs brand kit or reference examples.' },
  { pattern: /\bgood\s+photos?\b|\bgood\s+fonts?\b/i, term: 'good photos / fonts', reason: 'Undefined image/typography licensing and quality expectations.' },
  { pattern: /\bfamous\b|\bmake\s+the\s+business\s+famous\b/i, term: 'make the business famous', reason: 'Unbounded awareness outcome; cannot be promised as a deliverable.' },
  { pattern: /\beverything\s+needed\b/i, term: 'everything needed', reason: 'Open-ended catch-all phrase causing severe scope creep risk.' },
  { pattern: /\bsend\s+(?:the\s+)?(?:images|details)\s+later\b/i, term: 'send details/assets later', reason: 'Missing source inputs block timeline and accurate quoting.' },
  { pattern: /\blots\s+of\s+footage\b/i, term: 'lots of footage', reason: 'Raw footage duration is unquantified; impacts editing effort heavily.' },
  { pattern: /\bsome\s+(?:instagram\s+posts|posters|designs|videos)\b/i, term: 'some (unspecified quantity)', reason: 'Exact deliverable quantity is missing.' },
];

function extractSentenceQuote(text: string, matchIndex: number): string {
  const sentences = text.split(/(?<=[.!?।॥。？！؟\n])\s+|(?<=[。？！])/u);
  let cursor = 0;
  for (const s of sentences) {
    const end = cursor + s.length;
    if (matchIndex >= cursor && matchIndex <= end + 1) {
      return s.trim().slice(0, 300);
    }
    cursor = end + 1;
  }
  return text.slice(Math.max(0, matchIndex - 20), Math.min(text.length, matchIndex + 100)).trim();
}

function makeDeliverableId(index: number): string {
  return `del_${index + 1}`;
}

interface DeliverablePattern {
  idKey: string;
  label: string;
  category: string;
  subService: string;
  regex: RegExp;
  qtyRegex?: RegExp;
  defaultPlatform?: string;
}

const DELIVERABLE_PATTERNS: DeliverablePattern[] = [
  {
    idKey: 'youtube_thumbnail',
    label: 'YouTube Thumbnail',
    category: 'video_creator',
    subService: 'YouTube thumbnail design',
    regex: /\b(youtube\s+thumbnail|thumbnail)s?\b/i,
    qtyRegex: /\b(\d+)\s+(?:attractive\s+|custom\s+|bold\s+|additional\s+|more\s+|extra\s+)?(?:youtube\s+)?thumbnails?\b/i,
    defaultPlatform: 'YouTube',
  },
  {
    idKey: 'channel_banner',
    label: 'Channel Banner',
    category: 'video_creator',
    subService: 'Channel banners',
    regex: /\b(channel\s+banner|youtube\s+banner)s?\b/i,
    qtyRegex: /\b(\d+)\s+(?:additional\s+|new\s+|extra\s+)?(?:channel|youtube)\s+banners?\b/i,
    defaultPlatform: 'YouTube',
  },
  {
    idKey: 'video_intro',
    label: 'Animated Video Intro / Outro',
    category: 'video_creator',
    subService: 'Intro and outro creation',
    regex: /\b(?:animated\s+)?(?:video\s+)?(?:intro|outro)s?\b/i,
    qtyRegex: /\b(\d+)\s+(?:animated\s+)?(?:video\s+)?(?:intro|outro)s?\b/i,
    defaultPlatform: 'YouTube / Video',
  },
  {
    idKey: 'reels_edit',
    label: 'Short-Form Reel / Short Edit',
    category: 'video_creator',
    subService: 'Instagram Reels editing',
    regex: /\b(instagram\s+reel|reel|youtube\s+short|short[- ]form\s+video)s?\b/i,
    qtyRegex: /\b(\d+)\s+(?:short[- ]form\s+|instagram\s+|youtube\s+|additional\s+)?(?:reels?|shorts?|clips?)\b/i,
    defaultPlatform: 'Instagram Reels / YouTube Shorts',
  },
  {
    idKey: 'youtube_video_edit',
    label: 'Video Editing',
    category: 'video_creator',
    subService: 'YouTube video editing',
    regex: /\b(youtube\s+video\s+edit(?:ed|ing)?|edit(?:ed|ing)?\s+(?:a\s+|my\s+)?(?:youtube\s+)?videos?|videos?\s+edited)\b/i,
    qtyRegex: /\b(\d+)\s+(?:long[- ]form\s+)?(?:youtube\s+)?videos?\b/i,
    defaultPlatform: 'YouTube',
  },
  {
    idKey: 'promo_video',
    label: 'Promotional Video',
    category: 'video_creator',
    subService: 'Promotional video editing',
    regex: /\bpromo(?:tional)?\s+videos?\b/i,
    qtyRegex: /\b(\d+)\s+promo(?:tional)?\s+videos?\b/i,
  },
  {
    idKey: 'poster',
    label: 'Promotional Poster',
    category: 'graphic_design',
    subService: 'Posters',
    regex: /\bposters?\b/i,
    qtyRegex: /\b(\d+)\s+(?:promotional\s+|festival\s+|additional\s+)?posters?\b/i,
  },
  {
    idKey: 'banner_design',
    label: 'Promotional / General Banner',
    category: 'graphic_design',
    subService: 'Banners',
    regex: /\b(?<!channel\s)(?<!youtube\s)banners?\b/i,
    qtyRegex: /\b(\d+)\s+(?:promotional\s+|additional\s+|extra\s+)?banners?\b/i,
  },
  {
    idKey: 'instagram_post',
    label: 'Social Media / Instagram Post',
    category: 'graphic_design',
    subService: 'Social media creatives',
    regex: /\b(instagram\s+post|social\s+media\s+(?:post|creative)|festival\s+offer)s?\b/i,
    qtyRegex: /\b(\d+)\s+(?:instagram|social\s+media)\s+(?:posts?|creatives?)\b/i,
    defaultPlatform: 'Instagram',
  },
  {
    idKey: 'generic_design',
    label: 'Design Creatives',
    category: 'graphic_design',
    subService: 'Social media creatives',
    regex: /\bdesigns?\b/i,
    qtyRegex: /\b(\d+)\s+designs?\b/i,
  },
  {
    idKey: 'ad_campaign',
    label: 'Paid / Promotional Ads',
    category: 'social_marketing',
    subService: 'Meta Ads / Google Ads',
    regex: /\b(promotional\s+campaign|google\s+ads|meta\s+ads|\bads\b)\b/i,
    qtyRegex: /\b(\d+)\s+(?:ad\s+)?campaigns?\b/i,
  },
  {
    idKey: 'logo',
    label: 'Logo / Brand Identity',
    category: 'branding',
    subService: 'Logo systems',
    regex: /\blogo(?:s|\s+design)?\b/i,
    qtyRegex: /\b(\d+)\s+logos?\b/i,
  },
  {
    idKey: 'voiceover',
    label: 'Voiceover / Narration Recording',
    category: 'audio_podcast',
    subService: 'Voiceovers',
    regex: /\b(voiceover|voice[- ]over|voice\s+recording|narration|commercial\s+voice|audiobook|dubbing)\b/i,
    qtyRegex: /\b(\d+)\s+(?:voiceovers?|narrations?|scripts?|tracks?)\b/i,
  },
  {
    idKey: 'podcast_edit',
    label: 'Podcast / Audio Episode Edit',
    category: 'audio_podcast',
    subService: 'Podcast editing',
    regex: /\b(podcast(?:\s+edit(?:ing)?)?|audio\s+clean(?:up)?|audio\s+mix(?:ing)?|sound\s+mixing|mastering)\b/i,
    qtyRegex: /\b(\d+)\s+(?:podcast\s+)?(?:episodes?|tracks?|recordings?)\b/i,
  },
  {
    idKey: 'website',
    label: 'Website / Web Application',
    category: 'web_software',
    subService: 'Web applications',
    regex: /\b(ecommerce\s+website|website|web\s+app|landing\s+page|online\s+store)\b/i,
    qtyRegex: /\b(\d+)[- ]page\s+(?:marketing\s+)?website\b/i,
  },
];

export function classifyServices(
  text: string,
  overrideCategoryIds?: string[]
): {
  workstreams: DetectedWorkstream[];
  primaryCategory: string;
  isMixedProject: boolean;
  crossDependencies: string[];
} {
  const categories = getAllServiceCategories();
  const detected: DetectedWorkstream[] = [];

  if (overrideCategoryIds && overrideCategoryIds.length > 0) {
    for (const id of overrideCategoryIds) {
      const cat = getServiceCategoryById(id);
      if (!cat) continue;
      detected.push({
        category_id: cat.id,
        label: cat.label,
        sub_services: cat.subServices.slice(0, 3),
        confidence_score: 1,
        matched_keywords: ['user_override'],
        deliverable_ids: [],
        depends_on_categories: [],
      });
    }
  } else {
    for (const cat of categories) {
      let score = 0;
      const matched: string[] = [];
      const subs = new Set<string>();
      for (const kw of cat.keywords) {
        if (kw.pattern.test(text)) {
          score += kw.weight;
          matched.push(kw.label);
          if (kw.subService) subs.add(kw.subService);
        }
      }
      if (score >= 3) {
        detected.push({
          category_id: cat.id,
          label: cat.label,
          sub_services: subs.size > 0 ? Array.from(subs) : [cat.shortLabel],
          confidence_score: Math.min(1, Number((score / 10).toFixed(2))),
          matched_keywords: Array.from(new Set(matched)),
          deliverable_ids: [],
          depends_on_categories: [],
        });
      }
    }
  }

  // Fallback when completely ambiguous
  if (detected.length === 0) {
    const fallback = getServiceCategoryById('consulting_other')!;
    detected.push({
      category_id: fallback.id,
      label: fallback.label,
      sub_services: ['Custom project'],
      confidence_score: 0.3,
      matched_keywords: [],
      deliverable_ids: [],
      depends_on_categories: [],
    });
  }

  detected.sort((a, b) => b.confidence_score - a.confidence_score);

  const presentIds = new Set(detected.map((w) => w.category_id));
  const crossDependencies: string[] = [];
  for (const ws of detected) {
    const def = getServiceCategoryById(ws.category_id);
    if (!def?.dependsOnIfPresent) continue;
    for (const dep of def.dependsOnIfPresent) {
      if (presentIds.has(dep) && dep !== ws.category_id) {
        ws.depends_on_categories.push(dep);
        crossDependencies.push(
          `${ws.label} depends on approved outputs/assets from ${getServiceCategoryById(dep)?.label ?? dep}.`
        );
      }
    }
  }

  return {
    workstreams: detected,
    primaryCategory: detected[0]!.category_id,
    isMixedProject: detected.length >= 2,
    crossDependencies,
  };
}

export function extractDeliverablesFromRequest(
  text: string,
  allowedCategories?: Set<string>
): UniversalDeliverable[] {
  const deliverables: UniversalDeliverable[] = [];
  const seenKeys = new Set<string>();

  for (const pat of DELIVERABLE_PATTERNS) {
    if (allowedCategories && allowedCategories.size > 0 && !allowedCategories.has(pat.category)) {
      continue;
    }
    const match = pat.regex.exec(text);
    if (!match) continue;

    // Avoid duplicating generic "designs" if specific posters/posts/banners were already extracted
    if (pat.idKey === 'generic_design' && deliverables.some((d) => d.service_category === 'graphic_design')) {
      continue;
    }
    // Avoid duplicating promo video + generic video editing if only promo video was mentioned
    if (pat.idKey === 'banner_design' && /\bchannel\s+banner\b/i.test(text) && !/\bpromotional\s+banner\b|\b,\s*a\s+banner\b|\band\s+\d+\s+banners?\b/i.test(text)) {
      continue;
    }

    if (seenKeys.has(pat.idKey)) continue;
    seenKeys.add(pat.idKey);

    let quantity: number | 'To be confirmed' = 'To be confirmed';
    if (pat.qtyRegex) {
      const qMatch = pat.qtyRegex.exec(text);
      if (qMatch && qMatch[1]) {
        const parsed = Number.parseInt(qMatch[1], 10);
        if (Number.isFinite(parsed) && parsed > 0) quantity = parsed;
      }
    }

    // Handle "Make 20 reels from them" specifically if qty didn't hit above
    if (pat.idKey === 'reels_edit' && quantity === 'To be confirmed') {
      const alt = /\b(\d+)\s+reels?\b/i.exec(text);
      if (alt?.[1]) quantity = Number.parseInt(alt[1], 10);
    }

    const evidence = extractSentenceQuote(text, match.index);
    deliverables.push({
      id: makeDeliverableId(deliverables.length),
      name: pat.label,
      description:
        quantity === 'To be confirmed'
          ? `${pat.label} requested (exact quantity to be confirmed).`
          : `${quantity} × ${pat.label}`,
      service_category: pat.category,
      sub_service: pat.subService,
      quantity,
      specification: 'To be confirmed',
      source_assets: /\b(send.*later|will\s+share)\b/i.test(text) ? 'Pending from client' : 'To be confirmed',
      output_format: 'To be confirmed',
      dimensions: 'To be confirmed',
      resolution: 'To be confirmed',
      duration: pat.category === 'video_creator' && pat.idKey !== 'youtube_thumbnail' && pat.idKey !== 'channel_banner' ? 'To be confirmed' : undefined,
      platform: pat.defaultPlatform ?? 'To be confirmed',
      delivery_method: 'To be confirmed',
      editable_source_file: 'To be confirmed',
      acceptance_criteria: [
        `Matches approved specifications for ${pat.label} without unstated additions.`,
      ],
      dependencies: [],
      deadline: 'To be confirmed',
      approval_status: 'pending',
      evidence_quote: evidence,
    });
  }

  // Tie video thumbnails/videos to channel banner/branding deliverables when present
  const banner = deliverables.find((d) => d.id && /banner|logo/i.test(d.name));
  if (banner) {
    for (const d of deliverables) {
      if (d.id !== banner.id && (d.service_category === 'video_creator' || d.service_category === 'graphic_design')) {
        d.dependencies.push(banner.id);
      }
    }
  }

  return deliverables;
}

function evaluateDomainFieldsAndReadiness(
  text: string,
  workstreams: DetectedWorkstream[],
  deliverables: UniversalDeliverable[]
): {
  domainFields: DomainRequirementField[];
  questions: PrioritizedQuestion[];
  quoteReadiness: QuoteReadinessV2;
} {
  const domainFields: DomainRequirementField[] = [];
  const questions: PrioritizedQuestion[] = [];
  const breakdown: QuoteReadinessV2['category_breakdown'] = [];
  const missingHighImpactAll: string[] = [];

  for (const ws of workstreams) {
    const def: ServiceCategoryDefinition | undefined = getServiceCategoryById(ws.category_id);
    if (!def) continue;

    let totalWeight = 0;
    let earnedWeight = 0;
    let confirmedFields = 0;
    const missingHigh: string[] = [];

    for (const f of def.fields) {
      totalWeight += f.weight;
      let isAnswered = f.answeredPattern.test(text);
      let extractedValue: string | null = null;

      // Also honor extracted explicit deliverable quantity for quantity fields
      if (
        (f.key === 'quantity' || f.key === 'design_quantity') &&
        deliverables.some((d) => d.service_category === ws.category_id && typeof d.quantity === 'number')
      ) {
        const parts = deliverables
          .filter((d) => d.service_category === ws.category_id && typeof d.quantity === 'number')
          .map((d) => `${d.quantity} ${d.name}`);
        isAnswered = true;
        extractedValue = parts.join(', ');
      } else if (isAnswered) {
        const m = f.answeredPattern.exec(text);
        extractedValue = m?.[0]?.trim() ?? 'Specified in request';
      }

      if (isAnswered) {
        earnedWeight += f.weight;
        confirmedFields += 1;
      } else {
        if (f.impact === 'high') {
          missingHigh.push(f.label);
          missingHighImpactAll.push(`${def.shortLabel}: ${f.label}`);
        }
        questions.push({
          id: `q_${ws.category_id}_${f.key}`,
          category_id: ws.category_id,
          field_key: f.key,
          question: f.question,
          priority: f.impact,
          impact_area: f.impactArea,
          why_it_matters: f.whyItMatters,
        });
      }

      domainFields.push({
        key: `${ws.category_id}.${f.key}`,
        label: f.label,
        category_id: ws.category_id,
        value: extractedValue,
        status: isAnswered ? 'confirmed' : 'To be confirmed',
        evidence_quote: isAnswered ? extractedValue : null,
        impact: f.impact,
        ...(isAnswered ? {} : { question: f.question }),
      });
    }

    const catScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
    breakdown.push({
      category_id: ws.category_id,
      label: def.label,
      score: catScore,
      confirmed_fields: confirmedFields,
      total_critical_fields: def.fields.length,
      missing_high_impact: missingHigh,
    });
  }

  // Never inflate scores just because a client wrote a long description:
  // overall score is strictly the average of critical-field weighted scores across workstreams.
  const overallScore =
    breakdown.length > 0
      ? Math.round(breakdown.reduce((acc, b) => acc + b.score, 0) / breakdown.length)
      : 0;

  const band: QuoteReadinessV2['band'] =
    overallScore >= 75 && missingHighImpactAll.length <= 1
      ? 'ready_to_quote'
      : overallScore >= 40
        ? 'needs_clarification'
        : 'not_ready';

  const explanation =
    missingHighImpactAll.length === 0
      ? 'All category-critical fields appear specified in the brief.'
      : `Score is ${overallScore}/100 because ${missingHighImpactAll.length} high-impact field(s) remain To be confirmed (${missingHighImpactAll.slice(0, 4).join('; ')}${missingHighImpactAll.length > 4 ? '; ...' : ''}). Long descriptions never inflate this score.`;

  // Sort high-priority questions first
  const priorityRank = { high: 0, medium: 1, low: 2 };
  questions.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);

  return {
    domainFields,
    questions,
    quoteReadiness: {
      score: overallScore,
      band,
      disclaimer:
        'Brief completeness estimate only — NOT a probability that the project will succeed.',
      explanation,
      missing_high_impact_fields: missingHighImpactAll,
      category_breakdown: breakdown,
    },
  };
}

export function buildUniversalProductionPlan(
  workstreams: DetectedWorkstream[],
  deliverables: UniversalDeliverable[]
): ProductionTask[] {
  const tasks: ProductionTask[] = [];
  let order = 1;

  for (const ws of workstreams) {
    const def = getServiceCategoryById(ws.category_id);
    if (!def) continue;
    const catDeliverableIds = deliverables
      .filter((d) => d.service_category === ws.category_id)
      .map((d) => d.id);

    for (const step of def.productionSteps) {
      tasks.push({
        id: `pt_${ws.category_id}_${order}`,
        order,
        category_id: ws.category_id,
        title: step.title,
        description: step.description,
        linked_deliverable_ids: catDeliverableIds,
        is_ai_estimate: true,
        estimated_note: 'AI workflow step only — hours/dates To be confirmed after client sign-off.',
        status: 'todo',
      });
      order += 1;
    }
  }
  return tasks;
}

export function extractUniversalBrief(
  originalRequest: string,
  options?: { projectId?: string; overrideCategoryIds?: string[] }
): UniversalAnalysisResult {
  const text = originalRequest.trim();
  const projectId =
    options?.projectId ?? `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const classification = classifyServices(text, options?.overrideCategoryIds);
  const allowedCats = new Set(classification.workstreams.map((w) => w.category_id));

  // Ensure deliverables also surface workstreams if user pasted mixed deliverables
  const deliverables = extractDeliverablesFromRequest(
    text,
    options?.overrideCategoryIds?.length ? allowedCats : undefined
  );

  // Sync deliverable IDs back onto workstreams
  for (const ws of classification.workstreams) {
    ws.deliverable_ids = deliverables
      .filter((d) => d.service_category === ws.category_id)
      .map((d) => d.id);
  }

  const { domainFields, questions, quoteReadiness } = evaluateDomainFieldsAndReadiness(
    text,
    classification.workstreams,
    deliverables
  );

  const subjectiveTerms = SUBJECTIVE_TERM_RULES.flatMap((rule) => {
    const m = rule.pattern.exec(text);
    if (!m) return [];
    return [
      {
        term: rule.term,
        reason: rule.reason,
        source_quote: extractSentenceQuote(text, m.index),
      },
    ];
  });

  const riskAlerts: UniversalAnalysisResult['risk_alerts'] = [];
  if (/\bviral|famous|guaranteed\s+10,?000\b/i.test(text)) {
    riskAlerts.push({
      id: 'risk_outcome_guarantee',
      severity: 'high',
      title: 'Uncontrollable Outcome Expectation',
      reason: 'Virality, fame, or guaranteed visitor targets cannot be promised by creative/development work alone.',
    });
  }
  if (/\b(music|stock|popular\s+creators?|copy\s+the\s+style)\b/i.test(text)) {
    riskAlerts.push({
      id: 'risk_copyright_rights',
      severity: 'medium',
      title: 'Copyright / Asset Licensing Unconfirmed',
      reason: 'Clarify image ownership, creator style inspiration boundaries, music licenses, and AI/stock image permissions.',
    });
  }
  if (/\b(without\s+transaction\s+fees|zero\s+fees?)\b/i.test(text)) {
    riskAlerts.push({
      id: 'risk_payment_fees',
      severity: 'high',
      title: 'Zero-Fee Payment Expectation',
      reason: 'Payment gateways charge transaction fees across cards/wallets/net banking unless merchant absorbs fees or uses manual UPI.',
    });
  }
  if (quoteReadiness.score < 40) {
    riskAlerts.push({
      id: 'risk_incomplete_scope',
      severity: 'high',
      title: 'Incomplete Brief — Do Not Quote Fixed Price Yet',
      reason: 'Multiple critical specifications remain missing. Send prioritized clarification questions first.',
    });
  }

  const conflicts: UniversalAnalysisResult['conflicts'] = [];
  if (/\b(10,?000\s+visitors|at\s+least\s+\d+\s+visitors)\b/i.test(text) && /\b(don'?t\s+want\s+to\s+spend|zero\s+ad|no\s+advertising)\b/i.test(text)) {
    conflicts.push({
      id: 'conf_marketing_budget',
      summary: 'Traffic target vs zero advertising spend',
      statements: [
        'Requested high guaranteed visitor target in month 1.',
        'Refused paid advertising spend.',
      ],
    });
  }

  const productionPlan = buildUniversalProductionPlan(classification.workstreams, deliverables);

  return {
    project_id: projectId,
    original_request: text,
    primary_category: classification.primaryCategory,
    is_mixed_project: classification.isMixedProject,
    workstreams: classification.workstreams,
    deliverables,
    domain_requirements: domainFields,
    missing_questions: questions,
    subjective_terms: subjectiveTerms,
    risk_alerts: riskAlerts,
    conflicts,
    quote_readiness: quoteReadiness,
    production_plan: productionPlan,
    cross_workstream_dependencies: classification.crossDependencies,
    analyzed_at: new Date().toISOString(),
  };
}

export function detectUniversalScopeChange(input: {
  baselineDeliverables: UniversalDeliverable[];
  followupRequest: string;
}): UniversalChangeOrderResult {
  const followupDeliverables = extractDeliverablesFromRequest(input.followupRequest);
  const deltas: UniversalChangeDelta[] = [];

  for (const fd of followupDeliverables) {
    const baseMatch = input.baselineDeliverables.find(
      (b) => b.name === fd.name || (b.sub_service && b.sub_service === fd.sub_service)
    );

    if (!baseMatch) {
      deltas.push({
        id: `ud_${deltas.length + 1}`,
        change_type: 'new_deliverable',
        deliverable_label: fd.name,
        category_id: fd.service_category,
        original_quantity: 'Not in baseline',
        requested_quantity: fd.quantity,
        scope_difference: `New deliverable added: ${typeof fd.quantity === 'number' ? `${fd.quantity} × ` : ''}${fd.name}`,
        timeline_impact: 'To be confirmed (depends on capacity and assets)',
        cost_impact: 'To be confirmed — no pricing invented',
        evidence_quote: fd.evidence_quote ?? input.followupRequest.slice(0, 200),
      });
      continue;
    }

    const isAdditionalPhrasing = /\b(additional|extra|more|another|\+\s*\d+)\b/i.test(
      fd.evidence_quote ?? input.followupRequest
    );

    if (typeof fd.quantity === 'number') {
      if (typeof baseMatch.quantity === 'number') {
        if (isAdditionalPhrasing) {
          const newTotal = baseMatch.quantity + fd.quantity;
          deltas.push({
            id: `ud_${deltas.length + 1}`,
            change_type: 'quantity_increase',
            deliverable_label: fd.name,
            category_id: fd.service_category,
            original_quantity: baseMatch.quantity,
            requested_quantity: newTotal,
            scope_difference: `+${fd.quantity} additional (baseline ${baseMatch.quantity} -> ${newTotal} total)`,
            timeline_impact: 'Potential timeline extension — To be confirmed',
            cost_impact: 'Potential cost change — To be confirmed (no pricing invented)',
            evidence_quote: fd.evidence_quote ?? input.followupRequest.slice(0, 200),
          });
        } else if (fd.quantity > baseMatch.quantity) {
          deltas.push({
            id: `ud_${deltas.length + 1}`,
            change_type: 'quantity_increase',
            deliverable_label: fd.name,
            category_id: fd.service_category,
            original_quantity: baseMatch.quantity,
            requested_quantity: fd.quantity,
            scope_difference: `+${fd.quantity - baseMatch.quantity} (baseline ${baseMatch.quantity} -> ${fd.quantity} total)`,
            timeline_impact: 'Potential timeline extension — To be confirmed',
            cost_impact: 'Potential cost change — To be confirmed (no pricing invented)',
            evidence_quote: fd.evidence_quote ?? input.followupRequest.slice(0, 200),
          });
        }
      } else if (isAdditionalPhrasing) {
        deltas.push({
          id: `ud_${deltas.length + 1}`,
          change_type: 'quantity_increase',
          deliverable_label: fd.name,
          category_id: fd.service_category,
          original_quantity: baseMatch.quantity,
          requested_quantity: fd.quantity,
          scope_difference: `+${fd.quantity} additional requested (baseline quantity was To be confirmed)`,
          timeline_impact: 'Potential timeline extension — To be confirmed',
          cost_impact: 'Potential cost change — To be confirmed (no pricing invented)',
          evidence_quote: fd.evidence_quote ?? input.followupRequest.slice(0, 200),
        });
      }
    }
  }

  // Detect video duration change (e.g. "from 5-minute to 20-minute")
  const durShift = /(\d+)[- ]?min(?:ute)?s?\s+to\s+(\d+)[- ]?min(?:ute)?s?/i.exec(
    input.followupRequest
  );
  if (durShift?.[1] && durShift[2]) {
    deltas.push({
      id: `ud_${deltas.length + 1}`,
      change_type: 'duration_change',
      deliverable_label: 'Video runtime change',
      category_id: 'video_creator',
      original_quantity: Number.parseInt(durShift[1], 10),
      requested_quantity: Number.parseInt(durShift[2], 10),
      scope_difference: `Duration changed from ${durShift[1]} min to ${durShift[2]} min`,
      timeline_impact: 'Additional editing/rendering time — To be confirmed',
      cost_impact: 'Potential cost change — To be confirmed (no pricing invented)',
      evidence_quote: durShift[0],
    });
  }

  const draftNotice =
    deltas.length === 0
      ? 'Draft Change-Order Note: No scope expansion detected relative to the locked baseline deliverables.'
      : [
          'Draft Change-Order Notice (For Human Review — Not Sent Automatically)',
          '',
          'Compared against the approved baseline, the follow-up request introduces these scope differences:',
          ...deltas.map(
            (d, i) => `${i + 1}. ${d.deliverable_label} — ${d.scope_difference} (Cost/timeline impact: To be confirmed)`
          ),
          '',
          'Please review and confirm whether to approve these items as a separate change order before work begins. No extra charges or dates have been invented.',
        ].join('\n');

  return {
    has_scope_change: deltas.length > 0,
    deltas,
    draft_notice: draftNotice,
    pricing_disclaimer:
      'BriefReady never invents extra fees, hourly rates, or delivery dates. Confirm pricing manually before sending.',
  };
}

export function generateClientCommunicationDraft(input: {
  analysis: UniversalAnalysisResult;
  type: CommunicationType;
  format: CommunicationFormat;
  projectTitle?: string;
}): string {
  const title = input.projectTitle?.trim() || 'your project';
  const topQuestions = input.analysis.missing_questions.slice(0, 6);
  const delList = input.analysis.deliverables.map(
    (d) => `- ${typeof d.quantity === 'number' ? `${d.quantity} × ` : ''}${d.name}${d.quantity === 'To be confirmed' ? ' (quantity To be confirmed)' : ''}`
  );

  const headings: Record<CommunicationType, string> = {
    clarification: `Quick Questions to Finalize ${title}`,
    project_summary: `Project Scope Summary — ${title}`,
    requirement_confirmation: `Please Confirm Requirements — ${title}`,
    asset_collection: `Assets Needed to Begin — ${title}`,
    approval_request: `Approval Request — ${title}`,
    feedback_collection: `Feedback Requested — ${title}`,
    scope_change_notice: `Proposed Scope Change Notice — ${title}`,
    delivery_confirmation: `Final Delivery Confirmation — ${title}`,
    pending_reminder: `Friendly Reminder: Pending Details — ${title}`,
  };

  const bodyLines: string[] = [];
  if (input.type === 'clarification' || input.type === 'pending_reminder') {
    bodyLines.push('Before we lock the quote and timeline, could you confirm these open details?');
    topQuestions.forEach((q, idx) => bodyLines.push(`${idx + 1}. ${q.question}`));
  } else if (input.type === 'asset_collection') {
    bodyLines.push('To kick off production, please share the following source files and references:');
    bodyLines.push('- Raw source footage / product photos / logos / fonts (as applicable)');
    bodyLines.push('- 2–3 style reference links or brand guidelines');
    bodyLines.push('- Final approved copy, headline text, and language');
  } else if (input.type === 'scope_change_notice') {
    bodyLines.push('Your latest message includes items beyond the locked baseline.');
    bodyLines.push('We will confirm scope, timeline, and any quote updates in writing before starting the added items.');
  } else {
    bodyLines.push('Current captured deliverables (pending items marked To be confirmed):');
    if (delList.length > 0) bodyLines.push(...delList);
    else bodyLines.push('- Specific deliverable list To be confirmed.');
  }

  if (input.format === 'whatsapp') {
    return `*${headings[input.type]}*\n\nHi! ${bodyLines.join('\n')}\n\n_(Draft generated by BriefReady — review before sending)_`;
  }
  if (input.format === 'short_chat') {
    return `${headings[input.type]}: ${bodyLines.slice(0, 4).join(' ')} (Draft — review before sending)`;
  }
  if (input.format === 'formal_document') {
    return [
      `# ${headings[input.type]}`,
      '',
      `**Category:** ${input.analysis.workstreams.map((w) => w.label).join(', ')}`,
      `**Brief Completeness:** ${input.analysis.quote_readiness.score}/100 (${input.analysis.quote_readiness.band})`,
      '',
      ...bodyLines,
      '',
      '> Draft only. BriefReady never sends messages automatically or invents pricing/deadlines.',
    ].join('\n');
  }

  return [
    `Subject: ${headings[input.type]}`,
    '',
    'Hello,',
    '',
    ...bodyLines,
    '',
    'Please reply with your confirmation so we can proceed cleanly.',
    '',
    'Best regards,',
    '[Your Name]',
  ].join('\n');
}

export function generateUniversalPromptSpec(input: {
  analysis: UniversalAnalysisResult;
  title?: string;
  approvedIds?: string[];
  rejectedIds?: string[];
  deferredIds?: string[];
  humanDecisions?: string[];
}): UniversalPromptSpec {
  const catDef = getServiceCategoryById(input.analysis.primary_category);
  const title = input.title?.trim() || `${catDef?.label ?? 'Freelancer'} Production Specification`;
  const approvedSet = new Set(input.approvedIds ?? []);
  const rejectedSet = new Set(input.rejectedIds ?? []);
  const deferredSet = new Set(input.deferredIds ?? []);

  const clientConfirmed = input.analysis.domain_requirements
    .filter((f) => f.status === 'confirmed')
    .map((f) => `${f.label}: ${f.value}`);
  const requestedUnapproved = input.analysis.deliverables
    .filter((d) => !approvedSet.has(d.id) && !rejectedSet.has(d.id) && !deferredSet.has(d.id))
    .map((d) => `${typeof d.quantity === 'number' ? `${d.quantity} × ` : ''}${d.name}`);
  const unclearStatements = input.analysis.subjective_terms.map(
    (s) => `"${s.term}" — ${s.reason}`
  );
  const missingDecisions = input.analysis.missing_questions.map((q) => q.question);
  const conflictingStatements = input.analysis.conflicts.map(
    (c) => `${c.summary}: ${c.statements.join(' vs ')}`
  );
  const rejectedRequirements = input.analysis.deliverables
    .filter((d) => rejectedSet.has(d.id))
    .map((d) => d.name);
  const deferredRequirements = input.analysis.deliverables
    .filter((d) => deferredSet.has(d.id))
    .map((d) => d.name);
  const aiRecommendations = [
    ...input.analysis.risk_alerts.map((r) => `[AI-REC] ${r.title}: ${r.reason}`),
    '[AI-REC] Confirm all missing high-impact fields before quoting a fixed fee or final launch date.',
  ];

  const sectionDefs = catDef?.promptTemplateSections ?? [
    { id: 'overview', title: 'Project Overview' },
    { id: 'deliverables', title: 'Deliverables & Specifications' },
    { id: 'acceptance', title: 'Acceptance Criteria' },
  ];

  const dedupeFields = <T extends { label: string; value: string | null; status: string }>(
    fields: T[]
  ): T[] => {
    const seen = new Set<string>();
    return fields.filter((f) => {
      const k = f.label.trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  const formatFieldLine = (f: { label: string; value: string | null; status: string }): string => {
    const displayValue = f.value && f.value.trim().length > 0 ? f.value.trim() : 'To be confirmed';
    return `- **${f.label}:** ${displayValue}${displayValue === 'To be confirmed' ? '' : ` (${f.status})`}`;
  };

  const sections = sectionDefs.map((sec) => {
    const id = sec.id.toLowerCase();
    let content: string;
    if (id.includes('deliverable') || id.includes('output')) {
      content =
        input.analysis.deliverables
          .map(
            (d) =>
              `- **[${d.id}] ${d.name}** — Qty: ${d.quantity}, Platform: ${d.platform ?? 'To be confirmed'}, Format: ${d.output_format}, Status: ${d.approval_status}`
          )
          .join('\n') || '- No concrete deliverables verified yet.';
    } else if (id.includes('workflow') || id.includes('pipeline')) {
      content = input.analysis.production_plan
        .map((t) => `${t.order}. **${t.title}** — ${t.description} *(AI workflow step)*`)
        .join('\n');
    } else if (id.includes('acceptance')) {
      content =
        input.analysis.deliverables
          .flatMap((d) => d.acceptance_criteria.map((c) => `- [${d.id}] ${c}`))
          .join('\n') || '- Acceptance criteria pending confirmed deliverables.';
    } else if (id.includes('footage')) {
      const footageFields = dedupeFields(
        input.analysis.domain_requirements.filter((f) =>
          /(footage|raw|duration|frame|resolution)/i.test(f.label)
        )
      );
      content =
        footageFields.length > 0
          ? footageFields.map(formatFieldLine).join('\n')
          : '- Raw footage availability, runtime, frame rate, and resolution remain To be confirmed.';
    } else if (id.includes('asset')) {
      const assetFields = dedupeFields(
        input.analysis.domain_requirements.filter((f) =>
          /(asset|photo|logo|font|brand|script|voice|music|stock|caption|subtitle)/i.test(f.label)
        )
      );
      content =
        assetFields.length > 0
          ? assetFields.map(formatFieldLine).join('\n')
          : '- Client asset availability, licensing, and source files remain To be confirmed.';
    } else if (id.includes('platform') || id.includes('dimension')) {
      const specFields = dedupeFields(
        input.analysis.domain_requirements.filter((f) =>
          /(platform|dimension|aspect|ratio|orientation|sample\s*rate|lufs|stems)/i.test(f.label)
        )
      );
      content =
        specFields.length > 0
          ? specFields.map(formatFieldLine).join('\n')
          : '- Target platform dimensions, aspect ratios, or audio specs remain To be confirmed.';
    } else if (id === 'specs' || id.includes('loudness') || id.includes('data_pipeline') || id.includes('recording')) {
      const techFields = dedupeFields(
        input.analysis.domain_requirements.filter((f) =>
          /(format|sample|lufs|stem|poly|render|data|latency|model|duration|word)/i.test(f.label)
        )
      );
      content =
        techFields.length > 0
          ? techFields.map(formatFieldLine).join('\n')
          : '- Technical delivery parameters (format, sample rate / resolution / limits) remain To be confirmed.';
    } else if (id.includes('export') || id.includes('source')) {
      content =
        input.analysis.deliverables
          .map(
            (d) =>
              `- **[${d.id}] ${d.name}:** Export Format = ${d.output_format}; Editable Source File = ${d.editable_source_file}`
          )
          .join('\n') || '- Export formats and editable source file handoff remain To be confirmed.';
    } else if (id.includes('editing')) {
      const editSummary = input.analysis.deliverables
        .filter((d) => d.service_category === 'video_creator')
        .map(
          (d) =>
            `- **${d.name}** — Qty: ${d.quantity}, Duration: ${d.duration ?? 'To be confirmed'}, Platform: ${d.platform ?? 'To be confirmed'}`
        );
      content =
        editSummary.length > 0
          ? editSummary.join('\n')
          : '- Editing objective, narrative pacing, and target audience hook remain To be confirmed.';
    } else if (id.includes('creative') || id.includes('direction') || id.includes('brand')) {
      const styleLines = input.analysis.subjective_terms.map(
        (s) => `- Subjective term to clarify: **"${s.term}"** — ${s.reason}`
      );
      content =
        styleLines.length > 0
          ? styleLines.join('\n')
          : '- Collect 2–3 concrete reference links, brand color tokens, typography rules, and visual tone notes.';
    } else {
      content = [
        `Category: **${catDef?.label ?? input.analysis.primary_category}**`,
        `Workstreams: **${input.analysis.workstreams.map((w) => w.label).join(', ')}**`,
        `Quote Readiness: **${input.analysis.quote_readiness.score}/100 (${input.analysis.quote_readiness.band})**`,
        `Confirmed Inputs: ${clientConfirmed.length > 0 ? clientConfirmed.join('; ') : 'None confirmed yet.'}`,
        `Open Questions: ${missingDecisions.length} pending human clarification.`,
      ].join('\n');
    }
    return { id: sec.id, title: sec.title, content };
  });

  const infoClasses = {
    client_confirmed: clientConfirmed,
    requested_unapproved: requestedUnapproved,
    unclear_statements: unclearStatements,
    missing_decisions: missingDecisions,
    conflicting_statements: conflictingStatements,
    human_approved_decisions: input.humanDecisions ?? [],
    rejected_requirements: rejectedRequirements,
    deferred_requirements: deferredRequirements,
    ai_recommendations: aiRecommendations,
  };

  const fullMarkdown = [
    `# ${title}`,
    '',
    ...sections.map((s) => `## ${s.title}\n\n${s.content}`),
    '',
    '## Separated Information Classes (Zero-Assumption Governance)',
    `- **Client-Confirmed:** ${infoClasses.client_confirmed.join(' | ') || 'None'}`,
    `- **Requested (Unapproved):** ${infoClasses.requested_unapproved.join(' | ') || 'None'}`,
    `- **Unclear Statements:** ${infoClasses.unclear_statements.join(' | ') || 'None'}`,
    `- **Missing Decisions:** ${infoClasses.missing_decisions.join(' | ') || 'None'}`,
    `- **Conflicting Statements:** ${infoClasses.conflicting_statements.join(' | ') || 'None'}`,
    `- **Human-Approved Decisions:** ${infoClasses.human_approved_decisions.join(' | ') || 'None'}`,
    `- **Rejected Requirements:** ${infoClasses.rejected_requirements.join(' | ') || 'None'}`,
    `- **Deferred Requirements:** ${infoClasses.deferred_requirements.join(' | ') || 'None'}`,
    `- **AI Recommendations:** ${infoClasses.ai_recommendations.join(' | ')}`,
  ].join('\n\n');

  return {
    primary_category: input.analysis.primary_category,
    title,
    sections,
    information_classes: infoClasses,
    full_markdown: fullMarkdown,
  };
}
