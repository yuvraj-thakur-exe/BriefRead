/* Safe motion and interactive convergence ring helpers */
(function () {
  const folderStack = document.querySelector('#folderStack');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (folderStack) {
    const track = document.createElement('div');
    track.className = 'folder-track';
    while (folderStack.firstChild) track.append(folderStack.firstChild);
    const drift = document.createElement('div');
    drift.className = 'folder-drift';
    drift.append(track);
    folderStack.append(drift);
    const original = [...track.children];
    for (let i = original.length; i < 24 && original.length > 0; i++) {
      track.append(original[i % Math.min(3, original.length)].cloneNode(true));
    }
    track.querySelectorAll('.folder').forEach((folder, i) => {
      folder.style.top = i * 38 + 'px';
      folder.style.left = '0';
      folder.style.height = '55px';
      folder.style.setProperty('--tab', [12, 45, 72][i % 3] + '%');
    });
    if (!reduced && window.gsap) {
      gsap.to(track, { y: -114, duration: 9.6, repeat: -1, ease: 'none' });
    }
  }
})();
