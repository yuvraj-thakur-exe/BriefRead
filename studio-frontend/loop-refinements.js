/* Interactive Stage Feature Cards, Exploration Modal, and Deep Links into Live Demo */
(function () {
  const stageMeta = [
    {
      stage: '01 · CAPTURE',
      title: 'Any-language request & voice',
      short: 'Speak or paste raw chats in English, Hindi/Hinglish, Spanish, French & more.',
      bullets: ['Voice dictation auto-detects locale and keeps original client wording verbatim', 'Assistant replies match your language and script without manual toggles'],
      demoStep: 0,
      demoTab: 'confirmed',
    },
    {
      stage: '01 · CAPTURE',
      title: 'Attachments & site links',
      short: 'Attach PDF/DOCX/images alongside project notes or a client example URL.',
      bullets: ['Preserves raw files and context safely within session boundaries', 'Extracts signals for web, mobile, video, design, or custom software'],
      demoStep: 0,
      demoTab: 'confirmed',
    },
    {
      stage: '01 · CAPTURE',
      title: '1-click Demo sandbox',
      short: 'Judges and testers can launch full Studio scoping in one click without Google sign-in.',
      bullets: ['Preloads sample briefs, AI tools, tasks, and ZIP exports locally', 'Available right inside the Sign-In and Welcome Back cards'],
      demoStep: 0,
      demoTab: 'confirmed',
    },
    {
      stage: '02 · REVIEW',
      title: 'Deterministic quote verifier',
      short: 'Click any requirement to highlight its exact offset-matched client quote.',
      bullets: ['Downgrades unverified AI claims to Unclear automatically — zero hallucinations', 'Bidirectional click-to-source tracing across green & amber highlights'],
      demoStep: 1,
      demoTab: 'confirmed',
    },
    {
      stage: '02 · REVIEW',
      title: 'Conflict & vague-term flags',
      short: 'Catch ambiguous adjectives ("ASAP", "modern", "around 40k") and contradictions early.',
      bullets: ['Surfaces missing budgets, deadlines, copy owners & revision caps as Missing', 'Zero fabricated quotes allowed on Missing items'],
      demoStep: 2,
      demoTab: 'unclear',
    },
    {
      stage: '02 · REVIEW',
      title: 'Readiness & change-order gate',
      short: 'Honest Readiness breakdown plus side-by-side Change-Order scope comparator.',
      bullets: ['Separates Quote Verification, Human Approval, Decision Clarity & DoD progress', 'Compares new client requests against approved baseline before quoting'],
      demoStep: 2,
      demoTab: 'missing',
    },
    {
      stage: '03 · PLAN',
      title: 'Client Qs (3 formats)',
      short: 'Auto-built Short, Standard & Detailed questionnaires tailored for WhatsApp or Email.',
      bullets: ['Generated strictly from Unclear and Missing items — zero duplicate questions', 'Copy or open inside Clients & Messages with human review required'],
      demoStep: 2,
      demoTab: 'missing',
    },
    {
      stage: '03 · PLAN',
      title: 'Pre-start plan & site study',
      short: '6-point readiness check, example link analyzer & plain-language build phases.',
      bullets: ['Analyze any website or repo URL to preview required pages, flows & hosting', 'Push Option A (Lean) and Option B (Full) milestones directly to Tasks'],
      demoStep: 3,
      demoTab: 'tasks',
    },
    {
      stage: '03 · PLAN',
      title: 'Best AI Tool for Each Job (12)',
      short: 'Dedicated 12-tool AI router ranked per project with tailored 1-click copy prompts.',
      bullets: ['Matches Gemini, Claude, ChatGPT, Perplexity, Cursor, Google Flow & more by stage', 'Explains clearly when to use each tool and when to skip it'],
      demoStep: 3,
      demoTab: 'tasks',
    },
    {
      stage: '04 · HANDOFF',
      title: 'AI prompt & README.md',
      short: 'Zero-assumption Project Prompt, AI README, and clean 19-file handoff docs.',
      bullets: ['Only explicitly approved requirements enter build scope; open items stay To be confirmed', 'Every manual edit stays preserved across AI sync proposals'],
      demoStep: 4,
      demoTab: 'confirmed',
    },
    {
      stage: '04 · HANDOFF',
      title: 'Auto Kanban & Calendar',
      short: 'Prompt-driven To Do, In Progress, In Review, Done & Backlog tasks plus .ics drafts.',
      bullets: ['Each task links back to confirmed requirement IDs or open decisions', 'Schedule review calls via Calendar .ics or explicit Google Calendar OAuth'],
      demoStep: 3,
      demoTab: 'tasks',
    },
    {
      stage: '04 · HANDOFF',
      title: 'Live MCP & ZIP pack',
      short: 'Byte-for-byte downloadable ZIP handoff and read-only MCP (brmcp_*) endpoints.',
      bullets: ['Connect Cursor, Claude Desktop, or IDE agents safely via scoped read-only tokens', 'Download clean multi-file ZIP packages with sensitive credentials stripped'],
      demoStep: 4,
      demoTab: 'confirmed',
    },
  ];

  const loopIcons = [
    '<path d="M12 14a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V8M16 20h32v24H16z" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="32" cy="32" r="5" fill="currentColor"/>',
    '<rect x="10" y="14" width="44" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="5"/><path d="M18 26h28M18 36h18" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
    '<polygon points="24 18 48 32 24 46 24 18" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>',
    '<path d="M12 35c0-13 10-22 23-22 14 0 21 12 16 23S30 52 20 43z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M22 30l8 9 18-19" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
    '<circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" stroke-width="5"/><path d="M32 20v14M32 42v2" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
    '<path d="M12 46c4-14 14-22 20-22s16 8 20 22" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><circle cx="44" cy="24" r="6"/>',
    '<path d="M11 28q0-13 14-13h14q14 0 14 13t-14 13H24l-9 8v-8q-4-4-4-13z" fill="none" stroke="currentColor" stroke-width="5"/>',
    '<circle cx="28" cy="28" r="14" fill="none" stroke="currentColor" stroke-width="5"/><path d="M38 38l12 12" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
    '<path d="M32 10l5 15 15 5-15 5-5 15-5-15-15-5 15-5z" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round"/>',
    '<path d="M14 16h36v32H14z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M22 28h20M22 36h12" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
    '<rect x="10" y="14" width="12" height="36" rx="4"/><rect x="26" y="20" width="12" height="30" rx="4"/><rect x="42" y="10" width="12" height="40" rx="4"/>',
    '<path d="M14 18h20l6 6h10v22H14z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M24 34h16" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>',
  ];

  const dialog = document.getElementById('exploreDialog');
  let activeModalMeta = null;

  document.querySelectorAll('#stages .stage-card').forEach((card, i) => {
    const meta = stageMeta[i] || stageMeta[0];
    const svg = card.querySelector('svg');
    if (svg) {
      svg.setAttribute('viewBox', '0 0 64 64');
      svg.innerHTML = loopIcons[i % loopIcons.length];
      svg.style.setProperty('--n', i);
    }
    const h4 = card.querySelector('h4');
    if (h4 && !card.querySelector('p')) {
      h4.insertAdjacentHTML('afterend', '<p>' + meta.short + '</p>');
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stage-toggle';
    btn.textContent = 'Explore ↗';
    btn.setAttribute('aria-label', 'Explore ' + meta.title);
    btn.onclick = () => {
      activeModalMeta = meta;
      if (dialog && typeof dialog.showModal === 'function') {
        document.getElementById('exploreStage').textContent = meta.stage;
        document.getElementById('exploreTitle').textContent = meta.title;
        document.getElementById('exploreBody').textContent = meta.short;
        document.getElementById('exploreBullets').innerHTML = meta.bullets.map((b) => '<li>' + b + '</li>').join('');
        dialog.showModal();
      } else if (window.briefreadLandingDemo) {
        window.briefreadLandingDemo.jumpToStep(meta.demoStep, meta.demoTab);
      }
    };
    card.append(btn);
  });

  const closeBtn = document.getElementById('exploreClose');
  if (closeBtn && dialog) {
    closeBtn.onclick = () => dialog.close();
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }
  const jumpBtn = document.getElementById('exploreJumpDemo');
  if (jumpBtn && dialog) {
    jumpBtn.onclick = () => {
      dialog.close();
      if (window.briefreadLandingDemo && activeModalMeta) {
        window.briefreadLandingDemo.jumpToStep(activeModalMeta.demoStep, activeModalMeta.demoTab);
      } else {
        document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth' });
      }
    };
  }
})();
