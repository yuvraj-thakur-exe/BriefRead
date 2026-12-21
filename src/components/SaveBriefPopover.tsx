'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  HardDrive,
  LogIn,
  Save,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import type { AttributedAuditEvent } from '@/lib/schemas/persistence';
import { useAuthStore } from '@/store/auth-store';

interface SaveBriefPopoverProps {
  brief: BriefResponse;
  auditEvents: AttributedAuditEvent[];
  disabled?: boolean;
}

function defaultTitleForBrief(brief: BriefResponse): string {
  const typeLabel = brief.decision_gate.project_type.replace(/_/g, ' ');
  const capitalized = typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1);
  const firstConfirmed = brief.confirmed_items[0]?.detail?.slice(0, 48);
  return firstConfirmed ? `${capitalized}: ${firstConfirmed}` : `${capitalized} Brief`;
}

export function SaveBriefPopover({
  brief,
  auditEvents,
  disabled = false,
}: SaveBriefPopoverProps) {
  const {
    sessionStatus,
    workspaces,
    activeWorkspaceId,
    activeBriefId,
    activeBriefVersion,
    activeBriefTitle,
    isSaving,
    localFallbackCopies,
    savePopoverOpen,
    setSavePopoverOpen,
    setAuthModalOpen,
    saveBrief,
    saveExplicitLocalCopy,
    clearLocalCopies,
  } = useAuthStore();

  const [title, setTitle] = useState(activeBriefTitle ?? defaultTitleForBrief(brief));
  const [storeRawRequest, setStoreRawRequest] = useState(false); // OFF by default — privacy invariant
  const [localFeedback, setLocalFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  const isAuthenticated = sessionStatus === 'authenticated';
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const isUpdate = Boolean(isAuthenticated && activeBriefId && activeBriefVersion);

  useEffect(() => {
    if (!savePopoverOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSavePopoverOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSavePopoverOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [savePopoverOpen, setSavePopoverOpen]);

  const handleTrigger = () => {
    if (disabled) return;
    if (!savePopoverOpen) {
      setTitle(activeBriefTitle ?? defaultTitleForBrief(brief));
      setStoreRawRequest(false);
      setLocalFeedback(null);
    }
    setSavePopoverOpen(!savePopoverOpen);
  };

  const handleConfirmSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !title.trim()) return;
    setLocalFeedback(null);
    await saveBrief({
      title: title.trim(),
      storeRawRequest,
      brief,
      auditEvents,
    });
  };

  const handleSaveLocalCopy = async () => {
    setLocalFeedback(null);
    const resolvedTitle = title.trim() || defaultTitleForBrief(brief);
    const res = await saveExplicitLocalCopy({
      title: resolvedTitle,
      storeRawRequest,
      brief,
    });
    if (res.ok) {
      setLocalFeedback({
        type: 'ok',
        text: res.evicted
          ? `Saved locally in this browser (${res.evicted} oldest removed).`
          : 'Saved locally in this browser only.',
      });
    } else {
      setLocalFeedback({
        type: 'err',
        text: res.error ?? 'Could not save local copy.',
      });
    }
  };

  const handleClearLocalCopies = () => {
    clearLocalCopies();
    setLocalFeedback({ type: 'ok', text: 'Cleared all local browser copies.' });
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={handleTrigger}
        disabled={disabled || isSaving}
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
        style={{
          borderColor: isUpdate ? 'var(--color-confirmed-border)' : 'var(--color-border-strong)',
          background: isUpdate ? 'var(--color-confirmed-soft)' : 'var(--color-surface)',
          color: isUpdate ? 'var(--color-confirmed)' : 'var(--color-ink)',
        }}
        title={
          disabled
            ? 'Read-only (Viewer) role cannot save changes'
            : isUpdate
              ? `Save changes to v${(activeBriefVersion ?? 1) + 1}`
              : 'Save this brief to a workspace or this browser'
        }
      >
        <Save className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          {isSaving
            ? 'Saving...'
            : isUpdate
              ? 'Save Changes'
              : isAuthenticated
                ? 'Save to Workspace'
                : 'Save Brief'}
        </span>
      </button>

      {savePopoverOpen && (
        <div
          className="absolute right-0 top-full z-40 mt-2 w-80 rounded-2xl border p-4 shadow-2xl"
          style={{ background: '#1f1f1f', borderColor: '#333333' }}
          role="dialog"
          aria-label="Save brief"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
                {isUpdate
                  ? `Save Changes (v${activeBriefVersion})`
                  : isAuthenticated
                    ? 'Save to Workspace'
                    : 'Save Brief'}
              </h3>
              {isAuthenticated && activeWorkspace && (
                <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                  {activeWorkspace.name}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSavePopoverOpen(false)}
              className="rounded-lg p-1 transition-colors hover:bg-white/10"
              style={{ color: 'var(--color-muted)' }}
              aria-label="Close save popover"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={(e) => void handleConfirmSave(e)} className="space-y-3 text-xs">
            <div>
              <label
                htmlFor="save-brief-title"
                className="mb-1 block font-medium"
                style={{ color: 'var(--color-ink)' }}
              >
                Brief title
              </label>
              <input
                id="save-brief-title"
                type="text"
                required
                maxLength={180}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., E-commerce Redesign Brief"
                className="w-full rounded-xl border px-3 py-2 text-xs"
                style={{
                  borderColor: '#333333',
                  background: '#282828',
                  color: '#fcfcfc',
                }}
              />
            </div>

            <label
              className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3"
              style={{
                borderColor: storeRawRequest ? 'var(--color-unclear-border)' : '#333333',
                background: storeRawRequest ? 'var(--color-unclear-soft)' : '#191919',
              }}
            >
              <input
                type="checkbox"
                checked={storeRawRequest}
                onChange={(e) => setStoreRawRequest(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#8ab4f8]"
              />
              <span className="space-y-0.5">
                <span className="flex items-center gap-1 font-medium" style={{ color: 'var(--color-ink)' }}>
                  <ShieldAlert
                    className="h-3.5 w-3.5"
                    style={{ color: 'var(--color-unclear)' }}
                    aria-hidden="true"
                  />
                  Save raw client request text
                </span>
                <span className="block text-[11px] leading-snug" style={{ color: 'var(--color-muted)' }}>
                  Off by default. Only structured scope, deliverables, gaps, and DoD are persisted.
                </span>
              </span>
            </label>

            <p className="text-[11px] leading-snug" style={{ color: 'var(--color-muted)' }}>
              Drafts stay in memory only until saved; page reload discards unsaved drafts.
            </p>

            {!isAuthenticated && (
              <div
                className="rounded-xl border p-3"
                style={{ borderColor: '#333333', background: '#191919' }}
              >
                <p className="text-[11px] leading-snug" style={{ color: 'var(--color-ink-body)' }}>
                  Sign in to save to cloud workspace
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSavePopoverOpen(false);
                    setAuthModalOpen(
                      true,
                      'Sign in to explicitly save this brief to a workspace. Signing in will not auto-save your draft.'
                    );
                  }}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign In for Cloud Save
                </button>
              </div>
            )}

            {localFeedback && (
              <div
                className="flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px]"
                style={{
                  borderColor:
                    localFeedback.type === 'ok'
                      ? 'var(--color-confirmed-border)'
                      : 'var(--color-danger-border)',
                  background:
                    localFeedback.type === 'ok'
                      ? 'var(--color-confirmed-soft)'
                      : 'var(--color-danger-soft)',
                  color:
                    localFeedback.type === 'ok'
                      ? 'var(--color-confirmed)'
                      : 'var(--color-danger)',
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{localFeedback.text}</span>
              </div>
            )}

            <div className="space-y-2 border-t pt-2.5" style={{ borderColor: '#262626' }}>
              <button
                type="button"
                onClick={() => void handleSaveLocalCopy()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
                style={{
                  borderColor: '#333333',
                  background: '#262626',
                  color: 'var(--color-ink)',
                }}
              >
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                Save Local Copy (This Browser Only)
              </button>

              {localFallbackCopies.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearLocalCopies}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-medium transition-colors hover:bg-white/5"
                  style={{
                    borderColor: 'var(--color-danger-border)',
                    color: 'var(--color-danger)',
                  }}
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Clear Local Copies ({localFallbackCopies.length})
                </button>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSavePopoverOpen(false)}
                className="rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
                style={{ borderColor: '#333333', color: 'var(--color-muted)' }}
              >
                Cancel
              </button>
              {isAuthenticated && (
                <button
                  type="submit"
                  disabled={isSaving || !title.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSaving ? 'Saving...' : 'Confirm Save'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
