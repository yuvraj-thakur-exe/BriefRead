'use client';

import { useRef, useState } from 'react';
import {
  Plus,
  ArrowUp,
  ArrowRight,
  Globe,
  Layout,
  Video,
  Palette,
  Smartphone,
  ShieldAlert,
  FileText,
  Image as ImageIcon,
  Mic,
  File as FileIcon,
  X,
  AlertTriangle,
  Split,
  Clock,
  FileCheck2,
  ChevronDown,
} from 'lucide-react';
import { VoiceMicButton } from '@/components/VoiceMicButton';
import { MAX_REQUEST_CHARS, type BriefResponse } from '@/lib/schemas/brief';
import type { LocalPrecheckResult } from '@/lib/domain/precheck';
import { SAMPLE_REQUESTS, type SampleRequest } from '@/lib/domain/samples';
import {
  ACCEPT_ATTRIBUTE,
  MAX_ATTACHMENTS,
  classifyFile,
  formatFileSize,
  validateClientFiles,
} from '@/lib/domain/attachments';

interface StudioComposerProps {
  value: string;
  onChange: (value: string) => void;
  attachments: File[];
  onAttachmentsChange: (files: File[]) => void;
  precheck: LocalPrecheckResult;
  selectedProvider: 'default' | 'gemini' | 'openrouter' | 'groq';
  onProviderChange: (p: 'default' | 'gemini' | 'openrouter' | 'groq') => void;
  isAnalyzing: boolean;
  onAnalyze: () => void;
  onOpenDecisionGate: () => void;
  onOpenSamples: () => void;
  onSelectSample: (sample: SampleRequest) => void;
  sessionHistory: BriefResponse[];
  onLoadHistoryItem: (brief: BriefResponse) => void;
}

const SAMPLE_ICON_MAP: Record<string, { icon: typeof Globe; accent: string; bg: string }> = {
  'vague-website': { icon: Globe, accent: '#81c995', bg: 'linear-gradient(135deg, #1b2e24 0%, #242424 100%)' },
  'detailed-website': { icon: Layout, accent: '#8ab4f8', bg: 'linear-gradient(135deg, #1b273b 0%, #242424 100%)' },
  'video-production': { icon: Video, accent: '#fdd663', bg: 'linear-gradient(135deg, #332917 0%, #242424 100%)' },
  'branding-package': { icon: Palette, accent: '#c58af9', bg: 'linear-gradient(135deg, #2d2038 0%, #242424 100%)' },
  'mobile-app': { icon: Smartphone, accent: '#78d9ec', bg: 'linear-gradient(135deg, #182e33 0%, #242424 100%)' },
  'prompt-injection': { icon: ShieldAlert, accent: '#f28b82', bg: 'linear-gradient(135deg, #331e1d 0%, #242424 100%)' },
};

function renderAttachmentIcon(file: File) {
  const classified = classifyFile(file.name, file.type);
  switch (classified?.category) {
    case 'image':
      return <ImageIcon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />;
    case 'audio':
      return <Mic className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />;
    case 'pdf':
    case 'docx':
    case 'text':
      return <FileText className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />;
    default:
      return <FileIcon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />;
  }
}

