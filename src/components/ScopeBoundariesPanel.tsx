'use client';

import { useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  EyeOff,
  FileWarning,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { BoundaryClause, ScopeExclusion } from '@/lib/schemas/brief';

interface ScopeBoundariesPanelProps {
  exclusions: ScopeExclusion[];
  boundaryClauses: BoundaryClause[];
  readOnly?: boolean;
  onAddExclusion: (item: string, reason: string) => void;
  onToggleDismissExclusion: (id: string) => void;
  onUpdateBoundaryClause: (id: string, clauseText: string) => void;
}

export function ScopeBoundariesPanel({
  exclusions,
  boundaryClauses,
  readOnly = false,
  onAddExclusion,
  onToggleDismissExclusion,
  onUpdateBoundaryClause,
}: ScopeBoundariesPanelProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [newReason, setNewReason] = useState('');
  const [editingClauseId, setEditingClauseId] = useState<string | null>(null);
  const [draftClause, setDraftClause] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeExclusions = exclusions.filter((e) => !e.dismissed);

  const handleAdd = () => {
    if (!newItem.trim()) return;
    onAddExclusion(newItem.trim(), newReason.trim() || 'Added manually as out of scope.');
    setNewItem('');
    setNewReason('');
    setShowAdd(false);
  };

  const handleCopyAllClauses = async () => {
    const text = boundaryClauses
      .map((c, idx) => `${idx + 1}. ${c.title}\n${c.clause_text}`)
      .join('\n\n');
    await navigator.clipboard.writeText(
      `Draft Scope-Protection Clauses (Not Legal Advice — Review Before Signing)\n\n${text}`
    );
    setCopiedAll(true);
    window.setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleCopyClause = async (clause: BoundaryClause) => {
    await navigator.clipboard.writeText(`${clause.title}\n${clause.clause_text}`);
    setCopiedId(clause.id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Explicit Exclusions ("Not Included") */}
      <section className="br-card p-5" aria-labelledby="exclusions-heading">
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-3"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4" style={{ color: 'var(--color-danger)' }} aria-hidden="true" />
            <h2 id="exclusions-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
              Explicit Exclusions — Not Included ({activeExclusions.length})
            </h2>
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/5 no-print"
              style={{
                borderColor: 'var(--color-border-strong)',
                color: 'var(--color-ink)',
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add exclusion
            </button>
          )}
        </div>

        <p className="mb-3 text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          Items not explicitly confirmed by the client are listed here so unstated work never slips into delivery silently.
        </p>

        {!readOnly && showAdd && (
          <div
            className="mb-3 space-y-2 rounded-xl border p-3 no-print"
            style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)' }}
          >
            <input
              id="new-exclusion-item"
              name="new_exclusion_item"
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              placeholder="Excluded item (e.g., Paid stock photo licenses)"
              aria-label="New excluded item"
              className="w-full rounded-lg border px-3 py-1.5 text-xs"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
              }}
            />
            <input
              id="new-exclusion-reason"
              name="new_exclusion_reason"
              type="text"
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="Why excluded (optional)"
              aria-label="Reason for exclusion"
              className="w-full rounded-lg border px-3 py-1.5 text-xs"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
              }}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleAdd}
                className="rounded-lg px-3 py-1 text-xs font-medium text-white"
                style={{ background: 'var(--color-primary-solid)' }}
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border px-3 py-1 text-xs"
                style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {exclusions.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
            No explicit exclusions recorded yet. Add any out-of-scope deliverable above.
          </p>
        ) : (
          <ul className="space-y-2">
            {exclusions.map((ex) => (
              <li
                key={ex.id}
                className="flex items-start justify-between gap-3 rounded-xl border p-3 transition-colors"
                style={{
                  borderColor: ex.dismissed ? 'var(--color-border)' : 'var(--color-danger-border)',
                  background: ex.dismissed ? 'var(--color-surface-subtle)' : 'var(--color-canvas)',
                  opacity: ex.dismissed ? 0.6 : 1,
                }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-xs font-semibold ${ex.dismissed ? 'line-through' : ''}`}
                      style={{ color: 'var(--color-ink)' }}
                    >
                      {ex.item}
                    </p>
                    <span
                      className="rounded-full border px-2 py-0.5 text-xs font-medium"
                      style={{
                        borderColor: 'var(--color-border-strong)',
                        color: 'var(--color-muted)',
                      }}
                    >
                      {ex.source === 'human' ? 'Added by you' : 'Default guard'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                    {ex.reason}
                  </p>
                </div>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => onToggleDismissExclusion(ex.id)}
                    className="shrink-0 rounded-lg p-1.5 transition-colors hover:bg-white/10 no-print"
                    style={{ color: 'var(--color-muted)' }}
                    aria-label={ex.dismissed ? `Restore exclusion ${ex.item}` : `Dismiss exclusion ${ex.item}`}
                    title={ex.dismissed ? 'Restore exclusion' : 'Dismiss exclusion'}
                  >
                    {ex.dismissed ? (
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Draft Boundary Clauses */}
      <section className="br-card p-5" aria-labelledby="clauses-heading">
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-3"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert className="h-4 w-4" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
            <h2 id="clauses-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
              Scope-Protection Clauses ({boundaryClauses.length})
            </h2>
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium"
              style={{
                borderColor: 'var(--color-unclear-border)',
                background: 'var(--color-unclear-soft)',
                color: 'var(--color-unclear)',
              }}
            >
              <FileWarning className="h-3 w-3" aria-hidden="true" />
              Draft Only — Not Legal Advice
            </span>
          </div>

          <button
            type="button"
            disabled={boundaryClauses.length === 0}
            onClick={() => void handleCopyAllClauses()}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5 disabled:opacity-50 no-print"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface-elevated)',
              color: 'var(--color-ink)',
            }}
          >
            {copiedAll ? (
              <>
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                Copied All
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy All Clauses
              </>
            )}
          </button>
        </div>

        <div className="space-y-2.5">
          {boundaryClauses.map((clause) => {
            const isEditing = editingClauseId === clause.id;
            return (
              <article
                key={clause.id}
                className="rounded-xl border p-3.5"
                style={{
                  borderColor: clause.requires_confirmation
                    ? 'var(--color-unclear-border)'
                    : 'var(--color-border)',
                  background: 'var(--color-canvas)',
                }}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                      {clause.title}
                    </h3>
                    {clause.requires_confirmation && (
                      <span
                        className="rounded-full border px-2 py-0.5 text-xs font-medium"
                        style={{
                          borderColor: 'var(--color-unclear-border)',
                          color: 'var(--color-unclear)',
                        }}
                      >
                        Needs confirmation
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 no-print">
                    {!readOnly && !isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingClauseId(clause.id);
                          setDraftClause(clause.clause_text);
                        }}
                        className="rounded p-1 transition-colors hover:bg-white/10"
                        style={{ color: 'var(--color-muted)' }}
                        aria-label={`Edit clause ${clause.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyClause(clause)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors hover:bg-white/10"
                      style={{ color: 'var(--color-muted)' }}
                      aria-label={`Copy clause ${clause.title}`}
                    >
                      {copiedId === clause.id ? (
                        <Check className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={draftClause}
                      onChange={(e) => setDraftClause(e.target.value)}
                      aria-label={`Edit ${clause.title}`}
                      className="w-full rounded-lg border px-3 py-2 text-xs leading-relaxed"
                      style={{
                        borderColor: 'var(--color-border-strong)',
                        background: 'var(--color-surface)',
                        color: 'var(--color-ink)',
                      }}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (draftClause.trim()) {
                            onUpdateBoundaryClause(clause.id, draftClause.trim());
                          }
                          setEditingClauseId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-white"
                        style={{ background: 'var(--color-primary-solid)' }}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingClauseId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-body)' }}>
                    {clause.clause_text}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
