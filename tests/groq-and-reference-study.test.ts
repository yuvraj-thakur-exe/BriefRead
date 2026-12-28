import { describe, expect, it, vi } from 'vitest';
import { GroqProvider } from '@/lib/ai/providers/groq';
import { classifyReaTarget, REA_SKILL_PRESETS } from '@/lib/domain/rea-skills';
import {
  buildReferenceStudyReport,
  extractFirstHttpUrl,
  inspectWebsiteHtml,
  parseGitHubRepoUrl,
  validatePublicHttpUrl,
} from '@/lib/domain/reference-study';
import { GET as getRefStudy, POST as postRefStudy } from '@/app/api/reference-study/route';
import { executeChatTurn } from '@/app/api/ai/chat/route';

describe('GroqProvider + openai/gpt-oss-20b & Responses fallback', () => {
  it('defaults to openai/gpt-oss-20b and falls back cleanly from 400 chat/completions to /openai/v1/responses', async () => {
    const provider = new GroqProvider({ apiKey: 'test-groq-key' });
    expect(provider.model).toBe('openai/gpt-oss-20b');
    expect(provider.isConfigured()).toBe(true);

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: 'json_validate_failed' } }), { status: 400 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            output_text: '{"reply":"Fast Groq response ok"}',
          }),
          { status: 200 }
        )
      );

    try {
      const out = await provider.generateStructured({
        systemPrompt: 'Return JSON',
        userPrompt: 'Say hi',
        reasoningMode: 'lite',
        timeoutMs: 5000,
      });
      expect(out.provider).toBe('groq');
      expect(out.model).toBe('openai/gpt-oss-20b');
      expect(out.rawText).toContain('Fast Groq response ok');
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/openai/v1/responses');
    } finally {
      fetchMock.mockRestore();
    }
  });
});

