'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftCircle,
  ArrowRightCircle,
  ArrowUp,
  Code2,
  Eye,
  FileSearch,
  FolderOpen,
  GitBranch,
  Layers,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from 'lucide-react';

interface AnalyzingStudioViewProps {
  requestText: string;
  providerLabel: string;
  onCancel: () => void;
  onBackToStart: () => void;
  onOpenSettings?: () => void;
}

const WORKFLOW_TIPS = [
  {
    id: 'deep-check',
    title: 'Zero-Assumption Quote Verification',
    description:
      'Every confirmed requirement is deterministically matched against exact words in your client message before appearing as verified scope.',
    icon: ShieldCheck,
    accent: 'from-[#4285f4] via-[#34a853] to-[#fbbc05]',
  },
  {
    id: 'decision-gate',
    title: 'Resolve Conflicts Before Quoting',
    description:
      'Use the Decision Gate to handle contradicting statements, missing payment/delivery rules, and custom user-added requirements cleanly.',
    icon: GitBranch,
    accent: 'from-[#8ab4f8] via-[#a78bfa] to-[#34d399]',
  },
  {
    id: 'blueprint',
    title: 'Generate Editable Blueprint Packs',
    description:
      'Compile verified requirements and human decisions into 30-section implementation prompts, 11-file IDE packs, and Markdown/PDF briefs.',
    icon: Layers,
    accent: 'from-[#f97316] via-[#f59e0b] to-[#60a5fa]',
  },
];

const PIPELINE_STAGES = [
  'Running local deterministic pre-check',
  'Evaluating Decision 2 signals',
  'Extracting structured requirements',
  'Verifying verbatim source quotes',
  'Pruning Definition of Done & questions',
];

