import dns from 'node:dns/promises';
import net from 'node:net';
import { BriefReadyError } from '@/lib/ai/types';
import {
  classifyReaTarget,
  getReaSkillPreset,
  type ReaSkillPreset,
  type ReaTargetKind,
} from '@/lib/domain/rea-skills';

export interface WebsiteObservationSummary {
  url: string;
  final_url: string;
  reachable: boolean;
  status_code?: number;
  title: string;
  meta_description: string;
  og_image?: string;
  headings: string[];
  nav_links: string[];
  sections_detected: string[];
  tech_signals: string[];
  palette_hex: string[];
  external_origins: string[];
  api_hints: string[];
  is_github_repo?: boolean;
  repo_full_name?: string;
  repo_language?: string;
  repo_topics?: string[];
  repo_stars?: number;
  repo_license?: string;
  repo_readme_excerpt?: string;
  repo_files_detected?: string[];
  blocked_or_unavailable_reason?: string;
}

export interface ReferenceStudyReport {
  generated_at: string;
  query: string;
  target_kind: ReaTargetKind;
  rea_skill: ReaSkillPreset;
  website_observation: WebsiteObservationSummary | null;
  observed_evidence: string[];
  inferred_requirements: string[];
  unknowns_to_confirm: string[];
  what_you_need: Array<{
    layer: string;
    items: string[];
  }>;
  best_ai_stack: Array<{
    stage: string;
    tool: string;
    why: string;
  }>;
  reconstruction_plan: Array<{
    phase: string;
    goal: string;
    tasks: string[];
  }>;
  prompts: {
    architecture_prompt: string;
    ui_build_prompt: string;
  };
}

function isPrivateIpAddress(ip: string): boolean {
  const clean = ip.toLowerCase().replace(/^::ffff:/, '');
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map((n) => Number(n));
    const a = parts[0] ?? -1;
    const b = parts[1] ?? -1;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === '::1' || clean === '::') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) return true;
    return false;
  }
  return true;
}

export async function validatePublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'Enter a valid http:// or https:// website URL.',
      status: 400,
      retryable: false,
    });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'Only public http:// and https:// URLs can be studied.',
      status: 400,
      retryable: false,
    });
  }

  if (parsed.username || parsed.password) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'Embedded URL credentials are not permitted.',
      status: 400,
      retryable: false,
    });
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    throw new BriefReadyError({
      code: 'FORBIDDEN',
      message: 'Private or local hostnames cannot be fetched.',
      status: 400,
      retryable: false,
    });
  }

  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Private or loopback IP addresses cannot be fetched.',
        status: 400,
        retryable: false,
      });
    }
    return parsed;
  }

  try {
    const resolved = await dns.lookup(host, { all: true });
    if (!resolved.length || resolved.some((entry) => isPrivateIpAddress(entry.address))) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Target host resolved to a restricted internal IP range.',
        status: 400,
        retryable: false,
      });
    }
  } catch (err) {
    if (err instanceof BriefReadyError) throw err;
    // Allow fetch step to surface clean network/DNS reachability note if lookup transiently fails
  }

  return parsed;
}

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function cleanText(input: string): string {
  return decodeBasicEntities(input.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted-email]');
}

