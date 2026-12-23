'use client';

import { useState } from 'react';
import {
  MessageSquareText,
  Copy,
  Check,
  Pencil,
  Plus,
  EyeOff,
  RotateCcw,
  X,
  MessageCircle,
} from 'lucide-react';
import type { ClientQuestion, QuestionPriority } from '@/lib/schemas/brief';
import { generateClientQuestionsMessage } from '@/lib/domain/export';

interface ClientQuestionsListProps {
  questions: ClientQuestion[];
  readOnly?: boolean;
  onUpdate: (
    id: string,
    patch: { question?: string; priority?: QuestionPriority; reason?: string }
  ) => void;
  onToggleDismiss: (id: string) => void;
  onAdd: (question: string, priority: QuestionPriority, reason: string) => void;
  onOpenPlugins?: () => void;
}

const PRIORITY_STYLES: Record<
  QuestionPriority,
  { label: string; color: string; bg: string; border: string }
> = {
  high: {
    label: 'P0 · High',
    color: 'var(--color-danger)',
    bg: 'var(--color-danger-soft)',
    border: 'var(--color-danger-border)',
  },
  medium: {
    label: 'P1 · Medium',
    color: 'var(--color-unclear)',
    bg: 'var(--color-unclear-soft)',
    border: 'var(--color-unclear-border)',
  },
  low: {
    label: 'P2 · Low',
    color: 'var(--color-muted)',
    bg: 'var(--color-surface-elevated)',
    border: 'var(--color-border-strong)',
  },
};

