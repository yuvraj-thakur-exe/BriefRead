'use client';

import { FileText, ShieldCheck, AlertTriangle, HelpCircle, CheckCircle2 } from 'lucide-react';
import { MAX_REQUEST_CHARS } from '@/lib/schemas/brief';
import type { LocalPrecheckResult } from '@/lib/domain/precheck';
import { SAMPLE_REQUESTS, type SampleRequest } from '@/lib/domain/samples';

interface RequestInputProps {
  value: string;
  onChange: (value: string) => void;
  precheck: LocalPrecheckResult;
  disabled?: boolean;
  onSelectSample: (sample: SampleRequest) => void;
}

const PROJECT_TYPE_LABELS: Record<LocalPrecheckResult['project_type_hint'], string> = {
  website: 'Website',
  video_production: 'Video Production',
  branding_design: 'Branding / Design',
  mobile_app: 'Mobile App',
  other: 'Other / General',
};

export function RequestInput({
  value,
  onChange,
  precheck,
  disabled = false,
  onSelectSample,
}: RequestInputProps) {
  const overLimit = precheck.is_too_long;
  const nearLimit = value.length > MAX_REQUEST_CHARS * 0.85 && !overLimit;

  return (
    <section className="br-card p-5 sm:p-6" aria-labelledby="request-input-heading">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#315bd6]" aria-hidden="true" />
          <h2 id="request-input-heading" className="text-base font-semibold tracking-tight">
            Client Request
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 no-print" aria-label="Synthetic sample requests">
          <span className="mr-1 text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
            Samples:
          </span>
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectSample(sample)}
              title={sample.description}
              className="rounded-md border px-2 py-1 text-xs font-medium transition-colors hover:border-[#315bd6] hover:text-[#315bd6] disabled:opacity-50"
              style={{
                borderColor: 'var(--color-border)',
                background: 'var(--color-surface-subtle)',
                color: 'var(--color-ink)',
              }}
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      <label htmlFor="client-request-textarea" className="sr-only">
        Paste raw client project request
      </label>
      <textarea
        id="client-request-textarea"
        rows={6}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste the raw client email, message, or project note here. BriefReady preserves this text exactly as evidence and never invents missing details."
        className="w-full resize-y rounded-[9px] border px-3.5 py-3 text-sm leading-relaxed transition-colors placeholder:text-slate-400 disabled:bg-slate-50"
        style={{
          borderColor: overLimit ? 'var(--color-danger)' : 'var(--color-border-strong)',
          background: 'var(--color-surface)',
          color: 'var(--color-ink)',
        }}
        aria-describedby="request-helper request-count"
        aria-invalid={overLimit}
      />

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p id="request-helper" className="flex items-center gap-1.5" style={{ color: 'var(--color-muted)' }}>
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16745b]" aria-hidden="true" />
          Transient by default. Client text is never logged on the server or sent to clients.
        </p>
        <span
          id="request-count"
          className="font-mono tabular-nums"
          style={{
            color: overLimit
              ? 'var(--color-danger)'
              : nearLimit
                ? 'var(--color-unclear)'
                : 'var(--color-muted)',
          }}
        >
          {value.length.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} chars · {precheck.word_count} words
        </span>
      </div>

      {/* Deterministic Local Pre-Check Strip — always works offline with zero LLM call */}
      {!precheck.is_empty && (
        <div
          className="mt-4 rounded-[10px] border p-3.5"
          style={{
            borderColor: 'var(--color-border)',
            background: 'var(--color-surface-subtle)',
          }}
          aria-live="polite"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-muted)' }}>
              Local Pre-Check (deterministic hints — no model call)
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="rounded-full border px-2 py-0.5 font-medium"
                style={{
                  borderColor: 'var(--color-border)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-ink)',
                }}
              >
                Type hint: {PROJECT_TYPE_LABELS[precheck.project_type_hint]}
              </span>
              <span
                className="rounded-full border px-2 py-0.5 font-medium"
                style={{
                  borderColor: precheck.ambiguity_severity_hint >= 4 ? '#e6cfa3' : '#b6dfd2',
                  background:
                    precheck.ambiguity_severity_hint >= 4
                      ? 'var(--color-unclear-soft)'
                      : 'var(--color-confirmed-soft)',
                  color:
                    precheck.ambiguity_severity_hint >= 4
                      ? 'var(--color-unclear)'
                      : 'var(--color-confirmed)',
                }}
              >
                Ambiguity hint: {precheck.ambiguity_severity_hint}/5
              </span>
            </div>
          </div>

          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div className="flex items-start gap-1.5">
              {precheck.matched_terms.length > 0 ? (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a5106]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16745b]" aria-hidden="true" />
              )}
              <div>
                <span className="font-medium">Vague phrases: </span>
                {precheck.matched_terms.length > 0 ? (
                  <span style={{ color: 'var(--color-unclear)' }}>
                    {precheck.matched_terms.map((t) => `"${t}"`).join(', ')}
                  </span>
                ) : (
                  <span style={{ color: 'var(--color-muted)' }}>None flagged by keyword list</span>
                )}
              </div>
            </div>

            <div className="flex items-start gap-1.5">
              <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#526074]" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium">Possible gaps:</span>
                {precheck.missing_category_hints.length > 0 ? (
                  precheck.missing_category_hints.map((gap) => (
                    <span
                      key={gap}
                      className="rounded border bg-white px-1.5 py-0.5 text-[11px] font-medium"
                      style={{
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-muted)',
                      }}
                    >
                      {gap}
                    </span>
                  ))
                ) : (
                  <span style={{ color: 'var(--color-confirmed)' }}>Common categories detected</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
