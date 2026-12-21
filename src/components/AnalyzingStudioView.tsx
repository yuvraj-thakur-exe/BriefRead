'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileJson,
  FileText,
  FolderOpen,
  GitBranch,
  History,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Monitor,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Share2,
  Smartphone,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  generateBriefMarkdown,
  generateClientQuestionsMessage,
} from '@/lib/domain/export';
import type { BriefResponse } from '@/lib/schemas/brief';

type WorkspaceTab = 'preview' | 'analytics' | 'files' | 'code';
type PreviewDevice = 'desktop' | 'mobile';
type ModelTier = 'Max' | 'Pro' | 'Flash';

interface ThreadMessage {
  id: string;
  role: 'user' | 'engine';
  content: string;
  meta?: string;
  feedback?: 'up' | 'down' | null;
}

interface VirtualFile {
  path: string;
  language: 'markdown' | 'json' | 'text';
  content: string;
}

interface AnalyzingStudioViewProps {
  requestText: string;
  providerLabel: string;
  isAnalyzing?: boolean;
  brief?: BriefResponse | null;
  errorMessage?: string | null;
  onCancel: () => void;
  onBackToStart: () => void;
  onOpenSettings?: () => void;
  onOpenFullBrief?: () => void;
  onRemix?: (text: string) => void;
  onSubmitFollowup?: (message: string, modelTier: ModelTier) => void;
}

const TIPS_CAROUSEL = [
  {
    id: 'quote-verification',
    category: 'Evidence Engine',
    title: 'Zero-assumption quote checks',
    description:
      'Every confirmed item is deterministically verified against exact quotes from your client brief so unstated assumptions never slip into scope.',
    iconType: 'shield' as const,
  },
  {
    id: 'deep-research',
    category: 'Research',
    title: 'Run deep research',
    description:
      'Investigate competitors, stack trade-offs, and technical feasibility with PII automatically stripped before querying external sources.',
    iconType: 'sparkle' as const,
  },
  {
    id: 'decision-gate',
    category: 'Governance',
    title: 'Resolve conflicts in Decision Gate',
    description:
      'Turn contradictions, missing payment or delivery choices, and vague adjectives into explicit human-approved decisions with full audit history.',
    iconType: 'layers' as const,
  },
  {
    id: 'prompt-blueprint',
    category: 'Blueprint',
    title: 'Compile 30-section blueprints',
    description:
      'Generate structured, validated implementation prompts and 17-file IDE starter packs (README, MEMORY, AGENTS, DECISIONS, TASKS, TESTING) tied strictly to approved requirements.',
    iconType: 'sparkle' as const,
  },
  {
    id: 'change-order',
    category: 'Scope Guard',
    title: 'Lock baselines & catch scope creep',
    description:
      'Compare later client messages against your locked baseline to surface added deliverables and quantity deltas with zero invented pricing.',
    iconType: 'shield' as const,
  },
  {
    id: 'universal-modes',
    category: 'Universal V2',
    title: 'Scope multi-service packages',
    description:
      'Split mixed requests across video editing, YouTube thumbnails, graphic design, branding, and web development with tailored checklists.',
    iconType: 'layers' as const,
  },
];

const PIPELINE_STAGES = [
  'Running local deterministic pre-check',
  'Evaluating Decision 2 signals',
  'Extracting structured requirements',
  'Verifying verbatim source quotes',
  'Pruning Definition of Done & questions',
];

function RainbowSparkleSvg({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="br-rainbow-sparkle" x1="10" y1="54" x2="54" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="40%" stopColor="#22c55e" />
          <stop offset="72%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>
      <path
        d="M32 6C34 21 43 30 58 32C43 34 34 43 32 58C30 43 21 34 6 32C21 30 30 21 32 6Z"
        stroke="url(#br-rainbow-sparkle)"
        strokeWidth="3"
        strokeLinejoin="round"
        fill="url(#br-rainbow-sparkle)"
        fillOpacity="0.16"
      />
    </svg>
  );
}

function RainbowLayersSvg({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="br-rainbow-layers" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a855f7" />
          <stop offset="38%" stopColor="#3b82f6" />
          <stop offset="70%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        rx="8"
        transform="rotate(-8 32 32)"
        stroke="url(#br-rainbow-layers)"
        strokeWidth="3"
        fill="url(#br-rainbow-layers)"
        fillOpacity="0.12"
      />
      <rect
        x="20"
        y="20"
        width="24"
        height="24"
        rx="5"
        transform="rotate(6 32 32)"
        stroke="url(#br-rainbow-layers)"
        strokeWidth="2.5"
      />
    </svg>
  );
}

