import {
  type ConfirmedItem,
  type DefinitionOfDoneItem,
  type ModelExtractionOutput,
  type QuoteMatchSpan,
  type UnclearItem,
  type ValidationWarning,
} from '@/lib/schemas/brief';
import { normalizeText, normalizeUnicodeDigits, normalizeWithOffsetMap } from './normalize';

export interface QuoteCheckResult {
  matched: boolean;
  span?: QuoteMatchSpan;
  reason?: 'EMPTY_QUOTE' | 'QUOTE_NOT_FOUND';
}

/**
 * Deterministically validates whether `sourceQuote` appears verbatim (or after
 * safe case + whitespace + curly-quote normalization) inside `originalRequest`.
 *
 * Limitation (explicitly documented in AGENTS.md):
 * Passing substring matching proves the cited words exist in the source text;
 * it does NOT prove semantic entailment. Narrow claims and human review remain mandatory.
 */
export function verifySourceQuote(originalRequest: string, sourceQuote: string): QuoteCheckResult {
  const trimmedQuote = sourceQuote.trim();
  if (!trimmedQuote) {
    return { matched: false, reason: 'EMPTY_QUOTE' };
  }

  // Try exact substring match first to preserve exact span metadata
  const exactIndex = originalRequest.indexOf(trimmedQuote);
  if (exactIndex !== -1) {
    return {
      matched: true,
      span: {
        start: exactIndex,
        end: exactIndex + trimmedQuote.length,
        match_type: 'exact',
      },
    };
  }

  // Fall back to safe normalized substring match (whitespace collapse, lowercase, curly quotes)
  const hay = normalizeWithOffsetMap(originalRequest);
  const needle = normalizeWithOffsetMap(trimmedQuote).normalized;

  if (!needle) {
    return { matched: false, reason: 'EMPTY_QUOTE' };
  }

  const normIdx = hay.normalized.indexOf(needle);
  if (normIdx !== -1) {
    const origStart = hay.origStartIndices[normIdx] ?? 0;
    const origEnd = hay.origEndIndices[normIdx + needle.length - 1] ?? originalRequest.length;

    return {
      matched: true,
      span: {
        start: origStart,
        end: origEnd,
        match_type: 'normalized',
      },
    };
  }

  // NFC-normalized fallback for accented Latin, Devanagari combining signs, or Hangul Jamo composition mismatches
  const nfcRequest = normalizeText(originalRequest.normalize('NFC'));
  const nfcQuote = normalizeText(trimmedQuote.normalize('NFC'));
  if (nfcQuote && nfcRequest.includes(nfcQuote)) {
    const idx = originalRequest.normalize('NFC').toLowerCase().indexOf(trimmedQuote.normalize('NFC').toLowerCase());
    const start = idx >= 0 ? Math.min(idx, Math.max(0, originalRequest.length - 1)) : 0;
    const end = idx >= 0 ? Math.min(originalRequest.length, start + trimmedQuote.length) : originalRequest.length;
    return {
      matched: true,
      span: {
        start,
        end,
        match_type: 'normalized',
      },
    };
  }

  return { matched: false, reason: 'QUOTE_NOT_FOUND' };
}

/**
 * Lightweight deterministic guard that catches obvious overreach patterns where
 * a confirmed claim asserts numbers/budgets/dates not present in the cited quote.
 */
function hasUnsupportedNumericOrCommitmentOverreach(detail: string, quote: string): boolean {
  const canonicalDetail = normalizeUnicodeDigits(detail);
  const detailNumbers = canonicalDetail.match(
    /(?:[$₹€£¥]\s*\d[\d,]*|[\p{N}]+\s*(?:pages?|screens?|revisions?|days?|weeks?|months?|hours?|fps|seconds?|minutes?|k|usd|inr|eur|gbp|दिन|सप्ताह|हफ्ते|महीने|पृष्ठ|días|semanas|meses|páginas|jours|semaines|mois|日|週間|ヶ月|ページ))/giu
  );
  if (!detailNumbers) {
    return false;
  }

  const normalizedQuote = normalizeUnicodeDigits(normalizeWithOffsetMap(quote).normalized);
  for (const token of detailNumbers) {
    const normalizedToken = normalizeWithOffsetMap(token).normalized;
    const digitsOnly = normalizedToken.match(/\d[\d,]*/)?.[0];
    if (digitsOnly && !normalizedQuote.includes(digitsOnly)) {
      return true;
    }
  }
  return false;
}

export interface VerificationResult {
  confirmed_items: ConfirmedItem[];
  unclear_items: UnclearItem[];
  definition_of_done: DefinitionOfDoneItem[];
  validation_warnings: ValidationWarning[];
}

/**
 * Runs deterministic post-extraction verification:
 * 1. Deduplicates IDs within arrays.
 * 2. Verifies every Confirmed item quote against `originalRequest`.
 * 3. Only the verifier sets `verified: true`.
 * 4. Downgrades missing, fabricated, or numerically overbroad Confirmed items to `unclear_items`.
 * 5. Annotates valid spans on `unclear_items` without rejecting useful clarification notes.
 * 6. Filters `definition_of_done` so every item references at least one surviving verified Confirmed ID.
 */
