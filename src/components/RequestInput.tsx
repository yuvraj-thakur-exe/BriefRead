'use client';

import { useRef, useState } from 'react';
import {
  FileText,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
  CheckCircle2,
  Paperclip,
  Image as ImageIcon,
  Mic,
  File as FileIcon,
  X,
} from 'lucide-react';
import { MAX_REQUEST_CHARS } from '@/lib/schemas/brief';
import type { LocalPrecheckResult } from '@/lib/domain/precheck';
import { SAMPLE_REQUESTS, type SampleRequest } from '@/lib/domain/samples';
import {
  ACCEPT_ATTRIBUTE,
  MAX_ATTACHMENTS,
  classifyFile,
  formatFileSize,
  validateClientFiles,
} from '@/lib/domain/attachments';

interface RequestInputProps {
  value: string;
  onChange: (value: string) => void;
  attachments: File[];
  onAttachmentsChange: (files: File[]) => void;
  precheck: LocalPrecheckResult;
  disabled?: boolean;
  onSelectSample: (sample: SampleRequest) => void;
}

const PROJECT_TYPE_LABELS: Record<LocalPrecheckResult['project_type_hint'], string> = {
  website: 'Website',
  video_production: 'Video Production',
  branding_design: 'Branding / Design',
  mobile_app: 'Mobile App',
  other: 'Other / General',
};

function renderAttachmentIcon(file: File) {
  const classified = classifyFile(file.name, file.type);
  switch (classified?.category) {
    case 'image':
      return <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#315bd6]" aria-hidden="true" />;
    case 'audio':
      return <Mic className="h-3.5 w-3.5 shrink-0 text-[#8a5106]" aria-hidden="true" />;
    case 'pdf':
    case 'docx':
    case 'text':
      return <FileText className="h-3.5 w-3.5 shrink-0 text-[#16745b]" aria-hidden="true" />;
    default:
      return <FileIcon className="h-3.5 w-3.5 shrink-0 text-[#526074]" aria-hidden="true" />;
  }
}

