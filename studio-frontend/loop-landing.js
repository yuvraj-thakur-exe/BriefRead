/* BriefReady editorial landing experience. Safe guards keep interactive modules resilient. */
const $ = (s) => document.querySelector(s);
const mark =
  '<svg aria-hidden="true" viewBox="0 0 362 568" fill="currentColor"><path fill-rule="evenodd" d="M0 0H181A181 181 0 0 1 329 284A181 181 0 0 1 181 568H0V300H102V267H0ZM58 58V209H102V102H185A83 82 0 0 1 256 227A181 181 0 0 1 284 242A123 123 0 0 0 181 58ZM160 161V209H184A24 24 0 0 0 184 161ZM160 267V300H186A82 82 0 0 1 186 464H102V359H58V509H181A123 123 0 0 0 280 315C255 283 216 267 160 267ZM160 359V406H184A24 24 0 0 0 184 359Z"/></svg>';

document.querySelectorAll('[data-mark]').forEach((el) => {
  el.innerHTML = mark;
});
if ($('#loaderMark')) $('#loaderMark').innerHTML = mark;

const palette = ['#c8ee3f', '#a5d2e8', '#ffa068', '#d4dcd4', '#fff'];
const shapes = [
  '<circle cx="50" cy="50" r="50"/>',
  '<path d="M0 0h100v100z"/>',
  '<path d="M0 0h100a100 100 0 0 1-100 100z"/>',
  '<path d="M50 0l50 50-50 50L0 50z"/>',
  '<path d="M0 50a50 50 0 0 1 100 0v50H0z"/>',
  '<rect width="100" height="100"/>',
];
const tiles = [];
const mosaicHost = $('#mosaic');
if (mosaicHost) {
  for (let i = 0; i < 33; i++) {
    const el = document.createElement('div');
    el.className = 'tile';
    const color = palette[(i * 7 + Math.floor(i / 11) * 3) % 5];
    el.innerHTML =
      i === 16
        ? '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#ffa068"/><g transform="translate(30 18) scale(.11)"><g class="tile-mark">' +
          mark.replace(/<svg[^>]*>/, '').replace('</svg>', '') +
          '</g></g></svg>'
        : '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="' +
          palette[(i + 2) % 5] +
          '"/><g fill="' +
          color +
          '">' +
          shapes[(i * 3 + Math.floor(i / 4)) % shapes.length] +
          '</g></svg>';
    mosaicHost.append(el);
    tiles.push(el);
    el.addEventListener('pointerenter', () => {
      if (i === 16 || !window.gsap) return;
      gsap.fromTo(
        el.querySelector('svg g'),
        { rotation: 0, scale: 0.93 },
        { rotation: 90, scale: 1, duration: 0.5, transformOrigin: '50% 50%', ease: 'back.out(1.5)', overwrite: true }
      );
    });
  }
}

const words = ['YouTube videos', 'websites & stores', 'mobile apps', 'brand campaigns', 'client handoffs'];
let wi = 0;
function wordMarkup(w) {
  return (
    '<span class="word">' +
    [...w].map((c) => '<i>' + (c === ' ' ? '&nbsp;' : c) + '</i>').join('') +
    '</span>'
  );
}
if ($('#cycleWord')) $('#cycleWord').innerHTML = wordMarkup(words[0]);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function cycle() {
  const el = $('#cycleWord');
  if (!el || !window.gsap) return;
  wi = (wi + 1) % words.length;
  el.innerHTML = wordMarkup(words[wi]);
  gsap.fromTo(
    '#cycleWord .word i',
    { yPercent: 75, opacity: 0.25 },
    { yPercent: 0, opacity: 1, duration: 0.34, stagger: 0.012, ease: 'power3.out', overwrite: true }
  );
  if (tiles.length) {
    gsap.to(
      tiles.filter((_, i) => i !== 16 && (i + wi) % 4 === 0).map((e) => e.querySelector('svg g')),
      { rotation: 90 * (wi % 2 ? 1 : -1), transformOrigin: '50% 50%', duration: 0.65, ease: 'power2.inOut', overwrite: true }
    );
  }
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
}
if (!reduced && window.gsap && window.Lenis) {
  const lenis = new Lenis({ lerp: 0.14, anchors: true, syncTouch: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  if (tiles.length) {
    gsap.from(tiles, { scale: 0.4, opacity: 0, duration: 0.55, stagger: { amount: 0.4, from: 'center' }, ease: 'power2.out', delay: 0.2 });
  }
  const heroEl = document.querySelector('.hero');
  let heroVisible = true;
  if (heroEl && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      heroVisible = Boolean(entries[0]?.isIntersecting);
    }).observe(heroEl);
  }
  setInterval(() => {
    if (heroVisible && !document.hidden) cycle();
  }, 2600);
}
if (!reduced && $('#loader') && window.gsap) {
  const counter = { n: 0 };
  gsap.to(counter, {
    n: 100,
    duration: 0.38,
    ease: 'power2.out',
    onUpdate() {
      if ($('#percent')) $('#percent').textContent = Math.round(counter.n) + ' %';
    },
    onComplete() {
      gsap.to('#loader', {
        yPercent: -100,
        duration: 0.32,
        ease: 'power4.inOut',
        onComplete() {
          if ($('#loader')) $('#loader').hidden = true;
        },
      });
    },
  });
} else if ($('#loader')) {
  $('#loader').hidden = true;
}

