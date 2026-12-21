'use client';

import { useState } from 'react';
import { ListChecks, Pencil, Check, X, EyeOff, RotateCcw } from 'lucide-react';
import type { DefinitionOfDoneItem } from '@/lib/schemas/brief';

interface DefinitionOfDoneListProps {
  items: DefinitionOfDoneItem[];
  readOnly?: boolean;
  onToggleChecked: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
  onToggleDismiss: (id: string) => void;
  onFocusConfirmed: (id: string) => void;
}

export function DefinitionOfDoneList({
  items,
  readOnly = false,
  onToggleChecked,
  onUpdateText,
  onToggleDismiss,
  onFocusConfirmed,
}: DefinitionOfDoneListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const startEdit = (item: DefinitionOfDoneItem) => {
    setEditingId(item.id);
    setDraft(item.text);
  };

  const commit = (id: string) => {
    if (draft.trim()) {
      onUpdateText(id, draft.trim());
    }
    setEditingId(null);
  };

  return (
    <section className="br-card p-5" aria-labelledby="dod-heading">
      <div
        className="mb-3 flex items-center justify-between gap-2 border-b pb-3"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
          <h2 id="dod-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Definition of Done ({items.filter((i) => !i.dismissed).length})
          </h2>
        </div>
        <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
          Derived only from verified Confirmed items
        </span>
      </div>

      {items.length === 0 ? (
        <p
          className="rounded-xl border border-dashed p-4 text-xs"
          style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
        >
          No substantive Definition of Done items are generated until at least one Confirmed requirement passes source-quote verification.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border p-3.5"
              style={{
                borderColor: 'var(--color-border)',
                background: item.dismissed ? 'var(--color-surface-subtle)' : 'var(--color-canvas)',
                opacity: item.dismissed ? 0.6 : 1,
              }}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id={`dod-${item.id}`}
                  name={`dod_${item.id}`}
                  checked={Boolean(item.checked)}
                  disabled={readOnly || Boolean(item.dismissed)}
                  onChange={() => {
                    if (!readOnly) onToggleChecked(item.id);
                  }}
                  className="mt-1 h-4 w-4 rounded accent-[#81c995] disabled:cursor-not-allowed disabled:opacity-60"
                />
                <div className="min-w-0 flex-1">
                  {editingId === item.id ? (
                    <div className="space-y-2">
                      <textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        rows={2}
                        aria-label={`Edit DoD ${item.id}`}
                        className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
                        style={{
                          borderColor: 'var(--color-border-strong)',
                          background: 'var(--color-surface)',
                          color: 'var(--color-ink)',
                        }}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => commit(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-white"
                          style={{ background: 'var(--color-primary-solid)' }}
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs"
                          style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor={`dod-${item.id}`}
                      className={`block cursor-pointer text-sm leading-relaxed ${
                        item.checked || item.dismissed ? 'line-through' : ''
                      }`}
                      style={{
                        color: item.checked || item.dismissed ? 'var(--color-muted)' : 'var(--color-ink)',
                      }}
                    >
                      {item.text}
                    </label>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-mono" style={{ color: 'var(--color-muted)' }}>{item.id}</span>
                    <span style={{ color: 'var(--color-muted)' }}>· derived from:</span>
                    {item.derived_from_item_ids.map((ref) => (
                      <button
                        key={ref}
                        type="button"
                        onClick={() => onFocusConfirmed(ref)}
                        className="rounded border px-1.5 py-0.5 font-mono font-medium transition-colors hover:underline"
                        style={{
                          background: 'var(--color-confirmed-soft)',
                          borderColor: 'var(--color-confirmed-border)',
                          color: 'var(--color-confirmed)',
                        }}
                      >
                        {ref}
                      </button>
                    ))}
                  </div>
                </div>

                {!readOnly && (
                  <div className="flex items-center gap-1 no-print">
                    {editingId !== item.id && !item.dismissed && (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="rounded p-1 hover:bg-white/10"
                        style={{ color: 'var(--color-muted)' }}
                        aria-label={`Edit DoD item ${item.id}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleDismiss(item.id)}
                      className="rounded p-1 hover:bg-white/10"
                      style={{ color: 'var(--color-muted)' }}
                      aria-label={item.dismissed ? `Restore ${item.id}` : `Dismiss ${item.id}`}
                    >
                      {item.dismissed ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
