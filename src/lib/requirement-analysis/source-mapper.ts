import { normalizeWithOffsetMap } from '@/lib/domain/normalize';
import type { EvidenceSpan, RequirementStatus } from './types';

export interface OffsetMatchOptions {
  /** Select the Nth occurrence (0-indexed) when a phrase repeats inside the request. */
  occurrenceIndex?: number;
  /** Optional cursor offset to prefer the next match at or after this position. */
  afterOffset?: number;
}

/**
 * Finds all exact (or safe-normalized) occurrences of `quote` inside `originalRequest`,
 * returning accurate start/end character offsets in the original text.
 */
export function findAllQuoteOccurrences(
  originalRequest: string,
  quote: string
): Array<{ start: number; end: number; matchType: 'exact' | 'normalized' }> {
  const needleRaw = quote.trim();
  if (!needleRaw || !originalRequest) return [];

  const exactMatches: Array<{ start: number; end: number; matchType: 'exact' | 'normalized' }> = [];
  let searchFrom = 0;
  while (searchFrom <= originalRequest.length - needleRaw.length) {
    const idx = originalRequest.indexOf(needleRaw, searchFrom);
    if (idx === -1) break;
    exactMatches.push({ start: idx, end: idx + needleRaw.length, matchType: 'exact' });
    searchFrom = idx + Math.max(1, needleRaw.length);
  }
  if (exactMatches.length > 0) return exactMatches;

  const hay = normalizeWithOffsetMap(originalRequest);
  const needle = normalizeWithOffsetMap(needleRaw).normalized;
  if (!needle) return [];

  const normMatches: Array<{ start: number; end: number; matchType: 'exact' | 'normalized' }> = [];
  let normFrom = 0;
  while (normFrom <= hay.normalized.length - needle.length) {
    const idx = hay.normalized.indexOf(needle, normFrom);
    if (idx === -1) break;
    const start = hay.origStartIndices[idx] ?? 0;
    const end = hay.origEndIndices[idx + needle.length - 1] ?? originalRequest.length;
    if (end > start) {
      normMatches.push({ start, end, matchType: 'normalized' });
    }
    normFrom = idx + Math.max(1, needle.length);
  }
  return normMatches;
}

/**
 * Maps a single quotation to its exact character span in `originalRequest`,
 * accurately disambiguating repeated phrases using `occurrenceIndex` or `afterOffset`.
 */
export function mapQuoteToSpan(
  originalRequest: string,
  quote: string,
  options: OffsetMatchOptions = {}
): EvidenceSpan | null {
  const matches = findAllQuoteOccurrences(originalRequest, quote);
  if (matches.length === 0) return null;

  let chosenIndex = 0;
  if (typeof options.occurrenceIndex === 'number' && options.occurrenceIndex >= 0) {
    chosenIndex = Math.min(options.occurrenceIndex, matches.length - 1);
  } else if (typeof options.afterOffset === 'number' && options.afterOffset > 0) {
    const foundIdx = matches.findIndex((m) => m.start >= options.afterOffset!);
    chosenIndex = foundIdx >= 0 ? foundIdx : 0;
  }

  const chosen = matches[chosenIndex]!;
  return {
    quote: quote.trim(),
    start: chosen.start,
    end: chosen.end,
    verificationStatus: chosen.matchType === 'exact' ? 'verified_exact' : 'verified_normalized',
    occurrenceIndex: chosenIndex,
  };
}

export interface HighlightAnnotation {
  itemId: string;
  start: number;
  end: number;
  status: Extract<RequirementStatus, 'confirmed' | 'unclear'>;
}

export interface LayeredHighlightSegment {
  text: string;
  start: number;
  end: number;
  /** Empty for ordinary unannotated text; holds ALL overlapping item IDs when spans intersect. */
  itemIds: string[];
  /** Primary visual highlight status (unclear takes visual priority on overlap so risks are never hidden). */
  primaryStatus: 'plain' | 'confirmed' | 'unclear';
  hasOverlap: boolean;
}

/**
 * Builds non-destructive highlight segments from possibly overlapping evidence spans.
 * Preserves exact original text formatting, newlines, and every overlapping item ID.
 */
export function buildLayeredHighlightSegments(
  originalRequest: string,
  annotations: HighlightAnnotation[]
): LayeredHighlightSegment[] {
  if (!originalRequest) return [];
  const valid = annotations
    .filter((a) => a.end > a.start && a.start >= 0 && a.start < originalRequest.length)
    .map((a) => ({
      ...a,
      end: Math.min(a.end, originalRequest.length),
    }));

  if (valid.length === 0) {
    return [
      {
        text: originalRequest,
        start: 0,
        end: originalRequest.length,
        itemIds: [],
        primaryStatus: 'plain',
        hasOverlap: false,
      },
    ];
  }

  const boundarySet = new Set<number>([0, originalRequest.length]);
  for (const a of valid) {
    boundarySet.add(a.start);
    boundarySet.add(a.end);
  }
  const boundaries = Array.from(boundarySet).sort((x, y) => x - y);

  const segments: LayeredHighlightSegment[] = [];
  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const segStart = boundaries[i]!;
    const segEnd = boundaries[i + 1]!;
    if (segEnd <= segStart) continue;

    const covering = valid.filter((a) => a.start <= segStart && a.end >= segEnd);
    const itemIds = Array.from(new Set(covering.map((c) => c.itemId)));
    const hasUnclear = covering.some((c) => c.status === 'unclear');
    const hasConfirmed = covering.some((c) => c.status === 'confirmed');
    const primaryStatus: LayeredHighlightSegment['primaryStatus'] = hasUnclear
      ? 'unclear'
      : hasConfirmed
        ? 'confirmed'
        : 'plain';

    segments.push({
      text: originalRequest.slice(segStart, segEnd),
      start: segStart,
      end: segEnd,
      itemIds,
      primaryStatus,
      hasOverlap: itemIds.length > 1,
    });
  }

  return segments;
}
