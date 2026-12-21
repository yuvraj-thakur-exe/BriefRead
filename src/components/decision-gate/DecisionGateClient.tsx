'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  GitBranch,
  HelpCircle,
  History,
  ListChecks,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { WorkflowHeader } from '@/components/decision-gate/WorkflowHeader';
import {
  computeDecisionCompletionPct,
  extractBudgetAndTimelineSignals,
} from '@/lib/domain/decision-builder';
import type { ItemCategory, QuestionPriority } from '@/lib/schemas/brief';
import type {
  DecisionStatus,
  RequirementApproval,
  RequirementApprovalStatus,
  RequirementDecision,
} from '@/lib/schemas/decision-workflow';
import { useAuthStore } from '@/store/auth-store';
import { useBriefStore } from '@/store/brief-store';
import { useDecisionWorkflowStore } from '@/store/decision-workflow-store';

type GateTab =
  | 'overview'
  | 'conflicts'
  | 'missing'
  | 'unclear'
  | 'custom'
  | 'requirements'
  | 'history';

const STATUS_BADGE: Record<
  DecisionStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  pending: {
    label: 'Pending',
    color: 'var(--color-unclear)',
    bg: 'var(--color-unclear-soft)',
    border: 'var(--color-unclear-border)',
  },
  answered: {
    label: 'Answered',
    color: 'var(--color-confirmed)',
    bg: 'var(--color-confirmed-soft)',
    border: 'var(--color-confirmed-border)',
  },
  approved: {
    label: 'Approved',
    color: 'var(--color-confirmed)',
    bg: 'var(--color-confirmed-soft)',
    border: 'var(--color-confirmed-border)',
  },
  rejected: {
    label: 'Rejected',
    color: 'var(--color-missing)',
    bg: 'var(--color-missing-soft)',
    border: 'var(--color-missing-border)',
  },
  deferred: {
    label: 'Deferred',
    color: '#93c5fd',
    bg: 'rgba(59, 130, 246, 0.14)',
    border: 'rgba(59, 130, 246, 0.35)',
  },
  needs_clarification: {
    label: 'Needs clarification',
    color: 'var(--color-unclear)',
    bg: 'var(--color-unclear-soft)',
    border: 'var(--color-unclear-border)',
  },
};

