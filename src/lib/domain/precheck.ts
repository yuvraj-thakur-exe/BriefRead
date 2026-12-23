import type { DecideResponse, ProjectType } from '@/lib/schemas/brief';
import { countSemanticWords, normalizeText, normalizeUnicodeDigits, sha256Hex } from './normalize';

const VAGUE_TERMS = [
  'modern',
  'simple',
  'clean',
  'minimal',
  'minimalist',
  'sleek',
  'professional',
  'attractive',
  'nice',
  'cool',
  'awesome',
  'fast',
  'quick',
  'quickly',
  'asap',
  'urgent',
  'soon',
  'responsive',
  'user-friendly',
  'intuitive',
  'scalable',
  'engaging',
  'premium',
  'luxury',
  'viral',
  'fresh',
  'eye-catching',
  'best',
  'something like',
  'similar to',
  'etc',
  'maybe',
  'probably',
  // Multi-language subjective / unbounded terms (Hindi, Hinglish, Spanish, French, German, Arabic, Japanese/Chinese)
  'जल्दी',
  'फटाफट',
  'तुरंत',
  'बढ़िया',
  'अच्छा',
  'मस्त',
  'मॉडर्न',
  'सिंपल',
  'प्रीमियम',
  'आकर्षक',
  'jaldi',
  'badhiya',
  'achha',
  'mast',
  'moderno',
  'rápido',
  'urgente',
  'sencillo',
  'profundo',
  'rapide',
  'moderne',
  'schnell',
  'سريع',
  'احترافي',
  'عاجل',
  'モダン',
  'シンプル',
  'すぐ',
  '早く',
];

const BUDGET_PATTERNS = [
  /\$[\s]?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?/,
  /₹[\s]?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|K|lakh|lakhs|cr|crore))?/,
  /€[\s]?\d[\d,]*(?:\.\d+)?/,
  /£[\s]?\d[\d,]*(?:\.\d+)?/,
  /[¥元円][\s]?\d[\d,]*(?:\.\d+)?/,
  /\b(?:budget|inr|usd|eur|gbp|aed|sar|jpy|cny|rs\.?|presupuesto|prix|kosten)\s*(?:is|of|is around|:|around|under|up to|~|est|de|हैं|है)?\s*\d[\d,]*/i,
  /\b\d[\d,]*\s*(?:usd|inr|eur|gbp|dollars|rupees|euros|pounds|dólares|रुपये|लाख|हज़ार|円|元)\b/i,
  /(?:बजट|कीमत|लागत)[^\d\n]{0,16}\d[\d,]*/u,
  /(?:ميزانية|الميزانية|السعر)[^\d\n]{0,16}\d[\d,]*/u,
  /(?:予算|費用)[^\d\n]{0,16}\d[\d,]*/u,
];

const DEADLINE_PATTERNS = [
  /\b(?:by|before|deadline|launch(?:ing)?\s+on|due(?:\s+date)?|deliver\s+by)\s+(?:\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{4}-\d{2}-\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(?:\s+\d{4})?|next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month)|this\s+(?:friday|week|month))/i,
  /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4}\b/i,
  /\b\d{4}-\d{2}-\d{2}\b/,
  /\bwithin\s+\d+\s+(?:days?|weeks?|months?)\b/i,
  /(?:\d+\s*(?:दिन|हफ्ते|सप्ताह|महीने)|अगले\s*(?:हफ्ते|महीने|सोमवार|शुक्रवार)|कल|परसों)/u,
  /\b(?:para|antes\s+del|entrega|fecha)\s+(?:\d{1,2}[/-]\d{1,2}|\d+\s+(?:días|semanas|meses)|mañana|próxima\s+semana)\b/i,
  /\b(?:avant\s+le|pour\s+le|dans\s+\d+\s+(?:jours|semaines|mois))\b/i,
  /(?:خلال\s+\d+\s+(?:أيام|أسابيع|أشهر)|الأسبوع\s+القادم|غدًا|غدا)/u,
  /(?:\d+\s*(?:日|週間|ヶ月|か月|週|月)|来週|来月)/u,
];

