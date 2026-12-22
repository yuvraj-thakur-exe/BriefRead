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
  Database,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileJson,
  FileSearch,
  FileText,
  FolderOpen,
  GitBranch,
  GitCompare,
  HelpCircle,
  History,
  Kanban,
  KeyRound,
  ListChecks,
  Loader2,
  Lock,
  Maximize2,
  MessageCircle,
  MessageSquareText,
  Minimize2,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Smartphone,
  ThumbsDown,
  ThumbsUp,
  Unlock,
  X,
} from 'lucide-react';
import {
  generateBriefMarkdown,
  generateClientQuestionsMessage,
} from '@/lib/domain/export';
import { VoiceMicButton } from '@/components/VoiceMicButton';
import { StudioAnalyticsTab } from '@/components/studio/StudioAnalyticsTab';
import { BriefSummary } from '@/components/BriefSummary';
import { ValidationNotice } from '@/components/ValidationNotice';
import { ExportMenu } from '@/components/ExportMenu';
import { SourceViewer } from '@/components/SourceViewer';
import {
  ConfirmedItemCard,
  MissingDecisionCard,
  UnclearItemCard,
} from '@/components/RequirementCard';
import { TaskPlanView } from '@/components/TaskPlanView';
import { DefinitionOfDoneList } from '@/components/DefinitionOfDoneList';
import { ClientQuestionsList } from '@/components/ClientQuestionsList';
import { ClientPluginsPanel } from '@/components/ClientPluginsPanel';
import { ScopeBoundariesPanel } from '@/components/ScopeBoundariesPanel';
import { ChangeOrderView } from '@/components/ChangeOrderView';
import {
  buildDefaultScopeExclusions,
  buildDraftBoundaryClauses,
} from '@/lib/domain/scope-boundaries';
import type { ProposedResolution } from '@/lib/schemas/plan-and-questionnaire';
import { AgentPromptView } from '@/components/AgentPromptView';
import { AuditTrail } from '@/components/AuditTrail';
import { SaveBriefPopover } from '@/components/SaveBriefPopover';
import type {
  BriefResponse,
  ConfirmedItem,
  MissingDecision,
  QuestionPriority,
  UnclearItem,
} from '@/lib/schemas/brief';
import type {
  AttributedAuditEvent,
  DecisionGateEventDocument,
} from '@/lib/schemas/persistence';

export type StudioTab =
  | 'preview'
  | 'analytics'
  | 'brief'
  | 'plan'
  | 'dod'
  | 'questions'
  | 'plugins'
  | 'change_order'
  | 'blueprint'
  | 'history'
  | 'files'
  | 'code';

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

export interface StudioWorkspaceBindings {
  lockedBaseline: BriefResponse | null;
  lockedBaselineAt: string | null;
  auditLog: AttributedAuditEvent[];
  gateEvents: DecisionGateEventDocument[];
  isLoadingGateEvents: boolean;
  selectedProvider: 'default' | 'gemini' | 'openrouter' | 'groq';
  isReadOnly: boolean;
  canLockBaseline: boolean;
  hasHumanEdits: boolean;
  cacheHitNotice: boolean;
  storageMode: 'transient' | 'saved' | 'local_fallback';
  activeBriefId: string | null;
  activeBriefVersion: number | null;
  isOwnerCms: boolean;
  clientIdLabel: string;
  onClientIdChange: (value: string) => void;
  onLockBaseline: () => void;
  onUnlockBaseline: () => void;
  onUpdateConfirmed: (id: string, patch: Partial<ConfirmedItem>) => void;
  onToggleDismissConfirmed: (id: string) => void;
  onReclassifyConfirmed: (id: string) => void;
  onUpdateUnclear: (id: string, patch: Partial<UnclearItem>) => void;
  onToggleDismissUnclear: (id: string) => void;
  onPromoteUnclear: (id: string) => boolean;
  onUpdateMissing: (id: string, patch: Partial<MissingDecision>) => void;
  onToggleDismissMissing: (id: string) => void;
  onAddMissing: (field: string, why: string) => void;
  onToggleDodChecked: (id: string) => void;
  onUpdateDodText: (id: string, text: string) => void;
  onToggleDismissDod: (id: string) => void;
  onUpdateQuestion: (
    id: string,
    patch: { question?: string; priority?: QuestionPriority; reason?: string }
  ) => void;
  onToggleDismissQuestion: (id: string) => void;
  onAddQuestion: (question: string, priority: QuestionPriority, reason: string) => void;
  onAddExclusion: (item: string, reason: string) => void;
  onToggleDismissExclusion: (id: string) => void;
  onUpdateBoundaryClause: (id: string, clauseText: string) => void;
  onApproveReplyResolution: (proposal: ProposedResolution) => void;
}

