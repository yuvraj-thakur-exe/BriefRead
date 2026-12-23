'use client';

import { useEffect, useState } from 'react';
import {
  GitCompare,
  Lock,
  Unlock,
  Copy,
  Check,
  AlertCircle,
  Eye,
  Save,
  CheckCircle2,
  XCircle,
  Calculator,
  MessageSquareQuote,
} from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import type { ChangeOrderResponse } from '@/lib/ai/change-order-service';
import type { ChangeOrderStatus } from '@/lib/schemas/persistence';
import {
  calculateUserChangeEstimate,
  generateChangeOrderPushbackScripts,
} from '@/lib/domain/scope-boundaries';
import { apiUrl } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth-store';

interface ChangeOrderViewProps {
  currentBrief: BriefResponse | null;
  lockedBaseline: BriefResponse | null;
  lockedBaselineAt: string | null;
  onLockBaseline: () => void;
  onUnlockBaseline: () => void;
  selectedProvider: 'default' | 'gemini' | 'openrouter' | 'groq';
  readOnly?: boolean;
  canLockBaseline?: boolean;
}

const DELTA_STYLES = {
  added: { label: 'Added Scope', color: 'var(--color-unclear)', bg: 'var(--color-unclear-soft)', border: 'var(--color-unclear-border)' },
  modified: { label: 'Modified', color: 'var(--color-primary)', bg: 'var(--color-primary-soft)', border: '#36548a' },
  removed: { label: 'Removed', color: 'var(--color-danger)', bg: 'var(--color-danger-soft)', border: 'var(--color-danger-border)' },
  unclear_change: { label: 'Unclear Change', color: 'var(--color-muted)', bg: 'var(--color-surface-elevated)', border: 'var(--color-border-strong)' },
};

const STATUS_BADGE_STYLES: Record<
  ChangeOrderStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  draft: {
    label: 'draft',
    color: 'var(--color-unclear)',
    bg: 'var(--color-unclear-soft)',
    border: 'var(--color-unclear-border)',
  },
  applied: {
    label: 'applied',
    color: 'var(--color-confirmed)',
    bg: 'var(--color-confirmed-soft)',
    border: 'var(--color-confirmed-border)',
  },
  rejected: {
    label: 'rejected',
    color: 'var(--color-danger)',
    bg: 'var(--color-danger-soft)',
    border: 'var(--color-danger-border)',
  },
};

