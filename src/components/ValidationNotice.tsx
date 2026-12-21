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
          className="rounded-[12px] border p-4"
          style={{ borderColor: '#f0c4bf', background: 'var(--color-danger-soft)' }}
          role="alert"
        >
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#b42318]">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            Evidence Verification Adjustments ({warnings.length})
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[#7f1d1d]">
            {warnings.map((w, idx) => (
              <li key={`${w.item_id}-${w.code}-${idx}`} className="flex flex-wrap gap-1.5">
                <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono font-medium">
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
          className="rounded-[12px] border p-4"
          style={{ borderColor: '#e6cfa3', background: 'var(--color-unclear-soft)' }}
        >
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#8a5106]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Conflicting Statements ({conflicts.length})
          </div>
          <ul className="space-y-2 text-xs">
            {conflicts.map((c) => (
              <li key={c.id}>
                <p className="font-medium text-[#172033]">{c.summary}</p>
                <div className="mt-1 space-y-0.5 pl-2 text-[#526074]">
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
        <section
          className="rounded-[12px] border p-4"
          style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
        >
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#172033]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#8a5106]" aria-hidden="true" />
            Risk Alerts ({riskAlerts.length})
          </div>
          <ul className="space-y-2 text-xs">
            {riskAlerts.map((r) => (
              <li
                key={r.id}
                className="flex flex-col gap-0.5 rounded-md border p-2.5"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase"
                    style={{
                      background:
                        r.severity === 'high'
                          ? 'var(--color-danger-soft)'
                          : 'var(--color-unclear-soft)',
                      color:
                        r.severity === 'high' ? 'var(--color-danger)' : 'var(--color-unclear)',
                    }}
                  >
                    {r.severity}
                  </span>
                  <span className="font-semibold text-[#172033]">{r.title}</span>
                </div>
                <p className="text-[#526074]">{r.reason}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
