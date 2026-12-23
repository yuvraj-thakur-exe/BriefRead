/* Real Firebase Google Auth + workspace setup preferences (zero fake demo login). */
const setupPages = new Set(['onboarding', 'signin', 'signup', 'account']);
const setupRoles = ['Freelancer', 'Agency', 'Product team', 'Student', 'Other'];
const setupServices = [['website', 'Websites'], ['video', 'Video'], ['software', 'Software'], ['design', 'Design'], ['other', 'Other projects']];
let setupDraft = null;
let setupStep = 'welcome';
let authBusy = false;
let authErrorMessage = '';

function newLocalSetup() {
  return { name: '', niche: '', role: 'Freelancer', services: ['website'], destination: 'new', reduceMotion: false };
}
function localSetup() {
  const stored = readLocal('briefread.studio.setup', {});
  const name = readLocal('briefread.studio.profile', '');
  return {
    name: typeof name === 'string' ? name : '',
    niche: typeof stored.niche === 'string' ? stored.niche : '',
    role: setupRoles.includes(stored.role) ? stored.role : 'Freelancer',
    services: Array.isArray(stored.services) ? stored.services.filter((x) => setupServices.some(([id]) => id === x)) : ['website'],
    destination: stored.destination === 'freelance' ? 'freelance' : 'new',
    reduceMotion: Boolean(stored.reduceMotion),
  };
}
function activeGoogleUser() {
  return window.briefreadAuth?.getUser ? window.briefreadAuth.getUser() : null;
}
function activeLocalProfileName() {
  const gUser = activeGoogleUser();
  if (gUser?.displayName) return gUser.displayName;
  const name = readLocal('briefread.studio.profile', '');
  return typeof name === 'string' && readLocal('briefread.studio.profile.active', false) ? name : '';
}
function applyWorkspacePreferences() {
  const prefs = localSetup();
  document.body.classList.toggle('reduce-motion', prefs.reduceMotion);
  if (prefs.services.length && typeof freelanceState !== 'undefined' && !freelanceState.prompt) {
    freelanceState.type = prefs.services[0];
  }
}
function beginSetup(mode = 'onboarding') {
  setupDraft = mode === 'signup' ? newLocalSetup() : localSetup();
  setupStep = mode === 'onboarding' ? 'welcome' : 'profile';
  go(mode);
}
function setupExit() {
  go(embeddedPreview ? 'new' : 'welcome');
}
function setupForm(account = false) {
  const d = setupDraft || localSetup();
  const profile = `<label class="field">Display name<input name="name" data-setup-field="name" maxlength="48" required autocomplete="nickname" value="${esc(d.name)}" placeholder="Your name"></label>
    <label class="field">Your niche<input data-setup-field="niche" maxlength="80" value="${esc(d.niche || '')}" placeholder="e.g. Web design, video editing"></label>
    <label class="field">Your role<select data-setup-field="role">${setupRoles.map((role) => `<option ${role === d.role ? 'selected' : ''}>${role}</option>`).join('')}</select></label>`;
  const preferences = `<fieldset class="setup-fieldset"><legend>Project types</legend><p>Select the work you usually handle.</p>
    <div class="setup-options">${setupServices.map(([id, label]) => `<label><input type="checkbox" data-setup-service="${id}" ${d.services.includes(id) ? 'checked' : ''}> ${label}</label>`).join('')}</div></fieldset>
    <label class="field">Default workspace<select data-setup-field="destination"><option value="new" ${d.destination === 'new' ? 'selected' : ''}>New brief</option><option value="freelance" ${d.destination === 'freelance' ? 'selected' : ''}>Freelance workspace</option></select></label>
    <label class="setup-check"><input type="checkbox" data-setup-field="reduceMotion" ${d.reduceMotion ? 'checked' : ''}> Reduce interface motion</label>`;
  if (account) return profile + preferences;
  return setupStep === 'profile' ? profile : preferences;
}
function entryScreen(page) {
  if (!setupDraft) {
    setupDraft = page === 'signup' ? newLocalSetup() : localSetup();
    if (page === 'signup') setupStep = 'profile';
    if (page === 'onboarding') setupStep = 'welcome';
  }
  if (page === 'signup' && setupStep === 'welcome') setupStep = 'profile';
  const gUser = activeGoogleUser();
  const authReady = Boolean(window.briefreadAuth?.isConfigured?.());
  let body = '';
  if (page === 'signin' || page === 'signup') {
    if (gUser) {
      const initial = (gUser.displayName || gUser.email || 'U')[0].toUpperCase();
      body = `<span class="entry-eyebrow">ACCOUNT</span><h1>Welcome back</h1>
        <div class="entry-profile-bar"><span class="account-avatar">${esc(initial)}</span><div><strong>${esc(gUser.displayName)}</strong><small>${esc(gUser.email)}</small></div></div>
        <button class="landing-primary entry-wide" data-setup-action="enter">Open workspace ${icon('arrow', 17)}</button>
        <div class="row" style="margin-top:10px;gap:8px">
          <button class="entry-text-action grow" style="margin:0" data-setup-action="account">Profile & preferences</button>
          <button class="entry-text-action grow" style="margin:0" data-setup-action="signout">Sign out</button>
        </div>`;
    } else {
      body = `<span class="entry-eyebrow">BRIEFREAD STUDIO</span><h1>Sign in</h1>
        <p>Sign in with Google to save your profile across sessions, or continue as a guest.</p>
        <button class="google-entry-button" data-setup-action="google-signin" ${authBusy ? 'disabled' : ''}>
          <span class="google-letter" aria-hidden="true">G</span> ${authBusy ? 'Connecting…' : 'Continue with Google'}
        </button>
        ${authErrorMessage ? `<p class="notice error" id="googleStatus" role="alert" style="margin-top:10px">${esc(authErrorMessage)}</p>` : ''}
        ${!authReady ? '<p class="entry-note" role="status">Google Sign-In is unavailable in this environment.</p>' : ''}
        <button class="entry-text-action" data-setup-action="guest">Continue as guest</button>`;
    }
  } else if (page === 'account') {
    body = `<span class="entry-eyebrow">ACCOUNT</span><h1>Profile & preferences</h1>
      <p>${gUser ? esc(gUser.email) : 'Manage your workspace defaults.'}</p>
      <form id="setupForm" class="entry-form">${setupForm(true)}<button class="landing-primary entry-wide" type="submit">Save preferences</button></form>
      ${gUser ? '<button class="entry-text-action" data-setup-action="signout">Sign out</button>' : '<button class="google-entry-button" style="margin-top:12px" data-setup-action="google-signin"><span class="google-letter" aria-hidden="true">G</span> Sign in with Google</button>'}`;
  } else if (setupStep === 'welcome') {
    body = `<span class="entry-eyebrow">WELCOME</span><h1>Set up your workspace</h1>
      <p>Choose your project focus and default start page.</p>
      <div class="entry-benefits"><span>${icon('file', 18)} Client briefs</span><span>${icon('code', 18)} Agent prompts</span><span>${icon('check', 18)} Delivery checks</span></div>
      <button class="landing-primary entry-wide" data-setup-action="next">Get started ${icon('arrow', 17)}</button>
      <button class="entry-text-action" data-setup-action="guest">Skip for now</button>`;
  } else {
    const step = setupStep === 'profile' ? 1 : 2;
    body = `<span class="entry-eyebrow">STEP ${step} OF 2</span><div class="entry-progress"><i style="width:${step * 50}%"></i></div>
      <h1>${step === 1 ? 'Your profile' : 'Your workflow'}</h1>
      <p>${step === 1 ? 'Set your display name and role.' : 'Pick your usual project types.'}</p>
      <form id="setupForm" class="entry-form">${setupForm()}<button class="landing-primary entry-wide" type="submit">${step === 1 ? 'Continue' : 'Finish setup'}</button></form>
      <button class="entry-text-action" data-setup-action="back-step">Back</button>`;
  }
  return `<div class="entry-page"><header class="entry-header"><button class="entry-back" data-setup-action="exit"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m6 6-6-6 6-6"/></svg> Back</button>
    <div class="landing-brand"><span class="landing-mark"><img src="mark.svg" alt=""></span><span>BriefRead</span></div></header>
    <main class="entry-main"><aside class="entry-story"><div class="landing-badge"><i></i> BriefRead Studio</div>
      <h2>From client request to <span>clear handoff.</span></h2>
      <p>Turn messy requests into source-linked briefs, targeted questions, and ready-to-build prompts.</p>
      <div class="entry-story-art" aria-hidden="true"><span>${icon('file', 20)} Request</span><span>${icon('scan', 20)} Evidence</span><span>${icon('layers', 20)} Handoff</span></div>
    </aside><section class="entry-card">${body}
      <div class="entry-disclosure"><span>Private by default</span><button type="button" data-nav="policies">Privacy & terms</button></div>
    </section></main></div>`;
}
function saveSetup() {
  if (!setupDraft?.name.trim()) {
    toast('Enter a display name.');
    return false;
  }
  const d = { ...setupDraft, name: setupDraft.name.trim() };
  try {
    writeLocal('briefread.studio.profile', d.name);
    writeLocal('briefread.studio.profile.active', true);
    writeLocal('briefread.studio.setup', { niche: d.niche, role: d.role, services: d.services, destination: d.destination, reduceMotion: d.reduceMotion });
  } catch {
    toast('Browser storage is unavailable.');
    return false;
  }
  applyWorkspacePreferences();
  return true;
}
function enterWorkspace() {
  const prefs = localSetup();
  setupDraft = null;
  go(prefs.destination);
}
window.addEventListener('briefread:auth-change', () => {
  if (typeof renderNav === 'function') renderNav();
  if (setupPages.has(state.page)) render();
});
document.addEventListener('input', (event) => {
  const el = event.target;
  if (!setupDraft) return;
  if (el.dataset.setupField) setupDraft[el.dataset.setupField] = el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.setupService) {
    const id = el.dataset.setupService;
    setupDraft.services = el.checked ? [...new Set([...setupDraft.services, id])] : setupDraft.services.filter((x) => x !== id);
  }
});
document.addEventListener('submit', (event) => {
  if (event.target.id !== 'setupForm') return;
  event.preventDefault();
  if (state.page !== 'account' && setupStep === 'profile') {
    if (!setupDraft.name.trim()) { toast('Enter a display name.'); return; }
    setupStep = 'preferences';
    render();
    return;
  }
  if (saveSetup()) {
    toast('Workspace preferences saved.');
    if (state.page === 'account') { render(); return; }
    enterWorkspace();
  }
});
document.addEventListener('click', async (event) => {
  const action = event.target.closest('[data-setup-action]')?.dataset.setupAction;
  if (!action) return;
  if (action === 'google-signin') {
    if (authBusy) return;
    authBusy = true;
    authErrorMessage = '';
    render();
    try {
      const user = await window.briefreadAuth.signInWithGoogle();
      if (user) {
        toast('Signed in as ' + user.displayName);
        enterWorkspace();
      }
    } catch (err) {
      authErrorMessage = err?.message || 'Google Sign-In failed. Please try again.';
    } finally {
      authBusy = false;
      if (setupPages.has(state.page)) render();
    }
    return;
  }
  if (action === 'enter') { enterWorkspace(); return; }
  if (action === 'start') { beginSetup('onboarding'); return; }
  if (action === 'signup') { setupDraft = null; authErrorMessage = ''; go('signin'); return; }
  if (action === 'signin-page') { setupDraft = null; authErrorMessage = ''; go('signin'); return; }
  if (action === 'account') {
    const gUser = activeGoogleUser();
    setupDraft = localSetup();
    if (gUser?.displayName && !setupDraft.name) setupDraft.name = gUser.displayName;
    go('account');
    return;
  }
  if (action === 'exit') { setupDraft = null; authErrorMessage = ''; setupExit(); return; }
  if (action === 'guest') { setupDraft = null; authErrorMessage = ''; go('new'); return; }
  if (action === 'next') { setupStep = 'profile'; render(); return; }
  if (action === 'back-step') { setupStep = setupStep === 'preferences' ? 'profile' : 'welcome'; if (state.page === 'signup' && setupStep === 'welcome') go('onboarding'); else render(); return; }
  if (action === 'signout') {
    await window.briefreadAuth?.signOut?.();
    try { writeLocal('briefread.studio.profile.active', false); } catch {}
    setupDraft = null;
    setupExit();
    toast('Signed out.');
  }
});
