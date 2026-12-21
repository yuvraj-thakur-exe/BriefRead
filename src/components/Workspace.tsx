'use client';

import { useMemo, useRef, useState } from 'react';
import {
  FileCheck2,
  Play,
  Square,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { runLocalPrecheck } from '@/lib/domain/precheck';
import { computeCacheKey } from '@/lib/domain/normalize';
import {
  PROMPT_VERSION,
  SCHEMA_VERSION,
  type ApiErrorResponse,
  type BriefResponse,
} from '@/lib/schemas/brief';
import type { SampleRequest } from '@/lib/domain/samples';
import { useBriefStore } from '@/store/brief-store';
import { ProviderStatus } from '@/components/ProviderStatus';
import { RequestInput } from '@/components/RequestInput';
import { BriefSummary } from '@/components/BriefSummary';
import { SourceViewer } from '@/components/SourceViewer';
import { ValidationNotice } from '@/components/ValidationNotice';
import {
  ConfirmedItemCard,
  UnclearItemCard,
  MissingDecisionCard,
} from '@/components/RequirementCard';
import { DefinitionOfDoneList } from '@/components/DefinitionOfDoneList';
import { ClientQuestionsList } from '@/components/ClientQuestionsList';
import { AuditTrail } from '@/components/AuditTrail';
import { ExportMenu } from '@/components/ExportMenu';

type MobileSection = 'source' | 'brief' | 'dod' | 'questions' | 'audit';

export function Workspace() {
  const {
    sourceDraft,
    brief,
    auditLog,
    sessionCache,
    activeHighlight,
    errorState,
    isAnalyzing,
    cacheHitNotice,
    setSourceDraft,
    setAnalyzing,
    setError,
    setActiveHighlight,
    loadBriefResult,
    clearWorkspace,
    updateConfirmedItem,
    toggleDismissConfirmed,
    reclassifyConfirmedToUnclear,
    updateUnclearItem,
    toggleDismissUnclear,
    reclassifyUnclearToConfirmed,
    updateMissingDecision,
    toggleDismissMissing,
    addMissingDecision,
    toggleDodChecked,
    updateDodText,
    toggleDismissDod,
    updateQuestion,
    toggleDismissQuestion,
    addClientQuestion,
  } = useBriefStore();

  const abortRef = useRef<AbortController | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileSection>('brief');
  const [showAddMissing, setShowAddMissing] = useState(false);
  const [newMissingField, setNewMissingField] = useState('');
  const [newMissingWhy, setNewMissingWhy] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);

  const precheck = useMemo(() => runLocalPrecheck(sourceDraft), [sourceDraft]);
  const hasHumanEdits = useMemo(
    () => auditLog.some((e) => e.actor === 'human'),
    [auditLog]
  );

  const handleSelectSample = (sample: SampleRequest) => {
    setSourceDraft(sample.text);
    setError(null);
    setInlineNotice(`Loaded sample: ${sample.label}. Click Analyze Request to extract.`);
  };

  const handleAnalyze = async () => {
    setInlineNotice(null);

    if (precheck.is_empty && attachments.length === 0) {
      setError({
        code: 'INVALID_REQUEST',
        message: 'Please paste a client project request or attach at least one file before analyzing.',
        retryable: false,
      });
      return;
    }

    if (precheck.is_too_long) {
      setError({
        code: 'REQUEST_TOO_LARGE',
        message: 'This request exceeds the 20,000 character limit. Please shorten it first.',
        retryable: false,
      });
      return;
    }

    const canUseCache = attachments.length === 0;
    const cacheKey = canUseCache
      ? await computeCacheKey({
          originalRequest: sourceDraft,
          schemaVersion: SCHEMA_VERSION,
          promptVersion: PROMPT_VERSION,
          provider: 'default',
          model: 'default',
        })
      : undefined;

    if (cacheKey) {
      const cached = sessionCache[cacheKey];
      if (cached) {
        loadBriefResult(cached, cacheKey, true);
        setInlineNotice('Loaded identical request from session cache (no model call used).');
        return;
      }
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAnalyzing(true);
    setError(null);

    try {
      let response: Response;
      if (attachments.length > 0) {
        const formData = new FormData();
        formData.append('original_request', sourceDraft);
        for (const file of attachments) {
          formData.append('files', file);
        }
        response = await fetch('/api/extract', {
          method: 'POST',
          signal: controller.signal,
          body: formData,
        });
      } else {
        response = await fetch('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            original_request: sourceDraft,
          }),
        });
      }

      const payload = (await response.json()) as BriefResponse | ApiErrorResponse;

      if (!response.ok || 'error' in payload) {
        const err = 'error' in payload
          ? payload.error
          : {
              code: 'INTERNAL_ERROR',
              message: 'Analysis failed unexpectedly. Your original request is preserved.',
              retryable: true,
            };
        setError(err);
        return;
      }

      loadBriefResult(payload, cacheKey, false);
      setMobileTab('brief');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setInlineNotice('Analysis canceled. Your original request is preserved.');
        return;
      }
      setError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message:
          'Could not reach the analysis endpoint. Your original request and local pre-check remain available.',
        retryable: true,
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleReset = () => {
    if (brief || sourceDraft.trim().length > 0 || attachments.length > 0) {
      const ok = window.confirm(
        'Clear the current client request, attached files, extracted brief, and session audit trail?'
      );
      if (!ok) return;
    }
    clearWorkspace();
    setAttachments([]);
    setInlineNotice(null);
  };

  const handleAddMissing = () => {
    if (!newMissingField.trim()) return;
    addMissingDecision(newMissingField.trim(), newMissingWhy.trim());
    setNewMissingField('');
    setNewMissingWhy('');
    setShowAddMissing(false);
  };

  return (
    <div className="min-h-screen">
      {/* Top Header */}
      <header
        className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur no-print"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#315bd6] text-white">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-[#172033]">
                  BriefReady
                </h1>
                <span
                  className="hidden rounded border px-1.5 py-0.5 text-[11px] font-medium sm:inline-block"
                  style={{
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-muted)',
                  }}
                >
                  Zero-Assumption Scoping
                </span>
              </div>
              <p className="hidden text-[11px] text-[#526074] sm:block">
                Evidence-linked project briefs · Team We Code Coders (Unity Code)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ProviderStatus />
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-[9px] border px-2.5 py-1.5 text-xs font-medium text-[#526074] transition-colors hover:bg-slate-50 hover:text-[#172033]"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </header>

      {/* Print-only Document Header */}
      <div className="print-only px-2 pb-4 pt-2 border-b border-slate-300 mb-4">
        <h1 className="text-2xl font-bold text-slate-900">BriefReady — Project Scoping Brief</h1>
        <p className="text-xs text-slate-600 mt-1">
          Scoping aid generated under Zero-Assumption rules. Unstated items remain To be confirmed.
        </p>
      </div>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Request Input & Deterministic Local Pre-Check */}
        <div className="no-print space-y-3">
          <RequestInput
            value={sourceDraft}
            onChange={setSourceDraft}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            precheck={precheck}
            disabled={isAnalyzing}
            onSelectSample={handleSelectSample}
          />

          {/* Analysis Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleAnalyze()}
                disabled={isAnalyzing || precheck.is_too_long}
                className="inline-flex items-center gap-2 rounded-[9px] bg-[#315bd6] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#2448b4] disabled:opacity-60"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {isAnalyzing ? 'Analyzing request...' : 'Analyze Request'}
              </button>

              {isAnalyzing && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1.5 rounded-[9px] border bg-white px-3 py-2 text-sm font-medium text-[#172033] hover:bg-slate-50"
                  style={{ borderColor: 'var(--color-border-strong)' }}
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-[#526074]">
              <ShieldCheck className="h-4 w-4 text-[#16745b]" aria-hidden="true" />
              Server-side routing · Cross-provider fallback disabled by default
            </div>
          </div>

          {/* Truthful Loading Stage Notice */}
          {isAnalyzing && (
            <div
              className="rounded-[10px] border px-4 py-3 text-xs text-[#2448b4]"
              style={{ borderColor: '#c7d5f7', background: 'var(--color-primary-soft)' }}
              aria-live="polite"
            >
              Running server-side structured extraction, Zod schema validation, and deterministic source-quote verification. Your pasted text stays preserved if the provider fails.
            </div>
          )}

          {/* Inline Notice */}
          {inlineNotice && !errorState && (
            <div
              className="rounded-[10px] border px-4 py-2.5 text-xs text-[#172033]"
              style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
              aria-live="polite"
            >
              {inlineNotice}
            </div>
          )}

          {/* Recoverable Error Alert */}
          {errorState && (
            <div
              className="flex flex-col gap-2 rounded-[12px] border p-4 sm:flex-row sm:items-start sm:justify-between"
              style={{ borderColor: '#f0c4bf', background: 'var(--color-danger-soft)' }}
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b42318]" aria-hidden="true" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-[#b42318]">
                    {errorState.code}
                    {errorState.request_id ? ` · ${errorState.request_id}` : ''}
                  </p>
                  <p className="text-[#7f1d1d]">{errorState.message}</p>
                  <p className="text-[#7f1d1d]">
                    Your original request above is preserved, and the local pre-check hints remain active.
                  </p>
                </div>
              </div>
              {errorState.retryable && (
                <button
                  type="button"
                  onClick={() => void handleAnalyze()}
                  className="shrink-0 rounded-[8px] border border-[#b42318] bg-white px-3 py-1.5 text-xs font-semibold text-[#b42318] hover:bg-red-50"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </div>

        {/* Brief Review Workspace */}
        {brief ? (
          <div className="space-y-5">
            <BriefSummary brief={brief} cacheHitNotice={cacheHitNotice} />

            <ValidationNotice
              warnings={brief.validation_warnings}
              riskAlerts={brief.risk_alerts}
              conflicts={brief.conflicts}
            />

            <ExportMenu brief={brief} hasHumanEdits={hasHumanEdits} />

            {/* Mobile Section Switcher */}
            <nav
              className="sticky top-[57px] z-10 flex gap-1 overflow-x-auto rounded-[10px] border bg-white p-1 lg:hidden no-print"
              style={{ borderColor: 'var(--color-border)' }}
              aria-label="Mobile workspace sections"
            >
              {(
                [
                  { id: 'brief', label: 'Brief' },
                  { id: 'source', label: 'Source' },
                  { id: 'dod', label: 'DoD' },
                  { id: 'questions', label: 'Questions' },
                  { id: 'audit', label: 'Audit' },
                ] as Array<{ id: MobileSection; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileTab(tab.id)}
                  className="flex-1 whitespace-nowrap rounded-[7px] px-3 py-1.5 text-xs font-semibold transition-colors"
                  style={{
                    background: mobileTab === tab.id ? 'var(--color-primary)' : 'transparent',
                    color: mobileTab === tab.id ? '#ffffff' : 'var(--color-muted)',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            {/* Dual-Pane Desktop / Tabbed Mobile Layout */}
            <div className="grid gap-5 lg:grid-cols-12 print-full-width">
              {/* Left Pane: Immutable Source Request */}
              <div
                className={`lg:col-span-5 ${
                  mobileTab === 'source' ? 'block' : 'hidden'
                } lg:block print-full-width`}
              >
                <div className="lg:sticky lg:top-[76px]">
                  <SourceViewer
                    brief={brief}
                    activeHighlight={activeHighlight}
                    onSelectHighlight={setActiveHighlight}
                  />
                </div>
              </div>

              {/* Right Pane: Editable Structured Brief */}
              <div
                className={`space-y-4 lg:col-span-7 ${
                  mobileTab === 'brief' ? 'block' : 'hidden'
                } lg:block print-full-width`}
              >
                {/* Confirmed Items */}
                <section className="br-card p-5" aria-labelledby="confirmed-heading">
                  <div className="mb-3 flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
                    <CheckCircle2 className="h-4 w-4 text-[#16745b]" aria-hidden="true" />
                    <h2 id="confirmed-heading" className="text-sm font-semibold">
                      Confirmed Requirements ({brief.confirmed_items.filter((i) => !i.dismissed).length})
                    </h2>
                  </div>
                  {brief.confirmed_items.length === 0 ? (
                    <p className="text-xs text-[#526074]">
                      No items passed deterministic source-quote verification.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {brief.confirmed_items.map((item) => (
                        <ConfirmedItemCard
                          key={item.id}
                          item={item}
                          isActive={
                            activeHighlight?.type === 'confirmed' && activeHighlight.id === item.id
                          }
                          onSelect={() =>
                            setActiveHighlight(
                              activeHighlight?.type === 'confirmed' && activeHighlight.id === item.id
                                ? null
                                : { type: 'confirmed', id: item.id }
                            )
                          }
                          onEdit={(patch) => updateConfirmedItem(item.id, patch)}
                          onReclassify={() => reclassifyConfirmedToUnclear(item.id)}
                          onToggleDismiss={() => toggleDismissConfirmed(item.id)}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* Unclear Terms */}
                <section className="br-card p-5" aria-labelledby="unclear-heading">
                  <div className="mb-3 flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
                    <AlertTriangle className="h-4 w-4 text-[#8a5106]" aria-hidden="true" />
                    <h2 id="unclear-heading" className="text-sm font-semibold">
                      Unclear Terms ({brief.unclear_items.filter((i) => !i.dismissed).length})
                    </h2>
                  </div>
                  {brief.unclear_items.length === 0 ? (
                    <p className="text-xs text-[#526074]">No ambiguous phrases flagged.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {brief.unclear_items.map((item) => (
                        <UnclearItemCard
                          key={item.id}
                          item={item}
                          isActive={
                            activeHighlight?.type === 'unclear' && activeHighlight.id === item.id
                          }
                          onSelect={() =>
                            item.source_quote
                              ? setActiveHighlight(
                                  activeHighlight?.type === 'unclear' && activeHighlight.id === item.id
                                    ? null
                                    : { type: 'unclear', id: item.id }
                                )
                              : undefined
                          }
                          onEdit={(patch) => updateUnclearItem(item.id, patch)}
                          onPromote={() => {
                            const ok = reclassifyUnclearToConfirmed(item.id);
                            if (!ok) {
                              setInlineNotice(
                                'Cannot promote an unclear item without a verified source quote.'
                              );
                            }
                          }}
                          onToggleDismiss={() => toggleDismissUnclear(item.id)}
                          canPromote={Boolean(item.source_quote)}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* Missing Decisions */}
                <section className="br-card p-5" aria-labelledby="missing-heading">
                  <div className="mb-3 flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-[#526074]" aria-hidden="true" />
                      <h2 id="missing-heading" className="text-sm font-semibold">
                        Missing Decisions ({brief.missing_decisions.filter((i) => !i.dismissed).length})
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddMissing((v) => !v)}
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium no-print hover:bg-slate-50"
                      style={{ borderColor: 'var(--color-border)' }}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add gap
                    </button>
                  </div>

                  {showAddMissing && (
                    <div
                      className="mb-3 space-y-2 rounded-[9px] border p-3 no-print"
                      style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)' }}
                    >
                      <input
                        type="text"
                        value={newMissingField}
                        onChange={(e) => setNewMissingField(e.target.value)}
                        placeholder="Missing topic (e.g., Hosting & domain ownership)"
                        aria-label="New missing decision topic"
                        className="w-full rounded border bg-white px-2.5 py-1.5 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)' }}
                      />
                      <input
                        type="text"
                        value={newMissingWhy}
                        onChange={(e) => setNewMissingWhy(e.target.value)}
                        placeholder="Why it matters (optional)"
                        aria-label="Why this missing decision matters"
                        className="w-full rounded border bg-white px-2.5 py-1.5 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)' }}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleAddMissing}
                          className="rounded bg-[#315bd6] px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAddMissing(false)}
                          className="rounded border bg-white px-2.5 py-1 text-xs"
                          style={{ borderColor: 'var(--color-border)' }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {brief.missing_decisions.length === 0 ? (
                    <p className="text-xs text-[#526074]">No missing decisions flagged.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {brief.missing_decisions.map((item) => (
                        <MissingDecisionCard
                          key={item.id}
                          item={item}
                          onEdit={(patch) => updateMissingDecision(item.id, patch)}
                          onToggleDismiss={() => toggleDismissMissing(item.id)}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>

            {/* Lower Sections: DoD, Questions, Audit Trail */}
            <div className={`${mobileTab === 'dod' ? 'block' : 'hidden'} lg:block print-full-width`}>
              <DefinitionOfDoneList
                items={brief.definition_of_done}
                onToggleChecked={toggleDodChecked}
                onUpdateText={updateDodText}
                onToggleDismiss={toggleDismissDod}
                onFocusConfirmed={(id) => {
                  setActiveHighlight({ type: 'confirmed', id });
                  setMobileTab('source');
                }}
              />
            </div>

            <div className={`${mobileTab === 'questions' ? 'block' : 'hidden'} lg:block print-full-width`}>
              <ClientQuestionsList
                questions={brief.client_questions}
                onUpdate={updateQuestion}
                onToggleDismiss={toggleDismissQuestion}
                onAdd={addClientQuestion}
              />
            </div>

            <div className={`${mobileTab === 'audit' ? 'block' : 'hidden'} lg:block no-print`}>
              <AuditTrail events={auditLog} />
            </div>
          </div>
        ) : (
          /* Calm Empty State */
          <section className="br-card-flat p-6 text-center no-print">
            <h2 className="text-sm font-semibold text-[#172033]">
              Ready for evidence-first scoping
            </h2>
            <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#526074]">
              Paste any informal client message above or choose a sample request. BriefReady runs instant local vague-term checks offline, then extracts verified Confirmed facts, Unclear terms, Missing decisions marked <span className="font-mono">To be confirmed</span>, traceable Definition of Done items, and prioritized client questions.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