const RISK_STYLES: Record<'low' | 'medium' | 'high', { color: string; border: string }> = {
  low: { color: 'var(--color-confirmed)', border: 'var(--color-confirmed-border)' },
  medium: { color: 'var(--color-unclear)', border: 'var(--color-unclear-border)' },
  high: { color: 'var(--color-danger)', border: 'var(--color-danger-border)' },
};

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `co-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatUtcTimestamp(iso: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${parsed.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}

export function ChangeOrderView({
  currentBrief,
  lockedBaseline,
  lockedBaselineAt,
  onLockBaseline,
  onUnlockBaseline,
  selectedProvider,
  readOnly = false,
  canLockBaseline = true,
}: ChangeOrderViewProps) {
  const activeBriefId = useAuthStore((s) => s.activeBriefId);
  const activeBriefVersion = useAuthStore((s) => s.activeBriefVersion);
  const activeBriefStoreRaw = useAuthStore((s) => s.activeBriefStoreRaw);
  const changeOrders = useAuthStore((s) => s.changeOrders);
  const isLoadingChangeOrders = useAuthStore((s) => s.isLoadingChangeOrders);
  const createChangeOrderRemote = useAuthStore((s) => s.createChangeOrderRemote);
  const updateChangeOrderStatusRemote = useAuthStore((s) => s.updateChangeOrderStatusRemote);
  const fetchChangeOrders = useAuthStore((s) => s.fetchChangeOrders);

  const [followup, setFollowup] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChangeOrderResponse | null>(null);
  const [draftIdempotencyKey, setDraftIdempotencyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pushbackTone, setPushbackTone] = useState<'collaborative' | 'professional' | 'firm'>('professional');
  const [copiedScript, setCopiedScript] = useState(false);
  const [calcCurrency, setCalcCurrency] = useState('USD');
  const [calcQuote, setCalcQuote] = useState('');
  const [calcPct, setCalcPct] = useState('');
  const [calcRate, setCalcRate] = useState('');
  const [calcHours, setCalcHours] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);
  const [savedOrderNotice, setSavedOrderNotice] = useState<string | null>(null);
  const [saveOrderError, setSaveOrderError] = useState<string | null>(null);
  const [actingOrderId, setActingOrderId] = useState<string | null>(null);
  const [actionErrors, setActionErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (activeBriefId) {
      void fetchChangeOrders(activeBriefId);
    }
  }, [activeBriefId, fetchChangeOrders]);

  const runCompare = async () => {
    if (readOnly || !lockedBaseline || !followup.trim()) return;
    setLoading(true);
    setError(null);
    setSavedOrderNotice(null);
    setSaveOrderError(null);
    try {
      const res = await fetch(apiUrl('/api/change-order'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseline: lockedBaseline,
          followup_request: followup,
          ...(selectedProvider !== 'default' ? { preferred_provider: selectedProvider } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? 'Change-Order comparison failed.');
        return;
      }
      setResult(json as ChangeOrderResponse);
      setDraftIdempotencyKey(createIdempotencyKey());
    } catch {
      setError('Network error calling /api/change-order.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveChangeOrder = async () => {
    if (readOnly || !activeBriefId || !result || !followup.trim()) return;
    const idempotencyKey = draftIdempotencyKey ?? createIdempotencyKey();
    setDraftIdempotencyKey(idempotencyKey);
    setSavingOrder(true);
    setSaveOrderError(null);
    setSavedOrderNotice(null);
    try {
      const response = await createChangeOrderRemote({
        briefId: activeBriefId,
        followupRequest: followup,
        storeRawRequest: activeBriefStoreRaw,
        analysis: result,
        idempotencyKey,
      });
      if (!response.ok) {
        setSaveOrderError(response.message ?? 'Could not save change order to history.');
        return;
      }
      setSavedOrderNotice(
        `Saved change order ${response.changeOrder?.change_order_id ?? ''} to history.`
      );
      setDraftIdempotencyKey(null);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleUpdateOrderStatus = async (
    changeOrderId: string,
    baselineVersion: number,
    status: 'applied' | 'rejected'
  ) => {
    if (readOnly || !activeBriefId) return;
    setActingOrderId(changeOrderId);
    setActionErrors((prev) => {
      const next = { ...prev };
      delete next[changeOrderId];
      return next;
    });
    try {
      const response = await updateChangeOrderStatusRemote({
        briefId: activeBriefId,
        changeOrderId,
        status,
        ...(status === 'applied'
          ? { expectedBriefVersion: activeBriefVersion ?? baselineVersion }
          : {}),
      });
      if (!response.ok) {
        setActionErrors((prev) => ({
          ...prev,
          [changeOrderId]: response.conflict
            ? `Conflict: ${response.message ?? 'Brief version changed. Reload latest and retry.'}`
            : (response.message ?? `Could not mark change order as ${status}.`),
        }));
      }
    } finally {
      setActingOrderId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <GitCompare className="h-5 w-5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
              Change-Order Comparator
            </h1>
            {readOnly && (
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  borderColor: '#363636',
                  background: '#262626',
                  color: '#9ca3af',
                }}
              >
                <Eye className="h-3 w-3" aria-hidden="true" />
                View-only access
              </span>
            )}
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
            Compare a follow-up client message against a locked approved baseline without ever overwriting agreed scope.
          </p>
        </div>

        {lockedBaseline ? (
          readOnly ? (
            <span
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium opacity-75"
              style={{
                borderColor: 'var(--color-confirmed-border)',
                background: 'var(--color-confirmed-soft)',
                color: 'var(--color-confirmed)',
              }}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Baseline locked ({lockedBaseline.request_id})
            </span>
          ) : (
            <button
              type="button"
              onClick={onUnlockBaseline}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium"
              style={{
                borderColor: 'var(--color-confirmed-border)',
                background: 'var(--color-confirmed-soft)',
                color: 'var(--color-confirmed)',
              }}
            >
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              Unlock baseline ({lockedBaseline.request_id})
            </button>
          )
        ) : (
          currentBrief &&
          !readOnly && (
            <button
              type="button"
              onClick={onLockBaseline}
              disabled={!canLockBaseline}
              title={
                !canLockBaseline
                  ? 'Only workspace owners and admins can lock baselines'
                  : undefined
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-[#141416] disabled:cursor-not-allowed disabled:opacity-50"
              style={{ background: '#f1f3f5' }}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Lock current brief as baseline
            </button>
          )
        )}
      </div>

      {!lockedBaseline ? (
        <div className="br-card p-6 text-center text-xs" style={{ color: 'var(--color-muted)' }}>
          {currentBrief
            ? readOnly
              ? 'No baseline is locked for this brief. View-only access cannot lock baselines.'
              : canLockBaseline
                ? 'Click "Lock current brief as baseline" above to protect the approved scope before comparing new client requests.'
                : 'Only workspace owners and admins can lock baselines for this brief.'
            : 'Analyze and approve a brief first, then lock it as a baseline to detect scope creep.'}
        </div>
      ) : (
        <>
          <section className="br-composer p-5">
            <p className="mb-2 text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Frozen baseline: <code className="font-mono text-[#d4d4d4]">{lockedBaseline.request_id}</code>
              {lockedBaselineAt ? ` · locked ${lockedBaselineAt.slice(11, 19)} UTC` : ''} (
              {lockedBaseline.confirmed_items.filter((c) => !c.dismissed).length} confirmed requirements protected)
            </p>
            <label htmlFor="followup-textarea" className="sr-only">
              Follow-up client message
            </label>
            <textarea
              id="followup-textarea"
              rows={4}
              value={followup}
              disabled={readOnly}
              onChange={(e) => setFollowup(e.target.value)}
              placeholder='Paste follow-up message (e.g., "Also add multi-language support, Stripe payments, and a client login portal before launch.")...'
              className="w-full resize-y bg-transparent text-sm leading-relaxed placeholder:text-[#8c8c8c] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              style={{ color: 'var(--color-ink-body)' }}
            />
            {!readOnly && (
              <div className="mt-3 flex items-center justify-end border-t pt-3" style={{ borderColor: '#363636' }}>
                <button
                  type="button"
                  disabled={loading || !followup.trim()}
                  onClick={() => void runCompare()}
                  className="rounded-full px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-40"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  {loading ? 'Comparing against baseline...' : 'Detect Scope Changes'}
                </button>
              </div>
            )}
          </section>

          {error && (
            <div
              className="flex items-center gap-2 rounded-xl border px-4 py-3 text-xs"
              style={{
                borderColor: 'var(--color-danger-border)',
                background: 'var(--color-danger-soft)',
                color: 'var(--color-danger)',
              }}
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className="br-card p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    Detected Scope Deltas ({result.deltas.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                      {result.provider_metadata.provider} / {result.provider_metadata.model} · {result.provider_metadata.duration_ms}ms
                    </span>
                    {activeBriefId && !readOnly && (
                      <button
                        type="button"
                        disabled={savingOrder || !draftIdempotencyKey}
                        onClick={() => void handleSaveChangeOrder()}
                        className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                        style={{ background: 'var(--color-primary-solid)' }}
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        {savingOrder
                          ? 'Saving...'
                          : draftIdempotencyKey
                            ? 'Save Change Order to History'
                            : 'Saved to History'}
                      </button>
                    )}
                  </div>
                </div>

                {savedOrderNotice && (
                  <div
                    className="mb-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--color-confirmed-border)',
                      background: 'var(--color-confirmed-soft)',
                      color: 'var(--color-confirmed)',
                    }}
                    role="status"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {savedOrderNotice}
                  </div>
                )}

                {saveOrderError && (
                  <div
                    className="mb-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--color-danger-border)',
                      background: 'var(--color-danger-soft)',
                      color: 'var(--color-danger)',
                    }}
                    role="alert"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {saveOrderError}
                  </div>
                )}

                {result.deltas.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--color-confirmed)' }}>
                    No scope changes detected against the locked baseline.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {result.deltas.map((d) => {
                      const style = DELTA_STYLES[d.change_type];
                      return (
                        <article
                          key={d.id}
                          className="rounded-xl border p-3.5"
                          style={{ borderColor: style.border, background: 'var(--color-canvas)' }}
                        >
                          <div className="mb-1.5 flex items-center gap-2">
                            <span
                              className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                              style={{ color: style.color, background: style.bg, borderColor: style.border }}
                            >
                              {style.label}
                            </span>
                            {d.verified ? (
                              <span className="text-[10px]" style={{ color: 'var(--color-confirmed)' }}>
                                Quote verified
                              </span>
                            ) : (
                              <span className="text-[10px]" style={{ color: 'var(--color-danger)' }}>
                                Unverified quote — review manually
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
                            {d.summary}
                          </p>
                          <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                            {d.impact_note}
                          </p>
                          {d.source_quote && (
                            <p className="mt-2 rounded border px-2 py-1 font-mono text-[11px]" style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}>
                              &ldquo;{d.source_quote}&rdquo;
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="br-card p-5">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    Draft Change-Order Note (review before copying)
                  </h2>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(result.draft_change_order_note);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs"
                    style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                  >
                    {copied ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy note'}
                  </button>
                </div>
                <p className="whitespace-pre-wrap rounded-xl border p-3.5 text-xs leading-relaxed" style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)', color: 'var(--color-ink-body)' }}>
                  {result.draft_change_order_note}
                </p>
              </div>

              {/* 3-Tone Pushback Scripts */}
              {(() => {
                const scripts = result.pushback_scripts ?? generateChangeOrderPushbackScripts(result.deltas);
                const scriptText = scripts[pushbackTone];
                return (
                  <div className="br-card space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MessageSquareQuote className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                        <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                          3-Tone Pushback Scripts (Draft Only)
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(scriptText);
                          setCopiedScript(true);
                          setTimeout(() => setCopiedScript(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                      >
                        {copiedScript ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                        {copiedScript ? 'Copied' : 'Copy script'}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pushback script tone">
                      {(
                        [
                          { id: 'collaborative', label: 'Collaborative' },
                          { id: 'professional', label: 'Professional' },
                          { id: 'firm', label: 'Firm' },
                        ] as const
                      ).map((t) => {
                        const active = pushbackTone === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setPushbackTone(t.id)}
                            className="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
                            style={{
                              borderColor: active ? 'var(--color-primary)' : 'var(--color-border-strong)',
                              background: active ? 'var(--color-primary-soft)' : 'var(--color-canvas)',
                              color: active ? 'var(--color-ink)' : 'var(--color-muted)',
                            }}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>

                    <p
                      className="whitespace-pre-wrap rounded-xl border p-3.5 text-xs leading-relaxed"
                      style={{
                        borderColor: 'var(--color-border)',
                        background: 'var(--color-canvas)',
                        color: 'var(--color-ink-body)',
                      }}
                    >
                      {scriptText}
                    </p>
                  </div>
                );
              })()}
            </div>
          )}

          {/* User-Input Change Cost Calculator (Never AI Pricing) */}
          {(() => {
            const parsedQuote = calcQuote.trim() !== '' && Number.isFinite(Number(calcQuote)) ? Math.max(0, Number(calcQuote)) : undefined;
            const parsedPct = calcPct.trim() !== '' && Number.isFinite(Number(calcPct)) ? Math.max(0, Number(calcPct)) : undefined;
            const parsedRate = calcRate.trim() !== '' && Number.isFinite(Number(calcRate)) ? Math.max(0, Number(calcRate)) : undefined;
            const parsedHours = calcHours.trim() !== '' && Number.isFinite(Number(calcHours)) ? Math.max(0, Number(calcHours)) : undefined;
            const estimate = calculateUserChangeEstimate({
              currency: calcCurrency || 'USD',
              original_quote: parsedQuote,
              scope_increase_percent: parsedPct,
              hourly_rate: parsedRate,
              estimated_extra_hours: parsedHours,
            });
            return (
              <section className="br-card space-y-4 p-5" aria-labelledby="calc-heading">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="flex items-center gap-2">
                    <Calculator className="h-4 w-4" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                    <h2 id="calc-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                      Change Cost Calculator
                    </h2>
                  </div>
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-xs font-medium"
                    style={{
                      borderColor: 'var(--color-unclear-border)',
                      background: 'var(--color-unclear-soft)',
                      color: 'var(--color-unclear)',
                    }}
                  >
                    User Estimate Only — Not AI Pricing
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="space-y-1 text-xs">
                    <span style={{ color: 'var(--color-muted)' }}>Currency</span>
                    <input
                      type="text"
                      maxLength={6}
                      value={calcCurrency}
                      onChange={(e) => setCalcCurrency(e.target.value.toUpperCase())}
                      className="w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs"
                      style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)', color: 'var(--color-ink)' }}
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span style={{ color: 'var(--color-muted)' }}>Original quote</span>
                    <input
                      type="number"
                      min="0"
                      value={calcQuote}
                      onChange={(e) => setCalcQuote(e.target.value)}
                      placeholder="e.g. 2000"
                      className="w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs"
                      style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)', color: 'var(--color-ink)' }}
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span style={{ color: 'var(--color-muted)' }}>Scope increase (%)</span>
                    <input
                      type="number"
                      min="0"
                      value={calcPct}
                      onChange={(e) => setCalcPct(e.target.value)}
                      placeholder="e.g. 20"
                      className="w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs"
                      style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)', color: 'var(--color-ink)' }}
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span style={{ color: 'var(--color-muted)' }}>Hourly rate</span>
                    <input
                      type="number"
                      min="0"
                      value={calcRate}
                      onChange={(e) => setCalcRate(e.target.value)}
                      placeholder="e.g. 50"
                      className="w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs"
                      style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)', color: 'var(--color-ink)' }}
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span style={{ color: 'var(--color-muted)' }}>Extra hours</span>
                    <input
                      type="number"
                      min="0"
                      value={calcHours}
                      onChange={(e) => setCalcHours(e.target.value)}
                      placeholder="e.g. 8"
                      className="w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs"
                      style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)', color: 'var(--color-ink)' }}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border p-3.5" style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}>
                    <p className="text-xs" style={{ color: 'var(--color-muted)' }}>By % of original quote</p>
                    <p className="mt-1 font-mono text-lg font-semibold" style={{ color: 'var(--color-ink)' }}>
                      {estimate.by_percentage !== null
                        ? `${estimate.currency} ${estimate.by_percentage.toLocaleString()}`
                        : 'Enter quote & %'}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3.5" style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}>
                    <p className="text-xs" style={{ color: 'var(--color-muted)' }}>By hourly rate × extra hours</p>
                    <p className="mt-1 font-mono text-lg font-semibold" style={{ color: 'var(--color-ink)' }}>
                      {estimate.by_hours !== null
                        ? `${estimate.currency} ${estimate.by_hours.toLocaleString()}`
                        : 'Enter rate & hours'}
                    </p>
                  </div>
                </div>
                <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  {estimate.note}
                </p>
              </section>
            );
          })()}

          {activeBriefId && (
            <section className="br-card p-5" aria-labelledby="saved-change-orders-heading">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
                <h2
                  id="saved-change-orders-heading"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--color-ink)' }}
                >
                  Saved Change Orders ({changeOrders.length})
                </h2>
                {isLoadingChangeOrders && (
                  <span className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                    Refreshing...
                  </span>
                )}
              </div>

              {changeOrders.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  {isLoadingChangeOrders
                    ? 'Loading saved change orders...'
                    : 'No saved change orders yet for this brief.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {changeOrders.map((co) => {
                    const statusStyle = STATUS_BADGE_STYLES[co.status];
                    const riskStyle = RISK_STYLES[co.diff_summary.risk_level];
                    const isActing = actingOrderId === co.change_order_id;
                    const itemError = actionErrors[co.change_order_id];

                    return (
                      <article
                        key={co.change_order_id}
                        className="rounded-xl border p-4"
                        style={{
                          borderColor: 'var(--color-border-strong)',
                          background: 'var(--color-canvas)',
                        }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                                style={{
                                  color: statusStyle.color,
                                  background: statusStyle.bg,
                                  borderColor: statusStyle.border,
                                }}
                              >
                                {statusStyle.label}
                              </span>
                              <span
                                className="rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase"
                                style={{
                                  color: riskStyle.color,
                                  borderColor: riskStyle.border,
                                }}
                              >
                                Risk: {co.diff_summary.risk_level}
                              </span>
                              <span className="font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
                                {co.change_order_id}
                              </span>
                            </div>

                            <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                              Baseline v{co.baseline_version}
                              {co.applied_brief_version
                                ? ` · Applied at v${co.applied_brief_version}`
                                : ''}
                              {' · '}
                              {formatUtcTimestamp(co.created_at)}
                            </p>

                            <p className="font-mono text-[11px]" style={{ color: 'var(--color-ink-body)' }}>
                              +{co.diff_summary.added_count} added · ~{co.diff_summary.modified_count} modified · -{co.diff_summary.removed_count} removed
                            </p>
                          </div>

                          {co.status === 'draft' && !readOnly && (
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                disabled={isActing}
                                onClick={() =>
                                  void handleUpdateOrderStatus(
                                    co.change_order_id,
                                    co.baseline_version,
                                    'applied'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:brightness-110 disabled:opacity-50"
                                style={{
                                  borderColor: 'var(--color-confirmed-border)',
                                  background: 'var(--color-confirmed-soft)',
                                  color: 'var(--color-confirmed)',
                                }}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Apply to Brief
                              </button>
                              <button
                                type="button"
                                disabled={isActing}
                                onClick={() =>
                                  void handleUpdateOrderStatus(
                                    co.change_order_id,
                                    co.baseline_version,
                                    'rejected'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:brightness-110 disabled:opacity-50"
                                style={{
                                  borderColor: 'var(--color-danger-border)',
                                  background: 'var(--color-danger-soft)',
                                  color: 'var(--color-danger)',
                                }}
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Reject
                              </button>
                            </div>
                          )}
                        </div>

                        {itemError && (
                          <div
                            className="mt-2.5 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs"
                            style={{
                              borderColor: 'var(--color-danger-border)',
                              background: 'var(--color-danger-soft)',
                              color: 'var(--color-danger)',
                            }}
                            role="alert"
                          >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {itemError}
                          </div>
                        )}

                        {co.changes.length > 0 && (
                          <ul className="mt-3 space-y-1.5 border-t pt-3" style={{ borderColor: 'var(--color-border)' }}>
                            {co.changes.map((ch) => (
                              <li key={ch.id} className="text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className="rounded px-1.5 py-0.5 font-mono text-[10px] uppercase"
                                    style={{
                                      background: 'var(--color-surface-elevated)',
                                      color: 'var(--color-ink)',
                                    }}
                                  >
                                    {ch.change_type}
                                  </span>
                                  <span className="font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
                                    {ch.field_path}
                                  </span>
                                  <span
                                    className="text-[10px]"
                                    style={{
                                      color: ch.verified
                                        ? 'var(--color-confirmed)'
                                        : 'var(--color-danger)',
                                    }}
                                  >
                                    {ch.verified ? 'Quote verified' : 'Unverified quote'}
                                  </span>
                                </div>
                                <p className="mt-0.5" style={{ color: 'var(--color-ink-body)' }}>
                                  {ch.impact_note}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