interface AnalyzingStudioViewProps {
  requestText: string;
  providerLabel: string;
  isAnalyzing?: boolean;
  brief?: BriefResponse | null;
  errorMessage?: string | null;
  initialTab?: StudioTab;
  workspace?: StudioWorkspaceBindings;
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
    title: 'Compile 17-file IDE blueprints',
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
  initialTab = 'preview',
  workspace,
  onCancel,
  onBackToStart,
  onOpenSettings,
  onOpenFullBrief,
  onRemix,
  onSubmitFollowup,
}: AnalyzingStudioViewProps) {
  const [projectTitle, setProjectTitle] = useState('Untitled');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const [chatRailOpen, setChatRailOpen] = useState(true);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshPulse, setRefreshPulse] = useState(false);
  const [settingsPopoverOpen, setSettingsPopoverOpen] = useState(false);
  const [copiedState, setCopiedState] = useState<'none' | 'share' | 'code' | 'id'>('none');
  const [modelTier, setModelTier] = useState<ModelTier>('Max');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [activeTipIndex, setActiveTipIndex] = useState(1);
  const [selectedFilePath, setSelectedFilePath] = useState('brief-summary.md');

  // Inline Evidence Brief editing state inside unified Studio
  const [evidenceFilter, setEvidenceFilter] = useState('');
  const [activeHighlight, setActiveHighlight] = useState<
    { type: 'confirmed' | 'unclear'; id: string } | null
  >(null);
  const [showAddMissing, setShowAddMissing] = useState(false);
  const [newMissingField, setNewMissingField] = useState('');
  const [newMissingWhy, setNewMissingWhy] = useState('');
  const [promoteNotice, setPromoteNotice] = useState<string | null>(null);

  const attachInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const initialThread = useMemo<ThreadMessage[]>(() => {
    const cleanReq = requestText.trim();
    const list: ThreadMessage[] = [
      {
        id: 'msg_init_user',
        role: 'user',
        content: cleanReq || 'New brief',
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
        content: `Extracted ${confirmed} confirmed requirement(s), ${unclear} unclear term(s), and ${missing} missing decision(s). Quote Readiness: ${readinessLabel}. Use the unified Studio tabs to inspect Evidence Brief, Task Plan, DoD, Questions, Change Orders, 17-file IDE Blueprint, History, Analytics, Files, and Code.`,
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
            client_id: workspace?.clientIdLabel || null,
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
          client_id: workspace?.clientIdLabel || null,
          files: [
            'brief-summary.md',
            'confirmed-requirements.json',
            'definition-of-done.md',
            'client-questions.md',
            'source-request.txt',
          ],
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
  }, [brief, projectTitle, providerLabel, requestText, workspace?.clientIdLabel]);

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
  const showCarousel = isBusy || !brief;

  const handleCopy = (kind: 'share' | 'code' | 'id', text: string) => {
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
              'Added your follow-up note and refreshed extraction. Review updated tabs on the right.',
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
              'Recorded your follow-up note locally. Open Decision Gate or Evidence Brief to apply changes.',
          },
        ]);
      }, 650);
    }
  };

  const confirmedCount = brief ? brief.confirmed_items.filter((i) => !i.dismissed).length : 0;
  const unclearCount = brief ? brief.unclear_items.filter((i) => !i.dismissed).length : 0;
  const missingCount = brief ? brief.missing_decisions.filter((i) => !i.dismissed).length : 0;
  const dodCount = brief ? brief.definition_of_done.filter((i) => !i.dismissed).length : 0;
  const questionCount = brief ? brief.client_questions.filter((q) => !q.dismissed).length : 0;
  const historyCount = workspace?.auditLog.length ?? 0;
  const maxBar = Math.max(1, confirmedCount, unclearCount, missingCount, dodCount, questionCount);
  const readinessStatus = brief
    ? missingCount === 0 && unclearCount === 0
      ? 'Ready to quote'
      : 'Needs clarification'
    : 'Pending';

  const normalizedFilter = evidenceFilter.trim().toLowerCase();
  const filteredConfirmed = brief
    ? brief.confirmed_items.filter(
        (i) =>
          !normalizedFilter ||
          i.detail.toLowerCase().includes(normalizedFilter) ||
          i.source_quote.toLowerCase().includes(normalizedFilter) ||
          i.category.toLowerCase().includes(normalizedFilter)
      )
    : [];
  const filteredUnclear = brief
    ? brief.unclear_items.filter(
        (i) =>
          !normalizedFilter ||
          i.term.toLowerCase().includes(normalizedFilter) ||
          i.reason.toLowerCase().includes(normalizedFilter)
      )
    : [];
  const filteredMissing = brief
    ? brief.missing_decisions.filter(
        (i) =>
          !normalizedFilter ||
          i.field.toLowerCase().includes(normalizedFilter) ||
          (i.why_it_matters ?? '').toLowerCase().includes(normalizedFilter)
      )
    : [];

  const studioNavGroups: Array<{
    group: string;
    items: Array<{ id: StudioTab; label: string; icon: typeof Eye; badge?: string }>;
  }> = [
    {
      group: 'overview',
      items: [
        { id: 'preview', label: 'Preview', icon: Eye },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      ],
    },
    {
      group: 'workspace',
      items: [
        {
          id: 'brief',
          label: 'Evidence Brief',
          icon: FileSearch,
          badge: brief ? String(confirmedCount) : undefined,
        },
        { id: 'plan', label: 'Task Plan', icon: Kanban },
        {
          id: 'dod',
          label: 'DoD',
          icon: ListChecks,
          badge: brief ? String(dodCount) : undefined,
        },
        {
          id: 'questions',
          label: 'Questions',
          icon: MessageSquareText,
          badge: brief ? String(questionCount) : undefined,
        },
        {
          id: 'plugins',
          label: 'Plugins',
          icon: MessageCircle,
        },
        {
          id: 'change_order',
          label: 'Changes',
          icon: GitCompare,
          badge: workspace?.lockedBaseline ? 'Locked' : undefined,
        },
        {
          id: 'blueprint',
          label: 'IDE Blueprint',
          icon: FileCode2,
          badge: '17',
        },
        {
          id: 'history',
          label: 'History',
          icon: History,
          badge: historyCount > 0 ? String(historyCount) : undefined,
        },
      ],
    },
    {
      group: 'artifacts',
      items: [
        { id: 'files', label: 'Files', icon: FolderOpen },
        { id: 'code', label: 'Code', icon: Code2 },
      ],
    },
  ];

  const decisionRouteHref = brief
    ? `/briefs/${encodeURIComponent(workspace?.activeBriefId ?? brief.request_id)}/decisions`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden"
      style={{ background: '#121212', color: '#ffffff' }}
      role="region"
      aria-label="BriefReady unified analysis studio"
    >
      {/* 1. TOP NAVIGATION BAR (Fixed 48px) */}
      <header
        className="relative flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-4"
        style={{ borderColor: '#2a2a2a', background: '#121212' }}
      >
        <div className="flex items-center gap-1.5">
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
            <span className="hidden sm:inline">Back to start</span>
          </button>
          <button
            type="button"
            onClick={() => setChatRailOpen((v) => !v)}
            aria-label={chatRailOpen ? 'Hide chat panel' : 'Show chat panel'}
            title={chatRailOpen ? 'Collapse chat panel' : 'Expand chat panel'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors hover:bg-white/10"
            style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#9ca3af' }}
          >
            {chatRailOpen ? (
              <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Center: Click-to-edit project title + Brief ID pill */}
        <div className="hidden min-w-0 items-center gap-2 md:flex">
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
              className="max-w-[200px] truncate rounded-lg px-2 py-1 text-xs font-medium transition-colors hover:bg-white/5"
              style={{ color: '#e5e7eb' }}
              title="Click to rename project"
            >
              {projectTitle || 'Untitled'}
            </button>
          )}
          {brief && (
            <button
              type="button"
              onClick={() => handleCopy('id', brief.request_id)}
              title="Copy Brief / Request ID"
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] transition-colors hover:bg-white/10"
              style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#9ca3af' }}
            >
              <span>{brief.request_id}</span>
              {copiedState === 'id' ? (
                <Check className="h-2.5 w-2.5" style={{ color: '#34d399' }} aria-hidden="true" />
              ) : (
                <Copy className="h-2.5 w-2.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          {workspace?.isOwnerCms && (
            <Link
              href="/cms"
              className="hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors hover:bg-white/10 sm:inline-flex"
              style={{ borderColor: '#36548a', background: '#172338', color: '#8ab4f8' }}
              title="Private Owner API Key CMS"
            >
              <KeyRound className="h-3 w-3" aria-hidden="true" />
              CMS
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              if (onRemix) onRemix(requestText);
              else onBackToStart();
            }}
            className="hidden items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/10 lg:inline-flex"
            style={{ color: '#9ca3af' }}
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            Remix
          </button>

          <button
            type="button"
            onClick={() => handleCopy('share', virtualFiles[0]!.content)}
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/10"
            style={{ borderColor: '#2a2a2a', background: '#242424', color: '#ffffff' }}
          >
            {copiedState === 'share' ? (
              <Check className="h-3.5 w-3.5" style={{ color: '#34d399' }} aria-hidden="true" />
            ) : (
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{copiedState === 'share' ? 'Copied' : 'Share'}</span>
          </button>

          {decisionRouteHref ? (
            <Link
              href={decisionRouteHref}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white transition-colors hover:brightness-110"
              style={{ background: '#2563eb' }}
            >
              <span>Decision Gate</span>
              <ExternalLink className="h-3 w-3 hidden sm:inline" aria-hidden="true" />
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
                  {onOpenFullBrief && brief && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsPopoverOpen(false);
                        onOpenFullBrief();
                      }}
                      className="w-full rounded-lg border py-1.5 text-center text-[11px] font-medium hover:bg-white/10"
                      style={{ borderColor: '#2a2a2a', color: '#9ca3af' }}
                    >
                      Exit to Classic View
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN SPLIT WORKSPACE */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* LEFT RAIL: AI CHAT / EXTRACTION THREAD */}
        {chatRailOpen && (
          <aside
            className="flex w-full shrink-0 flex-col border-b md:w-[25%] md:min-w-[290px] md:max-w-[360px] md:border-b-0 md:border-r"
            style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
          >
            <div
              className="flex h-10 shrink-0 items-center justify-between border-b px-4"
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

                    <VoiceMicButton
                      value={chatInput}
                      onChange={setChatInput}
                      size="sm"
                      onStatusChange={(msg) => {
                        setChatNotice(msg);
                        if (msg && msg !== 'Listening... speak naturally. Sentences auto-correct when complete.') {
                          window.setTimeout(() => setChatNotice(null), 2600);
                        }
                      }}
                    />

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
        )}

        {/* RIGHT UNIFIED WORKSPACE */}
        <section
          className={`flex min-h-0 flex-1 flex-col ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}
          style={{ background: '#121212' }}
        >
          {/* Unified Grouped Navigation Sub-Header */}
          <div
            className="flex h-11 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-4"
            style={{ borderColor: '#2a2a2a', background: '#161616' }}
          >
            <div
              className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1"
              role="tablist"
              aria-label="Unified workspace tabs"
            >
              {studioNavGroups.map((group, gIdx) => (
                <div key={group.group} className="flex shrink-0 items-center gap-1">
                  {gIdx > 0 && (
                    <span
                      className="mx-1 h-4 w-px shrink-0"
                      style={{ background: '#2a2a2a' }}
                      aria-hidden="true"
                    />
                  )}
                  {group.items.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors hover:bg-white/10"
                        style={{
                          borderColor: active ? '#3a3a3a' : 'transparent',
                          background: active ? '#262626' : 'transparent',
                          color: active ? '#ffffff' : '#9ca3af',
                        }}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="whitespace-nowrap">{tab.label}</span>
                        {tab.badge && (
                          <span
                            className="rounded-full px-1.5 font-mono text-[10px]"
                            style={{
                              background: active ? '#383838' : '#1f1f1f',
                              color: tab.badge === 'Locked' ? '#34d399' : '#9ca3af',
                            }}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Right Preview Controls */}
            <div
              className="hidden shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 sm:inline-flex"
              style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
            >
              {activeTab === 'preview' && (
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
              )}
              <button
                type="button"
                onClick={handleRefreshPreview}
                aria-label="Refresh workspace view"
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
          </div>

          {/* VIEW CONTENT AREA */}
          <div className={`min-h-0 flex-1 overflow-y-auto transition-opacity ${refreshPulse ? 'opacity-65' : 'opacity-100'}`}>
            {/* 1. PREVIEW TAB */}
            {activeTab === 'preview' && (
              <div className="flex min-h-full flex-col items-center px-4 py-6">
                {showCarousel ? (
                  <div className="my-auto flex w-full max-w-5xl flex-col items-center">
                    <div
                      className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px]"
                      style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#9ca3af' }}
                    >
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

                      <button
                        type="button"
                        onClick={prevTip}
                        aria-label="Previous tip"
                        className="z-10 mr-3 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-white/15"
                        style={{ borderColor: '#3a3a3a', background: '#242424', color: '#e5e7eb' }}
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <div
                        className="z-10 flex h-[320px] w-full max-w-[300px] shrink-0 flex-col items-center justify-center rounded-2xl border p-7 text-center shadow-2xl transition-all duration-300"
                        style={{ borderColor: '#323232', background: '#242424' }}
                      >
                        <div className="mb-5">
                          <TipCardIcon iconType={centerTip.iconType} className="h-14 w-14" />
                        </div>
                        <span
                          className="mb-2 rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider"
                          style={{ borderColor: '#3a3a3a', color: '#8ab4f8' }}
                        >
                          {centerTip.category}
                        </span>
                        <h3 className="text-sm font-semibold" style={{ color: '#ffffff' }}>
                          {centerTip.title}
                        </h3>
                        <p className="mt-2.5 text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                          {centerTip.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={nextTip}
                        aria-label="Next tip"
                        className="z-10 ml-3 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-white/15"
                        style={{ borderColor: '#3a3a3a', background: '#242424', color: '#e5e7eb' }}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>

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
                  <div
                    className={`w-full space-y-5 rounded-2xl border p-5 sm:p-6 transition-all ${
                      previewDevice === 'mobile' ? 'max-w-[390px]' : 'max-w-5xl'
                    }`}
                    style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                  >
                    {/* Header + Client ID + Baseline Lock */}
                    <div
                      className="flex flex-wrap items-start justify-between gap-3 border-b pb-4"
                      style={{ borderColor: '#2a2a2a' }}
                    >
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold" style={{ color: '#ffffff' }}>
                          {projectTitle}
                        </h2>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]" style={{ color: '#9ca3af' }}>
                          <span className="font-mono text-[#e5e7eb]">{brief?.request_id}</span>
                          <span>·</span>
                          <span>
                            Status:{' '}
                            <span
                              className="font-medium"
                              style={{ color: missingCount === 0 && unclearCount === 0 ? '#34d399' : '#fbbf24' }}
                            >
                              {readinessStatus}
                            </span>
                          </span>
                          {workspace?.storageMode === 'saved' && workspace.activeBriefVersion && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]"
                              style={{ borderColor: '#166534', color: '#34d399' }}
                            >
                              <Database className="h-2.5 w-2.5" aria-hidden="true" />
                              Saved v{workspace.activeBriefVersion}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {workspace && (
                          <div className="flex items-center gap-1.5 rounded-full border px-2.5 py-1" style={{ borderColor: '#2a2a2a', background: '#242424' }}>
                            <label htmlFor="studio-client-id" className="text-[10px] uppercase tracking-wider text-[#9ca3af]">
                              Client ID
                            </label>
                            <input
                              id="studio-client-id"
                              name="studio_client_id"
                              type="text"
                              value={workspace.clientIdLabel}
                              onChange={(e) => workspace.onClientIdChange(e.target.value)}
                              placeholder="Optional"
                              className="w-24 bg-transparent font-mono text-[11px] placeholder:text-[#6b7280] focus:outline-none"
                              style={{ color: '#e5e7eb' }}
                            />
                          </div>
                        )}
                        {workspace && (
                          <SaveBriefPopover
                            brief={brief!}
                            auditEvents={workspace.auditLog}
                            disabled={workspace.isReadOnly}
                          />
                        )}
                        {workspace &&
                          (workspace.lockedBaseline ? (
                            <button
                              type="button"
                              onClick={() => setActiveTab('change_order')}
                              className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium"
                              style={{ borderColor: '#166534', background: '#0e281d', color: '#34d399' }}
                            >
                              <Unlock className="h-3 w-3" aria-hidden="true" />
                              Baseline Locked
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={workspace.onLockBaseline}
                              disabled={workspace.isReadOnly || !workspace.canLockBaseline}
                              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-[#121212] hover:brightness-95 disabled:opacity-50"
                              style={{ background: '#f1f3f5' }}
                            >
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Lock Baseline
                            </button>
                          ))}
                      </div>
                    </div>

                    {/* KPI Row */}
                    <div className={`grid gap-3 ${previewDevice === 'mobile' ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                      <button
                        type="button"
                        onClick={() => setActiveTab('brief')}
                        className="rounded-xl border p-3.5 text-left transition-colors hover:border-[#3f3f46]"
                        style={{ borderColor: '#2a2a2a', background: '#242424' }}
                      >
                        <p className="text-[11px]" style={{ color: '#9ca3af' }}>Confirmed</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: '#34d399' }}>
                          {confirmedCount}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('brief')}
                        className="rounded-xl border p-3.5 text-left transition-colors hover:border-[#3f3f46]"
                        style={{ borderColor: '#2a2a2a', background: '#242424' }}
                      >
                        <p className="text-[11px]" style={{ color: '#9ca3af' }}>Unclear Terms</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: '#fbbf24' }}>
                          {unclearCount}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('brief')}
                        className="rounded-xl border p-3.5 text-left transition-colors hover:border-[#3f3f46]"
                        style={{ borderColor: '#2a2a2a', background: '#242424' }}
                      >
                        <p className="text-[11px]" style={{ color: '#9ca3af' }}>Missing Decisions</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: '#f87171' }}>
                          {missingCount}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('questions')}
                        className="rounded-xl border p-3.5 text-left transition-colors hover:border-[#3f3f46]"
                        style={{ borderColor: '#2a2a2a', background: '#242424' }}
                      >
                        <p className="text-[11px]" style={{ color: '#9ca3af' }}>Client Questions</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: '#a78bfa' }}>
                          {questionCount}
                        </p>
                      </button>
                    </div>

                    {/* Inline Mini Chart + Quick Jump Grid */}
                    <div className={`grid gap-4 ${previewDevice === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
                      <div
                        className="rounded-xl border p-4 lg:col-span-7"
                        style={{ borderColor: '#2a2a2a', background: '#141414' }}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="text-xs font-semibold" style={{ color: '#ffffff' }}>
                            Scope Snapshot Chart
                          </h3>
                          <button
                            type="button"
                            onClick={() => setActiveTab('analytics')}
                            className="text-[11px] hover:underline"
                            style={{ color: '#8ab4f8' }}
                          >
                            Full Analytics
                          </button>
                        </div>
                        <svg viewBox="0 0 460 120" className="w-full" role="img" aria-label="Scope snapshot chart">
                          {[
                            { label: 'Confirmed', value: confirmedCount, color: '#34d399' },
                            { label: 'Unclear', value: unclearCount, color: '#fbbf24' },
                            { label: 'Missing', value: missingCount, color: '#f87171' },
                            { label: 'DoD', value: dodCount, color: '#8ab4f8' },
                            { label: 'Questions', value: questionCount, color: '#a78bfa' },
                          ].map((bar, idx) => {
                            const x = 18 + idx * 88;
                            const h = Math.max(5, Math.round((bar.value / maxBar) * 76));
                            const y = 92 - h;
                            return (
                              <g key={bar.label}>
                                <rect x={x} y={y} width="50" height={h} rx="5" fill={bar.color} fillOpacity="0.88" />
                                <text x={x + 25} y={y - 5} textAnchor="middle" fill="#e5e7eb" fontSize="11" fontWeight="600">
                                  {bar.value}
                                </text>
                                <text x={x + 25} y={110} textAnchor="middle" fill="#9ca3af" fontSize="10">
                                  {bar.label}
                                </text>
                              </g>
                            );
                          })}
                          <line x1="8" y1="92" x2="452" y2="92" stroke="#2a2a2a" strokeWidth="1" />
                        </svg>
                      </div>

                      <div className="grid grid-cols-2 gap-2 lg:col-span-5">
                        {[
                          { tab: 'brief' as StudioTab, label: 'Evidence Brief', sub: `${confirmedCount} verified`, icon: FileSearch },
                          { tab: 'plan' as StudioTab, label: 'Task Planner', sub: 'Phased tasks', icon: Kanban },
                          { tab: 'dod' as StudioTab, label: 'Definition of Done', sub: `${dodCount} linked`, icon: ListChecks },
                          { tab: 'questions' as StudioTab, label: 'Client Questions', sub: `${questionCount} drafts`, icon: MessageSquareText },
                          { tab: 'change_order' as StudioTab, label: 'Change Orders', sub: workspace?.lockedBaseline ? 'Locked' : 'Unpinned', icon: GitCompare },
                          { tab: 'blueprint' as StudioTab, label: 'IDE Blueprint', sub: '17-file pack', icon: FileCode2 },
                        ].map((card) => {
                          const Icon = card.icon;
                          return (
                            <button
                              key={card.tab}
                              type="button"
                              onClick={() => setActiveTab(card.tab)}
                              className="flex flex-col items-start rounded-xl border p-3 text-left transition-colors hover:border-[#404040] hover:bg-[#242424]"
                              style={{ borderColor: '#2a2a2a', background: '#141414' }}
                            >
                              <Icon className="h-4 w-4" style={{ color: '#8ab4f8' }} aria-hidden="true" />
                              <span className="mt-2 text-xs font-medium" style={{ color: '#ffffff' }}>
                                {card.label}
                              </span>
                              <span className="text-[10px]" style={{ color: '#9ca3af' }}>
                                {card.sub}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Verified Highlights */}
                    {brief && (
                      <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#9ca3af' }}>
                          Verified Requirements
                        </h3>
                        {brief.confirmed_items.filter((i) => !i.dismissed).slice(0, 5).map((item) => (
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
                        {(unclearCount > 0 || missingCount > 0) && (
                          <div
                            className="flex items-start gap-2 rounded-xl border p-3 text-xs"
                            style={{ borderColor: '#3f3f46', background: '#1e1b14' }}
                          >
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

            {/* 2. ANALYTICS TAB */}
            {activeTab === 'analytics' && (
              <StudioAnalyticsTab
                brief={brief}
                requestText={requestText}
                isAnalyzing={isAnalyzing}
                elapsedSeconds={elapsedSeconds}
              />
            )}

            {/* 3. EVIDENCE BRIEF TAB (Full Interactive Editor + Source Highlighter) */}
            {activeTab === 'brief' && (
              <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
                {brief && workspace ? (
                  <>
                    <BriefSummary brief={brief} cacheHitNotice={workspace.cacheHitNotice} />
                    <ValidationNotice
                      warnings={brief.validation_warnings}
                      riskAlerts={brief.risk_alerts}
                      conflicts={brief.conflicts}
                    />
                    <ExportMenu
                      brief={brief}
                      hasHumanEdits={workspace.hasHumanEdits}
                      onOpenBlueprint={() => setActiveTab('blueprint')}
                    />

                    {promoteNotice && (
                      <p
                        className="rounded-xl border px-3 py-2 text-xs"
                        style={{ borderColor: '#5c4b21', background: '#262011', color: '#fbbf24' }}
                      >
                        {promoteNotice}
                      </p>
                    )}

                    <div
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
                      style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                    >
                      <div className="flex flex-1 items-center gap-2">
                        <Search className="h-3.5 w-3.5 shrink-0" style={{ color: '#9ca3af' }} aria-hidden="true" />
                        <label htmlFor="studio-evidence-filter" className="sr-only">
                          Filter evidence items
                        </label>
                        <input
                          id="studio-evidence-filter"
                          name="studio_evidence_filter"
                          type="search"
                          value={evidenceFilter}
                          onChange={(e) => setEvidenceFilter(e.target.value)}
                          placeholder="Filter confirmed quotes, unclear terms, or missing decisions..."
                          className="w-full bg-transparent text-xs placeholder:text-[#787e87] focus:outline-none"
                          style={{ color: '#ffffff' }}
                        />
                      </div>
                      {evidenceFilter && (
                        <button
                          type="button"
                          onClick={() => setEvidenceFilter('')}
                          className="text-[11px] hover:underline"
                          style={{ color: '#8ab4f8' }}
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                      <div className="lg:col-span-5">
                        <div className="lg:sticky lg:top-4">
                          <SourceViewer
                            brief={brief}
                            activeHighlight={activeHighlight}
                            onSelectHighlight={setActiveHighlight}
                          />
                        </div>
                      </div>
                      <div className="space-y-4 lg:col-span-7">
                        <section className="br-card p-5" aria-labelledby="studio-confirmed-h">
                          <div className="mb-3 flex items-center gap-2 border-b pb-3" style={{ borderColor: '#2a2a2a' }}>
                            <CheckCircle2 className="h-4 w-4" style={{ color: '#34d399' }} aria-hidden="true" />
                            <h2 id="studio-confirmed-h" className="text-sm font-semibold">
                              Confirmed Requirements ({filteredConfirmed.filter((i) => !i.dismissed).length})
                            </h2>
                          </div>
                          {filteredConfirmed.length === 0 ? (
                            <p className="text-xs" style={{ color: '#9ca3af' }}>
                              No confirmed items match.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {filteredConfirmed.map((item) => (
                                <ConfirmedItemCard
                                  key={item.id}
                                  item={item}
                                  readOnly={workspace.isReadOnly}
                                  isActive={activeHighlight?.type === 'confirmed' && activeHighlight.id === item.id}
                                  onSelect={() =>
                                    setActiveHighlight(
                                      activeHighlight?.type === 'confirmed' && activeHighlight.id === item.id
                                        ? null
                                        : { type: 'confirmed', id: item.id }
                                    )
                                  }
                                  onEdit={(patch) => workspace.onUpdateConfirmed(item.id, patch)}
                                  onReclassify={() => workspace.onReclassifyConfirmed(item.id)}
                                  onToggleDismiss={() => workspace.onToggleDismissConfirmed(item.id)}
                                />
                              ))}
                            </div>
                          )}
                        </section>

                        <section className="br-card p-5" aria-labelledby="studio-unclear-h">
                          <div className="mb-3 flex items-center gap-2 border-b pb-3" style={{ borderColor: '#2a2a2a' }}>
                            <AlertTriangle className="h-4 w-4" style={{ color: '#fbbf24' }} aria-hidden="true" />
                            <h2 id="studio-unclear-h" className="text-sm font-semibold">
                              Unclear Terms ({filteredUnclear.filter((i) => !i.dismissed).length})
                            </h2>
                          </div>
                          {filteredUnclear.length === 0 ? (
                            <p className="text-xs" style={{ color: '#9ca3af' }}>
                              No ambiguous phrases flagged.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {filteredUnclear.map((item) => (
                                <UnclearItemCard
                                  key={item.id}
                                  item={item}
                                  readOnly={workspace.isReadOnly}
                                  isActive={activeHighlight?.type === 'unclear' && activeHighlight.id === item.id}
                                  onSelect={() =>
                                    item.source_quote
                                      ? setActiveHighlight(
                                          activeHighlight?.type === 'unclear' && activeHighlight.id === item.id
                                            ? null
                                            : { type: 'unclear', id: item.id }
                                        )
                                      : undefined
                                  }
                                  onEdit={(patch) => workspace.onUpdateUnclear(item.id, patch)}
                                  onPromote={() => {
                                    const ok = workspace.onPromoteUnclear(item.id);
                                    if (!ok) {
                                      setPromoteNotice(
                                        'Cannot promote an unclear item without a verified source quote.'
                                      );
                                      window.setTimeout(() => setPromoteNotice(null), 3500);
                                    }
                                  }}
                                  onToggleDismiss={() => workspace.onToggleDismissUnclear(item.id)}
                                  canPromote={Boolean(item.source_quote)}
                                />
                              ))}
                            </div>
                          )}
                        </section>

                        <section className="br-card p-5" aria-labelledby="studio-missing-h">
                          <div className="mb-3 flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: '#2a2a2a' }}>
                            <div className="flex items-center gap-2">
                              <HelpCircle className="h-4 w-4" style={{ color: '#9ca3af' }} aria-hidden="true" />
                              <h2 id="studio-missing-h" className="text-sm font-semibold">
                                Missing Decisions ({filteredMissing.filter((i) => !i.dismissed).length})
                              </h2>
                            </div>
                            {!workspace.isReadOnly && (
                              <button
                                type="button"
                                onClick={() => setShowAddMissing((v) => !v)}
                                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-white/5"
                                style={{ borderColor: '#3a3a3a', color: '#ffffff' }}
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                Add gap
                              </button>
                            )}
                          </div>

                          {!workspace.isReadOnly && showAddMissing && (
                            <div className="mb-3 space-y-2 rounded-xl border p-3" style={{ borderColor: '#3a3a3a', background: '#141414' }}>
                              <input
                                id="studio-new-missing-field"
                                name="studio_new_missing_field"
                                type="text"
                                value={newMissingField}
                                onChange={(e) => setNewMissingField(e.target.value)}
                                placeholder="Missing topic (e.g., Hosting & domain ownership)"
                                aria-label="New missing decision topic"
                                className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                                style={{ borderColor: '#3a3a3a', background: '#1f1f1f', color: '#ffffff' }}
                              />
                              <input
                                id="studio-new-missing-why"
                                name="studio_new_missing_why"
                                type="text"
                                value={newMissingWhy}
                                onChange={(e) => setNewMissingWhy(e.target.value)}
                                placeholder="Why it matters (optional)"
                                aria-label="Why this missing decision matters"
                                className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                                style={{ borderColor: '#3a3a3a', background: '#1f1f1f', color: '#ffffff' }}
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!newMissingField.trim()) return;
                                    workspace.onAddMissing(newMissingField.trim(), newMissingWhy.trim());
                                    setNewMissingField('');
                                    setNewMissingWhy('');
                                    setShowAddMissing(false);
                                  }}
                                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-white"
                                  style={{ background: '#2563eb' }}
                                >
                                  Add
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowAddMissing(false)}
                                  className="rounded-lg border px-2.5 py-1 text-xs"
                                  style={{ borderColor: '#3a3a3a', color: '#e5e7eb' }}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}

                          {filteredMissing.length === 0 ? (
                            <p className="text-xs" style={{ color: '#9ca3af' }}>
                              No missing decisions flagged.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {filteredMissing.map((item) => (
                                <MissingDecisionCard
                                  key={item.id}
                                  item={item}
                                  readOnly={workspace.isReadOnly}
                                  onEdit={(patch) => workspace.onUpdateMissing(item.id, patch)}
                                  onToggleDismiss={() => workspace.onToggleDismissMissing(item.id)}
                                />
                              ))}
                            </div>
                          )}
                        </section>
                      </div>
                    </div>

                    <ScopeBoundariesPanel
                      exclusions={
                        brief.exclusions ??
                        buildDefaultScopeExclusions(
                          brief.decision_gate.project_type,
                          brief.confirmed_items.filter((c) => !c.dismissed && c.verified).map((c) => c.detail)
                        )
                      }
                      boundaryClauses={brief.boundary_clauses ?? buildDraftBoundaryClauses(brief)}
                      readOnly={workspace.isReadOnly}
                      onAddExclusion={workspace.onAddExclusion}
                      onToggleDismissExclusion={workspace.onToggleDismissExclusion}
                      onUpdateBoundaryClause={workspace.onUpdateBoundaryClause}
                    />
                  </>
                ) : (
                  <p className="text-xs" style={{ color: '#9ca3af' }}>
                    Run analysis first to inspect and edit the Evidence Brief.
                  </p>
                )}
              </div>
            )}

            {/* 4. TASK PLAN TAB */}
            {activeTab === 'plan' && (
              <div className="mx-auto max-w-6xl p-4 sm:p-6">
                {brief ? (
                  <TaskPlanView
                    brief={brief}
                    onFocusConfirmed={(id) => {
                      setActiveHighlight({ type: 'confirmed', id });
                      setActiveTab('brief');
                    }}
                  />
                ) : (
                  <p className="text-xs" style={{ color: '#9ca3af' }}>
                    Run analysis first to generate the deterministic Task Plan.
                  </p>
                )}
              </div>
            )}

            {/* 5. DEFINITION OF DONE TAB */}
            {activeTab === 'dod' && (
              <div className="mx-auto max-w-4xl p-4 sm:p-6">
                {brief && workspace ? (
                  <DefinitionOfDoneList
                    items={brief.definition_of_done}
                    readOnly={workspace.isReadOnly}
                    onToggleChecked={workspace.onToggleDodChecked}
                    onUpdateText={workspace.onUpdateDodText}
                    onToggleDismiss={workspace.onToggleDismissDod}
                    onFocusConfirmed={(id) => {
                      setActiveHighlight({ type: 'confirmed', id });
                      setActiveTab('brief');
                    }}
                  />
                ) : (
                  <p className="text-xs" style={{ color: '#9ca3af' }}>
                    Run analysis first to inspect Definition of Done items.
                  </p>
                )}
              </div>
            )}

            {/* 6. CLIENT QUESTIONS TAB */}
            {activeTab === 'questions' && (
              <div className="mx-auto max-w-4xl p-4 sm:p-6">
                {brief && workspace ? (
                  <ClientQuestionsList
                    questions={brief.client_questions}
                    readOnly={workspace.isReadOnly}
                    onUpdate={workspace.onUpdateQuestion}
                    onToggleDismiss={workspace.onToggleDismissQuestion}
                    onAdd={workspace.onAddQuestion}
                    onOpenPlugins={() => setActiveTab('plugins')}
                  />
                ) : (
                  <p className="text-xs" style={{ color: '#9ca3af' }}>
                    Run analysis first to inspect generated Client Questions.
                  </p>
                )}
              </div>
            )}

            {/* 6b. CLIENT PLUGINS & REPLY MATCHER TAB */}
            {activeTab === 'plugins' && (
              <div className="mx-auto max-w-5xl p-4 sm:p-6">
                {brief && workspace ? (
                  <ClientPluginsPanel
                    brief={brief}
                    readOnly={workspace.isReadOnly}
                    onApproveResolution={workspace.onApproveReplyResolution}
                  />
                ) : (
                  <p className="text-xs" style={{ color: '#9ca3af' }}>
                    Run analysis first to prepare WhatsApp, Email, Instagram, or Telegram drafts.
                  </p>
                )}
              </div>
            )}

            {/* 7. CHANGE ORDERS TAB */}
            {activeTab === 'change_order' && (
              <div className="mx-auto max-w-5xl p-4 sm:p-6">
                {workspace ? (
                  <ChangeOrderView
                    currentBrief={brief}
                    lockedBaseline={workspace.lockedBaseline}
                    lockedBaselineAt={workspace.lockedBaselineAt}
                    onLockBaseline={workspace.onLockBaseline}
                    onUnlockBaseline={workspace.onUnlockBaseline}
                    selectedProvider={workspace.selectedProvider}
                    readOnly={workspace.isReadOnly}
                    canLockBaseline={workspace.canLockBaseline}
                  />
                ) : (
                  <p className="text-xs" style={{ color: '#9ca3af' }}>
                    Change Orders require an active workspace session.
                  </p>
                )}
              </div>
            )}

            {/* 8. IDE BLUEPRINT TAB (17-File Pack) */}
            {activeTab === 'blueprint' && (
              <div className="mx-auto max-w-5xl p-4 sm:p-6">
                {brief ? (
                  <AgentPromptView
                    brief={brief}
                    lockedBaseline={workspace?.lockedBaseline ?? null}
                  />
                ) : (
                  <p className="text-xs" style={{ color: '#9ca3af' }}>
                    Run analysis first to compile the 17-file IDE Blueprint Pack.
                  </p>
                )}
              </div>
            )}

            {/* 9. HISTORY TAB */}
            {activeTab === 'history' && (
              <div className="mx-auto max-w-4xl p-4 sm:p-6">
                {workspace ? (
                  <AuditTrail
                    events={workspace.auditLog}
                    gateEvents={workspace.gateEvents}
                    isLoadingGateEvents={workspace.isLoadingGateEvents}
                  />
                ) : (
                  <p className="text-xs" style={{ color: '#9ca3af' }}>
                    No audit trail available yet.
                  </p>
                )}
              </div>
            )}

            {/* 10. FILES TAB */}
            {activeTab === 'files' && (
              <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
                <div>
                  <h2 className="text-base font-semibold" style={{ color: '#ffffff' }}>
                    Generated Project Artifacts
                  </h2>
                  <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
                    Synced live with every edit in your unified Studio. Click any file to inspect in Code view.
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

            {/* 11. CODE TAB */}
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
