'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  FlaskConical,
  Info,
  KeyRound,
  Keyboard,
  Loader2,
  Lock,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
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
  CmsPoolProbeResultItem,
  CmsPoolSummary,
  RotationStrategy,
} from '@/lib/schemas/key-cms';
import { isCmsOwnerEmail } from '@/lib/security/cms-client-helper';
import { useAuthStore } from '@/store/auth-store';
import {
  BulkPasteModal,
  ConfirmActionModal,
  SingleKeyModal,
  type BulkKeyModalState,
  type ConfirmModalState,
  type SingleKeyModalState,
} from './CmsModals';
import { CmsSystemHealthPanel, CmsTelemetryPanel } from './CmsTelemetryPanels';
import {
  formatCooldown,
  formatRelativeTime,
  gridColsForSlots,
  statusPillTokens,
  type CmsTab,
  type CmsToast,
  type DeepHealthPayload,
} from './cms-ui';

type StatusFilter = 'all' | 'healthy' | 'cooling' | 'paused' | 'empty';

export function KeyPoolCmsClient() {
  const {
    sessionStatus,
    isDemoSession,
    user,
    authError,
    initializeAuth,
    signInWithGoogle,
    signOut,
  } = useAuthStore();

  const isOwner =
    sessionStatus === 'authenticated' && !isDemoSession && isCmsOwnerEmail(user?.email);

  const [rawDashboard, setDashboard] = useState<CmsDashboardResponse | null>(null);
  const dashboard = isOwner ? rawDashboard : null;
  const [health, setHealth] = useState<DeepHealthPayload | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<CmsTab>('pools');
  const [selectedPoolFilter, setSelectedPoolFilter] = useState<'all' | CmsPoolName>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [autoRefreshSec, setAutoRefreshSec] = useState<0 | 15 | 30>(0);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(() => Date.now());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<CmsToast[]>([]);
  const [busyKeyId, setBusyKeyId] = useState<string | null>(null);
  const [busyPool, setBusyPool] = useState<CmsPoolName | null>(null);
  const [testingPool, setTestingPool] = useState<CmsPoolName | null>(null);
  const [testingAllPools, setTestingAllPools] = useState(false);
  const [poolProbeMap, setPoolProbeMap] = useState<Record<string, CmsPoolProbeResultItem>>({});
  const [expandedPolicyPool, setExpandedPolicyPool] = useState<CmsPoolName | null>(null);

  const [modal, setModal] = useState<SingleKeyModalState | null>(null);
  const [bulkModal, setBulkModal] = useState<BulkKeyModalState | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [probeResult, setProbeResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [probing, setProbing] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const pushToast = useCallback((tone: CmsToast['tone'], message: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const closeSingleModal = useCallback(() => {
    setModal(null);
    setProbeResult(null);
  }, []);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  // Live 1s ticker so cooldown countdowns tick smoothly in real time
  useEffect(() => {
    if (!dashboard) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [dashboard]);

  const cmsFetch = useCallback(async (path: string, init: RequestInit = {}) => {
    const token = await getFirebaseBrowserIdToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(apiUrl(path), { ...init, headers, cache: 'no-store' });
  }, []);

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!isOwner) return;
      if (!silent) setLoading(true);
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
        const ts = Date.now();
        setLastSyncedAt(ts);
        setNowMs(ts);
      } catch {
        setError('Could not reach the private CMS backend endpoint.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [cmsFetch, isOwner]
  );

  const loadDeepHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const res = await fetch(apiUrl('/api/health?deep=1'), { cache: 'no-store' });
      if (res.ok) {
        setHealth((await res.json()) as DeepHealthPayload);
      }
    } catch {
      // Non-fatal diagnostic probe
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOwner) return;
    let active = true;
    const run = async () => {
      try {
        const [dashRes, healthRes] = await Promise.all([
          cmsFetch('/api/cms/keys'),
          fetch(apiUrl('/api/health?deep=1'), { cache: 'no-store' }).catch(() => null),
        ]);
        if (!active) return;
        const json = (await dashRes.json()) as CmsDashboardResponse & { error?: { message?: string } };
        if (!dashRes.ok) {
          setDashboard(null);
          setError(json.error?.message ?? `Access denied (${dashRes.status}).`);
        } else {
          setDashboard(json);
          const ts = Date.now();
          setLastSyncedAt(ts);
          setNowMs(ts);
        }
        if (healthRes?.ok) {
          setHealth((await healthRes.json()) as DeepHealthPayload);
        }
      } catch {
        if (active) setError('Could not reach the private CMS backend endpoint.');
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [isOwner, cmsFetch]);

  useEffect(() => {
    if (!isOwner || autoRefreshSec === 0) return;
    const id = window.setInterval(() => {
      void loadDashboard(true);
    }, autoRefreshSec * 1000);
    return () => window.clearInterval(id);
  }, [isOwner, autoRefreshSec, loadDashboard]);

  // Keyboard shortcuts: Escape closes dialogs, "/" focuses search, "r" refreshes, "?" toggles guide
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (e.key === 'Escape') {
        if (confirmModal) setConfirmModal(null);
        else if (modal) closeSingleModal();
        else if (bulkModal) setBulkModal(null);
        else if (showShortcuts) setShowShortcuts(false);
        return;
      }

      if (inInput || !isOwner) return;
      if (e.key === '/') {
        e.preventDefault();
        setActiveTab('pools');
        searchInputRef.current?.focus();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        void loadDashboard(false);
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmModal, modal, bulkModal, showShortcuts, closeSingleModal, isOwner, loadDashboard]);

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
            verifyBeforeSave: modal.verifyBeforeSave,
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
            verifyBeforeSave: modal.verifyBeforeSave,
          }),
        });
      }
      const json = (await res.json()) as { pool?: CmsPoolSummary; error?: { message?: string } };
      if (!res.ok) {
        const msg = json.error?.message ?? 'Failed to save API key.';
        setError(msg);
        pushToast('error', msg);
        return;
      }
      const wasReplace = modal.mode === 'replace';
      closeSingleModal();
      pushToast(
        'success',
        wasReplace
          ? 'API key replaced and slot cooldown cleared.'
          : 'API key encrypted (AES-256-GCM) and added to pool.'
      );
      await loadDashboard(true);
    } finally {
      setBusyPool(null);
    }
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkModal || !bulkModal.rawKeysText.trim()) return;
    setError(null);
    setBusyPool(bulkModal.pool);
    try {
      const res = await cmsFetch('/api/cms/keys/bulk', {
        method: 'POST',
        body: JSON.stringify({
          pool: bulkModal.pool,
          mode: bulkModal.mode,
          rawKeysText: bulkModal.rawKeysText,
          labelPrefix: bulkModal.labelPrefix.trim() || undefined,
          verifyBeforeSave: bulkModal.verifyBeforeSave,
        }),
      });
      const json = (await res.json()) as {
        imported_count?: number;
        skipped_duplicate_count?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        const msg = json.error?.message ?? 'Bulk import failed.';
        setError(msg);
        pushToast('error', msg);
        return;
      }
      const poolName = bulkModal.pool;
      setBulkModal(null);
      pushToast(
        'success',
        `Imported ${json.imported_count ?? 0} key(s) into "${poolName}"${
          (json.skipped_duplicate_count ?? 0) > 0
            ? ` (${json.skipped_duplicate_count} duplicate(s) skipped)`
            : ''
        }.`
      );
      await loadDashboard(true);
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

  const handleTestWholePool = useCallback(
    async (pool: CmsPoolName) => {
      setTestingPool(pool);
      setError(null);
      try {
        const res = await cmsFetch('/api/cms/keys/test', {
          method: 'POST',
          body: JSON.stringify({ testPool: pool }),
        });
        const json = (await res.json()) as {
          results?: CmsPoolProbeResultItem[];
          healthy_count?: number;
          total_count?: number;
          error?: { message?: string };
        };
        if (!res.ok) {
          const msg = json.error?.message ?? 'Pool probe failed.';
          setError(msg);
          pushToast('error', msg);
          return;
        }
        const updates: Record<string, CmsPoolProbeResultItem> = {};
        for (const item of json.results ?? []) {
          updates[item.key_id] = item;
        }
        setPoolProbeMap((prev) => ({ ...prev, ...updates }));
        pushToast(
          (json.healthy_count ?? 0) === (json.total_count ?? 0) ? 'success' : 'warning',
          `Pool "${pool}" probe: ${json.healthy_count ?? 0}/${json.total_count ?? 0} keys healthy.`
        );
        await loadDashboard(true);
      } finally {
        setTestingPool(null);
      }
    },
    [cmsFetch, loadDashboard, pushToast]
  );

  const handleTestAllPools = async () => {
    if (!dashboard) return;
    setTestingAllPools(true);
    try {
      const configuredPools = dashboard.pools.filter((p) => p.keys.length > 0);
      if (configuredPools.length === 0) {
        pushToast('info', 'No configured keys found to test yet.');
        return;
      }
      for (const p of configuredPools) {
        await handleTestWholePool(p.policy.pool);
      }
    } finally {
      setTestingAllPools(false);
    }
  };

  const executeKeyAction = async (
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
        const json = (await res.json()) as {
          ok?: boolean;
          status_code?: number;
          latency_ms?: number;
          message?: string;
          error?: { message?: string };
        };
        setPoolProbeMap((prev) => ({
          ...prev,
          [key.id]: {
            key_id: key.id,
            slot: key.slot,
            label: key.label,
            fingerprint: key.fingerprint,
            ok: Boolean(json.ok),
            status_code: json.status_code ?? 0,
            latency_ms: json.latency_ms ?? 0,
            message: json.message ?? json.error?.message ?? 'Checked.',
          },
        }));
        pushToast(json.ok ? 'success' : 'error', `${key.label}: ${json.message ?? 'Checked.'}`);
      } else if (action === 'delete') {
        const res = await cmsFetch(`/api/cms/keys/${encodeURIComponent(key.id)}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          const json = (await res.json()) as { error?: { message?: string } };
          const msg = json.error?.message ?? 'Failed to remove key.';
          setError(msg);
          pushToast('error', msg);
          return;
        }
        pushToast('success', `Removed ${key.label} from "${key.pool}".`);
      } else {
        const res = await cmsFetch(`/api/cms/keys/${encodeURIComponent(key.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(
            action === 'toggle'
              ? { action: 'toggle', enabled: !key.enabled }
              : { action: 'reset_cooldown' }
          ),
        });
        if (!res.ok) {
          const json = (await res.json()) as { error?: { message?: string } };
          const msg = json.error?.message ?? 'Failed to update key.';
          setError(msg);
          pushToast('error', msg);
          return;
        }
        pushToast(
          'success',
          action === 'toggle'
            ? `${key.label} ${key.enabled ? 'paused' : 'resumed'}.`
            : `Cooldown cleared for ${key.label}.`
        );
      }
      await loadDashboard(true);
    } finally {
      setBusyKeyId(null);
    }
  };

  const requestDeleteKey = (key: CmsPoolKeyView) => {
    setConfirmModal({
      title: `Remove ${key.label}?`,
      description: `This permanently deletes encrypted slot #${key.slot} (••••${key.masked_suffix}) from the "${key.pool}" rotation pool.`,
      confirmLabel: 'Remove Key',
      tone: 'danger',
      onConfirm: () => executeKeyAction(key, 'delete'),
    });
  };

  const handlePoolAction = async (
    pool: CmsPoolName,
    action: 'rotate_next' | 'reset_all_cooldowns' | 'update_policy',
    policyPatch?: {
      strategy?: RotationStrategy;
      auto_rotate_on_limit?: boolean;
      base_cooldown_seconds?: number;
      max_failures_before_quarantine?: number;
      include_env_fallback?: boolean;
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
        const msg = json.error?.message ?? 'Pool operation failed.';
        setError(msg);
        pushToast('error', msg);
        return;
      }
      pushToast(
        'success',
        action === 'rotate_next'
          ? `Rotated "${pool}" cursor to next healthy slot.`
          : action === 'reset_all_cooldowns'
            ? `Cleared all cooldowns in "${pool}".`
            : `Updated "${pool}" rotation policy.`
      );
      await loadDashboard(true);
    } finally {
      setBusyPool(null);
    }
  };

  const visiblePools = useMemo(() => {
    if (!dashboard) return [];
    return dashboard.pools.filter(
      (p) => selectedPoolFilter === 'all' || p.policy.pool === selectedPoolFilter
    );
  }, [dashboard, selectedPoolFilter]);

  const elapsedSinceSyncMs = Math.max(0, nowMs - lastSyncedAt);

  // --- GATE 1: Loading Auth ---
  if (sessionStatus === 'loading') {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        style={{ background: 'var(--color-canvas)', color: 'var(--color-ink-body)' }}
      >
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          <span>Verifying private owner session...</span>
        </div>
      </div>
    );
  }

  // --- GATE 2: Unauthenticated ---
  if (sessionStatus !== 'authenticated' || !user) {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center px-4"
        style={{ background: 'var(--color-canvas)', color: 'var(--color-ink)' }}
      >
        <div className="br-card w-full max-w-md space-y-5 p-7" style={{ borderColor: 'var(--color-border-strong)' }}>
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-2xl border"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-primary-soft)',
                color: 'var(--color-primary)',
              }}
            >
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Private Owner Gateway</h1>
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                Encrypted API Key Vault &amp; Rotation CMS
              </p>
            </div>
          </div>

          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            This dashboard is strictly private and protected server-side. Sign in with the authorized owner Google account to manage 3-key Decision and 5-key LLM rotation pools.
          </p>

          {authError && (
            <div
              className="flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                borderColor: 'var(--color-danger-border)',
                background: 'var(--color-danger-soft)',
                color: 'var(--color-danger)',
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors hover:bg-white/10"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface-elevated)',
              color: 'var(--color-ink)',
            }}
          >
            <GoogleBrandIcon className="h-4 w-4" />
            <span>Continue with Google</span>
          </button>

          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 text-xs transition-colors hover:underline"
            style={{ color: 'var(--color-muted)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Return to BriefReady Workspace
          </Link>
        </div>
      </div>
    );
  }

  // --- GATE 3: Wrong Account ---
  if (!isOwner) {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center px-4"
        style={{ background: 'var(--color-canvas)', color: 'var(--color-ink)' }}
      >
        <div
          className="br-card w-full max-w-md space-y-5 p-7"
          style={{ borderColor: 'var(--color-danger-border)' }}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-2xl border"
              style={{
                borderColor: 'var(--color-danger-border)',
                background: 'var(--color-danger-soft)',
                color: 'var(--color-danger)',
              }}
            >
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-semibold">403 · Restricted Dashboard</h1>
              <p className="text-xs" style={{ color: 'var(--color-danger)' }}>
                Unauthorized Google account
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-ink-body)' }}>
            Signed in as <span className="font-mono">{user.email}</span>. Access to the API Key CMS is locked to the authorized owner account only.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors hover:bg-white/10"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface-elevated)',
                color: 'var(--color-ink)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Switch Account
            </button>
            <Link
              href="/"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-white transition-all hover:brightness-110"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const totalTargetSlots = dashboard?.pools.reduce((acc, p) => acc + p.policy.target_slots, 0) ?? 0;
  const totalActive = dashboard?.pools.reduce((acc, p) => acc + p.active_count, 0) ?? 0;
  const totalHealthy = dashboard?.pools.reduce((acc, p) => acc + p.healthy_count, 0) ?? 0;
  const totalCooling =
    dashboard?.pools.reduce((acc, p) => acc + p.cooling_down_count + p.degraded_count, 0) ?? 0;
  const totalRequests = dashboard?.pools.reduce((acc, p) => acc + p.total_requests, 0) ?? 0;
  const total429s = dashboard?.pools.reduce((acc, p) => acc + p.total_rate_limit_hits, 0) ?? 0;
  const slotFillPct =
    totalTargetSlots > 0 ? Math.min(100, Math.round((totalActive / totalTargetSlots) * 100)) : 0;

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-canvas)', color: 'var(--color-ink-body)' }}>
      {/* Sticky Command Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          borderColor: 'var(--color-border)',
          background: 'rgba(25, 25, 25, 0.92)',
        }}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-primary-soft)',
                color: 'var(--color-primary)',
              }}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
                  Key Vault Control Center
                </h1>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
                  style={{
                    borderColor: totalHealthy > 0 ? 'var(--color-confirmed-border)' : 'var(--color-unclear-border)',
                    background: totalHealthy > 0 ? 'var(--color-confirmed-soft)' : 'var(--color-unclear-soft)',
                    color: totalHealthy > 0 ? 'var(--color-confirmed)' : 'var(--color-unclear)',
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: totalHealthy > 0 ? 'var(--color-confirmed)' : 'var(--color-unclear)' }}
                  />
                  {totalHealthy > 0 ? `${totalHealthy} Healthy` : 'Needs Keys'}
                </span>
              </div>
              <p className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                {user.email} · Synced {formatRelativeTime(new Date(lastSyncedAt).toISOString(), nowMs)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Auto-refresh interval"
              value={autoRefreshSec}
              onChange={(e) => setAutoRefreshSec(Number(e.target.value) as 0 | 15 | 30)}
              className="rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink-body)',
              }}
            >
              <option value={0}>Auto: Off</option>
              <option value={15}>Auto: 15s</option>
              <option value={30}>Auto: 30s</option>
            </select>

            <button
              type="button"
              disabled={testingAllPools || !dashboard}
              onClick={() => void handleTestAllPools()}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
              }}
            >
              <FlaskConical className={`h-3.5 w-3.5 ${testingAllPools ? 'animate-pulse' : ''}`} aria-hidden="true" />
              {testingAllPools ? 'Probing...' : 'Test All Pools'}
            </button>

            <button
              type="button"
              onClick={() => void loadDashboard(false)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink-body)',
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => setShowShortcuts((v) => !v)}
              aria-label="Keyboard shortcuts"
              className="rounded-full border p-1.5 transition-colors hover:bg-white/10"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-muted)',
              }}
            >
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink-body)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Workspace
            </Link>

            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'transparent',
                color: 'var(--color-muted)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <nav className="flex items-center gap-1 overflow-x-auto" aria-label="CMS sections">
            {[
              { id: 'pools' as CmsTab, label: 'Pools & Slots', icon: KeyRound },
              { id: 'telemetry' as CmsTab, label: 'Telemetry & Logs', icon: Activity },
              { id: 'system' as CmsTab, label: 'System Health', icon: Server },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-medium transition-colors"
                  style={{
                    borderColor: active ? 'var(--color-primary)' : 'transparent',
                    color: active ? 'var(--color-ink)' : 'var(--color-muted)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {dashboard && (
            <span
              className="hidden items-center gap-1.5 py-2 font-mono text-xs sm:inline-flex"
              style={{ color: dashboard.durable ? 'var(--color-confirmed)' : 'var(--color-unclear)' }}
            >
              {dashboard.durable ? (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {dashboard.storage_mode}
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {showShortcuts && (
          <div className="br-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span>
                <kbd className="rounded border px-1.5 py-0.5 font-mono" style={{ borderColor: 'var(--color-border-strong)' }}>/</kbd>{' '}
                Search slots
              </span>
              <span>
                <kbd className="rounded border px-1.5 py-0.5 font-mono" style={{ borderColor: 'var(--color-border-strong)' }}>R</kbd>{' '}
                Refresh pools
              </span>
              <span>
                <kbd className="rounded border px-1.5 py-0.5 font-mono" style={{ borderColor: 'var(--color-border-strong)' }}>Esc</kbd>{' '}
                Close dialog
              </span>
              <span>
                <kbd className="rounded border px-1.5 py-0.5 font-mono" style={{ borderColor: 'var(--color-border-strong)' }}>?</kbd>{' '}
                Toggle help
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowShortcuts(false)}
              aria-label="Hide keyboard shortcuts"
              className="rounded p-1 hover:bg-white/10"
              style={{ color: 'var(--color-muted)' }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {error && (
          <div
            className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs"
            style={{
              borderColor: 'var(--color-danger-border)',
              background: 'var(--color-danger-soft)',
              color: 'var(--color-danger)',
            }}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded p-1 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Executive Storage Mode Alert */}
        {dashboard && !dashboard.durable && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs"
            style={{
              borderColor: 'var(--color-unclear-border)',
              background: 'var(--color-unclear-soft)',
              color: 'var(--color-unclear)',
            }}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Running in <strong className="font-mono">runtime_memory</strong> — keys rotate immediately in memory, and become permanent across restarts once <span className="font-mono">MONGODB_URI</span> or <span className="font-mono">SUPABASE_URL</span> is added to Vercel.
              </span>
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('system')}
              className="rounded-lg border px-3 py-1 font-medium transition-colors hover:bg-white/10"
              style={{ borderColor: 'var(--color-unclear-border)' }}
            >
              Inspect Readiness
            </button>
          </div>
        )}

        {/* Executive KPI Strip */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5" aria-label="Vault KPIs">
          <div className="br-card space-y-2 p-4">
            <span className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Active / Target Slots
            </span>
            <p className="text-2xl font-semibold tracking-tight tabular-nums" style={{ color: 'var(--color-ink)' }}>
              {totalActive}
              <span className="text-sm font-normal" style={{ color: 'var(--color-muted)' }}>
                {' '}
                / {totalTargetSlots}
              </span>
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--color-canvas)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${slotFillPct}%`, background: 'var(--color-primary-solid)' }}
              />
            </div>
          </div>

          <div className="br-card space-y-2 p-4">
            <span className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Healthy Keys
            </span>
            <p className="text-2xl font-semibold tracking-tight tabular-nums" style={{ color: 'var(--color-confirmed)' }}>
              {totalHealthy}
            </p>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              {totalActive > 0 ? `${Math.round((totalHealthy / totalActive) * 100)}% pool availability` : 'Add keys to activate'}
            </p>
          </div>

          <div className="br-card space-y-2 p-4">
            <span className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Cooling / Degraded
            </span>
            <p
              className="text-2xl font-semibold tracking-tight tabular-nums"
              style={{ color: totalCooling > 0 ? 'var(--color-unclear)' : 'var(--color-muted)' }}
            >
              {totalCooling}
            </p>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Auto-recovering via backoff
            </p>
          </div>

          <div className="br-card space-y-2 p-4">
            <span className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Requests Routed
            </span>
            <p className="text-2xl font-semibold tracking-tight tabular-nums" style={{ color: 'var(--color-primary)' }}>
              {totalRequests}
            </p>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Current instance counter
            </p>
          </div>

          <div className="br-card col-span-2 space-y-2 p-4 lg:col-span-1">
            <span className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              429 Limit Hits
            </span>
            <p
              className="text-2xl font-semibold tracking-tight tabular-nums"
              style={{ color: total429s > 0 ? 'var(--color-danger)' : 'var(--color-muted)' }}
            >
              {total429s}
            </p>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Auto-rotated on hit
            </p>
          </div>
        </section>

        {loading && !dashboard ? (
          <div className="br-card flex items-center justify-center py-20 text-sm" style={{ color: 'var(--color-muted)' }}>
            <Loader2 className="mr-2.5 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading encrypted key pools...
          </div>
        ) : activeTab === 'telemetry' && dashboard ? (
          <CmsTelemetryPanel
            dashboard={dashboard}
            nowMs={nowMs}
            onNotify={(tone, msg) => pushToast(tone, msg)}
          />
        ) : activeTab === 'system' && dashboard ? (
          <CmsSystemHealthPanel
            dashboard={dashboard}
            health={health}
            healthLoading={healthLoading}
            onRefreshHealth={() => void loadDeepHealth()}
            onNotify={(tone, msg) => pushToast(tone, msg)}
          />
        ) : (
          <div className="space-y-5">
            {/* Pool Filter & Search Toolbar */}
            {dashboard && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPoolFilter('all')}
                    className="rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
                    style={{
                      borderColor: selectedPoolFilter === 'all' ? 'var(--color-primary)' : 'var(--color-border-strong)',
                      background: selectedPoolFilter === 'all' ? 'var(--color-primary-soft)' : 'transparent',
                      color: selectedPoolFilter === 'all' ? 'var(--color-primary)' : 'var(--color-muted)',
                    }}
                  >
                    All Pools
                  </button>
                  {dashboard.pools.map((p) => (
                    <button
                      key={p.policy.pool}
                      type="button"
                      onClick={() => setSelectedPoolFilter(p.policy.pool)}
                      className="rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
                      style={{
                        borderColor:
                          selectedPoolFilter === p.policy.pool
                            ? 'var(--color-primary)'
                            : 'var(--color-border-strong)',
                        background:
                          selectedPoolFilter === p.policy.pool
                            ? 'var(--color-primary-soft)'
                            : 'transparent',
                        color:
                          selectedPoolFilter === p.policy.pool
                            ? 'var(--color-primary)'
                            : 'var(--color-muted)',
                      }}
                    >
                      {p.policy.pool} ({p.active_count}/{p.policy.target_slots})
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[200px]">
                    <Search
                      className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                      style={{ color: 'var(--color-muted)' }}
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search labels, suffix... (/)"
                      aria-label="Search key slots"
                      className="w-full rounded-full border py-1.5 pl-8 pr-3 text-xs transition-colors"
                      style={{
                        borderColor: 'var(--color-border-strong)',
                        background: 'var(--color-surface)',
                        color: 'var(--color-ink)',
                      }}
                    />
                  </div>
                  <select
                    aria-label="Filter by slot status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className="rounded-full border px-3 py-1.5 text-xs font-medium"
                    style={{
                      borderColor: 'var(--color-border-strong)',
                      background: 'var(--color-surface)',
                      color: 'var(--color-ink-body)',
                    }}
                  >
                    <option value="all">All Statuses</option>
                    <option value="healthy">Healthy</option>
                    <option value="cooling">Cooling / Degraded</option>
                    <option value="paused">Paused</option>
                    <option value="empty">Empty Slots</option>
                  </select>
                </div>
              </div>
            )}

            {/* Pool Sections */}
            {visiblePools.map((poolSummary) => {
              const targetSlots = poolSummary.policy.target_slots;
              const highestKeySlot = poolSummary.keys.reduce((m, k) => Math.max(m, k.slot), 0);
              const allSlotIndices = Array.from(
                { length: Math.max(targetSlots, highestKeySlot) },
                (_, i) => i + 1
              );
              const poolFillPct =
                targetSlots > 0
                  ? Math.min(100, Math.round((poolSummary.active_count / targetSlots) * 100))
                  : 0;

              const q = searchQuery.trim().toLowerCase();
              const filteredSlots = allSlotIndices.filter((slotNum) => {
                const entry = poolSummary.keys.find((k) => k.slot === slotNum);
                if (!entry) {
                  if (q) return false;
                  return statusFilter === 'all' || statusFilter === 'empty';
                }
                if (statusFilter === 'empty') return false;
                if (statusFilter === 'healthy' && entry.status !== 'healthy') return false;
                if (
                  statusFilter === 'cooling' &&
                  entry.status !== 'cooling_down' &&
                  entry.status !== 'degraded'
                ) {
                  return false;
                }
                if (statusFilter === 'paused' && entry.status !== 'paused') return false;
                if (!q) return true;
                return (
                  entry.label.toLowerCase().includes(q) ||
                  entry.masked_suffix.toLowerCase().includes(q) ||
                  entry.fingerprint.toLowerCase().includes(q)
                );
              });

              const isBusy = busyPool === poolSummary.policy.pool;
              const isTesting = testingPool === poolSummary.policy.pool;
              const showPolicy = expandedPolicyPool === poolSummary.policy.pool;

              return (
                <section key={poolSummary.policy.pool} className="br-card space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                          {poolSummary.policy.label}
                        </h2>
                        <span
                          className="rounded-full border px-2.5 py-0.5 font-mono text-xs"
                          style={{
                            borderColor: 'var(--color-border-strong)',
                            background: 'var(--color-primary-soft)',
                            color: 'var(--color-primary)',
                          }}
                        >
                          {poolSummary.active_count}/{targetSlots} slots
                        </span>
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs"
                          style={{
                            borderColor:
                              poolSummary.circuit_state === 'CLOSED'
                                ? 'var(--color-confirmed-border)'
                                : 'var(--color-danger-border)',
                            color:
                              poolSummary.circuit_state === 'CLOSED'
                                ? 'var(--color-confirmed)'
                                : 'var(--color-danger)',
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{
                              background:
                                poolSummary.circuit_state === 'CLOSED'
                                  ? 'var(--color-confirmed)'
                                  : 'var(--color-danger)',
                            }}
                          />
                          Circuit: {poolSummary.circuit_state}
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                        {poolSummary.policy.description}
                      </p>
                      <div className="h-1 w-48 overflow-hidden rounded-full" style={{ background: 'var(--color-canvas)' }}>
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${poolFillPct}%`,
                            background:
                              poolFillPct >= 100
                                ? 'var(--color-confirmed)'
                                : 'var(--color-primary-solid)',
                          }}
                        />
                      </div>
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
                        className="rounded-xl border px-2.5 py-1.5 text-xs"
                        style={{
                          borderColor: 'var(--color-border-strong)',
                          background: 'var(--color-canvas)',
                          color: 'var(--color-ink-body)',
                        }}
                      >
                        <option value="round_robin">Round-Robin</option>
                        <option value="lru">Least Recently Used</option>
                        <option value="least_errors">Least Errors</option>
                      </select>

                      <button
                        type="button"
                        disabled={isTesting || poolSummary.keys.length === 0}
                        onClick={() => void handleTestWholePool(poolSummary.policy.pool)}
                        className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
                        style={{
                          borderColor: 'var(--color-border-strong)',
                          background: 'var(--color-canvas)',
                          color: 'var(--color-ink-body)',
                        }}
                      >
                        <FlaskConical className={`h-3.5 w-3.5 ${isTesting ? 'animate-pulse' : ''}`} aria-hidden="true" />
                        {isTesting ? 'Testing...' : 'Test All'}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePoolAction(poolSummary.policy.pool, 'rotate_next')}
                        className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
                        style={{
                          borderColor: 'var(--color-border-strong)',
                          background: 'var(--color-canvas)',
                          color: 'var(--color-ink-body)',
                        }}
                      >
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Rotate
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePoolAction(poolSummary.policy.pool, 'reset_all_cooldowns')}
                        className="rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
                        style={{
                          borderColor: 'var(--color-border-strong)',
                          background: 'transparent',
                          color: 'var(--color-muted)',
                        }}
                      >
                        Clear Cooldowns
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPolicyPool(showPolicy ? null : poolSummary.policy.pool)
                        }
                        aria-label={`Configure policy for ${poolSummary.policy.pool}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
                        style={{
                          borderColor: showPolicy ? 'var(--color-primary)' : 'var(--color-border-strong)',
                          background: showPolicy ? 'var(--color-primary-soft)' : 'transparent',
                          color: showPolicy ? 'var(--color-primary)' : 'var(--color-muted)',
                        }}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                        Policy
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setBulkModal({
                            pool: poolSummary.policy.pool,
                            poolLabel: poolSummary.policy.label,
                            targetSlots,
                            mode: poolSummary.keys.length > 0 ? 'replace_pool' : 'fill_empty',
                            rawKeysText: '',
                            labelPrefix: `${poolSummary.policy.label} Key`,
                            verifyBeforeSave: false,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
                        style={{
                          borderColor: 'var(--color-border-strong)',
                          background: 'var(--color-primary-soft)',
                          color: 'var(--color-primary)',
                        }}
                      >
                        <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                        Bulk Paste
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setProbeResult(null);
                          const usedSlots = new Set(poolSummary.keys.map((k) => k.slot));
                          let nextSlot = 1;
                          while (usedSlots.has(nextSlot) && nextSlot <= 20) nextSlot += 1;
                          setModal({
                            mode: 'add',
                            pool: poolSummary.policy.pool,
                            poolLabel: poolSummary.policy.label,
                            slot: nextSlot,
                            label: `${poolSummary.policy.label} Key #${nextSlot}`,
                            apiKey: '',
                            replaceSlot: false,
                            verifyBeforeSave: false,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition-all hover:brightness-110"
                        style={{ background: 'var(--color-primary-solid)' }}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add Key
                      </button>
                    </div>
                  </div>

                  {showPolicy && (
                    <div
                      className="grid grid-cols-2 gap-3 rounded-2xl border p-4 text-xs sm:grid-cols-3 lg:grid-cols-5"
                      style={{
                        borderColor: 'var(--color-border-strong)',
                        background: 'var(--color-canvas)',
                      }}
                    >
                      <label className="space-y-1.5">
                        <span className="block" style={{ color: 'var(--color-muted)' }}>
                          Target Slots (1–20)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          defaultValue={poolSummary.policy.target_slots}
                          onBlur={(e) => {
                            const val = Math.max(1, Math.min(20, Number(e.target.value) || targetSlots));
                            if (val !== poolSummary.policy.target_slots) {
                              void handlePoolAction(poolSummary.policy.pool, 'update_policy', {
                                target_slots: val,
                              });
                            }
                          }}
                          className="w-full rounded-xl border px-2.5 py-1.5 font-mono text-xs"
                          style={{
                            borderColor: 'var(--color-border-strong)',
                            background: 'var(--color-surface)',
                            color: 'var(--color-ink)',
                          }}
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block" style={{ color: 'var(--color-muted)' }}>
                          Cooldown (sec)
                        </span>
                        <input
                          type="number"
                          min={5}
                          max={3600}
                          defaultValue={poolSummary.policy.base_cooldown_seconds}
                          onBlur={(e) => {
                            const val = Math.max(5, Math.min(3600, Number(e.target.value) || 30));
                            if (val !== poolSummary.policy.base_cooldown_seconds) {
                              void handlePoolAction(poolSummary.policy.pool, 'update_policy', {
                                base_cooldown_seconds: val,
                              });
                            }
                          }}
                          className="w-full rounded-xl border px-2.5 py-1.5 font-mono text-xs"
                          style={{
                            borderColor: 'var(--color-border-strong)',
                            background: 'var(--color-surface)',
                            color: 'var(--color-ink)',
                          }}
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block" style={{ color: 'var(--color-muted)' }}>
                          Quarantine Fails
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          defaultValue={poolSummary.policy.max_failures_before_quarantine}
                          onBlur={(e) => {
                            const val = Math.max(1, Math.min(20, Number(e.target.value) || 3));
                            if (val !== poolSummary.policy.max_failures_before_quarantine) {
                              void handlePoolAction(poolSummary.policy.pool, 'update_policy', {
                                max_failures_before_quarantine: val,
                              });
                            }
                          }}
                          className="w-full rounded-xl border px-2.5 py-1.5 font-mono text-xs"
                          style={{
                            borderColor: 'var(--color-border-strong)',
                            background: 'var(--color-surface)',
                            color: 'var(--color-ink)',
                          }}
                        />
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 pt-5">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#3b71e8]"
                          checked={poolSummary.policy.auto_rotate_on_limit}
                          onChange={(e) =>
                            void handlePoolAction(poolSummary.policy.pool, 'update_policy', {
                              auto_rotate_on_limit: e.target.checked,
                            })
                          }
                        />
                        <span>Auto-rotate 429</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 pt-5">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#3b71e8]"
                          checked={poolSummary.policy.include_env_fallback}
                          onChange={(e) =>
                            void handlePoolAction(poolSummary.policy.pool, 'update_policy', {
                              include_env_fallback: e.target.checked,
                            })
                          }
                        />
                        <span>Env fallback</span>
                      </label>
                    </div>
                  )}

                  {filteredSlots.length === 0 ? (
                    <div
                      className="rounded-xl border border-dashed py-8 text-center text-xs"
                      style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
                    >
                      No slots in this pool match the current filter.
                    </div>
                  ) : (
                    <div className={`grid gap-3 ${gridColsForSlots(targetSlots)}`}>
                      {filteredSlots.map((slotNum) => {
                        const keyEntry = poolSummary.keys.find((k) => k.slot === slotNum);
                        if (!keyEntry) {
                          return (
                            <div
                              key={`empty-${slotNum}`}
                              className="flex flex-col justify-between rounded-2xl border border-dashed p-4 transition-colors hover:border-[var(--color-primary)]/50"
                              style={{
                                borderColor: 'var(--color-border-strong)',
                                background: 'var(--color-canvas)',
                              }}
                            >
                              <div className="space-y-1.5">
                                <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                                  SLOT #{slotNum} · EMPTY
                                </span>
                                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                                  Add a distinct key to reach full {targetSlots}-key rotation redundancy.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setProbeResult(null);
                                  setModal({
                                    mode: 'add',
                                    pool: poolSummary.policy.pool,
                                    poolLabel: poolSummary.policy.label,
                                    slot: slotNum,
                                    label: `${poolSummary.policy.label} Key #${slotNum}`,
                                    apiKey: '',
                                    replaceSlot: true,
                                    verifyBeforeSave: false,
                                  });
                                }}
                                className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
                                style={{
                                  borderColor: 'var(--color-border-strong)',
                                  color: 'var(--color-ink)',
                                }}
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                Add Slot #{slotNum}
                              </button>
                            </div>
                          );
                        }

                        const pill = statusPillTokens(keyEntry.status);
                        const isKeyBusy = busyKeyId === keyEntry.id;
                        const probe = poolProbeMap[keyEntry.id];
                        const liveCooldownMs = Math.max(
                          0,
                          keyEntry.cooldown_remaining_ms - elapsedSinceSyncMs
                        );
                        const successPct =
                          keyEntry.total_requests > 0
                            ? Math.round((keyEntry.success_count / keyEntry.total_requests) * 100)
                            : null;

                        return (
                          <div
                            key={keyEntry.id}
                            className="flex flex-col justify-between rounded-2xl border p-4 transition-all duration-150 hover:shadow-md"
                            style={{
                              borderColor: keyEntry.is_next
                                ? 'var(--color-primary)'
                                : 'var(--color-border-strong)',
                              background: 'var(--color-surface-elevated)',
                            }}
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                                      #{keyEntry.slot}
                                    </span>
                                    {keyEntry.is_next && (
                                      <span
                                        className="rounded px-1.5 py-0.5 text-xs font-semibold uppercase"
                                        style={{
                                          background: 'var(--color-primary-soft)',
                                          color: 'var(--color-primary)',
                                        }}
                                      >
                                        Next
                                      </span>
                                    )}
                                    <span
                                      className="rounded px-1.5 py-0.5 font-mono text-xs uppercase"
                                      style={{
                                        background: 'var(--color-canvas)',
                                        color: 'var(--color-muted)',
                                      }}
                                    >
                                      {keyEntry.source}
                                    </span>
                                  </div>
                                  <p
                                    className="mt-1 truncate text-sm font-semibold"
                                    style={{ color: 'var(--color-ink)' }}
                                    title={keyEntry.label}
                                  >
                                    {keyEntry.label}
                                  </p>
                                </div>
                                <span
                                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium"
                                  style={{
                                    borderColor: pill.border,
                                    background: pill.bg,
                                    color: pill.color,
                                  }}
                                >
                                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: pill.dot }} />
                                  {pill.label}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2">
                                <p className="font-mono text-xs" style={{ color: 'var(--color-ink-body)' }}>
                                  ••••{keyEntry.masked_suffix}
                                </p>
                                {probe && (
                                  <span
                                    className="rounded-full px-2 py-0.5 font-mono text-xs"
                                    style={{
                                      background: probe.ok
                                        ? 'var(--color-confirmed-soft)'
                                        : 'var(--color-danger-soft)',
                                      color: probe.ok
                                        ? 'var(--color-confirmed)'
                                        : 'var(--color-danger)',
                                    }}
                                  >
                                    {probe.ok ? `${probe.latency_ms}ms` : `${probe.status_code}`}
                                  </span>
                                )}
                              </div>

                              <div className="space-y-1.5">
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                  <div className="rounded-xl px-2.5 py-1.5" style={{ background: 'var(--color-canvas)' }}>
                                    <span className="block" style={{ color: 'var(--color-muted)' }}>
                                      Reqs
                                    </span>
                                    <span className="font-mono font-semibold tabular-nums" style={{ color: 'var(--color-ink)' }}>
                                      {keyEntry.total_requests}
                                      {successPct !== null ? ` (${successPct}%)` : ''}
                                    </span>
                                  </div>
                                  <div className="rounded-xl px-2.5 py-1.5" style={{ background: 'var(--color-canvas)' }}>
                                    <span className="block" style={{ color: 'var(--color-muted)' }}>
                                      429 / Avg
                                    </span>
                                    <span
                                      className="font-mono font-semibold tabular-nums"
                                      style={{
                                        color:
                                          keyEntry.rate_limit_hits > 0
                                            ? 'var(--color-danger)'
                                            : 'var(--color-ink)',
                                      }}
                                    >
                                      {keyEntry.rate_limit_hits}
                                      {keyEntry.avg_latency_ms > 0 ? ` · ${keyEntry.avg_latency_ms}ms` : ''}
                                    </span>
                                  </div>
                                </div>

                                {successPct !== null && (
                                  <div className="h-1 w-full overflow-hidden rounded-full" style={{ background: 'var(--color-canvas)' }}>
                                    <div
                                      className="h-full rounded-full transition-all duration-300"
                                      style={{
                                        width: `${successPct}%`,
                                        background:
                                          successPct >= 90
                                            ? 'var(--color-confirmed)'
                                            : successPct >= 60
                                              ? 'var(--color-unclear)'
                                              : 'var(--color-danger)',
                                      }}
                                    />
                                  </div>
                                )}
                              </div>

                              {(liveCooldownMs > 0 || keyEntry.last_error_reason) && (
                                <p className="truncate font-mono text-xs" style={{ color: 'var(--color-unclear)' }}>
                                  {liveCooldownMs > 0
                                    ? `Cooldown: ${formatCooldown(liveCooldownMs)}`
                                    : `Last: ${keyEntry.last_error_reason}`}
                                </p>
                              )}
                            </div>

                            <div
                              className="mt-4 flex flex-wrap items-center gap-1.5 border-t pt-3"
                              style={{ borderColor: 'var(--color-border)' }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setProbeResult(null);
                                  setModal({
                                    mode: 'replace',
                                    pool: poolSummary.policy.pool,
                                    poolLabel: poolSummary.policy.label,
                                    slot: keyEntry.slot,
                                    keyId: keyEntry.id,
                                    label: keyEntry.label,
                                    apiKey: '',
                                    replaceSlot: true,
                                    verifyBeforeSave: false,
                                  });
                                }}
                                className="rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/10"
                                style={{
                                  borderColor: 'var(--color-border-strong)',
                                  color: 'var(--color-primary)',
                                }}
                              >
                                Replace
                              </button>
                              <button
                                type="button"
                                disabled={isKeyBusy}
                                onClick={() => void executeKeyAction(keyEntry, 'test')}
                                className="rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
                                style={{
                                  borderColor: 'var(--color-border-strong)',
                                  color: 'var(--color-ink-body)',
                                }}
                              >
                                Test
                              </button>
                              {(keyEntry.status === 'cooling_down' ||
                                keyEntry.status === 'degraded') && (
                                <button
                                  type="button"
                                  disabled={isKeyBusy}
                                  onClick={() => void executeKeyAction(keyEntry, 'reset_cooldown')}
                                  className="rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
                                  style={{
                                    borderColor: 'var(--color-confirmed-border)',
                                    color: 'var(--color-confirmed)',
                                  }}
                                >
                                  Clear
                                </button>
                              )}
                              {keyEntry.source === 'cms' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isKeyBusy}
                                    onClick={() => void executeKeyAction(keyEntry, 'toggle')}
                                    aria-label={keyEntry.enabled ? 'Pause key' : 'Resume key'}
                                    className="rounded-lg border p-1.5 transition-colors hover:bg-white/10 disabled:opacity-50"
                                    style={{
                                      borderColor: 'var(--color-border-strong)',
                                      color: 'var(--color-muted)',
                                    }}
                                  >
                                    {keyEntry.enabled ? (
                                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                                    ) : (
                                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isKeyBusy}
                                    onClick={() => requestDeleteKey(keyEntry)}
                                    aria-label="Delete key"
                                    className="ml-auto rounded-lg border p-1.5 transition-colors hover:bg-red-500/15 disabled:opacity-50"
                                    style={{
                                      borderColor: 'var(--color-border-strong)',
                                      color: 'var(--color-danger)',
                                    }}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Corner Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
          aria-live="polite"
        >
          {toasts.map((t) => {
            const palette =
              t.tone === 'success'
                ? {
                    border: 'var(--color-confirmed-border)',
                    bg: 'var(--color-confirmed-soft)',
                    color: 'var(--color-confirmed)',
                    Icon: CheckCircle2,
                  }
                : t.tone === 'error'
                  ? {
                      border: 'var(--color-danger-border)',
                      bg: 'var(--color-danger-soft)',
                      color: 'var(--color-danger)',
                      Icon: AlertTriangle,
                    }
                  : t.tone === 'warning'
                    ? {
                        border: 'var(--color-unclear-border)',
                        bg: 'var(--color-unclear-soft)',
                        color: 'var(--color-unclear)',
                        Icon: AlertTriangle,
                      }
                    : {
                        border: 'var(--color-border-strong)',
                        bg: 'var(--color-surface-elevated)',
                        color: 'var(--color-primary)',
                        Icon: Info,
                      };
            const ToastIcon = palette.Icon;
            return (
              <div
                key={t.id}
                className="flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs shadow-xl backdrop-blur-md"
                style={{
                  borderColor: palette.border,
                  background: palette.bg,
                  color: palette.color,
                }}
              >
                <ToastIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1 leading-relaxed">{t.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Dismiss notification"
                  className="rounded p-0.5 hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <SingleKeyModal
          modal={modal}
          setModal={setModal}
          onClose={closeSingleModal}
          onSubmit={handleSaveKeyModal}
          onProbe={() => void handleProbeDraftKey()}
          probing={probing}
          saving={busyPool !== null}
          probeResult={probeResult}
        />
      )}

      {bulkModal && (
        <BulkPasteModal
          modal={bulkModal}
          setModal={setBulkModal}
          onClose={() => setBulkModal(null)}
          onSubmit={handleBulkSubmit}
          saving={busyPool !== null}
        />
      )}

      {confirmModal && (
        <ConfirmActionModal
          modal={confirmModal}
          onClose={() => setConfirmModal(null)}
        />
      )}
    </div>
  );
}
