'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Pencil,
  Check,
  X,
  ArrowRightLeft,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import {
  ItemCategorySchema,
  type ConfirmedItem,
  type ItemCategory,
  type MissingDecision,
  type UnclearItem,
} from '@/lib/schemas/brief';

const CATEGORIES = ItemCategorySchema.options;

interface ConfirmedCardProps {
  item: ConfirmedItem;
  isActive: boolean;
  readOnly?: boolean;
  onSelect: () => void;
  onEdit: (patch: { detail?: string; category?: ItemCategory }) => void;
  onReclassify: () => void;
  onToggleDismiss: () => void;
}

export function ConfirmedItemCard({
  item,
  isActive,
  readOnly = false,
  onSelect,
  onEdit,
  onReclassify,
  onToggleDismiss,
}: ConfirmedCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftDetail, setDraftDetail] = useState(item.detail);
  const [draftCategory, setDraftCategory] = useState<ItemCategory>(item.category);

  const save = () => {
    if (draftDetail.trim()) {
      onEdit({ detail: draftDetail.trim(), category: draftCategory });
    }
    setEditing(false);
  };

  return (
    <article
      className="rounded-xl border p-3.5 transition-colors"
      style={{
        borderColor: isActive ? 'var(--color-primary)' : 'var(--color-confirmed-border)',
        background: item.dismissed
          ? 'var(--color-surface-subtle)'
          : isActive
            ? 'var(--color-primary-soft)'
            : 'var(--color-canvas)',
        opacity: item.dismissed ? 0.6 : 1,
      }}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSelect}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold"
            style={{
              background: 'var(--color-confirmed-soft)',
              borderColor: 'var(--color-confirmed-border)',
              color: 'var(--color-confirmed)',
            }}
            title="Highlight source quote"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Confirmed
          </button>
          <span
            className="rounded px-1.5 py-0.5 font-mono text-[11px] font-medium"
            style={{ background: 'var(--color-surface-elevated)', color: 'var(--color-muted)' }}
          >
            {item.id}
          </span>
          <span
            className="rounded border px-1.5 py-0.5 text-[11px] font-medium"
            style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
          >
            {item.category}
          </span>
          {item.human_edited && (
            <span
              className="rounded px-1.5 py-0.5 text-[11px] font-medium"
              style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary)' }}
            >
              Edited
            </span>
          )}
        </div>

        {!readOnly && (
          <div className="flex items-center gap-1 no-print">
            {!editing && !item.dismissed && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDraftDetail(item.detail);
                    setDraftCategory(item.category);
                    setEditing(true);
                  }}
                  className="rounded p-1 transition-colors hover:bg-white/10"
                  style={{ color: 'var(--color-muted)' }}
                  aria-label={`Edit confirmed item ${item.id}`}
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onReclassify}
                  className="rounded p-1 transition-colors hover:bg-white/10"
                  style={{ color: 'var(--color-muted)' }}
                  aria-label={`Move ${item.id} to Unclear`}
                  title="Move to Unclear"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onToggleDismiss}
              className="rounded p-1 transition-colors hover:bg-white/10"
              style={{ color: 'var(--color-muted)' }}
              aria-label={item.dismissed ? `Restore ${item.id}` : `Dismiss ${item.id}`}
              title={item.dismissed ? 'Restore' : 'Dismiss'}
            >
              {item.dismissed ? <RotateCcw className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="space-y-2">
          <select
            value={draftCategory}
            onChange={(e) => setDraftCategory(e.target.value as ItemCategory)}
            aria-label="Requirement category"
            className="rounded-lg border px-2.5 py-1 text-xs"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
            }}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <textarea
            value={draftDetail}
            onChange={(e) => setDraftDetail(e.target.value)}
            rows={2}
            aria-label="Requirement detail"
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
              onClick={save}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-white"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              <Check className="h-3.5 w-3.5" /> Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className={`text-sm leading-relaxed ${item.dismissed ? 'line-through' : ''}`} style={{ color: 'var(--color-ink)' }}>
          {item.detail}
        </p>
      )}

      <button
        type="button"
        onClick={onSelect}
        className="mt-2.5 block w-full rounded-lg border px-2.5 py-1.5 text-left font-mono text-xs transition-colors hover:border-[#81c995]"
        style={{
          borderColor: 'var(--color-border)',
          background: 'var(--color-surface)',
          color: 'var(--color-muted)',
        }}
        title="Click to highlight this quote in the source request"
      >
        &ldquo;{item.source_quote}&rdquo;
        {item.span ? (
          <span className="ml-2 font-sans text-[11px]" style={{ color: 'var(--color-confirmed)' }}>
            ({item.span.match_type} match)
          </span>
        ) : null}
      </button>
    </article>
  );
}

