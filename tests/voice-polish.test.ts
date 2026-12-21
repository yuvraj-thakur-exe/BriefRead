import { describe, expect, it } from 'vitest';
import { mergeDictationText, polishCompletedSentence } from '@/lib/domain/voice-polish';

describe('voice-polish (auto-correction after sentence completion)', () => {
  it('capitalizes sentence start, fixes contractions, removes duplicates, and adds trailing period', () => {
    expect(
      polishCompletedSentence('i dont want the the website to crash and im sure we cant miss launch')
    ).toBe("I don't want the website to crash and I'm sure we can't miss launch.");
  });

  it('converts spoken punctuation phrases and cleans spacing', () => {
    expect(
      polishCompletedSentence(
        'build a 5 page website comma add contact form question mark new line thank you full stop'
      )
    ).toBe('Build a 5 page website, add contact form?\nThank you.');
  });

  it('preserves numbers, currencies, and existing terminal punctuation', () => {
    expect(polishCompletedSentence('budget is 50000 inr with 20 reels!')).toBe(
      'Budget is 50000 inr with 20 reels!'
    );
  });

  it('merges prefix, finalized sentence, and live interim speech cleanly', () => {
    expect(mergeDictationText('Existing brief.', 'Add GST invoice.', 'and dark mode')).toBe(
      'Existing brief. Add GST invoice. and dark mode'
    );
    expect(mergeDictationText('', 'Hello world.', '')).toBe('Hello world.');
    expect(mergeDictationText('Hello', ', world.', '')).toBe('Hello, world.');
  });
});