export function RequestInput({
  value,
  onChange,
  attachments,
  onAttachmentsChange,
  precheck,
  disabled = false,
  onSelectSample,
}: RequestInputProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const overLimit = precheck.is_too_long;
  const nearLimit = value.length > MAX_REQUEST_CHARS * 0.85 && !overLimit;

  const mergeFiles = (incoming: FileList | File[]) => {
    setFileError(null);
    const nextList = [...attachments];
    for (const file of Array.from(incoming)) {
      const duplicate = nextList.some(
        (existing) => existing.name === file.name && existing.size === file.size
      );
      if (!duplicate) {
        nextList.push(file);
      }
    }

    const validationError = validateClientFiles(nextList);
    if (validationError) {
      setFileError(`${validationError.fileName}: ${validationError.message}`);
      return;
    }
    onAttachmentsChange(nextList);
  };

  const removeFile = (index: number) => {
    setFileError(null);
    onAttachmentsChange(attachments.filter((_, i) => i !== index));
  };

  return (
    <section
      className="br-card p-5 sm:p-6"
      aria-labelledby="request-input-heading"
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (disabled) return;
        if (e.dataTransfer.files?.length) {
          mergeFiles(e.dataTransfer.files);
        }
      }}
      style={{
        borderColor: dragging ? 'var(--color-primary)' : undefined,
        boxShadow: dragging ? '0 0 0 3px rgba(49, 91, 214, 0.14)' : undefined,
      }}
    >
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#315bd6]" aria-hidden="true" />
          <h2 id="request-input-heading" className="text-base font-semibold tracking-tight">
            Client Request
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 no-print" aria-label="Synthetic sample requests">
          <span className="mr-1 text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
            Samples:
          </span>
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectSample(sample)}
              title={sample.description}
              className="rounded-md border px-2 py-1 text-xs font-medium transition-colors hover:border-[#315bd6] hover:text-[#315bd6] disabled:opacity-50"
              style={{
                borderColor: 'var(--color-border)',
                background: 'var(--color-surface-subtle)',
                color: 'var(--color-ink)',
              }}
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      <label htmlFor="client-request-textarea" className="sr-only">
        Paste raw client project request
      </label>
      <textarea
        id="client-request-textarea"
        rows={6}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste the raw client email, message, or project note here — or attach a PDF, DOCX, text file, screenshot, or voice note below. BriefReady preserves your evidence and never invents missing details."
        className="w-full resize-y rounded-[9px] border px-3.5 py-3 text-sm leading-relaxed transition-colors placeholder:text-slate-400 disabled:bg-slate-50"
        style={{
          borderColor: overLimit ? 'var(--color-danger)' : 'var(--color-border-strong)',
          background: 'var(--color-surface)',
          color: 'var(--color-ink)',
        }}
        aria-describedby="request-helper request-count"
        aria-invalid={overLimit}
      />

      {/* File Attachment Bar & Chips */}
      <div
        className="mt-3 rounded-[9px] border border-dashed p-3 transition-colors no-print"
        style={{
          borderColor: dragging ? 'var(--color-primary)' : 'var(--color-border-strong)',
          background: dragging ? 'var(--color-primary-soft)' : 'var(--color-canvas)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPT_ATTRIBUTE}
              disabled={disabled || attachments.length >= MAX_ATTACHMENTS}
              onChange={(e) => {
                if (e.target.files?.length) {
                  mergeFiles(e.target.files);
                }
                e.target.value = '';
              }}
              className="sr-only"
              aria-label="Attach client files"
            />
            <button
              type="button"
              disabled={disabled || attachments.length >= MAX_ATTACHMENTS}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-[8px] border bg-white px-2.5 py-1.5 text-xs font-medium text-[#172033] transition-colors hover:border-[#315bd6] hover:text-[#315bd6] disabled:opacity-50"
              style={{ borderColor: 'var(--color-border-strong)' }}
            >
              <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
              Attach files
            </button>
            <span className="text-xs text-[#526074]">
              PDF, DOCX, TXT, MD, CSV, JSON, PNG/JPG/WEBP, MP3/WAV/M4A · up to {MAX_ATTACHMENTS} files (10 MB each)
            </span>
          </div>
          {attachments.length > 0 && (
            <span className="font-mono text-[11px] text-[#526074]">
              {attachments.length}/{MAX_ATTACHMENTS} attached
            </span>
          )}
        </div>

        {fileError && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#b42318]" role="alert">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {fileError}
          </p>
        )}

        {attachments.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="Attached files">
            {attachments.map((file, idx) => (
              <li
                key={`${file.name}-${file.size}-${idx}`}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-white py-1 pl-2.5 pr-1.5 text-xs"
                style={{ borderColor: 'var(--color-border-strong)' }}
              >
                {renderAttachmentIcon(file)}
                <span className="max-w-[180px] truncate font-medium text-[#172033]" title={file.name}>
                  {file.name}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-[#526074]">
                  {formatFileSize(file.size)}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeFile(idx)}
                  aria-label={`Remove attachment ${file.name}`}
                  className="ml-0.5 rounded-full p-0.5 text-[#526074] transition-colors hover:bg-slate-100 hover:text-[#b42318]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p id="request-helper" className="flex items-center gap-1.5" style={{ color: 'var(--color-muted)' }}>
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16745b]" aria-hidden="true" />
          Transient in memory. Files and text are never saved to disk or logged on the server.
        </p>
        <span
          id="request-count"
          className="font-mono tabular-nums"
          style={{
            color: overLimit
              ? 'var(--color-danger)'
              : nearLimit
                ? 'var(--color-unclear)'
                : 'var(--color-muted)',
          }}
        >
          {value.length.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} chars · {precheck.word_count} words
        </span>
      </div>

      {/* Deterministic Local Pre-Check Strip — always works offline with zero LLM call */}
      {!precheck.is_empty && (
        <div
          className="mt-4 rounded-[10px] border p-3.5"
          style={{
            borderColor: 'var(--color-border)',
            background: 'var(--color-surface-subtle)',
          }}
          aria-live="polite"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-muted)' }}>
              Local Pre-Check (deterministic hints — no model call)
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="rounded-full border px-2 py-0.5 font-medium"
                style={{
                  borderColor: 'var(--color-border)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-ink)',
                }}
              >
                Type hint: {PROJECT_TYPE_LABELS[precheck.project_type_hint]}
              </span>
              <span
                className="rounded-full border px-2 py-0.5 font-medium"
                style={{
                  borderColor: precheck.ambiguity_severity_hint >= 4 ? '#e6cfa3' : '#b6dfd2',
                  background:
                    precheck.ambiguity_severity_hint >= 4
                      ? 'var(--color-unclear-soft)'
                      : 'var(--color-confirmed-soft)',
                  color:
                    precheck.ambiguity_severity_hint >= 4
                      ? 'var(--color-unclear)'
                      : 'var(--color-confirmed)',
                }}
              >
                Ambiguity hint: {precheck.ambiguity_severity_hint}/5
              </span>
            </div>
          </div>

          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div className="flex items-start gap-1.5">
              {precheck.matched_terms.length > 0 ? (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a5106]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16745b]" aria-hidden="true" />
              )}
              <div>
                <span className="font-medium">Vague phrases: </span>
                {precheck.matched_terms.length > 0 ? (
                  <span style={{ color: 'var(--color-unclear)' }}>
                    {precheck.matched_terms.map((t) => `"${t}"`).join(', ')}
                  </span>
                ) : (
                  <span style={{ color: 'var(--color-muted)' }}>None flagged by keyword list</span>
                )}
              </div>
            </div>

            <div className="flex items-start gap-1.5">
              <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#526074]" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium">Possible gaps:</span>
                {precheck.missing_category_hints.length > 0 ? (
                  precheck.missing_category_hints.map((gap) => (
                    <span
                      key={gap}
                      className="rounded border bg-white px-1.5 py-0.5 text-[11px] font-medium"
                      style={{
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-muted)',
                      }}
                    >
                      {gap}
                    </span>
                  ))
                ) : (
                  <span style={{ color: 'var(--color-confirmed)' }}>Common categories detected</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