export function AnalyzingStudioView({
  requestText,
  providerLabel,
  onCancel,
  onBackToStart,
  onOpenSettings,
}: AnalyzingStudioViewProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [activeTipIndex, setActiveTipIndex] = useState(1);

  useEffect(() => {
    const t = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const carousel = window.setInterval(() => {
      setActiveTipIndex((idx) => (idx + 1) % WORKFLOW_TIPS.length);
    }, 4500);
    return () => window.clearInterval(carousel);
  }, []);

  const prevTip = () =>
    setActiveTipIndex((idx) => (idx - 1 + WORKFLOW_TIPS.length) % WORKFLOW_TIPS.length);
  const nextTip = () =>
    setActiveTipIndex((idx) => (idx + 1) % WORKFLOW_TIPS.length);

  const activeStageIndex = Math.min(
    PIPELINE_STAGES.length - 1,
    Math.floor(elapsedSeconds / 3)
  );

  const compactRequest =
    requestText.trim().length > 260
      ? `${requestText.trim().slice(0, 260)}...`
      : requestText.trim() || 'Client project request';

  const leftTip = WORKFLOW_TIPS[(activeTipIndex - 1 + WORKFLOW_TIPS.length) % WORKFLOW_TIPS.length]!;
  const centerTip = WORKFLOW_TIPS[activeTipIndex]!;
  const rightTip = WORKFLOW_TIPS[(activeTipIndex + 1) % WORKFLOW_TIPS.length]!;
  const LeftIcon = leftTip.icon;
  const CenterIcon = centerTip.icon;
  const RightIcon = rightTip.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden"
      style={{ background: '#141414', color: 'var(--color-ink)' }}
      role="region"
      aria-label="BriefReady live analysis workspace"
    >
      {/* Top Studio Header Bar (matches AI Studio split view) */}
      <header
        className="flex h-12 shrink-0 items-center justify-between border-b px-3 sm:px-4"
        style={{ borderColor: '#262626', background: '#141414' }}
      >
        <button
          type="button"
          onClick={() => {
            onCancel();
            onBackToStart();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-white/10"
          style={{ borderColor: '#383838', background: '#1f1f1f', color: '#e5e7eb' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to start
        </button>

        <div className="hidden items-center gap-2 truncate px-4 text-xs font-medium sm:flex" style={{ color: '#e5e7eb' }}>
          <span className="truncate">Untitled Brief · Analyzing</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled
            className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs opacity-50 sm:inline-flex"
            style={{ borderColor: '#303030', color: '#9ca3af' }}
          >
            <Share2 className="h-3 w-3" aria-hidden="true" />
            Share
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-white/10"
            style={{ borderColor: '#404040', background: '#262626', color: '#e5e7eb' }}
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Cancel
          </button>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Workspace settings"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors hover:bg-white/10"
              style={{ borderColor: '#303030', color: '#9ca3af' }}
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* LEFT PANEL: Request Trace & Live Pipeline Progress (~340px desktop) */}
        <aside
          className="flex w-full shrink-0 flex-col border-b md:w-[340px] md:border-b-0 md:border-r lg:w-[380px]"
          style={{ borderColor: '#262626', background: '#141414' }}
        >
          {/* Left Panel Header */}
          <div
            className="flex h-11 shrink-0 items-center justify-between border-b px-4"
            style={{ borderColor: '#222222' }}
          >
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: '#e5e7eb' }}>
              <Sparkles className="h-3.5 w-3.5" style={{ color: '#8ab4f8' }} aria-hidden="true" />
              <span>BriefReady Engine</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onCancel();
                onBackToStart();
              }}
              aria-label="Start new request"
              className="rounded p-1 hover:bg-white/10"
              style={{ color: '#9ca3af' }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Request & Status Feed */}
          <div className="flex-1 space-y-5 overflow-y-auto p-4">
            {/* User Request Bubble */}
            <div className="flex justify-end">
              <div
                className="max-w-[88%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs leading-relaxed"
                style={{ background: '#262626', color: '#e5e7eb' }}
              >
                {compactRequest}
              </div>
            </div>

            {/* Live Pipeline Execution Block (no anthropomorphic persona) */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[11px]" style={{ color: '#9ca3af' }}>
                <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: '#8ab4f8' }} aria-hidden="true" />
                <span>
                  {providerLabel} · Running for {elapsedSeconds}s
                </span>
              </div>

              <div
                className="space-y-2 rounded-2xl border p-3.5"
                style={{ borderColor: '#2a2a2a', background: '#1c1c1c' }}
              >
                <p className="text-xs font-medium" style={{ color: '#f3f4f6' }}>
                  Analyzing client request &amp; verifying evidence...
                </p>
                <ul className="space-y-1.5 pt-1">
                  {PIPELINE_STAGES.map((stage, idx) => {
                    const done = idx < activeStageIndex;
                    const active = idx === activeStageIndex;
                    return (
                      <li
                        key={stage}
                        className="flex items-center gap-2 text-[11px]"
                        style={{
                          color: done ? '#34d399' : active ? '#e5e7eb' : '#6b7280',
                        }}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${active ? 'animate-pulse' : ''}`}
                          style={{
                            background: done ? '#34d399' : active ? '#8ab4f8' : '#3f3f46',
                          }}
                          aria-hidden="true"
                        />
                        <span>{stage}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Composer Shell (disabled cleanly while analyzing) */}
          <div className="shrink-0 p-3">
            <div
              className="rounded-2xl border p-3"
              style={{ borderColor: '#303030', background: '#1e1e1e' }}
            >
              <p className="text-xs" style={{ color: '#6b7280' }}>
                Make changes, add follow-ups, or ask for clarification after analysis finishes...
              </p>
              <div className="mt-3 flex items-center justify-between">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border" style={{ borderColor: '#383838', color: '#6b7280' }}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="flex items-center gap-2">
                  <span className="rounded-full px-2 py-0.5 font-mono text-[10px]" style={{ background: '#2a2a2a', color: '#9ca3af' }}>
                    {providerLabel}
                  </span>
                  <button
                    type="button"
                    onClick={onCancel}
                    aria-label="Stop analysis"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full"
                    style={{ background: '#3f3f46', color: '#e5e7eb' }}
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  </button>
                  <span className="hidden h-7 w-7 items-center justify-center rounded-full sm:inline-flex" style={{ background: '#2a2a2a', color: '#52525b' }}>
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT PANEL: Preview Toolbar + Centered Waiting Carousel */}
        <section
          className="flex min-h-0 flex-1 flex-col"
          style={{ background: '#191919' }}
        >
          {/* Preview Toolbar */}
          <div
            className="flex h-11 shrink-0 items-center justify-between border-b px-3 sm:px-4"
            style={{ borderColor: '#262626', background: '#161616' }}
          >
            <div className="flex items-center gap-1 rounded-full border p-0.5" style={{ borderColor: '#303030', background: '#1e1e1e' }}>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
                style={{ background: '#2e2e2e', color: '#f3f4f6' }}
              >
                <Eye className="h-3 w-3" aria-hidden="true" />
                Preview
              </span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full" style={{ color: '#6b7280' }} aria-hidden="true">
                <FileSearch className="h-3 w-3" />
              </span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full" style={{ color: '#6b7280' }} aria-hidden="true">
                <FolderOpen className="h-3 w-3" />
              </span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full" style={{ color: '#6b7280' }} aria-hidden="true">
                <Code2 className="h-3 w-3" />
              </span>
            </div>

            <div className="hidden items-center gap-2 rounded-full border px-3 py-1 text-[11px] sm:flex" style={{ borderColor: '#2a2a2a', color: '#71717a' }}>
              <Monitor className="h-3 w-3" aria-hidden="true" />
              <span>Evidence Brief Workspace</span>
              <RefreshCw className="ml-2 h-3 w-3 animate-spin opacity-60" aria-hidden="true" />
            </div>

            <span className="rounded-full border px-2.5 py-1 text-[11px] opacity-50" style={{ borderColor: '#303030', color: '#9ca3af' }}>
              Edit
            </span>
          </div>

          {/* Centered AI-Studio Waiting Carousel */}
          <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-10">
            <div className="mb-8 text-center">
              <p className="text-xs font-medium" style={{ color: '#9ca3af' }}>
                Waiting for content
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl" style={{ color: '#f3f4f6' }}>
                Enjoy these tips while you wait
              </h2>
            </div>

            <div className="relative flex w-full max-w-4xl items-center justify-center gap-4">
              {/* Left Blurred Flanking Card */}
              <div
                className="hidden w-60 shrink-0 select-none flex-col items-center rounded-3xl border p-6 text-center opacity-25 blur-[1px] lg:flex"
                style={{ borderColor: '#2a2a2a', background: '#1e1e1e', minHeight: 280 }}
                aria-hidden="true"
              >
                <div className="mt-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#27272a]">
                  <LeftIcon className="h-8 w-8 text-[#8ab4f8]" />
                </div>
                <h3 className="mt-8 text-sm font-semibold" style={{ color: '#e5e7eb' }}>
                  {leftTip.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                  {leftTip.description}
                </p>
              </div>

              {/* Prev Button */}
              <button
                type="button"
                onClick={prevTip}
                aria-label="Previous workflow tip"
                className="z-10 shrink-0 rounded-full text-[#9ca3af] transition-colors hover:text-white"
              >
                <ArrowLeftCircle className="h-8 w-8" aria-hidden="true" />
              </button>

              {/* Center Active Card */}
              <div
                className="relative flex w-full max-w-xs shrink-0 flex-col items-center overflow-hidden rounded-3xl border p-7 text-center shadow-2xl transition-all duration-300 sm:w-72"
                style={{
                  borderColor: '#333333',
                  background: 'linear-gradient(180deg, #252525 0%, #1d1d1d 100%)',
                  minHeight: 310,
                }}
              >
                <div className={`mt-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br ${centerTip.accent} p-[1px] shadow-lg`}>
                  <div className="flex h-full w-full items-center justify-center rounded-3xl bg-[#1e1e1e]">
                    <CenterIcon className="h-9 w-9 text-[#e5e7eb]" aria-hidden="true" />
                  </div>
                </div>
                <h3 className="mt-9 text-sm font-semibold" style={{ color: '#f3f4f6' }}>
                  {centerTip.title}
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed" style={{ color: '#a1a1aa' }}>
                  {centerTip.description}
                </p>
              </div>

              {/* Next Button */}
              <button
                type="button"
                onClick={nextTip}
                aria-label="Next workflow tip"
                className="z-10 shrink-0 rounded-full text-[#9ca3af] transition-colors hover:text-white"
              >
                <ArrowRightCircle className="h-8 w-8" aria-hidden="true" />
              </button>

              {/* Right Blurred Flanking Card */}
              <div
                className="hidden w-60 shrink-0 select-none flex-col items-center rounded-3xl border p-6 text-center opacity-25 blur-[1px] lg:flex"
                style={{ borderColor: '#2a2a2a', background: '#1e1e1e', minHeight: 280 }}
                aria-hidden="true"
              >
                <div className="mt-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#27272a]">
                  <RightIcon className="h-8 w-8 text-[#fbbf24]" />
                </div>
                <h3 className="mt-8 text-sm font-semibold" style={{ color: '#e5e7eb' }}>
                  {rightTip.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                  {rightTip.description}
                </p>
              </div>
            </div>

            {/* Subtle Dot Indicators */}
            <div className="mt-6 flex items-center gap-2" aria-label="Tip slide indicators">
              {WORKFLOW_TIPS.map((tip, idx) => (
                <button
                  key={tip.id}
                  type="button"
                  onClick={() => setActiveTipIndex(idx)}
                  aria-label={`Show tip ${idx + 1}: ${tip.title}`}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: idx === activeTipIndex ? 20 : 6,
                    background: idx === activeTipIndex ? '#8ab4f8' : '#3f3f46',
                  }}
                />
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
