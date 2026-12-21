'use client';

import { useState } from 'react';
import { Copy, Download, Printer, Check, Sparkles, FileCode2 } from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import {
  generateBriefMarkdown,
  generateBriefReadyPrompt,
} from '@/lib/domain/export';

interface ExportMenuProps {
  brief: BriefResponse;
  hasHumanEdits: boolean;
  onOpenBlueprint?: () => void;
}

export function ExportMenu({ brief, hasHumanEdits, onOpenBlueprint }: ExportMenuProps) {
  const [includeOriginal, setIncludeOriginal] = useState(false);
  const [copied, setCopied] = useState<'md' | 'prompt' | null>(null);

  const buildMd = () =>
    generateBriefMarkdown(brief, {
      title: 'BriefReady Project Scoping Brief',
      includeOriginalRequest: includeOriginal,
      hasHumanEdits,
    });

  const handleCopyMd = async () => {
    await navigator.clipboard.writeText(buildMd());
    setCopied('md');
    setTimeout(() => setCopied(null), 2000);
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(generateBriefReadyPrompt(brief));
    setCopied('prompt');
    setTimeout(() => setCopied(null), 2000);
  };

  const handleDownload = () => {
    const content = buildMd();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `briefready-${brief.request_id}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <section className="br-card p-4 no-print" aria-labelledby="export-heading">
      <div className="flex items-center justify-between gap-4">
        <div className="shrink-0">
          <h2 id="export-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Export Brief &amp; Prompt
          </h2>
          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
            Retains evidence and all <span className="font-mono">To be confirmed</span> gaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className="mr-1 inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs"
            style={{ color: 'var(--color-muted)' }}
          >
            <input
              type="checkbox"
              checked={includeOriginal}
              onChange={(e) => setIncludeOriginal(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#8ab4f8]"
            />
            Include original request
          </label>

          {onOpenBlueprint && (
            <button
              type="button"
              onClick={onOpenBlueprint}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-white transition-colors hover:brightness-110"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              IDE Blueprint Pack
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface-elevated)',
              color: 'var(--color-ink)',
            }}
          >
            {copied === 'prompt' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied Prompt
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Brief Prompt
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyMd()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface-elevated)',
              color: 'var(--color-ink)',
            }}
          >
            {copied === 'md' ? (
              <>
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                Copied Markdown
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Markdown
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
            style={{
              borderColor: 'var(--color-border-strong)',
              background: 'var(--color-surface-elevated)',
              color: 'var(--color-ink)',
            }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download .md
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors hover:brightness-95"
            style={{ background: '#e8eaed', color: '#131314' }}
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </section>
  );
}