const AUDIENCE_PATTERNS = [
  /\b(?:target\s+audience|audience|customers?|users?|visitors?|clients?|buyers?|students?|parents?|founders?|developers?|clinics?|restaurants?|patients?|b2b|b2c|small\s+business(?:es)?|local\s+shop|clientes?|usuarios?|estudiantes?|pacientes?|utilisateurs?|kunden)\b/i,
  /(?:ग्राहक|ग्राहकों|मरीज़|मरीजों|छात्र|छात्रों|यूज़र|लोगों|दुकान|कंपनी|बिजनेस|क्लाइंट|العملاء|المرضى|المستخدمين|顧客|ユーザー|お客様|患者)/u,
];

const DELIVERABLE_PATTERNS = [
  /\b(?:website|web\s+app|landing\s+page|portfolio|e-?commerce|store|shop|blog|dashboard|pages?|video|reel|short|trailer|documentary|logo|brand(?:ing)?|identity|style\s+guide|palette|mobile\s+app|ios|android|flutter|react\s+native|brochure|deck|presentation|redesign|sitio\s+web|página|aplicación|tienda|diseño|logotipo|vidéo|chaîne|anwendung)\b/i,
  /(?:वेबसाइट|ऐप|एप्प|वीडियो|रील|रील्स|लोगो|डिज़ाइन|बैनर|पोस्टर|दुकान|पोर्टल|डैशबोर्ड|تطبيق|موقع|تصميم|فيديو|شعار|サイト|アプリ|動画|ロゴ|デザイン|网站|应用|视频)/u,
];