export function StudioComposer({
  value,
  onChange,
  attachments,
  onAttachmentsChange,
  precheck,
  selectedProvider,
  onProviderChange,
  isAnalyzing,
  onAnalyze,
  onOpenDecisionGate,
  onOpenSamples,
  onSelectSample,
  sessionHistory,
  onLoadHistoryItem,
}: StudioComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [galleryTab, setGalleryTab] = useState<'samples' | 'session'>('samples');

  const mergeFiles = (incoming: FileList | File[]) => {
    setFileError(null);
    const nextList = [...attachments];
    for (const file of Array.from(incoming)) {
      const duplicate = nextList.some(
        (existing) => existing.name === file.name && existing.size === file.size
      );
      if (!duplicate) nextList.push(file);
    }
    const err = validateClientFiles(nextList);
    if (err) {
      setFileError(`${err.fileName}: ${err.message}`);
      return;
    }
    onAttachmentsChange(nextList);
  };

  const canSubmit =
    !isAnalyzing && !precheck.is_too_long && (!precheck.is_empty || attachments.length > 0);

  return (
    <div className="mx-auto flex max-w-[1160px] flex-col items-center pt-10 lg:pt-[96px]">
      {/* Exact Google AI Studio Hero Mark (56x56, 30% radius) + 36px Regular Title */}
      <div
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-[30%]"
        style={{
          background: 'linear-gradient(135deg, #2b4c7e 0%, #1c5f50 100%)',
          boxShadow: '0 8px 24px rgb(0 0 0 / 35%)',
        }}
      >
        <FileCheck2 className="h-7 w-7 text-[#fcfcfc]" aria-hidden="true" />
      </div>

      <h1
        className="text-center text-2xl font-normal leading-tight tracking-[-0.72px] sm:text-[36px] sm:leading-[43.2px]"
        style={{ color: '#fcfcfc' }}
      >
        Scope your ideas with BriefReady
      </h1>
      <p className="mt-2 max-w-xl text-center text-xs sm:text-sm" style={{ color: '#8c8c8c' }}>
        Turn messy client messages into evidence-linked scope, client questions, locked baselines, and IDE-agent blueprints. Drafts stay <strong className="font-medium text-[#d4d4d4]">Transient · Not Stored</strong> in memory until you save.
      </p>

      {/* Exact AI Studio Composer Card (874px wide, 24px radius, #282828, specular top sheen) */}
      <section
        className="br-composer mt-8 w-full max-w-[874px] px-[10px] pb-[10px] pt-4"
        onDragOver={(e) => {
          e.preventDefault();
          if (!isAnalyzing) setDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
          setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!isAnalyzing && e.dataTransfer.files?.length) {
            mergeFiles(e.dataTransfer.files);
          }
        }}
        style={{
          outline: dragging ? '2px solid var(--color-primary)' : undefined,
        }}
      >
        <label htmlFor="studio-request-textarea" className="sr-only">
          Paste client project request
        </label>
        <textarea
          id="studio-request-textarea"
          name="studio_request_textarea"
          rows={2}
          value={value}
          disabled={isAnalyzing}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
              e.preventDefault();
              onAnalyze();
            }
          }}
          placeholder="Paste a client request, or drop a PDF, DOCX, text file, screenshot, or audio note"
          className="min-h-[50px] w-full resize-none bg-transparent px-2 text-[14px] leading-[21px] placeholder:text-[#8c8c8c] focus:outline-none disabled:opacity-60"
          style={{ color: '#d4d4d4' }}
        />

        {/* Attached File Chips */}
        {attachments.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2 px-2" aria-label="Attached files">
            {attachments.map((file, idx) => (
              <li
                key={`${file.name}-${file.size}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full py-1 pl-2.5 pr-1.5 text-xs"
                style={{
                  background: '#383838',
                  color: '#d4d4d4',
                }}
              >
                {renderAttachmentIcon(file)}
                <span className="max-w-[180px] truncate">{file.name}</span>
                <span className="font-mono text-[11px]" style={{ color: '#8c8c8c' }}>
                  {formatFileSize(file.size)}
                </span>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => onAttachmentsChange(attachments.filter((_, i) => i !== idx))}
                  aria-label={`Remove attachment ${file.name}`}
                  className="rounded-full p-0.5 hover:bg-white/10"
                  style={{ color: '#8c8c8c' }}
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {fileError && (
          <p className="mt-2 flex items-center gap-1.5 px-2 text-xs" style={{ color: 'var(--color-danger)' }} role="alert">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {fileError}
          </p>
        )}

        {voiceNotice && (
          <p className="mt-2 px-2 text-[11px]" style={{ color: '#9ca3af' }} aria-live="polite">
            {voiceNotice}
          </p>
        )}

        {/* Bottom Action Bar (18px gap below textarea) */}
        <div className="mt-[18px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <input
              id="studio-attachment-input"
              name="studio_attachment_input"
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPT_ATTRIBUTE}
              disabled={isAnalyzing || attachments.length >= MAX_ATTACHMENTS}
              onChange={(e) => {
                if (e.target.files?.length) mergeFiles(e.target.files);
                e.target.value = '';
              }}
              className="sr-only"
              aria-label="Attach client files"
            />
            <button
              type="button"
              disabled={isAnalyzing || attachments.length >= MAX_ATTACHMENTS}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-[#444444] disabled:opacity-40"
              style={{
                background: '#383838',
                color: '#d4d4d4',
              }}
              title="Attach PDF, DOCX, TXT, MD, CSV, JSON, PNG/JPG/WEBP, MP3/WAV/M4A (max 5 files, 10 MB each)"
              aria-label="Attach files"
            >
              <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>

            {!precheck.is_empty && (
              <span className="font-mono text-[11px]" style={{ color: '#8c8c8c' }}>
                {precheck.project_type_hint} · ambiguity {precheck.ambiguity_severity_hint}/5 ·{' '}
                {value.length.toLocaleString()}/{MAX_REQUEST_CHARS.toLocaleString()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Mode / Provider dropdown (transparent 32px pill) */}
            <div className="relative inline-flex items-center">
              <label htmlFor="composer-provider-select" className="sr-only">
                AI provider
              </label>
              <select
                id="composer-provider-select"
                name="composer_provider_select"
                value={selectedProvider}
                disabled={isAnalyzing}
                onChange={(e) =>
                  onProviderChange(
                    e.target.value as 'default' | 'gemini' | 'openrouter' | 'groq'
                  )
                }
                className="h-8 appearance-none rounded-[12px] bg-transparent pl-3 pr-7 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/5 focus:outline-none"
                style={{ color: '#9a9a9a' }}
              >
                <option value="default" style={{ background: '#282828', color: '#d4d4d4' }}>
                  Flash-Lite
                </option>
                <option value="gemini" style={{ background: '#282828', color: '#d4d4d4' }}>
                  Gemini + D2
                </option>
                <option value="openrouter" style={{ background: '#282828', color: '#d4d4d4' }}>
                  OpenRouter
                </option>
                <option value="groq" style={{ background: '#282828', color: '#d4d4d4' }}>
                  Groq
                </option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 h-3.5 w-3.5"
                style={{ color: '#9a9a9a' }}
                aria-hidden="true"
              />
            </div>

            {/* Secondary action matching "Surprise me" */}
            <button
              type="button"
              onClick={onOpenDecisionGate}
              className="inline-flex h-8 items-center gap-[5px] rounded-[12px] bg-transparent px-2.5 text-[14px] font-medium leading-[21px] tracking-[-0.084px] transition-colors hover:bg-white/5"
              style={{ color: '#9a9a9a' }}
              title="Open standalone gemini-decision-2 scorer"
            >
              <Split className="h-4 w-4" aria-hidden="true" />
              Decision Gate
            </button>

            {/* Google Web Speech Voice Typing (auto-corrects completed sentences) */}
            <VoiceMicButton
              value={value}
              onChange={onChange}
              disabled={isAnalyzing}
              size="md"
              onStatusChange={(msg) => {
                setVoiceNotice(msg);
                if (msg && msg !== 'Listening... speak naturally. Sentences auto-correct when complete.') {
                  window.setTimeout(() => setVoiceNotice(null), 2600);
                }
              }}
            />

            {/* Primary Submit Pill with visible accessible text label */}
            <button
              type="button"
              disabled={!canSubmit}
              onClick={onAnalyze}
              aria-label="Analyze Request"
              title="Analyze Request (Ctrl+Enter)"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors"
              style={{
                background: canSubmit ? '#f1f3f5' : '#343434',
                color: canSubmit ? '#141416' : 'rgba(255, 255, 255, 0.38)',
                cursor: canSubmit ? 'pointer' : 'not-allowed',
              }}
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isAnalyzing ? 'Analyzing...' : 'Analyze Request'}</span>
            </button>
          </div>
        </div>
      </section>

      <p className="mt-2.5 text-center text-[11px]" style={{ color: '#787e87' }}>
        Supported uploads: PDF, DOCX, TXT, MD, CSV, JSON, PNG/JPG/WEBP, MP3/WAV/M4A · max 5 files, 10&nbsp;MB each (20&nbsp;MB total) · Transient in-memory processing
      </p>

      {/* Suggestion Chip Pills (exact 38.6px single row, 8px 16px, #282828 + specular sheen) */}
      <div className="mt-6 flex w-full max-w-[1060px] flex-nowrap items-center justify-start gap-2 overflow-x-auto py-2 md:justify-center">
        {SAMPLE_REQUESTS.map((sample) => {
          const meta = SAMPLE_ICON_MAP[sample.id] ?? { icon: Globe, accent: '#8ab4f8', bg: '#242424' };
          const Icon = meta.icon;
          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              className="br-chip-sheen inline-flex h-[38.6px] shrink-0 items-center gap-2 whitespace-nowrap px-4 text-[14px] font-medium leading-5 text-white transition-colors"
              title={sample.description}
            >
              <Icon className="h-4 w-4 shrink-0" style={{ color: meta.accent }} aria-hidden="true" />
              {sample.label}
            </button>
          );
        })}
      </div>

      {/* Instant vague-term hint pill if user pasted text */}
      {!precheck.is_empty && precheck.matched_terms.length > 0 && (
        <div
          className="mt-2 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs"
          style={{
            borderColor: 'var(--color-unclear-border)',
            background: 'var(--color-unclear-soft)',
            color: 'var(--color-unclear)',
          }}
        >
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Local pre-check flagged: {precheck.matched_terms.map((t) => `"${t}"`).join(', ')}
        </div>
      )}

      {/* Exact Bottom Gallery Tray Card (1160px, #1f1f1f, 1px #262626, 24px radius) */}
      <section
        className="mt-[100px] w-full rounded-[24px] border p-3 pb-4"
        style={{
          background: '#1f1f1f',
          borderColor: '#262626',
        }}
      >
        <div className="mb-4 flex items-center justify-between px-1">
          {/* Segmented Tab Bar (37.6px track, 32px active #2a2a2a pill) */}
          <div
            className="inline-flex h-[37.6px] items-center rounded-full border p-[2px]"
            style={{ background: '#1f1f1f', borderColor: '#262626' }}
          >
            <button
              type="button"
              onClick={() => setGalleryTab('samples')}
              className="h-8 rounded-full px-3 text-[14px] font-medium leading-5 transition-colors"
              style={{
                background: galleryTab === 'samples' ? '#2a2a2a' : 'transparent',
                color: galleryTab === 'samples' ? '#d4d4d4' : '#8c8c8c',
              }}
            >
              Sample briefs
            </button>
            <button
              type="button"
              onClick={() => setGalleryTab('session')}
              className="h-8 rounded-full px-3 text-[14px] font-medium leading-5 transition-colors"
              style={{
                background: galleryTab === 'session' ? '#2a2a2a' : 'transparent',
                color: galleryTab === 'session' ? '#d4d4d4' : '#8c8c8c',
              }}
            >
              Session Drafts ({sessionHistory.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSamples}
            className="inline-flex h-8 items-center gap-1.5 rounded-[12px] px-3 text-[14px] font-medium transition-colors hover:bg-white/5"
            style={{ color: '#d4d4d4' }}
          >
            Browse all
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {galleryTab === 'samples' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_REQUESTS.slice(0, 4).map((sample) => {
              const meta = SAMPLE_ICON_MAP[sample.id] ?? { icon: Globe, accent: '#8ab4f8', bg: '#2a2a2a' };
              const Icon = meta.icon;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onSelectSample(sample)}
                  className="group flex flex-col gap-2 rounded-[20px] p-2 text-left transition-colors hover:bg-[#262626]"
                >
                  <div
                    className="flex h-[138px] w-full flex-col justify-between rounded-[14px] border p-4"
                    style={{
                      background: meta.bg,
                      borderColor: '#262626',
                    }}
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg"
                      style={{ background: 'rgba(0,0,0,0.28)' }}
                    >
                      <Icon className="h-4 w-4" style={{ color: meta.accent }} aria-hidden="true" />
                    </span>
                    <p className="line-clamp-2 font-mono text-[11px] leading-relaxed" style={{ color: '#c4c7c5' }}>
                      &ldquo;{sample.text}&rdquo;
                    </p>
                  </div>
                  <div className="px-1">
                    <p className="text-[14px] font-normal leading-[21px]" style={{ color: '#d4d4d4' }}>
                      {sample.label}
                    </p>
                    <p className="line-clamp-1 text-[12px] leading-[18px]" style={{ color: '#8c8c8c' }}>
                      {sample.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : sessionHistory.length === 0 ? (
          <p className="py-10 text-center text-[13px]" style={{ color: '#8c8c8c' }}>
            No extracted briefs in this session yet. Analyze a request above to view it here.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {sessionHistory.map((item) => (
              <button
                key={item.request_id}
                type="button"
                onClick={() => onLoadHistoryItem(item)}
                className="flex flex-col gap-2 rounded-[20px] p-2 text-left transition-colors hover:bg-[#262626]"
              >
                <div
                  className="flex h-[138px] w-full flex-col justify-between rounded-[14px] border p-4"
                  style={{ background: '#2a2a2a', borderColor: '#262626' }}
                >
                  <div className="flex items-center justify-between font-mono text-[10px]" style={{ color: '#8c8c8c' }}>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {item.decision_gate.project_type}
                    </span>
                    <span>{item.request_id}</span>
                  </div>
                  <p className="line-clamp-3 font-mono text-[11px]" style={{ color: '#d4d4d4' }}>
                    {item.original_request}
                  </p>
                </div>
                <div className="px-1">
                  <p className="text-[14px] font-normal" style={{ color: '#d4d4d4' }}>
                    {item.confirmed_items.length} confirmed
                  </p>
                  <p className="text-[12px]" style={{ color: '#8c8c8c' }}>
                    {item.missing_decisions.length} To be confirmed
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
