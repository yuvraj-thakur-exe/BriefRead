export interface AiToolRecommendation {
  id: string;
  tool: string;
  vendor: string;
  category:
    | 'reasoning'
    | 'fast_llm'
    | 'research'
    | 'coding'
    | 'video'
    | 'design'
    | 'image'
    | 'audio'
    | 'qa';
  best_for: string;
  avoid_for: string;
  strength: string;
  prompt_template: string;
}

export const AI_TOOL_CAPABILITY_CATALOG: AiToolRecommendation[] = [
  {
    id: 'chatgpt',
    tool: 'ChatGPT (OpenAI GPT / o-series)',
    vendor: 'OpenAI',
    category: 'reasoning',
    best_for: 'Product brainstorming, user stories, pricing logic, edge-case critique & structured writing.',
    avoid_for: 'Direct unverified factual claims without citations or heavy multi-file repo edits alone.',
    strength: 'Balanced conversational synthesis, step-by-step planning, and clean PRD/email drafts.',
    prompt_template:
      'Act as a senior product strategist for "{{PROJECT}}". Identify hidden edge cases, draft Option A (Lean MVP) vs Option B (Full Scope), list open questions marked To be confirmed, and output an actionable checklist without inventing prices or dates.',
  },
  {
    id: 'gemini',
    tool: 'Gemini (Pro / Flash / Decision)',
    vendor: 'Google',
    category: 'reasoning',
    best_for: 'Multimodal input (PDFs, screenshots, audio, video), long-context scoping & structured JSON triage.',
    avoid_for: 'Unreviewed brand-final print assets or claiming unquoted client approvals.',
    strength: 'Massive context window, native multimodal ingestion, and calibrated fast decision scoring.',
    prompt_template:
      'Analyze the full request and attachments for "{{PROJECT}}". Separate quote-verified requirements from vague terms and unstated decisions (mark missing facts To be confirmed). Recommend the build order and risk mitigations.',
  },
  {
    id: 'groq',
    tool: 'Groq (openai/gpt-oss-20b)',
    vendor: 'Groq',
    category: 'fast_llm',
    best_for: 'Ultra-low-latency iterations, JSON schema checks, microcopy, quick refactors & CLI docs.',
    avoid_for: 'Image/audio attachments or ambiguous deep architectural trade-offs without context.',
    strength: 'Sub-second inference speed ideal for real-time workspace chat, formatting, and rapid testing loops.',
    prompt_template:
      'For "{{PROJECT}}", produce concise, strictly structured output (no filler): (1) 5 concrete acceptance checks, (2) 3 edge-case unit test cases, (3) clean JSON schema outline. Keep all unknowns labeled To be confirmed.',
  },
  {
    id: 'claude',
    tool: 'Claude (Opus / Sonnet)',
    vendor: 'Anthropic',
    category: 'coding',
    best_for: 'Architecture design, secure multi-file refactoring, nuanced writing & policy/contract review.',
    avoid_for: 'Generating raster video/images or live web search without connected tools.',
    strength: 'High precision on complex TypeScript/Python codebases, subtle security audits, and natural prose.',
    prompt_template:
      'Review the architecture and requirements for "{{PROJECT}}". Propose clean module boundaries, strict runtime validation schemas, security controls (auth, RBAC, SSRF/XSS), and thin verifiable implementation slices. Flag any missing inputs instead of guessing.',
  },
  {
    id: 'perplexity',
    tool: 'Perplexity',
    vendor: 'Perplexity',
    category: 'research',
    best_for: 'Live sourced web research, competitor comparisons, API/library docs & current pricing benchmarks.',
    avoid_for: 'Confidential client data (never paste private messages) or editing code directly.',
    strength: 'Citation-backed live answers that prevent stale library versions and outdated best practices.',
    prompt_template:
      'Compare the top 3 current frameworks/APIs/hosts for building "{{PROJECT}}" in 2026. Provide official source URLs for pricing tiers, rate limits, and limitations. Do not assume private requirements.',
  },
  {
    id: 'cursor_codex',
    tool: 'Cursor / Codex / Antigravity IDE',
    vendor: 'Developer Agents',
    category: 'coding',
    best_for: 'End-to-end repository edits, TypeScript builds, automated tests, and git-safe debugging.',
    avoid_for: 'Unscoped prompts before PRD/DoD/exclusions are locked.',
    strength: 'Direct file access, shell execution, test loops, and deterministic verification.',
    prompt_template:
      'Implement "{{PROJECT}}" incrementally using the exported Prompt and README. Preserve strict TypeScript + Zod validation, add unit tests for core logic, run lint/typecheck/tests/build, and report exact test outputs without fabricating completion.',
  },
  {
    id: 'google_flow',
    tool: 'Google Flow (Veo)',
    vendor: 'Google',
    category: 'video',
    best_for: 'Cinematic B-roll shots, storyboarded video clips, product teasers & motion sequences.',
    avoid_for: 'Exact crisp UI text overlays, legal disclaimers, or long unedited talking-head cuts.',
    strength: 'Consistent cinematic camera motion, lighting continuity, and scene direction.',
    prompt_template:
      'Generate a 16:9 cinematic shot sequence for "{{PROJECT}}": specify exact camera move, lighting mood, color palette tokens, duration per beat, and clean negative space for post-production typography overlays. No embedded gibberish text.',
  },
  {
    id: 'canva',
    tool: 'Canva (Magic Studio)',
    vendor: 'Canva',
    category: 'design',
    best_for: 'Rapid pitch decks, social carousels, thumbnails, client handoff PDFs & editable templates.',
    avoid_for: 'Complex production web design systems, vector icon engineering, or custom software UI.',
    strength: 'Fast drag-and-drop brand kits and easy non-technical client handoff editing.',
    prompt_template:
      'Create an editable brand-kit template brief for "{{PROJECT}}": cover slide/post hierarchy, headline limits (<= 7 words), color hex palette, font pairing, safe margins for 1:1 / 9:16 / 16:9 exports, and placeholder slots for client photography.',
  },
  {
    id: 'stable_diffusion',
    tool: 'Stable Diffusion / Flux / Imagen',
    vendor: 'Open & Hosted Image Models',
    category: 'image',
    best_for: 'Custom textures, concept art, game sprites/backgrounds, stylized product scenes & thumbnails.',
    avoid_for: 'Final vector logos with crisp geometric curves or exact typographic layouts.',
    strength: 'Fine-grained style control, LoRA/seed consistency, local privacy options, and rapid visual exploration.',
    prompt_template:
      'Visual concept prompt for "{{PROJECT}}": subject, composition framing, lighting setup, material texture, consistent HEX color mood, aspect ratio, style reference descriptors. Negative prompt: blurry, watermark, distorted hands, unreadable text, logo artifacts.',
  },
  {
    id: 'elevenlabs',
    tool: 'ElevenLabs / Edge-TTS',
    vendor: 'Audio AI',
    category: 'audio',
    best_for: 'Voiceovers, podcast intros, multilingual narration, and game/video SFX cues.',
    avoid_for: 'Cloning any voice without documented consent.',
    strength: 'Natural pacing, emotional emphasis, and clean export formats for video timelines.',
    prompt_template:
      'Prepare a paced narration script for "{{PROJECT}}" with explicit [pause 0.4s] beats, pronunciation notes, target tone, total duration budget, and separate music/SFX cue list.',
  },
  {
    id: 'figma_ai',
    tool: 'Figma AI',
    vendor: 'Figma',
    category: 'design',
    best_for: 'Interactive UI wireframes, responsive Auto-Layout frames, component states & design tokens.',
    avoid_for: 'Writing backend APIs, database schemas, or security rules.',
    strength: 'Direct developer handoff with spacing, contrast checks, and component variants.',
    prompt_template:
      'Design responsive desktop (1440px) and mobile (390px) frames for "{{PROJECT}}" with empty, loading, error, and success states, 8pt spacing rhythm, WCAG AA contrast tokens, and reusable button/card/form variants.',
  },
  {
    id: 'playwright',
    tool: 'Playwright / Chrome DevTools',
    vendor: 'QA Automation',
    category: 'qa',
    best_for: 'Real browser E2E testing, mobile viewport overflow checks, console errors & accessibility verification.',
    avoid_for: 'Replacing human aesthetic review or real client sign-off.',
    strength: 'Proves interactive user flows actually work in production rather than assuming from JSX.',
    prompt_template:
      'Write Playwright smoke assertions for "{{PROJECT}}" checking initial load, primary user submission, error/empty states, mobile 390x844 horizontal overflow == 0, keyboard focus, and zero console/page errors.',
  },
];

