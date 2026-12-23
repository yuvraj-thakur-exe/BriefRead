'use client';

import './WorkspaceVisual.css';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Split,
  GitBranch,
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
  Users,
  Trash2,
  ChevronDown,
  LogOut,
  LogIn,
  RefreshCw,
  Eye,
  Database,
  FileCode2,
  Search,
  Menu,
  KeyRound,
  MessageCircle,
  Command,
} from 'lucide-react';
import {
  buildDefaultScopeExclusions,
  buildDraftBoundaryClauses,
} from '@/lib/domain/scope-boundaries';
import { isCmsOwnerEmail } from '@/lib/security/cms-client-helper';
import { runLocalPrecheck } from '@/lib/domain/precheck';
import { computeCacheKey } from '@/lib/domain/normalize';
import {
  PROMPT_VERSION,
  SCHEMA_VERSION,
  type ApiErrorResponse,
  type BriefResponse,
} from '@/lib/schemas/brief';
import { RBAC_PERMISSION_MATRIX } from '@/lib/schemas/persistence';
import { SAMPLE_REQUESTS, type SampleRequest } from '@/lib/domain/samples';
import { apiUrl } from '@/lib/api-client';
import { useBriefStore } from '@/store/brief-store';
import { useAuthStore } from '@/store/auth-store';
import { ProviderStatus } from '@/components/ProviderStatus';
import { AuthModal } from '@/components/AuthModal';
import { TeamModal } from '@/components/TeamModal';
import { SaveBriefPopover } from '@/components/SaveBriefPopover';
import { StudioComposer } from '@/components/StudioComposer';
import { DecisionGateView } from '@/components/DecisionGateView';
import { ResearchView } from '@/components/ResearchView';
import { TaskPlanView } from '@/components/TaskPlanView';
import { ChangeOrderView } from '@/components/ChangeOrderView';
import { AgentPromptView } from '@/components/AgentPromptView';
import { AnalyzingStudioView, type StudioTab } from '@/components/AnalyzingStudioView';
import { BriefSummary } from '@/components/BriefSummary';
import { GoogleBrandIcon } from '@/components/GoogleBrandIcon';
import { SourceViewer } from '@/components/SourceViewer';
import { ValidationNotice } from '@/components/ValidationNotice';
import {
  ConfirmedItemCard,
  UnclearItemCard,
  MissingDecisionCard,
} from '@/components/RequirementCard';
import { DefinitionOfDoneList } from '@/components/DefinitionOfDoneList';
import { ClientQuestionsList } from '@/components/ClientQuestionsList';
import { ClientPluginsPanel } from '@/components/ClientPluginsPanel';
import { ScopeBoundariesPanel } from '@/components/ScopeBoundariesPanel';
import { CommandPalette } from '@/components/CommandPalette';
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
  | 'plugins'
  | 'change_order'
  | 'blueprint'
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
    addExclusion,
    toggleDismissExclusion,
    updateBoundaryClause,
    applyApprovedReplyResolution,
  } = useBriefStore();

  const {
    sessionStatus,
    user,
    workspaces,
    activeWorkspaceId,
    activeBriefId,
    activeBriefVersion,
    storageMode,
    savedBriefs,
    gateEvents,
    occConflict,
    persistenceNotice,
    rateLimitCooldownUntilMs,
    isLoadingBriefs,
    isLoadingGateEvents,
    initializeAuth,
    setAuthModalOpen,
    setTeamModalOpen,
    setPersistenceNotice,
    setRateLimitCooldown,
    clearOccConflict,
    resetActiveBriefMeta,
    signOut,
    selectWorkspace,
    openSavedBrief,
    deleteSavedBrief,
    reloadLatestBrief,
    lockBaselineRemote,
    unlockBaselineRemote,
  } = useAuthStore();

  const abortRef = useRef<AbortController | null>(null);
  const [activeView, setActiveView] = useState<NavView>('home');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [evidenceFilter, setEvidenceFilter] = useState('');
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());
  const [selectedProvider, setSelectedProvider] = useState<
    'default' | 'gemini' | 'openrouter' | 'groq'
  >('default');
  const [studioShellOpen, setStudioShellOpen] = useState(false);
  const [studioInitialTab, setStudioInitialTab] = useState<StudioTab>('preview');
  const [clientIdLabel, setClientIdLabel] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const navigationBriefRef = useRef(brief);
  useEffect(() => { navigationBriefRef.current = brief; }, [brief]);
  useEffect(() => {
    const openHashView = () => {
      const view = window.location.hash.slice(1);
      if (view === 'new') setActiveView('home');
      if (view === 'samples') setActiveView('samples');
      if (view === 'saved') setActiveView('history');
      if (view === 'studio') {
        if (navigationBriefRef.current) {
          setStudioInitialTab('preview');
          setStudioShellOpen(true);
        } else {
          setActiveView('home');
        }
      }
    };
    openHashView();
    window.addEventListener('hashchange', openHashView);
    return () => window.removeEventListener('hashchange', openHashView);
  }, []);
  const [showAddMissing, setShowAddMissing] = useState(false);
  const [newMissingField, setNewMissingField] = useState('');
  const [newMissingWhy, setNewMissingWhy] = useState('');

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.key === '/')) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!rateLimitCooldownUntilMs) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTickMs(now);
      if (now >= rateLimitCooldownUntilMs) {
        setRateLimitCooldown(null);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [rateLimitCooldownUntilMs, setRateLimitCooldown]);

  const cooldownSecondsRemaining =
    rateLimitCooldownUntilMs && rateLimitCooldownUntilMs > nowTickMs
      ? Math.max(1, Math.ceil((rateLimitCooldownUntilMs - nowTickMs) / 1000))
      : 0;

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId]
  );
  const activeRole = activeWorkspace?.role ?? 'editor';
  const isReadOnly = Boolean(
    sessionStatus === 'authenticated' && activeBriefId && activeRole === 'viewer'
  );
  const canLockBaseline = activeBriefId
    ? RBAC_PERMISSION_MATRIX[activeRole].canLockBaseline
    : true;
  const isOwnerCms = sessionStatus === 'authenticated' && isCmsOwnerEmail(user?.email);
  const canDeleteSavedBriefs =
    sessionStatus === 'authenticated' &&
    Boolean(activeWorkspace && RBAC_PERMISSION_MATRIX[activeWorkspace.role].canUnlockOrDeleteBrief);

  const userInitials = useMemo(() => {
    const raw = user?.display_name || user?.email || 'G';
    return raw
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('');
  }, [user]);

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
    resetActiveBriefMeta();
    setSourceDraft(sample.text);
    setError(null);
    setActiveView('home');
    setInlineNotice(`Loaded sample: ${sample.label}. Click Analyze or press Ctrl+Enter.`);
  };

  const handleAnalyze = async (overrideRequestText?: string) => {
    const activeRequestText = overrideRequestText ?? sourceDraft;
    setInlineNotice(null);

    if (!overrideRequestText && precheck.is_empty && attachments.length === 0) {
      setError({
        code: 'INVALID_REQUEST',
        message: 'Please paste a client project request or attach at least one file before analyzing.',
        retryable: false,
      });
      return;
    }

    if (activeRequestText.length > 20000) {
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
          originalRequest: activeRequestText,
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
        setStudioInitialTab('preview');
        setStudioShellOpen(true);
        setInlineNotice('Loaded identical request from session cache.');
        return;
      }
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAnalyzing(true);
    setStudioInitialTab('preview');
    setStudioShellOpen(true);
    setError(null);

    try {
      let response: Response;
      if (attachments.length > 0) {
        const formData = new FormData();
        formData.append('original_request', activeRequestText);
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
            original_request: activeRequestText,
            ...(selectedProvider !== 'default'
              ? { options: { preferred_provider: selectedProvider } }
              : {}),
          }),
        });
      }

      const payload = (await response.json()) as BriefResponse | ApiErrorResponse;

      if (!response.ok || 'error' in payload) {
        if (response.status === 429) {
          const retryHeader = Number(response.headers.get('retry-after'));
          const retrySecs =
            Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 30;
          setRateLimitCooldown(retrySecs);
        }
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
      resetActiveBriefMeta();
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
    resetActiveBriefMeta();
    setAttachments([]);
    setInlineNotice(null);
    setActiveView('home');
  };

  const handleLockBaseline = () => {
    if (isReadOnly || !canLockBaseline || !brief) return;
    if (sessionStatus === 'authenticated' && activeBriefId && activeBriefVersion) {
      void lockBaselineRemote(activeBriefId, activeBriefVersion, brief);
    } else {
      lockCurrentBaseline();
    }
  };

  const handleUnlockBaseline = () => {
    if (isReadOnly) return;
    if (sessionStatus === 'authenticated' && activeBriefId) {
      if (activeRole !== 'owner') {
        useAuthStore
          .getState()
          .setPersistenceNotice('Only workspace owners can unlock a saved baseline.');
        return;
      }
      const reason = window.prompt(
        'Enter a brief reason for unlocking this baseline (logged to the audit trail):',
        'Scope revision agreed with client'
      );
      if (!reason || !reason.trim()) return;
      void unlockBaselineRemote(activeBriefId, reason.trim());
    } else {
      unlockBaseline();
    }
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
          id: 'plugins',
          label: 'Client Plugins',
          icon: MessageCircle,
        },
        {
          id: 'change_order',
          label: 'Change Orders',
          icon: GitCompare,
          badge: lockedBaseline ? 'Locked' : undefined,
        },
        {
          id: 'blueprint',
          label: 'IDE Blueprint',
          icon: FileCode2,
          badge: '17 Docs',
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

  return (
    <div className="br-workspace flex min-h-screen" style={{ background: 'var(--color-canvas)' }}>
      {/* Full-Screen Interactive AI Studio Split Workspace */}
      {(isAnalyzing || studioShellOpen) && (
        <AnalyzingStudioView
          key={`studio-${studioInitialTab}-${brief?.request_id ?? 'pending'}`}
          requestText={brief?.original_request ?? sourceDraft}
          providerLabel={
            selectedProvider === 'default'
              ? 'Gemini'
              : selectedProvider === 'gemini'
                ? 'Gemini'
                : selectedProvider === 'openrouter'
                  ? 'OpenRouter'
                  : 'Groq'
          }
          isAnalyzing={isAnalyzing}
          brief={isAnalyzing ? null : brief}
          errorMessage={errorState?.message ?? null}
          initialTab={isAnalyzing ? 'preview' : studioInitialTab}
          workspace={{
            lockedBaseline,
            lockedBaselineAt,
            auditLog,
            gateEvents,
            isLoadingGateEvents,
            selectedProvider,
            isReadOnly,
            canLockBaseline,
            hasHumanEdits,
            cacheHitNotice,
            storageMode,
            activeBriefId,
            activeBriefVersion,
            isOwnerCms,
            clientIdLabel,
            onClientIdChange: setClientIdLabel,
            onLockBaseline: handleLockBaseline,
            onUnlockBaseline: handleUnlockBaseline,
            onUpdateConfirmed: updateConfirmedItem,
            onToggleDismissConfirmed: toggleDismissConfirmed,
            onReclassifyConfirmed: reclassifyConfirmedToUnclear,
            onUpdateUnclear: updateUnclearItem,
            onToggleDismissUnclear: toggleDismissUnclear,
            onPromoteUnclear: reclassifyUnclearToConfirmed,
            onUpdateMissing: updateMissingDecision,
            onToggleDismissMissing: toggleDismissMissing,
            onAddMissing: addMissingDecision,
            onToggleDodChecked: toggleDodChecked,
            onUpdateDodText: updateDodText,
            onToggleDismissDod: toggleDismissDod,
            onUpdateQuestion: updateQuestion,
            onToggleDismissQuestion: toggleDismissQuestion,
            onAddQuestion: addClientQuestion,
            onAddExclusion: addExclusion,
            onToggleDismissExclusion: toggleDismissExclusion,
            onUpdateBoundaryClause: updateBoundaryClause,
            onApproveReplyResolution: applyApprovedReplyResolution,
          }}
          onCancel={() => abortRef.current?.abort()}
          onBackToStart={() => {
            setStudioShellOpen(false);
            setActiveView('home');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenFullBrief={() => {
            setStudioShellOpen(false);
            setActiveView('brief');
          }}
          onSubmitFollowup={(msg) => {
            const base = (brief?.original_request ?? sourceDraft).trim();
            const combined = `${base}\n\nFollow-up note: ${msg}`;
            setSourceDraft(combined);
            void handleAnalyze(combined);
          }}
        />
      )}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Exact Google AI Studio Seamless Left Sidebar (220px, #191919, 1px #262626; mobile drawer on <lg) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col border-r transition-all duration-150 lg:sticky lg:top-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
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
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/media/mark.svg" alt="BriefReady logo" className="h-6 w-6 rounded-[7px]" />
              <span className="text-[14px] font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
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

        {/* Workspace Switcher (when signed in & sidebar expanded) */}
        {sidebarOpen && sessionStatus === 'authenticated' && activeWorkspace && (
          <div className="relative px-2 pb-2">
            <button
              type="button"
              onClick={() => setWsDropdownOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-white/[0.04]"
              style={{ borderColor: '#262626', background: '#1f1f1f', color: '#d4d4d4' }}
              aria-expanded={wsDropdownOpen}
              aria-haspopup="listbox"
            >
              <span className="truncate font-medium">{activeWorkspace.name}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8c8c8c]" aria-hidden="true" />
            </button>

            {wsDropdownOpen && (
              <div
                className="absolute left-2 right-2 top-full z-30 mt-1 rounded-xl border p-1 shadow-xl"
                style={{ borderColor: '#333333', background: '#282828' }}
                role="listbox"
              >
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    role="option"
                    aria-selected={ws.id === activeWorkspaceId}
                    onClick={() => {
                      setWsDropdownOpen(false);
                      if (ws.id !== activeWorkspaceId) {
                        void selectWorkspace(ws.id);
                      }
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-white/5"
                    style={{
                      color: ws.id === activeWorkspaceId ? '#fcfcfc' : '#8c8c8c',
                      background: ws.id === activeWorkspaceId ? '#323232' : 'transparent',
                    }}
                  >
                    <span className="truncate">{ws.name}</span>
                    <span className="shrink-0 text-[10px] uppercase tracking-wide text-[#787e87]">
                      {ws.role}
                    </span>
                  </button>
                ))}
                <div className="my-1 border-t" style={{ borderColor: '#363636' }} />
                <button
                  type="button"
                  onClick={() => {
                    setWsDropdownOpen(false);
                    setTeamModalOpen(true);
                  }}
                  className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs text-[#8ab4f8] hover:bg-white/5"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Manage Team &amp; Workspaces</span>
                </button>
              </div>
            )}
          </div>
        )}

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
                      onClick={() => {
                        setActiveView(item.id);
                        if (
                          brief &&
                          (item.id === 'brief' ||
                            item.id === 'plan' ||
                            item.id === 'dod' ||
                            item.id === 'questions' ||
                            item.id === 'plugins' ||
                            item.id === 'change_order' ||
                            item.id === 'blueprint' ||
                            item.id === 'history')
                        ) {
                          setStudioInitialTab(item.id as StudioTab);
                          setStudioShellOpen(true);
                        }
                      }}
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

          <div className="mt-4">
            {sidebarOpen && (
              <p
                className="px-2 py-1 text-[12px] font-normal uppercase leading-[18px] tracking-[0.4px]"
                style={{ color: '#575757' }}
              >
                UNIVERSAL V2
              </p>
            )}
            <Link
              href="/freelancer"
              title={!sidebarOpen ? 'Freelancer Studio V2' : undefined}
              className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/[0.04] ${
                sidebarOpen ? 'justify-between' : 'justify-center'
              }`}
              style={{ color: '#8ab4f8' }}
            >
              <span className="flex items-center gap-2">
                <LayoutGrid className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                {sidebarOpen && <span className="truncate">Freelancer Studio</span>}
              </span>
              {sidebarOpen && (
                <span className="rounded-full px-1.5 font-mono text-[10px]" style={{ color: '#8ab4f8' }}>
                  V2
                </span>
              )}
            </Link>
            <Link
              href="/welcome"
              title={!sidebarOpen ? 'Product Landing Page' : undefined}
              className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/[0.04] ${
                sidebarOpen ? 'justify-start gap-2' : 'justify-center'
              }`}
              style={{ color: '#9ca3af' }}
            >
              <Globe className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              {sidebarOpen && <span className="truncate">Product Home</span>}
            </Link>
            <Link
              href="/policies"
              title={!sidebarOpen ? 'Policies & Privacy' : undefined}
              className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/[0.04] ${
                sidebarOpen ? 'justify-start gap-2' : 'justify-center'
              }`}
              style={{ color: 'var(--color-muted)' }}
            >
              <ShieldCheck className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              {sidebarOpen && <span className="truncate">Policies &amp; Privacy</span>}
            </Link>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title={!sidebarOpen ? 'Quick Switcher (Ctrl+K)' : undefined}
              className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/[0.04] ${
                sidebarOpen ? 'justify-between' : 'justify-center'
              }`}
              style={{ color: 'var(--color-muted)' }}
            >
              <span className="flex items-center gap-2">
                <Command className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                {sidebarOpen && <span className="truncate">Quick Jump</span>}
              </span>
              {sidebarOpen && (
                <span className="rounded border px-1.5 font-mono text-xs" style={{ borderColor: 'var(--color-border-strong)' }}>
                  ^K
                </span>
              )}
            </button>
            <Link
              href="/signin"
              title={!sidebarOpen ? 'Sign In (Google / Email)' : undefined}
              className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/[0.04] ${
                sidebarOpen ? 'justify-start gap-2' : 'justify-center'
              }`}
              style={{ color: '#9ca3af' }}
            >
              <LogIn className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              {sidebarOpen && <span className="truncate">Sign In</span>}
            </Link>
            {isOwnerCms && (
              <Link
                href="/cms"
                title={!sidebarOpen ? 'Private API Keys CMS' : undefined}
                className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/[0.04] ${
                  sidebarOpen ? 'justify-between' : 'justify-center'
                }`}
                style={{ color: '#8ab4f8' }}
              >
                <span className="flex items-center gap-2">
                  <KeyRound className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {sidebarOpen && <span className="truncate">API Keys CMS</span>}
                </span>
                {sidebarOpen && (
                  <span className="rounded-full px-1.5 font-mono text-[10px]" style={{ color: '#34d399' }}>
                    Owner
                  </span>
                )}
              </Link>
            )}
          </div>

          {/* Saved Briefs Section */}
          {sidebarOpen && (
            <div className="mt-4">
              <div className="flex items-center justify-between px-2 py-1">
                <p
                  className="text-[12px] font-normal uppercase leading-[18px] tracking-[0.4px]"
                  style={{ color: '#575757' }}
                >
                  SAVED BRIEFS
                </p>
                {sessionStatus === 'authenticated' && (
                  <button
                    type="button"
                    onClick={() => setTeamModalOpen(true)}
                    className="rounded p-0.5 text-[#8c8c8c] transition-colors hover:bg-white/5 hover:text-[#fcfcfc]"
                    title="Team & Access"
                    aria-label="Open Team & Access"
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {sessionStatus !== 'authenticated' ? (
                <button
                  type="button"
                  onClick={() =>
                    setAuthModalOpen(
                      true,
                      'Sign in with Google to save briefs and collaborate with your team.'
                    )
                  }
                  className="mx-1 mt-1 flex w-[calc(100%-8px)] items-center justify-center gap-2 rounded-xl border px-2.5 py-2 text-center text-[11px] font-medium transition-colors hover:bg-white/[0.06]"
                  style={{ borderColor: '#333333', background: '#1f1f1f', color: '#e5e7eb' }}
                >
                  <GoogleBrandIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Sign in with Google</span>
                </button>
              ) : isLoadingBriefs ? (
                <p className="px-2 py-1 text-[11px]" style={{ color: '#787e87' }}>
                  Loading briefs...
                </p>
              ) : savedBriefs.length === 0 ? (
                <p className="px-2 py-1 text-[11px]" style={{ color: '#787e87' }}>
                  No saved briefs yet.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {savedBriefs.slice(0, 12).map((sb) => {
                    const isCurrent = activeBriefId === sb.brief_id;
                    return (
                      <li
                        key={sb.brief_id}
                        className="group flex items-center justify-between gap-1 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-white/[0.04]"
                        style={{
                          background: isCurrent ? '#2a2a2a' : 'transparent',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            void openSavedBrief(sb.brief_id).then((ok) => {
                              if (ok) setActiveView('brief');
                            });
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                          style={{ color: isCurrent ? '#fcfcfc' : '#8c8c8c' }}
                          title={`${sb.title} (v${sb.version})`}
                        >
                          {sb.status === 'baseline_locked' ? (
                            <Lock
                              className="h-3 w-3 shrink-0"
                              style={{ color: 'var(--color-unclear)' }}
                              aria-hidden="true"
                            />
                          ) : (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                background:
                                  sb.status === 'draft'
                                    ? '#6b7280'
                                    : 'var(--color-confirmed)',
                              }}
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{sb.title}</span>
                        </button>
                        {canDeleteSavedBriefs && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete saved brief "${sb.title}"?`)) {
                                void deleteSavedBrief(sb.brief_id);
                              }
                            }}
                            className="hidden shrink-0 rounded p-0.5 text-[#8c8c8c] hover:bg-white/10 hover:text-[#f28b82] group-hover:block"
                            title="Delete saved brief"
                            aria-label={`Delete ${sb.title}`}
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {sessionStatus === 'authenticated' && (
                <button
                  type="button"
                  onClick={() => setTeamModalOpen(true)}
                  className="mt-2 flex h-8 w-full items-center gap-2 rounded-[12px] px-2 text-[13px] font-medium transition-colors hover:bg-white/[0.04]"
                  style={{ color: '#8c8c8c' }}
                >
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Team &amp; Access</span>
                </button>
              )}
            </div>
          )}
        </nav>

        {/* Bottom AI Studio Utility Icon Row + Account Pill */}
        <div
          className="space-y-2.5 border-t px-3 pb-3 pt-2.5"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <ProviderStatus compact={!sidebarOpen} />

          {/* Compact Utility Icon Row (matches Google AI Studio bottom sidebar) */}
          <div
            className={`flex items-center ${
              sidebarOpen ? 'justify-between px-1' : 'flex-col justify-center gap-1'
            }`}
          >
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-lg p-1.5 text-[#8c8c8c] transition-colors hover:bg-white/5 hover:text-[#fcfcfc]"
              title="Provider & privacy settings"
              aria-label="Open settings"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link
              href="/policies"
              title={!sidebarOpen ? 'Policies & Privacy' : undefined}
              className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/[0.04] ${
                sidebarOpen ? 'justify-start gap-2' : 'justify-center'
              }`}
              style={{ color: 'var(--color-muted)' }}
            >
              <ShieldCheck className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              {sidebarOpen && <span className="truncate">Policies &amp; Privacy</span>}
            </Link>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title={!sidebarOpen ? 'Quick Switcher (Ctrl+K)' : undefined}
              className={`flex h-8 w-full items-center rounded-[12px] px-2 text-[14px] font-medium leading-[21px] transition-colors hover:bg-white/[0.04] ${
                sidebarOpen ? 'justify-between' : 'justify-center'
              }`}
              style={{ color: 'var(--color-muted)' }}
            >
              <span className="flex items-center gap-2">
                <Command className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                {sidebarOpen && <span className="truncate">Quick Jump</span>}
              </span>
              {sidebarOpen && (
                <span className="rounded border px-1.5 font-mono text-xs" style={{ borderColor: 'var(--color-border-strong)' }}>
                  ^K
                </span>
              )}
            </button>
            <Link
              href="/signin"
              className="rounded-lg p-1.5 text-[#8c8c8c] transition-colors hover:bg-white/5 hover:text-[#fcfcfc]"
              title="Account & Sign In"
              aria-label="Open sign in page"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </Link>
            {sidebarOpen && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (brief) setActiveView('brief');
                    else setActiveView('home');
                  }}
                  className="rounded-lg p-1.5 text-[#8c8c8c] transition-colors hover:bg-white/5 hover:text-[#fcfcfc]"
                  title="Jump to active brief"
                  aria-label="Jump to active brief"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg p-1.5 text-[#8c8c8c] transition-colors hover:bg-white/5 hover:text-[#fcfcfc]"
                  title="Reset workspace"
                  aria-label="Reset workspace"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {/* Google AI Studio-Style Account Pill */}
          {sessionStatus === 'authenticated' && user ? (
            <div
              className={`flex items-center gap-2 rounded-full border px-2 py-1.5 ${
                sidebarOpen ? 'justify-between' : 'justify-center'
              }`}
              style={{ borderColor: '#2c2c2c', background: '#1f1f1f' }}
            >
              <button
                type="button"
                onClick={() => setTeamModalOpen(true)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                title={user.email || 'Google Account'}
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                  style={{ background: '#166534', color: '#ffffff' }}
                >
                  {userInitials.charAt(0).toUpperCase()}
                </span>
                {sidebarOpen && (
                  <>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium" style={{ color: '#e5e7eb' }}>
                      {user.email || user.display_name}
                    </span>
                    <span
                      className="shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                      style={{ borderColor: '#3a3a3a', background: '#262626', color: '#9ca3af' }}
                    >
                      {workspaces.length > 0 ? activeRole : 'GOOGLE'}
                    </span>
                  </>
                )}
              </button>
              {sidebarOpen && (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="shrink-0 rounded-full p-1 text-[#8c8c8c] transition-colors hover:bg-white/10 hover:text-[#fcfcfc]"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className={`flex w-full items-center gap-2 rounded-full border px-2 py-1.5 text-xs font-medium transition-colors hover:bg-white/[0.04] ${
                sidebarOpen ? 'justify-between' : 'justify-center'
              }`}
              style={{ borderColor: '#2e2e2e', background: '#1f1f1f', color: '#e5e7eb' }}
              title="Sign in with Google"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                  style={{ background: '#2a2a2a', color: '#e5e7eb' }}
                >
                  G
                </span>
                {sidebarOpen && (
                  <span className="truncate text-xs">Sign in</span>
                )}
              </span>
              {sidebarOpen && (
                <span
                  className="shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                  style={{ borderColor: '#3a3a3a', background: '#262626', color: '#9ca3af' }}
                >
                  GUEST
                </span>
              )}
            </button>
          )}
        </div>
      </aside>

      {/* Main Studio Content Surface */}
      <div className="min-w-0 flex-1">
        {/* Minimal Floating Top Bar (mobile drawer toggle + right settings gear) */}
        <div className="pointer-events-none sticky top-0 z-10 flex items-center justify-between px-4 py-3 sm:px-5 no-print">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-[12px] border transition-colors hover:bg-[#3a3a3a] lg:hidden"
            style={{
              borderColor: '#333333',
              background: '#323232',
              color: '#fcfcfc',
            }}
            aria-label="Toggle navigation menu"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="pointer-events-auto ml-auto flex items-center gap-2">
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
          {/* Sticky non-destructive OCC 409 Conflict banner */}
          {occConflict && (
            <div
              className="sticky top-12 z-20 mx-auto mb-4 flex max-w-5xl items-center justify-between gap-4 rounded-xl border px-4 py-3 text-xs shadow-lg no-print"
              style={{
                borderColor: 'var(--color-unclear-border)',
                background: 'var(--color-unclear-soft)',
                color: 'var(--color-ink)',
              }}
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--color-unclear)' }}
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold" style={{ color: 'var(--color-unclear)' }}>
                    409 Conflict
                    {occConflict.serverVersion ? ` · Server is at v${occConflict.serverVersion}` : ''}
                  </p>
                  <p className="mt-0.5" style={{ color: 'var(--color-ink-body)' }}>
                    {occConflict.message}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void reloadLatestBrief(occConflict.briefId)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[#141416] hover:brightness-95"
                  style={{ background: 'var(--color-unclear)' }}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reload Latest
                </button>
                <button
                  type="button"
                  onClick={clearOccConflict}
                  className="rounded-lg p-1 hover:bg-white/10"
                  style={{ color: 'var(--color-muted)' }}
                  aria-label="Dismiss conflict banner"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Rate-limit countdown cooldown banner (never clears user draft) */}
          {cooldownSecondsRemaining > 0 && (
            <div
              className="mx-auto mb-4 flex max-w-5xl items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs no-print"
              style={{
                borderColor: 'var(--color-unclear-border)',
                background: 'var(--color-unclear-soft)',
                color: 'var(--color-unclear)',
              }}
              role="status"
            >
              <span>
                Rate limit cooldown active — please wait{' '}
                <strong className="font-mono tabular-nums">{cooldownSecondsRemaining}s</strong> before retrying. Your in-memory request draft is preserved.
              </span>
              <button
                type="button"
                onClick={() => setRateLimitCooldown(null)}
                className="rounded p-0.5 hover:bg-white/10"
                aria-label="Dismiss cooldown notice"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Non-blocking persistence / fallback notice */}
          {persistenceNotice && (
            <div
              className="mx-auto mb-4 flex max-w-5xl items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs no-print"
              style={{
                borderColor: '#363636',
                background: '#222222',
                color: 'var(--color-ink-body)',
              }}
              role="status"
            >
              <span className="flex items-center gap-2">
                <Database className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
                {persistenceNotice}
              </span>
              <button
                type="button"
                onClick={() => setPersistenceNotice(null)}
                className="rounded p-0.5 hover:bg-white/10"
                style={{ color: 'var(--color-muted)' }}
                aria-label="Dismiss notice"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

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
                resetActiveBriefMeta();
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
              onLockBaseline={handleLockBaseline}
              onUnlockBaseline={handleUnlockBaseline}
              selectedProvider={selectedProvider}
              readOnly={isReadOnly}
              canLockBaseline={canLockBaseline}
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
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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

          {/* VIEWS 4-9: Extracted Brief, Task Plan, DoD, Questions, Blueprint, History */}
          {(activeView === 'brief' ||
            activeView === 'plan' ||
            activeView === 'dod' ||
            activeView === 'questions' ||
            activeView === 'plugins' ||
            activeView === 'blueprint' ||
            activeView === 'history') &&
            (brief ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveView('home')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium transition-colors hover:underline"
                      style={{ color: 'var(--color-muted)' }}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Back to composer
                    </button>

                    {/* Storage State Pill */}
                    {storageMode === 'saved' && activeBriefVersion ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                        style={{
                          borderColor: 'var(--color-confirmed-border)',
                          background: 'var(--color-confirmed-soft)',
                          color: 'var(--color-confirmed)',
                        }}
                      >
                        <Database className="h-3 w-3" aria-hidden="true" />
                        Saved · MongoDB · v{activeBriefVersion}
                      </span>
                    ) : storageMode === 'local_fallback' ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                        style={{
                          borderColor: 'var(--color-unclear-border)',
                          background: 'var(--color-unclear-soft)',
                          color: 'var(--color-unclear)',
                        }}
                      >
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Local Copy · Browser Only
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border border-dashed px-2.5 py-1 text-[11px] font-medium"
                        style={{
                          borderColor: '#404040',
                          color: '#8c8c8c',
                        }}
                      >
                        Transient · Not Stored
                      </span>
                    )}

                    {isReadOnly && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                        style={{
                          borderColor: '#363636',
                          background: '#262626',
                          color: '#9ca3af',
                        }}
                      >
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        View-only (Viewer)
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/briefs/${encodeURIComponent(activeBriefId ?? brief.request_id)}/decisions`}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110"
                      style={{ background: 'var(--color-primary-solid)' }}
                    >
                      <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                      Decision Gate
                    </Link>
                    <SaveBriefPopover
                      brief={brief}
                      auditEvents={auditLog}
                      disabled={isReadOnly}
                    />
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
                        onClick={handleLockBaseline}
                        disabled={isReadOnly || !canLockBaseline}
                        title={
                          !canLockBaseline
                            ? 'Only workspace owners and admins can lock baselines'
                            : undefined
                        }
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#141416] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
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
                  className="flex items-center justify-between gap-3 overflow-x-auto rounded-2xl border px-4 py-2.5 text-[11px] font-medium no-print"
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
                    <ExportMenu
                      brief={brief}
                      hasHumanEdits={hasHumanEdits}
                      onOpenBlueprint={() => setActiveView('blueprint')}
                    />

                    {/* Evidence Search / Filter */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 no-print" style={{ borderColor: 'var(--color-border)', background: '#1f1f1f' }}>
                      <div className="flex flex-1 items-center gap-2">
                        <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
                        <input
                          id="evidence-filter-input"
                          name="evidence_filter_input"
                          type="search"
                          value={evidenceFilter}
                          onChange={(e) => setEvidenceFilter(e.target.value)}
                          placeholder="Filter confirmed quotes, unclear terms, or missing decisions..."
                          aria-label="Filter evidence items"
                          className="w-full bg-transparent text-xs placeholder:text-[#787e87] focus:outline-none"
                          style={{ color: 'var(--color-ink)' }}
                        />
                      </div>
                      {evidenceFilter && (
                        <button
                          type="button"
                          onClick={() => setEvidenceFilter('')}
                          className="text-[11px] hover:underline"
                          style={{ color: 'var(--color-primary)' }}
                        >
                          Clear filter
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 print-full-width">
                      <div className="lg:col-span-5 print-full-width">
                        <div className="lg:sticky lg:top-6">
                          <SourceViewer
                            brief={brief}
                            activeHighlight={activeHighlight}
                            onSelectHighlight={setActiveHighlight}
                          />
                        </div>
                      </div>

                      <div className="space-y-4 lg:col-span-7 print-full-width">
                        <section className="br-card p-5" aria-labelledby="confirmed-heading">
                          <div
                            className="mb-3 flex items-center gap-2 border-b pb-3"
                            style={{ borderColor: 'var(--color-border)' }}
                          >
                            <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                            <h2 id="confirmed-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                              Confirmed Requirements ({filteredConfirmed.filter((i) => !i.dismissed).length})
                            </h2>
                          </div>
                          {filteredConfirmed.length === 0 ? (
                            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                              {evidenceFilter
                                ? 'No confirmed items match your filter.'
                                : 'No items passed deterministic source-quote verification.'}
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {filteredConfirmed.map((item) => (
                                <ConfirmedItemCard
                                  key={item.id}
                                  item={item}
                                  readOnly={isReadOnly}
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
                              Unclear Terms ({filteredUnclear.filter((i) => !i.dismissed).length})
                            </h2>
                          </div>
                          {filteredUnclear.length === 0 ? (
                            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                              {evidenceFilter ? 'No unclear items match your filter.' : 'No ambiguous phrases flagged.'}
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {filteredUnclear.map((item) => (
                                <UnclearItemCard
                                  key={item.id}
                                  item={item}
                                  readOnly={isReadOnly}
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
                                Missing Decisions ({filteredMissing.filter((i) => !i.dismissed).length})
                              </h2>
                            </div>
                            {!isReadOnly && (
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
                            )}
                          </div>

                          {!isReadOnly && showAddMissing && (
                            <div
                              className="mb-3 space-y-2 rounded-xl border p-3 no-print"
                              style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)' }}
                            >
                              <input
                                id="workspace-new-missing-field"
                                name="workspace_new_missing_field"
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
                                id="workspace-new-missing-why"
                                name="workspace_new_missing_why"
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

                          {filteredMissing.length === 0 ? (
                            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                              {evidenceFilter ? 'No missing decisions match your filter.' : 'No missing decisions flagged.'}
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {filteredMissing.map((item) => (
                                <MissingDecisionCard
                                  key={item.id}
                                  item={item}
                                  readOnly={isReadOnly}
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
                      readOnly={isReadOnly}
                      onToggleChecked={toggleDodChecked}
                      onUpdateText={updateDodText}
                      onToggleDismiss={toggleDismissDod}
                      onFocusConfirmed={(id) => setActiveHighlight({ type: 'confirmed', id })}
                    />

                    <ClientQuestionsList
                      questions={brief.client_questions}
                      readOnly={isReadOnly}
                      onUpdate={updateQuestion}
                      onToggleDismiss={toggleDismissQuestion}
                      onAdd={addClientQuestion}
                      onOpenPlugins={() => setActiveView('plugins')}
                    />

                    <ScopeBoundariesPanel
                      exclusions={
                        brief.exclusions ??
                        buildDefaultScopeExclusions(
                          brief.decision_gate.project_type,
                          brief.confirmed_items.filter((c) => !c.dismissed && c.verified).map((c) => c.detail)
                        )
                      }
                      boundaryClauses={brief.boundary_clauses ?? buildDraftBoundaryClauses(brief)}
                      readOnly={isReadOnly}
                      onAddExclusion={addExclusion}
                      onToggleDismissExclusion={toggleDismissExclusion}
                      onUpdateBoundaryClause={updateBoundaryClause}
                    />

                    <div className="no-print">
                      <AuditTrail
                        events={auditLog}
                        gateEvents={gateEvents}
                        isLoadingGateEvents={isLoadingGateEvents}
                      />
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
                    readOnly={isReadOnly}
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
                    readOnly={isReadOnly}
                    onUpdate={updateQuestion}
                    onToggleDismiss={toggleDismissQuestion}
                    onAdd={addClientQuestion}
                    onOpenPlugins={() => setActiveView('plugins')}
                  />
                )}

                {activeView === 'plugins' && (
                  <ClientPluginsPanel
                    brief={brief}
                    readOnly={isReadOnly}
                    onApproveResolution={applyApprovedReplyResolution}
                  />
                )}

                {activeView === 'blueprint' && (
                  <AgentPromptView brief={brief} lockedBaseline={lockedBaseline} />
                )}

                {activeView === 'history' && (
                  <AuditTrail
                    events={auditLog}
                    gateEvents={gateEvents}
                    isLoadingGateEvents={isLoadingGateEvents}
                  />
                )}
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
                  name="settings_provider"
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
      {/* Auth & Team Modals + Command Palette */}
      <AuthModal />
      <TeamModal />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        hasBrief={Boolean(brief)}
        isOwnerCms={isOwnerCms}
        onNavigateView={(view) => {
          setActiveView(view);
          if (brief && view !== 'home') {
            setStudioInitialTab(view as StudioTab);
            setStudioShellOpen(true);
          }
        }}
      />
    </div>
  );
}
