/* Procedural pixel artwork shared by the public footer and account screens (high-FPS cached blit). */
window.mountBriefPixels = function (canvas) {
  if (!canvas || canvas.dataset.mounted) return;
  canvas.dataset.mounted = '1';
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const bgCanvas = document.createElement('canvas');
  const bgCtx = bgCanvas.getContext('2d');
  const small = document.createElement('canvas');
  const s = small.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cell = 8;

  let x = -1000;
  let y = -1000;
  let hasPointer = false;
  let visible = false;
  let pageHidden = document.hidden;
  let frameId = 0;
  let lastDrawTime = 0;
  let cachedW = 0;
  let cachedH = 0;
  let cachedSw = 0;
  let cachedSh = 0;
  let cachedDpr = 1;
  let canvasRect = null;

  const pointerSurface = canvas.closest('.pixel-footer,.account-entry') || canvas;
  const onPointerMove = (e) => {
    if (!canvasRect) canvasRect = canvas.getBoundingClientRect();
    x = e.clientX - canvasRect.left;
    y = e.clientY - canvasRect.top;
    hasPointer = true;
    schedule();
  };
  const onPointerLeave = () => {
    x = -1000;
    y = -1000;
    hasPointer = false;
  };
  const onResize = () => {
    canvasRect = null;
    if (visible) schedule();
  };
  const onVisibility = () => {
    pageHidden = document.hidden;
    if (pageHidden && frameId) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    } else if (!pageHidden && visible) {
      schedule();
    }
  };

  pointerSurface.addEventListener('pointermove', onPointerMove, { passive: true });
  pointerSurface.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  const observer = new IntersectionObserver(
    (entries) => {
      visible = Boolean(entries[0]?.isIntersecting);
      canvasRect = null;
      if (visible && !pageHidden) {
        schedule();
      } else if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
    },
    { rootMargin: '120px 0px' }
  );
  observer.observe(canvas);

  function schedule() {
    if (!frameId && visible && !pageHidden) {
      frameId = requestAnimationFrame(draw);
    }
  }

  function buildStaticGrid(sw, sh) {
    bgCanvas.width = sw;
    bgCanvas.height = sh;
    bgCtx.imageSmoothingEnabled = false;
    bgCtx.fillStyle = '#a5d2e8';
    bgCtx.fillRect(0, 0, sw, sh);
    for (let i = 0; i < sw; i++) {
      for (let j = 0; j < sh; j++) {
        bgCtx.fillStyle = (i + j) % 3 === 0 ? '#8dbbd1' : '#98c6dc';
        bgCtx.fillRect(i, j, 0.52, 0.52);
      }
    }
  }

  function person(cx, cy, scale, flip, t) {
    s.save();
    s.translate(cx, cy);
    s.scale(scale * flip, scale);
    const rect = (color, a, b, w, h) => {
      s.fillStyle = color;
      s.fillRect(a, b, w, h);
    };
    const poly = (color, points) => {
      s.fillStyle = color;
      s.beginPath();
      points.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
      s.closePath();
      s.fill();
    };
    s.rotate(Math.sin(t / 1800) * 0.025);
    const dark = '#527b8f';
    const cloth = '#d4dcd4';
    const skin = '#ffa068';
    rect(dark, -24, -73, 7, 45);
    rect(dark, -29, -78, 18, 6);
    rect(dark, -24, -29, 48, 6);
    rect(dark, -3, -24, 6, 21);
    rect(dark, -23, -4, 45, 5);
    for (const a of [-22, 0, 20]) rect(dark, a, 0, 6, 5);
    poly(cloth, [[-17, -79], [2, -84], [14, -68], [12, -41], [28, -33], [22, -24], [-14, -30], [-20, -53]]);
    poly(dark, [[-12, -34], [20, -34], [30, -24], [24, -4], [15, -4], [16, -22], [-11, -22]]);
    rect(dark, 14, -5, 20, 5);
    rect(skin, -6, -104, 19, 20);
    rect(skin, 8, -96, 8, 9);
    poly(dark, [[-10, -105], [-3, -111], [12, -109], [16, -102], [9, -100], [2, -104], [-6, -96], [-10, -96]]);
    s.save();
    s.translate(0, -73);
    s.rotate(Math.sin(t / 950) * 0.07);
    poly(cloth, [[0, 0], [8, 0], [17, 14], [30, 15], [30, 21], [12, 21], [1, 10]]);
    rect(skin, 28, 14, 10, 7);
    s.restore();
    s.restore();
  }

  function draw(t) {
    frameId = 0;
    if (!visible || pageHidden) return;

    // Gentle 24fps cadence when idle (60fps when pointer interacts) keeps CPU near zero
    const minInterval = hasPointer ? 16 : 42;
    if (lastDrawTime && t - lastDrawTime < minInterval) {
      schedule();
      return;
    }
    lastDrawTime = t;

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w && h) {
      const d = Math.min(devicePixelRatio || 1, 1.5);
      const sw = Math.max(1, Math.ceil(w / cell));
      const sh = Math.max(1, Math.ceil(h / cell));

      if (w !== cachedW || h !== cachedH || d !== cachedDpr) {
        cachedW = w;
        cachedH = h;
        cachedDpr = d;
        canvas.width = Math.round(w * d);
        canvas.height = Math.round(h * d);
        canvasRect = canvas.getBoundingClientRect();
      }
      if (sw !== cachedSw || sh !== cachedSh) {
        cachedSw = sw;
        cachedSh = sh;
        small.width = sw;
        small.height = sh;
        buildStaticGrid(sw, sh);
      }

      // 1) Copy pre-rendered sky/dither grid onto offscreen canvas in a single blit
      s.imageSmoothingEnabled = false;
      s.drawImage(bgCanvas, 0, 0);

      // 2) Draw animated seated characters onto offscreen low-res pixel grid
      const sc = Math.min(sw / 85, sh / 32);
      const side = canvas.closest('.pixel-footer')
        ? Math.min(0.18, Math.max(0.07, (w - 700) / (2 * w) - 0.045))
        : 0.15;
      person(sw * side, sh * 0.86, sc * 0.27, 1, reduced ? 0 : t);
      person(sw * (1 - side), sh * 0.86, sc * 0.27, -1, reduced ? 0 : t + 700);

      // 3) Single crisp pixelated upscale blit (replaces ~19,000 drawImage calls per frame!)
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, sw, sh, 0, 0, w, h);

      // 4) Draw tiny interactive brush ONLY within the 120px pointer radius
      if (hasPointer) {
        const radius = 120;
        const rCells = Math.ceil(radius / cell);
        const cx = Math.floor(x / cell);
        const cy = Math.floor(y / cell);
        const iMin = Math.max(0, cx - rCells);
        const iMax = Math.min(sw - 1, cx + rCells);
        const jMin = Math.max(0, cy - rCells);
        const jMax = Math.min(sh - 1, cy + rCells);
        for (let i = iMin; i <= iMax; i++) {
          const dx = i * cell - x;
          for (let j = jMin; j <= jMax; j++) {
            const dy = j * cell - y;
            const distSq = dx * dx + dy * dy;
            if (distSq >= radius * radius) continue;
            const b = 1 - Math.sqrt(distSq) / radius;
            if (b > 0.05) {
              ctx.fillStyle = b > 0.5 ? '#c8ee3f' : '#ffa068';
              ctx.globalAlpha = b * 0.65;
              const size = cell * b;
              ctx.fillRect(i * cell, j * cell, size, size);
            }
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    if (!reduced && visible && !pageHidden) {
      schedule();
    }
  }

  return () => {
    observer.disconnect();
    pointerSurface.removeEventListener('pointermove', onPointerMove);
    pointerSurface.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibility);
    if (frameId) cancelAnimationFrame(frameId);
  };
};