export function buildTailoredAiPlaybook(projectTitle: string, projectKind = 'web') {
  const safeTitle = String(projectTitle || 'Your Project').trim().slice(0, 120) || 'Your Project';
  const priorityOrder: Record<string, string[]> = {
    game: ['gemini', 'claude', 'cursor_codex', 'groq', 'stable_diffusion', 'elevenlabs', 'playwright', 'perplexity', 'chatgpt'],
    video: ['chatgpt', 'google_flow', 'elevenlabs', 'canva', 'stable_diffusion', 'gemini', 'groq', 'perplexity'],
    mobile: ['gemini', 'claude', 'figma_ai', 'cursor_codex', 'groq', 'perplexity', 'playwright', 'canva'],
    design: ['figma_ai', 'canva', 'stable_diffusion', 'chatgpt', 'claude', 'gemini', 'perplexity'],
    web: ['gemini', 'claude', 'cursor_codex', 'groq', 'perplexity', 'figma_ai', 'chatgpt', 'playwright', 'canva'],
  };
  const order = priorityOrder[projectKind] ?? priorityOrder.web!;
  const rankMap = new Map(order.map((id, i) => [id, i]));

  return AI_TOOL_CAPABILITY_CATALOG.slice()
    .sort((a, b) => (rankMap.get(a.id) ?? 99) - (rankMap.get(b.id) ?? 99))
    .map((item) => ({
      ...item,
      tailored_prompt: item.prompt_template.replaceAll('{{PROJECT}}', safeTitle),
    }));
}
