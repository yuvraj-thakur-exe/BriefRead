'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Database,
  Download,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  CmsDashboardResponse,
  CmsPoolName,
} from '@/lib/schemas/key-cms';
import {
  buildMaskedEnvTemplate,
  downloadTextFile,
  eventBadgeColors,
  exportEventsToCsv,
  formatRelativeTime,
  type DeepHealthPayload,
} from './cms-ui';

interface TelemetryPanelProps {
  dashboard: CmsDashboardResponse;
  nowMs: number;
  onNotify: (tone: 'success' | 'info', message: string) => void;
}

export function CmsTelemetryPanel({ dashboard, nowMs, onNotify }: TelemetryPanelProps) {
  const [poolFilter, setPoolFilter] = useState<'all' | CmsPoolName>('all');
  const [search, setSearch] = useState('');

  const maxReqs = Math.max(1, ...dashboard.pools.map((p) => p.total_requests));

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dashboard.events.filter((ev) => {
      if (poolFilter !== 'all' && ev.pool !== poolFilter) return false;
      if (!q) return true;
      return (
        ev.event_type.toLowerCase().includes(q) ||
        ev.fingerprint.toLowerCase().includes(q) ||
        (ev.reason ?? '').toLowerCase().includes(q) ||
        ev.actor.toLowerCase().includes(q)
      );
    });
  }, [dashboard.events, poolFilter, search]);

  const handleExportCsv = () => {
    downloadTextFile(
      `briefready-cms-audit-${new Date().toISOString().slice(0, 10)}.csv`,
      exportEventsToCsv(filteredEvents),
      'text/csv;charset=utf-8'
    );
    onNotify('success', `Exported ${filteredEvents.length} masked audit event(s) to CSV.`);
  };

  const handleExportJson = () => {
    downloadTextFile(
      `briefready-cms-audit-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(filteredEvents, null, 2),
      'application/json'
    );
    onNotify('success', `Exported ${filteredEvents.length} masked audit event(s) to JSON.`);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="br-card p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
              <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                Pool Throughput &amp; 429 Load
              </h2>
            </div>
            <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Live runtime telemetry
            </span>
          </div>

          <div className="space-y-3.5">
            {dashboard.pools.map((p) => {
              const widthPct = p.total_requests > 0 ? Math.max(4, Math.round((p.total_requests / maxReqs) * 100)) : 0;
              const successTotal = p.keys.reduce((s, k) => s + k.success_count, 0);
              const okRate = p.total_requests > 0 ? Math.round((successTotal / p.total_requests) * 100) : null;
              return (
                <div key={p.policy.pool} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium" style={{ color: 'var(--color-ink)' }}>
                      {p.policy.label}
                    </span>
                    <span className="font-mono" style={{ color: 'var(--color-muted)' }}>
                      {p.total_requests} req · {okRate !== null ? `${okRate}% OK · ` : ''}
                      <span style={{ color: p.total_rate_limit_hits > 0 ? 'var(--color-danger)' : 'var(--color-muted)' }}>
                        {p.total_rate_limit_hits}x 429
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--color-canvas)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${widthPct}%`,
                        background:
                          p.healthy_count === 0
                            ? 'var(--color-danger)'
                            : p.total_rate_limit_hits > 0
                              ? 'var(--color-unclear)'
                              : 'var(--color-primary-solid)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="br-card p-5 lg:col-span-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-4 w-4" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              Pool Latency &amp; Capacity Matrix
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}>
                  <th className="pb-2.5 font-medium">Pool</th>
                  <th className="pb-2.5 font-medium">Slots</th>
                  <th className="pb-2.5 font-medium">Healthy</th>
                  <th className="pb-2.5 font-medium">Avg ms</th>
                  <th className="pb-2.5 font-medium">Circuit</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {dashboard.pools.map((p) => {
                  const latKeys = p.keys.filter((k) => k.avg_latency_ms > 0);
                  const avgMs =
                    latKeys.length > 0
                      ? Math.round(latKeys.reduce((s, k) => s + k.avg_latency_ms, 0) / latKeys.length)
                      : null;
                  return (
                    <tr key={p.policy.pool} className="transition-colors hover:bg-white/[0.02]">
                      <td className="py-2.5 font-mono font-medium" style={{ color: 'var(--color-ink)' }}>
                        {p.policy.pool}
                      </td>
                      <td className="py-2.5 font-mono tabular-nums">
                        {p.active_count}/{p.policy.target_slots}
                      </td>
                      <td
                        className="py-2.5 font-mono tabular-nums"
                        style={{ color: p.healthy_count > 0 ? 'var(--color-confirmed)' : 'var(--color-danger)' }}
                      >
                        {p.healthy_count}
                      </td>
                      <td className="py-2.5 font-mono tabular-nums" style={{ color: 'var(--color-muted)' }}>
                        {avgMs !== null ? `${avgMs}ms` : '—'}
                      </td>
                      <td className="py-2.5">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-xs"
                          style={{
                            borderColor: p.circuit_state === 'CLOSED' ? 'var(--color-confirmed-border)' : 'var(--color-danger-border)',
                            color: p.circuit_state === 'CLOSED' ? 'var(--color-confirmed)' : 'var(--color-danger)',
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{
                              background: p.circuit_state === 'CLOSED' ? 'var(--color-confirmed)' : 'var(--color-danger)',
                            }}
                          />
                          {p.circuit_state}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="br-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              Rotation &amp; Security Audit Timeline
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Masked slot fingerprints only · zero plaintext keys stored or exported.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredEvents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink-body)' }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              disabled={filteredEvents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink-body)' }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--color-muted)' }}
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter event, fingerprint, reason..."
              aria-label="Filter rotation events"
              className="w-full rounded-xl border py-2 pl-9 pr-3 text-xs transition-colors"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-canvas)',
                color: 'var(--color-ink)',
              }}
            />
          </div>
          {(['all', ...dashboard.pools.map((p) => p.policy.pool)] as Array<'all' | CmsPoolName>).map((pool) => (
            <button
              key={pool}
              type="button"
              onClick={() => setPoolFilter(pool)}
              className="rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
              style={{
                borderColor: poolFilter === pool ? 'var(--color-primary)' : 'var(--color-border-strong)',
                background: poolFilter === pool ? 'var(--color-primary-soft)' : 'transparent',
                color: poolFilter === pool ? 'var(--color-primary)' : 'var(--color-muted)',
              }}
            >
              {pool}
            </button>
          ))}
        </div>

        {filteredEvents.length === 0 ? (
          <div
            className="rounded-xl border border-dashed py-10 text-center text-xs"
            style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
          >
            No matching rotation events recorded yet.
          </div>
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {filteredEvents.map((ev) => {
              const badge = eventBadgeColors(ev.event_type);
              return (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs transition-colors hover:bg-white/[0.03]"
                  style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full border px-2 py-0.5 font-mono text-xs font-medium"
                      style={{ borderColor: badge.border, background: badge.bg, color: badge.color }}
                    >
                      {ev.event_type}
                    </span>
                    <span className="font-mono" style={{ color: 'var(--color-ink)' }}>
                      {ev.fingerprint}
                    </span>
                    {ev.reason && (
                      <span style={{ color: 'var(--color-muted)' }}>· {ev.reason}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                    <span>{ev.actor}</span>
                    <span title={ev.ts}>{formatRelativeTime(ev.ts, nowMs)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

interface SystemPanelProps {
  dashboard: CmsDashboardResponse;
  health: DeepHealthPayload | null;
  healthLoading: boolean;
  onRefreshHealth: () => void;
  onNotify: (tone: 'success' | 'info', message: string) => void;
}

export function CmsSystemHealthPanel({
  dashboard,
  health,
  healthLoading,
  onRefreshHealth,
  onNotify,
}: SystemPanelProps) {
  const [copiedEnv, setCopiedEnv] = useState(false);

  const handleCopyEnvTemplate = async () => {
    await navigator.clipboard.writeText(buildMaskedEnvTemplate(dashboard.pools));
    setCopiedEnv(true);
    onNotify('success', 'Copied masked .env placeholder template (zero real keys).');
    window.setTimeout(() => setCopiedEnv(false), 2000);
  };

  const statusRows = [
    {
      label: 'Vault Encryption (AES-256-GCM)',
      ok: dashboard.vault_encryption_configured,
      detail: dashboard.vault_encryption_configured
        ? 'API_KEY_VAULT_SECRET active'
        : 'Ephemeral session key active',
      icon: ShieldCheck,
    },
    {
      label: 'CMS Persistence Mode',
      ok: dashboard.durable,
      detail: dashboard.storage_mode,
      icon: Database,
    },
    {
      label: 'MongoDB Atlas Ping',
      ok: Boolean(health?.persistence?.mongodb_ping?.ok),
      detail: health?.persistence?.mongodb_configured
        ? health.persistence.mongodb_ping?.ok
          ? `OK · ${health.persistence.mongodb_ping.latency_ms ?? 0}ms`
          : health.persistence.mongodb_ping?.reason ?? 'Ping failed'
        : 'MONGODB_URI not configured',
      icon: Database,
    },
    {
      label: 'Supabase Postgres Ping',
      ok: Boolean(health?.persistence?.supabase_ping?.ok),
      detail: health?.persistence?.supabase_configured
        ? health.persistence.supabase_ping?.ok
          ? `OK · ${health.persistence.supabase_ping.latency_ms ?? 0}ms`
          : health.persistence.supabase_ping?.reason ?? 'Ping failed'
        : 'SUPABASE_URL not configured',
      icon: Server,
    },
    {
      label: 'Rate Limiter Backend',
      ok: health?.rate_limiter?.backend === 'upstash_redis',
      detail: health?.rate_limiter?.backend ?? 'unknown',
      icon: Zap,
    },
    {
      label: 'Decisions API v2.0',
      ok: Boolean(health?.decision_api?.configured),
      detail: health?.decision_api?.model
        ? `${health.decision_api.model} · multimodal=${String(Boolean(health.decision_api.multimodal_enabled))}`
        : 'Unconfigured',
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-5">
      <section className="br-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              Infrastructure &amp; Cloud Readiness Probe
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Live check against <span className="font-mono">/api/health?deep=1</span> · prompt contract{' '}
              <span className="font-mono">v{health?.prompt_version ?? '2.0.0'}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefreshHealth}
              disabled={healthLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink-body)' }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Run Deep Probe
            </button>
            <button
              type="button"
              onClick={() => void handleCopyEnvTemplate()}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition-all hover:brightness-110"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              {copiedEnv ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              {copiedEnv ? 'Copied Template' : 'Copy Masked .env Template'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {statusRows.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex flex-col justify-between rounded-2xl border p-4 transition-colors"
                style={{
                  borderColor: item.ok ? 'var(--color-confirmed-border)' : 'var(--color-unclear-border)',
                  background: 'var(--color-canvas)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--color-ink-body)' }}>
                    {item.label}
                  </span>
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={{ color: item.ok ? 'var(--color-confirmed)' : 'var(--color-unclear)' }}
                    aria-hidden="true"
                  />
                </div>
                <p
                  className="mt-2 font-mono text-xs"
                  style={{ color: item.ok ? 'var(--color-confirmed)' : 'var(--color-unclear)' }}
                >
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {health?.decision_api?.thresholds && (
        <section className="br-card space-y-3 p-5">
          <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
            Calibrated Decisions API Thresholds
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(health.decision_api.thresholds).map(([key, value]) => (
              <div
                key={key}
                className="rounded-xl border px-3 py-2.5"
                style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}
              >
                <span className="block truncate text-xs" style={{ color: 'var(--color-muted)' }}>
                  {key}
                </span>
                <span className="mt-1 block font-mono text-sm font-semibold tabular-nums" style={{ color: 'var(--color-ink)' }}>
                  {String(value)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
