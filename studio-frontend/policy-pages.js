(() => {
  const backButton = document.getElementById('policyBack');
  if (!backButton) return;

  backButton.addEventListener('click', () => {
    let cameFromThisSite = false;
    try {
      cameFromThisSite = Boolean(document.referrer) && new URL(document.referrer).origin === window.location.origin;
    } catch {
      cameFromThisSite = false;
    }

    if (cameFromThisSite && window.history.length > 1) {
      window.history.back();
      return;
    }

    window.location.assign('index.html');
  });
})();
