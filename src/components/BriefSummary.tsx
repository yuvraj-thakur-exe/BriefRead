'use client';

import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldAlert,
  Layers,
} from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';

interface BriefSummaryProps {
  brief: BriefResponse;
  cacheHitNotice?: boolean;
}

const PROJECT_TYPE_LABELS: Record<BriefResponse['decision_gate']['project_type'], string> = {
  website: 'Website',
  video_production: 'Video Production',
  branding_design: 'Branding / Design',
  mobile_app: 'Mobile App',
  other: 'Other',
};

export function BriefSummary({ brief, cacheHitNotice = false }: BriefSummaryProps) {
  const confirmedCount = brief.confirmed_items.filter((i) => !i.dismissed).length;
  const unclearCount = brief.unclear_items.filter((i) => !i.dismissed).length;
  const missingCount = brief.missing_decisions.filter((i) => !i.dismissed).length;
  const warningCount = brief.validation_warnings.length;
  const severity = brief.decision_gate.ambiguity_severity;

  return (
    <section
      className="br-card p-5"
      aria-labelledby="brief-summary-heading"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Layers className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          <h2 id="brief-summary-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Analysis Summary
          </h2>
          <span
            className="rounded-full border px-2.5 py-0.5 text-xs font-medium"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface-elevated)',
              color: 'var(--color-ink)',
            }}
          >
            {PROJECT_TYPE_LABELS[brief.decision_gate.project_type]}
          </span>
          {cacheHitNotice && (
            <span
              className="rounded-full border px-2 py-0.5 text-xs font-medium"
              style={{
                borderColor: '#36548a',
                background: 'var(--color-primary-soft)',
                color: 'var(--color-primary)',
              }}
            >
              Session cache hit
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span
            className="rounded-full border px-2.5 py-0.5 font-medium"
            style={{
              borderColor: severity >= 4 ? 'var(--color-unclear-border)' : 'var(--color-confirmed-border)',
              background: severity >= 4 ? 'var(--color-unclear-soft)' : 'var(--color-confirmed-soft)',
              color: severity >= 4 ? 'var(--color-unclear)' : 'var(--color-confirmed)',
            }}
          >
            Ambiguity signal: {severity}/5
          </span>
          <span className="font-mono" style={{ color: 'var(--color-muted)' }}>
            {brief.provider_metadata.provider} / {brief.provider_metadata.model}
            {typeof brief.provider_metadata.duration_ms === 'number'
              ? ` · ${brief.provider_metadata.duration_ms}ms`
              : ''}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          className="rounded-xl border p-3.5"
          style={{ borderColor: 'var(--color-confirmed-border)', background: 'var(--color-confirmed-soft)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--color-confirmed)' }}>
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Confirmed
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: 'var(--color-ink)' }}>
            {confirmedCount}
          </p>
        </div>

        <div
          className="rounded-xl border p-3.5"
          style={{ borderColor: 'var(--color-unclear-border)', background: 'var(--color-unclear-soft)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--color-unclear)' }}>
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Unclear
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: 'var(--color-ink)' }}>
            {unclearCount}
          </p>
        </div>

        <div
          className="rounded-xl border p-3.5"
          style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-surface-elevated)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            To be confirmed
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: 'var(--color-ink)' }}>
            {missingCount}
          </p>
        </div>

        <div
          className="rounded-xl border p-3.5"
          style={{
            borderColor: warningCount > 0 ? 'var(--color-danger-border)' : 'var(--color-border-strong)',
            background: warningCount > 0 ? 'var(--color-danger-soft)' : 'var(--color-surface-elevated)',
          }}
        >
          <div
            className="flex items-center gap-1.5 text-xs font-medium"
            style={{ color: warningCount > 0 ? 'var(--color-danger)' : 'var(--color-muted)' }}
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Quote alerts
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: 'var(--color-ink)' }}>
            {warningCount}
          </p>
        </div>
      </div>

      {/* Honest Quote Readiness Explanation (no fabricated confidence percentage) */}
      <div
        className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
        style={{
          borderColor:
            confirmedCount === 0 || missingCount > 0 || unclearCount > 0
              ? 'var(--color-unclear-border)'
              : 'var(--color-confirmed-border)',
          background:
            confirmedCount === 0 || missingCount > 0 || unclearCount > 0
              ? 'var(--color-unclear-soft)'
              : 'var(--color-confirmed-soft)',
          color: 'var(--color-ink-body)',
        }}
      >
        <span>
          <strong style={{ color: 'var(--color-ink)' }}>Quote Readiness:</strong>{' '}
          {confirmedCount === 0
            ? 'Blocked — no verified Confirmed deliverables yet.'
            : missingCount > 0 || unclearCount > 0
              ? `Clarification recommended — ${missingCount} missing decision(s) and ${unclearCount} unclear phrase(s) stay To be confirmed before quoting.`
              : 'Ready for client review — all extracted deliverables have verified quotes and no unresolved missing decisions.'}
        </span>
        <span className="font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
          Substring verification requires human review
        </span>
      </div>

      {brief.decision_2_signals && (
        <div
          className="mt-4 rounded-xl border p-3.5"
          style={{
            borderColor: 'var(--color-border)',
            background: 'var(--color-surface-subtle)',
          }}
        >
          <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--color-muted)' }}>
              Decision Gate · {brief.decision_2_signals.model}
            </span>
            <span className="font-mono" style={{ color: 'var(--color-muted)' }}>
              choice: {brief.decision_2_signals.project_type} (
              {Math.round(brief.decision_2_signals.project_type_confidence * 100)}%) ·{' '}
              {brief.decision_2_signals.duration_ms}ms
            </span>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-mono">
            {[
              { label: 'P(budget)', value: brief.decision_2_signals.p_clear_budget, goodHigh: true },
              { label: 'P(deadline)', value: brief.decision_2_signals.p_hard_deadline, goodHigh: true },
              { label: 'P(audience)', value: brief.decision_2_signals.p_target_audience, goodHigh: true },
              { label: 'P(deliverables)', value: brief.decision_2_signals.p_deliverables, goodHigh: true },
              { label: 'P(vague)', value: brief.decision_2_signals.p_vague_adjectives, goodHigh: false },
              { label: 'P(injection)', value: brief.decision_2_signals.p_prompt_injection, goodHigh: false },
            ].map((sig) => {
              const pct = Math.round(sig.value * 100);
              const alert = sig.goodHigh ? pct < 40 : pct >= 50;
              return (
                <span
                  key={sig.label}
                  className="rounded-md border px-2 py-0.5 tabular-nums"
                  style={{
                    borderColor: alert ? 'var(--color-unclear-border)' : 'var(--color-confirmed-border)',
                    background: alert ? 'var(--color-unclear-soft)' : 'var(--color-confirmed-soft)',
                    color: alert ? 'var(--color-unclear)' : 'var(--color-confirmed)',
                  }}
                >
                  {sig.label}={pct}%
                </span>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