interface UnclearCardProps {
  item: UnclearItem;
  isActive: boolean;
  readOnly?: boolean;
  onSelect: () => void;
  onEdit: (patch: { term?: string; reason?: string }) => void;
  onPromote: () => void;
  onToggleDismiss: () => void;
  canPromote: boolean;
}

export function UnclearItemCard({
  item,
  isActive,
  readOnly = false,
  onSelect,
  onEdit,
  onPromote,
  onToggleDismiss,
  canPromote,
}: UnclearCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftTerm, setDraftTerm] = useState(item.term);
  const [draftReason, setDraftReason] = useState(item.reason);

  const save = () => {
    if (draftTerm.trim() && draftReason.trim()) {
      onEdit({ term: draftTerm.trim(), reason: draftReason.trim() });
    }
    setEditing(false);
  };

  return (
    <article
      className="rounded-xl border p-3.5 transition-colors"
      style={{
        borderColor: isActive ? 'var(--color-primary)' : 'var(--color-unclear-border)',
        background: item.dismissed
          ? 'var(--color-surface-subtle)'
          : isActive
            ? 'var(--color-primary-soft)'
            : 'var(--color-canvas)',
        opacity: item.dismissed ? 0.6 : 1,
      }}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSelect}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold"
            style={{
              background: 'var(--color-unclear-soft)',
              borderColor: 'var(--color-unclear-border)',
              color: 'var(--color-unclear)',
            }}
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Unclear
          </button>
          <span
            className="rounded px-1.5 py-0.5 font-mono text-[11px] font-medium"
            style={{ background: 'var(--color-surface-elevated)', color: 'var(--color-muted)' }}
          >
            {item.id}
          </span>
          {item.downgraded_from_confirmed && (
            <span
              className="rounded border px-1.5 py-0.5 text-[11px] font-medium"
              style={{
                background: 'var(--color-danger-soft)',
                borderColor: 'var(--color-danger-border)',
                color: 'var(--color-danger)',
              }}
            >
              Downgraded
            </span>
          )}
          {item.human_edited && (
            <span
              className="rounded px-1.5 py-0.5 text-[11px] font-medium"
              style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary)' }}
            >
              Edited
            </span>
          )}
        </div>

        {!readOnly && (
          <div className="flex items-center gap-1 no-print">
            {!editing && !item.dismissed && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDraftTerm(item.term);
                    setDraftReason(item.reason);
                    setEditing(true);
                  }}
                  className="rounded p-1 transition-colors hover:bg-white/10"
                  style={{ color: 'var(--color-muted)' }}
                  aria-label={`Edit unclear item ${item.id}`}
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {canPromote && (
                  <button
                    type="button"
                    onClick={onPromote}
                    className="rounded p-1 transition-colors hover:bg-white/10"
                    style={{ color: 'var(--color-muted)' }}
                    aria-label={`Promote ${item.id} to Confirmed`}
                    title="Promote to Confirmed (requires verified quote)"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={onToggleDismiss}
              className="rounded p-1 transition-colors hover:bg-white/10"
              style={{ color: 'var(--color-muted)' }}
              aria-label={item.dismissed ? `Restore ${item.id}` : `Dismiss ${item.id}`}
              title={item.dismissed ? 'Restore' : 'Dismiss'}
            >
              {item.dismissed ? <RotateCcw className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="space-y-2">
          <input
            type="text"
            value={draftTerm}
            onChange={(e) => setDraftTerm(e.target.value)}
            aria-label="Unclear term"
            className="w-full rounded-lg border px-2.5 py-1.5 text-sm font-medium"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
            }}
          />
          <textarea
            value={draftReason}
            onChange={(e) => setDraftReason(e.target.value)}
            rows={2}
            aria-label="Clarification reason"
            className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
            }}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={save}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-white"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              <Check className="h-3.5 w-3.5" /> Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className={`text-sm font-semibold ${item.dismissed ? 'line-through' : ''}`} style={{ color: 'var(--color-ink)' }}>
            &ldquo;{item.term}&rdquo;
          </p>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {item.reason}
          </p>
        </>
      )}

      {item.source_quote ? (
        <button
          type="button"
          onClick={onSelect}
          className="mt-2.5 block w-full rounded-lg border px-2.5 py-1.5 text-left font-mono text-xs transition-colors hover:border-[#fdd663]"
          style={{
            borderColor: 'var(--color-border)',
            background: 'var(--color-surface)',
            color: 'var(--color-muted)',
          }}
        >
          &ldquo;{item.source_quote}&rdquo;
        </button>
      ) : (
        <p className="mt-2 text-[11px] italic" style={{ color: 'var(--color-muted)' }}>
          No verbatim source span linked.
        </p>
      )}
    </article>
  );
}

