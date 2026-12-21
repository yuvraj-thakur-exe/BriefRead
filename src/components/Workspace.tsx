'use client';

import { useMemo, useRef, useState } from 'react';
import {
  FileCheck2,
  Plus,
  Split,
  FileSearch,
  ListChecks,
  MessageSquareText,
  History,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
  LayoutGrid,
  X,
  ArrowLeft,
  Globe,
  Kanban,
  GitCompare,
  Lock,
  Unlock,
} from 'lucide-react';
import { runLocalPrecheck } from '@/lib/domain/precheck';
import { computeCacheKey } from '@/lib/domain/normalize';
import {
  PROMPT_VERSION,
  SCHEMA_VERSION,
  type ApiErrorResponse,
  type BriefResponse,
} from '@/lib/schemas/brief';
import { SAMPLE_REQUESTS, type SampleRequest } from '@/lib/domain/samples';
import { apiUrl } from '@/lib/api-client';
import { useBriefStore } from '@/store/brief-store';
import { ProviderStatus } from '@/components/ProviderStatus';
import { StudioComposer } from '@/components/StudioComposer';
import { DecisionGateView } from '@/components/DecisionGateView';
import { ResearchView } from '@/components/ResearchView';
import { TaskPlanView } from '@/components/TaskPlanView';
import { ChangeOrderView } from '@/components/ChangeOrderView';
import { BriefSummary } from '@/components/BriefSummary';
import { SourceViewer } from '@/components/SourceViewer';
import { ValidationNotice } from '@/components/ValidationNotice';
import {
  ConfirmedItemCard,
  UnclearItemCard,
  MissingDecisionCard,
} from '@/components/RequirementCard';
import { DefinitionOfDoneList } from '@/components/DefinitionOfDoneList';
import { ClientQuestionsList } from '@/components/ClientQuestionsList';
import { AuditTrail } from '@/components/AuditTrail';
import { ExportMenu } from '@/components/ExportMenu';

type NavView =
  | 'home'
  | 'decisions'
  | 'research'
  | 'brief'
  | 'plan'
  | 'dod'
  | 'questions'
  | 'change_order'
  | 'history'
  | 'samples';