if ($('#pills')) {
  $('#pills').innerHTML = [
    'What exactly did the client request?',
    'Which items have verbatim source quotes?',
    'Where are vague words creating scope creep?',
    'Are budget and deadline confirmed yet?',
    'Which tasks depend on open decisions?',
    'What belongs in the client handoff?',
  ]
    .map((x) => '<span>' + x + '</span>')
    .join('');
}

const stages = [
  ['CAPTURE', 'Start from raw client words', ['Any-language request & voice', 'Attachments & site links', '1-click Demo sandbox']],
  ['REVIEW', 'Verify against exact quotes', ['Deterministic quote verifier', 'Conflict & vague-term flags', 'Readiness & change-order gate']],
  ['PLAN', 'Align decisions, AI stack & tasks', ['Client Qs (3 formats)', 'Pre-start plan & site study', 'Best AI Tool for Each Job (12)']],
  ['HANDOFF', 'Export reviewed deliverables', ['AI prompt & README.md', 'Auto Kanban & Calendar', 'Live MCP & ZIP pack']],
];
let si = 0;
if ($('#stages')) {
  $('#stages').innerHTML = stages
    .map(
      ([tag, t, items]) =>
        '<div class="stage"><div class="stage-title"><small>' +
        tag +
        '</small><h3>' +
        t +
        '</h3></div><div class="stage-grid">' +
        items
          .map((n) => {
            const i = si++;
            return (
              '<article class="stage-card" style="background:' +
              palette[[1, 0, 2, 3][i % 4]] +
              '"><h4>' +
              n +
              '</h4><svg viewBox="0 0 64 64" aria-hidden="true"></svg></article>'
            );
          })
          .join('') +
        '</div></div>'
    )
    .join('');
}

const faqItems = [
  ['What makes BriefReady different from ChatGPT, Notion AI, or generic prompt generators?', 'General AI tools summarize loosely and silently fill gaps with assumptions. BriefReady enforces deterministic normalized-substring quote verification: every Confirmed claim must trace back to an exact quote in the client message, unverified claims automatically downgrade to Unclear, and Missing decisions never receive fabricated quotes.'],
  ['How does deterministic quote verification prevent AI hallucinations?', 'When BriefReady analyzes a request, its rule engine and structured AI extractor cross-check every candidate requirement against original character offsets in the client wording. If a quotation cannot be verified, it stays flagged for human clarification instead of entering confirmed scope.'],
  ['Does BriefReady recommend AI tools and plan steps before building?', 'Yes. Inside Brief Studio, the dedicated AI Tools (12) tab ranks specialist models (ChatGPT, Gemini, Claude, Perplexity, Cursor/Codex, Google Flow, Canva, ElevenLabs, Figma, Playwright) for each stage of your brief with copy-ready prompts, alongside a plain-language Step-by-Step Plan and Website Link Study analyzer.'],
  ['Does the AI invent requirements, prices, or deadlines?', 'No. Unstated budgets, deadlines, audiences, or deliverables remain flagged as "To be confirmed" and surface inside Open Decisions and the Client Questionnaire until confirmed by you and your client.'],
  ['Does it work with voice input and multiple languages?', 'Yes. Speak or paste client messages in English, Hindi/Hinglish, Spanish, French, and other languages — voice input auto-detects your browser language, replies match the input language and script, and source quotes stay verbatim in the original wording.'],
  ['Can testers and judges try the full workspace without creating a Google account?', 'Yes. Test the interactive sample brief directly on this page, or click Demo Login on the Sign-In card for an isolated local Tester Sandbox with preloaded projects, AI Tools (12), Kanban tasks, Questionnaire, and ZIP exports.'],
  ['Where is my data stored, and is it private?', 'Guest and Demo work stay strictly in your browser. Nothing is auto-published or emailed, raw requests are never logged in telemetry, and all AI provider keys stay server-side.'],
  ['What does the project handoff and MCP integration include?', 'Approved briefs compile into a zero-assumption Project Prompt, AI README.md, 3-format Client Questionnaire, synced docs/ markdown pack (only relevant to the discipline), downloadable ZIP, and read-only MCP (brmcp_*) endpoints for coding agents.'],
  ['Does BriefReady send emails, calendar invites, or messages automatically?', 'Never. Message drafts, calendar invites (.ics or OAuth), and AI sync proposals always pause for explicit human approval first.'],
];
const faqTarget = $('#faqList') || $('#faq');
if (faqTarget) {
  faqTarget.innerHTML = faqItems
    .map(([q, a], i) => '<details ' + (i === 0 ? 'open' : '') + '><summary>' + q + '</summary><p>' + a + '</p></details>')
    .join('');
}

if (window.mountBriefPixels && document.getElementById('pixels')) {
  window.mountBriefPixels(document.getElementById('pixels'));
}
if ($('#cookie')) {
  $('#cookie').hidden = localStorage.getItem('briefready.cookie-ok') === '1';
}
if ($('#cookieOk')) {
  $('#cookieOk').onclick = () => {
    if ($('#cookie')) $('#cookie').hidden = true;
    localStorage.setItem('briefready.cookie-ok', '1');
  };
}
if ($('#mobileMenu')) {
  $('#mobileMenu').onclick = () => {
    const b = $('#mobileMenu');
    const open = $('.loop-nav').classList.toggle('open');
    b.setAttribute('aria-expanded', String(open));
  };
}
document.querySelectorAll('.loop-nav nav a').forEach((a) => {
  a.onclick = () => {
    $('.loop-nav')?.classList.remove('open');
    $('#mobileMenu')?.setAttribute('aria-expanded', 'false');
  };
});
