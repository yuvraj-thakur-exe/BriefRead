export type WebsiteBlueprintKind =
  | 'website'
  | 'software_js'
  | 'desktop_native'
  | 'mobile_app'
  | 'api_service'
  | 'game_interactive';

export type ReaTargetKind = WebsiteBlueprintKind;

export interface StudySkillPreset {
  id: WebsiteBlueprintKind;
  name: string;
  tagline: string;
  when_to_use: string;
  first_tool_or_command: string;
  inspection_pipeline: string[];
  evidence_rules: string[];
  unknowns_boundary: string[];
  recommended_stack: string[];
  best_ai_roles: Array<{ stage: string; tool: string; why: string }>;
  reconstruction_checklist: string[];
}

export type ReaSkillPreset = StudySkillPreset;

export const REA_SKILL_PRESETS: Record<WebsiteBlueprintKind, StudySkillPreset> = {
  website: {
    id: 'website',
    name: 'Study Any Website · Web & SaaS App',
    tagline: 'Inspect live URL layout, UI sections, stack clues, auth/API surface & original build plan.',
    when_to_use: 'Use when you paste a website URL or want to build a similar website or SaaS product.',
    first_tool_or_command: 'Inspect public HTML + navigation + UI sections + API clues',
    inspection_pipeline: [
      'Validate public HTTPS website URL safely (blocks localhost and private IPs).',
      'Extract page title, meta description, headings, navigation, sections, palette tokens & script clues.',
      'Inventory external API/CDN origins, authentication gates, forms & interactive workspaces.',
      'Separate confirmed site observations from inferred backend/database needs and open unknowns.',
    ],
    evidence_rules: [
      'Cite only observed URL headings, meta tags, script/style links, and detected UI sections.',
      'Mark backend storage, pricing rules, webhooks, and private APIs as To be confirmed.',
      'Design original brand identity & clean tokens — never copy proprietary logos or copyrighted media.',
    ],
    unknowns_boundary: [
      'Server-side database schemas, internal role rules, payment webhooks, and background automations.',
      'Authenticated-only routes behind sign-in walls or private account views.',
    ],
    recommended_stack: [
      'Next.js (App Router) + TypeScript strict mode + Zod validation',
      'CSS variables design system (clean light & dark themes)',
      'Supabase Auth / PostgreSQL or Firebase Auth + MongoDB/Firestore',
      'Vercel + Playwright + Vitest verification',
    ],
    best_ai_roles: [
      { stage: 'Architecture & Planning', tool: 'Gemini 3 / GPT-5 / Claude Opus', why: 'Breaks multi-page scope, edge cases, DB tables & acceptance criteria cleanly.' },
      { stage: 'Fast UI Prototyping & Copy', tool: 'Groq (openai/gpt-oss-20b) / Claude Sonnet', why: 'Low-latency interactive component drafting and copy tightening.' },
      { stage: 'UI Visual Tokens & Layout', tool: 'v0 / Stitch / Google AI Studio', why: 'Rapid visual shell exploration before locking production design tokens.' },
      { stage: 'E2E & Visual QA', tool: 'Playwright / Chrome DevTools', why: 'Verifies responsive desktop/mobile layout, contrast, and network requests.' },
    ],
    reconstruction_checklist: [
      'Confirm target audience, core conversion action, and original brand identity.',
      'Lock page hierarchy, navigation map, and mobile vs desktop breakpoints before coding.',
      'Define data model, auth requirements, and server API validation schemas.',
      'Build thin vertical MVP first, then add integrations, analytics, and automated tests.',
    ],
  },
  software_js: {
    id: 'software_js',
    name: 'Study Any Software · Electron & Web Apps',
    tagline: 'Analyze desktop web apps, plugins, preload boundaries, local storage & API origins.',
    when_to_use: 'Use for Electron desktop apps, SaaS SPAs, browser extensions, or web software.',
    first_tool_or_command: 'Inspect web app entry modules, preload IPC boundaries & API origins',
    inspection_pipeline: [
      'Review application window structure and entry flows before drilling into individual modules.',
      'Check desktop security boundaries, preload bridges & offline cache layout.',
      'Inventory external API origins and required OAuth/token flows.',
      'Keep module dependencies clean with validated request/response contracts.',
    ],
    evidence_rules: [
      'Link every proposed feature back to confirmed user flows.',
      'Distinguish client-side UI state from server sync requirements.',
    ],
    unknowns_boundary: [
      'Native OS add-ons, remote feature flags, and undocumented internal APIs.',
    ],
    recommended_stack: [
      'TypeScript + Electron / Tauri (Rust) + React/Vite',
      'Context-isolated preload bridge with Zod-validated IPC schemas',
      'Auto-updater signing + OS keychain credential storage',
    ],
    best_ai_roles: [
      { stage: 'IPC & Security Boundaries', tool: 'Claude Opus / Gemini Pro', why: 'Prevents insecure context leaks and validates preload contracts.' },
      { stage: 'Main/Renderer Coding', tool: 'Codex / Claude Sonnet + Groq fast loop', why: 'Generates modular IPC handlers, store hooks, and file watchers fast.' },
      { stage: 'Desktop Automation & Smoke QA', tool: 'Playwright Electron / Desktop QA', why: 'Tests real window focus, shortcuts, and file system round-trips.' },
    ],
    reconstruction_checklist: [
      'Map window architecture, local storage format, and offline/sync boundary.',
      'Define strict IPC allowlist and crash-safe autosave.',
      'Decide packaging targets (Windows, macOS, Linux).',
    ],
  },
  desktop_native: {
    id: 'desktop_native',
    name: 'Study Desktop Software & CLI Tools',
    tagline: 'Analyze desktop capabilities, file formats, OS integrations & clean-room build blueprint.',
    when_to_use: 'Use when planning native Windows/macOS/Linux desktop utilities or CLI tools.',
    first_tool_or_command: 'Map OS APIs, supported file formats, hardening checks & capability matrix',
    inspection_pipeline: [
      'Catalog user-facing commands, file formats, and OS integrations first.',
      'Separate local filesystem/device processing from optional cloud/API sync.',
      'Flag hardware, driver, or OS-permission edge cases cleanly in Open Decisions.',
      'Design a clean-room architecture plan before writing platform code.',
    ],
    evidence_rules: [
      'Mark unverified OS compatibility targets and hardware limits as To be confirmed.',
      'Never assume silent background execution permissions without explicit user consent.',
    ],
    unknowns_boundary: [
      'OS installer signing certificates, elevation prompts, and third-party driver constraints.',
    ],
    recommended_stack: [
      'Rust / C++20 / Go or C# (.NET 8) for native OS performance',
      'Tauri + Rust backend for cross-platform GUI apps',
      'OS code signing, sandboxed temp files & reproducible builds',
    ],
    best_ai_roles: [
      { stage: 'Clean-Room Spec & Architecture', tool: 'Gemini Deep / Claude Opus', why: 'Turns observed capabilities into safe, clean-room engineering specs.' },
      { stage: 'Systems / Rust / C++ Coding', tool: 'Codex / Claude Sonnet', why: 'Strong typed memory-safe implementation and cross-platform FFI wrappers.' },
      { stage: 'Fast Utility Tests & Docs', tool: 'Groq (openai/gpt-oss-20b)', why: 'Instant CLI help docs, unit fixtures, and error-code tables.' },
    ],
    reconstruction_checklist: [
      'Verify target OS matrix (Windows, macOS, Linux) & CLI vs GUI surface.',
      'Identify file formats, permission needs, and background vs foreground execution.',
      'Establish acceptance criteria & automated integration harness before building.',
    ],
  },
  mobile_app: {
    id: 'mobile_app',
    name: 'Study Mobile App · Android & iOS',
    tagline: 'Plan screens, device permissions, push flows, offline sync & mobile-backend contracts.',
    when_to_use: 'Use when scoping or studying Android, iOS, Flutter, or React Native apps.',
    first_tool_or_command: 'Audit mobile screens, OS permissions, deep links & API sync endpoints',
    inspection_pipeline: [
      'List core screens, bottom/tab navigation, and onboarding/auth steps.',
      'Select cross-platform (Flutter / React Native) or native (Swift / Kotlin) runtime.',
      'Trace deep links, push notifications, offline storage, and API contracts.',
      'Document OS permission rationale & store compliance requirements before building.',
    ],
    evidence_rules: [
      'Separate client navigation/assets from server business rules and payment webhooks.',
    ],
    unknowns_boundary: [
      'Store review requirements, background battery policies & entitlement sync logic.',
    ],
    recommended_stack: [
      'React Native (Expo) / Flutter for iOS + Android parity, or SwiftUI + Jetpack Compose for native',
      'Firebase / Supabase Auth + FCM / APNs push + encrypted Keychain/Keystore tokens',
      'Detox / Maestro / Xcode & Android Emulator verification',
    ],
    best_ai_roles: [
      { stage: 'Navigation, Offline & Store Rules', tool: 'Gemini / Claude Opus', why: 'Audits App Store / Play Store guidelines, permissions & offline sync.' },
      { stage: 'React Native / Flutter / Swift Code', tool: 'Codex / Claude Sonnet', why: 'Builds responsive screens, native modules & state management cleanly.' },
      { stage: 'Fast Schema & Microcopy', tool: 'Groq (openai/gpt-oss-20b)', why: 'Rapid JSON contract checks, onboarding strings & release notes.' },
    ],
    reconstruction_checklist: [
      'Confirm iOS-only, Android-only, or cross-platform target + minimum OS versions.',
      'List device capabilities needed (camera, mic, GPS, biometrics, notifications, IAP).',
      'Design offline caching, deep linking, and crash telemetry before sprint 1.',
    ],
  },
  api_service: {
    id: 'api_service',
    name: 'Study Backend API & Integrations',
    tagline: 'Contracts, auth tokens, rate limits, DB persistence, idempotency & queue/worker pipelines.',
    when_to_use: 'Use when designing or studying SaaS backends, webhooks, MCP servers, or data pipelines.',
    first_tool_or_command: 'Catalog endpoints, schemas, auth scheme, rate limits & persistence model',
    inspection_pipeline: [
      'Inventory endpoints, request/response schemas, auth headers, and webhook signatures.',
      'Audit rate limits, idempotency keys, SSRF/injection boundaries, and error envelopes.',
      'Map database tables/collections, indexes, and async retry queues.',
    ],
    evidence_rules: [
      'Document every endpoint contract with strict schema validation and auth requirement.',
      'Flag unverified throughput/SLA targets as To be confirmed.',
    ],
    unknowns_boundary: [
      'Internal worker schedules, third-party rate quotas, and multi-tenant isolation rules.',
    ],
    recommended_stack: [
      'Next.js Route Handlers / Fastify / FastAPI with Zod or Pydantic schemas',
      'PostgreSQL (RLS) + Redis (Upstash) rate limiting & idempotency store',
      'Vitest / Pytest integration tests + structured redacted logging',
    ],
    best_ai_roles: [
      { stage: 'Data Model, RBAC & Threat Model', tool: 'Claude Opus / Gemini Pro', why: 'Catches IDOR, SSRF, race conditions, and schema migration hazards.' },
      { stage: 'Endpoint & Migration Implementation', tool: 'Codex / Groq (openai/gpt-oss-20b)', why: 'High-speed CRUD handlers, Zod schemas, and unit test matrices.' },
    ],
    reconstruction_checklist: [
      'Define auth mechanism (JWT / OAuth / API keys) and per-route authorization check.',
      'Enforce request body size bounds, rate limiting, and structured error codes.',
      'Add health probes, redacted structured logs, and idempotent retries.',
    ],
  },
  game_interactive: {
    id: 'game_interactive',
    name: 'Study Browser & 3D Game',
    tagline: 'Game loop architecture, Canvas/WebGL/Phaser rendering, netcode, assets & HUD controls.',
    when_to_use: 'Use when studying browser games, battle royales, physics sims, or WebGL experiences.',
    first_tool_or_command: 'Analyze rendering engine, frame loop, multiplayer netcode & asset budget',
    inspection_pipeline: [
      'Identify rendering engine (Canvas 2D, Three.js, PixiJS, Phaser, WebGPU, Unity WebGL).',
      'Separate local client frame loop from server-authoritative multiplayer rooms.',
      'Budget textures, sprite sheets, spatial audio, and mobile vs desktop input bindings.',
    ],
    evidence_rules: [
      'State clearly whether a game is single-player local loop or authoritative multiplayer netcode.',
      'Do not guess player counts, server tick costs, or anti-cheat guarantees without testing.',
    ],
    unknowns_boundary: [
      'Server-side matchmaking, persistence leaderboards, lag compensation constants, and asset licenses.',
    ],
    recommended_stack: [
      'Phaser 3 / PixiJS (2D) or Three.js (3D) + TypeScript',
      'Colyseus / WebSockets / WebRTC for authoritative multiplayer rooms',
      'Web Audio API / Howler.js + Vite static bundle + edge/server room host',
    ],
    best_ai_roles: [
      { stage: 'Core Loop, Netcode & Matchmaking', tool: 'Gemini Deep / Claude Opus', why: 'Designs authoritative state sync, collision math & lag compensation.' },
      { stage: 'Gameplay Scripts & UI HUD', tool: 'Codex / Groq (openai/gpt-oss-20b)', why: 'Fast iteration on movement physics, weapons, menus & HUD overlays.' },
      { stage: 'Concept Art, Sprites & Audio SFX', tool: 'Image Generator / ElevenLabs / Audio Tools', why: 'Generates consistent stylized palettes and non-copyrighted sound cues.' },
    ],
    reconstruction_checklist: [
      'Confirm solo vs multiplayer room size, win condition, and desktop/mobile controls.',
      'Lock 60fps target tick budget before adding heavy particle effects or shaders.',
      'Keep hit detection and score validation server-authoritative for multiplayer modes.',
    ],
  },
};