export function DecisionGateClient({ briefId }: { briefId: string }) {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<GateTab>(
    initialTabParam === 'requirements' ? 'requirements' : 'overview'
  );

  const storeBrief = useBriefStore((s) => s.brief);
  const workspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const {
    statesByBriefId,
    briefCacheById,
    loading,
    saveStatus,
    saveError,
    loadWorkflow,
    saveDecisions,
    addCustomRequirement,
    runRequirementOps,
    approveAllReady,
    updateRequirementApproval,
  } = useDecisionWorkflowStore();

  const brief = briefCacheById[briefId] ?? storeBrief;
  const state = statesByBriefId[briefId] ?? null;

  const [customCategory, setCustomCategory] = useState<ItemCategory>('Functionality');
  const [customDesc, setCustomDesc] = useState('');
  const [customPriority, setCustomPriority] = useState<QuestionPriority>('medium');
  const [customAc, setCustomAc] = useState('');

  useEffect(() => {
    if (!state) {
      void loadWorkflow(briefId, workspaceId);
    }
  }, [briefId, workspaceId, state, loadWorkflow]);

  const conflicts = useMemo(
    () => (state?.decisions ?? []).filter((d) => d.kind === 'conflict'),
    [state]
  );
  const missingDecisions = useMemo(
    () => (state?.decisions ?? []).filter((d) => d.kind === 'missing_decision'),
    [state]
  );
  const unclearDecisions = useMemo(
    () => (state?.decisions ?? []).filter((d) => d.kind === 'unclear_requirement'),
    [state]
  );

  const completionPct = computeDecisionCompletionPct(state?.decisions ?? []);
  const unresolvedDecisionCount = (state?.decisions ?? []).filter(
    (d) => d.status === 'pending' || d.status === 'needs_clarification'
  ).length;
  const approvedReqCount = (state?.approvals ?? []).filter((a) => a.status === 'approved').length;
  const hasOutdatedPrompt = Boolean(state?.prompt_versions.some((v) => v.is_outdated));

  const budgetSignals = brief ? extractBudgetAndTimelineSignals(brief) : null;

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customDesc.trim().length < 3) return;
    const criteria = customAc
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const updated = await addCustomRequirement(
      briefId,
      {
        category: customCategory,
        description: customDesc.trim(),
        priority: customPriority,
        acceptance_criteria: criteria,
      },
      workspaceId
    );
    if (updated) {
      setCustomDesc('');
      setCustomAc('');
    }
  };

  if (!state && loading) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--color-canvas)' }}>
        <WorkflowHeader briefId={briefId} currentStep="decisions" saveStatus="saving" />
        <main className="mx-auto max-w-5xl p-8 text-sm" style={{ color: 'var(--color-muted)' }}>
          Loading Decision Gate...
        </main>
      </div>
    );
  }

  if (!state && !brief) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--color-canvas)' }}>
        <WorkflowHeader briefId={briefId} currentStep="decisions" />
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <div className="br-card space-y-4 p-8">
            <AlertTriangle className="mx-auto h-8 w-8" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
            <h1 className="text-lg font-semibold" style={{ color: 'var(--color-ink)' }}>
              No Brief Found for Decision Gate
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              Analyze a client project request first on the main workspace to open its Decision Gate, resolve conflicts, and generate an implementation prompt.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-full px-4 py-2 text-xs font-semibold text-white"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              Return to Analysis Workspace
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const tabs: Array<{ id: GateTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'conflicts', label: 'Conflicts', count: conflicts.length },
    { id: 'missing', label: 'Missing Decisions', count: missingDecisions.length },
    { id: 'unclear', label: 'Unclear Terms', count: unclearDecisions.length },
    { id: 'custom', label: 'Custom Requirements', count: state?.user_added_requirements.length ?? 0 },
    { id: 'requirements', label: 'Requirements Approval', count: state?.approvals.length ?? 0 },
    { id: 'history', label: 'History', count: state?.audit_events.length ?? 0 },
  ];

  const groupedApprovals: Record<RequirementApprovalStatus | 'user_added', RequirementApproval[]> = {
    approved: [],
    unresolved: [],
    rejected: [],
    deferred: [],
    user_added: [],
  };
  for (const app of state?.approvals ?? []) {
    if (app.origin === 'user_added') groupedApprovals.user_added.push(app);
    else groupedApprovals[app.status].push(app);
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-canvas)' }}>
      <WorkflowHeader
        briefId={briefId}
        projectName={state?.project_name}
        currentStep={activeTab === 'requirements' ? 'requirements' : 'decisions'}
        saveStatus={saveStatus}
        saveError={saveError}
        onRetrySave={() => void loadWorkflow(briefId, workspaceId)}
        decisionCompletionPct={completionPct}
        hasOutdatedPrompt={hasOutdatedPrompt}
        onSelectStepTab={(step) => setActiveTab(step === 'requirements' ? 'requirements' : 'overview')}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Sub-navigation Tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-2xl border p-1.5"
          style={{ borderColor: 'var(--color-border)', background: '#1f1f1f' }}
          role="tablist"
          aria-label="Decision Gate sections"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  background: active ? '#2f2f2f' : 'transparent',
                  color: active ? 'var(--color-ink)' : 'var(--color-muted)',
                }}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px] tabular-nums"
                    style={{
                      background: active ? 'var(--color-primary-solid)' : '#282828',
                      color: active ? '#ffffff' : 'var(--color-muted)',
                    }}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <section className="space-y-5">
            <div className="br-card space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-xl font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {state?.project_name ?? 'Decision Gate'}
                  </h1>
                  <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                    Category:{' '}
                    <span className="font-medium capitalize" style={{ color: 'var(--color-ink)' }}>
                      {brief?.decision_gate.project_type.replace(/_/g, ' ') ?? 'Project'}
                    </span>{' '}
                    · Source SHA-256:{' '}
                    <span className="font-mono">{state?.source_sha256.slice(0, 12)}...</span>
                    {' '}· Decision Revision: <span className="font-mono">v{state?.decision_revision ?? 1}</span>
                  </p>
                </div>

                <Link
                  href={`/briefs/${encodeURIComponent(briefId)}/generate`}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Continue to Generate Prompt
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <MetricTile label="Original Budget" value={budgetSignals?.budget ?? 'To be confirmed'} />
                <MetricTile label="Original Deadline" value={budgetSignals?.timeline ?? 'To be confirmed'} />
                <MetricTile
                  label="Confirmed Requirements"
                  value={String(brief?.confirmed_items.filter((i) => !i.dismissed && i.verified).length ?? approvedReqCount)}
                  tone="confirmed"
                />
                <MetricTile
                  label="Unresolved Decisions"
                  value={String(unresolvedDecisionCount)}
                  tone={unresolvedDecisionCount > 0 ? 'unclear' : 'confirmed'}
                />
                <MetricTile
                  label="Conflicts Detected"
                  value={String(conflicts.length)}
                  tone={conflicts.length > 0 ? 'missing' : 'confirmed'}
                />
                <MetricTile
                  label="Decision Completion"
                  value={`${completionPct}%`}
                  tone={completionPct === 100 ? 'confirmed' : 'unclear'}
                />
                <MetricTile
                  label="User-Added Requirements"
                  value={String(state?.user_added_requirements.length ?? 0)}
                />
                <MetricTile
                  label="Prompt Versions"
                  value={String(state?.prompt_versions.length ?? 0)}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--color-muted)' }}>Decision completion progress</span>
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--color-ink)' }}>
                    {completionPct}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: '#2a2a2a' }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${completionPct}%`,
                      background: completionPct === 100 ? 'var(--color-confirmed)' : 'var(--color-primary-solid)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <QuickJumpCard
                title="Conflict Resolution"
                count={conflicts.length}
                description="Resolve contradicting statements such as traffic goals vs zero advertising spend."
                icon={ShieldAlert}
                onClick={() => setActiveTab('conflicts')}
              />
              <QuickJumpCard
                title="Missing Decisions"
                count={missingDecisions.length}
                description="Select choices or custom answers for payment gateways, delivery, catalogue, and budget."
                icon={HelpCircle}
                onClick={() => setActiveTab('missing')}
              />
              <QuickJumpCard
                title="Requirements Approval"
                count={state?.approvals.length ?? 0}
                description="Edit descriptions/acceptance criteria, approve ready items, defer or reject scope."
                icon={ListChecks}
                onClick={() => setActiveTab('requirements')}
              />
            </div>
          </section>
        )}

        {/* CONFLICTS TAB */}
        {activeTab === 'conflicts' && (
          <section className="space-y-4">
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              Conflict Resolution ({conflicts.length})
            </h2>
            {conflicts.length === 0 ? (
              <EmptyState message="No conflicting statements were detected in the original request." />
            ) : (
              conflicts.map((dec) => (
                <DecisionCard
                  key={`${dec.id}-${dec.decision_timestamp ?? 'init'}-${dec.selected_option_id ?? ''}`}
                  decision={dec}
                  onSave={(patch) =>
                    void saveDecisions(briefId, [patch], { workspaceId })
                  }
                />
              ))
            )}
          </section>
        )}

        {/* MISSING DECISIONS TAB */}
        {activeTab === 'missing' && (
          <section className="space-y-4">
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              Missing Decisions ({missingDecisions.length})
            </h2>
            {missingDecisions.length === 0 ? (
              <EmptyState message="No missing decisions remain." />
            ) : (
              missingDecisions.map((dec) => (
                <DecisionCard
                  key={`${dec.id}-${dec.decision_timestamp ?? 'init'}-${dec.selected_option_id ?? ''}`}
                  decision={dec}
                  onSave={(patch) =>
                    void saveDecisions(briefId, [patch], { workspaceId })
                  }
                />
              ))
            )}
          </section>
        )}

        {/* UNCLEAR REQUIREMENTS TAB */}
        {activeTab === 'unclear' && (
          <section className="space-y-4">
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              Unclear Requirements ({unclearDecisions.length})
            </h2>
            {unclearDecisions.length === 0 ? (
              <EmptyState message="No unclear phrases remain to clarify." />
            ) : (
              unclearDecisions.map((dec) => (
                <DecisionCard
                  key={`${dec.id}-${dec.decision_timestamp ?? 'init'}-${dec.selected_option_id ?? ''}`}
                  decision={dec}
                  onSave={(patch) =>
                    void saveDecisions(briefId, [patch], { workspaceId })
                  }
                />
              ))
            )}
          </section>
        )}

        {/* CUSTOM REQUIREMENTS TAB */}
        {activeTab === 'custom' && (
          <section className="space-y-5">
            <form onSubmit={(e) => void handleAddCustom(e)} className="br-card space-y-4 p-5">
              <div>
                <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Add Custom Requirement (User-Added)
                </h2>
                <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                  Requirements added here are strictly marked <span className="font-mono">USER-ADDED</span> and never presented as extracted from the original client document.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="custom-category" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
                    Category
                  </label>
                  <select
                    id="custom-category"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as ItemCategory)}
                    className="w-full rounded-lg border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--color-border-strong)',
                      background: '#222222',
                      color: 'var(--color-ink)',
                    }}
                  >
                    {['Deliverable', 'Functionality', 'Design', 'Platform', 'Content', 'Constraint', 'Audience', 'Other'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="custom-priority" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
                    Priority
                  </label>
                  <select
                    id="custom-priority"
                    value={customPriority}
                    onChange={(e) => setCustomPriority(e.target.value as QuestionPriority)}
                    className="w-full rounded-lg border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--color-border-strong)',
                      background: '#222222',
                      color: 'var(--color-ink)',
                    }}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="custom-desc" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
                  Requirement description
                </label>
                <textarea
                  id="custom-desc"
                  required
                  rows={2}
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  placeholder="e.g., Include GST-compliant PDF invoice download on every completed order."
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{
                    borderColor: 'var(--color-border-strong)',
                    background: '#222222',
                    color: 'var(--color-ink)',
                  }}
                />
              </div>
              <div>
                <label htmlFor="custom-ac" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
                  Acceptance criteria (one per line, optional)
                </label>
                <textarea
                  id="custom-ac"
                  rows={2}
                  value={customAc}
                  onChange={(e) => setCustomAc(e.target.value)}
                  placeholder="Customer can download PDF invoice from Order History within 2 seconds."
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{
                    borderColor: 'var(--color-border-strong)',
                    background: '#222222',
                    color: 'var(--color-ink)',
                  }}
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
                style={{ background: 'var(--color-primary-solid)' }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add User Requirement
              </button>
            </form>

            <div className="space-y-3">
              {(state?.user_added_requirements ?? []).length === 0 ? (
                <EmptyState message="No custom requirements added yet." />
              ) : (
                state!.user_added_requirements.map((ur) => (
                  <div key={ur.id} className="br-card flex flex-wrap items-start justify-between gap-4 p-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className="rounded-full border px-2 py-0.5 font-mono font-semibold"
                          style={{
                            borderColor: 'var(--color-primary)',
                            color: 'var(--color-primary)',
                          }}
                        >
                          USER-ADDED
                        </span>
                        <span className="font-mono" style={{ color: 'var(--color-muted)' }}>{ur.id}</span>
                        <span className="rounded px-1.5 py-0.5" style={{ background: '#282828', color: 'var(--color-ink)' }}>
                          {ur.category}
                        </span>
                        <span className="uppercase" style={{ color: 'var(--color-muted)' }}>{ur.priority}</span>
                      </div>
                      <p className="text-sm" style={{ color: 'var(--color-ink)' }}>{ur.description}</p>
                      {ur.acceptance_criteria.length > 0 && (
                        <ul className="list-disc pl-4 text-xs" style={{ color: 'var(--color-muted)' }}>
                          {ur.acceptance_criteria.map((c, idx) => <li key={idx}>{c}</li>)}
                        </ul>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Remove this user-added requirement?')) {
                          void runRequirementOps(
                            briefId,
                            [{ action: 'remove_custom', requirement_id: ur.id }],
                            { workspaceId }
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs hover:bg-white/5"
                      style={{ borderColor: 'var(--color-missing-border)', color: 'var(--color-missing)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* REQUIREMENTS APPROVAL TAB */}
        {activeTab === 'requirements' && (
          <section className="space-y-5">
            <div className="br-card flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Requirement Review &amp; Approval
                </h2>
                <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  Editing an extracted statement automatically drops its verbatim evidence-verified badge.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void approveAllReady(briefId, workspaceId)}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
                  style={{ background: 'var(--color-confirmed-solid, #15803d)' }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Approve Requirements
                </button>
                <Link
                  href={`/briefs/${encodeURIComponent(briefId)}/generate`}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Generate Prompt
                </Link>
              </div>
            </div>

            {(
              [
                { key: 'approved', title: 'Approved Requirements' },
                { key: 'user_added', title: 'Newly Added (User-Added)' },
                { key: 'unresolved', title: 'Unresolved Requirements' },
                { key: 'deferred', title: 'Deferred Requirements' },
                { key: 'rejected', title: 'Rejected Requirements' },
              ] as const
            ).map((group) => {
              const items = groupedApprovals[group.key];
              if (items.length === 0) return null;
              return (
                <div key={group.key} className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-muted)' }}>
                    {group.title} ({items.length})
                  </h3>
                  {items.map((req) => (
                    <ApprovalCard
                      key={req.id}
                      req={req}
                      onUpdate={(patch) =>
                        void updateRequirementApproval(
                          briefId,
                          { requirement_id: req.requirement_id, ...patch },
                          workspaceId
                        )
                      }
                    />
                  ))}
                </div>
              );
            })}
          </section>
        )}

        {/* AUDIT HISTORY TAB */}
        {activeTab === 'history' && (
          <section className="br-card space-y-3 p-5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
              <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                Decision &amp; Approval Audit Trail ({state?.audit_events.length ?? 0})
              </h2>
            </div>
            {(state?.audit_events ?? []).length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>No events logged yet.</p>
            ) : (
              <ul className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {state!.audit_events.map((ev) => (
                  <li key={ev.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-xs">
                    <div className="space-y-0.5">
                      <span className="font-mono font-semibold" style={{ color: 'var(--color-ink)' }}>
                        {ev.event_type}
                      </span>{' '}
                      <span style={{ color: 'var(--color-muted)' }}>· {ev.target_id}</span>
                      {ev.next_value && (
                        <p style={{ color: 'var(--color-muted)' }}>{ev.next_value}</p>
                      )}
                    </div>
                    <span className="font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
                      {ev.actor_type} · {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function MetricTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'confirmed' | 'unclear' | 'missing';
}) {
  const color =
    tone === 'confirmed'
      ? 'var(--color-confirmed)'
      : tone === 'unclear'
        ? 'var(--color-unclear)'
        : tone === 'missing'
          ? 'var(--color-missing)'
          : 'var(--color-ink)';
  return (
    <div className="rounded-xl border p-3" style={{ borderColor: 'var(--color-border)', background: '#1f1f1f' }}>
      <span className="block text-[11px]" style={{ color: 'var(--color-muted)' }}>{label}</span>
      <span className="mt-0.5 block truncate text-sm font-semibold tabular-nums" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

function QuickJumpCard({
  title,
  count,
  description,
  icon: Icon,
  onClick,
}: {
  title: string;
  count: number;
  description: string;
  icon: typeof GitBranch;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="br-card space-y-2 p-5 text-left transition-colors hover:border-[#4b5563]"
    >
      <div className="flex items-center justify-between">
        <Icon className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
        <span className="font-mono text-sm font-semibold tabular-nums" style={{ color: 'var(--color-ink)' }}>
          {count}
        </span>
      </div>
      <h3 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>{title}</h3>
      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>{description}</p>
    </button>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="br-card p-8 text-center text-xs" style={{ color: 'var(--color-muted)' }}>
      {message}
    </div>
  );
}

function DecisionCard({
  decision,
  onSave,
}: {
  decision: RequirementDecision;
  onSave: (patch: {
    decision_id: string;
    selected_option_id: string | null;
    custom_answer: string;
    status: DecisionStatus;
  }) => void;
}) {
  const [selectedOption, setSelectedOption] = useState<string | null>(decision.selected_option_id);
  const [customAnswer, setCustomAnswer] = useState(decision.custom_answer);
  const badge = STATUS_BADGE[decision.status];

  const apply = (status: DecisionStatus) => {
    onSave({
      decision_id: decision.id,
      selected_option_id: selectedOption,
      custom_answer: customAnswer,
      status,
    });
  };

  return (
    <article className="br-card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className="rounded-full border px-2 py-0.5 font-medium"
              style={{ color: badge.color, background: badge.bg, borderColor: badge.border }}
            >
              {badge.label}
            </span>
            <span className="font-mono" style={{ color: 'var(--color-muted)' }}>{decision.id}</span>
            <span className="uppercase" style={{ color: 'var(--color-muted)' }}>{decision.priority} priority</span>
            <span className="font-mono" style={{ color: 'var(--color-muted)' }}>
              source: {decision.decision_source}
            </span>
          </div>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            {decision.title}
          </h3>
          <p className="text-xs" style={{ color: 'var(--color-ink)' }}>{decision.question}</p>
          {decision.why_clarification_needed && (
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Why clarification is needed: {decision.why_clarification_needed}
            </p>
          )}
        </div>
      </div>

      {decision.original_source_evidence.length > 0 && (
        <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: 'var(--color-border)', background: '#191919' }}>
          {decision.original_source_evidence.map((quote, idx) => (
            <div key={idx} className="text-xs">
              <span className="font-mono text-[10px] uppercase" style={{ color: 'var(--color-muted)' }}>
                {decision.kind === 'conflict' ? `Statement ${String.fromCharCode(65 + idx)}` : 'Source Quote'}
              </span>
              <blockquote className="mt-0.5 italic" style={{ color: 'var(--color-ink)' }}>
                &ldquo;{quote}&rdquo;
              </blockquote>
            </div>
          ))}
        </div>
      )}

      {decision.ai_suggestion && (
        <div
          className="rounded-xl border px-3 py-2 text-[11px]"
          style={{
            borderColor: 'var(--color-border)',
            background: '#222222',
            color: 'var(--color-muted)',
          }}
        >
          <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>
            AI Suggestion (not approved):
          </span>{' '}
          {decision.ai_suggestion}
        </div>
      )}

      <div className="space-y-2">
        {decision.available_options.map((opt) => {
          const checked = selectedOption === opt.id;
          return (
            <label
              key={opt.id}
              className="flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors hover:bg-white/5"
              style={{
                borderColor: checked ? 'var(--color-primary)' : 'var(--color-border)',
                background: checked ? 'rgba(138, 180, 248, 0.08)' : '#1d1d1d',
              }}
            >
              <input
                type="radio"
                name={`dec-${decision.id}`}
                checked={checked}
                onChange={() => setSelectedOption(opt.id)}
                className="mt-0.5 accent-[#8ab4f8]"
              />
              <span>
                <span className="block font-medium" style={{ color: 'var(--color-ink)' }}>{opt.label}</span>
                {opt.description && (
                  <span className="block text-[11px]" style={{ color: 'var(--color-muted)' }}>
                    {opt.description}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>

      <div>
        <label htmlFor={`custom-${decision.id}`} className="mb-1 block text-[11px] font-medium" style={{ color: 'var(--color-muted)' }}>
          Custom answer / rationale (optional)
        </label>
        <textarea
          id={`custom-${decision.id}`}
          rows={2}
          value={customAnswer}
          onChange={(e) => setCustomAnswer(e.target.value)}
          placeholder="Write your specific decision, budget cap, vendor, or constraint..."
          className="w-full rounded-lg border px-3 py-2 text-xs"
          style={{
            borderColor: 'var(--color-border-strong)',
            background: '#1d1d1d',
            color: 'var(--color-ink)',
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => apply('approved')}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110"
            style={{ background: 'var(--color-primary-solid)' }}
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Save &amp; Approve
          </button>
          <button
            type="button"
            onClick={() => apply('deferred')}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-white/5"
            style={{ borderColor: 'rgba(59,130,246,0.4)', color: '#93c5fd' }}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Defer
          </button>
          <button
            type="button"
            onClick={() => apply('rejected')}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-white/5"
            style={{ borderColor: 'var(--color-missing-border)', color: 'var(--color-missing)' }}
          >
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Reject
          </button>
          <button
            type="button"
            onClick={() => apply('needs_clarification')}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-white/5"
            style={{ borderColor: 'var(--color-unclear-border)', color: 'var(--color-unclear)' }}
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Request Clarification
          </button>
        </div>

        {decision.history.length > 0 && (
          <span className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
            {decision.history.length} revision(s) recorded
          </span>
        )}
      </div>
    </article>
  );
}

function ApprovalCard({
  req,
  onUpdate,
}: {
  req: RequirementApproval;
  onUpdate: (patch: {
    status?: RequirementApprovalStatus;
    description?: string;
    acceptance_criteria?: string[];
  }) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [desc, setDesc] = useState(req.description);
  const [acText, setAcText] = useState(req.acceptance_criteria.join('\n'));

  const handleSaveEdit = () => {
    onUpdate({
      description: desc.trim(),
      acceptance_criteria: acText.split('\n').map((l) => l.trim()).filter(Boolean),
    });
    setEditing(false);
  };

  return (
    <article className="br-card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-mono font-semibold" style={{ color: 'var(--color-ink)' }}>
              {req.requirement_id}
            </span>
            <span className="rounded px-1.5 py-0.5" style={{ background: '#282828', color: 'var(--color-ink)' }}>
              {req.category}
            </span>
            <span
              className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
              style={{
                borderColor: req.origin === 'user_added' ? 'var(--color-primary)' : 'var(--color-border-strong)',
                color: req.origin === 'user_added' ? 'var(--color-primary)' : 'var(--color-muted)',
              }}
            >
              {req.origin === 'user_added' ? 'USER-ADDED' : 'EXTRACTED'}
            </span>
            <span
              className="text-[10px] font-medium"
              style={{
                color: req.evidence_verified ? 'var(--color-confirmed)' : 'var(--color-unclear)',
              }}
            >
              {req.evidence_verified ? 'Verbatim quote verified' : req.human_edited ? 'Edited by human (not verbatim)' : 'Unverified'}
            </span>
          </div>

          {editing ? (
            <div className="space-y-2 pt-2">
              <textarea
                rows={2}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-xs"
                style={{ borderColor: 'var(--color-border-strong)', background: '#1d1d1d', color: 'var(--color-ink)' }}
              />
              <textarea
                rows={2}
                value={acText}
                onChange={(e) => setAcText(e.target.value)}
                placeholder="Acceptance criteria (one per line)"
                className="w-full rounded-lg border px-3 py-2 text-xs"
                style={{ borderColor: 'var(--color-border-strong)', background: '#1d1d1d', color: 'var(--color-ink)' }}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="rounded-full px-3 py-1 text-xs font-semibold text-white"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  Save Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDesc(req.description);
                    setAcText(req.acceptance_criteria.join('\n'));
                    setEditing(false);
                  }}
                  className="rounded-full border px-3 py-1 text-xs"
                  style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm" style={{ color: 'var(--color-ink)' }}>{req.description}</p>
              {req.source_quote && (
                <p className="text-[11px] italic" style={{ color: 'var(--color-muted)' }}>
                  Quote: &ldquo;{req.source_quote}&rdquo;
                </p>
              )}
              {req.acceptance_criteria.length > 0 && (
                <ul className="list-disc pl-4 text-xs" style={{ color: 'var(--color-muted)' }}>
                  {req.acceptance_criteria.map((ac, i) => <li key={i}>{ac}</li>)}
                </ul>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs hover:bg-white/5"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
            >
              <Edit3 className="h-3 w-3" aria-hidden="true" />
              Edit
            </button>
          )}
          {(['approved', 'deferred', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onUpdate({ status: st })}
              className="rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize transition-colors hover:bg-white/5"
              style={{
                borderColor:
                  req.status === st
                    ? st === 'approved'
                      ? 'var(--color-confirmed)'
                      : st === 'rejected'
                        ? 'var(--color-missing)'
                        : '#60a5fa'
                    : 'var(--color-border)',
                color:
                  req.status === st
                    ? st === 'approved'
                      ? 'var(--color-confirmed)'
                      : st === 'rejected'
                        ? 'var(--color-missing)'
                        : '#93c5fd'
                    : 'var(--color-muted)',
              }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}
