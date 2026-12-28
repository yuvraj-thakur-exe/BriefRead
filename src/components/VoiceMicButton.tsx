'use client';

import { Mic, MicOff } from 'lucide-react';
import { useVoiceDictation } from '@/hooks/useVoiceDictation';

interface VoiceMicButtonProps {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  onStatusChange?: (message: string | null) => void;
  className?: string;
}

export function VoiceMicButton({
  value,
  onChange,
  disabled = false,
  size = 'md',
  onStatusChange,
  className = '',
}: VoiceMicButtonProps) {
  const { isSupported, isListening, error, toggle } = useVoiceDictation({
    value,
    onChange,
  });

  const handleClick = () => {
    toggle();
    if (!isSupported) {
      onStatusChange?.('Google voice typing works best in Chrome or Edge.');
    } else if (!isListening) {
      onStatusChange?.('Listening... speak naturally. Sentences auto-correct when complete.');
    } else {
      onStatusChange?.('Voice input stopped.');
    }
  };

  const dim = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
  const iconDim = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  const hasExplicitPosition = /\b(absolute|fixed|sticky|static)\b/.test(className);

  return (
    <div className={`${hasExplicitPosition ? '' : 'relative '}inline-flex items-center ${className}`.trim()}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleClick}
        aria-pressed={isListening}
        aria-label={isListening ? 'Stop voice dictation' : 'Start Google voice dictation'}
        title={
          error ??
          (isListening
            ? 'Listening — click to stop (auto-corrects completed sentences)'
            : 'Voice typing — auto-corrects grammar & punctuation after each sentence')
        }
        className={`inline-flex ${dim} items-center justify-center rounded-full border transition-colors disabled:opacity-40 ${
          isListening ? 'animate-pulse' : 'hover:bg-white/10'
        }`}
        style={{
          borderColor: isListening ? '#ef4444' : error ? '#f59e0b' : 'transparent',
          background: isListening ? 'rgba(239, 68, 68, 0.16)' : '#383838',
          color: isListening ? '#f87171' : '#d4d4d4',
        }}
      >
        {isListening ? (
          <MicOff className={iconDim} aria-hidden="true" />
        ) : (
          <Mic className={iconDim} aria-hidden="true" />
        )}
      </button>
      {error && (
        <span className="sr-only" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