export function ClientQuestionsList({
  questions,
  readOnly = false,
  onUpdate,
  onToggleDismiss,
  onAdd,
  onOpenPlugins,
}: ClientQuestionsListProps) {
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [messageFormat, setMessageFormat] = useState<'short' | 'standard' | 'detailed'>('short');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftQ, setDraftQ] = useState('');
  const [draftPriority, setDraftPriority] = useState<QuestionPriority>('high');
  const [showAdd, setShowAdd] = useState(false);
  const [newQ, setNewQ] = useState('');
  const [newPriority, setNewPriority] = useState<QuestionPriority>('high');
  const [newReason, setNewReason] = useState('');

  const activeCount = questions.filter((q) => !q.dismissed).length;
  const sorted = [...questions].sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 };
    return rank[a.priority] - rank[b.priority];
  });

  const buildFormattedMessage = () => {
    const active = sorted.filter((q) => !q.dismissed);
    if (active.length === 0) return '';
    if (messageFormat === 'short') {
      return generateClientQuestionsMessage(active);
    }
    if (messageFormat === 'standard') {
      return [
        'Project Discovery Questionnaire',
        '',
        ...active.map(
          (q, idx) => `${idx + 1}. [${PRIORITY_STYLES[q.priority].label}] ${q.question}\n   Why it matters: ${q.reason}`
        ),
      ].join('\n\n');
    }
    return [
      '# Client Discovery Intake Form',
      '',
      ...(['high', 'medium', 'low'] as const).flatMap((prio) => {
        const group = active.filter((q) => q.priority === prio);
        if (group.length === 0) return [];
        return [
          `## ${PRIORITY_STYLES[prio].label}`,
          ...group.map((q) => `- **Question:** ${q.question}\n  - **Context:** ${q.reason}\n  - **Client Answer:** _To be confirmed_`),
          '',
        ];
      }),
    ].join('\n');
  };

  const copyClientMessage = async () => {
    const msg = buildFormattedMessage();
    if (!msg) return;
    await navigator.clipboard.writeText(msg);
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2000);
  };

  const handleAdd = () => {
    if (!newQ.trim()) return;
    onAdd(newQ.trim(), newPriority, newReason.trim());
    setNewQ('');
    setNewReason('');
    setShowAdd(false);
  };

  return (
    <section className="br-card p-5" aria-labelledby="questions-heading">
      <div
        className="mb-3 flex items-center justify-between gap-2 border-b pb-3"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          <h2 id="questions-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Prioritized Client Questions ({activeCount})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {onOpenPlugins && (
            <button
              type="button"
              onClick={onOpenPlugins}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-primary-soft)',
                color: 'var(--color-primary)',
              }}
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Client Plugins &amp; Reply
            </button>
          )}
          <select
            id="client-questions-format"
            name="client_questions_format"
            aria-label="Questionnaire copy format"
            value={messageFormat}
            onChange={(e) => setMessageFormat(e.target.value as 'short' | 'standard' | 'detailed')}
            className="rounded-lg border px-2 py-1.5 text-xs"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface-elevated)',
              color: 'var(--color-ink)',
            }}
          >
            <option value="short">Format: Short message</option>
            <option value="standard">Format: Standard list</option>
            <option value="detailed">Format: Detailed intake</option>
          </select>
          {!readOnly && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface-elevated)',
                color: 'var(--color-ink)',
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add question
            </button>
          )}
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={() => void copyClientMessage()}
            className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-white transition-colors hover:brightness-110 disabled:opacity-50"
            style={{ background: 'var(--color-primary-solid)' }}
          >
            {copiedMessage ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied message
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy client message
              </>
            )}
          </button>
        </div>
      </div>

      <p className="mb-3 text-xs" style={{ color: 'var(--color-muted)' }}>
        Review and edit questions before copying. BriefReady never sends emails or messages automatically.
      </p>

      {showAdd && (
        <div
          className="mb-3 space-y-2 rounded-xl border p-3.5 no-print"
          style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)' }}
        >
          <input
            id="client-question-new-text"
            name="client_question_new_text"
            type="text"
            value={newQ}
            onChange={(e) => setNewQ(e.target.value)}
            placeholder="Write a plain-language client question..."
            aria-label="New client question"
            className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
            }}
          />
          <div className="flex gap-2">
            <select
              id="client-question-new-priority"
              name="client_question_new_priority"
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as QuestionPriority)}
              aria-label="Question priority"
              className="rounded-lg border px-2.5 py-1 text-xs"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
              }}
            >
              <option value="high">P0 · High</option>
              <option value="medium">P1 · Medium</option>
              <option value="low">P2 · Low</option>
            </select>
            <input
              id="client-question-new-reason"
              name="client_question_new_reason"
              type="text"
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="Why this matters (optional)"
              aria-label="Reason for question"
              className="flex-1 rounded-lg border px-2.5 py-1 text-xs"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
              }}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleAdd}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-white"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border px-2.5 py-1 text-xs"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {sorted.length === 0 ? (
        <p
          className="rounded-xl border border-dashed p-4 text-xs"
          style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
        >
          No client questions generated yet.
        </p>
      ) : (
        <ol className="space-y-2.5">
          {sorted.map((q) => {
            const style = PRIORITY_STYLES[q.priority];
            return (
              <li
                key={q.id}
                className="rounded-xl border p-3.5"
                style={{
                  borderColor: 'var(--color-border)',
                  background: q.dismissed ? 'var(--color-surface-subtle)' : 'var(--color-canvas)',
                  opacity: q.dismissed ? 0.6 : 1,
                }}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                      style={{
                        color: style.color,
                        background: style.bg,
                        borderColor: style.border,
                      }}
                    >
                      {style.label}
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
                      {q.id}
                    </span>
                    {q.source_refs.map((ref) => (
                      <span
                        key={ref}
                        className="rounded px-1.5 py-0.5 font-mono text-[11px]"
                        style={{ background: 'var(--color-surface-elevated)', color: 'var(--color-muted)' }}
                      >
                        ref:{ref}
                      </span>
                    ))}
                  </div>

                  {!readOnly && (
                    <div className="flex items-center gap-1 no-print">
                      {editingId !== q.id && !q.dismissed && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(q.id);
                            setDraftQ(q.question);
                            setDraftPriority(q.priority);
                          }}
                          className="rounded p-1 hover:bg-white/10"
                          style={{ color: 'var(--color-muted)' }}
                          aria-label={`Edit question ${q.id}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleDismiss(q.id)}
                        className="rounded p-1 hover:bg-white/10"
                        style={{ color: 'var(--color-muted)' }}
                        aria-label={q.dismissed ? `Restore ${q.id}` : `Dismiss ${q.id}`}
                      >
                        {q.dismissed ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {editingId === q.id ? (
                  <div className="space-y-2">
                    <select
                      value={draftPriority}
                      onChange={(e) => setDraftPriority(e.target.value as QuestionPriority)}
                      aria-label="Edit priority"
                      className="rounded-lg border px-2 py-1 text-xs"
                      style={{
                        borderColor: 'var(--color-border-strong)',
                        background: 'var(--color-surface)',
                        color: 'var(--color-ink)',
                      }}
                    >
                      <option value="high">P0 · High</option>
                      <option value="medium">P1 · Medium</option>
                      <option value="low">P2 · Low</option>
                    </select>
                    <textarea
                      value={draftQ}
                      onChange={(e) => setDraftQ(e.target.value)}
                      rows={2}
                      aria-label="Edit question text"
                      className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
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
                          if (draftQ.trim()) {
                            onUpdate(q.id, { question: draftQ.trim(), priority: draftPriority });
                          }
                          setEditingId(null);
                        }}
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
                  <>
                    <p
                      className={`text-sm font-medium ${q.dismissed ? 'line-through' : ''}`}
                      style={{ color: 'var(--color-ink)' }}
                    >
                      {q.question}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                      {q.reason}
                    </p>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