const PROJECT_TYPE_PATTERNS: Array<{ type: ProjectType; regex: RegExp }> = [
  {
    type: 'video_production',
    regex: /(?:youtube|reel|shorts?|video|editing|footage|trailer|promo\s+video|commercial|animation|motion\s+graphics|voiceover|वीडियो|रील|रील्स|एडिटिंग|فيديو|مونتاج|動画|ビデオ|映像|视频)/iu,
  },
  {
    type: 'branding_design',
    regex: /(?:logo|brand\s+identity|branding|brand\s+guide|style\s+guide|color\s+palette|typography|business\s+card|stationery|packaging|rebrand|लोगो|ब्रांड|डिज़ाइन|diseño|logotipo|شعار|هوية|ロゴ|デザイン|标志|品牌)/iu,
  },
  {
    type: 'mobile_app',
    regex: /(?:mobile\s+app|ios\s+app|android\s+app|app\s+store|play\s+store|react\s+native|flutter|swift|kotlin|मोबाइल\s*ऐप|ऐप|एप्प|aplicación\s+móvil|تطبيق\s+جوال|تطبيق|アプリ|应用)/iu,
  },
  {
    type: 'website',
    regex: /(?:website|web\s*site|landing\s+page|web\s+app|web\s+page|homepage|home\s+page|portfolio\s+site|e-?commerce|online\s+store|shopify|wordpress|nextjs|next\.js|वेबसाइट|ई-कॉमर्स|sitio\s+web|página\s+web|tienda\s+online|موقع\s+إلكتروني|موقع|サイト|ウェブサイト|ホームページ|网站)/iu,
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function detectVagueTerms(text: string): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];

  for (const term of VAGUE_TERMS) {
    const isAscii = /^[\x00-\x7F]+$/.test(term);
    const pattern = isAscii
      ? new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(term)}(?![\\p{L}\\p{N}])`, 'iu')
      : new RegExp(escapeRegex(term), 'iu');
    if (pattern.test(lower)) {
      matched.push(term);
    }
  }

  return matched;
}

export function detectProjectTypeHint(text: string): ProjectType {
  for (const entry of PROJECT_TYPE_PATTERNS) {
    if (entry.regex.test(text)) {
      return entry.type;
    }
  }
  return 'other';
}

export interface LocalPrecheckResult extends Omit<DecideResponse, 'fingerprint_sha256'> {
  is_empty: boolean;
  is_too_long: boolean;
  normalized_text: string;
}

export function runLocalPrecheck(originalRequest: string, maxChars = 20_000): LocalPrecheckResult {
  const trimmed = originalRequest.trim();
  const canonicalDigits = normalizeUnicodeDigits(trimmed);
  const isEmpty = trimmed.length === 0;
  const isTooLong = originalRequest.length > maxChars;
  const wordCount = isEmpty ? 0 : countSemanticWords(trimmed);

  const matchedTerms = isEmpty ? [] : detectVagueTerms(trimmed);
  const hasVagueAdjectives = matchedTerms.length > 0;
  const hasClearBudget = !isEmpty && BUDGET_PATTERNS.some((p) => p.test(canonicalDigits));
  const hasHardDeadline = !isEmpty && DEADLINE_PATTERNS.some((p) => p.test(canonicalDigits));
  const hasTargetAudience = !isEmpty && AUDIENCE_PATTERNS.some((p) => p.test(trimmed));
  const hasDeliverables = !isEmpty && DELIVERABLE_PATTERNS.some((p) => p.test(trimmed));
  const projectTypeHint = isEmpty ? 'other' : detectProjectTypeHint(originalRequest);

  const missingCategoryHints: string[] = [];
  if (!hasClearBudget) missingCategoryHints.push('Budget range');
  if (!hasHardDeadline) missingCategoryHints.push('Target deadline');
  if (!hasTargetAudience) missingCategoryHints.push('Target audience');
  if (!hasDeliverables) missingCategoryHints.push('Concrete deliverables');
  if (!/\b(?:content|copy|images?|photos?|assets?|brand\s+files?|logo\s+provided|we\s+will\s+provide)\b/i.test(originalRequest)) {
    missingCategoryHints.push('Content and asset ownership');
  }
  if (!/\b(?:revision|revisions|rounds?|feedback|approval|sign[- ]?off|acceptance)\b/i.test(originalRequest)) {
    missingCategoryHints.push('Revisions and acceptance criteria');
  }

  let severity = 1;
  if (!hasClearBudget) severity += 1;
  if (!hasHardDeadline) severity += 1;
  if (!hasTargetAudience) severity += 0.5;
  if (hasVagueAdjectives) severity += 1;
  if (wordCount < 20) severity += 1;
  if (!hasDeliverables) severity += 1;

  const ambiguitySeverityHint = Math.max(1, Math.min(5, Math.round(severity)));

  return {
    is_empty: isEmpty,
    is_too_long: isTooLong,
    normalized_text: normalizeText(originalRequest),
    project_type_hint: projectTypeHint,
    has_vague_adjectives: hasVagueAdjectives,
    has_clear_budget: hasClearBudget,
    has_hard_deadline: hasHardDeadline,
    has_target_audience: hasTargetAudience,
    has_deliverables: hasDeliverables,
    ambiguity_severity_hint: ambiguitySeverityHint,
    matched_terms: matchedTerms,
    missing_category_hints: missingCategoryHints,
    character_count: originalRequest.length,
    word_count: wordCount,
  };
}

export async function runLocalDecide(originalRequest: string): Promise<DecideResponse> {
  const precheck = runLocalPrecheck(originalRequest);
  const fingerprint = await sha256Hex(precheck.normalized_text);
  return {
    project_type_hint: precheck.project_type_hint,
    has_vague_adjectives: precheck.has_vague_adjectives,
    has_clear_budget: precheck.has_clear_budget,
    has_hard_deadline: precheck.has_hard_deadline,
    has_target_audience: precheck.has_target_audience,
    has_deliverables: precheck.has_deliverables,
    ambiguity_severity_hint: precheck.ambiguity_severity_hint,
    matched_terms: precheck.matched_terms,
    missing_category_hints: precheck.missing_category_hints,
    character_count: precheck.character_count,
    word_count: precheck.word_count,
    fingerprint_sha256: fingerprint,
  };
}
