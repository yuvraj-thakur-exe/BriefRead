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

  it('preserves multilingual terminal punctuation like Devanagari purna viram and CJK stops', () => {
    expect(polishCompletedSentence('हमें अपने क्लिनिक के लिए वेबसाइट चाहिए।')).toBe(
      'हमें अपने क्लिनिक के लिए वेबसाइट चाहिए।'
    );
    expect(polishCompletedSentence('歯科クリニックのサイトを作りたいです？')).toBe(
      '歯科クリニックのサイトを作りたいです？'
    );
  });
});

describe('bindSpeechInput continuous listening recovery', () => {
  it('stays active across multiple no-speech pauses and restarts automatically until manually stopped', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const vm = await import('node:vm');

    const instances: Array<{
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onresult: ((e: unknown) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    }> = [];

    class FakeRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      onresult = null;
      onerror = null;
      onend = null;
      constructor() {
        instances.push(this);
      }
      start() {}
      stop() {}
    }

    const inputEl = {
      value: '',
      maxLength: 5000,
      selectionStart: 0,
      selectionEnd: 0,
      isConnected: true,
      listeners: new Map<string, Array<(e: unknown) => void>>(),
      addEventListener(type: string, fn: (e: unknown) => void) {
        const list = this.listeners.get(type) ?? [];
        list.push(fn);
        this.listeners.set(type, list);
      },
      removeEventListener(type: string, fn: (e: unknown) => void) {
        const list = this.listeners.get(type) ?? [];
        this.listeners.set(type, list.filter((x) => x !== fn));
      },
      dispatchEvent(ev: { type: string; isTrusted?: boolean }) {
        for (const fn of this.listeners.get(ev.type) ?? []) fn(ev);
      },
      setSelectionRange(s: number, e: number) {
        this.selectionStart = s;
        this.selectionEnd = e;
      },
      focus() {},
      dataset: {},
    };

    const buttonEl = {
      innerHTML: '<svg></svg>',
      title: 'Voice input',
      dataset: {} as Record<string, string>,
      classes: new Set<string>(),
      classList: {
        add(c: string) {
          buttonEl.classes.add(c);
        },
        remove(c: string) {
          buttonEl.classes.delete(c);
        },
      },
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        this.attrs[k] = v;
      },
      insertAdjacentElement() {},
      nextElementSibling: null,
      onclick: null as (() => void) | null,
    };

    const notifications: string[] = [];
    const ctx: Record<string, unknown> = {
      window: { SpeechRecognition: FakeRecognition, isSecureContext: true },
      navigator: { language: 'hi-IN' },
      document: {
        activeElement: inputEl,
        documentElement: { lang: 'en' },
        createElement: () => ({
          className: '',
          hidden: false,
          innerHTML: '',
          classList: { contains: () => false },
          setAttribute() {},
          isConnected: false,
        }),
        addEventListener() {},
      },
      localStorage: { getItem: () => null, setItem() {} },
      setTimeout,
      clearTimeout,
      Event: class FakeEvent {
        type: string;
        isTrusted = false;
        constructor(type: string) {
          this.type = type;
        }
      },
      $: () => null,
      state: { text: '' },
      samples: [],
    };
    vm.createContext(ctx);
    const code = fs.readFileSync(path.resolve('studio-frontend/reference-ui.js'), 'utf8');
    vm.runInContext(code, ctx);

    const bindFn = ctx.bindSpeechInput as (b: typeof buttonEl, i: typeof inputEl, n: (m: string) => void) => void;
    bindFn(buttonEl, inputEl, (msg) => notifications.push(msg));

    buttonEl.onclick?.();
    expect(instances).toHaveLength(1);
    expect(instances[0]?.lang).toBe('hi-IN');
    expect(buttonEl.classes.has('listening')).toBe(true);

    // Simulate 6 consecutive no-speech pauses + browser onend timeouts (previously stopped at 5!)
    for (let i = 0; i < 6; i += 1) {
      const current = instances[instances.length - 1]!;
      current.onerror?.({ error: 'no-speech' });
      current.onend?.();
      await new Promise((r) => setTimeout(r, 650));
    }

    expect(buttonEl.classes.has('listening')).toBe(true);
    expect(instances.length).toBeGreaterThanOrEqual(7);
    expect(notifications).toHaveLength(0);

    // Spoken transcript after pause + manual stop
    const active = instances[instances.length - 1]!;
    active.onresult?.({
      results: [{ isFinal: true, 0: { transcript: 'वेबसाइट बनानी है' } }],
    });
    expect(inputEl.value).toContain('वेबसाइट बनानी है');

    buttonEl.onclick?.();
    expect(buttonEl.classes.has('listening')).toBe(false);
  });
});