function RainbowShieldSvg({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="br-rainbow-shield" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="45%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <path
        d="M32 8L50 15V31C50 43.2 42.3 51.8 32 56C21.7 51.8 14 43.2 14 31V15L32 8Z"
        stroke="url(#br-rainbow-shield)"
        strokeWidth="3"
        strokeLinejoin="round"
        fill="url(#br-rainbow-shield)"
        fillOpacity="0.14"
      />
      <path
        d="M24 32L29.5 37.5L41 26"
        stroke="url(#br-rainbow-shield)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TipCardIcon({ iconType, className }: { iconType: 'sparkle' | 'layers' | 'shield'; className?: string }) {
  if (iconType === 'shield') return <RainbowShieldSvg className={className} />;
  if (iconType === 'layers') return <RainbowLayersSvg className={className} />;
  return <RainbowSparkleSvg className={className} />;
}

function HighlightedCode({ content, language }: { content: string; language: VirtualFile['language'] }) {
  const lines = content.split('\n');
  return (
    <pre className="overflow-auto p-4 font-mono text-xs leading-relaxed">
      {lines.map((line, i) => {
        let color = '#e5e7eb';
        if (language === 'markdown') {
          if (line.startsWith('#')) color = '#8ab4f8';
          else if (line.startsWith('- ') || line.startsWith('* ')) color = '#cbd5e1';
          else if (line.startsWith('>')) color = '#9ca3af';
        } else if (language === 'json') {
          if (/^\s*"[^"]+"\s*:/.test(line)) {
            const parts = line.match(/^(\s*)("[^"]+")(\s*:\s*)(.*)$/);
            if (parts) {
              return (
                <div key={i} className="flex gap-4 hover:bg-white/[0.03]">
                  <span className="w-8 shrink-0 select-none text-right text-[#52525b] tabular-nums">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre-wrap break-words">
                    {parts[1]}
                    <span style={{ color: '#93c5fd' }}>{parts[2]}</span>
                    <span style={{ color: '#9ca3af' }}>{parts[3]}</span>
                    <span
                      style={{
                        color: /^"/.test(parts[4] ?? '')
                          ? '#86efac'
                          : /\b(true|false|null)\b/.test(parts[4] ?? '')
                            ? '#fbbf24'
                            : /\d/.test(parts[4] ?? '')
                              ? '#f9a8d4'
                              : '#e5e7eb',
                      }}
                    >
                      {parts[4]}
                    </span>
                  </span>
                </div>
              );
            }
          }
        }
        return (
          <div key={i} className="flex gap-4 hover:bg-white/[0.03]">
            <span className="w-8 shrink-0 select-none text-right text-[#52525b] tabular-nums">
              {i + 1}
            </span>
            <span className="whitespace-pre-wrap break-words" style={{ color }}>
              {line || ' '}
            </span>
          </div>
        );
      })}
    </pre>
  );
}

export function AnalyzingStudioView({
  requestText,
  providerLabel,
  isAnalyzing = true,
  brief = null,
  errorMessage = null,
  onCancel,
  onBackToStart,
  onOpenSettings,
  onOpenFullBrief,
  onRemix,
  onSubmitFollowup,
}: AnalyzingStudioViewProps) {
  const [projectTitle, setProjectTitle] = useState('Untitled');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('preview');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshPulse, setRefreshPulse] = useState(false);
  const [settingsPopoverOpen, setSettingsPopoverOpen] = useState(false);
  const [copiedState, setCopiedState] = useState<'none' | 'share' | 'code'>('none');
  const [modelTier, setModelTier] = useState<ModelTier>('Max');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [activeTipIndex, setActiveTipIndex] = useState(1);
  const [selectedFilePath, setSelectedFilePath] = useState('brief-summary.md');

  const attachInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const initialThread = useMemo<ThreadMessage[]>(() => {
    const cleanReq = requestText.trim();
    const list: ThreadMessage[] = [
      {
        id: 'msg_init_user',
        role: 'user',
        content: cleanReq || 'hi',
      },
    ];
    if (brief) {
      const confirmed = brief.confirmed_items.filter((i) => !i.dismissed).length;
      const unclear = brief.unclear_items.filter((i) => !i.dismissed).length;
      const missing = brief.missing_decisions.filter((i) => !i.dismissed).length;
      const secs = Math.max(1, Math.round((brief.provider_metadata.duration_ms ?? 1000) / 1000));
      const readinessLabel =
        missing === 0 && unclear === 0 ? 'Ready to quote' : `Needs clarification (${missing} missing)`;
      list.push({
        id: 'msg_init_engine',
        role: 'engine',
        meta: `${brief.provider_metadata.provider} • Ran for ${secs}s`,
        content: `Extracted ${confirmed} confirmed requirement(s), ${unclear} unclear term(s), and ${missing} missing decision(s). Quote Readiness: ${readinessLabel}. Inspect Preview, Analytics, Files, or Code on the right.`,
        feedback: null,
      });
    } else if (errorMessage) {
      list.push({
        id: 'msg_init_err',
        role: 'engine',
        meta: `${providerLabel} • Failed`,
        content: errorMessage,
        feedback: null,
      });
    }
    return list;
  }, [brief, errorMessage, providerLabel, requestText]);

  const [extraMessages, setExtraMessages] = useState<ThreadMessage[]>([]);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, 'up' | 'down' | null>>({});
  const [isFollowupThinking, setIsFollowupThinking] = useState(false);

  const messages = useMemo(
    () =>
      [...initialThread, ...extraMessages].map((m) => ({
        ...m,
        feedback: feedbackMap[m.id] ?? m.feedback ?? null,
      })),
    [initialThread, extraMessages, feedbackMap]
  );

  const virtualFiles = useMemo<VirtualFile[]>(() => {
    const req = requestText.trim() || '// No client request submitted yet.';
    const summaryMd = brief
      ? generateBriefMarkdown(brief)
      : `# ${projectTitle}\n\n> Waiting for extraction results...\n\n## Source Request\n\n${req}\n`;
    const questionsMd = brief
      ? generateClientQuestionsMessage(brief.client_questions)
      : 'Client clarification questions will appear here once analysis completes.';
    const confirmedJson = brief
      ? JSON.stringify(
          {
            request_id: brief.request_id,
            decision_gate: brief.decision_gate,
            confirmed_items: brief.confirmed_items.filter((i) => !i.dismissed),
            unclear_items: brief.unclear_items.filter((i) => !i.dismissed),
            missing_decisions: brief.missing_decisions.filter((i) => !i.dismissed),
          },
          null,
          2
        )
      : JSON.stringify({ status: 'pending', original_request_length: req.length }, null, 2);
    const dodMd = brief
      ? [
          '# Definition of Done (Traceable to Confirmed IDs Only)',
          '',
          ...brief.definition_of_done
            .filter((d) => !d.dismissed)
            .map((d, i) => `${i + 1}. ${d.text} (refs: ${d.derived_from_item_ids.join(', ')})`),
        ].join('\n')
      : '# Definition of Done\n\nPending confirmed requirements.';
    const packageJson = JSON.stringify(
      {
        name: projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'briefready-project',
        version: '0.1.0',
        briefready: {
          schema_version: '2.1',
          provider: providerLabel,
          request_id: brief?.request_id ?? null,
          files: ['brief-summary.md', 'confirmed-requirements.json', 'definition-of-done.md', 'client-questions.md', 'source-request.txt'],
        },
      },
      null,
      2
    );

    return [
      { path: 'brief-summary.md', language: 'markdown', content: summaryMd },
      { path: 'confirmed-requirements.json', language: 'json', content: confirmedJson },
      { path: 'definition-of-done.md', language: 'markdown', content: dodMd },
      { path: 'client-questions.md', language: 'markdown', content: questionsMd },
      { path: 'source-request.txt', language: 'text', content: req },
      { path: 'package.json', language: 'json', content: packageJson },
    ];
  }, [brief, projectTitle, providerLabel, requestText]);

  const activeFile =
    virtualFiles.find((f) => f.path === selectedFilePath) ?? virtualFiles[0]!;

  useEffect(() => {
    if (!isAnalyzing) return;
    const t = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [isAnalyzing]);

  const isBusy = isAnalyzing || isFollowupThinking;

  useEffect(() => {
    if (!isBusy) return;
    const carousel = window.setInterval(() => {
      setActiveTipIndex((idx) => (idx + 1) % TIPS_CAROUSEL.length);
    }, 4500);
    return () => window.clearInterval(carousel);
  }, [isBusy]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isFollowupThinking]);

  const prevTip = () =>
    setActiveTipIndex((idx) => (idx - 1 + TIPS_CAROUSEL.length) % TIPS_CAROUSEL.length);
  const nextTip = () =>
    setActiveTipIndex((idx) => (idx + 1) % TIPS_CAROUSEL.length);

  const activeStageIndex = Math.min(
    PIPELINE_STAGES.length - 1,
    Math.floor(elapsedSeconds / 3)
  );

  const leftTip = TIPS_CAROUSEL[(activeTipIndex - 1 + TIPS_CAROUSEL.length) % TIPS_CAROUSEL.length]!;
  const centerTip = TIPS_CAROUSEL[activeTipIndex]!;
  const rightTip = TIPS_CAROUSEL[(activeTipIndex + 1) % TIPS_CAROUSEL.length]!;

  // Show the tips carousel ONLY while loading, building, analyzing, or applying changes.
  const showCarousel = isBusy || !brief;

  const handleCopy = (kind: 'share' | 'code', text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedState(kind);
    window.setTimeout(() => setCopiedState('none'), 1600);
  };

  const handleDownloadFile = (file: VirtualFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRefreshPreview = () => {
    setRefreshPulse(true);
    window.setTimeout(() => setRefreshPulse(false), 450);
  };

  const handleSendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    setChatNotice(null);

    const userMsg: ThreadMessage = {
      id: `usr_${Date.now()}`,
      role: 'user',
      content: text,
    };
    setExtraMessages((prev) => [...prev, userMsg]);
    setIsFollowupThinking(true);

    if (onSubmitFollowup) {
      onSubmitFollowup(text, modelTier);
      window.setTimeout(() => {
        setIsFollowupThinking(false);
        setExtraMessages((prev) => [
          ...prev,
          {
            id: `eng_${Date.now()}`,
            role: 'engine',
            meta: `${providerLabel} (${modelTier}) • Queued`,
            content:
              'Added your follow-up note and refreshed the extraction request. Check the updated Preview, Files, and Code tabs when complete.',
          },
        ]);
      }, 600);
    } else {
      window.setTimeout(() => {
        setIsFollowupThinking(false);
        setExtraMessages((prev) => [
          ...prev,
          {
            id: `eng_${Date.now()}`,
            role: 'engine',
            meta: `${providerLabel} (${modelTier}) • Local note`,
            content:
              'Recorded your follow-up instruction locally. Click Edit or Publish to apply changes in the Decision Gate.',
          },
        ]);
      }, 650);
    }
  };

  // Real session analytics derived strictly from the active brief (zero fake telemetry)
  const confirmedCount = brief ? brief.confirmed_items.filter((i) => !i.dismissed).length : 0;
  const unclearCount = brief ? brief.unclear_items.filter((i) => !i.dismissed).length : 0;
  const missingCount = brief ? brief.missing_decisions.filter((i) => !i.dismissed).length : 0;
  const dodCount = brief ? brief.definition_of_done.filter((i) => !i.dismissed).length : 0;
  const questionCount = brief ? brief.client_questions.filter((q) => !q.dismissed).length : 0;
  const maxBar = Math.max(1, confirmedCount, unclearCount, missingCount, dodCount, questionCount);
  const latencyMs = brief?.provider_metadata.duration_ms ?? 0;
  const readinessStatus = brief
    ? missingCount === 0 && unclearCount === 0
      ? 'Ready to quote'
      : 'Needs clarification'
    : 'Pending';
  const estInputTokens = Math.max(1, Math.ceil(requestText.length / 4));
  const estOutputTokens = brief ? Math.max(1, Math.ceil(JSON.stringify(brief).length / 4)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden"
      style={{ background: '#121212', color: '#ffffff' }}
      role="region"
      aria-label="BriefReady live analysis workspace"
    >
      {/* 1. TOP NAVIGATION BAR (Fixed Height: 48px) */}
      <header
        className="relative flex h-12 shrink-0 items-center justify-between border-b px-3 sm:px-4"
        style={{ borderColor: '#2a2a2a', background: '#121212' }}
      >
        <button
          type="button"
          onClick={() => {
            if (isAnalyzing) onCancel();
            onBackToStart();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-white/10"
          style={{ borderColor: '#2a2a2a', background: '#242424', color: '#ffffff' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to start
        </button>

        {/* Center: Click-to-edit project title */}
        <div className="hidden max-w-[320px] items-center justify-center sm:flex">
          {isEditingTitle ? (
            <input
              id="studio-project-title"
              name="studio_project_title"
              aria-label="Edit project title"
              autoFocus
              onFocus={(e) => e.currentTarget.select()}
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              onBlur={() => setIsEditingTitle(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') setIsEditingTitle(false);
              }}
              className="rounded-lg border px-2.5 py-0.5 text-center text-xs font-medium focus:outline-none"
              style={{ borderColor: '#404040', background: '#242424', color: '#ffffff' }}
            />
          ) : (
            <button
              type="button"
              onClick={() => setIsEditingTitle(true)}
              className="truncate rounded-lg px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/5"
              style={{ color: '#e5e7eb' }}
              title="Click to rename project"
            >
              {projectTitle || 'Untitled'}
            </button>
          )}
        </div>

        {/* Right Controls: Remix, Share, Publish, Settings */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (onRemix) onRemix(requestText);
              else onBackToStart();
            }}
            className="hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/10 sm:inline-flex"
            style={{ color: '#9ca3af' }}
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            Remix
          </button>

          <button
            type="button"
            onClick={() => handleCopy('share', virtualFiles[0]!.content)}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-white/10"
            style={{ borderColor: '#2a2a2a', background: '#242424', color: '#ffffff' }}
          >
            {copiedState === 'share' ? (
              <Check className="h-3.5 w-3.5" style={{ color: '#34d399' }} aria-hidden="true" />
            ) : (
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedState === 'share' ? 'Copied' : 'Share'}
          </button>

          {brief ? (
            <Link
              href={`/briefs/${encodeURIComponent(brief.request_id)}/decisions`}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-white/10"
              style={{ borderColor: '#3f3f46', background: '#1a1a1a', color: '#ffffff' }}
            >
              Publish
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => (isAnalyzing ? onCancel() : onBackToStart())}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-white/10"
              style={{ borderColor: '#3f3f46', background: '#1a1a1a', color: '#ffffff' }}
            >
              {isAnalyzing ? 'Cancel' : 'Publish'}
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setSettingsPopoverOpen((v) => !v)}
              aria-label="Quick studio settings"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{ color: '#9ca3af' }}
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {settingsPopoverOpen && (
              <div
                className="absolute right-0 top-9 z-40 w-60 rounded-xl border p-3 shadow-xl"
                style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold" style={{ color: '#ffffff' }}>
                    Studio Settings
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsPopoverOpen(false)}
                    aria-label="Close settings"
                    className="rounded p-0.5 hover:bg-white/10"
                    style={{ color: '#9ca3af' }}
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
                <div className="space-y-2 text-[11px]" style={{ color: '#9ca3af' }}>
                  <div className="flex items-center justify-between">
                    <span>Provider</span>
                    <span className="font-mono" style={{ color: '#e5e7eb' }}>
                      {providerLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Model Tier</span>
                    <span className="font-mono" style={{ color: '#e5e7eb' }}>
                      {modelTier}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Status</span>
                    <span className="font-mono" style={{ color: isBusy ? '#8ab4f8' : '#34d399' }}>
                      {isBusy ? 'Building...' : brief ? 'Ready' : 'Idle'}
                    </span>
                  </div>
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsPopoverOpen(false);
                        onOpenSettings();
                      }}
                      className="mt-2 w-full rounded-lg border py-1.5 text-center text-[11px] font-medium hover:bg-white/10"
                      style={{ borderColor: '#2a2a2a', color: '#ffffff' }}
                    >
                      Open Provider Config
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN SPLIT WORKSPACE (~25% Left Panel / ~75% Right Workspace) */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* 2. LEFT SIDEBAR: AI REQUEST / EXTRACTION PANEL */}
        <aside
          className="flex w-full shrink-0 flex-col border-b md:w-[27%] md:min-w-[300px] md:max-w-[390px] md:border-b-0 md:border-r"
          style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
        >
          {/* Left Header */}
          <div
            className="flex h-11 shrink-0 items-center justify-between border-b px-4"
            style={{ borderColor: '#242424' }}
          >
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: '#e5e7eb' }}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="br-hdr-spark" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#60a5fa" />
                    <stop offset="100%" stopColor="#a78bfa" />
                  </linearGradient>
                </defs>
                <path
                  d="M12 2C12.8 7.5 16.5 11.2 22 12C16.5 12.8 12.8 16.5 12 22C11.2 16.5 7.5 12.8 2 12C7.5 11.2 11.2 7.5 12 2Z"
                  fill="url(#br-hdr-spark)"
                />
              </svg>
              <span>BriefReady</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isAnalyzing) onCancel();
                onBackToStart();
              }}
              aria-label="New analysis"
              className="rounded-md p-1 transition-colors hover:bg-white/10"
              style={{ color: '#9ca3af' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Thread */}
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div
                    className="max-w-[88%] rounded-2xl border px-3.5 py-2 text-xs leading-relaxed"
                    style={{ borderColor: '#2a2a2a', background: '#242424', color: '#ffffff' }}
                  >
                    {msg.content.length > 320 ? `${msg.content.slice(0, 320)}...` : msg.content}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="space-y-2">
                  <div className="text-[11px]" style={{ color: '#9ca3af' }}>
                    {msg.meta ?? providerLabel}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: '#ffffff' }}>
                    {msg.content}
                  </p>
                  <div className="flex items-center gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setFeedbackMap((prev) => ({
                          ...prev,
                          [msg.id]: prev[msg.id] === 'up' ? null : 'up',
                        }))
                      }
                      aria-label="Mark helpful"
                      className="rounded p-1 transition-colors hover:bg-white/10"
                      style={{ color: msg.feedback === 'up' ? '#34d399' : '#9ca3af' }}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFeedbackMap((prev) => ({
                          ...prev,
                          [msg.id]: prev[msg.id] === 'down' ? null : 'down',
                        }))
                      }
                      aria-label="Mark unhelpful"
                      className="rounded p-1 transition-colors hover:bg-white/10"
                      style={{ color: msg.feedback === 'down' ? '#f87171' : '#9ca3af' }}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )
            )}

            {/* Live Pipeline Progress while Analyzing */}
            {(isAnalyzing || isFollowupThinking) && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-[11px]" style={{ color: '#9ca3af' }}>
                  <Loader2 className="h-3 w-3 animate-spin" style={{ color: '#8ab4f8' }} aria-hidden="true" />
                  <span>
                    {isFollowupThinking
                      ? 'Thinking...'
                      : `${providerLabel} • Running for ${elapsedSeconds}s`}
                  </span>
                </div>
                {isAnalyzing && (
                  <ul className="space-y-1.5 pl-1" aria-label="Extraction pipeline steps">
                    {PIPELINE_STAGES.map((stage, idx) => {
                      const done = idx < activeStageIndex;
                      const active = idx === activeStageIndex;
                      return (
                        <li
                          key={stage}
                          className="flex items-center gap-2 text-[11px]"
                          style={{
                            color: done ? '#34d399' : active ? '#ffffff' : '#6b7280',
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{
                              background: done ? '#34d399' : active ? '#8ab4f8' : '#3f3f46',
                            }}
                          />
                          <span>{stage}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Bottom Chat Input Area */}
          <div className="shrink-0 space-y-2 px-3 pb-3 pt-1">
            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => {
                  setExtraMessages([]);
                  setChatNotice('Thread reset to initial request.');
                  window.setTimeout(() => setChatNotice(null), 1800);
                }}
                aria-label="Reset thread history"
                title="Reset follow-up thread"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full border transition-colors hover:bg-white/10"
                style={{ borderColor: '#2a2a2a', background: '#242424', color: '#9ca3af' }}
              >
                <History className="h-3 w-3" aria-hidden="true" />
              </button>
              {chatNotice && (
                <span className="text-[10px]" style={{ color: '#9ca3af' }}>
                  {chatNotice}
                </span>
              )}
            </div>

            <div
              className="rounded-2xl border p-2.5"
              style={{ borderColor: '#2a2a2a', background: '#242424' }}
            >
              <label htmlFor="studio-followup-input" className="sr-only">
                Follow-up instruction
              </label>
              <textarea
                id="studio-followup-input"
                name="studio_followup_input"
                rows={2}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendChat();
                  }
                }}
                placeholder="Make changes, add new features, ask for anything"
                className="w-full resize-none bg-transparent px-1 text-xs leading-relaxed placeholder:text-[#71717a] focus:outline-none"
                style={{ color: '#ffffff' }}
              />

              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center">
                  <input
                    id="studio-chat-attach"
                    name="studio_chat_attach"
                    ref={attachInputRef}
                    type="file"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setChatInput((prev) => `${prev ? `${prev} ` : ''}[Attached reference: ${f.name}]`);
                      }
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => attachInputRef.current?.click()}
                    aria-label="Attach reference file"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors hover:bg-white/10"
                    style={{ borderColor: '#3a3a3a', background: '#1a1a1a', color: '#e5e7eb' }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Model selector dropdown (Max / Pro / Flash) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setModelMenuOpen((v) => !v)}
                      className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-colors hover:bg-white/10"
                      style={{ color: '#9ca3af' }}
                    >
                      <span>{modelTier}</span>
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                    {modelMenuOpen && (
                      <div
                        className="absolute bottom-9 right-0 z-30 w-28 rounded-xl border p-1 shadow-xl"
                        style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                      >
                        {(['Max', 'Pro', 'Flash'] as ModelTier[]).map((tier) => (
                          <button
                            key={tier}
                            type="button"
                            onClick={() => {
                              setModelTier(tier);
                              setModelMenuOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] hover:bg-white/10"
                            style={{ color: modelTier === tier ? '#ffffff' : '#9ca3af' }}
                          >
                            <span>{tier}</span>
                            {modelTier === tier && <Check className="h-3 w-3" aria-hidden="true" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setChatNotice('Voice dictation unavailable in this browser.');
                      window.setTimeout(() => setChatNotice(null), 2000);
                    }}
                    aria-label="Voice input"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-white/10"
                    style={{ color: '#9ca3af' }}
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSendChat}
                    disabled={!chatInput.trim()}
                    aria-label="Send follow-up"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:brightness-110 disabled:opacity-40"
                    style={{ background: '#383838', color: '#ffffff' }}
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* 3. RIGHT WORKSPACE (~75% Width) */}
        <section
          className={`flex min-h-0 flex-1 flex-col ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}
          style={{ background: '#121212' }}
        >
          {/* Sub-Header Toolbar */}
          <div
            className="flex h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4"
            style={{ borderColor: '#2a2a2a', background: '#121212' }}
          >
            {/* Left: 4 View Switcher Tabs */}
            <div className="flex items-center gap-1" role="tablist" aria-label="Workspace view tabs">
              {(
                [
                  { id: 'preview', label: 'Preview', icon: Eye },
                  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                  { id: 'files', label: 'Files', icon: FolderOpen },
                  { id: 'code', label: 'Code', icon: Code2 },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={tab.label}
                    onClick={() => setActiveTab(tab.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/10"
                    style={{
                      borderColor: active ? '#3a3a3a' : 'transparent',
                      background: active ? '#242424' : 'transparent',
                      color: active ? '#ffffff' : '#9ca3af',
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {tab.id === 'preview' && <span>Preview</span>}
                  </button>
                );
              })}
            </div>

            {/* Center: Preview Controls Pill */}
            <div
              className="hidden items-center gap-1 rounded-full border px-2 py-0.5 sm:inline-flex"
              style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
            >
              <button
                type="button"
                onClick={() => setPreviewDevice((d) => (d === 'desktop' ? 'mobile' : 'desktop'))}
                aria-label={`Switch to ${previewDevice === 'desktop' ? 'mobile' : 'desktop'} preview`}
                title={`Preview: ${previewDevice}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-white/10"
                style={{ color: '#e5e7eb' }}
              >
                {previewDevice === 'desktop' ? (
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={handleRefreshPreview}
                aria-label="Refresh preview"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-white/10"
                style={{ color: '#9ca3af' }}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshPulse ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen((f) => !f)}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-white/10"
                style={{ color: '#9ca3af' }}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Right: Edit pill button */}
            <button
              type="button"
              onClick={() => {
                if (onOpenFullBrief && brief) onOpenFullBrief();
                else setIsEditingTitle(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-white/10"
              style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#e5e7eb' }}
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              Edit
            </button>
          </div>

          {/* 4. SWITCHABLE WORKSPACE VIEWS */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {/* PREVIEW TAB */}
            {activeTab === 'preview' && (
              <div
                className={`flex min-h-full flex-col items-center px-4 py-8 transition-opacity ${
                  refreshPulse ? 'opacity-60' : 'opacity-100'
                }`}
              >
                {showCarousel ? (
                  <div className="my-auto flex w-full max-w-5xl flex-col items-center">
                    <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px]" style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#9ca3af' }}>
                      <Loader2 className="h-3 w-3 animate-spin" style={{ color: '#8ab4f8' }} aria-hidden="true" />
                      <span>
                        {isFollowupThinking
                          ? 'Applying changes to your brief...'
                          : isAnalyzing
                            ? `${PIPELINE_STAGES[activeStageIndex]} (${elapsedSeconds}s)`
                            : 'Waiting for content'}
                      </span>
                    </div>
                    <h2
                      className="mt-3 text-center text-xl font-semibold tracking-tight sm:text-2xl"
                      style={{ color: '#ffffff' }}
                    >
                      Enjoy these tips while you wait
                    </h2>
                    <div className="mt-4 h-1 w-48 overflow-hidden rounded-full" style={{ background: '#242424' }}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(18, Math.round(((activeStageIndex + 1) / PIPELINE_STAGES.length) * 100))}%`,
                          background: 'linear-gradient(90deg, #3b82f6, #8b5cf6, #34d399)',
                        }}
                      />
                    </div>

                    <div className="relative mt-9 flex w-full items-center justify-center">
                      {/* Left Blurred Card */}
                      <div
                        className="hidden h-[300px] w-[240px] shrink-0 -mr-4 flex-col items-center justify-center rounded-2xl border p-6 text-center opacity-40 blur-[1px] transition-all duration-300 lg:flex"
                        style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                        aria-hidden="true"
                      >
                        <div className="mb-4">
                          <TipCardIcon iconType={leftTip.iconType} className="h-12 w-12" />
                        </div>
                        <span className="mb-1.5 text-[10px] font-medium uppercase tracking-wider" style={{ color: '#9ca3af' }}>
                          {leftTip.category}
                        </span>
                        <p className="text-sm font-semibold" style={{ color: '#ffffff' }}>
                          {leftTip.title}
                        </p>
                        <p className="mt-2 line-clamp-4 text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                          {leftTip.description}
                        </p>
                      </div>

                      {/* Previous Arrow Button */}
                      <button
                        type="button"
                        onClick={prevTip}
                        aria-label="Previous tip"
                        className="z-10 mr-3 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-white/15"
                        style={{ borderColor: '#3a3a3a', background: '#242424', color: '#e5e7eb' }}
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {/* Center Active Card */}
                      <div
                        className="z-10 flex h-[320px] w-full max-w-[300px] shrink-0 flex-col items-center justify-center rounded-2xl border p-7 text-center shadow-2xl transition-all duration-300"
                        style={{ borderColor: '#323232', background: '#242424' }}
                      >
                        <div className="mb-5">
                          <TipCardIcon iconType={centerTip.iconType} className="h-14 w-14" />
                        </div>
                        <span className="mb-2 rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider" style={{ borderColor: '#3a3a3a', color: '#8ab4f8' }}>
                          {centerTip.category}
                        </span>
                        <h3 className="text-sm font-semibold" style={{ color: '#ffffff' }}>
                          {centerTip.title}
                        </h3>
                        <p className="mt-2.5 text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                          {centerTip.description}
                        </p>
                      </div>

                      {/* Next Arrow Button */}
                      <button
                        type="button"
                        onClick={nextTip}
                        aria-label="Next tip"
                        className="z-10 ml-3 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-white/15"
                        style={{ borderColor: '#3a3a3a', background: '#242424', color: '#e5e7eb' }}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {/* Right Blurred Card */}
                      <div
                        className="hidden h-[300px] w-[240px] shrink-0 -ml-4 flex-col items-center justify-center rounded-2xl border p-6 text-center opacity-40 blur-[1px] transition-all duration-300 lg:flex"
                        style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                        aria-hidden="true"
                      >
                        <div className="mb-4">
                          <TipCardIcon iconType={rightTip.iconType} className="h-12 w-12" />
                        </div>
                        <span className="mb-1.5 text-[10px] font-medium uppercase tracking-wider" style={{ color: '#9ca3af' }}>
                          {rightTip.category}
                        </span>
                        <p className="text-sm font-semibold" style={{ color: '#ffffff' }}>
                          {rightTip.title}
                        </p>
                        <p className="mt-2 line-clamp-4 text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                          {rightTip.description}
                        </p>
                      </div>
                    </div>

                    {/* Dot indicators */}
                    <div className="mt-6 flex items-center gap-1.5">
                      {TIPS_CAROUSEL.map((tip, i) => (
                        <button
                          key={tip.id}
                          type="button"
                          onClick={() => setActiveTipIndex(i)}
                          aria-label={`Show tip ${tip.title}`}
                          className="h-1.5 rounded-full transition-all"
                          style={{
                            width: activeTipIndex === i ? 20 : 6,
                            background: activeTipIndex === i ? '#8ab4f8' : '#3f3f46',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  /* Completed Brief Preview inside Desktop / Mobile viewport frame */
                  <div
                    className={`w-full space-y-5 rounded-2xl border p-6 transition-all ${
                      previewDevice === 'mobile' ? 'max-w-[390px]' : 'max-w-4xl'
                    }`}
                    style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: '#2a2a2a' }}>
                      <div>
                        <h2 className="text-lg font-semibold" style={{ color: '#ffffff' }}>
                          {projectTitle}
                        </h2>
                        <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
                          {brief?.request_id} · Status:{' '}
                          <span className="font-mono" style={{ color: '#e5e7eb' }}>
                            {readinessStatus}
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {brief && (
                          <Link
                            href={`/briefs/${encodeURIComponent(brief.request_id)}/decisions`}
                            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-white hover:brightness-110"
                            style={{ background: '#2563eb' }}
                          >
                            Decision Gate
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        )}
                        {onOpenFullBrief && (
                          <button
                            type="button"
                            onClick={onOpenFullBrief}
                            className="rounded-full border px-3 py-1 text-xs font-medium hover:bg-white/10"
                            style={{ borderColor: '#3a3a3a', background: '#242424', color: '#ffffff' }}
                          >
                            Open Full Brief Editor
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border p-3.5" style={{ borderColor: '#2a2a2a', background: '#242424' }}>
                        <p className="text-[11px]" style={{ color: '#9ca3af' }}>Confirmed</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: '#34d399' }}>
                          {confirmedCount}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3.5" style={{ borderColor: '#2a2a2a', background: '#242424' }}>
                        <p className="text-[11px]" style={{ color: '#9ca3af' }}>Unclear Terms</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: '#fbbf24' }}>
                          {unclearCount}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3.5" style={{ borderColor: '#2a2a2a', background: '#242424' }}>
                        <p className="text-[11px]" style={{ color: '#9ca3af' }}>Missing Decisions</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: '#f87171' }}>
                          {missingCount}
                        </p>
                      </div>
                    </div>

                    {brief && (
                      <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#9ca3af' }}>
                          Verified Requirements
                        </h3>
                        {brief.confirmed_items.filter((i) => !i.dismissed).slice(0, 6).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                            style={{ borderColor: '#2a2a2a', background: '#242424' }}
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: '#34d399' }} aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="font-medium" style={{ color: '#ffffff' }}>{item.detail}</p>
                              <p className="mt-1 font-mono text-[11px]" style={{ color: '#9ca3af' }}>
                                &ldquo;{item.source_quote}&rdquo;
                              </p>
                            </div>
                          </div>
                        ))}
                        {unclearCount > 0 && (
                          <div className="flex items-start gap-2 rounded-xl border p-3 text-xs" style={{ borderColor: '#3f3f46', background: '#1e1b14' }}>
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: '#fbbf24' }} aria-hidden="true" />
                            <p style={{ color: '#e5e7eb' }}>
                              {unclearCount} unclear term(s) and {missingCount} missing decision(s) need human sign-off before quoting.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ANALYTICS TAB (Real brief metrics + SVG charts, zero fake telemetry) */}
            {activeTab === 'analytics' && (
              <div className="mx-auto max-w-4xl space-y-5 p-6">
                <div>
                  <h2 className="text-base font-semibold" style={{ color: '#ffffff' }}>
                    Extraction Analytics &amp; Scope Metrics
                  </h2>
                  <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
                    Live metrics derived directly from the active BriefReady extraction (token counts are character-based estimates).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border p-4" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
                    <p className="text-[11px]" style={{ color: '#9ca3af' }}>Ambiguity Severity</p>
                    <p className="mt-1.5 text-2xl font-semibold tabular-nums" style={{ color: '#ffffff' }}>
                      {brief ? `${brief.decision_gate.ambiguity_severity} / 5` : 'Pending'}
                    </p>
                  </div>
                  <div className="rounded-2xl border p-4" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
                    <p className="text-[11px]" style={{ color: '#9ca3af' }}>AI Extraction Latency</p>
                    <p className="mt-1.5 text-2xl font-semibold tabular-nums" style={{ color: '#8ab4f8' }}>
                      {latencyMs > 0 ? `${latencyMs.toLocaleString()} ms` : isAnalyzing ? `${elapsedSeconds}s...` : '—'}
                    </p>
                  </div>
                  <div className="rounded-2xl border p-4" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
                    <p className="text-[11px]" style={{ color: '#9ca3af' }}>Token Usage (Est.)</p>
                    <p className="mt-1.5 text-2xl font-semibold tabular-nums" style={{ color: '#34d399' }}>
                      {(estInputTokens + estOutputTokens).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* SVG Bar Chart: Requirement Breakdown */}
                <div className="rounded-2xl border p-5" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
                  <h3 className="mb-4 text-xs font-semibold" style={{ color: '#ffffff' }}>
                    Requirement &amp; Risk Breakdown
                  </h3>
                  <svg viewBox="0 0 560 200" className="w-full" role="img" aria-label="Requirement breakdown bar chart">
                    {[
                      { label: 'Confirmed', value: confirmedCount, color: '#34d399' },
                      { label: 'Unclear', value: unclearCount, color: '#fbbf24' },
                      { label: 'Missing', value: missingCount, color: '#f87171' },
                      { label: 'DoD Items', value: dodCount, color: '#8ab4f8' },
                      { label: 'Questions', value: questionCount, color: '#a78bfa' },
                    ].map((bar, idx) => {
                      const x = 36 + idx * 104;
                      const h = Math.max(6, Math.round((bar.value / maxBar) * 130));
                      const y = 160 - h;
                      return (
                        <g key={bar.label}>
                          <rect x={x} y={y} width="56" height={h} rx="6" fill={bar.color} fillOpacity="0.85" />
                          <text x={x + 28} y={y - 8} textAnchor="middle" fill="#e5e7eb" fontSize="12" fontWeight="600">
                            {bar.value}
                          </text>
                          <text x={x + 28} y={182} textAnchor="middle" fill="#9ca3af" fontSize="11">
                            {bar.label}
                          </text>
                        </g>
                      );
                    })}
                    <line x1="20" y1="160" x2="540" y2="160" stroke="#2a2a2a" strokeWidth="1" />
                  </svg>
                </div>

                {/* SVG Split Bar: Input vs Output Tokens (Estimate) */}
                <div className="rounded-2xl border p-5" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
                  <h3 className="mb-3 text-xs font-semibold" style={{ color: '#ffffff' }}>
                    Token Distribution (Character Estimate)
                  </h3>
                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="mb-1 flex justify-between" style={{ color: '#9ca3af' }}>
                        <span>Input Request Tokens (est.)</span>
                        <span className="font-mono">{estInputTokens.toLocaleString()}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: '#242424' }}>
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.round((estInputTokens / Math.max(1, estInputTokens + estOutputTokens)) * 100))}%`,
                            background: '#8ab4f8',
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between" style={{ color: '#9ca3af' }}>
                        <span>Output Brief Tokens (est.)</span>
                        <span className="font-mono">{estOutputTokens.toLocaleString()}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: '#242424' }}>
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.round((estOutputTokens / Math.max(1, estInputTokens + estOutputTokens)) * 100))}%`,
                            background: '#34d399',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* FILES TAB */}
            {activeTab === 'files' && (
              <div className="mx-auto max-w-4xl space-y-4 p-6">
                <div>
                  <h2 className="text-base font-semibold" style={{ color: '#ffffff' }}>
                    Generated Project Artifacts
                  </h2>
                  <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
                    Click any file to inspect its syntax-highlighted output in the Code tab.
                  </p>
                </div>

                <div className="divide-y rounded-2xl border" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
                  {virtualFiles.map((file) => {
                    const FileIcon =
                      file.language === 'json'
                        ? FileJson
                        : file.language === 'markdown'
                          ? FileCode2
                          : FileText;
                    const active = file.path === selectedFilePath;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => {
                          setSelectedFilePath(file.path);
                          setActiveTab('code');
                        }}
                        className="flex w-full items-center justify-between px-4 py-3 text-left text-xs transition-colors hover:bg-white/5"
                        style={{
                          background: active ? '#242424' : 'transparent',
                          color: active ? '#ffffff' : '#e5e7eb',
                          borderColor: '#2a2a2a',
                        }}
                      >
                        <span className="flex items-center gap-2.5 font-mono">
                          <FileIcon className="h-4 w-4" style={{ color: file.language === 'json' ? '#fbbf24' : '#8ab4f8' }} aria-hidden="true" />
                          <span>{file.path}</span>
                        </span>
                        <span className="font-mono text-[11px]" style={{ color: '#9ca3af' }}>
                          {file.content.length.toLocaleString()} bytes
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CODE TAB */}
            {activeTab === 'code' && (
              <div className="flex h-full min-h-[420px] flex-col md:flex-row">
                <div
                  className="w-full shrink-0 border-b p-2 md:w-56 md:border-b-0 md:border-r"
                  style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                >
                  <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: '#9ca3af' }}>
                    Files
                  </p>
                  {virtualFiles.map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedFilePath(file.path)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left font-mono text-[11px] transition-colors hover:bg-white/10"
                      style={{
                        background: file.path === selectedFilePath ? '#242424' : 'transparent',
                        color: file.path === selectedFilePath ? '#ffffff' : '#9ca3af',
                      }}
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{file.path}</span>
                    </button>
                  ))}
                </div>

                <div className="flex min-w-0 flex-1 flex-col" style={{ background: '#121212' }}>
                  <div
                    className="flex items-center justify-between border-b px-4 py-2"
                    style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                  >
                    <span className="font-mono text-xs" style={{ color: '#e5e7eb' }}>
                      {activeFile.path}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy('code', activeFile.content)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] hover:bg-white/10"
                        style={{ borderColor: '#2a2a2a', color: '#e5e7eb' }}
                      >
                        {copiedState === 'code' ? (
                          <Check className="h-3 w-3" style={{ color: '#34d399' }} aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        {copiedState === 'code' ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadFile(activeFile)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] hover:bg-white/10"
                        style={{ borderColor: '#2a2a2a', color: '#e5e7eb' }}
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        Download
                      </button>
                    </div>
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto">
                    <HighlightedCode content={activeFile.content} language={activeFile.language} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
