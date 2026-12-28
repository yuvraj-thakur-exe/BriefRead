'use client';

import { useState } from 'react';
import { zipSync, strToU8 } from 'fflate';
import {
  FileCode2,
  Copy,
  Check,
  Download,
  Archive,
  ShieldAlert,
  ChevronDown,
  ChevronRight,
  Sparkles,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { apiUrl } from '@/lib/api-client';
import type { BriefResponse } from '@/lib/schemas/brief';
import type {
  BlueprintGateMode,
  BlueprintPreset,
  BlueprintPromptPack,
} from '@/lib/schemas/blueprint-prompt';
import { useAuthStore } from '@/store/auth-store';

interface AgentPromptViewProps {
  brief: BriefResponse;
  lockedBaseline: BriefResponse | null;
}

const PRESET_LABELS: Record<BlueprintPreset, string> = {
  tailored: 'Problem-Tailored Pack (Recommended)',
  universal: 'Universal Problem-Aware Agent',
  single_master: 'Single Master Prompt',
  multi_file_zip: 'Full 17-File Software Docs (.zip)',
};

export function AgentPromptView({ brief, lockedBaseline }: AgentPromptViewProps) {
  const { setRateLimitCooldown } = useAuthStore();

  const [preset, setPreset] = useState<BlueprintPreset>('tailored');
  const [gateMode, setGateMode] = useState<BlueprintGateMode>('allow_open_placeholders');
  const [projectTitle, setProjectTitle] = useState('');
  const [frontendStack, setFrontendStack] = useState('');
  const [backendStack, setBackendStack] = useState('');
  const [databaseStack, setDatabaseStack] = useState('');
  const [authStack, setAuthStack] = useState('');
  const [hostingStack, setHostingStack] = useState('');

  const [pack, setPack] = useState<BlueprintPromptPack | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockingDecisions, setBlockingDecisions] = useState<string[]>([]);
  const [expandedFile, setExpandedFile] = useState<string | null>('README.md');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setBlockingDecisions([]);
    try {
      const res = await fetch(apiUrl('/api/ai/generate-prompt'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief,
          locked_baseline: lockedBaseline,
          preset,
          gate_mode: gateMode,
          ...(projectTitle.trim() ? { project_title: projectTitle.trim() } : {}),
          stack: {
            ...(frontendStack.trim() ? { frontend: frontendStack.trim() } : {}),
            ...(backendStack.trim() ? { backend: backendStack.trim() } : {}),
            ...(databaseStack.trim() ? { database: databaseStack.trim() } : {}),
            ...(authStack.trim() ? { auth: authStack.trim() } : {}),
            ...(hostingStack.trim() ? { hosting: hostingStack.trim() } : {}),
          },
          prefer_ai: true,
        }),
      });

      const retryAfterHeader = Number(res.headers.get('retry-after'));
      const json = (await res.json().catch(() => ({}))) as BlueprintPromptPack & {
        error?: { code?: string; message?: string; retry_after_seconds?: number };
        details?: { open_decisions?: string[] };
      };

      if (res.status === 429) {
        const seconds =
          json.error?.retry_after_seconds ??
          (Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : 30);
        setRateLimitCooldown(seconds);
        setError(json.error?.message ?? `Rate limit exceeded. Retry in ${seconds}s.`);
        return;
      }

      if (!res.ok) {
        setError(json.error?.message ?? 'Could not compile IDE Agent Blueprint.');
        if (Array.isArray(json.details?.open_decisions)) {
          setBlockingDecisions(json.details.open_decisions);
        }
        return;
      }

      setPack(json);
      setExpandedFile(json.sections[0]?.filename ?? '01-AGENT-CONTRACT.md');
    } catch {
      setError('Network error calling /api/ai/generate-prompt.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadMasterMd = () => {
    if (!pack) return;
    const blob = new Blob([pack.master_prompt_markdown], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MASTER_IDE_PROMPT-${pack.request_id}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = () => {
    if (!pack) return;
    const rootDocs = new Set([
      'README.md',
      'MEMORY.md',
      'AGENTS.md',
      'DECISIONS.md',
      'TASKS.md',
      'TESTING.md',
    ]);
    const files: Record<string, Uint8Array> = {
      'MASTER_IDE_PROMPT.md': strToU8(pack.master_prompt_markdown),
      '.env.example': strToU8(
        [
          '# Placeholder environment template — never commit real secrets or API keys',
          'APP_ENV=development',
          'PORT=3000',
          '# Populate provider/database credentials chosen in DECISIONS.md',
          '# DATABASE_URL=',
          '# AI_API_KEY=',
          '# AUTH_SECRET=',
          '',
        ].join('\n')
      ),
    };
    for (const sec of pack.sections) {
      const targetPath = rootDocs.has(sec.filename) ? sec.filename : `docs/${sec.filename}`;
      files[targetPath] = strToU8(sec.content);
    }

    const zipped = zipSync(files, { level: 0 });
    const copy = new Uint8Array(zipped.byteLength);
    copy.set(zipped);
    const blob = new Blob([copy.buffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `briefready-ide-blueprint-${pack.request_id}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const activeConfirmedCount = brief.confirmed_items.filter((i) => !i.dismissed && i.verified).length;
  const openDecisionCount =
    brief.missing_decisions.filter((m) => !m.dismissed && !m.resolved_value?.trim()).length +
    brief.unclear_items.filter((u) => !u.dismissed).length;

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileCode2 className="h-5 w-5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
              IDE Agent Pre-Requirement Blueprint
            </h1>
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
            Compile verified scope into a formal 17-file repository starter pack — including README.md, MEMORY.md, AGENTS.md, DECISIONS.md, TASKS.md, TESTING.md, .env.example, and 11 architecture specs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
          style={{ background: 'var(--color-primary-solid)' }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {loading ? 'Compiling 17-File Blueprint...' : pack ? 'Regenerate Blueprint Pack' : 'Generate IDE Blueprint Pack'}
        </button>
      </div>

      {/* Live Provenance Summary Strip */}
      <div
        className="grid grid-cols-2 gap-3 rounded-2xl border p-4 sm:grid-cols-4"
        style={{ borderColor: 'var(--color-border)', background: '#1f1f1f' }}
      >
        <div>
          <span className="block text-[11px]" style={{ color: 'var(--color-muted)' }}>
            Verified Scope Items
          </span>
          <span className="text-lg font-semibold tabular-nums" style={{ color: 'var(--color-confirmed)' }}>
            {pack ? pack.verified_requirement_count : activeConfirmedCount}
          </span>
        </div>
        <div>
          <span className="block text-[11px]" style={{ color: 'var(--color-muted)' }}>
            Open Decisions Tagged
          </span>
          <span className="text-lg font-semibold tabular-nums" style={{ color: 'var(--color-unclear)' }}>
            {pack ? pack.open_decision_count : openDecisionCount}
          </span>
        </div>
        <div>
          <span className="block text-[11px]" style={{ color: 'var(--color-muted)' }}>
            Baseline Status
          </span>
          <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
            {lockedBaseline && <Lock className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />}
            {lockedBaseline ? `Locked (${lockedBaseline.request_id})` : 'Draft (Unlocked)'}
          </span>
        </div>
        <div>
          <span className="block text-[11px]" style={{ color: 'var(--color-muted)' }}>
            Compiler / Verdict
          </span>
          <span className="mt-0.5 block font-mono text-xs" style={{ color: 'var(--color-ink)' }}>
            {pack
              ? `${pack.gate_verdict.toUpperCase()} · ${pack.provider_metadata.model}`
              : 'Ready to compile'}
          </span>
        </div>
      </div>

      {/* Configuration Card */}
      <section className="br-card space-y-4 p-5" aria-label="Blueprint configuration">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="bp-title" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
              Project / Blueprint Title (optional)
            </label>
            <input
              id="bp-title"
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="e.g., Client Commerce Portal"
              className="w-full rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: '#333333', background: '#282828', color: '#fcfcfc' }}
            />
          </div>

          <div>
            <label htmlFor="bp-preset" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
              Target Format Preset
            </label>
            <select
              id="bp-preset"
              value={preset}
              onChange={(e) => setPreset(e.target.value as BlueprintPreset)}
              className="w-full rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: '#333333', background: '#282828', color: '#fcfcfc' }}
            >
              {Object.entries(PRESET_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bp-gate" className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-ink)' }}>
              Zero-Assumption Decision Gate
            </label>
            <select
              id="bp-gate"
              value={gateMode}
              onChange={(e) => setGateMode(e.target.value as BlueprintGateMode)}
              className="w-full rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: '#333333', background: '#282828', color: '#fcfcfc' }}
            >
              <option value="allow_open_placeholders">Tag Unresolved as [OPEN DECISION]</option>
              <option value="strict">Strict Gate (Require Confirmed Scope)</option>
            </select>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
            Optional Stack Overrides (leave blank to preserve <span className="font-mono">[OPEN DECISION — ASK BEFORE CODING]</span>)
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
            <input
              type="text"
              value={frontendStack}
              onChange={(e) => setFrontendStack(e.target.value)}
              placeholder="Frontend (e.g., Next.js)"
              aria-label="Frontend stack override"
              className="rounded-xl border px-3 py-1.5 text-xs"
              style={{ borderColor: '#333333', background: '#191919', color: '#fcfcfc' }}
            />
            <input
              type="text"
              value={backendStack}
              onChange={(e) => setBackendStack(e.target.value)}
              placeholder="Backend (e.g., Node API)"
              aria-label="Backend stack override"
              className="rounded-xl border px-3 py-1.5 text-xs"
              style={{ borderColor: '#333333', background: '#191919', color: '#fcfcfc' }}
            />
            <input
              type="text"
              value={databaseStack}
              onChange={(e) => setDatabaseStack(e.target.value)}
              placeholder="Database (e.g., Postgres)"
              aria-label="Database stack override"
              className="rounded-xl border px-3 py-1.5 text-xs"
              style={{ borderColor: '#333333', background: '#191919', color: '#fcfcfc' }}
            />
            <input
              type="text"
              value={authStack}
              onChange={(e) => setAuthStack(e.target.value)}
              placeholder="Auth (e.g., Firebase)"
              aria-label="Auth stack override"
              className="rounded-xl border px-3 py-1.5 text-xs"
              style={{ borderColor: '#333333', background: '#191919', color: '#fcfcfc' }}
            />
            <input
              type="text"
              value={hostingStack}
              onChange={(e) => setHostingStack(e.target.value)}
              placeholder="Hosting (e.g., Vercel)"
              aria-label="Hosting stack override"
              className="rounded-xl border px-3 py-1.5 text-xs"
              style={{ borderColor: '#333333', background: '#191919', color: '#fcfcfc' }}
            />
          </div>
        </div>
      </section>

      {error && (
        <div
          className="space-y-2 rounded-xl border p-4 text-xs"
          style={{
            borderColor: 'var(--color-danger-border)',
            background: 'var(--color-danger-soft)',
            color: 'var(--color-danger)',
          }}
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {blockingDecisions.length > 0 && (
            <ul className="list-disc pl-6 text-[11px]" style={{ color: 'var(--color-ink-body)' }}>
              {blockingDecisions.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {pack && (
        <div className="space-y-4">
          {/* Primary Export Bar */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
            style={{ borderColor: 'var(--color-border-strong)', background: '#1f1f1f' }}
          >
            <div className="space-y-0.5 text-xs">
              <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                17-File Blueprint Pack Ready ({pack.generation_mode === 'ai' ? 'AI Compiled' : 'Deterministic Compiler'})
              </p>
              <p className="font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
                Request: {pack.request_id} · {pack.provider_metadata.model} · {pack.provider_metadata.duration_ms}ms
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyText('master', pack.master_prompt_markdown)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110"
                style={{ background: 'var(--color-primary-solid)' }}
              >
                {copiedKey === 'master' ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied Master Prompt
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Full Master Prompt
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadMasterMd}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors hover:bg-white/5"
                style={{
                  borderColor: 'var(--color-border-strong)',
                  background: '#282828',
                  color: 'var(--color-ink)',
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                MASTER_IDE_PROMPT.md
              </button>

              <button
                type="button"
                onClick={handleDownloadZip}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#141416] transition-colors hover:brightness-95"
                style={{ background: '#f1f3f5' }}
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                Download Starter Pack (.zip)
              </button>
            </div>
          </div>

          {pack.open_decision_count > 0 && (
            <div
              className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
              style={{
                borderColor: 'var(--color-unclear-border)',
                background: 'var(--color-unclear-soft)',
                color: 'var(--color-ink-body)',
              }}
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
              <span>
                {pack.open_decision_count} unresolved decisions remain tagged with{' '}
                <code className="font-mono text-[#fcfcfc]">[OPEN DECISION — ASK BEFORE CODING]</code>{' '}
                so your IDE coding agent will not invent unconfirmed scope.
              </span>
            </div>
          )}

          {/* 17-File Starter Pack Interactive Accordion */}
          <div className="space-y-2">
            {pack.sections.map((section) => {
              const isOpen = expandedFile === section.filename;
              return (
                <article
                  key={section.filename}
                  className="rounded-xl border"
                  style={{ borderColor: '#2a2a2a', background: '#1f1f1f' }}
                >
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setExpandedFile(isOpen ? null : section.filename)}
                      aria-expanded={isOpen}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[#8c8c8c]" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#8c8c8c]" aria-hidden="true" />
                      )}
                      <span className="shrink-0 font-mono text-xs" style={{ color: 'var(--color-primary)' }}>
                        {section.filename}
                      </span>
                      <span className="truncate text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                        {section.title}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyText(section.filename, section.content)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] hover:bg-white/5"
                      style={{ borderColor: '#363636', color: 'var(--color-ink-body)' }}
                    >
                      {copiedKey === section.filename ? (
                        <>
                          <Check className="h-3 w-3" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Copy file
                        </>
                      )}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="border-t px-4 py-3" style={{ borderColor: '#2a2a2a' }}>
                      <p className="mb-2 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                        {section.summary}
                      </p>
                      <pre
                        className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border p-3.5 font-mono text-xs leading-relaxed"
                        style={{
                          borderColor: '#2a2a2a',
                          background: '#191919',
                          color: 'var(--color-ink-body)',
                        }}
                      >
                        {section.content}
                      </pre>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
