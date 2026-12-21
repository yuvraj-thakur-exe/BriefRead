'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { GoogleBrandIcon } from '@/components/GoogleBrandIcon';
import { apiUrl } from '@/lib/api-client';
import { getFirebaseBrowserIdToken } from '@/lib/firebase-client';
import type {
  CmsDashboardResponse,
  CmsPoolKeyView,
  CmsPoolName,
  CmsPoolSummary,
  RotationStrategy,
} from '@/lib/schemas/key-cms';
import { isCmsOwnerEmail } from '@/lib/security/cms-client-helper';
import { useAuthStore } from '@/store/auth-store';

interface KeyModalState {
  mode: 'add' | 'replace';
  pool: CmsPoolName;
  slot?: number;
  keyId?: string;
  label: string;
  apiKey: string;
  replaceSlot: boolean;
}

function statusPillStyle(status: CmsPoolKeyView['status']) {
  if (status === 'healthy') {
    return { border: '#166534', bg: '#0c271b', color: '#34d399', label: 'Healthy' };
  }
  if (status === 'cooling_down') {
    return { border: '#713f12', bg: '#261a0a', color: '#fbbf24', label: 'Cooling down' };
  }
  if (status === 'paused') {
    return { border: '#3f3f46', bg: '#1f1f22', color: '#9ca3af', label: 'Paused' };
  }
  return { border: '#7f1d1d', bg: '#2b1212', color: '#f87171', label: 'Degraded' };
}

function formatCooldown(ms: number): string {
  if (ms <= 0) return '—';
  const secs = Math.ceil(ms / 1000);
  if (secs < 60) return `${secs}s`;
  return `${Math.floor(secs / 60)}m ${secs % 60}s`;
}

