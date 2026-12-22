'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { mergeDictationText, polishCompletedSentence } from '@/lib/domain/voice-polish';

interface SpeechRecognitionResultAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionResultAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike | undefined;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface UseVoiceDictationOptions {
  /** Current text inside the controlled input/textarea. */
  value: string;
  /** Controlled setter receiving the cleanly updated text. */
  onChange: (nextValue: string) => void;
  /** Optional BCP-47 speech language (defaults to browser language or en-IN). */
  lang?: string;
}

export function useVoiceDictation({ value, onChange, lang }: UseVoiceDictationOptions) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(() =>
    typeof window === 'undefined' ? true : Boolean(getSpeechRecognitionCtor())
  );

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = useRef('');
  const committedRef = useRef('');
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);

  useEffect(() => {
    onChangeRef.current = onChange;
    valueRef.current = value;
  }, [onChange, value]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore teardown errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Already stopped
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const toggle = useCallback(() => {
    setError(null);
    if (isListening) {
      stop();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setIsSupported(false);
      setError('Google Voice Typing requires Chrome, Edge, or a browser with Web Speech support.');
      return;
    }

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang =
      lang || (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US');

    baseTextRef.current = valueRef.current;
    committedRef.current = '';

    recognition.onresult = (event) => {
      let interimChunk = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript ?? '';
        if (!transcript) continue;
        if (result?.isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interimChunk += transcript;
        }
      }

      if (finalChunk.trim()) {
        // Automatically polish & auto-correct the completed sentence!
        const polishedSentence = polishCompletedSentence(finalChunk);
        committedRef.current = mergeDictationText(committedRef.current, polishedSentence);
      }

      setInterimText(interimChunk.trim());
      const merged = mergeDictationText(
        baseTextRef.current,
        committedRef.current,
        interimChunk
      );
      onChangeRef.current(merged);
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone permission denied. Allow mic access in your browser address bar.');
      } else if (event.error === 'network') {
        setError('Google speech service unreachable. Check your internet connection.');
      } else {
        setError(`Voice input error: ${event.error}`);
      }
      setIsListening(false);
      setInterimText('');
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      recognitionRef.current = null;
    };

    try {
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setError('Could not start microphone. Please try again.');
      setIsListening(false);
    }
  }, [isListening, lang, stop]);

  return {
    isSupported,
    isListening,
    interimText,
    error,
    toggle,
    stop,
    clearError: () => setError(null),
  };
}