export function extractFirstHttpUrl(text: string): string | null {
  const m = String(text || '').match(/https?:\/\/[^\s<>"'`)\]]+/i);
  if (!m) return null;
  return m[0].replace(/[.,;!?]+$/, '');
}

export function inspectWebsiteHtml(
  html: string,
  finalUrl: string,
  statusCode = 200,
  headerHints: Record<string, string> = {}
): WebsiteObservationSummary {
  const limitedHtml = html.slice(0, 650_000);
  const titleMatch = limitedHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = cleanText(titleMatch?.[1] || '') || new URL(finalUrl).hostname;

  const metaDescMatch =
    limitedHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
    limitedHtml.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i) ||
    limitedHtml.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i);
  const metaDescription = cleanText(metaDescMatch?.[1] || '').slice(0, 320);

  const ogImgMatch = limitedHtml.match(
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["'][^>]*>/i
  );

  const headings: string[] = [];
  for (const hMatch of limitedHtml.matchAll(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const t = cleanText(hMatch[2] || '');
    if (t && t.length >= 3 && t.length <= 140 && !headings.includes(t)) {
      headings.push(t);
    }
    if (headings.length >= 16) break;
  }

  const navLinks: string[] = [];
  const navBlockMatch = limitedHtml.match(/<(?:nav|header)\b[^>]*>([\s\S]{0,40000}?)<\/(?:nav|header)>/i);
  const navHtml = navBlockMatch?.[1] ?? '';
  if (navHtml) {
    for (const aMatch of navHtml.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
      const label = cleanText(aMatch[1] || '');
      if (label && label.length >= 2 && label.length <= 36 && !navLinks.includes(label)) {
        navLinks.push(label);
      }
      if (navLinks.length >= 12) break;
    }
  }

  const lower = limitedHtml.toLowerCase();
  const sectionsDetected: string[] = [];
  const addSection = (cond: boolean, name: string) => {
    if (cond && !sectionsDetected.includes(name)) sectionsDetected.push(name);
  };
  addSection(/<nav\b|<header\b/.test(lower), 'Top Navigation & Header');
  addSection(/\b(get started|start free|sign up|book a demo|try free|launch)\b|<h1\b/.test(lower), 'Hero Section & Primary CTA');
  addSection(/\b(pricing|per month|\/mo|billing|enterprise plan|starter)\b/.test(lower), 'Pricing & Plan Tiers');
  addSection(/\b(sign in|log in|login|oauth|continue with google|password)\b/.test(lower), 'Authentication / User Accounts');
  addSection(/\b(dashboard|workspace|analytics|sidebar|kanban|projects)\b/.test(lower), 'Interactive Workspace / Dashboard');
  addSection(/\b(search|filter|category|categories|sort by)\b|<input[^>]+type=["']search["']/.test(lower), 'Search & Filtering');
  addSection(/<form\b|<textarea\b|\b(contact us|subscribe|newsletter)\b/.test(lower), 'Forms / Lead Capture');
  addSection(/\b(faq|frequently asked|documentation|docs|guides)\b/.test(lower), 'FAQ / Documentation');
  addSection(/\b(add to cart|checkout|product|catalog|wishlist|ecommerce)\b/.test(lower), 'E-Commerce / Cart Flow');
  addSection(/<video\b|youtube\.com|vimeo\.com|\bwatch demo\b/.test(lower), 'Video / Demo Showcase');
  addSection(/<canvas\b|\bwebgl\b|three\.min\.js|phaser/.test(lower), 'Canvas / 3D / Interactive Scene');
  addSection(/<footer\b/.test(lower), 'Site Footer & Policy Links');

  const techSignals: string[] = [];
  const addTech = (cond: boolean, label: string) => {
    if (cond && !techSignals.includes(label)) techSignals.push(label);
  };
  addTech(/_next\/static|__next_data__/i.test(limitedHtml), 'Next.js');
  addTech(/\breact\b|data-reactroot|react-dom/i.test(limitedHtml), 'React');
  addTech(/__nuxt|nuxt\.config|_nuxt\//i.test(limitedHtml), 'Nuxt / Vue');
  addTech(/astro-island|generator["'][^>]+astro/i.test(limitedHtml), 'Astro');
  addTech(/svelte-|__sveltekit/i.test(limitedHtml), 'SvelteKit');
  addTech(/tailwindcss|--tw-|tailwind/i.test(limitedHtml), 'Tailwind CSS');
  addTech(/three(\.module)?(\.min)?\.js/i.test(limitedHtml), 'Three.js / WebGL');
  addTech(/js\.stripe\.com|stripe/i.test(limitedHtml), 'Stripe Payments');
  addTech(/firebaseapp\.com|gstatic\.com\/firebasejs|firebase/i.test(limitedHtml), 'Firebase');
  addTech(/supabase\.co|@supabase/i.test(limitedHtml), 'Supabase');
  addTech(/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(limitedHtml), 'Google Fonts');
  addTech(/<svg\b/i.test(limitedHtml), 'Inline Vector SVGs');
  addTech(/cloudflare|cf-ray/i.test(headerHints.server || '') || Boolean(headerHints['cf-ray']), 'Cloudflare Edge');
  addTech(/vercel/i.test(headerHints.server || '') || Boolean(headerHints['x-vercel-id']), 'Vercel Hosting');

  const paletteMatches = limitedHtml.match(/#[0-9a-fA-F]{6}\b/g) || [];
  const paletteHex = Array.from(new Set(paletteMatches.map((c) => c.toUpperCase()))).slice(0, 8);

  const originSet = new Set<string>();
  const baseHost = new URL(finalUrl).hostname;
  for (const srcMatch of limitedHtml.matchAll(/\b(?:src|href)=["'](https?:\/\/[^"'#\s]+)["']/gi)) {
    const srcHref = srcMatch[1];
    if (!srcHref) continue;
    try {
      const u = new URL(srcHref);
      if (u.hostname !== baseHost) originSet.add(u.origin);
    } catch {
      // ignore malformed URL inside HTML attribute
    }
    if (originSet.size >= 12) break;
  }

  const apiHints = Array.from(
    new Set(
      (limitedHtml.match(/\/api\/[a-z0-9_\-/]+/gi) || []).map((p) => p.slice(0, 80))
    )
  ).slice(0, 10);

  return {
    url: finalUrl,
    final_url: finalUrl,
    reachable: true,
    status_code: statusCode,
    title,
    meta_description: metaDescription,
    ...(ogImgMatch?.[1] ? { og_image: ogImgMatch[1] } : {}),
    headings,
    nav_links: navLinks,
    sections_detected: sectionsDetected,
    tech_signals: techSignals,
    palette_hex: paletteHex,
    external_origins: Array.from(originSet),
    api_hints: apiHints,
  };
}

export function parseGitHubRepoUrl(rawUrl: string): { owner: string; repo: string; webUrl: string } | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.toLowerCase();
    if (host !== 'github.com' && host !== 'www.github.com') return null;
    const parts = u.pathname.replace(/^\/+|\/+$/g, '').split('/');
    if (parts.length < 2) return null;
    const owner = parts[0] ?? '';
    const repo = (parts[1] ?? '').replace(/\.git$/i, '');
    if (!owner || !repo || !/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return null;
    if (['topics', 'orgs', 'users', 'settings', 'marketplace', 'explore', 'search', 'features'].includes(owner.toLowerCase())) {
      return null;
    }
    return { owner, repo, webUrl: `https://github.com/${owner}/${repo}` };
  } catch {
    return null;
  }
}

async function inspectPublicGitHubRepo(
  gh: { owner: string; repo: string; webUrl: string },
  rawUrl: string
): Promise<WebsiteObservationSummary> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8_500);
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'BriefReady-RepoStudy/1.0 (+https://briefready-unitycodes.web.app)',
  };

  let repoMeta: Record<string, unknown> | null = null;
  let rootFiles: string[] = [];
  let readmeText = '';
  let statusCode = 200;

  try {
    const [metaRes, contentsRes, readmeHeadRes] = await Promise.allSettled([
      fetch(`https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}`, {
        signal: controller.signal,
        headers,
      }),
      fetch(`https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents`, {
        signal: controller.signal,
        headers,
      }),
      fetch(`https://raw.githubusercontent.com/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/HEAD/README.md`, {
        signal: controller.signal,
        headers: { 'User-Agent': headers['User-Agent'] },
      }),
    ]);

    if (metaRes.status === 'fulfilled') {
      statusCode = metaRes.value.status;
      if (metaRes.value.ok) {
        repoMeta = (await metaRes.value.json()) as Record<string, unknown>;
      }
    }
    if (contentsRes.status === 'fulfilled' && contentsRes.value.ok) {
      const arr = (await contentsRes.value.json()) as Array<{ name?: string; type?: string }>;
      if (Array.isArray(arr)) {
        rootFiles = arr
          .map((item) => (item?.type === 'dir' ? `${item.name}/` : String(item?.name || '')))
          .filter(Boolean)
          .slice(0, 28);
      }
    }
    if (readmeHeadRes.status === 'fulfilled' && readmeHeadRes.value.ok) {
      readmeText = (await readmeHeadRes.value.text()).slice(0, 28_000);
    } else if (repoMeta && typeof repoMeta.default_branch === 'string') {
      const branchRes = await fetch(
        `https://raw.githubusercontent.com/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/${encodeURIComponent(repoMeta.default_branch)}/README.md`,
        { signal: controller.signal, headers: { 'User-Agent': headers['User-Agent'] } }
      ).catch(() => null);
      if (branchRes?.ok) {
        readmeText = (await branchRes.text()).slice(0, 28_000);
      }
    }

    // Fallback to public HTML page if both GitHub API & raw README were unavailable/rate-limited
    if (!repoMeta && !readmeText) {
      const htmlRes = await fetch(gh.webUrl, {
        signal: controller.signal,
        headers: { Accept: 'text/html', 'User-Agent': headers['User-Agent'] },
      }).catch(() => null);
      if (htmlRes?.ok) {
        const html = (await htmlRes.text()).slice(0, 450_000);
        const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1]
          || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
          || `${gh.owner}/${gh.repo}`;
        const ogDesc = html.match(/<meta[^>]+(?:name=["']description["']|property=["']og:description["'])[^>]+content=["']([^"']+)["']/i)?.[1] || '';
        const articleMatch = html.match(/<article\b[^>]*>([\s\S]{0,18000}?)<\/article>/i);
        readmeText = cleanText(articleMatch?.[1] || '');
        repoMeta = { full_name: `${gh.owner}/${gh.repo}`, description: cleanText(ogDesc), title_fallback: cleanText(ogTitle) };
        statusCode = htmlRes.status;
      }
    }
  } finally {
    clearTimeout(timeoutId);
  }

  const description = cleanText(String(repoMeta?.description ?? ''));
  const primaryLang = repoMeta && typeof repoMeta.language === 'string' ? repoMeta.language : '';
  const topics = Array.isArray(repoMeta?.topics) ? repoMeta.topics.map((t) => String(t)).slice(0, 12) : [];
  const licenseObj = repoMeta?.license as { spdx_id?: string } | undefined;
  const licenseSpdx = licenseObj?.spdx_id && licenseObj.spdx_id !== 'NOASSERTION' ? licenseObj.spdx_id : '';
  const stars = typeof repoMeta?.stargazers_count === 'number' ? repoMeta.stargazers_count : undefined;

  const readmeHeadings: string[] = [];
  for (const hm of readmeText.matchAll(/^#{1,3}\s+(.+)$/gm)) {
    const cleanH = cleanText(hm[1] || '');
    if (cleanH && !readmeHeadings.includes(cleanH)) readmeHeadings.push(cleanH);
    if (readmeHeadings.length >= 14) break;
  }

  const corpus = [description, primaryLang, topics.join(' '), rootFiles.join(' '), readmeText].join(' ').toLowerCase();
  const techSignals: string[] = [];
  const addTech = (cond: boolean, lbl: string) => {
    if (cond && !techSignals.includes(lbl)) techSignals.push(lbl);
  };
  if (primaryLang) addTech(true, primaryLang);
  addTech(/\b(macos|mac os|darwin|apple silicon|appkit|swiftui|xcode|\.xcodeproj)\b/.test(corpus), 'macOS / Apple Platform');
  addTech(/\b(swift|package\.swift)\b/.test(corpus), 'Swift');
  addTech(/\b(accessibility|axuielement|screen recording|screencapturekit)\b/.test(corpus), 'OS Accessibility & Screen Capture');
  addTech(/\b(voice|whisper|speech|microphone|audio|tts)\b/.test(corpus), 'Voice / Speech Pipeline');
  addTech(/\b(openai|anthropic|claude|gemini|groq|ollama|openrouter|llm|vision|vlm)\b/.test(corpus), 'Multi-Model AI / Vision Agent');
  addTech(/\b(electron|tauri)\b/.test(corpus), 'Desktop App Shell (Electron / Tauri)');
  addTech(/\b(typescript|tsconfig\.json|package\.json)\b/.test(corpus), 'TypeScript / Node.js');
  addTech(/\b(next\.js|nextjs)\b/.test(corpus), 'Next.js');
  addTech(/\b(react)\b/.test(corpus), 'React');
  addTech(/\b(python|pyproject\.toml|requirements\.txt|fastapi)\b/.test(corpus), 'Python');
  addTech(/\b(rust|cargo\.toml)\b/.test(corpus), 'Rust');
  addTech(/\b(docker|dockerfile)\b/.test(corpus), 'Docker');

  const archCapabilities: string[] = [];
  const addCap = (cond: boolean, lbl: string) => {
    if (cond && !archCapabilities.includes(lbl)) archCapabilities.push(lbl);
  };
  addCap(/\b(voice|speech|talk|whisper|audio)\b/.test(corpus), 'Voice Command Capture & Transcription');
  addCap(/\b(screen|screenshot|screencapture|vision|display)\b/.test(corpus), 'Screen Capture & Visual Grounding');
  addCap(/\b(click|mouse|keyboard|accessibility|axuielement|action|gui)\b/.test(corpus), 'OS UI Automation & Input Control');
  addCap(/\b(any model|provider|openai|claude|gemini|ollama|api key)\b/.test(corpus), 'Pluggable LLM / Vision Provider Layer');
  addCap(/\b(menu bar|settings|overlay|hud|hotkey|shortcut)\b/.test(corpus), 'Desktop Overlay / Hotkey & Preferences UI');
  if (rootFiles.length) addCap(true, `Repository Structure (${rootFiles.slice(0, 6).join(', ')})`);

  const readmeExcerpt = cleanText(readmeText.slice(0, 1200));
  const reachable = Boolean(repoMeta || readmeText || rootFiles.length);

  return {
    url: rawUrl,
    final_url: gh.webUrl,
    reachable,
    status_code: statusCode,
    title: `${gh.owner}/${gh.repo}${description ? ` — ${description.slice(0, 90)}` : ''}`,
    meta_description: description || readmeExcerpt.slice(0, 260),
    headings: readmeHeadings.length ? readmeHeadings : [`GitHub Repository: ${gh.owner}/${gh.repo}`],
    nav_links: rootFiles.slice(0, 10),
    sections_detected: archCapabilities.length ? archCapabilities : ['Source Repository Architecture'],
    tech_signals: techSignals,
    palette_hex: [],
    external_origins: ['https://api.github.com', 'https://raw.githubusercontent.com'],
    api_hints: [],
    is_github_repo: true,
    repo_full_name: `${gh.owner}/${gh.repo}`,
    ...(primaryLang ? { repo_language: primaryLang } : {}),
    ...(topics.length ? { repo_topics: topics } : {}),
    ...(stars !== undefined ? { repo_stars: stars } : {}),
    ...(licenseSpdx ? { repo_license: licenseSpdx } : {}),
    ...(readmeExcerpt ? { repo_readme_excerpt: readmeExcerpt } : {}),
    ...(rootFiles.length ? { repo_files_detected: rootFiles } : {}),
    ...(!reachable ? { blocked_or_unavailable_reason: 'GitHub repository could not be read (private repo or rate limit).' } : {}),
  };
}

export async function fetchSafePublicWebsite(rawUrl: string): Promise<WebsiteObservationSummary> {
  const normalizedUrl = parseGitHubRepoUrl(rawUrl)?.webUrl ?? rawUrl;
  let currentUrl = await validatePublicHttpUrl(normalizedUrl);
  const ghRepo = parseGitHubRepoUrl(currentUrl.toString());
  if (ghRepo) {
    return inspectPublicGitHubRepo(ghRepo, rawUrl);
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8_500);

  try {
    let hops = 0;
    while (hops <= 3) {
      const res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'User-Agent': 'BriefReady-ReferenceStudy/1.0 (+https://briefready-unitycodes.web.app)',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) break;
        const resolved = new URL(loc, currentUrl);
        currentUrl = await validatePublicHttpUrl(resolved.toString());
        hops += 1;
        continue;
      }

      if (!res.ok) {
        return {
          url: rawUrl,
          final_url: currentUrl.toString(),
          reachable: false,
          status_code: res.status,
          title: currentUrl.hostname,
          meta_description: '',
          headings: [],
          nav_links: [],
          sections_detected: [],
          tech_signals: [],
          palette_hex: [],
          external_origins: [],
          api_hints: [],
          blocked_or_unavailable_reason: `Remote server responded with HTTP ${res.status}. Treat layout/architecture details below as baseline recommendations until manually reviewed.`,
        };
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawText = (await res.text()).slice(0, 1_500_000);
      if (!contentType.includes('html') && !rawText.includes('<html') && !rawText.includes('<body')) {
        return {
          url: rawUrl,
          final_url: currentUrl.toString(),
          reachable: true,
          status_code: res.status,
          title: currentUrl.hostname,
          meta_description: cleanText(rawText.slice(0, 260)),
          headings: [],
          nav_links: [],
          sections_detected: ['Non-HTML / API or Asset Response'],
          tech_signals: [contentType || 'Non-HTML Endpoint'],
          palette_hex: [],
          external_origins: [],
          api_hints: [],
        };
      }

      const headerHints: Record<string, string> = {};
      for (const h of ['server', 'x-powered-by', 'cf-ray', 'x-vercel-id']) {
        const v = res.headers.get(h);
        if (v) headerHints[h] = v;
      }
      return inspectWebsiteHtml(rawText, currentUrl.toString(), res.status, headerHints);
    }

    return {
      url: rawUrl,
      final_url: currentUrl.toString(),
      reachable: false,
      title: currentUrl.hostname,
      meta_description: '',
      headings: [],
      nav_links: [],
      sections_detected: [],
      tech_signals: [],
      palette_hex: [],
      external_origins: [],
      api_hints: [],
      blocked_or_unavailable_reason: 'Exceeded maximum safe redirect hops (3).',
    };
  } catch (err) {
    if (err instanceof BriefReadyError) throw err;
    return {
      url: rawUrl,
      final_url: currentUrl.toString(),
      reachable: false,
      title: currentUrl.hostname,
      meta_description: '',
      headings: [],
      nav_links: [],
      sections_detected: [],
      tech_signals: [],
      palette_hex: [],
      external_origins: [],
      api_hints: [],
      blocked_or_unavailable_reason:
        err instanceof Error && err.name === 'AbortError'
          ? 'Target website timed out after 8.5s.'
          : 'Could not connect to target URL from server.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function buildReferenceStudyReport(options: {
  query: string;
  url?: string | null;
  targetKind?: ReaTargetKind | 'auto';
  observation?: WebsiteObservationSummary | null;
}): ReferenceStudyReport {
  const obs = options.observation ?? null;
  const inferredInput = [
    options.query,
    obs?.title,
    obs?.meta_description,
    obs?.repo_language,
    ...(obs?.repo_topics ?? []),
    ...(obs?.sections_detected ?? []),
    ...(obs?.tech_signals ?? []),
    obs?.repo_readme_excerpt,
  ]
    .filter(Boolean)
    .join(' ');
  const kind = classifyReaTarget(inferredInput, options.url || obs?.url, options.targetKind);
  const skill = getReaSkillPreset(kind);

  const observedEvidence: string[] = [];
  if (obs) {
    if (obs.reachable) {
      if (obs.is_github_repo) {
        observedEvidence.push(
          `Inspected GitHub repository ${obs.repo_full_name || obs.final_url}${obs.repo_language ? ` (primary language: ${obs.repo_language})` : ''}${obs.repo_license ? ` [${obs.repo_license}]` : ''}.`
        );
        if (obs.meta_description) observedEvidence.push(`Repository summary: "${obs.meta_description}".`);
        if (obs.repo_files_detected?.length) observedEvidence.push(`Root files observed: ${obs.repo_files_detected.slice(0, 12).join(', ')}.`);
        if (obs.headings.length) observedEvidence.push(`README sections: ${obs.headings.slice(0, 8).join(' | ')}.`);
        if (obs.sections_detected.length) observedEvidence.push(`Core system capabilities detected: ${obs.sections_detected.join(', ')}.`);
        if (obs.tech_signals.length) observedEvidence.push(`Detected stack & frameworks: ${obs.tech_signals.join(', ')}.`);
      } else {
        observedEvidence.push(`Fetched ${obs.final_url} (HTTP ${obs.status_code ?? 200}): title "${obs.title}".`);
        if (obs.meta_description) observedEvidence.push(`Meta description: "${obs.meta_description}".`);
        if (obs.nav_links.length) observedEvidence.push(`Navigation labels observed: ${obs.nav_links.join(', ')}.`);
        if (obs.headings.length) observedEvidence.push(`Key headings observed: ${obs.headings.slice(0, 6).join(' | ')}.`);
        if (obs.sections_detected.length) observedEvidence.push(`UI sections detected: ${obs.sections_detected.join(', ')}.`);
        if (obs.tech_signals.length) observedEvidence.push(`Frontend/hosting signals detected: ${obs.tech_signals.join(', ')}.`);
        if (obs.api_hints.length) observedEvidence.push(`Observed API path hints: ${obs.api_hints.join(', ')}.`);
      }
    } else {
      observedEvidence.push(
        `Public URL check for ${obs.url} did not return accessible details (${obs.blocked_or_unavailable_reason || 'unavailable'}). No internals fabricated.`
      );
    }
  } else {
    observedEvidence.push(`Blueprint playbook loaded: ${skill.name}. Focus: ${skill.first_tool_or_command}.`);
  }

  const hasAuth = obs?.sections_detected.includes('Authentication / User Accounts') ?? false;
  const hasPricing = obs?.sections_detected.includes('Pricing & Plan Tiers') ?? false;
  const hasDashboard = obs?.sections_detected.includes('Interactive Workspace / Dashboard') ?? false;
  const hasCart = obs?.sections_detected.includes('E-Commerce / Cart Flow') ?? false;
  const hasCanvas = obs?.sections_detected.includes('Canvas / 3D / Interactive Scene') ?? false;

  const inferredRequirements: string[] = [
    ...skill.recommended_stack.slice(0, 2).map((s) => `Inferred architecture option: ${s}`),
  ];
  if (hasAuth) inferredRequirements.push('User authentication, protected routes, and session persistence.');
  if (hasPricing || hasCart) inferredRequirements.push('Server-verified plans/catalog and webhook-backed checkout.');
  if (hasDashboard) inferredRequirements.push('Persistent project/workspace state, search, and CRUD API handlers.');
  if (hasCanvas) inferredRequirements.push('Hardware-accelerated Canvas/WebGL loop with asset preloading & mobile controls.');
  if (obs?.is_github_repo && kind === 'desktop_native') {
    inferredRequirements.push('OS permission prompts (Screen Recording, Accessibility/Input Control, Microphone) plus local-first model/API key configuration.');
  }

  const unknownsToConfirm = [
    ...skill.unknowns_boundary,
    ...(obs?.is_github_repo
      ? ['Exact target OS compatibility (macOS only vs cross-platform Windows/Linux), local vs cloud model runtime, and license reuse rules (To be confirmed).']
      : ['Budget, target launch deadline, revision limit, and original brand copy/assets (To be confirmed).']),
  ];

  const whatYouNeed: Array<{ layer: string; items: string[] }> = obs?.is_github_repo
    ? [
        {
          layer: kind === 'desktop_native' || kind === 'software_js' ? 'Desktop Runtime & OS Permissions' : 'Core Application Runtime',
          items: [
            obs.repo_language ? `Primary stack observed: ${obs.repo_language} (${obs.tech_signals.slice(0, 4).join(', ') || 'native modules'})` : skill.recommended_stack[0]!,
            ...(obs.sections_detected.length ? [`Capabilities to rebuild cleanly: ${obs.sections_detected.slice(0, 4).join(', ')}`] : ['Clean-room modular shell + user permission prompts']),
          ],
        },
        {
          layer: 'AI / Model Integration Layer',
          items: [
            'Provider-agnostic adapter with strict output schemas & human confirmation gates before destructive OS actions',
            'Rate limiting, encrypted local credential storage & model failover',
          ],
        },
        {
          layer: 'Source Build & Packaging',
          items: [
            ...(obs.repo_files_detected?.length ? [`Inspect build manifests (${obs.repo_files_detected.filter((f) => /package|swift|cargo|pyproject|docker|cmake|xcode/i.test(f)).slice(0, 5).join(', ') || 'root project manifests'})`] : ['Target OS build toolchain & reproducible dev setup']),
            'Installer packaging, OS signing / notarization & environment template (.env.example)',
          ],
        },
        {
          layer: 'Verification & Safety Controls',
          items: [
            'Separate observed repository features from unverified runtime requirements (To be confirmed)',
            'Safe action preview / confirmation toggle + automated unit & integration tests',
          ],
        },
      ]
    : [
        {
          layer: 'Frontend & Experience',
          items: [
            ...(obs?.sections_detected.length
              ? [`Pages/sections parity: ${obs.sections_detected.slice(0, 5).join(', ')}`]
              : ['Original layout shell, design tokens, light/dark accessibility & responsive mobile drawer']),
            hasCanvas ? 'Canvas / Three.js / Phaser engine + 60fps state loop' : 'Semantic typography, keyboard nav & empty/loading/error states',
          ],
        },
        {
          layer: 'Backend & APIs',
          items: [
            'Rate-limited validated REST/RPC API handlers (Zod schema checks + SSRF/XSS guards)',
            ...(hasAuth ? ['Session verification + role/workspace authorization rules'] : ['Clean validation & extensible API surface']),
            ...(hasCart || hasPricing ? ['Stripe/payment checkout session + signed webhook handler'] : []),
          ],
        },
        {
          layer: 'Database, Storage & Deployment',
          items: [
            'Database schema + migrations (Supabase PostgreSQL / MongoDB) for persistent user records',
            'Object storage for user uploads/media (signed URLs) + CI/CD (Vercel / Firebase)',
          ],
        },
        {
          layer: 'Verification & QA',
          items: [
            'Evidence vs Inferred requirements vs Unknowns checklist (zero invented assumptions)',
            'Unit/integration tests + headless browser desktop & 390px mobile verification',
          ],
        },
      ];

  const phase1Tasks = [
    `Confirm target scope, brand identity, and unknowns (${obs ? obs.title : skill.name})`,
    `Create design tokens, navigation shell, and core ${hasDashboard ? 'workspace' : 'landing'} wireframes`,
    'Set up TypeScript + Zod API validation + health check endpoint',
  ];
  const phase2Tasks = [
    hasAuth ? 'Implement Google/email auth & session middleware' : 'Build primary interactive workflow & state persistence',
    obs?.sections_detected.length ? `Implement core sections (${obs.sections_detected.slice(0, 3).join(', ')})` : `Complete blueprint step: ${skill.first_tool_or_command}`,
    'Run unit tests, security scan & mobile responsiveness check before launch',
  ];

  const targetSummary = obs
    ? `Reference URL: ${obs.final_url} (${obs.title}). Observed sections: ${obs.sections_detected.join(', ') || 'baseline layout'}. Observed tech: ${obs.tech_signals.join(', ') || 'to be selected'}.`
    : `Target type: ${skill.name}. Request: ${options.query}.`;

  const architecturePrompt = [
    `Build an original, production-ready ${skill.id.replace('_', ' ')} inspired functionally by: ${targetSummary}`,
    '',
    'Strict Engineering & Scoping Boundaries:',
    '- Do NOT copy proprietary branding, logos, text, or trademarked media from any reference site.',
    '- Separate observed requirements from unconfirmed business parameters (pricing, SLAs, third-party credentials = To be confirmed).',
    `- Follow Website & Product Study Pipeline (${skill.name}):`,
    ...skill.inspection_pipeline.map((step, i) => `  ${i + 1}. ${step}`),
    '',
    'Required Layers:',
    ...whatYouNeed.map((w) => `- ${w.layer}: ${w.items.join('; ')}`),
    '',
    'Deliverables: Typed schema contracts, modular components, API validation, automated tests, and responsive mobile + desktop QA.',
  ].join('\n');

  const uiBuildPrompt = [
    `Design and implement the UI for our original project (${obs?.title || options.query}).`,
    obs?.nav_links.length ? `Suggested information architecture slots: ${obs.nav_links.join(' | ')}.` : '',
    obs?.headings.length ? `Structural hierarchy inspiration (rewrite copy cleanly for our brand): ${obs.headings.slice(0, 5).join(' -> ')}.` : '',
    obs?.palette_hex.length ? `Reference contrast cues inspected (adapt to our own semantic tokens): ${obs.palette_hex.slice(0, 5).join(', ')}.` : '',
    'Ensure WCAG AA contrast, zero amateur emojis, clean SVG vector icons, zero horizontal overflow at 390px mobile, and crisp interactive empty/loading/error states.',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    generated_at: new Date().toISOString(),
    query: options.query,
    target_kind: kind,
    rea_skill: skill,
    website_observation: obs,
    observed_evidence: observedEvidence,
    inferred_requirements: inferredRequirements,
    unknowns_to_confirm: unknownsToConfirm,
    what_you_need: whatYouNeed,
    best_ai_stack: skill.best_ai_roles,
    reconstruction_plan: [
      { phase: 'Phase 1 · Option A (Core Foundation)', goal: 'Lock decisions, architecture & lean working vertical slice', tasks: phase1Tasks },
      { phase: 'Phase 2 · Option B (Full Feature Parity & QA)', goal: 'Complete integrations, polish, tests & launch checks', tasks: phase2Tasks },
    ],
    prompts: {
      architecture_prompt: architecturePrompt,
      ui_build_prompt: uiBuildPrompt,
    },
  };
}
