'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { WorkflowHeader } from '@/components/decision-gate/WorkflowHeader';
import {
  buildPreGenerationValidationReport,
  computeDecisionCompletionPct,
} from '@/lib/domain/decision-builder';
import { PROMPT_MODE_META, type PromptMode } from '@/lib/schemas/decision-workflow';
import { useAuthStore } from '@/store/auth-store';
import { useBriefStore } from '@/store/brief-store';
import { useDecisionWorkflowStore } from '@/store/decision-workflow-store';

export function PromptGenerateClient({ briefId }: { briefId: string }) {
  const router = useRouter();
  const storeBrief = useBriefStore((s) => s.brief);
  const workspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const {
    statesByBriefId,
    briefCacheById,
    isGenerating,
    generationStage,
    generationError,
    loadWorkflow,
    generatePrompt,
    clearErrors,
  } = useDecisionWorkflowStore();

  const brief = briefCacheById[briefId] ?? storeBrief;
  const state = statesByBriefId[briefId] ?? null;

  const [mode, setMode] = useState<PromptMode>('complete_development');
  const [provider, setProvider] = useState<'auto' | 'gemini' | 'openrouter' | 'groq'>('auto');
  const [allowFallback, setAllowFallback] = useState(false);
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [frontend, setFrontend] = useState('');
  const [backend, setBackend] = useState('');
  const [database, setDatabase] = useState('');
  const [auth, setAuth] = useState('');
  const [hosting, setHosting] = useState('');

  useEffect(() => {
    if (!state) {
      void loadWorkflow(briefId, workspaceId);
    }
  }, [briefId, workspaceId, state, loadWorkflow]);

  const validationReport = useMemo(() => {
    if (!brief || !state) return [];
    return buildPreGenerationValidationReport(brief, state);
  }, [brief, state]);

  const completionPct = computeDecisionCompletionPct(state?.decisions ?? []);
  const approvedReqs = (state?.approvals ?? []).filter((a) => a.status === 'approved').length;
  const unresolvedReqs = (state?.approvals ?? []).filter((a) => a.status === 'unresolved').length;
  const rejectedReqs = (state?.approvals ?? []).filter((a) => a.status === 'rejected').length;
  const deferredReqs = (state?.approvals ?? []).filter((a) => a.status === 'deferred').length;
  const approvedDecs = (state?.decisions ?? []).filter(
    (d) => d.status === 'answered' || d.status === 'approved'
  ).length;

  const handleGenerate = async () => {
    if (!brief) return;
    clearErrors();
    const version = await generatePrompt({
      briefId,
      brief,
      mode,
      additionalInstructions,
      technicalPreferences: {
        ...(frontend.trim() ? { frontend: frontend.trim() } : {}),
        ...(backend.trim() ? { backend: backend.trim() } : {}),
        ...(database.trim() ? { database: database.trim() } : {}),
        ...(auth.trim() ? { auth: auth.trim() } : {}),
        ...(hosting.trim() ? { hosting: hosting.trim() } : {}),
      },
      preferredProvider: provider === 'auto' ? undefined : provider,
      allowCloudFallback: allowFallback,
      workspaceId,
    });
    if (version) {
      router.push(`/briefs/${encodeURIComponent(briefId)}/prompt`);
    }
  };

  if (!brief) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--color-canvas)' }}>
        <WorkflowHeader briefId={briefId} currentStep="generate" />
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <div className="br-card space-y-4 p-8">
            <AlertTriangle className="mx-auto h-8 w-8" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
            <h1 className="text-lg font-semibold" style={{ color: 'var(--color-ink)' }}>
              Brief Context Missing
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              Return to the Analysis Workspace to load or re-analyze the original request before invoking LLM prompt generation.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-full px-4 py-2 text-xs font-semibold text-white"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              Return to Analysis Workspace
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-canvas)' }}>
      <WorkflowHeader
        briefId={briefId}
        projectName={state?.project_name}
        currentStep="generate"
        decisionCompletionPct={completionPct}
        hasOutdatedPrompt={Boolean(state?.prompt_versions.some((v) => v.is_outdated))}
      />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        <div className="br-card space-y-4 p-6">
          <div>
            <h1 className="text-xl font-semibold" style={{ color: 'var(--color-ink)' }}>
              Generate Development Prompt
            </h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
              Combines the immutable original request, verified evidence, human decisions, constraints, and technical preferences into a validated 30-section implementation prompt.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
            <Stat label="Approved Req" value={approvedReqs} color="var(--color-confirmed)" />
            <Stat label="Unresolved Req" value={unresolvedReqs} color="var(--color-unclear)" />
            <Stat label="Rejected Req" value={rejectedReqs} color="var(--color-missing)" />
            <Stat label="Deferred Req" value={deferredReqs} color="#93c5fd" />
            <Stat label="Approved Dec" value={approvedDecs} color="var(--color-confirmed)" />
            <Stat label="User-Added" value={state?.user_added_requirements.length ?? 0} color="var(--color-primary)" />
          </div>
        </div>

        {/* Pre-Generation Validation Report */}
        <section className="br-card space-y-3 p-5" aria-labelledby="validation-report-heading">
          <h2 id="validation-report-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Pre-Generation Validation Report
          </h2>
          {validationReport.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Open the Decision Gate first to initialize decision checks.
            </p>
          ) : (
            <ul className="space-y-2">
              {validationReport.map((item) => {
                const Icon =
                  item.status === 'confirmed'
                    ? CheckCircle2
                    : item.status === 'deferred'
                      ? Clock
                      : item.status === 'rejected'
                        ? XCircle
                        : AlertTriangle;
                const color =
                  item.status === 'confirmed'
                    ? 'var(--color-confirmed)'
                    : item.status === 'deferred'
                      ? '#93c5fd'
                      : item.status === 'rejected'
                        ? 'var(--color-missing)'
                        : 'var(--color-unclear)';
                return (
                  <li
                    key={item.key}
                    className="flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs"
                    style={{ borderColor: 'var(--color-border)', background: '#1d1d1d' }}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color }} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-medium" style={{ color: 'var(--color-ink)' }}>{item.label}</p>
                      <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>{item.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Prompt Mode Selection */}
        <section className="br-card space-y-4 p-5">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Prompt Generation Mode
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(Object.keys(PROMPT_MODE_META) as PromptMode[]).map((modeKey) => {
              const meta = PROMPT_MODE_META[modeKey];
              const selected = mode === modeKey;
              return (
                <label
                  key={modeKey}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors hover:bg-white/5"
                  style={{
                    borderColor: selected ? 'var(--color-primary)' : 'var(--color-border)',
                    background: selected ? 'rgba(138, 180, 248, 0.08)' : '#1d1d1d',
                  }}
                >
                  <input
                    type="radio"
                    name="prompt-mode"
                    checked={selected}
                    onChange={() => setMode(modeKey)}
                    className="mt-1 accent-[#8ab4f8]"
                  />
                  <span>
                    <span className="block text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                      {meta.label}
                    </span>
                    <span className="mt-0.5 block text-[11px]" style={{ color: 'var(--color-muted)' }}>
                      {meta.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        {/* Provider & Technical Preferences */}
        <section className="br-card space-y-4 p-5">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            LLM Provider &amp; Technical Preferences
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="gen-provider" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
                AI Provider
              </label>
              <select
                id="gen-provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value as 'auto' | 'gemini' | 'openrouter' | 'groq')}
                className="w-full rounded-lg border px-3 py-2 text-xs"
                style={{ borderColor: 'var(--color-border-strong)', background: '#1d1d1d', color: 'var(--color-ink)' }}
              >
                <option value="auto">Auto (Configured server default)</option>
                <option value="gemini">Gemini</option>
                <option value="openrouter">OpenRouter</option>
                <option value="groq">Groq</option>
              </select>
            </div>
            <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs" style={{ color: 'var(--color-muted)' }}>
              <input
                type="checkbox"
                checked={allowFallback}
                onChange={(e) => setAllowFallback(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#8ab4f8]"
              />
              Allow cross-provider fallback if configured on server
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
            <TechInput id="tech-fe" label="Frontend" value={frontend} onChange={setFrontend} placeholder="e.g. Next.js 16" />
            <TechInput id="tech-be" label="Backend" value={backend} onChange={setBackend} placeholder="e.g. Node / REST" />
            <TechInput id="tech-db" label="Database" value={database} onChange={setDatabase} placeholder="e.g. PostgreSQL" />
            <TechInput id="tech-auth" label="Auth" value={auth} onChange={setAuth} placeholder="e.g. Firebase / OAuth" />
            <TechInput id="tech-host" label="Hosting" value={hosting} onChange={setHosting} placeholder="e.g. Vercel / AWS" />
          </div>

          <div>
            <label htmlFor="additional-instructions" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
              Additional instructions (optional)
            </label>
            <textarea
              id="additional-instructions"
              rows={3}
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
              placeholder="Add any extra coding standards, regulatory constraints, or rollout priorities..."
              className="w-full rounded-lg border px-3 py-2 text-xs"
              style={{ borderColor: 'var(--color-border-strong)', background: '#1d1d1d', color: 'var(--color-ink)' }}
            />
          </div>
        </section>

        {generationError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs"
            style={{
              borderColor: 'var(--color-missing-border)',
              background: 'var(--color-missing-soft)',
              color: 'var(--color-missing)',
            }}
          >
            <span>{generationError}</span>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              className="rounded-full border px-3 py-1 font-semibold hover:bg-white/10"
              style={{ borderColor: 'var(--color-missing-border)' }}
            >
              Retry Generation
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pb-8">
          <Link
            href={`/briefs/${encodeURIComponent(briefId)}/decisions`}
            className="rounded-full border px-4 py-2 text-xs font-medium hover:bg-white/5"
            style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
          >
            Back to Decisions
          </Link>

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold tracking-wide text-white transition-colors hover:brightness-110 disabled:opacity-60"
            style={{ background: 'var(--color-primary-solid)' }}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {generationStage ?? 'Generating prompt...'}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                GENERATE PROMPT
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl border p-3" style={{ borderColor: 'var(--color-border)', background: '#1f1f1f' }}>
      <span className="block text-[10px]" style={{ color: 'var(--color-muted)' }}>{label}</span>
      <span className="text-lg font-semibold tabular-nums" style={{ color }}>{value}</span>
    </div>
  );
}

function TechInput({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[11px] font-medium" style={{ color: 'var(--color-muted)' }}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
        style={{ borderColor: 'var(--color-border-strong)', background: '#1d1d1d', color: 'var(--color-ink)' }}
      />
    </div>
  );
}
