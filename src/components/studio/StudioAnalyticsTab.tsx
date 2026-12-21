'use client';

import type { BriefResponse } from '@/lib/schemas/brief';

interface StudioAnalyticsTabProps {
  brief: BriefResponse | null;
  requestText: string;
  isAnalyzing: boolean;
  elapsedSeconds: number;
}

export function StudioAnalyticsTab({
  brief,
  requestText,
  isAnalyzing,
  elapsedSeconds,
}: StudioAnalyticsTabProps) {
  const confirmedCount = brief ? brief.confirmed_items.filter((i) => !i.dismissed).length : 0;
  const unclearCount = brief ? brief.unclear_items.filter((i) => !i.dismissed).length : 0;
  const missingCount = brief ? brief.missing_decisions.filter((i) => !i.dismissed).length : 0;
  const dodCount = brief ? brief.definition_of_done.filter((i) => !i.dismissed).length : 0;
  const questionCount = brief ? brief.client_questions.filter((q) => !q.dismissed).length : 0;
  const conflictCount = brief ? brief.conflicts.length : 0;

  const totalSignals = Math.max(1, confirmedCount + unclearCount + missingCount);
  const clarityPct = brief ? Math.round((confirmedCount / totalSignals) * 100) : 0;
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - clarityPct / 100);

  const maxBar = Math.max(
    1,
    confirmedCount,
    unclearCount,
    missingCount,
    dodCount,
    questionCount,
    conflictCount
  );

  const latencyMs = brief?.provider_metadata.duration_ms ?? 0;
  const estInputTokens = Math.max(1, Math.ceil(requestText.length / 4));
  const estOutputTokens = brief ? Math.max(1, Math.ceil(JSON.stringify(brief).length / 4)) : 0;
  const d2 = brief?.decision_2_signals;

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div>
        <h2 className="text-base font-semibold" style={{ color: '#ffffff' }}>
          Extraction Analytics &amp; Scope Signals
        </h2>
        <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
          Live metrics derived directly from the active extraction (token counts are character-based estimates; clarity index measures brief completeness only, not project success probability).
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border p-4" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
          <p className="text-[11px]" style={{ color: '#9ca3af' }}>Quote Clarity Index</p>
          <p
            className="mt-1.5 text-2xl font-semibold tabular-nums"
            style={{ color: clarityPct >= 75 ? '#34d399' : clarityPct >= 40 ? '#fbbf24' : '#f87171' }}
          >
            {brief ? `${clarityPct}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border p-4" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
          <p className="text-[11px]" style={{ color: '#9ca3af' }}>Ambiguity Severity</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums" style={{ color: '#ffffff' }}>
            {brief ? `${brief.decision_gate.ambiguity_severity} / 5` : 'Pending'}
          </p>
        </div>
        <div className="rounded-2xl border p-4" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
          <p className="text-[11px]" style={{ color: '#9ca3af' }}>AI Extraction Latency</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums" style={{ color: '#8ab4f8' }}>
            {latencyMs > 0 ? `${latencyMs.toLocaleString()} ms` : isAnalyzing ? `${elapsedSeconds}s...` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border p-4" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
          <p className="text-[11px]" style={{ color: '#9ca3af' }}>Token Usage (Est.)</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums" style={{ color: '#34d399' }}>
            {(estInputTokens + estOutputTokens).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          className="rounded-2xl border p-5 lg:col-span-8"
          style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
        >
          <h3 className="mb-4 text-xs font-semibold" style={{ color: '#ffffff' }}>
            Requirement &amp; Risk Breakdown
          </h3>
          <svg
            viewBox="0 0 620 200"
            className="w-full"
            role="img"
            aria-label="Requirement breakdown bar chart"
          >
            {[
              { label: 'Confirmed', value: confirmedCount, color: '#34d399' },
              { label: 'Unclear', value: unclearCount, color: '#fbbf24' },
              { label: 'Missing', value: missingCount, color: '#f87171' },
              { label: 'Conflicts', value: conflictCount, color: '#fb923c' },
              { label: 'DoD Items', value: dodCount, color: '#8ab4f8' },
              { label: 'Questions', value: questionCount, color: '#a78bfa' },
            ].map((bar, idx) => {
              const x = 28 + idx * 96;
              const h = Math.max(6, Math.round((bar.value / maxBar) * 130));
              const y = 160 - h;
              return (
                <g key={bar.label}>
                  <rect
                    x={x}
                    y={y}
                    width="54"
                    height={h}
                    rx="6"
                    fill={bar.color}
                    fillOpacity="0.88"
                  />
                  <text
                    x={x + 27}
                    y={y - 8}
                    textAnchor="middle"
                    fill="#e5e7eb"
                    fontSize="12"
                    fontWeight="600"
                  >
                    {bar.value}
                  </text>
                  <text
                    x={x + 27}
                    y={182}
                    textAnchor="middle"
                    fill="#9ca3af"
                    fontSize="11"
                  >
                    {bar.label}
                  </text>
                </g>
              );
            })}
            <line x1="16" y1="160" x2="604" y2="160" stroke="#2a2a2a" strokeWidth="1" />
          </svg>
        </div>

        {/* Readiness Ring */}
        <div
          className="flex flex-col items-center justify-center rounded-2xl border p-5 lg:col-span-4"
          style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
        >
          <h3 className="mb-3 self-start text-xs font-semibold" style={{ color: '#ffffff' }}>
            Scope Completeness Ring
          </h3>
          <svg viewBox="0 0 120 120" className="h-32 w-32" role="img" aria-label="Scope completeness percentage">
            <circle
              cx="60"
              cy="60"
              r={ringRadius}
              stroke="#242424"
              strokeWidth="12"
              fill="none"
            />
            <circle
              cx="60"
              cy="60"
              r={ringRadius}
              stroke={clarityPct >= 75 ? '#34d399' : clarityPct >= 40 ? '#fbbf24' : '#f87171'}
              strokeWidth="12"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              transform="rotate(-90 60 60)"
            />
            <text
              x="60"
              y="60"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#ffffff"
              fontSize="20"
              fontWeight="600"
            >
              {clarityPct}%
            </text>
          </svg>
          <p className="mt-2 text-center text-[11px]" style={{ color: '#9ca3af' }}>
            {confirmedCount} verified vs {unclearCount + missingCount} open items
          </p>
        </div>
      </div>

      {/* Decision 2 Signal Probabilities (when available) */}
      {d2 && (
        <div className="rounded-2xl border p-5" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold" style={{ color: '#ffffff' }}>
              Decision 2 Probabilistic Pre-Check ({d2.model})
            </h3>
            <span className="font-mono text-[11px]" style={{ color: '#9ca3af' }}>
              {d2.duration_ms}ms · {d2.project_type} ({Math.round(d2.project_type_confidence * 100)}%)
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { label: 'Clear Budget Stated', p: d2.p_clear_budget, color: '#34d399' },
              { label: 'Hard Deadline Stated', p: d2.p_hard_deadline, color: '#8ab4f8' },
              { label: 'Target Audience Defined', p: d2.p_target_audience, color: '#34d399' },
              { label: 'Deliverables Specified', p: d2.p_deliverables, color: '#8ab4f8' },
              { label: 'Vague Adjectives Risk', p: d2.p_vague_adjectives, color: '#fbbf24' },
              { label: 'Prompt Injection Signal', p: d2.p_prompt_injection, color: '#f87171' },
            ].map((sig) => (
              <div key={sig.label} className="space-y-1 text-xs">
                <div className="flex justify-between" style={{ color: '#9ca3af' }}>
                  <span>{sig.label}</span>
                  <span className="font-mono text-[#e5e7eb]">{Math.round(sig.p * 100)}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: '#242424' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.round(sig.p * 100)}%`, background: sig.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Token Distribution */}
      <div className="rounded-2xl border p-5" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
        <h3 className="mb-3 text-xs font-semibold" style={{ color: '#ffffff' }}>
          Token Distribution (Character Estimate)
        </h3>
        <div className="space-y-3 text-xs">
          <div>
            <div className="mb-1 flex justify-between" style={{ color: '#9ca3af' }}>
              <span>Input Request Tokens (est.)</span>
              <span className="font-mono">{estInputTokens.toLocaleString()}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: '#242424' }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.round((estInputTokens / Math.max(1, estInputTokens + estOutputTokens)) * 100))}%`,
                  background: '#8ab4f8',
                }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between" style={{ color: '#9ca3af' }}>
              <span>Output Brief Tokens (est.)</span>
              <span className="font-mono">{estOutputTokens.toLocaleString()}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: '#242424' }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.round((estOutputTokens / Math.max(1, estInputTokens + estOutputTokens)) * 100))}%`,
                  background: '#34d399',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
