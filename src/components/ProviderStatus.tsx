'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, AlertCircle, RefreshCw } from 'lucide-react';
import { apiUrl } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth-store';

interface HealthSnapshot {
  status: string;
  configured_provider: 'gemini' | 'groq' | 'openrouter';
  features: {
    extract: boolean;
    studio: boolean;
    fallback_allowed: boolean;
  };
  persistence?: {
    supabase_configured: boolean;
    mongodb_configured: boolean;
  };
  providers: {
    gemini: { configured: boolean; model: string | null; decision_model?: string | null };
    openrouter: { configured: boolean; model: string | null };
    groq: { configured: boolean; model: string | null };
  };
}

interface ProviderStatusProps {
  compact?: boolean;
}

export function ProviderStatus({ compact = false }: ProviderStatusProps) {
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHealth = async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/health'), { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as HealthSnapshot;
        setHealth(data);
        if (data.persistence) {
          useAuthStore
            .getState()
            .setPersistenceConfigured(Boolean(data.persistence.mongodb_configured));
        }
      } else {
        setHealth(null);
      }
    } catch {
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/health'), { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<HealthSnapshot>) : null))
      .then((data) => {
        if (active) {
          setHealth(data);
          if (data?.persistence) {
            useAuthStore
              .getState()
              .setPersistenceConfigured(Boolean(data.persistence.mongodb_configured));
          }
        }
      })
      .catch(() => {
        if (active) setHealth(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
        style={{
          borderColor: 'var(--color-border)',
          color: 'var(--color-muted)',
          background: 'var(--color-surface)',
        }}
      >
        <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        {!compact && <span>Checking</span>}
      </span>
    );
  }

  if (!health) {
    return (
      <button
        type="button"
        onClick={() => void loadHealth()}
        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
        style={{
          borderColor: 'var(--color-danger-border)',
          color: 'var(--color-danger)',
          background: 'var(--color-danger-soft)',
        }}
        title="Click to re-check provider status"
      >
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {!compact && <span>Offline</span>}
      </button>
    );
  }

  const provider = health.configured_provider;
  const info = health.providers[provider];
  const label =
    provider === 'gemini'
      ? 'Gemini'
      : provider === 'openrouter'
        ? 'OpenRouter'
        : 'Groq';

  const statusText = info.configured
    ? `${label}${
        provider === 'gemini' && health.providers.gemini.decision_model
          ? ' + Decision 2'
          : ''
      }`
    : `${label}: key not set`;

  const fullTitle = info.configured
    ? `${label}: ${info.model}${
        provider === 'gemini' && health.providers.gemini.decision_model
          ? ` + ${health.providers.gemini.decision_model}`
          : ''
      } — Click to refresh status`
    : `${statusText} — Click to refresh status`;

  return (
    <button
      type="button"
      onClick={() => void loadHealth()}
      className={`inline-flex items-center gap-1.5 rounded-full border text-xs font-medium transition-colors hover:brightness-110 ${
        compact ? 'justify-center p-2' : 'w-full px-3 py-1.5'
      }`}
      style={{
        borderColor: info.configured ? 'var(--color-confirmed-border)' : 'var(--color-unclear-border)',
        color: info.configured ? 'var(--color-confirmed)' : 'var(--color-unclear)',
        background: info.configured ? 'var(--color-confirmed-soft)' : 'var(--color-unclear-soft)',
      }}
      title={fullTitle}
    >
      {info.configured ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      {!compact && <span className="truncate text-left">{statusText}</span>}
    </button>
  );
}