describe('Website Inspector, SSRF Guard & REA Skills', () => {
  it('rejects private/loopback/internal hosts and embedded credentials in validatePublicHttpUrl', async () => {
    await expect(validatePublicHttpUrl('http://127.0.0.1:8080/admin')).rejects.toMatchObject({ status: 400 });
    await expect(validatePublicHttpUrl('http://localhost:3000')).rejects.toMatchObject({ status: 400 });
    await expect(validatePublicHttpUrl('http://169.254.169.254/latest/meta-data')).rejects.toMatchObject({ status: 400 });
    await expect(validatePublicHttpUrl('http://192.168.1.50')).rejects.toMatchObject({ status: 400 });
    await expect(validatePublicHttpUrl('https://user:pass@example.com')).rejects.toMatchObject({ status: 400 });
    await expect(validatePublicHttpUrl('ftp://example.com/file')).rejects.toMatchObject({ status: 400 });
  });

  it('extracts grounded sections, headings, palette, tech clues & redacts emails from HTML', () => {
    const sampleHtml = `<!doctype html><html><head>
      <title>Acme Flow — Team Pricing & Workspace</title>
      <meta name="description" content="Collaborative SaaS workspace contact sales@acme.example">
      <link rel="stylesheet" href="https://cdn.tailwindcss.com/app.css">
      <style>:root { --accent: #39765B; --bg: #F5F2EA; }</style>
    </head><body>
      <header><nav><a href="/features">Features</a><a href="/pricing">Pricing</a><a href="/login">Sign in</a></nav></header>
      <h1>Automate Client Handoffs</h1>
      <h2>Simple Transparent Pricing</h2>
      <section><button>Start free</button><div class="dashboard">Workspace</div><canvas id="scene"></canvas></section>
      <script src="/_next/static/chunks/main.js"></script>
      <script>fetch('/api/projects');</script>
    </body></html>`;

    const obs = inspectWebsiteHtml(sampleHtml, 'https://acme.example/', 200, { 'x-vercel-id': 'iad1::1' });
    expect(obs.title).toContain('Acme Flow');
    expect(obs.meta_description).toContain('[redacted-email]');
    expect(obs.nav_links).toEqual(['Features', 'Pricing', 'Sign in']);
    expect(obs.headings).toContain('Automate Client Handoffs');
    expect(obs.sections_detected).toContain('Pricing & Plan Tiers');
    expect(obs.sections_detected).toContain('Authentication / User Accounts');
    expect(obs.sections_detected).toContain('Canvas / 3D / Interactive Scene');
    expect(obs.tech_signals).toEqual(expect.arrayContaining(['Next.js', 'Tailwind CSS', 'Vercel Hosting']));
    expect(obs.palette_hex).toContain('#39765B');
    expect(obs.api_hints).toContain('/api/projects');
  });

  it('classifies REA targets cleanly across software, mobile, desktop, API, and games', () => {
    expect(classifyReaTarget('Study this Android APK Flutter shopping app')).toBe('mobile_app');
    expect(classifyReaTarget('Build an Electron desktop code editor with ASAR plugins')).toBe('software_js');
    expect(classifyReaTarget('Reverse engineer a native Windows .exe binary CLI')).toBe('desktop_native');
    expect(classifyReaTarget('Build a multiplayer WebGL battle royale game')).toBe('game_interactive');
    expect(classifyReaTarget('Voice + screen agent for macOS that works with any model')).toBe('desktop_native');
    expect(classifyReaTarget('Inspect REST API and MCP webhook pipeline')).toBe('api_service');
    expect(Object.keys(REA_SKILL_PRESETS)).toHaveLength(6);
    expect(extractFirstHttpUrl('I want a site like https://linear.app/features please')).toBe('https://linear.app/features');
    expect(parseGitHubRepoUrl('https://github.com/walidboulanouar/freefall.git')).toEqual({
      owner: 'walidboulanouar',
      repo: 'freefall',
      webUrl: 'https://github.com/walidboulanouar/freefall',
    });

    const ghRep = buildReferenceStudyReport({
      query: 'Study https://github.com/walidboulanouar/freefall.git',
      url: 'https://github.com/walidboulanouar/freefall.git',
      observation: {
        url: 'https://github.com/walidboulanouar/freefall.git',
        final_url: 'https://github.com/walidboulanouar/freefall',
        reachable: true,
        status_code: 200,
        title: 'walidboulanouar/freefall — Voice + screen agent for macOS',
        meta_description: 'Talk, it clicks. Voice + screen agent for macOS that works with any model.',
        headings: ['Features', 'Permissions', 'Architecture'],
        nav_links: ['Package.swift', 'Sources/', 'README.md'],
        sections_detected: ['Voice Command Capture & Transcription', 'Screen Capture & Visual Grounding', 'OS UI Automation & Input Control'],
        tech_signals: ['Swift', 'macOS / Apple Platform', 'OS Accessibility & Screen Capture'],
        palette_hex: [],
        external_origins: ['https://api.github.com'],
        api_hints: [],
        is_github_repo: true,
        repo_full_name: 'walidboulanouar/freefall',
        repo_language: 'Swift',
        repo_files_detected: ['Package.swift', 'Sources/', 'README.md'],
      },
    });
    expect(ghRep.target_kind).toBe('desktop_native');
    expect(ghRep.what_you_need.some((w) => /Desktop Runtime & OS Permissions/.test(w.layer))).toBe(true);
    expect(ghRep.observed_evidence.join(' ')).toContain('walidboulanouar/freefall');
  });

  it('returns REA skills catalog on GET /api/reference-study and blocks SSRF on POST', async () => {
    const getRes = await getRefStudy(new Request('http://127.0.0.1:3000/api/reference-study'));
    expect(getRes.status).toBe(200);
    const catalog = await getRes.json();
    expect(catalog.skills.length).toBe(6);

    const ssrfRes = await postRefStudy(
      new Request('http://127.0.0.1:3000/api/reference-study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'Study http://127.0.0.1:3000', url: 'http://127.0.0.1:3000' }),
      })
    );
    expect(ssrfRes.status).toBe(400);

    const planRes = await postRefStudy(
      new Request('http://127.0.0.1:3000/api/reference-study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'Build an Electron markdown desktop app like Obsidian', target_kind: 'software_js' }),
      })
    );
    expect(planRes.status).toBe(200);
    const report = await planRes.json();
    expect(report.target_kind).toBe('software_js');
    expect(report.rea_skill.first_tool_or_command).toContain('preload');
    expect(report.what_you_need.length).toBeGreaterThanOrEqual(3);
    expect(report.prompts.architecture_prompt).toContain('Study Pipeline');
  });

  it('executes /api/ai/chat with preferred_provider groq and Study Any Website context cleanly', async () => {
    const groqFake = {
      id: 'groq' as const,
      model: 'openai/gpt-oss-20b',
      isConfigured: () => true,
      generateStructured: async () => ({
        rawText: JSON.stringify({ reply: 'Fast Groq reply using REA framework.', follow_ups: ['Push plan to Tasks'] }),
        provider: 'groq' as const,
        model: 'openai/gpt-oss-20b',
        durationMs: 12,
      }),
    };

    const out = await executeChatTurn(
      {
        message: 'Study an Android Flutter delivery app with Study Any Website',
        mode: 'lite',
        preferred_provider: 'groq',
      },
      {
        skipKeyHydration: true,
        skipWebLookup: true,
        routerOptions: { providers: { groq: groqFake } },
      }
    );

    expect(out.provider).toBe('groq');
    expect(out.model).toBe('openai/gpt-oss-20b');
    expect(out.reference_study?.target_kind).toBe('mobile_app');
  });
});
