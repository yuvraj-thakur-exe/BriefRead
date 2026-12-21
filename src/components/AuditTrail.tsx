'use client';

import { History, UserCheck, Cpu, ShieldCheck } from 'lucide-react';
import type {
  AttributedAuditEvent,
  DecisionGateDecision,
  DecisionGateEventDocument,
} from '@/lib/schemas/persistence';

interface AuditTrailProps {
  events: AttributedAuditEvent[];
  gateEvents?: DecisionGateEventDocument[];
  isLoadingGateEvents?: boolean;
}

function decisionBadgeStyle(decision: DecisionGateDecision) {
  if (decision === 'allow') {
    return {
      borderColor: 'var(--color-confirmed-border)',
      background: 'var(--color-confirmed-soft)',
      color: 'var(--color-confirmed)',
    };
  }
  if (decision === 'clarify') {
    return {
      borderColor: 'var(--color-unclear-border)',
      background: 'var(--color-unclear-soft)',
      color: 'var(--color-unclear)',
    };
  }
  return {
    borderColor: 'var(--color-danger-border)',
    background: 'var(--color-danger-soft)',
    color: 'var(--color-danger)',
  };
}

export function AuditTrail({
  events,
  gateEvents = [],
  isLoadingGateEvents = false,
}: AuditTrailProps) {
  return (
    <section className="br-card p-5" aria-labelledby="audit-heading">
      <div
        className="mb-3 flex items-center justify-between gap-2 border-b pb-3"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-2">
          <History className="h-4 w-4" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
          <h2 id="audit-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Audit Trail ({events.length})
          </h2>
        </div>
        <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
          Tracks AI drafts separately from human edits
        </span>
      </div>

      {events.length === 0 ? (
        <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
          No events recorded in this session yet.
        </p>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
          {events.map((ev) => {
            const isHuman = ev.actor === 'human';
            return (
              <li
                key={ev.id}
                className="rounded-xl border p-3"
                style={{
                  borderColor: isHuman ? '#36548a' : 'var(--color-border)',
                  background: isHuman ? 'var(--color-primary-soft)' : 'var(--color-canvas)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {isHuman ? (
                      <UserCheck className="h-3.5 w-3.5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                    ) : (
                      <Cpu className="h-3.5 w-3.5" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
                    )}
                    <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                      {isHuman ? (ev.actor_name ? ev.actor_name : 'human') : 'system'} · {ev.action}
                    </span>
                    {isHuman && ev.actor_role && (
                      <span
                        className="rounded-full border px-1.5 py-0.2 text-[10px] font-medium uppercase tracking-wide"
                        style={{
                          borderColor: '#36548a',
                          color: 'var(--color-primary)',
                        }}
                      >
                        {ev.actor_role}
                      </span>
                    )}
                    <span className="font-mono" style={{ color: 'var(--color-muted)' }}>
                      {ev.field}
                    </span>
                  </div>
                  <time className="font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
                    {ev.timestamp.slice(11, 19)} UTC
                  </time>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-2 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                  <span className="truncate" title={ev.previous_value}>
                    From: {ev.previous_value}
                  </span>
                  <span className="truncate" style={{ color: 'var(--color-ink)' }} title={ev.new_value}>
                    To: {ev.new_value}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div
        className="mt-5 border-t pt-4"
        style={{ borderColor: 'var(--color-border)' }}
        aria-labelledby="gate-provenance-heading"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4"
              style={{ color: 'var(--color-primary)' }}
              aria-hidden="true"
            />
            <h3
              id="gate-provenance-heading"
              className="text-sm font-semibold"
              style={{ color: 'var(--color-ink)' }}
            >
              Decision Gate Provenance ({gateEvents.length})
            </h3>
          </div>
          <span className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
            SHA-256 hashed inputs only
          </span>
        </div>

        {isLoadingGateEvents ? (
          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
            Loading gate events...
          </p>
        ) : gateEvents.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
            No decision gate events recorded for this brief yet.
          </p>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
            {gateEvents.map((ev) => {
              const hasQuoteRatio =
                typeof ev.metrics.quote_verified === 'number' &&
                typeof ev.metrics.quote_total === 'number';
              return (
                <li
                  key={ev.event_id}
                  className="rounded-xl border p-3"
                  style={{
                    borderColor: '#262626',
                    background: '#191919',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-semibold" style={{ color: 'var(--color-ink)' }}>
                        {ev.stage}
                      </span>
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                        style={decisionBadgeStyle(ev.decision)}
                      >
                        {ev.decision}
                      </span>
                      <span
                        className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
                        style={{
                          borderColor: '#262626',
                          background: '#1f1f1f',
                          color: 'var(--color-muted)',
                        }}
                      >
                        {ev.model_id}
                      </span>
                    </div>
                    <time className="font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
                      {ev.created_at.slice(11, 19)} UTC
                    </time>
                  </div>

                  <div
                    className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]"
                    style={{ color: 'var(--color-muted)' }}
                  >
                    <span className="font-mono" title={ev.input_sha256}>
                      sha256: {ev.input_sha256.slice(0, 12)}
                    </span>
                    {hasQuoteRatio && (
                      <span className="font-mono" style={{ color: 'var(--color-ink)' }}>
                        quotes: {ev.metrics.quote_verified}/{ev.metrics.quote_total}
                      </span>
                    )}
                  </div>

                  {ev.reason_codes.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {ev.reason_codes.map((code) => (
                        <span
                          key={`${ev.event_id}-${code}`}
                          className="rounded-md border px-1.5 py-0.5 font-mono text-[10px]"
                          style={{
                            borderColor: '#333333',
                            background: '#262626',
                            color: 'var(--color-ink-body)',
                          }}
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
