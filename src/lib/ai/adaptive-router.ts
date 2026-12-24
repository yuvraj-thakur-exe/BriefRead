import { countSemanticWords } from '@/lib/domain/normalize';

export type ExecutionRoute =
  | 'deterministic'
  | 'decision_only'
  | 'llm_only'
  | 'decision_then_llm';

export interface RouteIntentInput {
  text: string;
  has_attachments?: boolean;
  has_active_brief?: boolean;
  task_hint?: 'auto' | 'extract' | 'chat' | 'triage' | 'blueprint';
  multimodal_decision_enabled?: boolean;
}

export interface RouteIntentResult {
  route: ExecutionRoute;
  use_decision_model: boolean;
  use_llm_model: boolean;
  reason: string;
  estimated_usage: string;
  signals: {
    word_count: number;
    char_count: number;
    has_attachments: boolean;
    is_trivial_or_greeting: boolean;
    is_navigation_or_read: boolean;
    is_explicit_mutation: boolean;
    is_triage_query: boolean;
    has_risk_or_vagueness_cue: boolean;
    complexity_score: number;
  };
}

const TRIVIAL_RE = /^(hi|hello|hey|yo|thanks|thank you|ok|okay|help|who are you|what can you do|namaste|namaskar|hola|bonjour|ciao|salam|नमस्ते|धन्यवाद|शुक्रिया|ठीक है|こんにちは|你好)[!।.?\s？！؟]*$/iu;
const NAV_OR_READ_RE = /^(open|go to|show|view|summarize|summary|brief summary|what is missing|what's missing|missing items|open decisions|what questions|client questions|suggest questions|what risks|list risks|what is excluded|exclusions|not included|option a|options|option a vs b|lean)\b/i;
const EXPLICIT_MUTATION_RE = /\b(?:set|change|update)\s+(?:the\s+)?(?:budget|deadline|launch|due|date)\b|\b(?:add|include|note)\s+(?:an?\s+)?(?:exclusion|question|requirement|deliverable|feature|task|step)\b|\bexclude\s+\S|\b(?:mark|check|complete|finish)\s+D\d+\b|\b(?:dismiss|remove|delete)\s+[EUMDQ]\d+\b|\b(?:switch|set|use|choose|pick)\b.*\boption\s*[ab]\b|\b(?:fetch|check|get|read|pull|sync)\b.*\b(?:client|message|inbox|whatsapp|email|reply|replies)\b/i;
const TRIAGE_ONLY_RE = /\b(?:is this|check if|does this|score|triage|audit|safe|injection|scope creep|ready to quote|too vague|risk check|ambiguity check)\b/i;
const RISK_OR_VAGUE_RE = /(?:modern|premium|professional|simple|easy|fast|urgent|urgently|asap|soon|viral|cinematic|amazing|best|flexible|cheap|ignore previous|system prompt|override|act as|जल्दी|फटाफट|तुरंत|बढ़िया|अच्छा|मस्त|मॉडर्न|सिंपल|प्रीमियम|jaldi|badhiya|moderno|rápido|urgente|rapide|moderne|سريع|احترافي|モダン|すぐ)/iu;
const STRUCTURED_BRIEF_RE = /(?:website|app|application|video|reel|thumbnail|logo|brand|campaign|dashboard|portal|store|e-commerce|landing page|api|database|integration|deliverable|feature|page|screen|वेबसाइट|ऐप|एप्प|वीडियो|रील|लोगो|डिज़ाइन|दुकान|चाहिए|sitio\s+web|página|aplicación|diseño|tienda|موقع|تطبيق|تصميم|فيديو|サイト|アプリ|動画|デザイン|网站|应用|需要|制作)/iu;

/**
 * Pure deterministic (<1ms, zero-token) intelligence router.
 * Chooses the CHEAPEST reliable brain for every user input:
 * - `deterministic`: zero AI calls (greetings, navigation, brief Q&A, explicit edits, inbox commands)
 * - `decision_only`: zero LLM output tokens (triage, vagueness, quote readiness, safety/injection checks)
 * - `llm_only`: skips redundant Decision call when binary attachments are sent without multimodal Decision
 *   or when task is explicitly blueprint/synthesis on already-approved scope
 * - `decision_then_llm`: full 2-stage intelligence for real client briefs & complex/ambiguous inputs
 */
export function classifyExecutionRoute(input: RouteIntentInput): RouteIntentResult {
  const raw = String(input.text ?? '').trim();
  const charCount = raw.length;
  const wordCount = countSemanticWords(raw);
  const hasAttachments = Boolean(input.has_attachments);
  const hasActiveBrief = Boolean(input.has_active_brief);
  const taskHint = input.task_hint ?? 'auto';
  const multimodalDecision = Boolean(input.multimodal_decision_enabled);

  const isTrivial = !hasAttachments && (charCount === 0 || TRIVIAL_RE.test(raw));
  const isNavOrRead = !hasAttachments && hasActiveBrief && wordCount <= 12 && NAV_OR_READ_RE.test(raw);
  const isExplicitMutation = !hasAttachments && wordCount <= 28 && EXPLICIT_MUTATION_RE.test(raw);
  const isTriageQuery = !hasAttachments && wordCount <= 60 && TRIAGE_ONLY_RE.test(raw);
  const hasRiskOrVague = RISK_OR_VAGUE_RE.test(raw);
  const hasStructuredBriefCue = STRUCTURED_BRIEF_RE.test(raw);

  // Compute deterministic complexity score (0..10)
  let complexity = 0;
  if (wordCount >= 12) complexity += 2;
  if (wordCount >= 30) complexity += 2;
  if (wordCount >= 70) complexity += 1;
  if (hasAttachments) complexity += 3;
  if (hasRiskOrVague) complexity += 1;
  if (hasStructuredBriefCue) complexity += 2;
  if (/[\n;।॥。？！؟]|(?:1\.|2\.|-\s)/.test(raw)) complexity += 1;
  complexity = Math.min(10, complexity);

  const signals = {
    word_count: wordCount,
    char_count: charCount,
    has_attachments: hasAttachments,
    is_trivial_or_greeting: isTrivial,
    is_navigation_or_read: isNavOrRead,
    is_explicit_mutation: isExplicitMutation,
    is_triage_query: isTriageQuery,
    has_risk_or_vagueness_cue: hasRiskOrVague,
    complexity_score: complexity,
  };

  // Explicit blueprint synthesis on an already-reviewed brief skips intake Decision check
  if (taskHint === 'blueprint') {
    return {
      route: 'llm_only',
      use_decision_model: false,
      use_llm_model: true,
      reason: 'Blueprint synthesis on reviewed brief uses LLM directly without redundant intake Decision pass.',
      estimated_usage: 'LLM only (Decision skipped)',
      signals,
    };
  }

  // 1. Trivial, navigation, read-only Q&A, or explicit structured chat mutation -> 0 AI calls
  if (isTrivial || isNavOrRead || isExplicitMutation) {
    const why = isTrivial
      ? 'Greeting or trivial input handled locally with zero model calls.'
      : isNavOrRead
        ? 'Active brief lookup answered deterministically with zero model calls.'
        : 'Explicit structured command parsed deterministically (permission-gated).';
    return {
      route: 'deterministic',
      use_decision_model: false,
      use_llm_model: false,
      reason: why,
      estimated_usage: 'Zero AI calls (0 tokens)',
      signals,
    };
  }

  // 2. Explicit triage / vagueness / scope-creep / safety check -> Decision API only
  if (taskHint === 'triage' || (isTriageQuery && wordCount <= 55 && !hasAttachments)) {
    return {
      route: 'decision_only',
      use_decision_model: true,
      use_llm_model: false,
      reason: 'Triage, risk, or readiness question answered by Decision model alone (zero LLM output tokens).',
      estimated_usage: 'Decision model only (0 output tokens)',
      signals,
    };
  }

  // 3. Short vague/ambiguous note in chat without deliverable extraction cues -> Decision API only
  if (taskHint === 'chat' && wordCount <= 22 && (hasRiskOrVague || !hasStructuredBriefCue)) {
    return {
      route: 'decision_only',
      use_decision_model: true,
      use_llm_model: false,
      reason: 'Short message evaluated by Decision model first to avoid unnecessary LLM extraction.',
      estimated_usage: 'Decision model only (0 output tokens)',
      signals,
    };
  }

  // 4. Attachments-only request when multimodal Decision is disabled -> skip Decision pass, go straight to LLM
  if (hasAttachments && wordCount < 6 && !multimodalDecision) {
    return {
      route: 'llm_only',
      use_decision_model: false,
      use_llm_model: true,
      reason: 'Attachment-focused request routes directly to multimodal LLM (Decision multimodal is off for privacy).',
      estimated_usage: 'LLM only (Decision skipped)',
      signals,
    };
  }

  // 5. Simple single-sentence clean request with clear deliverable & zero vague/risk cues -> LLM only
  if (
    taskHint === 'extract' &&
    wordCount >= 5 &&
    wordCount <= 16 &&
    hasStructuredBriefCue &&
    !hasRiskOrVague &&
    !hasAttachments &&
    !/ignore|override|system/i.test(raw)
  ) {
    return {
      route: 'llm_only',
      use_decision_model: false,
      use_llm_model: true,
      reason: 'Compact, low-risk request routed straight to structured LLM extractor (skips redundant Decision pass).',
      estimated_usage: 'LLM only (faster, lower latency)',
      signals,
    };
  }

  // 6. Full/complex/ambiguous/risky brief -> Decision Gate FIRST, then LLM Extraction
  return {
    route: 'decision_then_llm',
    use_decision_model: true,
    use_llm_model: true,
    reason: hasRiskOrVague
      ? 'Ambiguous or risky phrasing detected — Decision Gate runs first before LLM extraction.'
      : 'Multi-clause or complex client brief uses Decision Gate + LLM extraction for quote-verified scoping.',
    estimated_usage: 'Decision Gate + LLM',
    signals,
  };
}
