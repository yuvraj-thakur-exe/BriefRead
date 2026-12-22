'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  GitCompare,
  Loader2,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { WorkflowHeader } from '@/components/decision-gate/WorkflowHeader';
import { computeDecisionCompletionPct } from '@/lib/domain/decision-builder';
import {
  PROMPT_MODE_META,
  type GeneratedPromptSection,
} from '@/lib/schemas/decision-workflow';
import { useAuthStore } from '@/store/auth-store';
import { useBriefStore } from '@/store/brief-store';
import { useDecisionWorkflowStore } from '@/store/decision-workflow-store';

export function PromptResultClient({ briefId }: { briefId: string }) {
  const brief = useBriefStore((s) => s.brief);
  const workspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const {
    statesByBriefId,
    isGenerating,
    generationStage,
    generationError,
    saveStatus,
    saveError,
    loadWorkflow,
    generatePrompt,
    savePromptEdits,
  } = useDecisionWorkflowStore();

  const state = statesByBriefId[briefId] ?? null;
  const versions = useMemo(() => state?.prompt_versions ?? [], [state]);

  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [compareVersionId, setCompareVersionId] = useState<string | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string>('project_overview');
  const [viewAll, setViewAll] = useState(false);
  const [draftSectionsByVersion, setDraftSectionsByVersion] = useState<
    Record<string, GeneratedPromptSection[]>
  >({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!state) {
      void loadWorkflow(briefId, workspaceId);
    }
  }, [briefId, workspaceId, state, loadWorkflow]);

  const selectedVersion = useMemo(() => {
    if (versions.length === 0) return null;
    if (selectedVersionId) {
      return versions.find((v) => v.id === selectedVersionId) ?? versions[0]!;
    }
    return versions[0]!;
  }, [versions, selectedVersionId]);

  const compareVersion = useMemo(() => {
    if (!compareVersionId) return versions[1] ?? null;
    return versions.find((v) => v.id === compareVersionId) ?? null;
  }, [versions, compareVersionId]);

  const editableSections = useMemo(
    () =>
      selectedVersion
        ? draftSectionsByVersion[selectedVersion.id] ?? selectedVersion.sections
        : [],
    [selectedVersion, draftSectionsByVersion]
  );
  const dirty = Boolean(selectedVersion && draftSectionsByVersion[selectedVersion.id]);

  const activeSection = useMemo(
    () => editableSections.find((s) => s.id === activeSectionId) ?? editableSections[0] ?? null,
    [editableSections, activeSectionId]
  );

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleDownloadMd = () => {
    if (!selectedVersion) return;
    const blob = new Blob([selectedVersion.full_markdown], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `briefready-prompt-v${selectedVersion.version_number}-${briefId}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSectionEdit = (sectionId: string, content: string) => {
    if (!selectedVersion) return;
    const base = draftSectionsByVersion[selectedVersion.id] ?? selectedVersion.sections;
    setDraftSectionsByVersion((prev) => ({
      ...prev,
      [selectedVersion.id]: base.map((s) => (s.id === sectionId ? { ...s, content } : s)),
    }));
  };

  const handleSaveEdits = async () => {
    if (!selectedVersion) return;
    const updated = await savePromptEdits(
      briefId,
      selectedVersion.id,
      editableSections,
      workspaceId
    );
    if (updated) {
      setDraftSectionsByVersion((prev) => {
        const next = { ...prev };
        delete next[selectedVersion.id];
        return next;
      });
    }
  };

  const handleRegenerateAll = async () => {
    if (!brief || !selectedVersion) return;
    const next = await generatePrompt({
      briefId,
      brief,
      mode: selectedVersion.mode,
      additionalInstructions: selectedVersion.additional_instructions,
      workspaceId,
    });
    if (next) setSelectedVersionId(next.id);
  };

  const handleRegenerateSection = async (sectionId: string) => {
    if (!brief || !selectedVersion) return;
    const next = await generatePrompt({
      briefId,
      brief,
      mode: selectedVersion.mode,
      additionalInstructions: selectedVersion.additional_instructions,
      targetSectionId: sectionId,
      baseVersionId: selectedVersion.id,
      workspaceId,
    });
    if (next) setSelectedVersionId(next.id);
  };

  const completionPct = computeDecisionCompletionPct(state?.decisions ?? []);

  if (!selectedVersion) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--color-canvas)' }}>
        <WorkflowHeader
          briefId={briefId}
          projectName={state?.project_name}
          currentStep="prompt"
          decisionCompletionPct={completionPct}
        />
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <div className="br-card space-y-4 p-8">
            <Sparkles className="mx-auto h-8 w-8" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            <h1 className="text-lg font-semibold" style={{ color: 'var(--color-ink)' }}>
              No Prompt Versions Generated Yet
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              Run the LLM Prompt Generator to compile your approved decisions and verified evidence into a 30-section development blueprint.
            </p>
            <Link
              href={`/briefs/${encodeURIComponent(briefId)}/generate`}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Open Prompt Generator
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const valStatus = selectedVersion.validation_result.status;
  const valColor =
    valStatus === 'passed'
      ? 'var(--color-confirmed)'
      : valStatus === 'warning'
        ? 'var(--color-unclear)'
        : 'var(--color-missing)';

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-canvas)' }}>
      <WorkflowHeader
        briefId={briefId}
        projectName={state?.project_name}
        currentStep="prompt"
        saveStatus={saveStatus}
        saveError={saveError}
        decisionCompletionPct={completionPct}
        hasOutdatedPrompt={selectedVersion.is_outdated}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {selectedVersion.is_outdated && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs no-print"
            style={{
              borderColor: 'var(--color-unclear-border)',
              background: 'var(--color-unclear-soft)',
              color: 'var(--color-unclear)',
            }}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Prompt Outdated:</strong>{' '}
                {selectedVersion.outdated_reason ?? 'Decisions or requirements changed after this version was generated.'}
              </span>
            </div>
            <Link
              href={`/briefs/${encodeURIComponent(briefId)}/generate`}
              className="rounded-full px-3 py-1.5 font-semibold text-white"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              Generate New Version
            </Link>
          </div>
        )}

        {generationError && (
          <div
            role="alert"
            className="rounded-2xl border p-3 text-xs no-print"
            style={{
              borderColor: 'var(--color-missing-border)',
              background: 'var(--color-missing-soft)',
              color: 'var(--color-missing)',
            }}
          >
            {generationError}
          </div>
        )}

        {/* Action Toolbar */}
        <section className="br-card flex flex-wrap items-center justify-between gap-3 p-4 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="ver-select" className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Version:
            </label>
            <select
              id="ver-select"
              value={selectedVersion.id}
              onChange={(e) => setSelectedVersionId(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-mono"
              style={{ borderColor: 'var(--color-border-strong)', background: '#1d1d1d', color: 'var(--color-ink)' }}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.version_number} · {v.provider}/{v.model}
                  {v.is_outdated ? ' (outdated)' : ''}
                </option>
              ))}
            </select>

            {versions.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowCompare((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/5"
                style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
              >
                <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                {showCompare ? 'Hide Compare' : 'Compare Versions'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setViewAll((v) => !v)}
              className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/5"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
            >
              {viewAll ? 'Single Section View' : 'View Complete Prompt'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dirty && (
              <button
                type="button"
                onClick={() => void handleSaveEdits()}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                style={{ background: 'var(--color-confirmed-solid, #15803d)' }}
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Edits
              </button>
            )}
            <button
              type="button"
              disabled={isGenerating || !brief}
              onClick={() => void handleRegenerateAll()}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/5 disabled:opacity-50"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
            >
              {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              {isGenerating ? generationStage ?? 'Regenerating...' : 'Regenerate Prompt'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopy('all', selectedVersion.full_markdown)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/5"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
            >
              {copiedKey === 'all' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              {copiedKey === 'all' ? 'Copied!' : 'Copy Prompt'}
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/5"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download .md
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#131314]"
              style={{ background: '#e8eaed' }}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Export PDF
            </button>
          </div>
        </section>

        {/* Metadata Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          <Meta label="Mode" value={PROMPT_MODE_META[selectedVersion.mode].label} />
          <Meta label="Provider / Model" value={`${selectedVersion.provider} / ${selectedVersion.model}`} />
          <Meta label="Version" value={`v${selectedVersion.version_number}${selectedVersion.edited_by_human ? ' (edited)' : ''}`} />
          <Meta label="Input / Decision Rev" value={`r${selectedVersion.input_revision} / d${selectedVersion.decision_revision}`} />
          <Meta label="Validation" value={`${valStatus.toUpperCase()} (${selectedVersion.validation_result.score_pct}%)`} color={valColor} />
          <Meta label="Generated" value={new Date(selectedVersion.generation_timestamp).toLocaleString()} />
        </section>

        {/* Version Comparison Drawer */}
        {showCompare && compareVersion && (
          <section className="br-card space-y-3 p-5 no-print">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                Compare v{selectedVersion.version_number} vs v{compareVersion.version_number}
              </h2>
              <select
                value={compareVersion.id}
                onChange={(e) => setCompareVersionId(e.target.value)}
                className="rounded-lg border px-2 py-1 text-xs font-mono"
                style={{ borderColor: 'var(--color-border-strong)', background: '#1d1d1d', color: 'var(--color-ink)' }}
              >
                {versions
                  .filter((v) => v.id !== selectedVersion.id)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.version_number} (decision rev {v.decision_revision})
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1 font-mono text-[11px]" style={{ color: 'var(--color-muted)' }}>
                  v{compareVersion.version_number} · Decision rev {compareVersion.decision_revision}
                </p>
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border p-3 font-mono text-[11px]" style={{ borderColor: 'var(--color-border)', background: '#191919', color: 'var(--color-muted)' }}>
                  {compareVersion.full_markdown}
                </pre>
              </div>
              <div>
                <p className="mb-1 font-mono text-[11px]" style={{ color: 'var(--color-ink)' }}>
                  v{selectedVersion.version_number} · Decision rev {selectedVersion.decision_revision}
                </p>
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border p-3 font-mono text-[11px]" style={{ borderColor: 'var(--color-primary)', background: '#191919', color: 'var(--color-ink)' }}>
                  {selectedVersion.full_markdown}
                </pre>
              </div>
            </div>
          </section>
        )}

        {/* Main Editor Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* TOC Sidebar */}
          <aside className="lg:col-span-3 no-print">
            <div className="br-card max-h-[70vh] overflow-y-auto p-3">
              <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--color-muted)' }}>
                30 Sections
              </p>
              <ul className="space-y-0.5">
                {editableSections.map((sec) => {
                  const active = !viewAll && activeSection?.id === sec.id;
                  return (
                    <li key={sec.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setViewAll(false);
                          setActiveSectionId(sec.id);
                        }}
                        className="w-full rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors hover:bg-white/5"
                        style={{
                          background: active ? '#2d2d2d' : 'transparent',
                          color: active ? 'var(--color-ink)' : 'var(--color-muted)',
                        }}
                      >
                        <span className="font-mono text-[10px] opacity-70">{sec.index}.</span>{' '}
                        {sec.title}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>

          {/* Content Area */}
          <div className="space-y-5 lg:col-span-9">
            {viewAll ? (
              <section className="br-card space-y-6 p-6">
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed" style={{ color: 'var(--color-ink)' }}>
                  {selectedVersion.full_markdown}
                </pre>
              </section>
            ) : activeSection ? (
              <section className="br-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {activeSection.index}. {activeSection.title}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      type="button"
                      disabled={isGenerating || !brief}
                      onClick={() => void handleRegenerateSection(activeSection.id)}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs hover:bg-white/5 disabled:opacity-50"
                      style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Regenerate Section
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          activeSection.id,
                          `## ${activeSection.index}. ${activeSection.title}\n\n${activeSection.content}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs hover:bg-white/5"
                      style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                    >
                      {copiedKey === activeSection.id ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                      Copy Section
                    </button>
                  </div>
                </div>

                {activeSection.source_refs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span style={{ color: 'var(--color-muted)' }}>Traceability:</span>
                    {activeSection.source_refs.map((r) => (
                      <span
                        key={r}
                        className="rounded border px-1.5 py-0.5 font-mono"
                        style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-primary)' }}
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                )}

                <textarea
                  rows={18}
                  value={activeSection.content}
                  onChange={(e) => handleSectionEdit(activeSection.id, e.target.value)}
                  className="w-full rounded-xl border p-4 font-mono text-xs leading-relaxed"
                  style={{
                    borderColor: 'var(--color-border-strong)',
                    background: '#191919',
                    color: 'var(--color-ink)',
                  }}
                />
              </section>
            ) : null}

            {/* 10-Check Quality Control Validation Breakdown */}
            <section className="br-card space-y-3 p-5 no-print">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Quality Control Validation ({selectedVersion.validation_result.score_pct}%)
                </h2>
                <span className="font-mono text-xs uppercase" style={{ color: valColor }}>
                  {selectedVersion.validation_result.status}
                  {selectedVersion.validation_result.regenerated_once ? ' · auto-repaired once' : ''}
                </span>
              </div>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {selectedVersion.validation_result.checks.map((chk) => {
                  const Icon =
                    chk.status === 'passed'
                      ? CheckCircle2
                      : chk.status === 'failed'
                        ? XCircle
                        : AlertTriangle;
                  const c =
                    chk.status === 'passed'
                      ? 'var(--color-confirmed)'
                      : chk.status === 'failed'
                        ? 'var(--color-missing)'
                        : 'var(--color-unclear)';
                  return (
                    <li
                      key={chk.key}
                      className="flex items-start gap-2 rounded-xl border p-2.5 text-xs"
                      style={{ borderColor: 'var(--color-border)', background: '#1d1d1d' }}
                    >
                      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: c }} aria-hidden="true" />
                      <div>
                        <p className="font-medium" style={{ color: 'var(--color-ink)' }}>{chk.label}</p>
                        <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>{chk.message}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

function Meta({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-xl border p-3" style={{ borderColor: 'var(--color-border)', background: '#1f1f1f' }}>
      <span className="block text-[10px]" style={{ color: 'var(--color-muted)' }}>{label}</span>
      <span className="mt-0.5 block truncate text-xs font-medium" style={{ color: color ?? 'var(--color-ink)' }}>
        {value}
      </span>
    </div>
  );
}
