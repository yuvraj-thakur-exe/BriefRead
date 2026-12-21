'use client';

import { useState } from 'react';
import { GitCompare, Lock, Unlock, Copy, Check, AlertCircle } from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import type { ChangeOrderResponse } from '@/lib/ai/change-order-service';
import { apiUrl } from '@/lib/api-client';

interface ChangeOrderViewProps {
  currentBrief: BriefResponse | null;
  lockedBaseline: BriefResponse | null;
  lockedBaselineAt: string | null;
  onLockBaseline: () => void;
  onUnlockBaseline: () => void;
  selectedProvider: 'default' | 'gemini' | 'openrouter' | 'groq';
}

const DELTA_STYLES = {
  added: { label: 'Added Scope', color: 'var(--color-unclear)', bg: 'var(--color-unclear-soft)', border: 'var(--color-unclear-border)' },
  modified: { label: 'Modified', color: 'var(--color-primary)', bg: 'var(--color-primary-soft)', border: '#36548a' },
  removed: { label: 'Removed', color: 'var(--color-danger)', bg: 'var(--color-danger-soft)', border: 'var(--color-danger-border)' },
  unclear_change: { label: 'Unclear Change', color: 'var(--color-muted)', bg: 'var(--color-surface-elevated)', border: 'var(--color-border-strong)' },
};

export function ChangeOrderView({
  currentBrief,
  lockedBaseline,
  lockedBaselineAt,
  onLockBaseline,
  onUnlockBaseline,
  selectedProvider,
}: ChangeOrderViewProps) {
  const [followup, setFollowup] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChangeOrderResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const runCompare = async () => {
    if (!lockedBaseline || !followup.trim()) return;
    setLoading(true);
    setError(null);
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
    } catch {
      setError('Network error calling /api/change-order.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <GitCompare className="h-5 w-5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
              Change-Order Comparator
            </h1>
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
            Compare a follow-up client message against a locked approved baseline without ever overwriting agreed scope.
          </p>
        </div>

        {lockedBaseline ? (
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
        ) : (
          currentBrief && (
            <button
              type="button"
              onClick={onLockBaseline}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-[#141416]"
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
            ? 'Click "Lock current brief as baseline" above to protect the approved scope before comparing new client requests.'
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
              onChange={(e) => setFollowup(e.target.value)}
              placeholder='Paste follow-up message (e.g., "Also add multi-language support, Stripe payments, and a client login portal before launch.")...'
              className="w-full resize-y bg-transparent text-sm leading-relaxed placeholder:text-[#8c8c8c] focus:outline-none"
              style={{ color: 'var(--color-ink-body)' }}
            />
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
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    Detected Scope Deltas ({result.deltas.length})
                  </h2>
                  <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                    {result.provider_metadata.provider} / {result.provider_metadata.model} · {result.provider_metadata.duration_ms}ms
                  </span>
                </div>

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
            </div>
          )}
        </>
      )}
    </div>
  );
}
