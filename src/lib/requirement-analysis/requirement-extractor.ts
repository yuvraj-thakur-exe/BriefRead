import { detectVagueTerms } from '@/lib/domain/precheck';
import { mapQuoteToSpan } from './source-mapper';
import type { RequirementCategory, RequirementItem } from './types';

function makeEvidence(originalRequest: string, quote: string, afterOffset = 0) {
  const span = mapQuoteToSpan(originalRequest, quote, { afterOffset });
  if (!span) return [];
  return [span];
}

function titleCase(s: string): string {
  return s.trim().replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatPagesList(raw: string): string {
  return raw
    .replace(/\bpages?\b/gi, '')
    .split(/\s*(?:,|and|&|\+|\/)\s*/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && p.length < 40)
    .map(titleCase)
    .join(', ');
}

export interface ExtractionDraft {
  items: RequirementItem[];
  vagueTerms: string[];
}

/**
 * Deterministic clause-by-clause requirement extractor.
 * Never fabricates quotations; every emitted item anchors verbatim to `originalRequest`.
 * Handles English + multilingual cues, repeated phrases, approximate budgets,
 * relative deadlines, conditional features, and subjective style terms.
 */
export function extractRequirementsDeterministically(originalRequest: string): ExtractionDraft {
  const items: RequirementItem[] = [];
  const usedQuotes = new Set<string>();
  const matchedVague = detectVagueTerms(originalRequest);
  let seq = 1;

  const nextId = (prefix: string) => `${prefix}${seq++}`;

  const pushUnique = (item: RequirementItem) => {
    const primaryQuote = item.evidence[0]?.quote.toLowerCase() ?? '';
    const sig = `${item.status}|${item.category}|${primaryQuote}|${item.title.toLowerCase()}`;
    if (usedQuotes.has(sig)) return;
    usedQuotes.add(sig);
    items.push(item);
  };

  // 1) Primary Deliverable detection (Website, Store, Mobile App, Dashboard, Video, Logo/Brand, API/Software)
  const deliverablePatterns: Array<{ regex: RegExp; label: string; category: RequirementCategory }> = [
    { regex: /\b(e-?commerce\s+(?:website|store|site|shop)|online\s+(?:store|shop))\b/iu, label: 'E-commerce website', category: 'Deliverables' },
    { regex: /\b(mobile\s+app(?:lication)?|ios\s+app|android\s+app)\b/iu, label: 'Mobile application', category: 'Deliverables' },
    { regex: /\b(admin\s+dashboard|analytics\s+dashboard|dashboard)\b/iu, label: 'Dashboard', category: 'Deliverables' },
    { regex: /\b(saas\s+(?:app|platform|product)|web\s+app(?:lication)?)\b/iu, label: 'Web / SaaS application', category: 'Deliverables' },
    { regex: /\b(promo(?:tional)?\s+video|launch\s+video|video)\b/iu, label: 'Video deliverable', category: 'Deliverables' },
    { regex: /\b(brand\s+identity|style\s+guide|logo)\b/iu, label: 'Brand / Logo deliverable', category: 'Deliverables' },
    { regex: /\b(website|web\s*site|landing\s+page|sitio\s+web|site\s+web|वेबसाइट)\b/iu, label: 'Website', category: 'Deliverables' },
  ];
  for (const pat of deliverablePatterns) {
    const m = pat.regex.exec(originalRequest);
    if (m && m[0]) {
      const ev = makeEvidence(originalRequest, m[0]);
      if (ev.length) {
        pushUnique({
          id: nextId('C'),
          title: `Deliverable: ${pat.label}`,
          statement: `Client explicitly requested: ${pat.label}.`,
          status: 'confirmed',
          category: pat.category,
          evidence: ev,
          explanation: 'Explicitly stated deliverable backed by exact source wording.',
          priority: 'high',
          impact: ['scope', 'cost'],
          sourceType: 'rule',
          reviewed: false,
          edited: false,
        });
        break;
      }
    }
  }

  // 2) Explicit Pages / Screens list (e.g., "home page, menu and contact page")
  const pagesPattern =
    /\b((?:home|about|menu|contact|pricing|services|blog|faq|shop|products?|catalog(?:ue)?|gallery|portfolio|login|signup|checkout|cart|team|careers|booking)(?:\s+page)?(?:\s*(?:,|and|&)\s*(?:home|about|menu|contact|pricing|services|blog|faq|shop|products?|catalog(?:ue)?|gallery|portfolio|login|signup|checkout|cart|team|careers|booking)(?:\s+page)?)+)/giu;
  let pm: RegExpExecArray | null;
  while ((pm = pagesPattern.exec(originalRequest)) !== null) {
    const raw = pm[1]?.trim();
    if (!raw) continue;
    const ev = makeEvidence(originalRequest, raw, pm.index);
    if (!ev.length) continue;
    const formatted = formatPagesList(raw);
    pushUnique({
      id: nextId('C'),
      title: `Pages: ${formatted}`,
      statement: `Requested pages / sections: ${formatted}.`,
      status: 'confirmed',
      category: 'Pages / Screens',
      evidence: ev,
      explanation: 'Explicitly enumerated pages or screens supported verbatim by the request.',
      priority: 'high',
      impact: ['scope', 'timeline'],
      sourceType: 'rule',
      reviewed: false,
      edited: false,
    });
  }

  // 3) Conditional / Optional Features -> MUST classify as UNCLEAR (never Confirmed!)
  const conditionalClauses = originalRequest.match(
    /[^.!?\n]*(?:\bif\s+possible\b|\bmaybe\b|\bperhaps\b|\bhopefully\b|\bnice\s+to\s+have\b|\bwould\s+be\s+great\b|\boptional(?:ly)?\b|\bmight\s+need\b|\bpossibly\b|\blater\s+maybe\b)[^.!?\n]*/giu
  );
  if (conditionalClauses) {
    for (const rawClause of conditionalClauses) {
      const clause = rawClause.trim();
      if (!clause) continue;
      const ev = makeEvidence(originalRequest, clause);
      if (!ev.length) continue;
      const shortName = clause
        .replace(/\b(?:if\s+possible|maybe|perhaps|hopefully|optional(?:ly)?|nice\s+to\s+have)\b/giu, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80);
      pushUnique({
        id: nextId('U'),
        title: `${shortName || 'Conditional feature'}: Included in current scope or later?`,
        statement: `Conditional requirement needs explicit inclusion/exclusion decision: "${clause}".`,
        status: 'unclear',
        category: 'Features',
        evidence: ev,
        explanation: 'Uses conditional language, so it cannot be treated as guaranteed Phase 1 scope.',
        suggestedQuestion: `Should "${shortName || clause}" be included in the current scope or planned for a later phase?`,
        priority: 'high',
        impact: ['scope', 'cost', 'timeline'],
        sourceType: 'rule',
        reviewed: false,
        edited: false,
      });
    }
  }

  // 4) Unconditional Explicit Features (only clauses NOT containing conditional markers)
  const featureRegex =
    /\b(online\s+payments?(?:\s+option)?|payment\s+integration|product\s+catalog(?:ue)?|appointment\s+booking|user\s+(?:login|auth(?:entication)?)|dark\s+mode|search\s+filters?|contact\s+form|vertical\s+clips(?:\s+for\s+reels(?:\s*&\s*shorts)?)?|logo\s+outro)\b/giu;
  let fm: RegExpExecArray | null;
  while ((fm = featureRegex.exec(originalRequest)) !== null) {
    const phrase = fm[0]?.trim();
    if (!phrase) continue;
    // Skip if inside an already captured conditional clause
    const inConditional = (conditionalClauses ?? []).some((c) =>
      c.toLowerCase().includes(phrase.toLowerCase())
    );
    if (inConditional) continue;
    const ev = makeEvidence(originalRequest, phrase, fm.index);
    if (!ev.length) continue;
    pushUnique({
      id: nextId('C'),
      title: `Feature: ${titleCase(phrase)}`,
      statement: `Client requested: ${phrase}.`,
      status: 'confirmed',
      category: 'Features',
      evidence: ev,
      explanation: 'Explicitly requested feature with exact supporting evidence.',
      priority: 'high',
      impact: ['scope', 'cost'],
      sourceType: 'rule',
      reviewed: false,
      edited: false,
    });
  }

  // 5) Approximate / Vague Budgets -> UNCLEAR
  const approxBudgetRegex =
    /\b((?:around|about|approx(?:imately)?|roughly|near|maybe|up\s+to|~|aproximado|autour\s+de)\s*[$₹€£¥]?\s*\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]|lakh|cr)?(?:\s*(?:usd|inr|eur|gbp|rs\.?|€|\$|₹))?)\b/giu;
  let bm: RegExpExecArray | null;
  while ((bm = approxBudgetRegex.exec(originalRequest)) !== null) {
    const phrase = bm[1]?.trim();
    if (!phrase) continue;
    const ev = makeEvidence(originalRequest, phrase, bm.index);
    if (!ev.length) continue;
    const hasCurrency = /[$₹€£¥]|usd|inr|eur|gbp|rs\.?/i.test(phrase);
    const numOnly = phrase.match(/\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?/)?.[0] ?? phrase;
    pushUnique({
      id: nextId('U'),
      title: hasCurrency
        ? `Budget: Is ${numOnly} a firm limit?`
        : `Budget: Is ${numOnly} a firm limit, and which currency?`,
      statement: `Approximate budget mentioned ("${phrase}") without confirmed ceiling${hasCurrency ? '' : ' or currency'}.`,
      status: 'unclear',
      category: 'Budget',
      evidence: ev,
      explanation: hasCurrency
        ? 'Budget is stated as an approximation rather than a firm cap.'
        : 'Budget is approximate and does not specify the currency.',
      suggestedQuestion: hasCurrency
        ? `Is "${phrase}" a firm maximum budget, and does it include taxes/third-party fees?`
        : `Is ${numOnly} a firm budget limit, and which currency does it refer to?`,
      priority: 'high',
      impact: ['cost', 'scope'],
      sourceType: 'rule',
      reviewed: false,
      edited: false,
      vagueTerm: 'around',
    });
  }

  // 6) Relative / Urgent Deadlines -> UNCLEAR
  const relDeadlineRegex =
    /\b(asap|urgent(?:ly)?|soon|as\s+soon\s+as\s+possible|right\s+away|next\s+week|jaldi|lo\s+antes\s+posible|rapide)\b/giu;
  let dm: RegExpExecArray | null;
  while ((dm = relDeadlineRegex.exec(originalRequest)) !== null) {
    const word = dm[0]?.trim();
    if (!word) continue;
    const ev = makeEvidence(originalRequest, word, dm.index);
    if (!ev.length) continue;
    pushUnique({
      id: nextId('U'),
      title: `Deadline: What exact date is "${word}"?`,
      statement: `Relative deadline "${word}" has no exact calendar date.`,
      status: 'unclear',
      category: 'Timeline',
      evidence: ev,
      explanation: 'Relative timing expressions cannot be scheduled without an exact target date.',
      suggestedQuestion: `What exact calendar date do you mean by "${word}"?`,
      priority: 'high',
      impact: ['timeline', 'cost'],
      sourceType: 'rule',
      reviewed: false,
      edited: false,
      vagueTerm: word.toLowerCase(),
    });
  }

  // 7) Subjective Style / Quality Vague Terms -> UNCLEAR
  const subjectiveStyleTerms = new Set([
    'modern', 'simple', 'clean', 'minimal', 'minimalist', 'sleek', 'professional',
    'attractive', 'nice', 'cool', 'awesome', 'fast', 'quick', 'quickly',
    'premium', 'luxury', 'viral', 'fresh', 'eye-catching', 'best', 'engaging',
    'moderno', 'sencillo', 'moderne', 'मॉडर्न', 'सिंपल', 'प्रीमियम',
  ]);
  for (const term of matchedVague) {
    if (!subjectiveStyleTerms.has(term.toLowerCase())) continue;
    const ev = makeEvidence(originalRequest, term);
    if (!ev.length) continue;
    pushUnique({
      id: nextId('U'),
      title: `Style: "${term}" needs reference examples.`,
      statement: `Subjective adjective "${term}" needs concrete visual or measurable criteria.`,
      status: 'unclear',
      category: 'Design / Style',
      evidence: ev,
      explanation: `"${term}" is subjective and interpreted differently across designers and clients.`,
      suggestedQuestion: `Could you share 2–3 examples or measurable targets showing what "${term}" means to you?`,
      priority: 'medium',
      impact: ['acceptance', 'timeline'],
      sourceType: 'rule',
      reviewed: false,
      edited: false,
      vagueTerm: term,
    });
  }

  // 8) Sentence-level fallback for general requests with zero confirmed items
  if (!items.some((i) => i.status === 'confirmed')) {
    const firstSentence = originalRequest
      .split(/[.!?\n]+/)
      .map((s) => s.trim())
      .find((s) => s.length >= 6);
    if (firstSentence) {
      const ev = makeEvidence(originalRequest, firstSentence);
      if (ev.length) {
        pushUnique({
          id: nextId('U'),
          title: firstSentence.slice(0, 100),
          statement: 'General request clause requires more concrete scope details.',
          status: 'unclear',
          category: 'Other',
          evidence: ev,
          explanation: 'No narrow deliverable or measurable feature pattern was matched confidently.',
          suggestedQuestion: 'Could you list the exact deliverables and must-have features for Phase 1?',
          priority: 'high',
          impact: ['scope', 'cost'],
          sourceType: 'rule',
          reviewed: false,
          edited: false,
        });
      }
    }
  }

  return {
    items,
    vagueTerms: matchedVague,
  };
}
