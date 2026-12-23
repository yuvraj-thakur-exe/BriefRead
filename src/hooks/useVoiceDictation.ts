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
  const startSessionRef = useRef<() => void>(() => {});
  const wantListeningRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const consecutiveNetErrorsRef = useRef(0);
  const startRetriesRef = useRef(0);
  const baseTextRef = useRef('');
  const committedRef = useRef('');
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);

  useEffect(() => {
    onChangeRef.current = onChange;
    valueRef.current = value;
  }, [onChange, value]);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      clearRestartTimer();
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore teardown errors
      }
      recognitionRef.current = null;
    };
  }, [clearRestartTimer]);

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    clearRestartTimer();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Already stopped
      }
    }
    setIsListening(false);
    setInterimText('');
  }, [clearRestartTimer]);

  const startSession = useCallback(() => {
    if (!wantListeningRef.current) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      wantListeningRef.current = false;
      setIsSupported(false);
      setIsListening(false);
      setError('Google Voice Typing requires Chrome, Edge, or a browser with Web Speech support.');
      return;
    }

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang =
      lang || (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-IN');

    let hadTransientError = false;

    recognition.onresult = (event) => {
      if (!wantListeningRef.current || recognitionRef.current !== recognition) return;
      consecutiveNetErrorsRef.current = 0;
      startRetriesRef.current = 0;
      hadTransientError = false;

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
      if (!wantListeningRef.current || recognitionRef.current !== recognition) return;
      if (event.error === 'no-speech' || event.error === 'aborted') {
        hadTransientError = true;
        return;
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        wantListeningRef.current = false;
        setError('Microphone permission denied. Allow mic access in your browser address bar.');
        setIsListening(false);
        setInterimText('');
        return;
      }
      if (event.error === 'network' || event.error === 'audio-capture') {
        consecutiveNetErrorsRef.current += 1;
        hadTransientError = true;
        if (consecutiveNetErrorsRef.current >= 6) {
          wantListeningRef.current = false;
          setError(
            event.error === 'audio-capture'
              ? 'Microphone disconnected or busy. Check your audio input and try again.'
              : 'Google speech service unreachable. Check your internet connection.'
          );
          setIsListening(false);
          setInterimText('');
        }
        return;
      }
      wantListeningRef.current = false;
      setError(`Voice input error: ${event.error}`);
      setIsListening(false);
      setInterimText('');
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      setInterimText('');
      if (!wantListeningRef.current) {
        setIsListening(false);
        return;
      }
      // Browser Web Speech ends sessions after silence (~8-15s) even when continuous=true.
      // Rebase finalized text and seamlessly resume until the user explicitly stops.
      baseTextRef.current = valueRef.current;
      committedRef.current = '';
      clearRestartTimer();
      restartTimerRef.current = window.setTimeout(() => startSessionRef.current(), hadTransientError ? 550 : 220);
    };

    try {
      recognitionRef.current = recognition;
      recognition.start();
      startRetriesRef.current = 0;
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      startRetriesRef.current += 1;
      if (startRetriesRef.current >= 5) {
        wantListeningRef.current = false;
        setError('Could not start microphone. Please try again.');
        setIsListening(false);
        return;
      }
      clearRestartTimer();
      restartTimerRef.current = window.setTimeout(() => startSessionRef.current(), 450);
    }
  }, [clearRestartTimer, lang]);

  useEffect(() => {
    startSessionRef.current = startSession;
  }, [startSession]);

  const toggle = useCallback(() => {
    setError(null);
    if (isListening || wantListeningRef.current) {
      stop();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setIsSupported(false);
      setError('Google Voice Typing requires Chrome, Edge, or a browser with Web Speech support.');
      return;
    }

    wantListeningRef.current = true;
    consecutiveNetErrorsRef.current = 0;
    startRetriesRef.current = 0;
    baseTextRef.current = valueRef.current;
    committedRef.current = '';
    startSession();
  }, [isListening, startSession, stop]);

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
