'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  MessageSquareText,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiUrl } from '@/lib/api-client';
import {
  buildStructuredQuestionnaire,
  proposeResolutionsFromClientReply,
} from '@/lib/domain/questionnaire';
import type { BriefResponse } from '@/lib/schemas/brief';
import type {
  ProposedResolution,
  QuestionnaireFormat,
  StructuredClientQuestion,
} from '@/lib/schemas/plan-and-questionnaire';

interface ClientPluginsPanelProps {
  brief: BriefResponse;
  readOnly?: boolean;
  onApproveResolution: (proposal: ProposedResolution) => void;
}

type ChannelId = 'whatsapp' | 'instagram' | 'telegram' | 'email';

const CHANNEL_META: Array<{
  id: ChannelId;
  label: string;
  hint: string;
  placeholder: string;
}> = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    hint: 'Opens wa.me draft in your browser (never sends automatically).',
    placeholder: 'Digits with country code, e.g. 919876543210',
  },
  {
    id: 'email',
    label: 'Email',
    hint: 'Opens a mailto: draft in your default email app.',
    placeholder: 'client@company.com',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    hint: 'Copies the message first, then opens ig.me/m/ for you to paste.',
    placeholder: 'username (without @)',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    hint: 'Copies the message first, then opens t.me/ for you to paste.',
    placeholder: 'username (without @)',
  },
];

function sanitizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '');
}

