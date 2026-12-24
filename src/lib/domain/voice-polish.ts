/**
 * Deterministic voice-transcript cleaner and sentence auto-corrector.
 * Runs automatically when a spoken sentence completes (SpeechRecognition isFinal)
 * so text types cleanly without inventing facts, numbers, or brand names.
 */

const SPOKEN_PUNCTUATION_RULES: Array<[RegExp, string]> = [
  [/\b(?:new paragraph|next paragraph)\b/gi, '\n\n'],
  [/\b(?:new line|next line)\b/gi, '\n'],
  [/\b(?:question mark)\b/gi, '?'],
  [/\b(?:exclamation mark|exclamation point)\b/gi, '!'],
  [/\b(?:full stop|period)\b/gi, '.'],
  [/\bsemicolon\b/gi, ';'],
  [/\bcolon\b/gi, ':'],
  [/\bcomma\b/gi, ','],
];

const CONTRACTION_MAP: Record<string, string> = {
  im: "I'm",
  ive: "I've",
  id: "I'd",
  dont: "don't",
  cant: "can't",
  wont: "won't",
  doesnt: "doesn't",
  didnt: "didn't",
  isnt: "isn't",
  arent: "aren't",
  wasnt: "wasn't",
  werent: "weren't",
  hasnt: "hasn't",
  havent: "haven't",
  hadnt: "hadn't",
  wouldnt: "wouldn't",
  couldnt: "couldn't",
  shouldnt: "shouldn't",
  youre: "you're",
  youve: "you've",
  theyre: "they're",
  theyve: "they've",
  weve: "we've",
  thats: "that's",
  theres: "there's",
  whats: "what's",
  whos: "who's",
  lets: "let's",
};

const SPOKEN_FILLER_DUPLICATE_RE = /\b([a-zA-Z']+)\s+\1\b/gi;

export function polishCompletedSentence(raw: string, ensureTrailingPeriod = true): string {
  let text = raw.trim();
  if (!text) return '';

  // 1. Replace explicit spoken punctuation commands.
  for (const [pattern, replacement] of SPOKEN_PUNCTUATION_RULES) {
    text = text.replace(pattern, replacement);
  }

  // 2. Collapse repeated spaces while preserving intentional newlines.
  text = text
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n');

  // 3. Remove accidental immediate duplicate words ("the the" -> "the").
  text = text.replace(SPOKEN_FILLER_DUPLICATE_RE, '$1');

  // 4. Fix unambiguous lowercase standalone "i" and common contractions.
  text = text.replace(/\bi\b/g, 'I');
  text = text.replace(/\b([a-zA-Z]+)\b/g, (word) => {
    const key = word.toLowerCase();
    const mapped = CONTRACTION_MAP[key];
    if (!mapped) return word;
    if (word === word.toUpperCase() && word.length > 1) return mapped.toUpperCase();
    if (word[0] === word[0]?.toUpperCase() && !mapped.startsWith('I')) {
      return mapped.charAt(0).toUpperCase() + mapped.slice(1);
    }
    return mapped;
  });

  // 5. Fix spacing before/after punctuation.
  text = text
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,.;:!?])(?=[A-Za-z0-9])/g, '$1 ')
    .replace(/([.!?]){2,}/g, '$1');

  // 6. Capitalize sentence starts (beginning, after . ! ?, or after newline).
  text = text.replace(/(^|[.!?]\s+|\n+)([a-z])/g, (_, prefix: string, ch: string) => {
    return `${prefix}${ch.toUpperCase()}`;
  });

  text = text.trim();

  // 7. Add a trailing period when a completed sentence lacks terminal punctuation.
  if (ensureTrailingPeriod && text.length > 0 && !/[.!?:\n;।॥。？！؟]$/.test(text)) {
    text = `${text}.`;
  }

  return text;
}

/**
 * Joins an existing input prefix, newly finalized text, and live interim speech
 * with clean single-space separation and no duplicate joins.
 */
export function mergeDictationText(
  prefix: string,
  finalSegment: string,
  interimSegment = ''
): string {
  const parts: string[] = [];
  const trimmedPrefix = prefix.trimEnd();
  if (trimmedPrefix) parts.push(trimmedPrefix);

  const trimmedFinal = finalSegment.trim();
  if (trimmedFinal) parts.push(trimmedFinal);

  const trimmedInterim = interimSegment.trim();
  if (trimmedInterim) parts.push(trimmedInterim);

  if (parts.length === 0) return '';

  return parts.reduce((acc, part) => {
    if (!acc) return part;
    if (acc.endsWith('\n') || part.startsWith('\n')) return `${acc}${part}`;
    if (/^[,.;:!?]/.test(part)) return `${acc}${part}`;
    return `${acc} ${part}`;
  }, '');
}
