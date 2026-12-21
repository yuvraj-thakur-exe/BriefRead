'use client';

import { useState } from 'react';
import { Globe, Search, ExternalLink, ShieldCheck, AlertCircle } from 'lucide-react';
import type { BriefResponse } from '@/lib/schemas/brief';
import {
  buildRecommendedResearchQueries,
  type ResearchResponse,
} from '@/lib/domain/web-research';
import { apiUrl } from '@/lib/api-client';

interface ResearchViewProps {
  brief: BriefResponse | null;
}

export function ResearchView({ brief }: ResearchViewProps) {
  const recommended = buildRecommendedResearchQueries(brief);
  const [query, setQuery] = useState(recommended[0] ?? 'website project scope checklist');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ResearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (q.length < 2) {
      setError('Enter a short generic topic query.');
      return;
    }
    setQuery(q);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/research'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, max_results: 6 }),
      });
      if (!res.ok) {
        setError('Could not complete DuckDuckGo lookup.');
        return;
      }
      const json = (await res.json()) as ResearchResponse;
      setData(json);
    } catch {
      setError('Network error reaching /api/research.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-2">
      <div>
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
            Web Research · DuckDuckGo (Free)
          </h1>
        </div>
        <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
          Look up industry scope checklists, standard deliverables, and acceptance criteria with zero API keys. Results are strictly reference links — never auto-added as client requirements.
        </p>
      </div>

      {/* Search Composer */}
      <section className="br-composer p-4">
        <div className="flex items-center gap-3 px-2">
          <Search className="h-4 w-4 shrink-0" style={{ color: '#8c8c8c' }} aria-hidden="true" />
          <label htmlFor="ddg-query-input" className="sr-only">
            Generic DuckDuckGo research query
          </label>
          <input
            id="ddg-query-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void runSearch();
              }
            }}
            placeholder="Search generic topic (e.g., dental clinic website scope checklist)..."
            className="flex-1 bg-transparent py-1.5 text-sm placeholder:text-[#8c8c8c] focus:outline-none"
            style={{ color: 'var(--color-ink-body)' }}
          />
          <button
            type="button"
            onClick={() => void runSearch()}
            disabled={loading}
            className="shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold text-[#141416] transition-colors hover:brightness-105 disabled:opacity-50"
            style={{ background: '#f1f3f5' }}
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t px-2 pt-3" style={{ borderColor: '#363636' }}>
          <span className="text-[11px]" style={{ color: '#8c8c8c' }}>
            Suggested:
          </span>
          {recommended.map((rec) => (
            <button
              key={rec}
              type="button"
              onClick={() => void runSearch(rec)}
              className="rounded-full px-2.5 py-1 text-[11px] transition-colors hover:bg-[#383838]"
              style={{ background: '#323232', color: '#d4d4d4' }}
            >
              {rec}
            </button>
          ))}
        </div>
      </section>

      <p className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--color-muted)' }}>
        <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
        Privacy sanitizer automatically strips emails, phone numbers, URLs, and currency amounts before querying DuckDuckGo.
      </p>

      {error && (
        <div
          className="flex items-center gap-2 rounded-xl border px-4 py-3 text-xs"
          style={{
            borderColor: 'var(--color-danger-border)',
            background: 'var(--color-danger-soft)',
            color: 'var(--color-danger)',
          }}
          role="alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      {data && (
        <section className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs" style={{ borderColor: 'var(--color-unclear-border)', background: 'var(--color-unclear-soft)', color: 'var(--color-unclear)' }}>
            <span>{data.disclaimer}</span>
            <a
              href={data.browser_search_url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex shrink-0 items-center gap-1 font-medium underline"
            >
              Open in browser
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>

          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--color-muted)' }}>
            <span>
              Query: <code className="font-mono text-[#d4d4d4]">{data.query}</code>
              {data.sanitized ? ' (sensitive tokens stripped)' : ''}
            </span>
            <span className="font-mono">{data.source} · {data.results.length} results</span>
          </div>

          {data.results.length === 0 ? (
            <div className="br-card p-6 text-center text-xs" style={{ color: 'var(--color-muted)' }}>
              No inline snippets returned for this query. Click{' '}
              <a
                href={data.browser_search_url}
                target="_blank"
                rel="noreferrer noopener"
                className="underline"
                style={{ color: 'var(--color-primary)' }}
              >
                Open in browser
              </a>{' '}
              to view full DuckDuckGo results directly.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {data.results.map((item, idx) => (
                <a
                  key={`${item.url}-${idx}`}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="br-card group flex flex-col justify-between gap-2 p-4 transition-colors hover:border-[#4b5059]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold leading-snug group-hover:underline" style={{ color: 'var(--color-primary)' }}>
                        {item.title}
                      </h2>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
                    </div>
                    {item.snippet && (
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                        {item.snippet}
                      </p>
                    )}
                  </div>
                  <span className="truncate font-mono text-[10px]" style={{ color: '#6f747c' }}>
                    {item.url}
                  </span>
                </a>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
