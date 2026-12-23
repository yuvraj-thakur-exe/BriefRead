/* BriefRead Theme Engine (4 full themes) & restrained Motion / Reveal system. */
(function () {
  const THEME_KEY = 'briefread.studio.theme.v1';
  const THEMES = [
    { id: 'atelier', name: 'Atelier', desc: 'Warm ivory editorial canvas · Forest & brass', swatchA: '#EFECE3', swatchB: '#F5F2EA', swatchAccent: '#344C40' },
    { id: 'obsidian', name: 'Obsidian', desc: 'Deep charcoal workspace · Warm ink & copper', swatchA: '#111211', swatchB: '#1D1F1D', swatchAccent: '#C29568' },
    { id: 'midnight', name: 'Midnight', desc: 'Deep navy & slate · Muted teal precision', swatchA: '#0B111B', swatchB: '#151F2E', swatchAccent: '#5B9AA9' },
    { id: 'forest', name: 'Forest', desc: 'Sage cream canvas · Deep forest sidebar', swatchA: '#1F3028', swatchB: '#F7F8F4', swatchAccent: '#284538' },
  ];
  const VALID = new Set(THEMES.map((t) => t.id));
  let revealObserver = null;

  function getTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved && VALID.has(saved)) return saved;
    } catch {}
    return 'atelier';
  }

  function applyTheme(id, persist = true) {
    const next = VALID.has(id) ? id : 'atelier';
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = THEMES.find((t) => t.id === next)?.swatchB || '#F5F2EA';
    if (persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch {}
    }
    document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themePick === next);
      btn.setAttribute('aria-pressed', String(btn.dataset.themePick === next));
    });
    const chipName = document.getElementById('topbarThemeName');
    if (chipName) chipName.textContent = THEMES.find((t) => t.id === next)?.name || 'Atelier';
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

  function initReveals(root) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('reduce-motion');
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
  };

  applyTheme(getTheme(), false);
})();