export function verifyExtractionOutput(
  originalRequest: string,
  raw: ModelExtractionOutput
): VerificationResult {
  const confirmedItems: ConfirmedItem[] = [];
  const unclearItems: UnclearItem[] = [];
  const validationWarnings: ValidationWarning[] = [];

  const seenConfirmedIds = new Set<string>();
  const seenUnclearIds = new Set<string>();

  for (const item of raw.confirmed_items) {
    if (seenConfirmedIds.has(item.id)) {
      validationWarnings.push({
        item_id: item.id,
        original_section: 'confirmed_items',
        action: 'rejected',
        code: 'DUPLICATE_ID',
        message: `Duplicate confirmed item ID "${item.id}" was removed.`,
      });
      continue;
    }

    const quoteCheck = verifySourceQuote(originalRequest, item.source_quote);
    if (!quoteCheck.matched) {
      const code = quoteCheck.reason ?? 'QUOTE_NOT_FOUND';
      const fallbackUnclearId = seenUnclearIds.has(`dw_${item.id}`)
        ? `dw_${item.id}_${unclearItems.length + 1}`
        : `dw_${item.id}`;
      seenUnclearIds.add(fallbackUnclearId);

      unclearItems.push({
        id: fallbackUnclearId,
        term: item.detail.slice(0, 120),
        reason:
          code === 'EMPTY_QUOTE'
            ? 'Downgraded from Confirmed because no source quote was provided.'
            : 'Downgraded from Confirmed because the cited quote was not found in the original request.',
        source_quote: item.source_quote.trim(),
        downgraded_from_confirmed: true,
      });

      validationWarnings.push({
        item_id: item.id,
        original_section: 'confirmed_items',
        action: 'downgraded_to_unclear',
        code,
        message:
          code === 'EMPTY_QUOTE'
            ? `Confirmed item "${item.id}" had an empty source quote and was downgraded to Unclear.`
            : `Confirmed item "${item.id}" cited a quote not found in the source text and was downgraded to Unclear.`,
      });
      continue;
    }

    if (hasUnsupportedNumericOrCommitmentOverreach(item.detail, item.source_quote)) {
      const fallbackUnclearId = seenUnclearIds.has(`ov_${item.id}`)
        ? `ov_${item.id}_${unclearItems.length + 1}`
        : `ov_${item.id}`;
      seenUnclearIds.add(fallbackUnclearId);

      unclearItems.push({
        id: fallbackUnclearId,
        term: item.detail.slice(0, 120),
        reason:
          'Downgraded from Confirmed because the claim includes a numeric value or quantity not present in the cited quote.',
        source_quote: item.source_quote.trim(),
        span: quoteCheck.span,
        downgraded_from_confirmed: true,
      });

      validationWarnings.push({
        item_id: item.id,
        original_section: 'confirmed_items',
        action: 'downgraded_to_unclear',
        code: 'OVERBROAD_CLAIM',
        message: `Confirmed item "${item.id}" stated a quantity/price/duration missing from its cited quote and was downgraded.`,
      });
      continue;
    }

    seenConfirmedIds.add(item.id);
    confirmedItems.push({
      id: item.id,
      category: item.category,
      detail: item.detail.trim(),
      source_quote: item.source_quote.trim(),
      verified: true,
      span: quoteCheck.span,
    });
  }

  for (const item of raw.unclear_items) {
    if (seenUnclearIds.has(item.id)) {
      validationWarnings.push({
        item_id: item.id,
        original_section: 'unclear_items',
        action: 'rejected',
        code: 'DUPLICATE_ID',
        message: `Duplicate unclear item ID "${item.id}" was removed.`,
      });
      continue;
    }
    seenUnclearIds.add(item.id);
    const quoteCheck = verifySourceQuote(originalRequest, item.source_quote);
    unclearItems.push({
      id: item.id,
      term: item.term.trim(),
      reason: item.reason.trim(),
      source_quote: quoteCheck.matched ? item.source_quote.trim() : '',
      span: quoteCheck.matched ? quoteCheck.span : undefined,
    });
  }

  const validDodItems: DefinitionOfDoneItem[] = [];
  const seenDodIds = new Set<string>();

  for (const dod of raw.definition_of_done) {
    if (seenDodIds.has(dod.id)) {
      validationWarnings.push({
        item_id: dod.id,
        original_section: 'definition_of_done',
        action: 'rejected',
        code: 'DUPLICATE_ID',
        message: `Duplicate DoD item ID "${dod.id}" was removed.`,
      });
      continue;
    }

    const validRefs = Array.from(
      new Set(dod.derived_from_item_ids.filter((id) => seenConfirmedIds.has(id)))
    );

    if (validRefs.length === 0) {
      validationWarnings.push({
        item_id: dod.id,
        original_section: 'definition_of_done',
        action: 'rejected',
        code: 'INVALID_DOD_REF',
        message: `DoD item "${dod.id}" was removed because it does not reference any verified Confirmed item.`,
      });
      continue;
    }

    seenDodIds.add(dod.id);
    validDodItems.push({
      id: dod.id,
      text: dod.text.trim(),
      derived_from_item_ids: validRefs,
      checked: false,
    });
  }

  return {
    confirmed_items: confirmedItems,
    unclear_items: unclearItems,
    definition_of_done: validDodItems,
    validation_warnings: validationWarnings,
  };
}
