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
      return "'";
    case '\u201C':
    case '\u201D':
      return '"';
    default:
      return ch;
  }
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
