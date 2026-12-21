'use client';

import { useState } from 'react';
import { Copy, Download, Printer, Check, Sparkles } from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import {
  generateBriefMarkdown,
  generateBriefReadyPrompt,
} from '@/lib/domain/export';

interface ExportMenuProps {
  brief: BriefResponse;
  hasHumanEdits: boolean;
}

export function ExportMenu({ brief, hasHumanEdits }: ExportMenuProps) {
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
    <section className="br-card p-5 no-print" aria-labelledby="export-heading">
      <div className="flex items-center justify-between gap-4">
        <div className="shrink-0">
          <h2 id="export-heading" className="text-sm font-semibold text-[#172033]">
            Export Brief &amp; Prompt
          </h2>
          <p className="text-xs text-[#526074]">
            Retains evidence and all <span className="font-mono">To be confirmed</span> gaps.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="mr-1 inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs text-[#526074]">
            <input
              type="checkbox"
              checked={includeOriginal}
              onChange={(e) => setIncludeOriginal(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#315bd6]"
            />
            Include original request
          </label>

          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] bg-[#315bd6] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2448b4]"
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
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] border bg-white px-3 py-1.5 text-xs font-medium text-[#172033] transition-colors hover:bg-slate-50"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            {copied === 'md' ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#16745b]" aria-hidden="true" />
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
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] border bg-white px-3 py-1.5 text-xs font-medium text-[#172033] transition-colors hover:bg-slate-50"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download .md
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] bg-[#172033] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2a3854]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </section>
  );
}
