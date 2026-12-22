'use client';

import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clipboard,
  Eye,
  EyeOff,
  FileUp,
  FlaskConical,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { CmsPoolName } from '@/lib/schemas/key-cms';
import { detectKeyFormatHint, parseBulkKeyPreview } from './cms-ui';

export interface SingleKeyModalState {
  mode: 'add' | 'replace';
  pool: CmsPoolName;
  poolLabel: string;
  slot?: number;
  keyId?: string;
  label: string;
  apiKey: string;
  replaceSlot: boolean;
  verifyBeforeSave: boolean;
}

export interface BulkKeyModalState {
  pool: CmsPoolName;
  poolLabel: string;
  targetSlots: number;
  mode: 'replace_pool' | 'fill_empty' | 'append';
  rawKeysText: string;
  labelPrefix: string;
  verifyBeforeSave: boolean;
}

export interface ConfirmModalState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  onConfirm: () => Promise<void>;
}

interface SingleKeyModalProps {
  modal: SingleKeyModalState;
  setModal: (next: SingleKeyModalState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onProbe: () => void;
  probing: boolean;
  saving: boolean;
  probeResult: { ok: boolean; message: string } | null;
}

export function SingleKeyModal({
  modal,
  setModal,
  onClose,
  onSubmit,
  onProbe,
  probing,
  saving,
  probeResult,
}: SingleKeyModalProps) {
  const [showKey, setShowKey] = useState(false);
  const [clipError, setClipError] = useState<string | null>(null);
  const hint = detectKeyFormatHint(modal.pool, modal.apiKey);

  const handlePasteClipboard = async () => {
    setClipError(null);
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setClipError('Clipboard is empty.');
        return;
      }
      setModal({ ...modal, apiKey: text });
    } catch {
      setClipError('Clipboard permission denied. Paste manually with Ctrl+V.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="single-key-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="br-card w-full max-w-lg space-y-5 p-6"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div className="flex items-start justify-between gap-3">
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
              <h3 id="single-key-modal-title" className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
                {modal.mode === 'replace' ? 'Replace Slot Key' : 'Add Encrypted Key'}
              </h3>
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                {modal.poolLabel} · AES-256-GCM vault · HMAC duplicate guard
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 transition-colors hover:bg-white/10"
            style={{ color: 'var(--color-muted)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="block text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
                Slot Label
              </span>
              <input
                id="cms-key-label"
                name="cms_key_label"
                type="text"
                required
                value={modal.label}
                onChange={(e) => setModal({ ...modal, label: e.target.value })}
                className="w-full rounded-xl border px-3 py-2 text-sm transition-colors"
                style={{
                  borderColor: 'var(--color-border-strong)',
                  background: 'var(--color-canvas)',
                  color: 'var(--color-ink)',
                }}
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
                Slot (1–20)
              </span>
              <input
                id="cms-key-slot"
                name="cms_key_slot"
                type="number"
                min={1}
                max={20}
                disabled={modal.mode === 'replace'}
                value={modal.slot ?? 1}
                onChange={(e) => setModal({ ...modal, slot: Number(e.target.value) })}
                className="w-full rounded-xl border px-3 py-2 font-mono text-sm disabled:opacity-60"
                style={{
                  borderColor: 'var(--color-border-strong)',
                  background: 'var(--color-canvas)',
                  color: 'var(--color-ink)',
                }}
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="cms-key-secret" className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
                Provider API Key
              </label>
              <button
                type="button"
                onClick={() => void handlePasteClipboard()}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium transition-colors hover:bg-white/10"
                style={{ color: 'var(--color-primary)' }}
              >
                <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />
                Paste Clipboard
              </button>
            </div>
            <div className="relative">
              <input
                id="cms-key-secret"
                name="cms_key_secret"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                required
                minLength={8}
                value={modal.apiKey}
                onChange={(e) => setModal({ ...modal, apiKey: e.target.value })}
                placeholder="Paste provider API key..."
                className="w-full rounded-xl border py-2.5 pl-3.5 pr-10 font-mono text-sm transition-colors"
                style={{
                  borderColor: 'var(--color-border-strong)',
                  background: 'var(--color-canvas)',
                  color: 'var(--color-ink)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 transition-colors hover:bg-white/10"
                style={{ color: 'var(--color-muted)' }}
              >
                {showKey ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            {clipError && (
              <p className="text-xs" style={{ color: 'var(--color-unclear)' }}>
                {clipError}
              </p>
            )}

            {hint && (
              <div
                className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                style={{
                  borderColor: hint.tone === 'ok' ? 'var(--color-confirmed-border)' : 'var(--color-unclear-border)',
                  background: hint.tone === 'ok' ? 'var(--color-confirmed-soft)' : 'var(--color-unclear-soft)',
                  color: hint.tone === 'ok' ? 'var(--color-confirmed)' : 'var(--color-unclear)',
                }}
              >
                {hint.tone === 'ok' ? (
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{hint.message}</span>
              </div>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition-colors hover:bg-white/5"
            style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)', color: 'var(--color-ink-body)' }}
          >
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-[#3b71e8]"
              checked={modal.verifyBeforeSave}
              onChange={(e) => setModal({ ...modal, verifyBeforeSave: e.target.checked })}
            />
            <span>Verify key live against provider before saving (prevents bad slot overwrite)</span>
          </label>

          {probeResult && (
            <div
              className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
              style={{
                borderColor: probeResult.ok ? 'var(--color-confirmed-border)' : 'var(--color-danger-border)',
                background: probeResult.ok ? 'var(--color-confirmed-soft)' : 'var(--color-danger-soft)',
                color: probeResult.ok ? 'var(--color-confirmed)' : 'var(--color-danger)',
              }}
            >
              {probeResult.ok ? (
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{probeResult.message}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
          <button
            type="button"
            disabled={probing || modal.apiKey.trim().length < 8}
            onClick={onProbe}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink-body)' }}
          >
            {probing ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />}
            {probing ? 'Testing...' : 'Test Key'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-white/10"
              style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || modal.apiKey.trim().length < 8}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {saving ? 'Encrypting...' : modal.mode === 'replace' ? 'Replace & Clear Cooldown' : 'Encrypt & Save'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface BulkPasteModalProps {
  modal: BulkKeyModalState;
  setModal: (next: BulkKeyModalState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  saving: boolean;
}

export function BulkPasteModal({
  modal,
  setModal,
  onClose,
  onSubmit,
  saving,
}: BulkPasteModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const preview = parseBulkKeyPreview(modal.rawKeysText);

  const loadLocalFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 32 * 1024) return;
    const text = await file.text();
    setModal({ ...modal, rawKeysText: text.slice(0, 16_000) });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="br-card w-full max-w-2xl space-y-5 p-6"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="bulk-modal-title" className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              Bulk Import &amp; Slot Mapper · {modal.poolLabel}
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--color-muted)' }}>
              Paste one key per line, comma-separated, or drop a local .env/.txt file (parsed in browser memory only).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk modal"
            className="rounded-lg p-1.5 transition-colors hover:bg-white/10"
            style={{ color: 'var(--color-muted)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="block text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Import Mode
            </span>
            <select
              value={modal.mode}
              onChange={(e) => setModal({ ...modal, mode: e.target.value as BulkKeyModalState['mode'] })}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-canvas)',
                color: 'var(--color-ink)',
              }}
            >
              <option value="replace_pool">Replace entire pool</option>
              <option value="fill_empty">Fill empty slots only</option>
              <option value="append">Append after highest slot</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Label Prefix
            </span>
            <input
              type="text"
              value={modal.labelPrefix}
              onChange={(e) => setModal({ ...modal, labelPrefix: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-canvas)',
                color: 'var(--color-ink)',
              }}
            />
          </label>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void loadLocalFile(e.dataTransfer.files?.[0]);
          }}
          className="space-y-2 rounded-2xl border border-dashed p-3 transition-colors"
          style={{
            borderColor: dragging ? 'var(--color-primary)' : 'var(--color-border-strong)',
            background: dragging ? 'var(--color-primary-soft)' : 'var(--color-canvas)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Detected: <strong style={{ color: 'var(--color-primary)' }}>{preview.tokens.length} unique</strong>
              {preview.duplicateCount > 0 ? ` · ${preview.duplicateCount} duplicate(s) skipped` : ''}
            </span>
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.env,.csv"
                className="hidden"
                onChange={(e) => void loadLocalFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/10"
                style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink-body)' }}
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Load .env / .txt
              </button>
            </div>
          </div>

          <textarea
            id="cms-bulk-keys"
            name="cms_bulk_keys"
            rows={5}
            autoComplete="off"
            spellCheck={false}
            required
            value={modal.rawKeysText}
            onChange={(e) => setModal({ ...modal, rawKeysText: e.target.value })}
            placeholder={
              modal.pool === 'decision'
                ? 'Paste 3 decision keys (one per line or KEY=value)...'
                : 'Paste 5 LLM keys (one per line or comma-separated)...'
            }
            className="w-full resize-y rounded-xl border p-3 font-mono text-xs leading-relaxed focus:outline-none"
            style={{
              borderColor: 'var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
            }}
          />
        </div>

        {preview.tokens.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Masked Slot Preview (plaintext never logged)
            </p>
            <div className="grid max-h-28 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-5">
              {preview.tokens.slice(0, 15).map((token, idx) => (
                <div
                  key={`preview-${idx}`}
                  className="rounded-xl border px-2.5 py-1.5 font-mono text-xs"
                  style={{
                    borderColor: 'var(--color-border-strong)',
                    background: 'var(--color-surface-elevated)',
                    color: 'var(--color-ink-body)',
                  }}
                >
                  <span className="block text-xs" style={{ color: 'var(--color-muted)' }}>
                    Slot #{idx + 1}
                  </span>
                  <span>••••{token.slice(-4)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <label
          className="flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition-colors hover:bg-white/5"
          style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)', color: 'var(--color-ink-body)' }}
        >
          <input
            type="checkbox"
            className="h-4 w-4 rounded accent-[#3b71e8]"
            checked={modal.verifyBeforeSave}
            onChange={(e) => setModal({ ...modal, verifyBeforeSave: e.target.checked })}
          />
          <span>Verify all keys in parallel before applying (aborts safely if any key fails)</span>
        </label>

        <div className="flex items-center justify-end gap-2 border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-white/10"
            style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || preview.tokens.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ background: 'var(--color-primary-solid)' }}
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {saving ? 'Encrypting...' : `Import ${preview.tokens.length} Key(s)`}
          </button>
        </div>
      </form>
    </div>
  );
}

interface ConfirmActionModalProps {
  modal: ConfirmModalState;
  onClose: () => void;
}

export function ConfirmActionModal({ modal, onClose }: ConfirmActionModalProps) {
  const [working, setWorking] = useState(false);

  const handleConfirm = async () => {
    setWorking(true);
    try {
      await modal.onConfirm();
      onClose();
    } finally {
      setWorking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="br-card w-full max-w-md space-y-4 p-6"
        style={{
          borderColor: modal.tone === 'danger' ? 'var(--color-danger-border)' : 'var(--color-border-strong)',
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
            style={{
              borderColor: modal.tone === 'danger' ? 'var(--color-danger-border)' : 'var(--color-border-strong)',
              background: modal.tone === 'danger' ? 'var(--color-danger-soft)' : 'var(--color-primary-soft)',
              color: modal.tone === 'danger' ? 'var(--color-danger)' : 'var(--color-primary)',
            }}
          >
            {modal.tone === 'danger' ? (
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <h3 id="confirm-modal-title" className="text-base font-semibold" style={{ color: 'var(--color-ink)' }}>
              {modal.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              {modal.description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-white/10"
            style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink-body)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
            style={{
              background: modal.tone === 'danger' ? '#dc2626' : 'var(--color-primary-solid)',
            }}
          >
            {working && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {modal.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
