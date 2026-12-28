'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCopy,
  FileCode2,
  FolderOpen,
  GitCompare,
  Layers,
  ListChecks,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Upload,
  Check,
} from 'lucide-react';
import { apiUrl } from '@/lib/api-client';
import { AnalyzingStudioView } from '@/components/AnalyzingStudioView';
import { VoiceMicButton } from '@/components/VoiceMicButton';
import { BASE_SERVICE_CATEGORIES } from '@/lib/domain/service-registry';
import type {
  CommunicationFormat,
  CommunicationType,
  UniversalAnalysisResult,
  UniversalChangeOrderResult,
  UniversalPromptSpec,
} from '@/lib/schemas/universal';
import type { PersistentProjectAsset } from '@/lib/schemas/universal-v21';

type StudioTab =
  | 'overview'
  | 'deliverables'
  | 'requirements'
  | 'plan'
  | 'change_order'
  | 'messages'
  | 'assets'
  | 'prompt';

const SAMPLES = [
  {
    label: 'YouTube Thumbnails',
    text: 'Make 5 attractive thumbnails for my YouTube channel. Use bold text, make the faces look better, and copy the style of popular creators. I will send the images later. Need them very fast.',
  },
  {
    label: 'Video Reels (20)',
    text: 'Edit my videos into professional reels. I have lots of footage. Make 20 reels from them and add music, effects, captions, and trending transitions. Use your creativity. I want them viral.',
  },
  {
    label: 'Graphic Design',
    text: 'Create posters for my new clothing shop. I need some Instagram posts, a banner, and festival offers. Make them premium and attractive. Use good photos and fonts.',
  },
  {
    label: 'Mixed Package',
    text: 'I need a YouTube video edited, a thumbnail, a channel banner, 10 Instagram posts, and a promotional video for my new business.',
  },
  {
    label: 'Ambiguous Campaign',
    text: 'I want a promotional campaign for my brand. Make designs, videos, reels, ads, and everything needed to make the business famous. I will send the details later.',
  },
];

