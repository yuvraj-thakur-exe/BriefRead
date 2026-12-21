'use client';

import { useMemo } from 'react';
import { FileSearch, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import type { ActiveHighlight } from '@/store/brief-store';

interface SourceViewerProps {
  brief: BriefResponse;
  activeHighlight: ActiveHighlight;
  onSelectHighlight: (highlight: ActiveHighlight) => void;
}

interface HighlightSegment {
  text: string;
  start: number;
  end: number;
  kind: 'plain' | 'confirmed' | 'unclear';
  itemId?: string;
}

const REDACTED_REQUEST_PREFIX = '[Redacted per workspace privacy opt-in.';

export function SourceViewer({
  brief,
  activeHighlight,
  onSelectHighlight,
}: SourceViewerProps) {
  const segments = useMemo<HighlightSegment[]>(() => {
    const text = brief.original_request;
    if (text.startsWith(REDACTED_REQUEST_PREFIX)) {
      return [{ text, start: 0, end: text.length, kind: 'plain' }];
    }
    const markers: Array<{ start: number; end: number; kind: 'confirmed' | 'unclear'; itemId: string }> = [];

    for (const item of brief.confirmed_items) {
      if (!item.dismissed && item.span && item.span.end > item.span.start) {
        markers.push({
          start: item.span.start,
          end: Math.min(item.span.end, text.length),
          kind: 'confirmed',
          itemId: item.id,
        });
      }
    }

    for (const item of brief.unclear_items) {
      if (!item.dismissed && item.span && item.span.end > item.span.start) {
        markers.push({
          start: item.span.start,
          end: Math.min(item.span.end, text.length),
          kind: 'unclear',
          itemId: item.id,
        });
      }
    }

    const activeMarker = activeHighlight
      ? markers.find((m) => m.kind === activeHighlight.type && m.itemId === activeHighlight.id)
      : undefined;

    const ordered = activeMarker
      ? [activeMarker, ...markers.filter((m) => m !== activeMarker)]
      : [...markers].sort((a, b) => a.start - b.start || (a.end - a.start) - (b.end - b.start));

    const chosen: typeof markers = [];
    for (const candidate of ordered) {
      const overlaps = chosen.some(
        (existing) => candidate.start < existing.end && candidate.end > existing.start
      );
      if (!overlaps) {
        chosen.push(candidate);
      }
    }

    chosen.sort((a, b) => a.start - b.start);

    const out: HighlightSegment[] = [];
    let cursor = 0;

    for (const m of chosen) {
      if (m.start > cursor) {
        out.push({ text: text.slice(cursor, m.start), start: cursor, end: m.start, kind: 'plain' });
      }
      out.push({
        text: text.slice(m.start, m.end),
        start: m.start,
        end: m.end,
        kind: m.kind,
        itemId: m.itemId,
      });
      cursor = m.end;
    }

    if (cursor < text.length) {
      out.push({ text: text.slice(cursor), start: cursor, end: text.length, kind: 'plain' });
    }

    return out;
  }, [brief, activeHighlight]);

  return (
    <section className="br-card p-5" aria-labelledby="source-viewer-heading">
      <div
        className="mb-3 flex items-center justify-between gap-2 border-b pb-3"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-2">
          <FileSearch className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          <h2 id="source-viewer-heading" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Immutable Source Request
          </h2>
        </div>
        <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--color-muted)' }}>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
            Confirmed
          </span>
          <span className="inline-flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
            Unclear
          </span>
        </div>
      </div>

      <div
        className="max-h-[540px] overflow-y-auto whitespace-pre-wrap break-words rounded-xl border p-4 text-sm leading-7"
        style={{
          borderColor: 'var(--color-border)',
          background: 'var(--color-canvas)',
          color: 'var(--color-ink)',
        }}
      >
        {segments.map((seg, idx) => {
          if (seg.kind === 'plain') {
            return <span key={`${seg.start}-${idx}`}>{seg.text}</span>;
          }

          const isActive =
            activeHighlight?.type === seg.kind && activeHighlight.id === seg.itemId;
          const isConfirmed = seg.kind === 'confirmed';

          return (
            <button
              key={`${seg.start}-${seg.itemId}-${idx}`}
              type="button"
              onClick={() =>
                onSelectHighlight(
                  isActive || !seg.itemId
                    ? null
                    : { type: seg.kind as 'confirmed' | 'unclear', id: seg.itemId }
                )
              }
              className="inline rounded px-1 py-0.5 text-left transition-colors"
              style={{
                background: isConfirmed
                  ? isActive
                    ? '#1f4a33'
                    : 'var(--color-confirmed-soft)'
                  : isActive
                    ? '#4d3b14'
                    : 'var(--color-unclear-soft)',
                borderBottom: isConfirmed
                  ? '2px solid var(--color-confirmed)'
                  : '2px solid var(--color-unclear)',
                color: isConfirmed ? '#b8f0c8' : '#ffe599',
                boxShadow: isActive ? '0 0 0 2px rgba(138, 180, 248, 0.55)' : undefined,
              }}
              title={`Linked to ${seg.kind} item ${seg.itemId}`}
            >
              {seg.text}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
        Evidence note: Highlighting proves the cited words appear verbatim in the source. Always review whether each extracted statement stays narrow and faithful to those words.
      </p>
    </section>
  );
}
