'use client';

import { useEffect, useMemo, useState } from 'react';
import { Kanban, CheckCircle2, Clock, Ban, Circle, GitFork, Sparkles } from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import type { SolutionOption } from '@/lib/schemas/plan-and-questionnaire';
import { apiUrl } from '@/lib/api-client';
import { buildSolutionOptions } from '@/lib/domain/solution-options';
import {
  buildDeterministicTaskPlan,
  type PlanTask,
  type TaskPriority,
  type TaskStatus,
} from '@/lib/domain/planner';

interface TaskPlanViewProps {
  brief: BriefResponse;
  onFocusConfirmed?: (id: string) => void;
}

const PRIORITY_COLORS: Record<TaskPriority, { color: string; bg: string; border: string; label: string }> = {
  P0: { color: 'var(--color-danger)', bg: 'var(--color-danger-soft)', border: 'var(--color-danger-border)', label: 'P0 · Blocker' },
  P1: { color: 'var(--color-primary)', bg: 'var(--color-primary-soft)', border: '#36548a', label: 'P1 · Build' },
  P2: { color: 'var(--color-confirmed)', bg: 'var(--color-confirmed-soft)', border: 'var(--color-confirmed-border)', label: 'P2 · Acceptance' },
  P3: { color: 'var(--color-muted)', bg: 'var(--color-surface-elevated)', border: 'var(--color-border-strong)', label: 'P3 · Optional' },
};

const STATUS_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'done', label: 'Done' },
];

