/* BriefRead Theme Engine (Dark-First Graphite + 4 full themes) & Advanced Text / Scroll Motion system. */
(function () {
  const THEME_KEY = 'briefread.studio.theme.v1';
  const THEMES = [
    { id: 'obsidian', name: 'Obsidian', desc: 'AI Studio graphite dark · Emerald mint precision', swatchA: '#14171C', swatchB: '#101216', swatchAccent: '#75D6B1' },
    { id: 'atelier', name: 'Atelier', desc: 'Warm ivory editorial canvas · Forest & brass', swatchA: '#EFECE3', swatchB: '#F6F7F5', swatchAccent: '#087F5B' },
    { id: 'midnight', name: 'Midnight', desc: 'Deep navy & slate · Muted teal precision', swatchA: '#0B111B', swatchB: '#151F2E', swatchAccent: '#5B9AA9' },
    { id: 'forest', name: 'Forest', desc: 'Sage cream canvas · Deep forest sidebar', swatchA: '#1F3028', swatchB: '#F7F8F4', swatchAccent: '#284538' },
  ];
  const VALID = new Set(THEMES.map((t) => t.id));
  let revealObserver = null;
  let placeholderTimer = null;

  function getTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved && VALID.has(saved)) return saved;
    } catch {}
    return 'obsidian';
  }

  function applyTheme(id, persist = true) {
    const next = VALID.has(id) ? id : 'obsidian';
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = THEMES.find((t) => t.id === next)?.swatchB || '#101216';
    if (persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch {}
    }
    document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themePick === next);
      btn.setAttribute('aria-pressed', String(btn.dataset.themePick === next));
    });
    const chipName = document.getElementById('topbarThemeName');
    if (chipName) chipName.textContent = THEMES.find((t) => t.id === next)?.name || 'Obsidian';
    window.dispatchEvent(new CustomEvent('briefread:theme-change', { detail: { theme: next } }));
    return next;
  }

  function renderThemeSwatches(selectedId) {
    const activeId = VALID.has(selectedId) ? selectedId : getTheme();
    return `<div class="theme-swatch-grid" role="group" aria-label="Choose application theme">
      ${THEMES.map((t) => `<button type="button" class="theme-swatch-card ${t.id === activeId ? 'active' : ''}" data-theme-pick="${t.id}" aria-pressed="${t.id === activeId}">
        <span class="theme-swatch-preview" aria-hidden="true">
          <span style="background:${t.swatchA}"></span>
          <span style="background:${t.swatchB};position:relative"><i style="position:absolute;right:5px;bottom:5px;width:10px;height:10px;border-radius:99px;background:${t.swatchAccent}"></i></span>
        </span>
        <span><strong>${t.name}</strong><small>${t.desc}</small></span>
      </button>`).join('')}
    </div>`;
  }

  function isReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('reduce-motion');
  }

  function initTextMotion(root) {
    const scope = root || document;
    const reduce = isReducedMotion();
    scope.querySelectorAll('[data-br-text-reveal]').forEach((el) => {
      if (el.dataset.brRevealed === '1') return;
      el.dataset.brRevealed = '1';
      const mode = el.dataset.brTextReveal || 'words';
      const raw = el.textContent || '';
      if (reduce || !raw.trim()) {
        el.classList.add('is-revealed');
        return;
      }
      if (mode === 'chars') {
        const chars = Array.from(raw);
        el.innerHTML = chars.map((ch, i) => ch === ' '
          ? ' '
          : `<span class="br-char" style="--br-i:${i}">${ch.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</span>`).join('');
      } else {
        const words = raw.trim().split(/\s+/);
        el.innerHTML = words.map((w, i) => `<span class="br-word-mask"><span class="br-word" style="--br-i:${i}">${w.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</span></span>`).join(' ');
      }
      requestAnimationFrame(() => el.classList.add('is-revealed'));
    });

    if (placeholderTimer) { clearInterval(placeholderTimer); placeholderTimer = null; }
    const promptEl = document.getElementById('request');
    if (promptEl && !reduce) {
      const phrases = [
        'Describe your client’s project, deliverables, and constraints…',
        'Paste a website or SaaS development request…',
        'Upload a product requirement document or meeting transcript…',
        'Describe the mobile app or video campaign you want to scope…',
      ];
      let pi = 0;
      placeholderTimer = setInterval(() => {
        if (!document.body.contains(promptEl)) { clearInterval(placeholderTimer); placeholderTimer = null; return; }
        if (document.activeElement === promptEl || promptEl.value.trim()) return;
        pi = (pi + 1) % phrases.length;
        promptEl.setAttribute('placeholder', phrases[pi]);
      }, 3600);
    }
  }

  function initReveals(root) {
    initTextMotion(root);
    const reduce = isReducedMotion();
    const nodes = (root || document).querySelectorAll('.br-reveal');
    if (!nodes.length) return;
    if (reduce || !('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    if (revealObserver) revealObserver.disconnect();
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06 });
    nodes.forEach((n) => revealObserver.observe(n));
  }

  function cycleTheme() {
    const cur = getTheme();
    const idx = THEMES.findIndex((t) => t.id === cur);
    const next = THEMES[(idx + 1) % THEMES.length].id;
    applyTheme(next, true);
    if (typeof toast === 'function') toast(`Theme: ${THEMES.find((t) => t.id === next)?.name}`);
  }

  document.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-theme-pick]');
    if (pick) {
      applyTheme(pick.dataset.themePick, true);
      if (typeof setupDraft !== 'undefined' && setupDraft) setupDraft.theme = pick.dataset.themePick;
      if (typeof toast === 'function') toast(`Theme set to ${THEMES.find((t) => t.id === pick.dataset.themePick)?.name}`);
      return;
    }
    if (e.target.closest('[data-action="cycleTheme"]')) {
      cycleTheme();
    }
  });

  window.briefreadTheme = {
    list: THEMES,
    get: getTheme,
    set: applyTheme,
    cycle: cycleTheme,
    renderSwatches: renderThemeSwatches,
    initReveals,
    initTextMotion,
  };

  applyTheme(getTheme(), false);
})();
