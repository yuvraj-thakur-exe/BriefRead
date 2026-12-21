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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#315bd6]" aria-hidden="true" />
          <h2 id="brief-summary-heading" className="text-sm font-semibold">
            Analysis Summary
          </h2>
          <span
            className="rounded-full border px-2.5 py-0.5 text-xs font-medium"
            style={{
              borderColor: 'var(--color-border)',
              background: 'var(--color-surface-subtle)',
              color: 'var(--color-ink)',
            }}
          >
            {PROJECT_TYPE_LABELS[brief.decision_gate.project_type]}
          </span>
          {cacheHitNotice && (
            <span
              className="rounded-full border px-2 py-0.5 text-xs font-medium"
              style={{
                borderColor: '#c7d5f7',
                background: 'var(--color-primary-soft)',
                color: 'var(--color-primary-strong)',
              }}
            >
              Session cache hit
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className="rounded-full border px-2.5 py-0.5 font-medium"
            style={{
              borderColor: severity >= 4 ? '#e6cfa3' : '#b6dfd2',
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

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          className="rounded-[10px] border p-3"
          style={{ borderColor: '#b6dfd2', background: 'var(--color-confirmed-soft)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#16745b]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Confirmed
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">
            {confirmedCount}
          </p>
        </div>

        <div
          className="rounded-[10px] border p-3"
          style={{ borderColor: '#e6cfa3', background: 'var(--color-unclear-soft)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#8a5106]">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Unclear
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">
            {unclearCount}
          </p>
        </div>

        <div
          className="rounded-[10px] border p-3"
          style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-subtle)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            To be confirmed
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">
            {missingCount}
          </p>
        </div>

        <div
          className="rounded-[10px] border p-3"
          style={{
            borderColor: warningCount > 0 ? '#f0c4bf' : 'var(--color-border)',
            background: warningCount > 0 ? 'var(--color-danger-soft)' : 'var(--color-surface-subtle)',
          }}
        >
          <div
            className="flex items-center gap-1.5 text-xs font-medium"
            style={{ color: warningCount > 0 ? 'var(--color-danger)' : 'var(--color-muted)' }}
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Quote alerts
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">
            {warningCount}
          </p>
        </div>
      </div>
    </section>
  );
}
