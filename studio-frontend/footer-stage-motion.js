/* Project-stage symbols and lightweight GPU-composited footer choreography. */
document.querySelectorAll('.stage-card').forEach((card, i) => {
  const svg = card.querySelector('svg');
  card.classList.add('stage-motion-' + i);
  if (!svg) return;
  let raf = 0;
  let rect = null;
  card.addEventListener('pointerenter', () => { rect = card.getBoundingClientRect(); }, { passive: true });
  card.addEventListener('pointermove', (e) => {
    if (raf) return;
    const cx = e.clientX;
    const cy = e.clientY;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = rect || card.getBoundingClientRect();
      card.style.setProperty('--look-x', ((cx - r.left) / r.width - 0.5) * 8 + 'px');
      card.style.setProperty('--look-y', ((cy - r.top) / r.height - 0.5) * 6 + 'px');
    });
  }, { passive: true });
  card.addEventListener('pointerleave', () => {
    rect = null;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    card.style.removeProperty('--look-x');
    card.style.removeProperty('--look-y');
  }, { passive: true });
});

// Pause offscreen stage SVG animations so scrolling to footer runs at locked 60-120fps
const stagesRoot = document.getElementById('stages');
if (stagesRoot && 'IntersectionObserver' in window) {
  const stageObs = new IntersectionObserver(
    (entries) => {
      stagesRoot.classList.toggle('is-paused', !entries[0]?.isIntersecting);
    },
    { rootMargin: '120px 0px' }
  );
  stageObs.observe(stagesRoot);
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && window.gsap) {
  const motion = gsap.context(() => {
    gsap.from('.footer-words', {
      y: 22,
      opacity: 0.72,
      duration: 0.55,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.pixel-footer', start: 'top 92%', once: true },
    });
    gsap.from('.footer-card', {
      y: 28,
      opacity: 0,
      duration: 0.55,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.pixel-footer', start: 'top 86%', once: true },
    });
  });
  window.addEventListener('pagehide', () => motion.revert(), { once: true });
}
