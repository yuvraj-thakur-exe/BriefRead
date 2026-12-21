'use client';

import { History, UserCheck, Cpu } from 'lucide-react';
import type { AuditEvent } from '@/lib/schemas/brief';

interface AuditTrailProps {
  events: AuditEvent[];
}

export function AuditTrail({ events }: AuditTrailProps) {
  return (
    <section className="br-card p-5" aria-labelledby="audit-heading">
      <div className="mb-3 flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#526074]" aria-hidden="true" />
          <h2 id="audit-heading" className="text-sm font-semibold">
            Audit Trail ({events.length})
          </h2>
        </div>
        <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
          Tracks AI drafts separately from human edits
        </span>
      </div>

      {events.length === 0 ? (
        <p className="text-xs text-[#526074]">No events recorded in this session yet.</p>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
          {events.map((ev) => {
            const isHuman = ev.actor === 'human';
            return (
              <li
                key={ev.id}
                className="rounded-[9px] border p-2.5"
                style={{
                  borderColor: 'var(--color-border)',
                  background: isHuman ? '#f7f9ff' : 'var(--color-canvas)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {isHuman ? (
                      <UserCheck className="h-3.5 w-3.5 text-[#315bd6]" aria-hidden="true" />
                    ) : (
                      <Cpu className="h-3.5 w-3.5 text-[#526074]" aria-hidden="true" />
                    )}
                    <span className="font-semibold text-[#172033]">
                      {isHuman ? 'human' : 'system'} · {ev.action}
                    </span>
                    <span className="font-mono text-[#526074]">{ev.field}</span>
                  </div>
                  <time className="font-mono text-[11px] text-[#526074]">
                    {ev.timestamp.slice(11, 19)} UTC
                  </time>
                </div>
                <div className="mt-1 grid gap-1 text-[11px] text-[#526074] sm:grid-cols-2">
                  <span className="truncate" title={ev.previous_value}>
                    From: {ev.previous_value}
                  </span>
                  <span className="truncate text-[#172033]" title={ev.new_value}>
                    To: {ev.new_value}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
