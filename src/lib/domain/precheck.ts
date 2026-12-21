import type { DecideResponse, ProjectType } from '@/lib/schemas/brief';
import { normalizeText, sha256Hex } from './normalize';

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
];

const BUDGET_PATTERNS = [
  /\$[\s]?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?/,
  /₹[\s]?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|K|lakh|lakhs|cr|crore))?/,
  /€[\s]?\d[\d,]*(?:\.\d+)?/,
  /£[\s]?\d[\d,]*(?:\.\d+)?/,
  /\b(?:budget|inr|usd|eur|gbp|rs\.?)\s*(?:is|of|:|around|under|up to|~)?\s*\d[\d,]*/i,
  /\b\d[\d,]*\s*(?:usd|inr|eur|gbp|dollars|rupees|euros|pounds)\b/i,
];

const DEADLINE_PATTERNS = [
  /\b(?:by|before|deadline|launch(?:ing)?\s+on|due(?:\s+date)?|deliver\s+by)\s+(?:\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{4}-\d{2}-\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(?:\s+\d{4})?|next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month)|this\s+(?:friday|week|month))/i,
  /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4}\b/i,
  /\b\d{4}-\d{2}-\d{2}\b/,
  /\bwithin\s+\d+\s+(?:days?|weeks?|months?)\b/i,
];

const AUDIENCE_PATTERNS = [
  /\b(?:target\s+audience|audience|customers?|users?|visitors?|clients?|buyers?|students?|parents?|founders?|developers?|clinics?|restaurants?|patients?|b2b|b2c|small\s+business(?:es)?|local\s+shop)\b/i,
];

const DELIVERABLE_PATTERNS = [
  /\b(?:website|web\s+app|landing\s+page|portfolio|e-?commerce|store|shop|blog|dashboard|pages?|video|reel|short|trailer|documentary|logo|brand(?:ing)?|identity|style\s+guide|palette|mobile\s+app|ios|android|flutter|react\s+native|brochure|deck|presentation|redesign)\b/i,
];

const PROJECT_TYPE_PATTERNS: Array<{ type: ProjectType; regex: RegExp }> = [
  {
    type: 'video_production',
    regex: /\b(?:video|youtube|reel|shorts?|editing|footage|trailer|promo\s+video|commercial|animation|motion\s+graphics|voiceover)\b/i,
  },
  {
    type: 'branding_design',
    regex: /\b(?:logo|brand\s+identity|branding|brand\s+guide|style\s+guide|color\s+palette|typography|business\s+card|stationery|packaging|rebrand)\b/i,
  },
  {
    type: 'mobile_app',
    regex: /\b(?:mobile\s+app|ios\s+app|android\s+app|app\s+store|play\s+store|react\s+native|flutter|swift|kotlin)\b/i,
  },
  {
    type: 'website',
    regex: /\b(?:website|web\s*site|landing\s+page|web\s+app|web\s+page|homepage|home\s+page|portfolio\s+site|e-?commerce|online\s+store|shopify|wordpress|nextjs|next\.js)\b/i,
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function detectVagueTerms(text: string): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];

  for (const term of VAGUE_TERMS) {
    const pattern = new RegExp(`(?<![a-z0-9])${escapeRegex(term)}(?![a-z0-9])`, 'i');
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
  const isEmpty = trimmed.length === 0;
  const isTooLong = originalRequest.length > maxChars;
  const wordCount = isEmpty ? 0 : trimmed.split(/\s+/).length;

  const matchedTerms = isEmpty ? [] : detectVagueTerms(originalRequest);
  const hasVagueAdjectives = matchedTerms.length > 0;
  const hasClearBudget = !isEmpty && BUDGET_PATTERNS.some((p) => p.test(originalRequest));
  const hasHardDeadline = !isEmpty && DEADLINE_PATTERNS.some((p) => p.test(originalRequest));
  const hasTargetAudience = !isEmpty && AUDIENCE_PATTERNS.some((p) => p.test(originalRequest));
  const hasDeliverables = !isEmpty && DELIVERABLE_PATTERNS.some((p) => p.test(originalRequest));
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
