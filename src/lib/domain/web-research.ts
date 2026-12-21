import type { BriefResponse, ProjectType } from '@/lib/schemas/brief';

export interface ResearchResultItem {
  title: string;
  url: string;
  snippet: string;
}

export interface ResearchResponse {
  query: string;
  sanitized: boolean;
  source: 'duckduckgo_html' | 'duckduckgo_instant_api' | 'browser_link_only';
  browser_search_url: string;
  results: ResearchResultItem[];
  disclaimer: string;
}

const DEFAULT_PROJECT_QUERIES: Record<ProjectType, string> = {
  website: 'website development scope of work checklist deliverables acceptance criteria',
  video_production: 'video production project brief checklist revisions licensing deliverables',
  branding_design: 'brand identity logo design project scope checklist file formats revisions',
  mobile_app: 'mobile app development requirements checklist discovery scope of work',
  other: 'freelance project scope of work checklist definition of done change order',
};

/**
 * Strips emails, phone numbers, URLs, currency figures, and excessive length
 * so confidential client identifiers are never transmitted to public search.
 */
export function sanitizeSearchQuery(rawQuery: string): { query: string; sanitized: boolean } {
  const original = rawQuery.trim();
  let cleaned = original
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/(?:[$₹€£]\s?\d[\d,.]*|\b\d[\d,.]*\s?(?:usd|inr|eur|gbp|dollars|rupees)\b)/gi, '')
    .replace(/(?:\+?\d[\d\s\-()]{7,}\d)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > 100) {
    cleaned = cleaned.slice(0, 100).trim();
  }

  return {
    query: cleaned || 'project scope of work checklist',
    sanitized: cleaned !== original,
  };
}

export function buildRecommendedResearchQueries(brief: BriefResponse | null): string[] {
  if (!brief) {
    return [
      DEFAULT_PROJECT_QUERIES.website,
      DEFAULT_PROJECT_QUERIES.branding_design,
      DEFAULT_PROJECT_QUERIES.mobile_app,
      DEFAULT_PROJECT_QUERIES.video_production,
    ];
  }

  const base = DEFAULT_PROJECT_QUERIES[brief.decision_gate.project_type];
  const queries = [base];
  const topMissing = brief.missing_decisions
    .filter((m) => !m.dismissed)
    .slice(0, 2)
    .map((m) => m.field.toLowerCase());

  if (topMissing.length > 0) {
    const q = sanitizeSearchQuery(
      `${brief.decision_gate.project_type.replace('_', ' ')} ${topMissing.join(' ')} standard checklist`
    ).query;
    queries.push(q);
  }

  queries.push('project scope creep change order template freelance agency');
  return Array.from(new Set(queries));
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function unwrapDuckDuckGoUrl(rawHref: string): string {
  const decoded = decodeHtmlEntities(rawHref);
  try {
    const parsed = new URL(decoded.startsWith('//') ? `https:${decoded}` : decoded);
    const target = parsed.searchParams.get('uddg');
    if (target) {
      return decodeURIComponent(target);
    }
    return parsed.toString();
  } catch {
    return decoded;
  }
}

export function parseDuckDuckGoHtml(html: string, maxResults = 6): ResearchResultItem[] {
  const linkMatches = [
    ...html.matchAll(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi),
  ];
  const snippetMatches = [
    ...html.matchAll(/<(?:a|div)[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div)>/gi),
  ];

  const items: ResearchResultItem[] = [];
  const limit = Math.min(linkMatches.length, maxResults);

  for (let i = 0; i < limit; i += 1) {
    const rawHref = linkMatches[i]?.[1] ?? '';
    const rawTitle = linkMatches[i]?.[2] ?? '';
    const rawSnippet = snippetMatches[i]?.[1] ?? '';
    const url = unwrapDuckDuckGoUrl(rawHref);
    const title = stripTags(rawTitle);
    const snippet = stripTags(rawSnippet);

    if (!title || !/^https?:\/\//i.test(url)) continue;
    items.push({ title, url, snippet });
  }

  return items;
}

/**
 * Free, zero-API-key DuckDuckGo web search helper using standard HTML form POST,
 * with fallback to the official DuckDuckGo Instant Answer JSON API.
 * Strictly returns public reference links (never mutates client requirements).
 */
export async function searchDuckDuckGoFree(
  rawQuery: string,
  maxResults = 6
): Promise<ResearchResponse> {
  const { query, sanitized } = sanitizeSearchQuery(rawQuery);
  const browserSearchUrl = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
  const disclaimer =
    'External industry reference only — NOT a confirmed client requirement. Human review required before adding to scope.';

  // Primary: standard DuckDuckGo HTML search endpoint (no API key required)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7_000);
  try {
    const res = await fetch('https://html.duckduckgo.com/html/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html',
      },
      body: `q=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    if (res.ok) {
      const html = await res.text();
      const parsed = parseDuckDuckGoHtml(html, maxResults);
      if (parsed.length > 0) {
        return {
          query,
          sanitized,
          source: 'duckduckgo_html',
          browser_search_url: browserSearchUrl,
          results: parsed,
          disclaimer,
        };
      }
    }
  } catch {
    // Fall through to Instant Answer API
  } finally {
    clearTimeout(timer);
  }

  // Secondary: official free DuckDuckGo Instant Answer JSON API
  const apiController = new AbortController();
  const apiTimer = setTimeout(() => apiController.abort(), 5_000);
  try {
    const apiRes = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
      { signal: apiController.signal }
    );
    if (apiRes.ok) {
      const data = (await apiRes.json()) as {
        Heading?: string;
        AbstractText?: string;
        AbstractURL?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };
      const items: ResearchResultItem[] = [];
      if (data.AbstractText && data.AbstractURL) {
        items.push({
          title: data.Heading || query,
          url: data.AbstractURL,
          snippet: data.AbstractText,
        });
      }
      for (const topic of data.RelatedTopics ?? []) {
        if (items.length >= maxResults) break;
        if (topic.Text && topic.FirstURL && /^https?:\/\//i.test(topic.FirstURL)) {
          items.push({
            title: topic.Text.split(' - ')[0]?.slice(0, 90) || topic.FirstURL,
            url: topic.FirstURL,
            snippet: topic.Text,
          });
        }
      }
      if (items.length > 0) {
        return {
          query,
          sanitized,
          source: 'duckduckgo_instant_api',
          browser_search_url: browserSearchUrl,
          results: items,
          disclaimer,
        };
      }
    }
  } catch {
    // Fall through to browser link only
  } finally {
    clearTimeout(apiTimer);
  }

  return {
    query,
    sanitized,
    source: 'browser_link_only',
    browser_search_url: browserSearchUrl,
    results: [],
    disclaimer,
  };
}
