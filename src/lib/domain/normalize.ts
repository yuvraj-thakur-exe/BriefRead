export interface NormalizedWithMap {
  normalized: string;
  /** Maps each index in `normalized` back to its starting index in `original`. */
  origStartIndices: number[];
  /** Maps each index in `normalized` back to its exclusive ending index in `original`. */
  origEndIndices: number[];
}

/**
 * Normalizes text safely for deterministic quote comparison and cache keys:
 * - Collapses all contiguous whitespace (spaces, tabs, newlines, NBSP) to a single ASCII space.
 * - Normalizes curly quotes/apostrophes only to straight equivalents so copy-pasted text matches cleanly.
 * - Lowercases text.
 * - Does NOT strip words or meaningful punctuation.
 * - Tracks exact character indices back into `original` so UI highlights stay verbatim.
 */
export function normalizeWithOffsetMap(original: string): NormalizedWithMap {
  const chars: string[] = [];
  const origStartIndices: number[] = [];
  const origEndIndices: number[] = [];
  let inWhitespace = true; // trim leading whitespace

  for (let i = 0; i < original.length; i += 1) {
    const ch = original[i] ?? '';
    const isSpace = /\s/.test(ch);

    if (isSpace) {
      if (!inWhitespace) {
        chars.push(' ');
        origStartIndices.push(i);
        origEndIndices.push(i + 1);
        inWhitespace = true;
      } else if (origEndIndices.length > 0 && chars[chars.length - 1] === ' ') {
        origEndIndices[origEndIndices.length - 1] = i + 1;
      }
      continue;
    }

    inWhitespace = false;
    const mapped = mapSafeChar(ch).toLowerCase();
    for (const m of mapped) {
      chars.push(m);
      origStartIndices.push(i);
      origEndIndices.push(i + 1);
    }
  }

  // Trim trailing whitespace entry if present
  if (chars.length > 0 && chars[chars.length - 1] === ' ') {
    chars.pop();
    origStartIndices.pop();
    origEndIndices.pop();
  }

  return {
    normalized: chars.join(''),
    origStartIndices,
    origEndIndices,
  };
}

function mapSafeChar(ch: string): string {
  switch (ch) {
    case '\u2018':
    case '\u2019':
    case '\u201A':
    case '\u2039':
    case '\u203A':
      return "'";
    case '\u201C':
    case '\u201D':
    case '\u201E':
    case '\u00AB':
    case '\u00BB':
      return '"';
    case '\u2013':
    case '\u2014':
      return '-';
    default:
      return ch;
  }
}

/**
 * Converts Indic/Arabic-Indic/Fullwidth digits to ASCII digits for safe numeric comparison
 * without altering original text offsets in quote matching.
 */
export function normalizeUnicodeDigits(input: string): string {
  return input.replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\uFF10-\uFF19]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
    if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
    if (code >= 0x0966 && code <= 0x096f) return String(code - 0x0966);
    if (code >= 0xff10 && code <= 0xff19) return String(code - 0xff10);
    return ch;
  });
}

/**
 * Multilingual word/token counter using Intl.Segmenter when CJK/non-spaced scripts
 * appear, while keeping exact space-separated word counts for standard Latin/Indic prose.
 */
export function countSemanticWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  const hasUnspacedScript = /[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F]/.test(trimmed);
  if (!hasUnspacedScript) {
    return trimmed.split(/\s+/).filter(Boolean).length;
  }

  try {
    const IntlWithSegmenter = Intl as typeof Intl & {
      Segmenter?: new (
        locales?: string | string[],
        options?: { granularity?: 'grapheme' | 'word' | 'sentence' }
      ) => { segment: (input: string) => Iterable<{ isWordLike?: boolean }> };
    };
    if (typeof IntlWithSegmenter.Segmenter === 'function') {
      const seg = new IntlWithSegmenter.Segmenter(undefined, { granularity: 'word' });
      let count = 0;
      for (const part of seg.segment(trimmed)) {
        if (part.isWordLike) count += 1;
      }
      if (count > 0) return count;
    }
  } catch {
    // Fall back safely to regex word tokens
  }

  const tokens = trimmed.match(/[\p{L}\p{N}_]+/gu);
  return tokens ? tokens.length : trimmed.split(/\s+/).filter(Boolean).length;
}

export function normalizeText(text: string): string {
  return normalizeWithOffsetMap(text).normalized;
}

/**
 * Pure Web Crypto SHA-256 helper safe in browsers and Node.js 20+.
 */
export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface CacheKeyParts {
  originalRequest: string;
  schemaVersion: string;
  promptVersion: string;
  provider: string;
  model: string;
  projectContext?: string | null;
}

export async function computeCacheKey(parts: CacheKeyParts): Promise<string> {
  const payload = JSON.stringify({
    request: normalizeText(parts.originalRequest),
    schemaVersion: parts.schemaVersion,
    promptVersion: parts.promptVersion,
    provider: parts.provider,
    model: parts.model,
    projectContext: parts.projectContext ? normalizeText(parts.projectContext) : '',
  });
  return sha256Hex(payload);
}
