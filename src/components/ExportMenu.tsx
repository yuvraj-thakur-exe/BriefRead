'use client';

import { useState } from 'react';
import { Copy, Download, Printer, Check } from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import { generateBriefMarkdown } from '@/lib/domain/export';

interface ExportMenuProps {
  brief: BriefResponse;
  hasHumanEdits: boolean;
}

export function ExportMenu({ brief, hasHumanEdits }: ExportMenuProps) {
  const [includeOriginal, setIncludeOriginal] = useState(false);
  const [copied, setCopied] = useState(false);

  const buildMd = () =>
    generateBriefMarkdown(brief, {
      title: 'BriefReady Project Scoping Brief',
      includeOriginalRequest: includeOriginal,
      hasHumanEdits,
    });

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildMd());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="export-heading" className="text-sm font-semibold text-[#172033]">
            Export Brief
          </h2>
          <p className="text-xs text-[#526074]">
            Includes confirmed evidence, unclear phrases, and all{' '}
            <span className="font-mono">To be confirmed</span> gaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="mr-1 inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#526074]">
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
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-[9px] border bg-white px-3 py-1.5 text-xs font-medium text-[#172033] transition-colors hover:bg-slate-50"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            {copied ? (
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
            className="inline-flex items-center gap-1.5 rounded-[9px] border bg-white px-3 py-1.5 text-xs font-medium text-[#172033] transition-colors hover:bg-slate-50"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download .md
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-[9px] bg-[#172033] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2a3854]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </section>
  );
}
