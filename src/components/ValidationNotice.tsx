'use client';

import { ShieldAlert, AlertTriangle } from 'lucide-react';
import type { ConflictItem, RiskAlert, ValidationWarning } from '@/lib/schemas/brief';

interface ValidationNoticeProps {
  warnings: ValidationWarning[];
  riskAlerts: RiskAlert[];
  conflicts: ConflictItem[];
}

export function ValidationNotice({ warnings, riskAlerts, conflicts }: ValidationNoticeProps) {
  if (warnings.length === 0 && riskAlerts.length === 0 && conflicts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {warnings.length > 0 && (
        <section
          className="rounded-xl border p-4"
          style={{ borderColor: 'var(--color-danger-border)', background: 'var(--color-danger-soft)' }}
          role="alert"
        >
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--color-danger)' }}>
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            Evidence Verification Adjustments ({warnings.length})
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--color-ink)' }}>
            {warnings.map((w, idx) => (
              <li key={`${w.item_id}-${w.code}-${idx}`} className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium"
                  style={{ borderColor: 'var(--color-danger-border)', color: 'var(--color-danger)' }}
                >
                  {w.code}
                </span>
                <span>{w.message}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {conflicts.length > 0 && (
        <section
          className="rounded-xl border p-4"
          style={{ borderColor: 'var(--color-unclear-border)', background: 'var(--color-unclear-soft)' }}
        >
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--color-unclear)' }}>
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Conflicting Statements ({conflicts.length})
          </div>
          <ul className="space-y-2 text-xs">
            {conflicts.map((c) => (
              <li key={c.id}>
                <p className="font-medium" style={{ color: 'var(--color-ink)' }}>{c.summary}</p>
                <div className="mt-1 space-y-0.5 pl-2" style={{ color: 'var(--color-muted)' }}>
                  {c.source_quotes.map((q, i) => (
                    <p key={i} className="font-mono">
                      &ldquo;{q}&rdquo;
                    </p>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {riskAlerts.length > 0 && (
        <section className="br-card-flat p-4">
          <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
            Risk Alerts ({riskAlerts.length})
          </div>
          <ul className="space-y-2 text-xs">
            {riskAlerts.map((r) => (
              <li
                key={r.id}
                className="flex flex-col gap-1 rounded-lg border p-3"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-subtle)' }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
                    style={{
                      borderColor:
                        r.severity === 'high' ? 'var(--color-danger-border)' : 'var(--color-unclear-border)',
                      background:
                        r.severity === 'high' ? 'var(--color-danger-soft)' : 'var(--color-unclear-soft)',
                      color:
                        r.severity === 'high' ? 'var(--color-danger)' : 'var(--color-unclear)',
                    }}
                  >
                    {r.severity}
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{r.title}</span>
                </div>
                <p style={{ color: 'var(--color-muted)' }}>{r.reason}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