export function classifyReaTarget(
  inputText: string,
  url?: string | null,
  explicitKind?: WebsiteBlueprintKind | 'auto'
): WebsiteBlueprintKind {
  if (explicitKind && explicitKind !== 'auto' && explicitKind in REA_SKILL_PRESETS) {
    return explicitKind;
  }
  const combined = `${inputText || ''} ${url || ''}`.toLowerCase();
  if (/\b(battle royale|multiplayer game|phaser|three\.js|webgl|canvas game|fps|rpg|arcade|unity|unreal|godot|game)\b/.test(combined)) {
    return 'game_interactive';
  }
  if (/\b(android|apk|ios|ipa|flutter|react native|expo|mobile app|play store|app store|swiftui ios)\b/.test(combined)) {
    return 'mobile_app';
  }
  if (/\b(electron|asar|desktop app|tauri|vscode extension|chrome extension|desktop software|desktop web app)\b/.test(combined)) {
    return 'software_js';
  }
  if (/(?:^|\s)\.(?:exe|dll|elf|bin)\b|\b(macos|mac os|menu bar|screen agent|voice \+ screen|accessibility api|screencapturekit|swift|xcode|appkit|windows app|linux desktop|mach-o|firmware|native cli|rust binary|go binary|pe binary|desktop utility|desktop agent|skydive|openclaw)\b/.test(combined)) {
    return 'desktop_native';
  }
  if (/\b(mcp server|graphql|rest api|webhook|microservice|backend service|grpc|api gateway)\b/.test(combined)) {
    return 'api_service';
  }
  return 'website';
}

export function getReaSkillPreset(kind: WebsiteBlueprintKind): StudySkillPreset {
  return REA_SKILL_PRESETS[kind] ?? REA_SKILL_PRESETS.website;
}
