import { normalizeUnicodeDigits } from '@/lib/domain/normalize';
import { mapQuoteToSpan } from './source-mapper';
import type {
  AnalysisWarning,
  EvidenceSpan,
  MissingRequirement,
  RequirementItem,
} from './types';

function hasUnsupportedNumericValue(statement: string, quoteText: string): boolean {
  const normStmt = normalizeUnicodeDigits(statement);
  const matches = normStmt.match(
    /(?:[$₹€£¥]\s*\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?|\b\d[\d,]*(?:\.\d+)?\s*(?:k|K|lakh|crore|pages?|screens?|revisions?|days?|weeks?|months?|hours?|usd|inr|eur|gbp)\b)/giu
  );
  if (!matches) return false;
  const normQuote = normalizeUnicodeDigits(quoteText).toLowerCase();
  for (const tok of matches) {
    const digits = tok.match(/\d[\d,]*(?:\.\d+)?/)?.[0];
    if (digits && !normQuote.includes(digits)) {
      return true;
    }
  }
  return false;
}

export interface EvidenceVerificationOutput {
  requirements: RequirementItem[];
  missingItems: MissingRequirement[];
  warnings: AnalysisWarning[];
}

/**
 * Deterministic evidence verifier.
 * Enforces non-negotiable invariants:
 * 1. Every `confirmed` item MUST have >= 1 verified quote present verbatim/normalized in `originalRequest`.
 * 2. Quotes receive exact [start, end) character offsets in `originalRequest`.
 * 3. Any `confirmed` item failing verification or asserting unsupported numbers downgrades to `unclear`.
 * 4. `missing` items NEVER carry fabricated quotations (`evidence: []`).
 */
export function verifyRequirementEvidence(
  originalRequest: string,
  items: RequirementItem[],
  missing: MissingRequirement[]
): EvidenceVerificationOutput {
  const warnings: AnalysisWarning[] = [];
  const verifiedItems: RequirementItem[] = [];

  for (const item of items) {
    if (item.status === 'missing') {
      // Missing items must never hold fabricated quotations
      if (item.evidence.length > 0) {
        warnings.push({
          itemId: item.id,
          code: 'MISSING_HAD_EVIDENCE',
          message: `Stripped unexpected evidence from missing item "${item.id}".`,
        });
      }
      verifiedItems.push({ ...item, evidence: [] });
      continue;
    }

    const mappedSpans: EvidenceSpan[] = [];
    for (const ev of item.evidence) {
      const q = ev.quote.trim();
      if (!q) {
        warnings.push({
          itemId: item.id,
          code: 'EMPTY_QUOTE',
          message: `Item "${item.id}" contained an empty quotation.`,
        });
        continue;
      }
      const span = mapQuoteToSpan(originalRequest, q, {
        occurrenceIndex: ev.occurrenceIndex,
      });
      if (!span) {
        warnings.push({
          itemId: item.id,
          code: 'QUOTE_NOT_FOUND',
          message: `Quotation "${q.slice(0, 60)}" for item "${item.id}" was not found in the original request.`,
        });
        continue;
      }
      mappedSpans.push(span);
    }

    if (item.status === 'confirmed') {
      if (mappedSpans.length === 0) {
        verifiedItems.push({
          ...item,
          status: 'unclear',
          evidence: [],
          downgradedFromConfirmed: true,
          explanation:
            `${item.explanation} (Downgraded to Unclear: no verified supporting quote found in the original request.)`.trim(),
          suggestedQuestion:
            item.suggestedQuestion || `Can you explicitly confirm: ${item.title}?`,
        });
        continue;
      }

      const combinedQuotes = mappedSpans.map((s) => s.quote).join(' ');
      if (hasUnsupportedNumericValue(item.statement, combinedQuotes)) {
        warnings.push({
          itemId: item.id,
          code: 'OVERBROAD_NUMERIC_CLAIM',
          message: `Item "${item.id}" included a number/amount/unit not present in its supporting quote and was downgraded to Unclear.`,
        });
        verifiedItems.push({
          ...item,
          status: 'unclear',
          evidence: mappedSpans,
          downgradedFromConfirmed: true,
          explanation:
            'Downgraded to Unclear because the statement includes a numeric value not present in the cited quote.',
          suggestedQuestion:
            item.suggestedQuestion || `Please confirm the exact number or limit for: ${item.title}.`,
        });
        continue;
      }
    }

    verifiedItems.push({
      ...item,
      evidence: mappedSpans,
    });
  }

  const cleanMissing: MissingRequirement[] = missing.map((m) => {
    const hasUnexpected = (m.evidence as unknown as unknown[]).length > 0;
    if (hasUnexpected) {
      warnings.push({
        itemId: m.id,
        code: 'MISSING_HAD_EVIDENCE',
        message: `Removed fabricated evidence from missing requirement "${m.id}".`,
      });
    }
    return {
      ...m,
      status: 'missing' as const,
      evidence: [] as [],
    };
  });

  return { requirements: verifiedItems, missingItems: cleanMissing, warnings };
}