export function Workspace() {
  const {
    sourceDraft,
    brief,
    lockedBaseline,
    lockedBaselineAt,
    auditLog,
    sessionCache,
    activeHighlight,
    errorState,
    isAnalyzing,
    cacheHitNotice,
    setSourceDraft,
    setAnalyzing,
    setError,
    setActiveHighlight,
    loadBriefResult,
    lockCurrentBaseline,
    unlockBaseline,
    clearWorkspace,
    updateConfirmedItem,
    toggleDismissConfirmed,
    reclassifyConfirmedToUnclear,
    updateUnclearItem,
    toggleDismissUnclear,
    reclassifyUnclearToConfirmed,
    updateMissingDecision,
    toggleDismissMissing,
    addMissingDecision,
    toggleDodChecked,
    updateDodText,
    toggleDismissDod,
    updateQuestion,
    toggleDismissQuestion,
    addClientQuestion,
  } = useBriefStore();

  const abortRef = useRef<AbortController | null>(null);
  const [activeView, setActiveView] = useState<NavView>('home');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<
    'default' | 'gemini' | 'openrouter' | 'groq'
  >('default');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [showAddMissing, setShowAddMissing] = useState(false);
  const [newMissingField, setNewMissingField] = useState('');
  const [newMissingWhy, setNewMissingWhy] = useState('');

  const precheck = useMemo(() => runLocalPrecheck(sourceDraft), [sourceDraft]);
  const hasHumanEdits = useMemo(
    () => auditLog.some((e) => e.actor === 'human'),
    [auditLog]
  );

  const sessionHistory = useMemo(
    () => Object.values(sessionCache).reverse(),
    [sessionCache]
  );

  const handleSelectSample = (sample: SampleRequest) => {
    setSourceDraft(sample.text);
    setError(null);
    setActiveView('home');
    setInlineNotice(`Loaded sample: ${sample.label}. Click Analyze or press Ctrl+Enter.`);
  };

  const handleAnalyze = async () => {
    setInlineNotice(null);

    if (precheck.is_empty && attachments.length === 0) {
      setError({
        code: 'INVALID_REQUEST',
        message: 'Please paste a client project request or attach at least one file before analyzing.',
        retryable: false,
      });
      return;
    }

    if (precheck.is_too_long) {
      setError({
        code: 'REQUEST_TOO_LARGE',
        message: 'This request exceeds the 20,000 character limit. Please shorten it first.',
        retryable: false,
      });
      return;
    }

    const canUseCache = attachments.length === 0;
    const cacheKey = canUseCache
      ? await computeCacheKey({
          originalRequest: sourceDraft,
          schemaVersion: SCHEMA_VERSION,
          promptVersion: PROMPT_VERSION,
          provider: selectedProvider,
          model: selectedProvider,
        })
      : undefined;

    if (cacheKey) {
      const cached = sessionCache[cacheKey];
      if (cached) {
        loadBriefResult(cached, cacheKey, true);
        setActiveView('brief');
        setInlineNotice('Loaded identical request from session cache.');
        return;
      }
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAnalyzing(true);
    setError(null);

    try {
      let response: Response;
      if (attachments.length > 0) {
        const formData = new FormData();
        formData.append('original_request', sourceDraft);
        if (selectedProvider !== 'default') {
          formData.append('preferred_provider', selectedProvider);
        }
        for (const file of attachments) {
          formData.append('files', file);
        }
        response = await fetch(apiUrl('/api/extract'), {
          method: 'POST',
          signal: controller.signal,
          body: formData,
        });
      } else {
        response = await fetch(apiUrl('/api/extract'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            original_request: sourceDraft,
            ...(selectedProvider !== 'default'
              ? { options: { preferred_provider: selectedProvider } }
              : {}),
          }),
        });
      }

      const payload = (await response.json()) as BriefResponse | ApiErrorResponse;

      if (!response.ok || 'error' in payload) {
        const err =
          'error' in payload
            ? payload.error
            : {
                code: 'INTERNAL_ERROR',
                message: 'Analysis failed unexpectedly. Your original request is preserved.',
                retryable: true,
              };
        setError(err);
        return;
      }

      loadBriefResult(payload, cacheKey, false);
      setActiveView('brief');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setInlineNotice('Analysis canceled. Your original request is preserved.');
        return;
      }
      setError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: 'Could not reach the analysis endpoint. Your original request remains preserved.',
        retryable: true,
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleReset = () => {
    if (brief || sourceDraft.trim().length > 0 || attachments.length > 0) {
      const ok = window.confirm(
        'Clear the current client request, attached files, extracted brief, and session audit trail?'
      );
      if (!ok) return;
    }
    clearWorkspace();
    setAttachments([]);
    setInlineNotice(null);
    setActiveView('home');
  };

  const handleAddMissing = () => {
    if (!newMissingField.trim()) return;
    addMissingDecision(newMissingField.trim(), newMissingWhy.trim());
    setNewMissingField('');
    setNewMissingWhy('');
    setShowAddMissing(false);
  };

  const navItems: Array<{
    group: 'EXPLORE' | 'WORKSPACE';
    items: Array<{ id: NavView; label: string; icon: typeof Plus; badge?: string }>;
  }> = [
    {
      group: 'EXPLORE',
      items: [
        { id: 'home', label: 'New brief', icon: Plus },
        { id: 'decisions', label: 'Decisions', icon: Split },
        { id: 'research', label: 'Web Research', icon: Globe },
        { id: 'samples', label: 'Samples', icon: LayoutGrid },
      ],
    },
    {
      group: 'WORKSPACE',
      items: [
        {
          id: 'brief',
          label: 'Evidence Brief',
          icon: FileSearch,
          badge: brief ? String(brief.confirmed_items.length) : undefined,
        },
        {
          id: 'plan',
          label: 'Task Plan',
          icon: Kanban,
        },
        {
          id: 'dod',
          label: 'Definition of Done',
          icon: ListChecks,
          badge: brief ? String(brief.definition_of_done.length) : undefined,
        },
        {
          id: 'questions',
          label: 'Client Questions',
          icon: MessageSquareText,
          badge: brief ? String(brief.client_questions.length) : undefined,
        },
        {
          id: 'change_order',
          label: 'Change Orders',
          icon: GitCompare,
          badge: lockedBaseline ? 'Locked' : undefined,
        },
        {
          id: 'history',
          label: 'History',
          icon: History,
          badge: auditLog.length > 0 ? String(auditLog.length) : undefined,
        },
      ],
    },
  ];

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--color-canvas)' }}>
      {/* Exact Google AI Studio Seamless Left Sidebar (220px, #191919, 1px #262626) */}
      <aside
        className="sticky top-0 flex h-screen shrink-0 flex-col border-r transition-all duration-150 no-print"
        style={{
          width: sidebarOpen ? 220 : 60,
          background: 'var(--color-sidebar)',
          borderColor: 'var(--color-sidebar-border)',
        }}
        aria-label="BriefReady navigation"
      >
        {/* Sidebar Brand Row */}
        <div className="flex h-14 items-center justify-between px-3">
          {sidebarOpen && (
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="flex items-center gap-2 px-0.5 text-left"
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded-[7px]"
                style={{ background: 'linear-gradient(135deg, #2b4c7e 0%, #1c5f50 100%)' }}
              >
                <FileCheck2 className="h-3.5 w-3.5 text-[#fcfcfc]" aria-hidden="true" />
              </span>
              <span className="text-[14px] font-semibold tracking-tight" style={{ color: '#fcfcfc' }}>
                BriefReady
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors hover:bg-white/5"
            style={{ color: '#8c8c8c' }}
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation Groups (exact 8px padding, 16px group gap, 32px item height, 12px radius) */}
        <nav className="flex-1 overflow-y-auto px-2 py-1">
          {navItems.map((section, groupIdx) => (
            <div key={section.group} className={groupIdx > 0 ? 'mt-4' : ''}>
              {sidebarOpen && (
                <p
                  className="px-2 py-1 text-[12px] font-normal uppercase leading-[18px] tracking-[0.4px]"
                  style={{ color: '#575757' }}
                >
                  {section.group}
                </p>
              )}
              <div className="space-y-[2px]">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveView(item.id)}
                      title={!sidebarOpen ? item.label : undefined}
                      className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors ${
                        sidebarOpen ? 'justify-between' : 'justify-center'
                      } ${active ? '' : 'hover:bg-white/[0.04]'}`}
                      style={{
                        background: active ? '#2a2a2a' : 'transparent',
                        color: active ? '#d4d4d4' : '#8c8c8c',
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                        {sidebarOpen && <span className="truncate">{item.label}</span>}
                      </span>
                      {sidebarOpen && item.badge && (
                        <span
                          className="rounded-full px-1.5 font-mono text-[10px]"
                          style={{ color: '#8c8c8c' }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Pinned Provider Status + Utility Controls */}
        <div
          className="space-y-2.5 border-t p-3"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <ProviderStatus compact={!sidebarOpen} />
          <div className={`flex items-center ${sidebarOpen ? 'justify-between px-1' : 'justify-center'}`}>
            {sidebarOpen && (
              <span className="truncate whitespace-nowrap text-[11px]" style={{ color: '#787e87' }}>
                We Code Coders
              </span>
            )}
            <div className="flex items-center gap-1">
              {sidebarOpen && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-md p-1.5 transition-colors hover:bg-white/10"
                  style={{ color: 'var(--color-muted)' }}
                  title="Reset workspace"
                  aria-label="Reset workspace"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="rounded-md p-1.5 transition-colors hover:bg-white/10"
                style={{ color: 'var(--color-muted)' }}
                title="Provider & privacy settings"
                aria-label="Open settings"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Studio Content Surface */}
      <div className="min-w-0 flex-1">
        {/* Minimal Floating Top-Right Gear (exact AI Studio aesthetic) */}
        <div className="pointer-events-none sticky top-0 z-10 flex justify-end px-5 py-3 no-print">
          <div className="pointer-events-auto flex items-center gap-2">
            {isAnalyzing && (
              <span
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium"
                style={{
                  borderColor: '#36548a',
                  background: 'var(--color-primary-soft)',
                  color: 'var(--color-primary)',
                }}
              >
                Analyzing with {selectedProvider === 'default' ? 'Gemini' : selectedProvider}...
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="underline"
                >
                  Cancel
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-[12px] border transition-colors hover:bg-[#3a3a3a]"
              style={{
                borderColor: '#333333',
                background: '#323232',
                color: '#fcfcfc',
              }}
              aria-label="Workspace settings"
              title="Provider & privacy settings"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Print-only Document Header */}
        <div className="print-only mb-4 border-b border-slate-300 px-2 pb-4 pt-2">
          <h1 className="text-2xl font-bold text-slate-900">BriefReady — Project Scoping Brief</h1>
          <p className="mt-1 text-xs text-slate-600">
            Scoping aid generated under Zero-Assumption rules. Unstated items remain To be confirmed.
          </p>
        </div>

        <main className="mx-auto max-w-[1320px] px-8 pb-12">
          {/* Global Recoverable Error Banner */}
          {errorState && (
            <div
              className="mx-auto mb-5 flex max-w-4xl items-start justify-between gap-4 rounded-xl border p-4 no-print"
              style={{
                borderColor: 'var(--color-danger-border)',
                background: 'var(--color-danger-soft)',
              }}
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-danger)' }} aria-hidden="true" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold" style={{ color: 'var(--color-danger)' }}>
                    {errorState.code}
                    {errorState.request_id ? ` · ${errorState.request_id}` : ''}
                  </p>
                  <p style={{ color: 'var(--color-ink)' }}>{errorState.message}</p>
                </div>
              </div>
              {errorState.retryable && (
                <button
                  type="button"
                  onClick={() => void handleAnalyze()}
                  className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                  style={{
                    borderColor: 'var(--color-danger-border)',
                    color: 'var(--color-danger)',
                  }}
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {inlineNotice && !errorState && activeView === 'home' && (
            <div
              className="mx-auto mb-3 max-w-3xl rounded-full border px-4 py-1.5 text-center text-xs no-print"
              style={{
                borderColor: 'var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-muted)',
              }}
            >
              {inlineNotice}
            </div>
          )}

          {/* VIEW 1: Centered AI Studio Landing Composer */}
          {activeView === 'home' && (
            <StudioComposer
              value={sourceDraft}
              onChange={setSourceDraft}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
              precheck={precheck}
              selectedProvider={selectedProvider}
              onProviderChange={setSelectedProvider}
              isAnalyzing={isAnalyzing}
              onAnalyze={() => void handleAnalyze()}
              onOpenDecisionGate={() => setActiveView('decisions')}
              onOpenSamples={() => setActiveView('samples')}
              onSelectSample={handleSelectSample}
              sessionHistory={sessionHistory}
              onLoadHistoryItem={(item) => {
                loadBriefResult(item, undefined, true);
                setActiveView('brief');
              }}
            />
          )}

          {/* VIEW 2: Standalone Decision Gate (gemini-decision-2) */}
          {activeView === 'decisions' && (
            <DecisionGateView
              initialText={sourceDraft}
              onUseForBrief={(t) => {
                setSourceDraft(t);
                setActiveView('home');
              }}
            />
          )}

          {/* VIEW 2B: Free DuckDuckGo Web Research */}
          {activeView === 'research' && <ResearchView brief={brief} />}

          {/* VIEW 2C: Baseline-Locked Change-Order Comparator */}
          {activeView === 'change_order' && (
            <ChangeOrderView
              currentBrief={brief}
              lockedBaseline={lockedBaseline}
              lockedBaselineAt={lockedBaselineAt}
              onLockBaseline={lockCurrentBaseline}
              onUnlockBaseline={unlockBaseline}
              selectedProvider={selectedProvider}
            />
          )}

          {/* VIEW 3: Sample Requests Gallery */}
          {activeView === 'samples' && (
            <div className="mx-auto max-w-5xl space-y-5 py-2">
              <div>
                <h1 className="text-xl font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Synthetic Sample Requests
                </h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
                  Test Zero-Assumption extraction, quote verification, and adversarial prompt-injection defenses safely.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {SAMPLE_REQUESTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSelectSample(sample)}
                    className="br-card flex flex-col items-start p-5 text-left transition-colors hover:border-[#4b5059]"
                  >
                    <span
                      className="mb-2 rounded-full border px-2 py-0.5 font-mono text-[10px]"
                      style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
                    >
                      {sample.category}
                    </span>
                    <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                      {sample.label}
                    </h2>
                    <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                      {sample.description}
                    </p>
                    <p
                      className="mt-3 w-full rounded-lg border p-2.5 font-mono text-[11px] leading-relaxed"
                      style={{
                        borderColor: 'var(--color-border)',
                        background: 'var(--color-canvas)',
                        color: 'var(--color-muted)',
                      }}
                    >
                      {sample.text}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VIEWS 4-8: Extracted Brief, Task Plan, DoD, Questions, History */}
          {(activeView === 'brief' ||
            activeView === 'plan' ||
            activeView === 'dod' ||
            activeView === 'questions' ||
            activeView === 'history') &&
            (brief ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3 no-print">
                  <button
                    type="button"
                    onClick={() => setActiveView('home')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium transition-colors hover:underline"
                    style={{ color: 'var(--color-muted)' }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to composer
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveView('research')}
                      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
                      style={{
                        borderColor: 'var(--color-border-strong)',
                        background: 'var(--color-surface)',
                        color: 'var(--color-ink)',
                      }}
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      DuckDuckGo Research
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('plan')}
                      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
                      style={{
                        borderColor: 'var(--color-border-strong)',
                        background: 'var(--color-surface)',
                        color: 'var(--color-ink)',
                      }}
                    >
                      <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
                      Task Plan
                    </button>
                    {lockedBaseline ? (
                      <button
                        type="button"
                        onClick={() => setActiveView('change_order')}
                        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium"
                        style={{
                          borderColor: 'var(--color-confirmed-border)',
                          background: 'var(--color-confirmed-soft)',
                          color: 'var(--color-confirmed)',
                        }}
                      >
                        <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                        Baseline Locked · Compare Changes
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={lockCurrentBaseline}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#141416] hover:brightness-95"
                        style={{ background: '#f1f3f5' }}
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        Lock Baseline
                      </button>
                    )}
                  </div>
                </div>

                {/* Visual Scoping Pipeline Progress Strip (self-explaining for live demos) */}
                <ol
                  className="flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-[11px] font-medium no-print"
                  style={{ borderColor: 'var(--color-border)', background: '#1f1f1f' }}
                  aria-label="Project scoping workflow progress"
                >
                  {[
                    { label: '1. Input', done: true },
                    { label: '2. Decision 2', done: Boolean(brief.decision_2_signals) },
                    { label: '3. Quote Verify', done: brief.confirmed_items.length > 0 },
                    { label: '4. Review & Plan', done: brief.definition_of_done.length > 0 },
                    { label: '5. Locked Baseline', done: Boolean(lockedBaseline) },
                    { label: '6. Export / Prompt', done: true },
                  ].map((step) => (
                    <li
                      key={step.label}
                      className="flex items-center gap-1.5 whitespace-nowrap"
                      style={{ color: step.done ? 'var(--color-confirmed)' : 'var(--color-muted)' }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: step.done ? 'var(--color-confirmed)' : '#444444' }}
                        aria-hidden="true"
                      />
                      {step.label}
                    </li>
                  ))}
                </ol>

                {activeView === 'brief' && (
                  <>
                    <BriefSummary brief={brief} cacheHitNotice={cacheHitNotice} />
                    <ValidationNotice
                      warnings={brief.validation_warnings}
                      riskAlerts={brief.risk_alerts}
                      conflicts={brief.conflicts}
                    />
                    <ExportMenu brief={brief} hasHumanEdits={hasHumanEdits} />

                    <div className="grid grid-cols-12 gap-5 print-full-width">
                      <div className="col-span-5 print-full-width">
                        <div className="sticky top-6">
                          <SourceViewer
                            brief={brief}
                            activeHighlight={activeHighlight}
                            onSelectHighlight={setActiveHighlight}
                          />
                        </div>
                      </div>

                      <div className="col-span-7 space-y-4 print-full-width">
                        <section className="br-card p-5" aria-labelledby="confirmed-heading">
                          <div
                            className="mb-3 flex items-center gap-2 border-b pb-3"
                            style={{ borderColor: 'var(--color-border)' }}
                          >
                            <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                            <h2 id="confirmed-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                              Confirmed Requirements ({brief.confirmed_items.filter((i) => !i.dismissed).length})
                            </h2>
                          </div>
                          {brief.confirmed_items.length === 0 ? (
                            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                              No items passed deterministic source-quote verification.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {brief.confirmed_items.map((item) => (
                                <ConfirmedItemCard
                                  key={item.id}
                                  item={item}
                                  isActive={
                                    activeHighlight?.type === 'confirmed' && activeHighlight.id === item.id
                                  }
                                  onSelect={() =>
                                    setActiveHighlight(
                                      activeHighlight?.type === 'confirmed' && activeHighlight.id === item.id
                                        ? null
                                        : { type: 'confirmed', id: item.id }
                                    )
                                  }
                                  onEdit={(patch) => updateConfirmedItem(item.id, patch)}
                                  onReclassify={() => reclassifyConfirmedToUnclear(item.id)}
                                  onToggleDismiss={() => toggleDismissConfirmed(item.id)}
                                />
                              ))}
                            </div>
                          )}
                        </section>

                        <section className="br-card p-5" aria-labelledby="unclear-heading">
                          <div
                            className="mb-3 flex items-center gap-2 border-b pb-3"
                            style={{ borderColor: 'var(--color-border)' }}
                          >
                            <AlertTriangle className="h-4 w-4" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
                            <h2 id="unclear-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                              Unclear Terms ({brief.unclear_items.filter((i) => !i.dismissed).length})
                            </h2>
                          </div>
                          {brief.unclear_items.length === 0 ? (
                            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                              No ambiguous phrases flagged.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {brief.unclear_items.map((item) => (
                                <UnclearItemCard
                                  key={item.id}
                                  item={item}
                                  isActive={
                                    activeHighlight?.type === 'unclear' && activeHighlight.id === item.id
                                  }
                                  onSelect={() =>
                                    item.source_quote
                                      ? setActiveHighlight(
                                          activeHighlight?.type === 'unclear' && activeHighlight.id === item.id
                                            ? null
                                            : { type: 'unclear', id: item.id }
                                        )
                                      : undefined
                                  }
                                  onEdit={(patch) => updateUnclearItem(item.id, patch)}
                                  onPromote={() => {
                                    const ok = reclassifyUnclearToConfirmed(item.id);
                                    if (!ok) {
                                      setInlineNotice(
                                        'Cannot promote an unclear item without a verified source quote.'
                                      );
                                    }
                                  }}
                                  onToggleDismiss={() => toggleDismissUnclear(item.id)}
                                  canPromote={Boolean(item.source_quote)}
                                />
                              ))}
                            </div>
                          )}
                        </section>

                        <section className="br-card p-5" aria-labelledby="missing-heading">
                          <div
                            className="mb-3 flex items-center justify-between gap-2 border-b pb-3"
                            style={{ borderColor: 'var(--color-border)' }}
                          >
                            <div className="flex items-center gap-2">
                              <HelpCircle className="h-4 w-4" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
                              <h2 id="missing-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                                Missing Decisions ({brief.missing_decisions.filter((i) => !i.dismissed).length})
                              </h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowAddMissing((v) => !v)}
                              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium no-print hover:bg-white/5"
                              style={{
                                borderColor: 'var(--color-border-strong)',
                                color: 'var(--color-ink)',
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              Add gap
                            </button>
                          </div>

                          {showAddMissing && (
                            <div
                              className="mb-3 space-y-2 rounded-xl border p-3 no-print"
                              style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)' }}
                            >
                              <input
                                type="text"
                                value={newMissingField}
                                onChange={(e) => setNewMissingField(e.target.value)}
                                placeholder="Missing topic (e.g., Hosting & domain ownership)"
                                aria-label="New missing decision topic"
                                className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                                style={{
                                  borderColor: 'var(--color-border-strong)',
                                  background: 'var(--color-surface)',
                                  color: 'var(--color-ink)',
                                }}
                              />
                              <input
                                type="text"
                                value={newMissingWhy}
                                onChange={(e) => setNewMissingWhy(e.target.value)}
                                placeholder="Why it matters (optional)"
                                aria-label="Why this missing decision matters"
                                className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                                style={{
                                  borderColor: 'var(--color-border-strong)',
                                  background: 'var(--color-surface)',
                                  color: 'var(--color-ink)',
                                }}
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={handleAddMissing}
                                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-white"
                                  style={{ background: 'var(--color-primary-solid)' }}
                                >
                                  Add
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowAddMissing(false)}
                                  className="rounded-lg border px-2.5 py-1 text-xs"
                                  style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}

                          {brief.missing_decisions.length === 0 ? (
                            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                              No missing decisions flagged.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {brief.missing_decisions.map((item) => (
                                <MissingDecisionCard
                                  key={item.id}
                                  item={item}
                                  onEdit={(patch) => updateMissingDecision(item.id, patch)}
                                  onToggleDismiss={() => toggleDismissMissing(item.id)}
                                />
                              ))}
                            </div>
                          )}
                        </section>
                      </div>
                    </div>

                    <DefinitionOfDoneList
                      items={brief.definition_of_done}
                      onToggleChecked={toggleDodChecked}
                      onUpdateText={updateDodText}
                      onToggleDismiss={toggleDismissDod}
                      onFocusConfirmed={(id) => setActiveHighlight({ type: 'confirmed', id })}
                    />

                    <ClientQuestionsList
                      questions={brief.client_questions}
                      onUpdate={updateQuestion}
                      onToggleDismiss={toggleDismissQuestion}
                      onAdd={addClientQuestion}
                    />

                    <div className="no-print">
                      <AuditTrail events={auditLog} />
                    </div>
                  </>
                )}

                {activeView === 'plan' && (
                  <TaskPlanView
                    brief={brief}
                    onFocusConfirmed={(id) => {
                      setActiveHighlight({ type: 'confirmed', id });
                      setActiveView('brief');
                    }}
                  />
                )}

                {activeView === 'dod' && (
                  <DefinitionOfDoneList
                    items={brief.definition_of_done}
                    onToggleChecked={toggleDodChecked}
                    onUpdateText={updateDodText}
                    onToggleDismiss={toggleDismissDod}
                    onFocusConfirmed={(id) => {
                      setActiveHighlight({ type: 'confirmed', id });
                      setActiveView('brief');
                    }}
                  />
                )}

                {activeView === 'questions' && (
                  <ClientQuestionsList
                    questions={brief.client_questions}
                    onUpdate={updateQuestion}
                    onToggleDismiss={toggleDismissQuestion}
                    onAdd={addClientQuestion}
                  />
                )}

                {activeView === 'history' && <AuditTrail events={auditLog} />}
              </div>
            ) : (
              <section className="br-card mx-auto mt-12 max-w-xl p-8 text-center">
                <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                  No brief analyzed yet
                </h2>
                <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                  Start from the composer to paste a client message or attach a PDF, DOCX, text, image, or audio file.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('home')}
                  className="mt-4 rounded-full px-4 py-2 text-xs font-semibold text-white"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  Open Composer
                </button>
              </section>
            ))}
        </main>
      </div>

      {/* Settings Modal (provider selection & privacy rules — never exposes secrets) */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="br-card w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="settings-title" className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                Workspace Settings
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-1 hover:bg-white/10"
                style={{ color: 'var(--color-muted)' }}
                aria-label="Close settings"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label
                  htmlFor="settings-provider"
                  className="mb-1.5 block font-medium"
                  style={{ color: 'var(--color-ink)' }}
                >
                  Default extraction provider
                </label>
                <select
                  id="settings-provider"
                  value={selectedProvider}
                  onChange={(e) =>
                    setSelectedProvider(
                      e.target.value as 'default' | 'gemini' | 'openrouter' | 'groq'
                    )
                  }
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{
                    borderColor: 'var(--color-border-strong)',
                    background: 'var(--color-canvas)',
                    color: 'var(--color-ink)',
                  }}
                >
                  <option value="default">Default (Gemini 3.5 Flash-Lite + Decision 2)</option>
                  <option value="gemini">Gemini 3.5 Flash-Lite (multimodal)</option>
                  <option value="openrouter">OpenRouter (text documents only)</option>
                  <option value="groq">Groq (text documents only)</option>
                </select>
              </div>

              <div
                className="space-y-1.5 rounded-xl border p-3.5"
                style={{
                  borderColor: 'var(--color-border)',
                  background: 'var(--color-canvas)',
                  color: 'var(--color-muted)',
                }}
              >
                <p className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--color-ink)' }}>
                  <ShieldCheck className="h-4 w-4" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                  Privacy &amp; Zero-Assumption Guarantees
                </p>
                <p>
                  • API keys stay strictly on the server in{' '}
                  <code className="font-mono text-[#d4d4d4]">.env.local</code>.
                </p>
                <p>• Client requests and uploaded files remain transient in memory.</p>
                <p>• Cross-provider fallback is disabled unless explicitly enabled.</p>
                <p>• BriefReady never sends messages to clients automatically.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