interface MissingCardProps {
  item: MissingDecision;
  readOnly?: boolean;
  onEdit: (patch: { field?: string; resolved_value?: string }) => void;
  onToggleDismiss: () => void;
}

export function MissingDecisionCard({
  item,
  readOnly = false,
  onEdit,
  onToggleDismiss,
}: MissingCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftValue, setDraftValue] = useState(item.resolved_value ?? '');

  const save = () => {
    onEdit({ resolved_value: draftValue.trim() });
    setEditing(false);
  };

  return (
    <article
      className="rounded-xl border p-3.5"
      style={{
        borderColor: 'var(--color-border)',
        background: item.dismissed ? 'var(--color-surface-subtle)' : 'var(--color-canvas)',
        opacity: item.dismissed ? 0.6 : 1,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold"
            style={{
              background: item.resolved_value?.trim()
                ? 'var(--color-primary-soft)'
                : 'var(--color-surface-elevated)',
              borderColor: item.resolved_value?.trim()
                ? '#36548a'
                : 'var(--color-border-strong)',
              color: item.resolved_value?.trim()
                ? 'var(--color-primary)'
                : 'var(--color-muted)',
            }}
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {item.resolved_value?.trim() ? 'Human note added' : 'To be confirmed'}
          </span>
          <span
            className="rounded px-1.5 py-0.5 font-mono text-[11px] font-medium"
            style={{ background: 'var(--color-surface-elevated)', color: 'var(--color-muted)' }}
          >
            {item.id}
          </span>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-1 no-print">
            {!editing && !item.dismissed && (
              <button
                type="button"
                onClick={() => {
                  setDraftValue(item.resolved_value ?? '');
                  setEditing(true);
                }}
                className="rounded p-1 transition-colors hover:bg-white/10"
                style={{ color: 'var(--color-muted)' }}
                aria-label={`Enter decision for ${item.field}`}
                title="Enter confirmed decision"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleDismiss}
              className="rounded p-1 transition-colors hover:bg-white/10"
              style={{ color: 'var(--color-muted)' }}
              aria-label={item.dismissed ? `Restore ${item.id}` : `Dismiss ${item.id}`}
            >
              {item.dismissed ? <RotateCcw className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}
      </div>

      <p className={`mt-2 text-sm font-medium ${item.dismissed ? 'line-through' : ''}`} style={{ color: 'var(--color-ink)' }}>
        {item.field}
      </p>
      {item.why_it_matters && (
        <p className="mt-0.5 text-xs" style={{ color: 'var(--color-muted)' }}>
          {item.why_it_matters}
        </p>
      )}

      {editing ? (
        <div className="mt-2 space-y-2">
          <input
            type="text"
            value={draftValue}
            onChange={(e) => setDraftValue(e.target.value)}
            placeholder="Enter confirmed value after checking with the client..."
            aria-label={`Confirmed value for ${item.field}`}
            className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
            }}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={save}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-white"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              <Check className="h-3.5 w-3.5" /> Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        item.resolved_value?.trim() && (
          <p
            className="mt-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
            style={{
              borderColor: '#36548a',
              background: 'var(--color-primary-soft)',
              color: 'var(--color-primary)',
            }}
          >
            {item.resolved_value}
          </p>
        )
      )}
    </article>
  );
}