export function TaskPlanView({ brief, onFocusConfirmed }: TaskPlanViewProps) {
  const localTasks = useMemo(() => buildDeterministicTaskPlan(brief), [brief]);
  const localOptions = useMemo(() => buildSolutionOptions(brief), [brief]);
  const [apiPlanState, setApiPlanState] = useState<{
    requestId: string;
    tasks: PlanTask[];
    solutionOptions: SolutionOption[];
  } | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, TaskStatus>>({});

  useEffect(() => {
    let active = true;

    async function loadPlan() {
      try {
        const res = await fetch(apiUrl('/api/plan'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ brief }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          tasks?: PlanTask[];
          solution_options?: SolutionOption[];
        };
        if (!active) return;
        setApiPlanState({
          requestId: brief.request_id,
          tasks: Array.isArray(json.tasks) ? json.tasks : localTasks,
          solutionOptions:
            Array.isArray(json.solution_options) && json.solution_options.length > 0
              ? json.solution_options
              : localOptions,
        });
      } catch {
        // Keep deterministic local fallback silently
      }
    }

    void loadPlan();
    return () => {
      active = false;
    };
  }, [brief, localOptions, localTasks]);

  const syncedPlan = apiPlanState?.requestId === brief.request_id ? apiPlanState : null;
  const planSource: 'api' | 'local' = syncedPlan ? 'api' : 'local';
  const solutionOptions = syncedPlan?.solutionOptions ?? localOptions;
  const baseTasks = syncedPlan?.tasks ?? localTasks;
  const tasks = baseTasks.map((t) => ({
    ...t,
    status: statusOverrides[t.id] ?? t.status,
  }));

  const countByPhase = {
    Discovery: tasks.filter((t) => t.phase === 'Discovery').length,
    Build: tasks.filter((t) => t.phase === 'Build').length,
    Acceptance: tasks.filter((t) => t.phase === 'Acceptance').length,
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 py-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Kanban className="h-5 w-5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
              Action Plan &amp; Solution Options
            </h1>
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
            Deterministically generated from verified requirements and open gaps. No fabricated hour or cost estimates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="rounded-full border px-2.5 py-1" style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}>
            {planSource === 'api' ? '/api/plan synced' : 'local rules'}
          </span>
          <span className="rounded-full border px-3 py-1" style={{ borderColor: 'var(--color-unclear-border)', background: 'var(--color-unclear-soft)', color: 'var(--color-unclear)' }}>
            Discovery: {countByPhase.Discovery}
          </span>
          <span className="rounded-full border px-3 py-1" style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-primary-soft)', color: 'var(--color-primary)' }}>
            Build: {countByPhase.Build}
          </span>
          <span className="rounded-full border px-3 py-1" style={{ borderColor: 'var(--color-confirmed-border)', background: 'var(--color-confirmed-soft)', color: 'var(--color-confirmed)' }}>
            Acceptance: {countByPhase.Acceptance}
          </span>
        </div>
      </div>

      {/* Solution Options: Option A (Lean MVP) vs Option B (Full Scope) */}
      <section className="space-y-3" aria-labelledby="solution-options-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitFork className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h2 id="solution-options-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
              Release Options Comparison (Option A vs Option B)
            </h2>
          </div>
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-primary-soft)',
              color: 'var(--color-primary)',
            }}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            AI / Rule Suggestion — Not Client Fact
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {solutionOptions.map((opt) => (
            <article key={opt.id} className="br-card space-y-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold leading-snug" style={{ color: 'var(--color-ink)' }}>
                  {opt.label}
                </h3>
                <span
                  className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-xs"
                  style={{
                    borderColor: opt.strategy === 'lean_mvp' ? 'var(--color-confirmed-border)' : 'var(--color-border-strong)',
                    color: opt.strategy === 'lean_mvp' ? 'var(--color-confirmed)' : 'var(--color-primary)',
                  }}
                >
                  {opt.included_item_ids.length} in / {opt.deferred_or_open_ids.length} open
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-body)' }}>
                {opt.summary}
              </p>
              <div className="space-y-1.5 border-t pt-3 text-xs" style={{ borderColor: 'var(--color-border)' }}>
                <p className="font-semibold" style={{ color: 'var(--color-muted)' }}>Trade-offs</p>
                <ul className="list-disc space-y-1 pl-4" style={{ color: 'var(--color-muted)' }}>
                  {opt.trade_offs.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}>
                <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>Next client decision: </span>
                <span style={{ color: 'var(--color-muted)' }}>{opt.next_client_decision}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {tasks.length === 0 ? (
        <div className="br-card p-6 text-center text-xs" style={{ color: 'var(--color-muted)' }}>
          No tasks available yet. Confirm requirements or record missing decisions first.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(['Discovery', 'Build', 'Acceptance'] as const).map((phase) => {
            const phaseTasks = tasks.filter((t) => t.phase === phase);
            return (
              <section key={phase} className="br-card flex flex-col gap-3 p-4">
                <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--color-border)' }}>
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {phase}
                  </h2>
                  <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                    {phaseTasks.length}
                  </span>
                </div>

                {phaseTasks.length === 0 ? (
                  <p className="py-4 text-center text-xs" style={{ color: 'var(--color-muted)' }}>
                    No {phase.toLowerCase()} tasks.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {phaseTasks.map((task) => {
                      const pStyle = PRIORITY_COLORS[task.priority];
                      return (
                        <article
                          key={task.id}
                          className="rounded-xl border p-3"
                          style={{
                            borderColor: 'var(--color-border)',
                            background: 'var(--color-canvas)',
                          }}
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span
                              className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                              style={{
                                color: pStyle.color,
                                background: pStyle.bg,
                                borderColor: pStyle.border,
                              }}
                            >
                              {pStyle.label}
                            </span>

                            <div className="flex items-center gap-1">
                              {task.status === 'done' && <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />}
                              {task.status === 'blocked' && <Ban className="h-3.5 w-3.5" style={{ color: 'var(--color-danger)' }} aria-hidden="true" />}
                              {task.status === 'in_progress' && <Clock className="h-3.5 w-3.5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />}
                              {task.status === 'todo' && <Circle className="h-3.5 w-3.5" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />}
                              <select
                                aria-label={`Status for ${task.id}`}
                                value={task.status}
                                onChange={(e) =>
                                  setStatusOverrides((prev) => ({
                                    ...prev,
                                    [task.id]: e.target.value as TaskStatus,
                                  }))
                                }
                                className="rounded border bg-transparent px-1.5 py-0.5 text-[10px]"
                                style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
                              >
                                {STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value} style={{ background: '#282828', color: '#d4d4d4' }}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <p className="text-xs font-semibold leading-snug" style={{ color: 'var(--color-ink)' }}>
                            {task.title}
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                            {task.rationale}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span className="rounded px-1.5 py-0.5" style={{ background: 'var(--color-surface-elevated)', color: 'var(--color-muted)' }}>
                              {task.owner_role}
                            </span>
                            {task.source_refs.map((ref) => {
                              const isConfirmedRef = brief.confirmed_items.some((c) => c.id === ref);
                              if (isConfirmedRef && onFocusConfirmed) {
                                return (
                                  <button
                                    key={ref}
                                    type="button"
                                    onClick={() => onFocusConfirmed(ref)}
                                    title="Jump to source quote in Evidence Brief"
                                    className="rounded border px-1.5 py-0.5 transition-colors hover:underline"
                                    style={{
                                      borderColor: 'var(--color-confirmed-border)',
                                      background: 'var(--color-confirmed-soft)',
                                      color: 'var(--color-confirmed)',
                                    }}
                                  >
                                    {ref}
                                  </button>
                                );
                              }
                              return (
                                <span key={ref} className="rounded border px-1.5 py-0.5" style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}>
                                  {ref}
                                </span>
                              );
                            })}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
