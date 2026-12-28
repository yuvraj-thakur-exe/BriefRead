/* Pre-Start Project Planner, "Which AI is Best for Which Task" Advisor, and Sanitized Web Browser Lookup. */
(function () {
  const escHtml = (s) => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  function detectWorkContext(brief, topicHint = '') {
    const raw = [
      brief?.custom_title || '',
      brief?.original_request || '',
      typeof generateSmartBriefTitle === 'function' && brief ? generateSmartBriefTitle(brief) : '',
      topicHint || '',
    ].join(' ').toLowerCase();

    const isGame = /\b(game|battle royale|multiplayer|rpg|platformer|webgl|canvas|three\.js|phaser|unity|godot|shooter|lobby|matchmaking)\b/.test(raw);
    const isVideo = !isGame && /\b(video|reel|reels|youtube|documentary|promo|trailer|edit|motion|animation)\b/.test(raw);
    const isDesign = !isGame && /\b(logo|brand|branding|thumbnail|poster|flyer|banner|ui\/ux|figma|graphic|identity)\b/.test(raw);
    const isMobile = /\b(mobile app|ios|android|react native|flutter|expo|hostel app)\b/.test(raw);
    const isWeb = !isGame && !isVideo && /\b(website|web app|saas|dashboard|store|e-commerce|ecommerce|landing|next\.js|react|api)\b/.test(raw);
    const kind = isGame ? 'game' : isVideo ? 'video' : isMobile ? 'mobile' : isDesign ? 'design' : isWeb ? 'web' : 'general';
    const labelMap = {
      game: 'Browser / Multiplayer Game',
      video: 'Video & Motion Campaign',
      mobile: 'Mobile Application',
      design: 'Design & Brand Identity',
      web: 'Web App / SaaS Product',
      general: 'Custom Project Scope',
    };
    return { kind, label: labelMap[kind], raw };
  }

  function buildAiAdvisorRows(brief, topicHint = '') {
    const { kind } = detectWorkContext(brief, topicHint);
    const rows = [
      {
        id: 'scoping',
        job: 'Scope Triage & Quote Checking',
        bestAi: 'Gemini Flash-Lite + BriefReady Decision Gate',
        why: 'Fast low-latency triage (~0.5s), flags vague terms, budget/deadline gaps, and links every requirement to an exact client quote.',
        inputTip: 'Raw client message + attachments (use Lite mode)',
      },
      {
        id: 'planning',
        job: 'Pre-Start Architecture, Risks & Trade-offs',
        bestAi: 'Gemini 3 Flash / Pro · Claude Opus / Sonnet · OpenAI o3',
        why: 'Strong multi-step reasoning for deciding build order, dependencies, database boundaries, and Option A vs Option B release phasing.',
        inputTip: 'Verified brief + open decisions (use Think or Deep mode)',
      },
    ];

    if (kind === 'game') {
      rows.push(
        {
          id: 'coding',
          job: 'Game Loop, Physics & Multiplayer Netcode',
          bestAi: 'Cursor / Claude Sonnet / Antigravity IDE Agent',
          why: 'Multi-file TypeScript editing, WebSocket / Canvas / PixiJS / Three.js refactoring, state synchronization, and unit/simulation test runs.',
          inputTip: 'Export Code/ZIP -> AI README + Architecture docs',
        },
        {
          id: 'assets',
          job: 'Sprites, Maps, UI HUD & Sound Effects',
          bestAi: 'Imagen / Nano Banana (concepts) + Figma + ElevenLabs / freesound SFX',
          why: 'Quickly iterates cohesive HUD icons, map tiles, and weapon feedback sounds before locking final vector/sprite sheets.',
          inputTip: 'Visual direction constraints + palette tokens',
        }
      );
    } else if (kind === 'video') {
      rows.push(
        {
          id: 'creative',
          job: 'Script Hooks, Storyboards & Shot List',
          bestAi: 'Claude Sonnet / Gemini Pro + BriefReady Questionnaire',
          why: 'Strong pacing, hook variations, and clean beat-by-beat production sheets tailored to platform aspect ratios.',
          inputTip: 'Campaign goal + target duration + audience',
        },
        {
          id: 'visuals',
          job: 'B-Roll, Voiceover & Motion Graphics',
          bestAi: 'Veo / Runway (B-roll) · Edge-TTS / ElevenLabs (VO) · GSAP / After Effects',
          why: 'Specialized media models outperform general chat LLMs cleanly on frame motion, voice clarity, and timed captions.',
          inputTip: 'Locked script + style guide (human review required before render)',
        }
      );
    } else if (kind === 'design') {
      rows.push(
        {
          id: 'visuals',
          job: 'Logo Concepts, Layouts & Design Systems',
          bestAi: 'Figma AI · Imagen / Nano Banana · Recraft / Illustrator Vector',
          why: 'Explores layout directions and visual variations fast while keeping final SVGs, typography, and print/export specs under designer control.',
          inputTip: 'Brand values + dimensions + exclusions',
        },
        {
          id: 'copy',
          job: 'Brand Messaging & Microcopy',
          bestAi: 'Claude Sonnet / Gemini Pro',
          why: 'Produces clear headlines, taglines, and accessible UI labels without generic marketing filler.',
          inputTip: 'Confirmed audience + tone rules',
        }
      );
    } else {
      rows.push(
        {
          id: 'coding',
          job: kind === 'mobile' ? 'Mobile App UI, Navigation & API Wiring' : 'Full-Stack Coding, APIs & Refactoring',
          bestAi: 'Antigravity / Cursor / Claude Code (with Gemini Pro or Claude Sonnet)',
          why: 'Handles multi-file diffs, strict TypeScript/Zod schemas, auth boundaries, and running automated tests locally.',
          inputTip: 'Export Code/ZIP -> Project Prompt + AI README',
        },
        {
          id: 'ui',
          job: 'UI Component Polish & Responsive Design',
          bestAi: 'v0 / Figma + Frontend Engineer Agent',
          why: 'Rapid component layout iteration paired with real WCAG contrast, keyboard navigation, and mobile viewport checks.',
          inputTip: 'Target screens + mobile rules from Brief',
        }
      );
    }

    rows.push({
      id: 'research',
      job: 'Live Pricing, SDK Docs & Library Comparison',
      bestAi: 'BriefReady Web Lookup (DuckDuckGo) · Perplexity · Context7 MCP',
      why: 'Pulls current real URLs and documentation snippets instead of relying on stale model training memory.',
      inputTip: 'Sanitized topic query only (never raw client data)',
    });
    return rows;
  }

  function buildPreStartChecklist(brief) {
    const reqs = brief && typeof active === 'function' ? active(brief.confirmed_items) : [];
    const approved = reqs.filter((x) => x.human_approved && !x.human_rejected).length;
    const decs = brief && typeof active === 'function' ? active(brief.missing_decisions) : [];
    const resolvedDecs = decs.filter((m) => (m.resolved_value || '').trim()).length;
    const qs = brief && typeof active === 'function' ? active(brief.client_questions) : [];
    const excl = brief && typeof getEffectiveExclusions === 'function' ? getEffectiveExclusions(brief).filter((x) => !x.dismissed) : [];
    const dod = brief && typeof active === 'function' ? active(brief.definition_of_done) : [];
    const tasks = window.briefreadWorkspaceTasks?.list?.() || [];
    return [
      {
        id: 'goal',
        label: '1. Project goal & deliverables are clear',
        done: Boolean(brief && reqs.length > 0),
        detail: brief ? `${reqs.length} main requirement(s) listed` : 'Start by describing your project in chat',
      },
      {
        id: 'evidence',
        label: '2. Client requests matched to exact quotes',
        done: reqs.length > 0 && approved === reqs.length,
        detail: reqs.length ? `${approved} of ${reqs.length} approved by you` : 'Waiting for a project request',
      },
      {
        id: 'decisions',
        label: '3. Budget, deadline & key choices agreed',
        done: decs.length > 0 && resolvedDecs === decs.length,
        detail: decs.length ? `${resolvedDecs} of ${decs.length} answered` : 'Open items to confirm with client',
      },
      {
        id: 'exclusions',
        label: '4. "Not Included" boundaries protected',
        done: excl.length > 0,
        detail: excl.length ? `${excl.length} boundary item(s) noted` : 'Helps prevent unexpected extra requests',
      },
      {
        id: 'questions',
        label: '5. Questions for the client are ready',
        done: qs.length > 0,
        detail: qs.length ? `${qs.length} clear question(s) ready to copy` : 'No pending client questions',
      },
      {
        id: 'tasks',
        label: '6. Action steps added to your Task Board',
        done: tasks.length > 0 || dod.some((d) => d.checked),
        detail: tasks.length ? `${tasks.length} task(s) on your board` : 'Click "+ Add to Tasks" below anytime',
      },
    ];
  }

  function buildPreStartPhases(brief, topicHint = '') {
    const { kind } = detectWorkContext(brief, topicHint);
    const baseName = brief && typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(brief) : (topicHint || 'New Project');
    const domainTasks = {
      game: [
        'Choose engine (HTML5 Canvas / PixiJS / Three.js) & prototype 60fps movement + camera',
        'Design authoritative match loop, WebSocket state sync & lobby matchmaking rules',
        'Build shrinking safe-zone, loot spawns, hit detection & HUD overlay',
        'Loadtest multiplayer latency, responsive mobile controls & deploy staging build',
      ],
      video: [
        'Lock creative brief, target platforms (16:9 / 9:16), aspect ratios & music licensing',
        'Prepare shot list, B-roll selects, script hook & rough-cut pacing assembly',
        'Apply color grade, sound mix (LUFS check), animated captions & graphic overlays',
        'Deliver review cut with timestamped feedback & final export pack',
      ],
      mobile: [
        'Finalize platform targets (iOS/Android), auth flow & offline/push state boundaries',
        'Build navigation shell, core screens & API / local cache contracts',
        'Verify device responsiveness, accessibility & crash/error telemetry',
        'Prepare TestFlight / Play Internal testing build & client sign-off',
      ],
      design: [
        'Confirm deliverables, pixel/print dimensions, brand palette & font licenses',
        'Deliver 2–3 distinct direction concepts before deep refinement',
        'Refine chosen concept, build design tokens/components & export source files',
        'Package Figma / SVG / PNG handoff assets cleanly for client',
      ],
      web: [
        'Lock pages, user roles, data persistence boundary & third-party integrations',
        'Scaffold clean routes, Zod-validated APIs & responsive design system tokens',
        'Implement core interactive flows, automated tests & accessibility checks',
        'Verify production deploy, security headers & final client walkthrough',
      ],
      general: [
        'Confirm open budget, deadline, deliverables & explicit exclusions with client',
        'Build thin end-to-end milestone prototype for early stakeholder check',
        'Complete full deliverables + edge-case & quality verification pass',
        'Prepare final handoff bundle, documentation & change-order baseline',
      ],
    }[kind];

    return [
      {
        id: 'p0',
        phase: 'Phase 0 · Before Starting (Scope Lock)',
        goal: `Verify requirements, resolve open decisions, and align client on ${baseName}.`,
        tasks: [
          `Confirm budget, timeline & revision limit for ${baseName}`,
          'Send client questionnaire (human review before sending) & lock Explicit Exclusions',
        ],
      },
      {
        id: 'p1',
        phase: 'Phase 1 · Foundation & Architecture',
        goal: 'Set up the core technical or creative backbone before building full features.',
        tasks: [domainTasks[0], domainTasks[1]],
      },
      {
        id: 'p2',
        phase: 'Phase 2 · Core Execution & Integration',
        goal: 'Deliver verified requirements cleanly with continuous validation.',
        tasks: [domainTasks[2], 'Check progress against approved brief requirements & exclusions'],
      },
      {
        id: 'p3',
        phase: 'Phase 3 · Verification & Client Handoff',
        goal: 'Verify every DoD item, package exports, and deliver cleanly.',
        tasks: [domainTasks[3], 'Run final human review checklist & package Code/README/Export ZIP'],
      },
    ];
  }

  let plannerWebState = { loading: false, query: '', results: [], error: '' };

  const REA_SKILL_CLIENT_CATALOG = {
    website: {
      id: 'website',
      name: 'Study Any Website · Web & SaaS App',
      first_tool: 'Inspect public HTML, UI sections, stack clues & API surface',
      pipeline: [
        'Validate public HTTPS origin (SSRF block on localhost & private IPs).',
        'Extract headings, nav structure, sections, visual hex tokens, tech clues & API paths.',
        'Separate observed DOM evidence from inferred architecture & To-be-confirmed gaps.',
      ],
      evidence_rules: [
        'Cite only observed URL headings, nav items, script/style clues & layout sections.',
        'Recreate original brand identity & clean tokens — never copy proprietary logos or assets.',
      ],
      unknowns: ['How customer accounts login, what data gets stored, and who manages ongoing updates after launch.'],
      needs: [
        { layer: 'Design & Pages', items: ['Clean page layout, brand colors, readable fonts, and phone-friendly navigation'] },
        { layer: 'Core Features & User Flows', items: ['Forms, search, menus/catalogs, safe validation, and spam protection'] },
        { layer: 'Accounts, Files & Hosting', items: ['Sign-in accounts (if needed), image/file uploads, and reliable web hosting'] },
      ],
      phases: [
        { phase: 'Phase 1 · Start Lean (Core MVP)', goal: 'Lock core pages & launch working first version', tasks: ['Confirm final page list, visual examples, and open questions', 'Build main pages, mobile menu, and primary user action flow'] },
        { phase: 'Phase 2 · Polish & Full Launch', goal: 'Add optional features, test on real phones, and go live', tasks: ['Connect forms, optional ordering/booking, and custom domain', 'Check spelling, mobile layout, page speed, and handoff checklist'] },
      ],
    },
    software_js: {
      id: 'software_js',
      name: 'Study Any Software · Web & Desktop Apps',
      first_tool: 'Map core screens, saved workspace data, and user accounts',
      pipeline: [
        'List main screens, sidebars, toolbars, and keyboard workflows users rely on daily.',
        'Check how project files are saved, exported, and shared offline or online.',
        'Separate required daily workflows from optional pro settings and plugins.',
      ],
      evidence_rules: [
        'Keep every proposed screen tied to verified user workflows rather than assumptions.',
      ],
      unknowns: ['Offline saving rules, desktop notifications, and team permission levels.'],
      needs: [
        { layer: 'Design & Pages', items: ['Clean app shell, keyboard-friendly shortcuts, and dark/light theme support'] },
        { layer: 'Core Features & User Flows', items: ['Fast file editing, instant autosave, search, and export flows'] },
        { layer: 'Accounts, Files & Hosting', items: ['Local or cloud backup, automatic updates, and installer setup'] },
      ],
      phases: [
        { phase: 'Phase 1 · Core Workspace', goal: 'Build main app screen and local save/export', tasks: ['Define core workflow screens and file format', 'Build main workspace with keyboard navigation'] },
        { phase: 'Phase 2 · Polish & Release', goal: 'Test offline mode, updates, and installers', tasks: ['Run cross-screen QA checks', 'Prepare Windows / macOS installers and user guide'] },
      ],
    },
    desktop_native: {
      id: 'desktop_native',
      name: 'Study Computer Software & Utilities',
      first_tool: 'Identify supported file formats, system tools, and speed goals',
      pipeline: [
        'Map what files or inputs go in, how the app processes them, and what exports come out.',
        'List Windows/Mac system requirements and offline reliability needs.',
        'Clarify one-time purchase vs team license before building settings.',
      ],
      evidence_rules: [
        'Verify platform support on target operating systems before promising native integrations.',
      ],
      unknowns: ['Minimum OS versions, hardware acceleration needs, and auto-update preferences.'],
      needs: [
        { layer: 'Design & Pages', items: ['Simple setup wizard, clear status feedback, and drag-and-drop input'] },
        { layer: 'Core Features & User Flows', items: ['Fast reliable processing engine with clear progress and undo support'] },
        { layer: 'Accounts, Files & Hosting', items: ['Safe temporary file cleanup, signed installers, and offline storage'] },
      ],
      phases: [
        { phase: 'Phase 1 · Core Engine & UI', goal: 'Establish file inputs, core action, and clean output', tasks: ['Verify sample input/output files with the client', 'Build core workflow with error recovery'] },
        { phase: 'Phase 2 · Installer & Testing', goal: 'Verify across target OS versions and package cleanly', tasks: ['Run crash, memory, and edge-case checks', 'Deliver signed installers and quick-start steps'] },
      ],
    },
    mobile_app: {
      id: 'mobile_app',
      name: 'Study Phone App · iOS & Android',
      first_tool: 'Plan key mobile screens, phone permissions, and push alerts',
      pipeline: [
        'Map bottom tabs, onboarding screens, and main everyday taps.',
        'Decide whether iPhone, Android, or both are needed at launch.',
        'Confirm camera, GPS, notification, or offline mode requirements upfront.',
      ],
      evidence_rules: [
        'Separate Phase 1 core phone flows from nice-to-have App Store extras.',
      ],
      unknowns: ['Apple Developer / Google Play store accounts, push alerts, and offline sync rules.'],
      needs: [
        { layer: 'Design & Pages', items: ['Thumb-friendly screens, clear bottom tabs, and smooth loading states'] },
        { layer: 'Core Features & User Flows', items: ['Sign-in, profile/listings, search filters, and alerts'] },
        { layer: 'Accounts, Files & Hosting', items: ['App Store / Play Store listing assets, cloud sync, and crash reporting'] },
      ],
      phases: [
        { phase: 'Phase 1 · Core Screens & Data', goal: 'Lock phone platforms & build main user journey', tasks: ['Confirm iOS/Android targets and store account owner', 'Implement login, core feeds, and offline handling'] },
        { phase: 'Phase 2 · Device Testing & Store Prep', goal: 'Test on real phones and prepare store submission', tasks: ['Verify small-screen phone layouts and alerts', 'Prepare TestFlight / Play Internal test build'] },
      ],
    },
    api_service: {
      id: 'api_service',
      name: 'Study Online Tool & Automations',
      first_tool: 'Map user inputs, automated steps, and connected third-party apps',
      pipeline: [
        'List what triggers the workflow and what result the user receives.',
        'Check required third-party accounts (email, payments, CRM, spreadsheets).',
        'Set safety limits and human review steps for automated actions.',
      ],
      evidence_rules: ['Mark unverified rate limits, monthly tool costs, and turnaround targets as To be confirmed.'],
      unknowns: ['Monthly usage volume, third-party API keys, and error notification owner.'],
      needs: [
        { layer: 'Design & Pages', items: ['Simple setup dashboard, status log, and clear error notices'] },
        { layer: 'Core Features & User Flows', items: ['Reliable step-by-step automation rules and duplicate protection'] },
        { layer: 'Accounts, Files & Hosting', items: ['Usage logs, connected account credentials, and scheduled backups'] },
      ],
      phases: [
        { phase: 'Phase 1 · Contracts & Auth', goal: 'Lock schemas, auth middleware & DB migrations', tasks: ['Author OpenAPI/Zod schemas & DB tables', 'Implement rate limiting & auth guard tests'] },
        { phase: 'Phase 2 · Reliability & Docs', goal: 'Add idempotency, deep health checks & SDK/MCP docs', tasks: ['Verify integration suite & error handling', 'Publish /api/health + endpoint integration guide'] },
      ],
    },
    game_interactive: {
      id: 'game_interactive',
      name: 'Study Browser & 3D Game',
      first_tool: 'Analyze rendering engine, frame loop, multiplayer netcode & assets',
      pipeline: [
        'Identify rendering engine (Canvas 2D, Phaser, PixiJS, Three.js, WebGL/WASM).',
        'Separate local client frame loop from server-authoritative multiplayer rooms.',
        'Audit texture/audio budgets and mobile touch + desktop keyboard/mouse bindings.',
      ],
      evidence_rules: ['Never assume player concurrency caps or server tick stability without load tests.'],
      unknowns: ['Matchmaking latency, anti-cheat rules & third-party asset licensing.'],
      needs: [
        { layer: 'Game Engine & Loop', items: ['TypeScript + Phaser/Three.js fixed-step simulation & HUD overlays'] },
        { layer: 'Netcode & Assets', items: ['WebSocket/Colyseus state rooms, non-copyrighted sprites & Web Audio SFX'] },
      ],
      phases: [
        { phase: 'Phase 1 · Core Playable Loop', goal: 'Deliver 60fps movement, collision & match win condition', tasks: ['Build core arena/loop & responsive HUD', 'Test solo playability on desktop & mobile touch'] },
        { phase: 'Phase 2 · Multiplayer & Audio', goal: 'Add server rooms, SFX polish & frame-budget QA', tasks: ['Implement WebSocket room sync & input validation', 'Verify 60fps under target entity counts'] },
      ],
    },
  };

  let plannerStudyState = { loading: false, url: '', targetKind: 'auto', report: null, error: '' };

  function buildOfflineStudyReport(url, query, targetKind) {
    const rawCombined = `${query || ''} ${url || ''}`.toLowerCase();
    let kind = targetKind && targetKind !== 'auto' ? targetKind : 'website';
    if (kind === 'website' || targetKind === 'auto') {
      if (/\b(game|battle royale|webgl|phaser|three\.js|shooter)\b/.test(rawCombined)) kind = 'game_interactive';
      else if (/\b(apk|ipa|flutter|react native|mobile app)\b/.test(rawCombined)) kind = 'mobile_app';
      else if (/\b(electron|asar|desktop app|tauri|extension)\b/.test(rawCombined)) kind = 'software_js';
      else if (/(?:^|\s)\.(?:exe|elf|dll|bin)\b|\b(binary|ghidra|firmware|native cli)\b/.test(rawCombined)) kind = 'desktop_native';
      else if (/\b(mcp|graphql|rest api|backend|microservice)\b/.test(rawCombined)) kind = 'api_service';
      else kind = 'website';
    }
    const preset = REA_SKILL_CLIENT_CATALOG[kind] || REA_SKILL_CLIENT_CATALOG.website;
    return {
      query: query || url || preset.name,
      target_kind: kind,
      rea_skill: preset,
      website_observation: url ? { url, final_url: url, reachable: false, title: url, sections_detected: [], tech_signals: [], nav_links: [], headings: [], blocked_or_unavailable_reason: 'Run when online to fetch live public HTML metadata.' } : null,
      observed_evidence: [`Study blueprint loaded: ${preset.name}. Focus: ${preset.first_tool}.`],
      unknowns_to_confirm: preset.unknowns,
      what_you_need: preset.needs,
      best_ai_stack: buildAiAdvisorRows(state.brief, `${query} ${url}`).map((r) => ({ stage: r.job, tool: r.bestAi, why: r.why })),
      reconstruction_plan: preset.phases,
      prompts: {
        architecture_prompt: `Build an original ${preset.name} inspired by "${query || url || 'this project'}".\nStudy Pipeline:\n${preset.pipeline.map((p, i) => `${i + 1}. ${p}`).join('\n')}\nRequired Layers:\n${preset.needs.map((n) => `- ${n.layer}: ${n.items.join('; ')}`).join('\n')}\nStrict Rules: Zero invented pricing/credentials; recreate original branding and verified architecture only.`,
        ui_build_prompt: `Design clean accessible UI for ${query || url || preset.name} with semantic color tokens, clear empty/loading/error states, and zero horizontal overflow on 390px mobile.`,
      },
    };
  }

  function setStudyResult(report) {
    if (!report) return;
    plannerStudyState = {
      loading: false,
      url: report.website_observation?.url || plannerStudyState.url || '',
      targetKind: report.target_kind || 'auto',
      report,
      error: '',
    };
    window.briefreadStudioPreview?.paint?.();
  }

  async function runReferenceStudy(rawUrl, rawQuery, targetKind = 'auto') {
    const cleanUrl = String(rawUrl || '').trim();
    const cleanQuery = String(rawQuery || '').trim() || (cleanUrl ? `Study ${cleanUrl} and explain what is needed to build one like it` : '');
    if (!cleanUrl && !cleanQuery) return null;

    plannerStudyState = { ...plannerStudyState, loading: true, url: cleanUrl, targetKind, error: '' };
    window.briefreadStudioPreview?.paint?.();

    const perms = window.briefreadChatAgent?.getPermissions?.() || { allow_research: true };
    if (cleanUrl && !perms.allow_research) {
      const localRep = buildOfflineStudyReport(cleanUrl, cleanQuery, targetKind);
      localRep.observed_evidence = ['External URL fetch skipped because Web Research is turned off in Permissions. Showing offline website & app blueprint instead.'];
      plannerStudyState = { loading: false, url: cleanUrl, targetKind, report: localRep, error: 'Web Research is disabled in Permissions (enable to inspect live URLs).' };
      window.briefreadStudioPreview?.paint?.();
      return localRep;
    }

    try {
      const res = await post('/api/reference-study', {
        ...(cleanUrl ? { url: cleanUrl } : {}),
        query: cleanQuery,
        target_kind: targetKind,
      });
      plannerStudyState = { loading: false, url: cleanUrl, targetKind: res.target_kind || targetKind, report: res, error: '' };
      window.briefreadStudioPreview?.paint?.();
      return res;
    } catch (err) {
      const localRep = buildOfflineStudyReport(cleanUrl, cleanQuery, targetKind);
      plannerStudyState = {
        loading: false,
        url: cleanUrl,
        targetKind: localRep.target_kind,
        report: localRep,
        error: cleanUrl ? (err?.message || 'Live URL inspect unavailable — loaded blueprint plan instead.') : '',
      };
      window.briefreadStudioPreview?.paint?.();
      return localRep;
    }
  }

  async function runPlannerWebSearch(query) {
    const perms = window.briefreadChatAgent?.getPermissions?.() || { allow_research: true };
    if (!perms.allow_research) {
      plannerWebState = { loading: false, query, results: [], error: 'Web research is turned off in Permissions.' };
      window.briefreadStudioPreview?.paint?.();
      return;
    }
    const cleanQ = String(query || '').trim();
    if (!cleanQ) return;
    plannerWebState = { loading: true, query: cleanQ, results: [], error: '' };
    window.briefreadStudioPreview?.paint?.();
    try {
      const res = await post('/api/research', { query: cleanQ, max_results: 5 });
      plannerWebState = { loading: false, query: res.query || cleanQ, results: res.results || [], error: '' };
    } catch (err) {
      plannerWebState = { loading: false, query: cleanQ, results: [], error: err?.message || 'Could not reach web lookup endpoint.' };
    }
    window.briefreadStudioPreview?.paint?.();
  }

  function formatAiAdvisorMarkdown(brief, topicHint = '') {
    const ctx = detectWorkContext(brief, topicHint);
    const rows = buildAiAdvisorRows(brief, topicHint);
    return [
      `Here is the practical AI breakdown for **${ctx.label}** (each tool handles a specific stage best):`,
      '',
      ...rows.map((r) => `- **${r.job} -> ${r.bestAi}**\n  ${r.why} _(Input: ${r.inputTip})_`),
      '',
      'Want me to open the **Planner tab** with interactive milestones, or run a **live web lookup** on any stack choice?',
    ].join('\n');
  }

  function formatPreStartPlanMarkdown(brief, topicHint = '') {
    const phases = buildPreStartPhases(brief, topicHint);
    const checklist = buildPreStartChecklist(brief);
    const done = checklist.filter((c) => c.done).length;
    return [
      `**Pre-Start Project Plan** (${done}/${checklist.length} readiness gates met):`,
      '',
      ...phases.map((p) => `**${p.phase}** — ${p.goal}\n${p.tasks.map((t) => `  - ${t}`).join('\n')}`),
      '',
      'Say **`open planner tab`** to push any phase straight onto your Tasks board, or **`create task: <name>`** right here.',
    ].join('\n');
  }

  const AI_TOOL_PLAYBOOK_CATALOG = [
    { id: 'chatgpt', tool: 'ChatGPT (OpenAI GPT / o-series)', category: 'Reasoning', bestFor: 'Product brainstorming, user stories, pricing logic, edge-case critique & structured writing.', avoidFor: 'Unverified factual claims without citations or heavy multi-file repo edits alone.', prompt: 'Act as a senior product strategist for "{{PROJECT}}". Identify hidden edge cases, draft Option A (Lean MVP) vs Option B (Full Scope), list open questions marked To be confirmed, and output an actionable checklist without inventing prices or dates.' },
    { id: 'gemini', tool: 'Gemini (Pro / Flash / Decision)', category: 'Multimodal', bestFor: 'Multimodal input (PDFs, screenshots, audio, video), long-context scoping & fast JSON triage.', avoidFor: 'Final brand print assets or claiming unquoted client approvals.', prompt: 'Analyze the full request and attachments for "{{PROJECT}}". Separate quote-verified requirements from vague terms and unstated decisions (mark missing facts To be confirmed). Recommend the build order and risk mitigations.' },
    { id: 'groq', tool: 'Groq (openai/gpt-oss-20b)', category: 'Fast LLM', bestFor: 'Ultra-low-latency iterations, JSON schema checks, microcopy, quick refactors & CLI docs.', avoidFor: 'Image/audio attachments or ambiguous deep architecture trade-offs without context.', prompt: 'For "{{PROJECT}}", produce concise structured output (no filler): (1) 5 concrete acceptance checks, (2) 3 edge-case unit test cases, (3) clean JSON schema outline. Keep unknowns labeled To be confirmed.' },
    { id: 'claude', tool: 'Claude (Opus / Sonnet)', category: 'Coding', bestFor: 'Architecture design, secure multi-file refactoring, nuanced writing & policy/contract review.', avoidFor: 'Raster video/image generation or live web search without tools.', prompt: 'Review the architecture and requirements for "{{PROJECT}}". Propose clean module boundaries, strict runtime validation schemas, security controls (auth, RBAC, SSRF/XSS), and thin verifiable slices. Flag missing inputs instead of guessing.' },
    { id: 'perplexity', tool: 'Perplexity', category: 'Research', bestFor: 'Live sourced web research, competitor comparisons, API/library docs & current pricing benchmarks.', avoidFor: 'Confidential client data (never paste private messages) or editing code directly.', prompt: 'Compare the top 3 current frameworks/APIs/hosts for building "{{PROJECT}}" in 2026. Provide official source URLs for pricing tiers, rate limits, and limitations. Do not assume private requirements.' },
    { id: 'cursor_codex', tool: 'Cursor / Codex / Antigravity IDE', category: 'Coding Agent', bestFor: 'End-to-end repository edits, TypeScript builds, automated tests & git-safe debugging.', avoidFor: 'Unscoped prompts before PRD/DoD/exclusions are locked.', prompt: 'Implement "{{PROJECT}}" incrementally using the exported Prompt and README. Preserve strict TypeScript + Zod validation, add unit tests for core logic, run lint/typecheck/tests/build, and report exact outputs without fabricating completion.' },
    { id: 'google_flow', tool: 'Google Flow (Veo)', category: 'Video', bestFor: 'Cinematic B-roll shots, storyboarded video clips, product teasers & motion sequences.', avoidFor: 'Exact crisp UI text overlays, legal disclaimers, or long talking-head cuts.', prompt: 'Generate a 16:9 cinematic shot sequence for "{{PROJECT}}": specify camera move, lighting mood, color palette tokens, duration per beat, and clean negative space for post-production typography overlays. No gibberish embedded text.' },
    { id: 'canva', tool: 'Canva (Magic Studio)', category: 'Design', bestFor: 'Rapid pitch decks, social carousels, thumbnails, client handoff PDFs & editable templates.', avoidFor: 'Complex production web design systems, vector icon engineering, or custom app UI.', prompt: 'Create an editable brand-kit template brief for "{{PROJECT}}": slide/post hierarchy, headline limits (<= 7 words), hex color palette, font pairing, safe margins for 1:1 / 9:16 / 16:9 exports, and client photo slots.' },
    { id: 'stable_diffusion', tool: 'Stable Diffusion / Flux / Imagen', category: 'Image', bestFor: 'Custom textures, concept art, game sprites/backgrounds, stylized scenes & thumbnails.', avoidFor: 'Final vector logos with crisp geometric curves or exact typographic layouts.', prompt: 'Visual concept prompt for "{{PROJECT}}": subject, composition framing, lighting setup, material texture, consistent HEX color mood, aspect ratio, style descriptors. Negative prompt: blurry, watermark, distorted hands, unreadable text.' },
    { id: 'elevenlabs', tool: 'ElevenLabs / Edge-TTS', category: 'Audio', bestFor: 'Voiceovers, podcast intros, multilingual narration & game/video SFX cues.', avoidFor: 'Cloning any voice without documented consent.', prompt: 'Prepare a paced narration script for "{{PROJECT}}" with explicit [pause 0.4s] beats, pronunciation notes, target tone, total duration budget, and separate music/SFX cue list.' },
    { id: 'figma_ai', tool: 'Figma AI', category: 'UI Design', bestFor: 'Interactive UI wireframes, responsive Auto-Layout frames, component states & design tokens.', avoidFor: 'Writing backend APIs, database schemas, or security rules.', prompt: 'Design responsive desktop (1440px) and mobile (390px) frames for "{{PROJECT}}" with empty, loading, error, and success states, 8pt spacing rhythm, WCAG AA contrast tokens, and reusable component variants.' },
    { id: 'playwright', tool: 'Playwright / Chrome DevTools', category: 'QA', bestFor: 'Real browser E2E testing, mobile overflow checks, console errors & accessibility verification.', avoidFor: 'Replacing human aesthetic review or real client sign-off.', prompt: 'Write Playwright smoke assertions for "{{PROJECT}}" checking initial load, primary submission, error/empty states, mobile 390x844 horizontal overflow == 0, keyboard focus, and zero console/page errors.' },
  ];

  function buildFullAiPlaybook(brief, topicHint = '') {
    const { kind } = detectWorkContext(brief, topicHint);
    const title = (brief && typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(brief) : '') || topicHint || 'Your Project';
    const orderMap = {
      game: ['gemini', 'claude', 'cursor_codex', 'groq', 'stable_diffusion', 'elevenlabs', 'playwright', 'perplexity', 'chatgpt'],
      video: ['chatgpt', 'google_flow', 'elevenlabs', 'canva', 'stable_diffusion', 'gemini', 'groq', 'perplexity'],
      mobile: ['gemini', 'claude', 'figma_ai', 'cursor_codex', 'groq', 'perplexity', 'playwright', 'canva'],
      design: ['figma_ai', 'canva', 'stable_diffusion', 'chatgpt', 'claude', 'gemini', 'perplexity'],
      web: ['gemini', 'claude', 'cursor_codex', 'groq', 'perplexity', 'figma_ai', 'chatgpt', 'playwright', 'canva'],
    };
    const order = orderMap[kind] || orderMap.web;
    const rank = new Map(order.map((id, i) => [id, i]));
    return AI_TOOL_PLAYBOOK_CATALOG.slice()
      .sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99))
      .map((item) => ({
        ...item,
        tailoredPrompt: item.prompt.replaceAll('{{PROJECT}}', String(title).trim().slice(0, 120) || 'Your Project'),
      }));
  }

  const AI_FRIENDLY_CAT = {
    Reasoning: 'Planning & Ideas',
    Multimodal: 'Reading Docs & Images',
    'Fast LLM': 'Quick Edits',
    Coding: 'Building Software',
    Research: 'Finding Real Sources',
    'Coding Agent': 'Writing & Testing Code',
    Video: 'Making Videos',
    Design: 'Slides & Graphics',
    Image: 'Custom Images',
    Audio: 'Voiceover & Sound',
    'UI Design': 'Page Layouts',
    QA: 'Final Testing',
  };
  const AI_FILTER_GROUPS = [
    { id: 'all', label: 'All 12 Tools', match: () => true },
    { id: 'plan', label: 'Planning & Docs', match: (t) => ['Reasoning', 'Multimodal', 'Fast LLM'].includes(t.category) },
    { id: 'build', label: 'Coding & Build', match: (t) => ['Coding', 'Coding Agent', 'QA'].includes(t.category) },
    { id: 'media', label: 'Video & Audio', match: (t) => ['Video', 'Audio'].includes(t.category) },
    { id: 'design', label: 'Design & UI', match: (t) => ['Design', 'Image', 'UI Design'].includes(t.category) },
    { id: 'research', label: 'Web Research', match: (t) => t.category === 'Research' },
  ];
  let aiToolsFilter = 'all';

  function renderAiToolsTab(b) {
    const ctx = detectWorkContext(b);
    const playbook = buildFullAiPlaybook(b);
    const activeGroup = AI_FILTER_GROUPS.find((g) => g.id === aiToolsFilter) || AI_FILTER_GROUPS[0];
    const filtered = playbook.filter((item) => activeGroup.match(item));
    const top3 = playbook.slice(0, 3);

    return `<div class="aitools-shell">
      <header class="aitools-hero">
        <div class="aitools-hero-copy">
          <div class="aitools-kicker-row">
            <span class="aitools-kicker">CURATED AI TOOLBOOK</span>
            <span class="aitools-context-pill">Ranked for ${escHtml(ctx.label)}</span>
          </div>
          <h2>Best AI Tool for Each Job (${playbook.length} tools)</h2>
          <p class="sp-muted">Use the right specialist tool at each stage instead of forcing one generic chat model to do everything. Copy any prompt tailored to this brief in one click.</p>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="secondary sp-sm-btn" data-sp-tab="preview">← Back to Preview</button>
          <button type="button" class="primary sp-sm-btn" data-planner-action="askAiAdvisor">Ask Chat to Recommend</button>
        </div>
      </header>

      <section class="aitools-top-picks" aria-label="Top recommended AI tools for this brief">
        <div class="aitools-subhead">
          <strong>Top 3 Picks for ${escHtml(ctx.label)}</strong>
          <small class="sp-muted">Start here first based on your active brief</small>
        </div>
        <div class="aitools-top-grid">
          ${top3.map((item, idx) => `<article class="aitools-pick-card">
            <div class="aitools-card-top">
              <span class="aitools-rank-pill">#${idx + 1} Best Pick</span>
              <span class="sp-cat">${escHtml(AI_FRIENDLY_CAT[item.category] || item.category)}</span>
            </div>
            <h3>${escHtml(item.tool)}</h3>
            <p>${escHtml(item.bestFor)}</p>
            <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:auto">
              <button type="button" class="primary sp-sm-btn" data-copy-ai-prompt="${escHtml(item.id)}">Copy Prompt</button>
              <button type="button" class="secondary sp-sm-btn" data-planner-ask="${escHtml(`Explain step by step how to use ${item.tool} for this project.`)}">Ask Chat</button>
            </div>
          </article>`).join('')}
        </div>
      </section>

      <div class="aitools-filter-bar" role="tablist" aria-label="Filter AI tools by category">
        ${AI_FILTER_GROUPS.map((g) => {
          const count = playbook.filter((item) => g.match(item)).length;
          const active = g.id === activeGroup.id;
          return `<button type="button" role="tab" aria-selected="${active}" class="aitools-filter-pill ${active ? 'active' : ''}" data-ai-tool-filter="${escHtml(g.id)}">${escHtml(g.label)} (${count})</button>`;
        }).join('')}
      </div>

      <section class="aitools-grid" aria-label="All AI tools for each job">
        ${filtered.map((item) => {
          const globalRank = playbook.findIndex((p) => p.id === item.id) + 1;
          return `<article class="sp-item aitools-card ${globalRank <= 3 ? 'is-featured' : ''}">
            <div class="aitools-card-top">
              <strong>${globalRank}. ${escHtml(item.tool)}</strong>
              <span class="sp-cat">${escHtml(AI_FRIENDLY_CAT[item.category] || item.category)}</span>
            </div>
            <div class="aitools-card-body">
              <p><strong>Great for:</strong> ${escHtml(item.bestFor)}</p>
              <p class="sp-muted"><strong>Skip when:</strong> ${escHtml(item.avoidFor)}</p>
            </div>
            <details class="aitools-prompt-preview">
              <summary>Preview tailored prompt</summary>
              <pre>${escHtml(item.tailoredPrompt)}</pre>
            </details>
            <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:auto">
              <button type="button" class="primary sp-sm-btn" data-copy-ai-prompt="${escHtml(item.id)}">Copy Prompt</button>
              <button type="button" class="secondary sp-sm-btn" data-planner-ask="${escHtml(`Explain simply how to use ${item.tool} for this project.`)}">Ask Chat</button>
            </div>
          </article>`;
        }).join('')}
      </section>
    </div>`;
  }

  function friendlyLayerName(rawLayer) {
    const l = String(rawLayer || '');
    if (/frontend|experience|design|ui/i.test(l)) return 'Design & Pages';
    if (/backend|api|core/i.test(l)) return 'Core Features & Flows';
    if (/database|storage|deploy|hosting/i.test(l)) return 'Accounts, Files & Hosting';
    if (/desktop|os permission|runtime/i.test(l)) return 'App Window & Device Permissions';
    if (/model|ai/i.test(l)) return 'AI Features & Safety Controls';
    if (/source|packaging/i.test(l)) return 'Setup & Launch Files';
    if (/verification|qa|safety/i.test(l)) return 'Testing & Quality Checks';
    return l;
  }

  function renderPlannerTab(b) {
    const ctx = detectWorkContext(b);
    const checklist = buildPreStartChecklist(b);
    const doneCount = checklist.filter((c) => c.done).length;
    const playbook = buildFullAiPlaybook(b);
    const top3Tools = playbook.slice(0, 3);
    const phases = buildPreStartPhases(b);
    const defaultQuery = `${ctx.label.replace(/\//g, ' ')} simple guide checklist 2026`.slice(0, 90);
    const safeUrl = (u) => (window.briefreadArtifacts?.sanitizeUrl ? window.briefreadArtifacts.sanitizeUrl(u) : u);
    const activeStudy = plannerStudyState.report || buildOfflineStudyReport('', ctx.label, plannerStudyState.targetKind === 'auto' ? 'auto' : plannerStudyState.targetKind);
    const activeRea = activeStudy.rea_skill || REA_SKILL_CLIENT_CATALOG[activeStudy.target_kind] || REA_SKILL_CLIENT_CATALOG.website;
    const obs = activeStudy.website_observation;
    const presetLabels = {
      website: 'Website or Store',
      software_js: 'Web or Desktop App',
      desktop_native: 'Computer Software',
      mobile_app: 'Phone App (iOS / Android)',
      api_service: 'Online Tool / Service',
      game_interactive: 'Browser / 3D Game',
    };
    const reaPresets = Object.values(REA_SKILL_CLIENT_CATALOG);

    return `<div id="spPlanSection" class="sp-planner-merged">
      <div class="planner-banner-head">
        <div>
          <span class="workspace-kicker">STEP-BY-STEP PLAN &amp; HELPFUL TOOLS</span>
          <h3>Plan Before Starting (${escHtml(ctx.label)})</h3>
          <p class="sp-muted">Plain-language readiness checklist, reference link analyzer, simple build milestones, and recommended AI tools — structured step by step.</p>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="secondary sp-sm-btn" data-planner-action="askPlanChat">Customize in Chat</button>
          <button type="button" class="primary sp-sm-btn" data-planner-action="pushAllPhases">+ Add All Steps to Tasks</button>
        </div>
      </div>

      <section class="planner-spotlight" aria-label="Highlighted AI Toolbook">
        <div class="planner-spotlight-main">
          <span class="aitools-kicker">RECOMMENDED WORKFLOW</span>
          <h4>Best AI Tool for Each Job (${playbook.length} tools)</h4>
          <p class="sp-muted">See top specialist tools ranked for <strong>${escHtml(ctx.label)}</strong>: ${top3Tools.map((t, i) => `<span><b>#${i + 1}</b> ${escHtml(t.tool.split(' (')[0])}</span>`).join(' · ')}.</p>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="secondary sp-sm-btn" data-copy-ai-prompt="${escHtml(top3Tools[0]?.id || 'gemini')}">Copy #1 Prompt</button>
          <button type="button" class="primary sp-sm-btn" data-sp-tab="ai-tools">Open AI Tools (${playbook.length}) →</button>
        </div>
      </section>

      <section class="sp-section planner-block">
        <div class="sp-sec-head">
          <div>
            <h4>1. Before You Start (${doneCount}/${checklist.length} ready)</h4>
            <small class="sp-muted">${doneCount === checklist.length ? 'Everything key is confirmed before kickoff' : 'Quick 6-point health check before starting work'}</small>
          </div>
        </div>
        <div class="planner-check-grid">
          ${checklist.map((c, idx) => `<div class="planner-check-card ${c.done ? 'is-done' : ''}">
            <div class="planner-check-top">
              <span class="planner-step-num">${String(idx + 1).padStart(2, '0')}</span>
              <strong>${escHtml(c.label)}</strong>
              <span class="sp-badge ${c.done ? 'approved' : 'pending'}">${c.done ? 'Ready' : 'To check'}</span>
            </div>
            <p class="planner-check-detail">${escHtml(c.detail)}</p>
          </div>`).join('')}
        </div>
      </section>

      <section class="sp-section planner-block">
        <div class="sp-sec-head">
          <div>
            <h4>2. Study Any Website or Example Link</h4>
            <small class="sp-muted">Paste an example URL or pick a project category below to preview what you will need to build it.</small>
          </div>
        </div>
        <form id="plannerRefForm" class="planner-study-form">
          <input id="plannerRefUrl" type="url" maxlength="500" value="${escHtml(plannerStudyState.url)}" placeholder="Paste any website or GitHub link (e.g. https://example.com)">
          <select id="plannerRefKind" aria-label="Project style">
            <option value="auto" ${plannerStudyState.targetKind === 'auto' ? 'selected' : ''}>Pick automatically</option>
            ${reaPresets.map((p) => `<option value="${escHtml(p.id)}" ${plannerStudyState.targetKind === p.id ? 'selected' : ''}>${escHtml(presetLabels[p.id] || p.name)}</option>`).join('')}
          </select>
          <button type="submit" class="primary sp-sm-btn" ${plannerStudyState.loading ? 'disabled' : ''}>${plannerStudyState.loading ? 'Studying…' : 'Analyze Link'}</button>
        </form>
        <div class="planner-rea-chips" role="group" aria-label="Choose project type">
          ${reaPresets.map((p) => `<button type="button" class="secondary sp-sm-btn ${activeRea.id === p.id ? 'is-selected' : ''}" data-rea-preset="${escHtml(p.id)}">${escHtml(presetLabels[p.id] || p.name)}</button>`).join('')}
        </div>
        ${plannerStudyState.error ? `<div class="notice warning">${escHtml(plannerStudyState.error)}</div>` : ''}
        <article class="sp-item planner-rea-card">
          <div class="planner-guide-head">
            <div>
              <strong>${escHtml(presetLabels[activeRea.id] || activeRea.name)} Guide</strong>
              <p class="sp-muted">${escHtml(obs && obs.reachable ? `Reviewed: ${obs.title}` : 'Plain-language breakdown of pages, core flows, hosting, and early questions')}</p>
            </div>
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <button type="button" class="secondary sp-sm-btn" data-planner-action="copyStudyPrompt">Copy Build Prompt</button>
              <button type="button" class="primary sp-sm-btn" data-planner-action="pushStudyPhases">+ Add Plan to Tasks</button>
            </div>
          </div>
          ${obs && obs.reachable ? `<div class="planner-obs-box">
            <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><strong>${escHtml(obs.title)}</strong><small class="sp-muted">${escHtml(obs.final_url)}</small></div>
            ${obs.meta_description ? `<p class="sp-muted" style="margin:4px 0 6px">${escHtml(obs.meta_description)}</p>` : ''}
            ${(obs.sections_detected || []).length ? `<div class="sp-muted" style="font-size:12px"><strong>Parts Found:</strong> ${escHtml(obs.sections_detected.slice(0, 6).join(' · '))}</div>` : ''}
          </div>` : ''}
          <div class="planner-layers-grid">
            <div class="planner-layer-box">
              <span class="planner-box-label">What You Will Need</span>
              <div class="planner-need-list">
                ${(activeStudy.what_you_need || []).map((w) => `<div class="planner-need-row">
                  <strong>${escHtml(friendlyLayerName(w.layer))}</strong>
                  <span>${escHtml((w.items || []).join('; '))}</span>
                </div>`).join('')}
              </div>
            </div>
            <div class="planner-layer-box is-caution">
              <span class="planner-box-label">Things to Confirm Early</span>
              <ul class="sp-md-list">${(activeStudy.unknowns_to_confirm || []).slice(0, 3).map((u) => `<li>${escHtml(u)}</li>`).join('')}</ul>
            </div>
          </div>
        </article>
      </section>

      <section class="sp-section planner-block">
        <div class="sp-sec-head">
          <div>
            <h4>3. Simple Action Steps</h4>
            <small class="sp-muted">Option A (Start lean) → Option B (Full version)</small>
          </div>
        </div>
        <div class="planner-phase-grid">
          ${phases.map((p, idx) => `<article class="sp-item planner-phase-card">
            <div class="planner-phase-head">
              <div>
                <strong>${escHtml(p.phase)}</strong>
                <p class="sp-muted">${escHtml(p.goal)}</p>
              </div>
              <button type="button" class="secondary sp-sm-btn" data-planner-push-phase="${idx}">+ Add to Tasks</button>
            </div>
            <ul class="sp-md-list">${p.tasks.map((t) => `<li>${escHtml(t)}</li>`).join('')}</ul>
          </article>`).join('')}
        </div>
      </section>

      <details class="sp-section planner-block">
        <summary class="planner-web-summary">4. Look up real examples or costs on the web</summary>
        <div style="margin-top:10px">
          <form id="plannerWebForm" class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <input id="plannerWebInput" type="search" maxlength="160" value="${escHtml(plannerWebState.query || defaultQuery)}" placeholder="Search examples, costs, or ideas…" style="flex:1;min-width:220px">
            <button type="submit" class="primary sp-sm-btn" ${plannerWebState.loading ? 'disabled' : ''}>${plannerWebState.loading ? 'Searching…' : 'Search Web'}</button>
          </form>
          ${plannerWebState.error ? `<div class="notice error">${escHtml(plannerWebState.error)}</div>` : ''}
          ${plannerWebState.results.length ? `<div class="stack" style="gap:8px">
            ${plannerWebState.results.map((r) => {
              const href = safeUrl(r.url);
              return `<article class="sp-item">
                ${href ? `<a href="${escHtml(href)}" target="_blank" rel="noopener noreferrer"><strong>${escHtml(r.title)}</strong> ↗</a>` : `<strong>${escHtml(r.title)}</strong>`}
                <p class="sp-muted" style="margin:4px 0 2px">${escHtml(r.snippet)}</p>
                <small class="sp-muted">${escHtml(r.url)}</small>
              </article>`;
            }).join('')}
          </div>` : `<p class="sp-muted" style="margin:0;font-size:12.5px">Searches strip personal emails, phone numbers, and private client quotes automatically.</p>`}
        </div>
      </details>
    </div>`;
  }

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'plannerWebForm') {
      e.preventDefault();
      const val = document.getElementById('plannerWebInput')?.value || '';
      void runPlannerWebSearch(val);
      return;
    }
    if (e.target.id === 'plannerRefForm') {
      e.preventDefault();
      const urlVal = document.getElementById('plannerRefUrl')?.value || '';
      const kindVal = document.getElementById('plannerRefKind')?.value || 'auto';
      const ctx = detectWorkContext(state.brief);
      void runReferenceStudy(urlVal, urlVal ? `Study ${urlVal} and plan how to build something similar` : ctx.label, kindVal);
    }
  });

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.aiToolFilter) {
      aiToolsFilter = btn.dataset.aiToolFilter;
      window.briefreadStudioPreview?.paint?.();
      return;
    }
    if (btn.dataset.reaPreset) {
      const kind = btn.dataset.reaPreset;
      const urlVal = document.getElementById('plannerRefUrl')?.value || plannerStudyState.url || '';
      const ctx = detectWorkContext(state.brief);
      const rep = buildOfflineStudyReport(urlVal, ctx.label, kind);
      setStudyResult(rep);
      return;
    }
    if (btn.dataset.copyAiPrompt) {
      const playbook = buildFullAiPlaybook(state.brief);
      const hit = playbook.find((x) => x.id === btn.dataset.copyAiPrompt);
      if (hit && typeof copy === 'function') {
        await copy(hit.tailoredPrompt);
        if (typeof splitNotice === 'function') splitNotice(`Copied tailored ${hit.tool} prompt.`);
      }
      return;
    }
    if (btn.dataset.plannerSearch) {
      await runPlannerWebSearch(btn.dataset.plannerSearch);
      return;
    }
    if (btn.dataset.plannerAsk) {
      if (typeof sendStudioMessage === 'function') sendStudioMessage(btn.dataset.plannerAsk, { modeOverride: 'deep' });
      return;
    }
    if (btn.dataset.plannerPushPhase !== undefined) {
      const phases = buildPreStartPhases(state.brief);
      const p = phases[+btn.dataset.plannerPushPhase];
      if (!p || !window.briefreadWorkspaceTasks?.create) return;
      for (const t of p.tasks) {
        await window.briefreadWorkspaceTasks.create(t, { status: 'todo', priority: +btn.dataset.plannerPushPhase === 0 ? 'high' : 'medium', description: p.phase });
      }
      if (typeof splitNotice === 'function') splitNotice(`Added ${p.tasks.length} tasks from "${p.phase}" to Tasks board.`);
      window.briefreadStudioPreview?.paint?.();
      return;
    }
    const pa = btn.dataset.plannerAction;
    if (pa === 'pushAllPhases') {
      const phases = buildPreStartPhases(state.brief);
      let total = 0;
      for (let i = 0; i < phases.length; i++) {
        for (const t of phases[i].tasks) {
          if (window.briefreadWorkspaceTasks?.create) {
            await window.briefreadWorkspaceTasks.create(t, { status: 'todo', priority: i === 0 ? 'high' : 'medium', description: phases[i].phase });
            total++;
          }
        }
      }
      if (typeof splitNotice === 'function') splitNotice(`Pushed all ${total} pre-start milestones to your Tasks board.`);
      window.briefreadStudioPreview?.paint?.();
    } else if (pa === 'askAiAdvisor' && typeof sendStudioMessage === 'function') {
      sendStudioMessage('Tell me which AI tools are best for each stage of this project before starting.', { modeOverride: 'think' });
    } else if (pa === 'askPlanChat' && typeof sendStudioMessage === 'function') {
      sendStudioMessage('Build a complete pre-start project plan including tech stack, milestones, risks, and which AI to use per part.', { modeOverride: 'deep' });
    } else if (pa === 'copyStudyPrompt') {
      const ctx = detectWorkContext(state.brief);
      const rep = plannerStudyState.report || buildOfflineStudyReport('', ctx.label, plannerStudyState.targetKind);
      const textToCopy = rep?.prompts?.architecture_prompt || '';
      if (textToCopy && typeof copy === 'function') {
        await copy(textToCopy);
        if (typeof splitNotice === 'function') splitNotice('Similar website build prompt copied.');
      }
    } else if (pa === 'pushStudyPhases') {
      const ctx = detectWorkContext(state.brief);
      const rep = plannerStudyState.report || buildOfflineStudyReport('', ctx.label, plannerStudyState.targetKind);
      const list = rep?.reconstruction_plan || [];
      let total = 0;
      for (let i = 0; i < list.length; i++) {
        for (const t of (list[i].tasks || [])) {
          if (window.briefreadWorkspaceTasks?.create) {
            await window.briefreadWorkspaceTasks.create(t, { status: 'todo', priority: i === 0 ? 'high' : 'medium', description: list[i].phase });
            total++;
          }
        }
      }
      if (typeof splitNotice === 'function') splitNotice(`Added ${total} study milestone task(s) to Tasks board.`);
      window.briefreadStudioPreview?.paint?.();
    }
  });

  window.briefreadPlanner = {
    detectWorkContext,
    buildAiAdvisorRows,
    buildFullAiPlaybook,
    buildPreStartChecklist,
    buildPreStartPhases,
    buildOfflineStudyReport,
    formatAiAdvisorMarkdown,
    formatPreStartPlanMarkdown,
    runPlannerWebSearch,
    runReferenceStudy,
    setStudyResult,
    renderPlannerTab,
    renderAiToolsTab,
  };
})();
