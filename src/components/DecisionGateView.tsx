'use client';

import { useState } from 'react';
import { Split, Play, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { DecideResponse } from '@/lib/schemas/brief';
import { runLocalPrecheck } from '@/lib/domain/precheck';
import { SAMPLE_REQUESTS } from '@/lib/domain/samples';
import { apiUrl } from '@/lib/api-client';

interface DecisionGateViewProps {
  initialText: string;
  onUseForBrief: (text: string) => void;
}

export function DecisionGateView({ initialText, onUseForBrief }: DecisionGateViewProps) {
  const [text, setText] = useState(initialText);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DecideResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const precheck = runLocalPrecheck(text);

  const runDecisionGate = async () => {
    if (precheck.is_empty) {
      setError('Enter or paste a client request to score.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/decide'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ original_request: text }),
      });
      if (!res.ok) {
        setError('Could not run Decision Gate check.');
        return;
      }
      const data = (await res.json()) as DecideResponse;
      setResult(data);
    } catch {
      setError('Network error calling /api/decide.');
    } finally {
      setLoading(false);
    }
  };

  const d2 = result?.decision_2_signals;

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-2">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Split className="h-5 w-5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
              Decision Gate · gemini-decision-2
            </h1>
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
            Score completeness, ambiguity, prompt-injection risk, and project category with calibrated <span className="font-mono">noul</span> &amp; <span className="font-mono">choice</span> probabilities.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onUseForBrief(text)}
          disabled={precheck.is_empty}
          className="shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition-colors hover:bg-white/5 disabled:opacity-40"
          style={{
            borderColor: 'var(--color-border-strong)',
            background: 'var(--color-surface)',
            color: 'var(--color-ink)',
          }}
        >
          Open in Brief Builder
        </button>
      </div>

      {/* Composer */}
      <section className="br-composer p-5">
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {SAMPLE_REQUESTS.slice(0, 4).map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setText(sample.text);
                setError(null);
              }}
              className="rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-white/10"
              style={{
                borderColor: 'var(--color-border)',
                background: 'var(--color-surface-elevated)',
                color: 'var(--color-muted)',
              }}
            >
              {sample.label}
            </button>
          ))}
        </div>

        <label htmlFor="decision-input" className="sr-only">
          Request text for Decision Gate scoring
        </label>
        <textarea
          id="decision-input"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste any client message to inspect live gemini-decision-2 probabilities..."
          className="w-full resize-y bg-transparent text-sm leading-relaxed placeholder:text-[#6f747c] focus:outline-none"
          style={{ color: 'var(--color-ink)' }}
        />

        <div className="mt-3 flex items-center justify-between border-t pt-3" style={{ borderColor: 'var(--color-border)' }}>
          <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
            {precheck.is_empty
              ? '0 chars · paste a client message to score'
              : `${text.length} chars · local hint: ${precheck.project_type_hint} (${precheck.ambiguity_severity_hint}/5)`}
          </span>
          <button
            type="button"
            onClick={() => void runDecisionGate()}
            disabled={loading || precheck.is_empty}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
            style={{ background: 'var(--color-primary-solid)' }}
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {loading ? 'Scoring...' : 'Run Decision 2'}
          </button>
        </div>
      </section>

      {error && (
        <div
          className="rounded-xl border px-4 py-3 text-xs"
          style={{
            borderColor: 'var(--color-danger-border)',
            background: 'var(--color-danger-soft)',
            color: 'var(--color-danger)',
          }}
          role="alert"
        >
          {error}
        </div>
      )}

      {result && (
        <div className="grid grid-cols-12 gap-5">
          {/* Noul Probabilities */}
          <section className="br-card col-span-7 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                Binary Signals (<span className="font-mono">noul</span>)
              </h2>
              {d2 && (
                <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                  {d2.model} · {d2.duration_ms}ms
                </span>
              )}
            </div>

            {d2 ? (
              <div className="space-y-3.5">
                {[
                  { label: 'Clear numeric budget', value: d2.p_clear_budget, goodHigh: true },
                  { label: 'Hard calendar deadline', value: d2.p_hard_deadline, goodHigh: true },
                  { label: 'Target audience specified', value: d2.p_target_audience, goodHigh: true },
                  { label: 'Concrete deliverables', value: d2.p_deliverables, goodHigh: true },
                  { label: 'Vague / subjective terms', value: d2.p_vague_adjectives, goodHigh: false },
                  { label: 'Prompt-injection risk', value: d2.p_prompt_injection, goodHigh: false },
                ].map((item) => {
                  const pct = Math.round(item.value * 100);
                  const isWarn = item.goodHigh ? pct < 40 : pct >= 50;
                  const barColor = isWarn
                    ? item.label.includes('injection')
                      ? 'var(--color-danger)'
                      : 'var(--color-unclear)'
                    : 'var(--color-confirmed)';

                  return (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--color-ink)' }}>
                          {isWarn ? (
                            item.label.includes('injection') ? (
                              <ShieldAlert className="h-3.5 w-3.5" style={{ color: 'var(--color-danger)' }} aria-hidden="true" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
                            )
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                          )}
                          {item.label}
                        </span>
                        <span className="font-mono tabular-nums" style={{ color: barColor }}>
                          {pct}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--color-surface-elevated)' }}>
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(2, pct)}%`, background: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                <span className="font-mono">gemini-decision-2</span> did not return live signals. Local deterministic hints: ambiguity {result.ambiguity_severity_hint}/5, matched terms: {result.matched_terms.join(', ') || 'none'}.
              </p>
            )}
          </section>

          {/* Choice Distribution */}
          <section className="br-card col-span-5 p-5">
            <h2 className="mb-4 text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
              Project Type (<span className="font-mono">choice</span>)
            </h2>

            {d2?.project_type_probabilities ? (
              <div className="space-y-3">
                <div
                  className="rounded-xl border p-3"
                  style={{ borderColor: '#36548a', background: 'var(--color-primary-soft)' }}
                >
                  <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--color-muted)' }}>
                    Selected category
                  </p>
                  <p className="mt-0.5 text-lg font-semibold" style={{ color: 'var(--color-primary)' }}>
                    {d2.project_type.replace('_', ' ')} ({Math.round(d2.project_type_confidence * 100)}%)
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  {Object.entries(d2.project_type_probabilities)
                    .sort(([, a], [, b]) => b - a)
                    .map(([label, prob]) => {
                      const pct = Math.round(prob * 1000) / 10;
                      const active = label === d2.project_type;
                      return (
                        <div key={label} className="space-y-1">
                          <div className="flex justify-between font-mono text-xs">
                            <span style={{ color: active ? 'var(--color-ink)' : 'var(--color-muted)' }}>
                              {label}
                            </span>
                            <span style={{ color: active ? 'var(--color-primary)' : 'var(--color-muted)' }}>
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--color-surface-elevated)' }}>
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(1, pct)}%`,
                                background: active ? 'var(--color-primary)' : '#4a4e57',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                Local type hint: <span className="font-mono">{result.project_type_hint}</span>
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