export function KeyPoolCmsClient() {
  const {
    sessionStatus,
    user,
    authError,
    initializeAuth,
    signInWithGoogle,
    signOut,
  } = useAuthStore();

  const isOwner = sessionStatus === 'authenticated' && isCmsOwnerEmail(user?.email);

  const [rawDashboard, setDashboard] = useState<CmsDashboardResponse | null>(null);
  const dashboard = isOwner ? rawDashboard : null;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKeyId, setBusyKeyId] = useState<string | null>(null);
  const [busyPool, setBusyPool] = useState<CmsPoolName | null>(null);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [modal, setModal] = useState<KeyModalState | null>(null);
  const [probeResult, setProbeResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [probing, setProbing] = useState(false);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  const cmsFetch = useCallback(async (path: string, init: RequestInit = {}) => {
    const token = await getFirebaseBrowserIdToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(apiUrl(path), { ...init, headers, cache: 'no-store' });
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!isOwner) return;
    setLoading(true);
    setError(null);
    try {
      const res = await cmsFetch('/api/cms/keys');
      const json = (await res.json()) as CmsDashboardResponse & { error?: { message?: string } };
      if (!res.ok) {
        setDashboard(null);
        setError(json.error?.message ?? `Access denied (${res.status}).`);
        return;
      }
      setDashboard(json);
    } catch {
      setError('Could not reach the private CMS backend endpoint.');
    } finally {
      setLoading(false);
    }
  }, [cmsFetch, isOwner]);

  useEffect(() => {
    if (!isOwner) return;
    let active = true;
    const run = async () => {
      try {
        const res = await cmsFetch('/api/cms/keys');
        const json = (await res.json()) as CmsDashboardResponse & { error?: { message?: string } };
        if (!active) return;
        if (!res.ok) {
          setDashboard(null);
          setError(json.error?.message ?? `Access denied (${res.status}).`);
          return;
        }
        setDashboard(json);
      } catch {
        if (active) setError('Could not reach the private CMS backend endpoint.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [isOwner, cmsFetch]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const handleSaveKeyModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || !modal.apiKey.trim()) return;
    setError(null);
    setBusyPool(modal.pool);
    try {
      let res: Response;
      if (modal.mode === 'replace' && modal.keyId && !modal.keyId.startsWith('env:')) {
        res = await cmsFetch(`/api/cms/keys/${encodeURIComponent(modal.keyId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            action: 'replace',
            apiKey: modal.apiKey.trim(),
            label: modal.label.trim() || undefined,
          }),
        });
      } else {
        res = await cmsFetch('/api/cms/keys', {
          method: 'POST',
          body: JSON.stringify({
            pool: modal.pool,
            slot: modal.slot,
            label: modal.label.trim() || `${modal.pool} Slot #${modal.slot ?? 1}`,
            apiKey: modal.apiKey.trim(),
            replaceSlot: modal.mode === 'replace' ? true : modal.replaceSlot,
          }),
        });
      }
      const json = (await res.json()) as { pool?: CmsPoolSummary; error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? 'Failed to save API key.');
        return;
      }
      setModal(null);
      setProbeResult(null);
      setShowKeyInput(false);
      flashNotice(modal.mode === 'replace' ? 'API key replaced and rotation reset.' : 'API key added securely.');
      await loadDashboard();
    } finally {
      setBusyPool(null);
    }
  };

  const handleProbeDraftKey = async () => {
    if (!modal || !modal.apiKey.trim()) return;
    setProbing(true);
    setProbeResult(null);
    try {
      const res = await cmsFetch('/api/cms/keys/test', {
        method: 'POST',
        body: JSON.stringify({ pool: modal.pool, apiKey: modal.apiKey.trim() }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: { message?: string } };
      setProbeResult({
        ok: Boolean(json.ok),
        message: json.message ?? json.error?.message ?? 'Probe failed.',
      });
    } finally {
      setProbing(false);
    }
  };

  const handleKeyAction = async (
    key: CmsPoolKeyView,
    action: 'toggle' | 'reset_cooldown' | 'delete' | 'test'
  ) => {
    setBusyKeyId(key.id);
    setError(null);
    try {
      if (action === 'test') {
        const res = await cmsFetch('/api/cms/keys/test', {
          method: 'POST',
          body: JSON.stringify({ keyId: key.id, pool: key.pool }),
        });
        const json = (await res.json()) as { ok?: boolean; message?: string; error?: { message?: string } };
        flashNotice(`${key.label}: ${json.message ?? json.error?.message ?? 'Checked.'}`);
      } else if (action === 'delete') {
        const ok = window.confirm(`Remove ${key.label} (${key.fingerprint}) from the "${key.pool}" rotation pool?`);
        if (!ok) return;
        const res = await cmsFetch(`/api/cms/keys/${encodeURIComponent(key.id)}`, { method: 'DELETE' });
        if (!res.ok) {
          const json = (await res.json()) as { error?: { message?: string } };
          setError(json.error?.message ?? 'Failed to remove key.');
          return;
        }
        flashNotice(`Removed ${key.label}.`);
      } else {
        const res = await cmsFetch(`/api/cms/keys/${encodeURIComponent(key.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(
            action === 'toggle' ? { action: 'toggle', enabled: !key.enabled } : { action: 'reset_cooldown' }
          ),
        });
        if (!res.ok) {
          const json = (await res.json()) as { error?: { message?: string } };
          setError(json.error?.message ?? 'Failed to update key.');
          return;
        }
        flashNotice(
          action === 'toggle'
            ? `${key.label} ${key.enabled ? 'paused' : 'resumed'}.`
            : `Cooldown reset for ${key.label}.`
        );
      }
      await loadDashboard();
    } finally {
      setBusyKeyId(null);
    }
  };

  const handlePoolAction = async (
    pool: CmsPoolName,
    action: 'rotate_next' | 'reset_all_cooldowns' | 'update_policy',
    policyPatch?: {
      strategy?: RotationStrategy;
      auto_rotate_on_limit?: boolean;
      base_cooldown_seconds?: number;
      target_slots?: number;
    }
  ) => {
    setBusyPool(pool);
    setError(null);
    try {
      const res = await cmsFetch('/api/cms/keys/rotate', {
        method: 'POST',
        body: JSON.stringify({ action, pool, ...(policyPatch ? { policy: policyPatch } : {}) }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? 'Pool operation failed.');
        return;
      }
      flashNotice(
        action === 'rotate_next'
          ? `Rotated "${pool}" cursor to next healthy key.`
          : action === 'reset_all_cooldowns'
            ? `Reset all cooldowns in "${pool}".`
            : `Updated "${pool}" rotation policy.`
      );
      await loadDashboard();
    } finally {
      setBusyPool(null);
    }
  };

  // --- GATE 1: Loading Auth ---
  if (sessionStatus === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: '#121212', color: '#e5e7eb' }}>
        <div className="flex items-center gap-2 text-xs">
          <Loader2 className="h-4 w-4 animate-spin" style={{ color: '#8ab4f8' }} aria-hidden="true" />
          <span>Verifying private owner session...</span>
        </div>
      </div>
    );
  }

  // --- GATE 2: Unauthenticated (ZERO CMS data exposed) ---
  if (sessionStatus !== 'authenticated' || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4" style={{ background: '#121212', color: '#ffffff' }}>
        <div className="w-full max-w-md space-y-5 rounded-2xl border p-7 shadow-2xl" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border" style={{ borderColor: '#36548a', background: '#162338' }}>
              <Lock className="h-5 w-5" style={{ color: '#8ab4f8' }} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-base font-semibold">Private Owner Gateway</h1>
              <p className="text-xs" style={{ color: '#9ca3af' }}>
                Encrypted API Key Vault &amp; Rotation CMS
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
            This dashboard is strictly private and protected server-side. Sign in with the authorized owner Google account to continue.
          </p>

          {authError && (
            <div className="flex items-start gap-2 rounded-xl border p-3 text-xs" style={{ borderColor: '#7f1d1d', background: '#2b1212', color: '#fca5a5' }}>
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-white/10"
            style={{ borderColor: '#3a3a3a', background: '#242424', color: '#ffffff' }}
          >
            <GoogleBrandIcon className="h-4 w-4" />
            <span>Continue with Google</span>
          </button>

          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 text-xs hover:underline"
            style={{ color: '#9ca3af' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Return to BriefReady Workspace
          </Link>
        </div>
      </div>
    );
  }

  // --- GATE 3: Wrong Account (403 Restricted — zero CMS fetch executed) ---
  if (!isOwner) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4" style={{ background: '#121212', color: '#ffffff' }}>
        <div className="w-full max-w-md space-y-5 rounded-2xl border p-7 shadow-2xl" style={{ borderColor: '#7f1d1d', background: '#1a1414' }}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border" style={{ borderColor: '#7f1d1d', background: '#2b1212' }}>
              <ShieldAlert className="h-5 w-5" style={{ color: '#f87171' }} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-base font-semibold">403 · Restricted Dashboard</h1>
              <p className="text-xs" style={{ color: '#fca5a5' }}>
                Unauthorized Google account
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: '#d4d4d4' }}>
            Signed in as <span className="font-mono">{user.email}</span>. Access to the API Key CMS is locked to the authorized owner account only.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-white/10"
              style={{ borderColor: '#3a3a3a', background: '#242424', color: '#ffffff' }}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Switch Account
            </button>
            <Link
              href="/"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
              style={{ background: '#2563eb' }}
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // --- AUTHORIZED OWNER DASHBOARD ---
  const totalActive = dashboard?.pools.reduce((acc, p) => acc + p.active_count, 0) ?? 0;
  const totalHealthy = dashboard?.pools.reduce((acc, p) => acc + p.healthy_count, 0) ?? 0;
  const totalCooling = dashboard?.pools.reduce((acc, p) => acc + p.cooling_down_count + p.degraded_count, 0) ?? 0;
  const totalRequests = dashboard?.pools.reduce((acc, p) => acc + p.total_requests, 0) ?? 0;
  const total429s = dashboard?.pools.reduce((acc, p) => acc + p.total_rate_limit_hits, 0) ?? 0;
  const maxPoolReqs = Math.max(1, ...(dashboard?.pools.map((p) => p.total_requests) ?? [1]));

  return (
    <div className="min-h-screen" style={{ background: '#121212', color: '#ffffff' }}>
      {/* Header */}
      <header
        className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6"
        style={{ borderColor: '#2a2a2a', background: '#141414' }}
      >
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border" style={{ borderColor: '#36548a', background: '#162338' }}>
            <KeyRound className="h-4 w-4" style={{ color: '#8ab4f8' }} aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold">BriefReady API Key Vault CMS</h1>
              <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium" style={{ borderColor: '#166534', background: '#0c271b', color: '#34d399' }}>
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Owner Locked
              </span>
            </div>
            <p className="font-mono text-[10px]" style={{ color: '#9ca3af' }}>
              {user.email} · Zero plaintext exposure · AES-256-GCM encrypted vault
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-white/10 disabled:opacity-50"
            style={{ borderColor: '#2a2a2a', background: '#242424', color: '#e5e7eb' }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            style={{ borderColor: '#2a2a2a', background: '#242424', color: '#e5e7eb' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Workspace
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#9ca3af' }}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Notices */}
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs" style={{ borderColor: '#166534', background: '#0c271b', color: '#34d399' }}>
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs" style={{ borderColor: '#7f1d1d', background: '#2b1212', color: '#fca5a5' }}>
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Storage Durability Banner */}
        {dashboard && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs"
            style={{
              borderColor: dashboard.durable ? '#166534' : '#713f12',
              background: dashboard.durable ? '#0c271b' : '#231b0e',
              color: dashboard.durable ? '#a7f3d0' : '#fde68a',
            }}
          >
            <span className="flex items-center gap-2">
              {dashboard.durable ? (
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                Storage Mode:{' '}
                <strong className="font-mono">{dashboard.storage_mode}</strong>{' '}
                {dashboard.durable
                  ? '— keys are encrypted with AES-256-GCM and persisted across restarts.'
                  : '— keys rotate in live runtime memory only until API_KEY_VAULT_SECRET + Supabase/MongoDB are provisioned on Vercel.'}
              </span>
            </span>
            <span className="font-mono text-[11px]">
              Vault Secret: {dashboard.vault_encryption_configured ? 'Set' : 'Ephemeral'}
            </span>
          </div>
        )}

        {/* Executive KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: 'Active Slots', value: totalActive, color: '#ffffff' },
            { label: 'Healthy Keys', value: totalHealthy, color: '#34d399' },
            { label: 'Cooling / Degraded', value: totalCooling, color: totalCooling > 0 ? '#fbbf24' : '#9ca3af' },
            { label: 'Requests Routed', value: totalRequests, color: '#8ab4f8' },
            { label: '429 Limit Hits', value: total429s, color: total429s > 0 ? '#f87171' : '#9ca3af' },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-2xl border p-4" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
              <p className="text-[11px]" style={{ color: '#9ca3af' }}>{kpi.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: kpi.color }}>
                {kpi.value}
              </p>
            </div>
          ))}
        </div>

        {/* Pool Cards (Decision = 2 rotating slots, Extraction = 4, Prompt Gen = 4, OpenRouter/Groq = 2) */}
        {loading && !dashboard ? (
          <div className="flex items-center justify-center rounded-2xl border py-16 text-xs" style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#9ca3af' }}>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading encrypted key pools...
          </div>
        ) : (
          <div className="space-y-5">
            {(dashboard?.pools ?? []).map((poolSummary) => {
              const targetSlots = poolSummary.policy.target_slots;
              const slotIndices = Array.from(
                { length: Math.max(targetSlots, poolSummary.keys.length) },
                (_, i) => i + 1
              );
              const isBusy = busyPool === poolSummary.policy.pool;

              return (
                <section
                  key={poolSummary.policy.pool}
                  className="rounded-2xl border p-5"
                  style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}
                >
                  {/* Pool Header */}
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: '#242424' }}>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold">{poolSummary.policy.label}</h2>
                        <span className="rounded-full border px-2 py-0.5 font-mono text-[10px]" style={{ borderColor: '#3a3a3a', background: '#242424', color: '#8ab4f8' }}>
                          {poolSummary.active_count}/{targetSlots} rotating slots
                        </span>
                        <span
                          className="rounded-full border px-2 py-0.5 font-mono text-[10px]"
                          style={{
                            borderColor: poolSummary.circuit_state === 'CLOSED' ? '#166534' : '#7f1d1d',
                            color: poolSummary.circuit_state === 'CLOSED' ? '#34d399' : '#f87171',
                          }}
                        >
                          Circuit: {poolSummary.circuit_state}
                        </span>
                      </div>
                      <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
                        {poolSummary.policy.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        id={`strategy-${poolSummary.policy.pool}`}
                        name={`strategy_${poolSummary.policy.pool}`}
                        aria-label={`Rotation strategy for ${poolSummary.policy.pool}`}
                        value={poolSummary.policy.strategy}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handlePoolAction(poolSummary.policy.pool, 'update_policy', {
                            strategy: e.target.value as RotationStrategy,
                          })
                        }
                        className="rounded-lg border px-2.5 py-1.5 text-xs"
                        style={{ borderColor: '#3a3a3a', background: '#242424', color: '#e5e7eb' }}
                      >
                        <option value="round_robin">Round-Robin</option>
                        <option value="lru">Least Recently Used</option>
                        <option value="least_errors">Least Errors</option>
                      </select>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePoolAction(poolSummary.policy.pool, 'rotate_next')}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-white/10 disabled:opacity-50"
                        style={{ borderColor: '#3a3a3a', background: '#242424', color: '#e5e7eb' }}
                      >
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Rotate Now
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePoolAction(poolSummary.policy.pool, 'reset_all_cooldowns')}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-white/10 disabled:opacity-50"
                        style={{ borderColor: '#3a3a3a', background: '#1f1f1f', color: '#9ca3af' }}
                      >
                        Reset Cooldowns
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setProbeResult(null);
                          setShowKeyInput(false);
                          setModal({
                            mode: 'add',
                            pool: poolSummary.policy.pool,
                            slot: Math.min(20, poolSummary.keys.length + 1),
                            label: `${poolSummary.policy.label} Key #${poolSummary.keys.length + 1}`,
                            apiKey: '',
                            replaceSlot: false,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110"
                        style={{ background: '#2563eb' }}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add Key
                      </button>
                    </div>
                  </div>

                  {/* Key Slots Grid */}
                  <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${targetSlots >= 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-2'}`}>
                    {slotIndices.map((slotNum) => {
                      const keyEntry = poolSummary.keys.find((k) => k.slot === slotNum);
                      if (!keyEntry) {
                        return (
                          <div
                            key={`empty-${slotNum}`}
                            className="flex flex-col justify-between rounded-xl border border-dashed p-4"
                            style={{ borderColor: '#343434', background: '#141414' }}
                          >
                            <div>
                              <p className="font-mono text-[11px]" style={{ color: '#9ca3af' }}>
                                SLOT #{slotNum} · EMPTY
                              </p>
                              <p className="mt-1.5 text-xs" style={{ color: '#6b7280' }}>
                                Add an API key to activate full {targetSlots}-key rotation.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setProbeResult(null);
                                setShowKeyInput(false);
                                setModal({
                                  mode: 'add',
                                  pool: poolSummary.policy.pool,
                                  slot: slotNum,
                                  label: `${poolSummary.policy.pool} Slot #${slotNum}`,
                                  apiKey: '',
                                  replaceSlot: true,
                                });
                              }}
                              className="mt-3 inline-flex w-fit items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium hover:bg-white/10"
                              style={{ borderColor: '#3a3a3a', color: '#e5e7eb' }}
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              Configure Slot #{slotNum}
                            </button>
                          </div>
                        );
                      }

                      const pill = statusPillStyle(keyEntry.status);
                      const isKeyBusy = busyKeyId === keyEntry.id;

                      return (
                        <div
                          key={keyEntry.id}
                          className="flex flex-col justify-between rounded-xl border p-4"
                          style={{
                            borderColor: keyEntry.is_next ? '#36548a' : '#2a2a2a',
                            background: '#222222',
                          }}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[10px]" style={{ color: '#9ca3af' }}>
                                    SLOT #{keyEntry.slot}
                                  </span>
                                  {keyEntry.is_next && (
                                    <span className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase" style={{ background: '#172844', color: '#8ab4f8' }}>
                                      Next
                                    </span>
                                  )}
                                  <span className="rounded px-1 py-0.5 font-mono text-[9px] uppercase" style={{ background: '#2d2d2d', color: '#9ca3af' }}>
                                    {keyEntry.source}
                                  </span>
                                </div>
                                <p className="mt-1 truncate text-xs font-semibold">{keyEntry.label}</p>
                              </div>
                              <span
                                className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                                style={{ borderColor: pill.border, background: pill.bg, color: pill.color }}
                              >
                                {pill.label}
                              </span>
                            </div>

                            <p className="font-mono text-[11px]" style={{ color: '#d4d4d4' }}>
                              ••••{keyEntry.masked_suffix}
                            </p>

                            <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px]">
                              <div className="rounded-lg px-2 py-1" style={{ background: '#181818' }}>
                                <span className="block" style={{ color: '#9ca3af' }}>Reqs</span>
                                <span className="font-mono font-semibold tabular-nums">{keyEntry.total_requests}</span>
                              </div>
                              <div className="rounded-lg px-2 py-1" style={{ background: '#181818' }}>
                                <span className="block" style={{ color: '#9ca3af' }}>429s</span>
                                <span className="font-mono font-semibold tabular-nums" style={{ color: keyEntry.rate_limit_hits > 0 ? '#f87171' : '#e5e7eb' }}>
                                  {keyEntry.rate_limit_hits}
                                </span>
                              </div>
                              <div className="rounded-lg px-2 py-1" style={{ background: '#181818' }}>
                                <span className="block" style={{ color: '#9ca3af' }}>Cooldown</span>
                                <span className="font-mono font-semibold tabular-nums">{formatCooldown(keyEntry.cooldown_remaining_ms)}</span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t pt-2.5" style={{ borderColor: '#303030' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setProbeResult(null);
                                setShowKeyInput(false);
                                setModal({
                                  mode: 'replace',
                                  pool: poolSummary.policy.pool,
                                  slot: keyEntry.slot,
                                  keyId: keyEntry.id,
                                  label: keyEntry.label,
                                  apiKey: '',
                                  replaceSlot: true,
                                });
                              }}
                              className="rounded-md border px-2 py-1 text-[10px] font-medium hover:bg-white/10"
                              style={{ borderColor: '#3a3a3a', color: '#8ab4f8' }}
                            >
                              Replace
                            </button>
                            <button
                              type="button"
                              disabled={isKeyBusy}
                              onClick={() => void handleKeyAction(keyEntry, 'test')}
                              className="rounded-md border px-2 py-1 text-[10px] font-medium hover:bg-white/10 disabled:opacity-50"
                              style={{ borderColor: '#3a3a3a', color: '#e5e7eb' }}
                            >
                              Test
                            </button>
                            {keyEntry.status === 'cooling_down' || keyEntry.status === 'degraded' ? (
                              <button
                                type="button"
                                disabled={isKeyBusy}
                                onClick={() => void handleKeyAction(keyEntry, 'reset_cooldown')}
                                className="rounded-md border px-2 py-1 text-[10px] font-medium hover:bg-white/10 disabled:opacity-50"
                                style={{ borderColor: '#3a3a3a', color: '#34d399' }}
                              >
                                Clear
                              </button>
                            ) : null}
                            {keyEntry.source === 'cms' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isKeyBusy}
                                  onClick={() => void handleKeyAction(keyEntry, 'toggle')}
                                  aria-label={keyEntry.enabled ? 'Pause key' : 'Resume key'}
                                  className="rounded-md border p-1 hover:bg-white/10 disabled:opacity-50"
                                  style={{ borderColor: '#3a3a3a', color: '#9ca3af' }}
                                >
                                  {keyEntry.enabled ? <Pause className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
                                </button>
                                <button
                                  type="button"
                                  disabled={isKeyBusy}
                                  onClick={() => void handleKeyAction(keyEntry, 'delete')}
                                  aria-label="Delete key"
                                  className="ml-auto rounded-md border p-1 hover:bg-red-500/15 disabled:opacity-50"
                                  style={{ borderColor: '#3a3a3a', color: '#f87171' }}
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Telemetry Chart + Rotation Audit Log */}
        {dashboard && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="rounded-2xl border p-5 lg:col-span-5" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
              <div className="mb-3 flex items-center gap-2">
                <Activity className="h-4 w-4" style={{ color: '#8ab4f8' }} aria-hidden="true" />
                <h2 className="text-xs font-semibold">Pool Request Distribution</h2>
              </div>
              <svg viewBox="0 0 420 190" className="w-full" role="img" aria-label="Requests routed per API key pool">
                {dashboard.pools.map((p, idx) => {
                  const y = 16 + idx * 34;
                  const barW = Math.max(4, Math.round((p.total_requests / maxPoolReqs) * 230));
                  return (
                    <g key={p.policy.pool}>
                      <text x="4" y={y + 13} fill="#9ca3af" fontSize="11">
                        {p.policy.pool}
                      </text>
                      <rect x="92" y={y} width="230" height="18" rx="4" fill="#242424" />
                      <rect
                        x="92"
                        y={y}
                        width={barW}
                        height="18"
                        rx="4"
                        fill={p.healthy_count > 0 ? '#3b82f6' : '#f87171'}
                      />
                      <text x="332" y={y + 13} fill="#e5e7eb" fontSize="11">
                        {p.total_requests} req · {p.total_rate_limit_hits}×429
                      </text>
                    </g>
                  );
                })}
              </svg>
            </section>

            <section className="rounded-2xl border p-5 lg:col-span-7" style={{ borderColor: '#2a2a2a', background: '#1a1a1a' }}>
              <h2 className="mb-3 text-xs font-semibold">Rotation &amp; Security Event Log (Masked Fingerprints Only)</h2>
              {dashboard.events.length === 0 ? (
                <p className="text-xs" style={{ color: '#9ca3af' }}>
                  No key rotation events recorded yet in this instance.
                </p>
              ) : (
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                  {dashboard.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
                      style={{ borderColor: '#262626', background: '#141414' }}
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded px-1.5 py-0.5 font-mono text-[10px]" style={{ background: '#242424', color: '#8ab4f8' }}>
                          {ev.event_type}
                        </span>
                        <span className="font-mono text-[#e5e7eb]">{ev.fingerprint}</span>
                        {ev.reason && <span style={{ color: '#9ca3af' }}>· {ev.reason}</span>}
                      </div>
                      <span className="font-mono text-[10px]" style={{ color: '#6b7280' }}>
                        {ev.ts.slice(11, 19)} UTC
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Add / Replace Key Modal */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setModal(null)}
        >
          <form
            onSubmit={handleSaveKeyModal}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border p-6 shadow-2xl"
            style={{ borderColor: '#303030', background: '#1a1a1a' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {modal.mode === 'replace' ? 'Replace API Key' : 'Add API Key'} · {modal.pool}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Close modal"
                className="rounded p-1 hover:bg-white/10"
                style={{ color: '#9ca3af' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="cms-key-label" className="mb-1 block" style={{ color: '#9ca3af' }}>
                  Slot Label
                </label>
                <input
                  id="cms-key-label"
                  name="cms_key_label"
                  type="text"
                  required
                  value={modal.label}
                  onChange={(e) => setModal({ ...modal, label: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ borderColor: '#3a3a3a', background: '#242424', color: '#ffffff' }}
                />
              </div>

              <div>
                <label htmlFor="cms-key-slot" className="mb-1 block" style={{ color: '#9ca3af' }}>
                  Rotation Slot Number (1–20)
                </label>
                <input
                  id="cms-key-slot"
                  name="cms_key_slot"
                  type="number"
                  min={1}
                  max={20}
                  disabled={modal.mode === 'replace'}
                  value={modal.slot ?? 1}
                  onChange={(e) => setModal({ ...modal, slot: Number(e.target.value) })}
                  className="w-full rounded-lg border px-3 py-2 disabled:opacity-60"
                  style={{ borderColor: '#3a3a3a', background: '#242424', color: '#ffffff' }}
                />
              </div>

              <div>
                <label htmlFor="cms-key-secret" className="mb-1 block" style={{ color: '#9ca3af' }}>
                  API Key (encrypted server-side; never echoed back)
                </label>
                <div className="relative">
                  <input
                    id="cms-key-secret"
                    name="cms_key_secret"
                    type={showKeyInput ? 'text' : 'password'}
                    autoComplete="off"
                    required
                    minLength={8}
                    value={modal.apiKey}
                    onChange={(e) => setModal({ ...modal, apiKey: e.target.value })}
                    placeholder="Paste replacement key..."
                    className="w-full rounded-lg border py-2 pl-3 pr-9 font-mono"
                    style={{ borderColor: '#3a3a3a', background: '#242424', color: '#ffffff' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyInput((v) => !v)}
                    aria-label={showKeyInput ? 'Hide API key' : 'Show API key'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 hover:bg-white/10"
                    style={{ color: '#9ca3af' }}
                  >
                    {showKeyInput ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {probeResult && (
                <div
                  className="flex items-center gap-2 rounded-lg border px-3 py-2 text-[11px]"
                  style={{
                    borderColor: probeResult.ok ? '#166534' : '#7f1d1d',
                    background: probeResult.ok ? '#0c271b' : '#2b1212',
                    color: probeResult.ok ? '#34d399' : '#fca5a5',
                  }}
                >
                  {probeResult.ok ? (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{probeResult.message}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={probing || modal.apiKey.trim().length < 8}
                onClick={() => void handleProbeDraftKey()}
                className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-white/10 disabled:opacity-50"
                style={{ borderColor: '#3a3a3a', color: '#e5e7eb' }}
              >
                {probing ? 'Testing...' : 'Test Key'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-lg border px-3 py-2 text-xs hover:bg-white/10"
                  style={{ borderColor: '#3a3a3a', color: '#9ca3af' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyPool !== null}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                  style={{ background: '#2563eb' }}
                >
                  {busyPool !== null ? 'Saving...' : modal.mode === 'replace' ? 'Replace & Activate' : 'Save Encrypted'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