export function UniversalWorkspace() {
  const [requestText, setRequestText] = useState(SAMPLES[0]!.text);
  const [overrideCats, setOverrideCats] = useState<string[]>([]);
  const [customCatLabel, setCustomCatLabel] = useState('');
  const [customCatKeyword, setCustomCatKeyword] = useState('');
  const [analysis, setAnalysis] = useState<UniversalAnalysisResult | null>(null);
  const [analysisMeta, setAnalysisMeta] = useState<{
    mode: 'llm' | 'heuristic_fallback';
    llmUsed: boolean;
    provider: string;
    model: string;
    cacheHit: boolean;
    fallbackReason: string | null;
  } | null>(null);
  const [projects, setProjects] = useState<UniversalAnalysisResult[]>([]);
  const [activeTab, setActiveTab] = useState<StudioTab>('overview');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  // Change order state
  const [followupText, setFollowupText] = useState(
    'We now need 10 additional thumbnails, 3 banners, and 2 animated video intros.'
  );
  const [changeResult, setChangeResult] = useState<UniversalChangeOrderResult | null>(null);

  // Communication state
  const [msgType, setMsgType] = useState<CommunicationType>('clarification');
  const [msgFormat, setMsgFormat] = useState<CommunicationFormat>('whatsapp');
  const [msgDraft, setMsgDraft] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);

  // Assets state (V2.1 persistent API with honest lifecycle)
  const [assets, setAssets] = useState<PersistentProjectAsset[]>([]);
  const [storageStatus, setStorageStatus] = useState<{ configured: boolean; provider: string | null } | null>(null);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [assetDeliverableId, setAssetDeliverableId] = useState('');
  const [assetOrigin, setAssetOrigin] = useState<'client_provided' | 'freelancer_created'>('client_provided');

  // Prompt spec state
  const [promptSpec, setPromptSpec] = useState<UniversalPromptSpec | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const loadAssets = async (projectId: string) => {
    try {
      const res = await fetch(apiUrl(`/api/universal/assets?project_id=${encodeURIComponent(projectId)}`));
      const json = (await res.json()) as {
        assets?: PersistentProjectAsset[];
        storage?: { configured: boolean; provider: string | null };
      };
      if (res.ok) {
        setAssets(json.assets ?? []);
        if (json.storage) setStorageStatus(json.storage);
      }
    } catch {
      // Non-fatal
    }
  };

  const handleAnalyze = async (textOverride?: string, forceRefresh = false) => {
    const payloadText = (textOverride ?? requestText).trim();
    if (payloadText.length < 3) return;
    setBusy(true);
    setError(null);
    try {
      const customCategory =
        customCatLabel.trim() && customCatKeyword.trim()
          ? {
              id: customCatLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40),
              label: customCatLabel.trim(),
              keyword: customCatKeyword.trim(),
            }
          : undefined;
      const res = await fetch(apiUrl('/api/universal/analyze'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original_request: payloadText,
          force_refresh: forceRefresh,
          ...(overrideCats.length > 0 ? { override_categories: overrideCats } : {}),
          ...(customCategory ? { custom_category: customCategory } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        analysis?: UniversalAnalysisResult;
        analysis_record?: { provider: string; model: string };
        analysis_mode?: 'llm' | 'heuristic_fallback';
        llm_used?: boolean;
        cache_hit?: boolean;
        fallback_reason?: string | null;
        error?: { message?: string };
      };
      if (!res.ok || !json.analysis) {
        setError(json.error?.message ?? 'Analysis failed.');
        return;
      }
      setAnalysis(json.analysis);
      setAnalysisMeta({
        mode: json.analysis_mode ?? 'heuristic_fallback',
        llmUsed: Boolean(json.llm_used),
        provider: json.analysis_record?.provider ?? 'deterministic-heuristic',
        model: json.analysis_record?.model ?? 'briefready-registry-v2.1',
        cacheHit: Boolean(json.cache_hit),
        fallbackReason: json.fallback_reason ?? null,
      });
      setProjects((prev) => [json.analysis!, ...prev.filter((p) => p.project_id !== json.analysis!.project_id)]);
      setChangeResult(null);
      setPromptSpec(null);
      setMsgDraft('');
      setActiveTab('overview');
      void loadAssets(json.analysis.project_id);
    } catch {
      setError('Network error calling /api/universal/analyze.');
    } finally {
      setBusy(false);
    }
  };

  const handleDetectChangeOrder = async () => {
    if (!analysis || !followupText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/universal/change-order'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseline_deliverables: analysis.deliverables,
          followup_request: followupText.trim(),
        }),
      });
      const json = (await res.json()) as { result?: UniversalChangeOrderResult; error?: { message?: string } };
      if (!res.ok || !json.result) {
        setError(json.error?.message ?? 'Scope change comparison failed.');
        return;
      }
      setChangeResult(json.result);
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateMessage = async () => {
    if (!analysis) return;
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/universal/communication'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis,
          type: msgType,
          format: msgFormat,
        }),
      });
      const json = (await res.json()) as { draft?: string };
      if (res.ok && json.draft) setMsgDraft(json.draft);
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!analysis) return;
    setAssetError(null);
    setUploadProgress(15);
    try {
      const intentRes = await fetch(apiUrl('/api/universal/assets/upload-intent'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: analysis.project_id,
          filename: file.name,
          content_type: file.type || 'application/octet-stream',
          file_size: file.size,
          deliverable_id: assetDeliverableId || null,
          origin: assetOrigin,
        }),
      });
      const intentJson = (await intentRes.json().catch(() => ({}))) as {
        asset?: PersistentProjectAsset;
        upload?: { uploadUrl: string; method: string; requiredHeaders: Record<string, string> };
        error?: { message?: string };
      };
      if (!intentRes.ok || !intentJson.asset || !intentJson.upload) {
        setAssetError(intentJson.error?.message ?? 'Could not create signed upload URL.');
        setUploadProgress(null);
        return;
      }

      setUploadProgress(50);
      const putRes = await fetch(intentJson.upload.uploadUrl, {
        method: intentJson.upload.method || 'PUT',
        headers: intentJson.upload.requiredHeaders,
        body: file,
      });
      if (!putRes.ok) {
        setAssetError('Binary upload to object storage failed.');
        setUploadProgress(null);
        return;
      }

      setUploadProgress(85);
      const sampleBuf = await file.slice(0, 4096).arrayBuffer();
      const bytes = new Uint8Array(sampleBuf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]!);
      const sampleB64 = btoa(bin);

      const completeRes = await fetch(apiUrl('/api/universal/assets/complete'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          asset_id: intentJson.asset.id,
          project_id: analysis.project_id,
          header_sample_base64: sampleB64,
        }),
      });
      const completeJson = (await completeRes.json().catch(() => ({}))) as {
        asset?: PersistentProjectAsset;
        error?: { message?: string };
      };
      if (!completeRes.ok || !completeJson.asset) {
        setAssetError(completeJson.error?.message ?? 'Upload verification failed.');
        setUploadProgress(null);
        return;
      }
      setAssets((prev) => [completeJson.asset!, ...prev]);
      setUploadProgress(100);
      setTimeout(() => setUploadProgress(null), 1000);
    } catch {
      setAssetError('Network error during asset upload.');
      setUploadProgress(null);
    }
  };

  const handleRetryAssetAnalysis = async (assetId: string) => {
    const res = await fetch(apiUrl(`/api/universal/assets/${encodeURIComponent(assetId)}/analyze`), {
      method: 'POST',
    });
    const json = (await res.json().catch(() => ({}))) as { asset?: PersistentProjectAsset };
    if (res.ok && json.asset) {
      setAssets((prev) => prev.map((a) => (a.id === assetId ? json.asset! : a)));
    }
  };

  const handleDeleteAsset = async (assetId: string) => {
    if (!analysis) return;
    const res = await fetch(
      apiUrl(`/api/universal/assets/${encodeURIComponent(assetId)}?project_id=${encodeURIComponent(analysis.project_id)}`),
      { method: 'DELETE' }
    );
    if (res.ok) {
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
    }
  };

  const handleGeneratePromptSpec = async () => {
    if (!analysis) return;
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/universal/prompt'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis,
          approved_ids: analysis.deliverables.filter((d) => d.approval_status === 'approved').map((d) => d.id),
          rejected_ids: analysis.deliverables.filter((d) => d.approval_status === 'rejected').map((d) => d.id),
          deferred_ids: analysis.deliverables.filter((d) => d.approval_status === 'deferred').map((d) => d.id),
        }),
      });
      const json = (await res.json()) as { spec?: UniversalPromptSpec };
      if (res.ok && json.spec) setPromptSpec(json.spec);
    } finally {
      setBusy(false);
    }
  };

  const updateDeliverableStatus = (id: string, status: 'pending' | 'approved' | 'rejected' | 'deferred') => {
    if (!analysis) return;
    setAnalysis({
      ...analysis,
      deliverables: analysis.deliverables.map((d) => (d.id === id ? { ...d, approval_status: status } : d)),
    });
  };

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof Layers }> = [
    { id: 'overview', label: 'Overview & Readiness', icon: Layers },
    { id: 'deliverables', label: 'Deliverables', icon: ListChecks },
    { id: 'requirements', label: 'Requirements & Questions', icon: AlertTriangle },
    { id: 'plan', label: 'Production Plan', icon: CheckCircle2 },
    { id: 'change_order', label: 'Scope Change-Order', icon: GitCompare },
    { id: 'messages', label: 'Client Messages', icon: MessageSquare },
    { id: 'assets', label: 'Assets', icon: FolderOpen },
    { id: 'prompt', label: 'Production Prompt', icon: FileCode2 },
  ];

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-canvas)' }}>
      {busy && !analysis && (
        <AnalyzingStudioView
          requestText={requestText}
          providerLabel="BriefReady V2.1"
          onCancel={() => setBusy(false)}
          onBackToStart={() => setBusy(false)}
        />
      )}
      <header className="sticky top-0 z-20 border-b px-6 py-3 backdrop-blur" style={{ borderColor: 'var(--color-border)', background: 'var(--color-sidebar)' }}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors" style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              BriefReady
            </Link>
            <div>
              <h1 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                Universal Freelancer Project Intelligence (V2)
              </h1>
              <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                10 service categories · Multi-workstream detection · Deliverables · Quote Readiness 2.0 · Scope Change-Order
              </p>
            </div>
          </div>

          {projects.length > 0 && (
            <select
              id="universal-project-switch"
              name="universal_project_switch"
              aria-label="Switch analyzed project"
              value={analysis?.project_id ?? ''}
              onChange={(e) => {
                const found = projects.find((p) => p.project_id === e.target.value);
                if (found) setAnalysis(found);
              }}
              className="rounded-lg border px-2.5 py-1.5 text-xs"
              style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}
            >
              {projects.map((p) => (
                <option key={p.project_id} value={p.project_id}>
                  {p.project_id} ({p.workstreams.map((w) => w.label).slice(0, 2).join(', ')})
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Composer Card */}
        <section className="br-card space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLES.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setRequestText(s.text);
                  setOverrideCats([]);
                }}
                className="rounded-full border px-3 py-1 text-xs transition-colors"
                style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <label htmlFor="universal-request-input" className="sr-only">
              Client project request
            </label>
            <textarea
              id="universal-request-input"
              name="universal_request_input"
              rows={4}
              value={requestText}
              onChange={(e) => setRequestText(e.target.value)}
              placeholder="Paste any client request — YouTube thumbnails, video editing, posters, social media, branding, 3D, podcast, writing, AI automation, or web development..."
              className="w-full rounded-xl border p-3.5 pr-12 text-sm"
              style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}
            />
            <VoiceMicButton
              value={requestText}
              onChange={setRequestText}
              disabled={busy}
              size="sm"
              className="absolute bottom-3 right-3"
              onStatusChange={(msg) => {
                setVoiceNotice(msg);
                if (msg && msg !== 'Listening... speak naturally. Sentences auto-correct when complete.') {
                  window.setTimeout(() => setVoiceNotice(null), 2600);
                }
              }}
            />
          </div>
          {voiceNotice && (
            <p className="text-[11px]" style={{ color: 'var(--color-muted)' }} aria-live="polite">
              {voiceNotice}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-6">
              <p className="mb-1.5 text-[11px] font-medium" style={{ color: 'var(--color-muted)' }}>
                Optional category override (leave empty for automatic multi-workstream detection):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {BASE_SERVICE_CATEGORIES.map((c) => {
                  const active = overrideCats.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setOverrideCats((prev) =>
                          prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                        )
                      }
                      className="rounded-full border px-2.5 py-0.5 text-[11px] transition-colors"
                      style={{
                        borderColor: active ? 'var(--color-primary)' : 'var(--color-border)',
                        background: active ? 'var(--color-primary-soft)' : 'transparent',
                        color: active ? 'var(--color-primary)' : 'var(--color-muted)',
                      }}
                    >
                      {c.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2 md:col-span-6">
              <div className="flex-1">
                <label htmlFor="custom-cat-label" className="mb-1 block text-[11px]" style={{ color: 'var(--color-muted)' }}>
                  Custom Category Name (dynamic)
                </label>
                <input
                  id="custom-cat-label"
                  name="custom_category_label"
                  value={customCatLabel}
                  onChange={(e) => setCustomCatLabel(e.target.value)}
                  placeholder="e.g. Drone Photography"
                  className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                  style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}
                />
              </div>
              <div className="flex-1">
                <label htmlFor="custom-cat-keyword" className="mb-1 block text-[11px]" style={{ color: 'var(--color-muted)' }}>
                  Detection Keyword
                </label>
                <input
                  id="custom-cat-keyword"
                  name="custom_category_keyword"
                  value={customCatKeyword}
                  onChange={(e) => setCustomCatKeyword(e.target.value)}
                  placeholder="e.g. drone"
                  className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                  style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAnalyze()}
                className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold hover:brightness-110 disabled:opacity-50"
                style={{ background: 'var(--color-primary-solid)', color: 'var(--color-primary-ink)' }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {busy ? 'Analyzing...' : 'Analyze Project'}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs" style={{ color: 'var(--color-danger)' }} role="alert">
              {error}
            </p>
          )}
        </section>

        {analysis && (
          <>
            {/* Honest Analysis Mode Banner (LLM vs Heuristic Fallback) */}
            {analysisMeta && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs"
                style={{
                  borderColor: analysisMeta.llmUsed
                    ? 'var(--color-confirmed-border)'
                    : 'var(--color-unclear-border)',
                  background: analysisMeta.llmUsed
                    ? 'var(--color-confirmed-soft)'
                    : 'var(--color-unclear-soft)',
                  color: analysisMeta.llmUsed
                    ? 'var(--color-confirmed)'
                    : 'var(--color-unclear)',
                }}
              >
                <span>
                  {analysisMeta.llmUsed
                    ? `LLM-Analyzed (${analysisMeta.provider} / ${analysisMeta.model})${analysisMeta.cacheHit ? ' · cache hit' : ''}`
                    : `Heuristic Fallback — LLM unavailable (${analysisMeta.fallbackReason ?? 'provider offline'}). Results are deterministic only.`}
                </span>
                {!analysisMeta.llmUsed && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAnalyze(undefined, true)}
                    className="rounded-full border px-3 py-1 text-[11px] font-semibold hover:bg-white/10"
                    style={{ borderColor: 'currentColor' }}
                  >
                    Retry AI Analysis
                  </button>
                )}
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-1.5 rounded-2xl border p-1.5" style={{ borderColor: 'var(--color-border)', background: 'var(--color-sidebar)' }}>
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium"
                    style={{
                      background: active ? 'var(--color-surface-elevated)' : 'transparent',
                      color: active ? 'var(--color-ink)' : 'var(--color-muted)',
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <section className="br-card space-y-4 p-5 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                      Detected Service Workstreams ({analysis.workstreams.length})
                    </h2>
                    {analysis.is_mixed_project && (
                      <span className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium" style={{ borderColor: 'var(--color-primary)', color: 'var(--color-primary)' }}>
                        Mixed Multi-Workstream Project
                      </span>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {analysis.workstreams.map((ws) => (
                      <div key={ws.category_id} className="rounded-xl border p-3.5" style={{ borderColor: 'var(--color-border)', background: 'var(--color-composer-bg)' }}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{ws.label}</span>
                          <span className="font-mono" style={{ color: 'var(--color-muted)' }}>
                            confidence: {Math.round(ws.confidence_score * 100)}%
                          </span>
                        </div>
                        <p className="mt-1 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                          Sub-services: {ws.sub_services.join(', ')} · Deliverables linked: {ws.deliverable_ids.length}
                        </p>
                      </div>
                    ))}
                  </div>
                  {analysis.cross_workstream_dependencies.length > 0 && (
                    <div className="rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--color-unclear-border)', background: 'var(--color-unclear-soft)', color: 'var(--color-unclear)' }}>
                      <strong className="block mb-1">Cross-Workstream Dependencies:</strong>
                      {analysis.cross_workstream_dependencies.map((dep, i) => <p key={i}>- {dep}</p>)}
                    </div>
                  )}
                </section>

                <section className="br-card space-y-4 p-5 lg:col-span-5">
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    Quote Readiness 2.0
                  </h2>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold tabular-nums" style={{ color: analysis.quote_readiness.score >= 75 ? 'var(--color-confirmed)' : analysis.quote_readiness.score >= 40 ? 'var(--color-unclear)' : 'var(--color-danger)' }}>
                      {analysis.quote_readiness.score}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--color-muted)' }}>/ 100 · {analysis.quote_readiness.band}</span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--color-ink)' }}>{analysis.quote_readiness.explanation}</p>
                  <p className="text-[11px] italic" style={{ color: 'var(--color-muted)' }}>{analysis.quote_readiness.disclaimer}</p>
                  {analysis.risk_alerts.map((r) => (
                    <div key={r.id} className="rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--color-danger-border)', background: 'var(--color-danger-soft)', color: 'var(--color-danger)' }}>
                      <strong>{r.title}</strong>: {r.reason}
                    </div>
                  ))}
                </section>
              </div>
            )}

            {activeTab === 'deliverables' && (
              <section className="br-card space-y-3 p-5">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Structured Deliverables ({analysis.deliverables.length})
                </h2>
                <div className="space-y-3">
                  {analysis.deliverables.map((d) => (
                    <div key={d.id} className="rounded-xl border p-4" style={{ borderColor: 'var(--color-border)', background: 'var(--color-composer-bg)' }}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-semibold" style={{ color: 'var(--color-primary)' }}>{d.id}</span>
                            <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{d.name}</span>
                            <span className="rounded border px-2 py-0.5 text-[10px]" style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}>
                              Qty: {d.quantity}
                            </span>
                            <span className="rounded border px-2 py-0.5 text-[10px]" style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}>
                              {d.service_category}
                            </span>
                          </div>
                          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                            Platform: {d.platform} · Format: {d.output_format} · Source files: {d.editable_source_file} · Deadline: {d.deadline}
                          </p>
                          {d.evidence_quote && (
                            <p className="text-[11px] italic" style={{ color: 'var(--color-muted)' }}>
                              Evidence: &ldquo;{d.evidence_quote}&rdquo;
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(['approved', 'deferred', 'rejected'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => updateDeliverableStatus(d.id, st)}
                              className="rounded-full border px-2.5 py-0.5 text-[11px] capitalize"
                              style={{
                                borderColor: d.approval_status === st ? 'var(--color-primary)' : 'var(--color-border)',
                                color: d.approval_status === st ? 'var(--color-primary)' : 'var(--color-muted)',
                              }}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeTab === 'requirements' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <section className="br-card space-y-3 p-5">
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    Domain-Specific Fields ({analysis.domain_requirements.length})
                  </h2>
                  <ul className="space-y-2 text-xs">
                    {analysis.domain_requirements.map((f) => (
                      <li key={f.key} className="flex items-start justify-between gap-3 rounded-lg border p-2.5" style={{ borderColor: 'var(--color-border)', background: 'var(--color-composer-bg)' }}>
                        <div>
                          <p className="font-medium" style={{ color: 'var(--color-ink)' }}>{f.label}</p>
                          <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                            {f.value ?? 'To be confirmed'}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ color: f.status === 'confirmed' ? 'var(--color-confirmed)' : 'var(--color-unclear)', background: f.status === 'confirmed' ? 'var(--color-confirmed-soft)' : 'var(--color-unclear-soft)' }}>
                          {f.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="br-card space-y-3 p-5">
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    Prioritized Missing Questions ({analysis.missing_questions.length})
                  </h2>
                  <ul className="space-y-2 text-xs">
                    {analysis.missing_questions.map((q) => (
                      <li key={q.id} className="rounded-lg border p-2.5" style={{ borderColor: 'var(--color-border)', background: 'var(--color-composer-bg)' }}>
                        <span className="mr-2 font-mono text-[10px] uppercase" style={{ color: q.priority === 'high' ? 'var(--color-danger)' : 'var(--color-unclear)' }}>
                          {q.priority} · {q.impact_area}
                        </span>
                        <p className="font-medium" style={{ color: 'var(--color-ink)' }}>{q.question}</p>
                        <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>{q.why_it_matters}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}

            {activeTab === 'plan' && (
              <section className="br-card space-y-3 p-5">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Category-Specific Production Plan (AI Workflow Steps — No Invented Hours)
                </h2>
                <ol className="space-y-2">
                  {analysis.production_plan.map((t) => (
                    <li key={t.id} className="flex items-start justify-between gap-3 rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--color-border)', background: 'var(--color-composer-bg)' }}>
                      <div>
                        <span className="font-mono font-semibold" style={{ color: 'var(--color-primary)' }}>{t.order}.</span>{' '}
                        <span className="font-semibold" style={{ color: 'var(--color-ink)' }}>{t.title}</span>
                        <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>{t.description}</p>
                      </div>
                      <span className="shrink-0 font-mono text-[10px]" style={{ color: 'var(--color-muted)' }}>
                        {t.linked_deliverable_ids.join(', ') || t.category_id}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {activeTab === 'change_order' && (
              <section className="br-card space-y-4 p-5">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Universal Scope Change-Order Comparator
                </h2>
                <textarea
                  id="followup-change-request"
                  name="followup_change_request"
                  aria-label="Follow-up client scope change request"
                  rows={3}
                  value={followupText}
                  onChange={(e) => setFollowupText(e.target.value)}
                  className="w-full rounded-xl border p-3 text-xs"
                  style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDetectChangeOrder()}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                  style={{ background: 'var(--color-primary-solid)', color: 'var(--color-primary-ink)' }}
                >
                  <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                  Compare Against Baseline Deliverables
                </button>
                {changeResult && (
                  <div className="space-y-3">
                    {changeResult.deltas.map((d) => (
                      <div key={d.id} className="rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--color-unclear-border)', background: 'var(--color-unclear-soft)' }}>
                        <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>{d.deliverable_label} — {d.scope_difference}</p>
                        <p style={{ color: 'var(--color-muted)' }}>{d.cost_impact} · {d.timeline_impact}</p>
                      </div>
                    ))}
                    <pre className="whitespace-pre-wrap rounded-xl border p-3 font-mono text-xs" style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-subtle)', color: 'var(--color-ink)' }}>
                      {changeResult.draft_notice}
                    </pre>
                  </div>
                )}
              </section>
            )}

            {activeTab === 'messages' && (
              <section className="br-card space-y-4 p-5">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Client Communication Draft Generator (Drafts Only — Never Sent Automatically)
                </h2>
                <div className="flex flex-wrap gap-3">
                  <select id="comm-msg-type" name="comm_msg_type" aria-label="Message type" value={msgType} onChange={(e) => setMsgType(e.target.value as CommunicationType)} className="rounded-lg border px-3 py-1.5 text-xs" style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}>
                    {['clarification', 'project_summary', 'requirement_confirmation', 'asset_collection', 'approval_request', 'feedback_collection', 'scope_change_notice', 'delivery_confirmation', 'pending_reminder'].map((t) => (
                      <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                  <select id="comm-msg-format" name="comm_msg_format" aria-label="Message format" value={msgFormat} onChange={(e) => setMsgFormat(e.target.value as CommunicationFormat)} className="rounded-lg border px-3 py-1.5 text-xs" style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}>
                    <option value="whatsapp">WhatsApp-ready</option>
                    <option value="email">Email-ready</option>
                    <option value="short_chat">Short chat</option>
                    <option value="formal_document">Formal document</option>
                  </select>
                  <button type="button" onClick={() => void handleGenerateMessage()} className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold" style={{ background: 'var(--color-primary-solid)', color: 'var(--color-primary-ink)' }}>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Generate Draft
                  </button>
                  {msgDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(msgDraft);
                        setCopiedMsg(true);
                        setTimeout(() => setCopiedMsg(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs"
                      style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                    >
                      {copiedMsg ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />}
                      {copiedMsg ? 'Copied' : 'Copy Draft'}
                    </button>
                  )}
                </div>
                {msgDraft && (
                  <pre className="whitespace-pre-wrap rounded-xl border p-4 font-mono text-xs" style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-subtle)', color: 'var(--color-ink)' }}>
                    {msgDraft}
                  </pre>
                )}
              </section>
            )}

            {activeTab === 'assets' && (
              <section className="br-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                      Project Assets &amp; Reference Library
                    </h2>
                    <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                      Direct signed uploads (R2 / S3 / Firebase Storage) with magic-byte checks and honest processing states.
                    </p>
                  </div>
                  <span
                    className="rounded-full border px-2.5 py-0.5 font-mono text-[10px]"
                    style={{
                      borderColor: storageStatus?.configured ? 'var(--color-confirmed-border)' : 'var(--color-unclear-border)',
                      color: storageStatus?.configured ? 'var(--color-confirmed)' : 'var(--color-unclear)',
                    }}
                  >
                    {storageStatus?.configured
                      ? `Storage: ${storageStatus.provider?.toUpperCase()}`
                      : 'Storage not configured (env required)'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select id="asset-deliverable" name="asset_deliverable" aria-label="Associated deliverable" value={assetDeliverableId} onChange={(e) => setAssetDeliverableId(e.target.value)} className="rounded-lg border px-2.5 py-1.5 text-xs" style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}>
                    <option value="">All deliverables</option>
                    {analysis.deliverables.map((d) => <option key={d.id} value={d.id}>{d.id} — {d.name}</option>)}
                  </select>
                  <select id="asset-origin" name="asset_origin" aria-label="Asset origin" value={assetOrigin} onChange={(e) => setAssetOrigin(e.target.value as 'client_provided' | 'freelancer_created')} className="rounded-lg border px-2.5 py-1.5 text-xs" style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-composer-bg)', color: 'var(--color-ink)' }}>
                    <option value="client_provided">Client-provided</option>
                    <option value="freelancer_created">Freelancer-created</option>
                  </select>
                  <label htmlFor="asset-upload-input" className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold" style={{ background: 'var(--color-primary-solid)', color: 'var(--color-primary-ink)' }}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Upload Asset
                    <input
                      id="asset-upload-input"
                      name="asset_upload_file"
                      type="file"
                      className="sr-only"
                      accept=".jpg,.jpeg,.png,.webp,.svg,.mp4,.mov,.mp3,.wav,.pdf,.docx,.txt,.md,.csv,.json"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {uploadProgress !== null && (
                  <div className="space-y-1 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                    <span>Uploading &amp; verifying signature... {uploadProgress}%</span>
                    <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--color-border)' }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${uploadProgress}%`, background: 'var(--color-primary-solid)' }} />
                    </div>
                  </div>
                )}

                {assetError && (
                  <p className="rounded-xl border px-3 py-2 text-xs" style={{ borderColor: 'var(--color-danger-border)', background: 'var(--color-danger-soft)', color: 'var(--color-danger)' }} role="alert">
                    {assetError}
                  </p>
                )}

                <div className="space-y-2 text-xs">
                  {assets.length === 0 ? (
                    <p style={{ color: 'var(--color-muted)' }}>No persisted assets registered for this project yet.</p>
                  ) : (
                    assets.map((a) => {
                      const statusLabel =
                        a.analysis_status === 'analyzed'
                          ? 'Content analyzed'
                          : a.analysis_status === 'failed'
                            ? 'Analysis failed'
                            : a.analysis_status === 'analyzing'
                              ? 'Analyzing...'
                              : a.upload_status === 'uploaded'
                                ? 'Uploaded · Metadata extracted (not analyzed)'
                                : `Upload ${a.upload_status}`;
                      const statusColor =
                        a.analysis_status === 'analyzed'
                          ? 'var(--color-confirmed)'
                          : a.analysis_status === 'failed'
                            ? 'var(--color-danger)'
                            : 'var(--color-unclear)';
                      return (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-composer-bg)' }}>
                          <div className="flex items-center gap-2">
                            <Upload className="h-3.5 w-3.5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                            <div>
                              <span className="font-mono" style={{ color: 'var(--color-ink)' }}>{a.original_filename}</span>
                              <span className="ml-2 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                                v{a.version} · {a.content_type} · {Math.round(a.file_size / 1024)} KB · {a.origin}
                              </span>
                              {a.analysis_error && (
                                <p className="text-[11px]" style={{ color: 'var(--color-danger)' }}>{a.analysis_error}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-medium" style={{ color: statusColor }}>
                              {statusLabel}
                            </span>
                            {a.analysis_status !== 'analyzed' && (
                              <button type="button" onClick={() => void handleRetryAssetAnalysis(a.id)} className="rounded border px-2 py-0.5 text-[10px]" style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}>
                                Analyze / Retry
                              </button>
                            )}
                            <button type="button" onClick={() => void handleDeleteAsset(a.id)} className="rounded border px-2 py-0.5 text-[10px]" style={{ borderColor: 'var(--color-danger-border)', color: 'var(--color-danger)' }}>
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            )}

            {activeTab === 'prompt' && (
              <section className="br-card space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    Category-Adapted Production Specification Prompt
                  </h2>
                  <div className="flex items-center gap-2">
                    {promptSpec && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(promptSpec.full_markdown);
                          setCopiedPrompt(true);
                          setTimeout(() => setCopiedPrompt(false), 1500);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                      >
                        {copiedPrompt ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />}
                        {copiedPrompt ? 'Copied' : 'Copy Spec'}
                      </button>
                    )}
                    <button type="button" onClick={() => void handleGeneratePromptSpec()} className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold" style={{ background: 'var(--color-primary-solid)', color: 'var(--color-primary-ink)' }}>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Build Production Spec
                    </button>
                  </div>
                </div>
                {promptSpec && (
                  <pre className="max-h-[65vh] overflow-auto whitespace-pre-wrap rounded-xl border p-4 font-mono text-xs" style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-subtle)', color: 'var(--color-ink)' }}>
                    {promptSpec.full_markdown}
                  </pre>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