export function ClientPluginsPanel({
  brief,
  readOnly = false,
  onApproveResolution,
}: ClientPluginsPanelProps) {
  const [format, setFormat] = useState<QuestionnaireFormat>('short_message');
  const localBuilt = useMemo(() => buildStructuredQuestionnaire(brief), [brief]);
  const [draftOverride, setDraftOverride] = useState<{ key: string; text: string } | null>(null);
  const [apiQuestionnaire, setApiQuestionnaire] = useState<{
    key: string;
    formattedText: string;
    questions: StructuredClientQuestion[];
  } | null>(null);
  const [loadingQ, setLoadingQ] = useState(false);

  const cacheKey = `${brief.request_id}:${format}`;
  const syncedApi = apiQuestionnaire?.key === cacheKey ? apiQuestionnaire : null;
  const sourceTag: 'api' | 'local' = syncedApi ? 'api' : 'local';
  const structuredQuestions = syncedApi?.questions ?? localBuilt.questions;
  const formattedText =
    draftOverride?.key === cacheKey
      ? draftOverride.text
      : (syncedApi?.formattedText ?? localBuilt.formats[format]);
  const setFormattedText = (text: string) => setDraftOverride({ key: cacheKey, text });

  const [channel, setChannel] = useState<ChannelId>('whatsapp');
  const [recipient, setRecipient] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);

  const [replyText, setReplyText] = useState('');
  const [parsingReply, setParsingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [proposals, setProposals] = useState<ProposedResolution[]>([]);
  const [unmatchedLines, setUnmatchedLines] = useState<string[]>([]);
  const [appliedKeys, setAppliedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;

    async function loadFromApi() {
      setLoadingQ(true);
      try {
        const res = await fetch(apiUrl('/api/questionnaire'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ brief, format }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          formatted_text?: string;
          questions?: StructuredClientQuestion[];
        };
        if (!active) return;
        setApiQuestionnaire({
          key: cacheKey,
          formattedText: json.formatted_text ?? localBuilt.formats[format],
          questions: Array.isArray(json.questions) ? json.questions : localBuilt.questions,
        });
      } catch {
        // Keep deterministic local fallback silently
      } finally {
        if (active) setLoadingQ(false);
      }
    }

    void loadFromApi();
    return () => {
      active = false;
    };
  }, [brief, cacheKey, format, localBuilt]);

  const buildChannelLink = (): string | null => {
    const clean = recipient.trim();
    if (!clean) return null;
    if (channel === 'whatsapp') {
      const digits = clean.replace(/\D/g, '');
      if (digits.length < 7) return null;
      return `https://wa.me/${digits}?text=${encodeURIComponent(formattedText)}`;
    }
    if (channel === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return null;
      return `mailto:${encodeURIComponent(clean)}?subject=${encodeURIComponent('Quick clarification questions for your project brief')}&body=${encodeURIComponent(formattedText)}`;
    }
    if (channel === 'instagram') {
      const handle = sanitizeHandle(clean);
      return handle ? `https://ig.me/m/${encodeURIComponent(handle)}` : null;
    }
    const handle = sanitizeHandle(clean);
    return handle ? `https://t.me/${encodeURIComponent(handle)}` : null;
  };

  const handleCopyMessage = async () => {
    if (!formattedText.trim()) return;
    await navigator.clipboard.writeText(formattedText);
    setCopiedMsg(true);
    window.setTimeout(() => setCopiedMsg(false), 2000);
  };

  const handleOpenDraft = async () => {
    const href = buildChannelLink();
    if (!href) {
      setDraftNotice(`Enter a valid ${CHANNEL_META.find((c) => c.id === channel)?.label} handle or contact first.`);
      return;
    }
    if (channel === 'instagram' || channel === 'telegram') {
      await navigator.clipboard.writeText(formattedText);
      setDraftNotice('Message copied to clipboard. Opening chat link so you can review and paste manually.');
    } else {
      setDraftNotice('Opening external draft. BriefReady never sends messages automatically.');
    }
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const handleMatchClientReply = async () => {
    if (replyText.trim().length < 3) return;
    setParsingReply(true);
    setReplyError(null);
    setAppliedKeys({});
    try {
      const res = await fetch(apiUrl('/api/questionnaire/apply-reply'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief,
          client_reply_text: replyText.trim(),
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          proposals: ProposedResolution[];
          unmatched_lines: string[];
        };
        setProposals(json.proposals ?? []);
        setUnmatchedLines(json.unmatched_lines ?? []);
      } else {
        const fallback = proposeResolutionsFromClientReply(brief, replyText.trim());
        setProposals(fallback.proposals);
        setUnmatchedLines(fallback.unmatched_lines);
      }
    } catch {
      const fallback = proposeResolutionsFromClientReply(brief, replyText.trim());
      setProposals(fallback.proposals);
      setUnmatchedLines(fallback.unmatched_lines);
    } finally {
      setParsingReply(false);
    }
  };

  const activeChannel = CHANNEL_META.find((c) => c.id === channel) ?? CHANNEL_META[0]!;

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
              Client Plugins &amp; Reply Matcher
            </h1>
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
            Prepare 3-format clarification drafts for WhatsApp, Email, Instagram, or Telegram — then match client replies back with verbatim quote verification.
          </p>
        </div>

        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
          style={{
            borderColor: 'var(--color-confirmed-border)',
            background: 'var(--color-confirmed-soft)',
            color: 'var(--color-confirmed)',
          }}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Zero Auto-Send
        </span>
      </div>

      {/* 1. Questionnaire Composer */}
      <section className="br-card space-y-4 p-5" aria-labelledby="plugins-composer-h">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h2 id="plugins-composer-h" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
              1. Generate Questionnaire Draft ({structuredQuestions.length} open)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
              {loadingQ ? 'Syncing /api/questionnaire...' : sourceTag === 'api' ? 'API synced' : 'Local fallback'}
            </span>
            <select
              aria-label="Questionnaire format"
              value={format}
              onChange={(e) => setFormat(e.target.value as QuestionnaireFormat)}
              className="rounded-lg border px-2.5 py-1.5 text-xs"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface-elevated)',
                color: 'var(--color-ink)',
              }}
            >
              <option value="short_message">Short message (P0 top 5)</option>
              <option value="standard_questionnaire">Standard questionnaire</option>
              <option value="detailed_intake">Detailed intake form (Markdown)</option>
            </select>
          </div>
        </div>

        {structuredQuestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {structuredQuestions.slice(0, 8).map((sq) => (
              <span
                key={sq.id}
                className="rounded-full border px-2.5 py-0.5 text-xs"
                style={{
                  borderColor: 'var(--color-border-strong)',
                  background: 'var(--color-canvas)',
                  color: 'var(--color-muted)',
                }}
              >
                {sq.priority_label} · <span className="font-mono">{sq.answer_type.replace('_', ' ')}</span>
              </span>
            ))}
          </div>
        )}

        <textarea
          rows={7}
          value={formattedText}
          onChange={(e) => setFormattedText(e.target.value)}
          aria-label="Editable client questionnaire draft"
          className="w-full rounded-xl border p-3.5 font-mono text-xs leading-relaxed"
          style={{
            borderColor: 'var(--color-border-strong)',
            background: 'var(--color-canvas)',
            color: 'var(--color-ink-body)',
          }}
        />

        {/* Channel Plugin Selector */}
        <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Messaging channels">
            {CHANNEL_META.map((c) => {
              const active = c.id === channel;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setChannel(c.id);
                    setDraftNotice(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
                  style={{
                    borderColor: active ? 'var(--color-primary)' : 'var(--color-border-strong)',
                    background: active ? 'var(--color-primary-soft)' : 'var(--color-surface)',
                    color: active ? 'var(--color-ink)' : 'var(--color-muted)',
                  }}
                >
                  {c.id === 'email' ? (
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {c.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
            {activeChannel.hint} Contact details stay strictly in memory for this session.
          </p>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder={activeChannel.placeholder}
              aria-label={`${activeChannel.label} contact`}
              className="min-w-[220px] flex-1 rounded-lg border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
              }}
            />
            <button
              type="button"
              onClick={() => void handleCopyMessage()}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-white/5"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface-elevated)',
                color: 'var(--color-ink)',
              }}
            >
              {copiedMsg ? (
                <>
                  <Check className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Draft
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleOpenDraft()}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Open {activeChannel.label} Draft
            </button>
          </div>

          {draftNotice && (
            <p className="text-xs" style={{ color: 'var(--color-confirmed)' }} role="status">
              {draftNotice}
            </p>
          )}
        </div>
      </section>

      {/* 2. Apply Client Reply (Adaptive Quote-Verified Matcher) */}
      <section className="br-card space-y-4 p-5" aria-labelledby="plugins-reply-h">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
            <h2 id="plugins-reply-h" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
              2. Paste Client Reply &amp; Match Open Decisions
            </h2>
          </div>
          <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
            Human approval required before applying
          </span>
        </div>

        <textarea
          rows={4}
          value={replyText}
          disabled={readOnly}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder='Paste the client reply (e.g., "Budget is $4,500 USD. Launch deadline is 2027-02-15. Hosting will be managed on our Vercel account.")...'
          aria-label="Client reply text to match"
          className="w-full rounded-xl border p-3.5 text-xs leading-relaxed disabled:opacity-60"
          style={{
            borderColor: 'var(--color-border-strong)',
            background: 'var(--color-canvas)',
            color: 'var(--color-ink-body)',
          }}
        />

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={readOnly || parsingReply || replyText.trim().length < 3}
            onClick={() => void handleMatchClientReply()}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
            style={{ background: 'var(--color-primary-solid)' }}
          >
            {parsingReply ? 'Matching quotes...' : 'Match Reply to Open Decisions'}
          </button>
        </div>

        {replyError && (
          <div
            className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs"
            style={{
              borderColor: 'var(--color-danger-border)',
              background: 'var(--color-danger-soft)',
              color: 'var(--color-danger)',
            }}
            role="alert"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {replyError}
          </div>
        )}

        {proposals.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-muted)' }}>
              Proposed Resolutions ({proposals.length})
            </h3>
            {proposals.map((p) => {
              const key = `${p.target_type}:${p.target_id}`;
              const applied = Boolean(appliedKeys[key]);
              return (
                <article
                  key={key}
                  className="rounded-xl border p-3.5"
                  style={{
                    borderColor: p.verified ? 'var(--color-confirmed-border)' : 'var(--color-unclear-border)',
                    background: 'var(--color-canvas)',
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                          {p.target_label}
                        </span>
                        <span
                          className="rounded-full border px-2 py-0.5 text-xs"
                          style={{
                            borderColor: p.verified ? 'var(--color-confirmed-border)' : 'var(--color-danger-border)',
                            color: p.verified ? 'var(--color-confirmed)' : 'var(--color-danger)',
                          }}
                        >
                          {p.verified ? 'Quote verified' : 'Unverified quote'}
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--color-ink-body)' }}>
                        Proposed update: {p.proposed_answer}
                      </p>
                      <p className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                        &ldquo;{p.source_quote}&rdquo;
                      </p>
                    </div>

                    {!readOnly && (
                      <button
                        type="button"
                        disabled={applied || !p.verified}
                        onClick={() => {
                          onApproveResolution(p);
                          setAppliedKeys((prev) => ({ ...prev, [key]: true }));
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60"
                        style={{
                          background: applied ? 'var(--color-confirmed-soft)' : 'var(--color-primary-solid)',
                          color: applied ? 'var(--color-confirmed)' : '#ffffff',
                          border: applied ? '1px solid var(--color-confirmed-border)' : 'none',
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {applied ? 'Applied' : 'Approve & Apply'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {unmatchedLines.length > 0 && (
          <div className="rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}>
            <p className="mb-1.5 font-semibold" style={{ color: 'var(--color-muted)' }}>
              Unmatched client reply lines (review manually for possible scope creep):
            </p>
            <ul className="list-disc space-y-1 pl-4" style={{ color: 'var(--color-ink-body)' }}>
              {unmatchedLines.map((line, i) => (
                <li key={`${i}-${line.slice(0, 12)}`}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
