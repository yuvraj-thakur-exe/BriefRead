/* Split Auth (#signin), First-Time 3-Step Workspace Onboarding (#onboarding), and Profile (#account). */
const setupPages = new Set(['onboarding', 'signin', 'signup', 'account']);
const ONB_DONE_KEY = 'briefread.onboarding.completed.v1';
const WS_KEY = 'briefread.workspace.profile.v1';

const setupRoles = [
  'Freelancer', 'Software developer', 'Designer', 'Agency owner',
  'Project manager', 'Video editor', 'Content creator', 'Consultant', 'Student', 'Other',
];
const setupCategories = [
  'Web development', 'Mobile applications', 'UI/UX design', 'Branding',
  'Video production', 'Graphic design', 'AI and automation', 'Marketing', 'Documentation', 'Consulting',
];
const setupServices = [['website', 'Websites'], ['video', 'Video'], ['software', 'Software'], ['design', 'Design'], ['other', 'Other projects']];

let setupDraft = null;
let setupStep = 1; // 1 profile | 2 roles | 3 workspace | 4 ready
let authTab = 'google'; // google | email | magic
let authBusy = false;
let authErrorMessage = '';
let authStatusNote = '';
let showPassword = false;

function isOnboardingComplete() {
  try { return localStorage.getItem(ONB_DONE_KEY) === '1'; } catch { return false; }
}

function newLocalSetup() {
  const gUser = activeGoogleUser();
  return {
    fullName: gUser?.displayName || '',
    name: gUser?.displayName ? gUser.displayName.split(' ')[0] : '',
    title: '',
    photoURL: gUser?.photoURL || '',
    roles: ['Freelancer'],
    categories: ['Web development'],
    customCategory: '',
    workspaceName: gUser?.displayName ? `${gUser.displayName.split(' ')[0]}'s Studio` : 'My Studio',
    workspaceKind: 'personal',
    theme: window.briefreadTheme?.get?.() || 'atelier',
    language: 'English',
    niche: '',
    role: 'Freelancer',
    services: ['website'],
    destination: 'dashboard',
    reduceMotion: false,
  };
}

function localSetup() {
  const stored = readLocal('briefread.studio.setup', {});
  const name = readLocal('briefread.studio.profile', '');
  const gUser = activeGoogleUser();
  return {
    ...newLocalSetup(),
    ...stored,
    fullName: typeof stored.fullName === 'string' && stored.fullName ? stored.fullName : (gUser?.displayName || (typeof name === 'string' ? name : '')),
    name: typeof name === 'string' && name ? name : (gUser?.displayName || ''),
    roles: Array.isArray(stored.roles) && stored.roles.length ? stored.roles : [stored.role || 'Freelancer'],
    categories: Array.isArray(stored.categories) && stored.categories.length ? stored.categories : ['Web development'],
    theme: window.briefreadTheme?.get?.() || stored.theme || 'atelier',
    services: Array.isArray(stored.services) ? stored.services.filter((x) => setupServices.some(([id]) => id === x)) : ['website'],
    destination: stored.destination === 'freelance' ? 'freelance' : (stored.destination === 'new' ? 'new' : 'dashboard'),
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
  if (window.briefreadTheme && prefs.theme) window.briefreadTheme.set(prefs.theme, false);
}

function beginSetup(mode = 'onboarding') {
  setupDraft = localSetup();
  setupStep = 1;
  go(mode);
}

function setupExit() {
  go(embeddedPreview ? 'new' : 'welcome');
}

function saveSetup(markComplete = false) {
  const d = setupDraft || localSetup();
  const displayName = String(d.name || d.fullName || '').trim();
  if (!displayName) {
    toast('Enter your display name to continue.');
    return false;
  }
  const finalCats = [...new Set([...(d.categories || []), ...(d.customCategory?.trim() ? [d.customCategory.trim()] : [])])];
  const wsName = String(d.workspaceName || `${displayName}'s Studio`).trim();
  try {
    writeLocal('briefread.studio.profile', displayName);
    writeLocal('briefread.studio.profile.active', true);
    writeLocal('briefread.studio.setup', {
      fullName: String(d.fullName || displayName).trim(),
      title: String(d.title || '').trim(),
      photoURL: String(d.photoURL || '').trim(),
      roles: d.roles?.length ? d.roles : ['Freelancer'],
      role: d.roles?.[0] || 'Freelancer',
      categories: finalCats.length ? finalCats : ['Web development'],
      workspaceName: wsName,
      workspaceKind: d.workspaceKind === 'team' ? 'team' : 'personal',
      theme: d.theme || window.briefreadTheme?.get?.() || 'atelier',
      language: d.language || 'English',
      niche: finalCats.join(', '),
      services: d.services?.length ? d.services : ['website'],
      destination: d.destination || 'dashboard',
      reduceMotion: Boolean(d.reduceMotion),
    });
    // Idempotent personal workspace record (avoids duplicate creation on retries)
    const existingWs = readLocal(WS_KEY, null);
    if (!existingWs || existingWs.name !== wsName || existingWs.kind !== d.workspaceKind) {
      writeLocal(WS_KEY, {
        id: existingWs?.id || 'ws_' + displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) + '_01',
        name: wsName,
        kind: d.workspaceKind === 'team' ? 'team' : 'personal',
        updatedAt: new Date().toISOString(),
      });
    }
    if (window.briefreadTheme && d.theme) window.briefreadTheme.set(d.theme, true);
    if (markComplete) localStorage.setItem(ONB_DONE_KEY, '1');
  } catch {
    toast('Browser storage is unavailable.');
    return false;
  }
  applyWorkspacePreferences();
  return true;
}

function enterWorkspace(isNewSignIn = false) {
  if (isNewSignIn && !isOnboardingComplete()) {
    setupDraft = localSetup();
    setupStep = 1;
    go('onboarding');
    return;
  }
  const prefs = localSetup();
  setupDraft = null;
  go(prefs.destination || 'dashboard');
}

function onboardingScreen() {
  const d = setupDraft || (setupDraft = localSetup());
  const labels = ['Profile', 'Discipline', 'Workspace', 'Ready'];
  const pills = `<div class="onb-steps" aria-label="Onboarding progress">${labels.map((lbl, i) => {
    const idx = i + 1;
    return `<div class="onb-step-pill ${idx < setupStep ? 'done' : idx === setupStep ? 'active' : ''}"><i></i><span>${idx}. ${lbl}</span></div>`;
  }).join('')}</div>`;

  let body = '';
  if (setupStep === 1) {
    body = `<span class="entry-eyebrow">Step 1 of 3 · Personal Profile</span>
      <h1>Welcome to BriefRead.</h1>
      <p class="muted">Tell us how you would like to appear inside your workspace.</p>
      <div class="entry-form">
        <label class="field">Full name<input data-setup-field="fullName" maxlength="64" value="${esc(d.fullName || '')}" placeholder="e.g. Aarav Kulkarni"></label>
        <label class="field">Preferred display name *<input data-setup-field="name" maxlength="40" required value="${esc(d.name || '')}" placeholder="e.g. Aarav"></label>
        <label class="field">Professional title (optional)<input data-setup-field="title" maxlength="80" value="${esc(d.title || '')}" placeholder="e.g. Independent Product Designer"></label>
        <label class="field">Profile photo URL (optional)<input data-setup-field="photoURL" type="url" value="${esc(d.photoURL || '')}" placeholder="https://..."></label>
      </div>
      <div class="row" style="justify-content:space-between;margin-top:22px">
        <button type="button" class="secondary" data-setup-action="guest">Skip as guest</button>
        <button type="button" class="primary" data-setup-action="onb-next">Continue ${icon('arrow', 15)}</button>
      </div>`;
  } else if (setupStep === 2) {
    body = `<span class="entry-eyebrow">Step 2 of 3 · What You Do</span>
      <h1>Tailor your scoping focus.</h1>
      <p class="muted">Choose your primary roles and project categories. You can select more than one.</p>
      <div class="stack" style="margin-top:16px">
        <div>
          <strong style="font-size:13px">Your role(s)</strong>
          <div class="onb-chip-grid">${setupRoles.map((r) => `<button type="button" class="onb-chip ${(d.roles || []).includes(r) ? 'active' : ''}" data-onb-role="${esc(r)}">${esc(r)}</button>`).join('')}</div>
        </div>
        <div>
          <strong style="font-size:13px">Work categories</strong>
          <div class="onb-chip-grid">${setupCategories.map((c) => `<button type="button" class="onb-chip ${(d.categories || []).includes(c) ? 'active' : ''}" data-onb-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
        </div>
        <label class="field">Custom specialty (optional)<input data-setup-field="customCategory" maxlength="60" value="${esc(d.customCategory || '')}" placeholder="e.g. Shopify migrations, SaaS pitch decks"></label>
      </div>
      <div class="row" style="justify-content:space-between;margin-top:22px">
        <button type="button" class="secondary" data-setup-action="onb-prev">Back</button>
        <button type="button" class="primary" data-setup-action="onb-next">Continue ${icon('arrow', 15)}</button>
      </div>`;
  } else if (setupStep === 3) {
    body = `<span class="entry-eyebrow">Step 3 of 3 · Workspace Setup</span>
      <h1>Set up your studio.</h1>
      <p class="muted">Name your workspace and choose a theme. Switching themes previews live.</p>
      <div class="entry-form">
        <label class="field">Workspace name *<input data-setup-field="workspaceName" maxlength="60" value="${esc(d.workspaceName || '')}" placeholder="e.g. Northstar Studio"></label>
        <div class="row" style="gap:10px">
          <label class="field grow">Workspace type<select data-setup-field="workspaceKind">
            <option value="personal" ${d.workspaceKind !== 'team' ? 'selected' : ''}>Personal workspace</option>
            <option value="team" ${d.workspaceKind === 'team' ? 'selected' : ''}>Team workspace</option>
          </select></label>
          <label class="field grow">Language<select data-setup-field="language">
            <option value="English" selected>English</option>
          </select></label>
        </div>
        <div>
          <strong style="font-size:13px">Appearance theme</strong>
          ${window.briefreadTheme ? window.briefreadTheme.renderSwatches(d.theme) : ''}
        </div>
      </div>
      <div class="row" style="justify-content:space-between;margin-top:22px">
        <button type="button" class="secondary" data-setup-action="onb-prev">Back</button>
        <button type="button" class="primary" data-setup-action="onb-next">Finish setup ${icon('arrow', 15)}</button>
      </div>`;
  } else {
    const tName = window.briefreadTheme?.list?.find((t) => t.id === (d.theme || window.briefreadTheme.get()))?.name || 'Atelier';
    body = `<span class="entry-eyebrow">Complete</span>
      <h1>Your workspace is ready.</h1>
      <p class="muted">Everything is prepared to turn informal client messages into crisp, evidence-linked briefs.</p>
      <div class="onb-summary-box">
        <div><small>Name</small><strong>${esc(d.name || d.fullName || 'Guest')}</strong></div>
        <div><small>Workspace</small><strong>${esc(d.workspaceName || 'My Studio')}</strong></div>
        <div><small>Role</small><strong>${esc((d.roles || ['Freelancer']).join(', '))}</strong></div>
        <div><small>Theme</small><strong>${esc(tName)}</strong></div>
      </div>
      <div class="row" style="justify-content:space-between;margin-top:20px">
        <button type="button" class="secondary" data-setup-action="onb-prev">Adjust details</button>
        <button type="button" class="primary" data-setup-action="onb-complete">Get Started ${icon('arrow', 16)}</button>
      </div>`;
  }

  return `<div class="onb-shell">
    <header class="entry-header">
      <button type="button" class="entry-back" data-setup-action="exit">${STUDIO_SVGS?.arrowLeft || ''} Back</button>
      <div class="landing-brand"><span class="landing-mark"><img src="mark.svg" alt=""></span><span>BriefRead</span></div>
    </header>
    <main class="onb-main"><section class="onb-card br-view-enter">${pills}${body}</section></main>
  </div>`;
}

function entryScreen(page) {
  if (page === 'onboarding') return onboardingScreen();
  if (!setupDraft) setupDraft = localSetup();
  const gUser = activeGoogleUser();
  const authReady = Boolean(window.briefreadAuth?.isConfigured?.());
  let body = '';

  if (page === 'signin' || page === 'signup') {
    if (gUser) {
      const initial = (gUser.displayName || gUser.email || 'U')[0].toUpperCase();
      body = `<span class="entry-eyebrow">Account</span><h1>Welcome back</h1>
        <div class="entry-profile-bar"><span class="account-avatar">${esc(initial)}</span><div><strong>${esc(gUser.displayName)}</strong><small>${esc(gUser.email)}</small></div></div>
        <button class="landing-primary entry-wide" data-setup-action="enter">${isOnboardingComplete() ? 'Open Dashboard' : 'Continue Onboarding'} ${icon('arrow', 17)}</button>
        <div class="row" style="margin-top:10px;gap:8px">
          <button class="entry-text-action grow" style="margin:0" data-setup-action="account">Profile & preferences</button>
          <button class="entry-text-action grow" style="margin:0" data-setup-action="signout">Sign out</button>
        </div>`;
    } else {
      body = `<span class="entry-eyebrow">BriefRead Studio</span><h1>Sign in to your workspace</h1>
        <p class="muted">Keep briefs, approvals, and theme preferences organized in one place.</p>
        <div class="auth-tabs" role="tablist" aria-label="Sign-in method">
          <button type="button" class="${authTab === 'google' ? 'active' : ''}" data-auth-tab="google">Google</button>
          <button type="button" class="${authTab === 'email' ? 'active' : ''}" data-auth-tab="email">Email</button>
          <button type="button" class="${authTab === 'magic' ? 'active' : ''}" data-auth-tab="magic">Magic link</button>
        </div>
        ${authTab === 'google' ? `
          <button class="google-entry-button" data-setup-action="google-signin" ${authBusy ? 'disabled' : ''}>
            <span class="google-letter" aria-hidden="true">G</span> ${authBusy ? 'Connecting…' : 'Continue with Google'}
          </button>
          ${!authReady ? '<p class="entry-note">Google Sign-In is unavailable in this environment.</p>' : ''}
        ` : authTab === 'email' ? `
          <form id="emailAuthForm" class="entry-form">
            <label class="field">Email address<input name="email" type="email" required autocomplete="email" placeholder="you@studio.com"></label>
            <label class="field">Password<div class="pw-wrap"><input name="password" type="${showPassword ? 'text' : 'password'}" required minlength="8" autocomplete="current-password" placeholder="••••••••"><button type="button" class="pw-toggle" data-setup-action="toggle-pw">${showPassword ? 'Hide' : 'Show'}</button></div></label>
            <button type="submit" class="landing-primary entry-wide">Sign in / Create account</button>
          </form>
        ` : `
          <form id="magicAuthForm" class="entry-form">
            <label class="field">Work email<input name="email" type="email" required autocomplete="email" placeholder="you@studio.com"></label>
            <button type="submit" class="landing-primary entry-wide">Send magic link</button>
          </form>
        `}
        ${authErrorMessage ? `<p class="notice error" role="alert" style="margin-top:12px">${esc(authErrorMessage)}</p>` : ''}
        ${authStatusNote ? `<p class="notice" role="status" style="margin-top:12px">${esc(authStatusNote)}</p>` : ''}
        <button class="entry-text-action" data-setup-action="guest">Continue as guest (no account needed)</button>`;
    }
  } else {
    const d = setupDraft;
    body = `<span class="entry-eyebrow">Profile</span><h1>Profile & preferences</h1>
      <p class="muted">${gUser ? esc(gUser.email) : 'Local workspace preferences'}</p>
      <form id="setupForm" class="entry-form">
        <label class="field">Display name<input data-setup-field="name" maxlength="48" required value="${esc(d.name || '')}"></label>
        <label class="field">Professional title<input data-setup-field="title" maxlength="80" value="${esc(d.title || '')}" placeholder="e.g. Product Designer"></label>
        <label class="field">Default start page<select data-setup-field="destination">
          <option value="dashboard" ${d.destination === 'dashboard' ? 'selected' : ''}>Dashboard</option>
          <option value="new" ${d.destination === 'new' ? 'selected' : ''}>New brief</option>
          <option value="freelance" ${d.destination === 'freelance' ? 'selected' : ''}>Freelance studio</option>
        </select></label>
        <label class="setup-check"><input type="checkbox" data-setup-field="reduceMotion" ${d.reduceMotion ? 'checked' : ''}> Reduce interface motion</label>
        <button class="landing-primary entry-wide" type="submit">Save preferences</button>
      </form>
      <div class="row" style="margin-top:12px;gap:8px">
        <button type="button" class="entry-text-action grow" style="margin:0" data-setup-action="reset-onb">Re-run onboarding</button>
        ${gUser ? '<button type="button" class="entry-text-action grow" style="margin:0" data-setup-action="signout">Sign out</button>' : ''}
      </div>`;
  }

  return `<div class="entry-page">
    <header class="entry-header">
      <button type="button" class="entry-back" data-setup-action="exit">${STUDIO_SVGS?.arrowLeft || ''} Back</button>
      <div class="landing-brand"><span class="landing-mark"><img src="mark.svg" alt=""></span><span>BriefRead</span></div>
    </header>
    <main class="entry-main br-view-enter">
      <aside class="entry-story">
        <div class="landing-badge"><i></i> Atelier Scoping Studio</div>
        <h2>Turn client conversations into <span>clear, buildable scope.</span></h2>
        <p>Every confirmed requirement stays linked to an exact client quote. Missing details remain open until agreed.</p>
        <div class="entry-story-art" aria-hidden="true">
          <span>${icon('file', 18)} Request</span>
          <span>${icon('scan', 18)} Evidence</span>
          <span>${icon('layers', 18)} Handoff</span>
        </div>
      </aside>
      <section class="entry-card">${body}
        <div class="entry-disclosure"><span>Private by default</span><button type="button" data-nav="policies">Privacy & terms</button></div>
      </section>
    </main>
  </div>`;
}

window.addEventListener('briefread:auth-change', () => {
  if (typeof renderNav === 'function') renderNav();
  if (setupPages.has(state.page)) render();
});

document.addEventListener('input', (event) => {
  const el = event.target;
  if (!setupDraft) return;
  if (el.dataset.setupField) setupDraft[el.dataset.setupField] = el.type === 'checkbox' ? el.checked : el.value;
});

document.addEventListener('submit', (event) => {
  if (event.target.id === 'setupForm') {
    event.preventDefault();
    if (saveSetup(false)) { toast('Preferences saved.'); render(); }
    return;
  }
  if (event.target.id === 'emailAuthForm' || event.target.id === 'magicAuthForm') {
    event.preventDefault();
    authErrorMessage = '';
    authStatusNote = 'Email/password and magic-link auth require Supabase Auth environment configuration on the backend. Use Google Sign-In or continue as a guest.';
    render();
  }
});

document.addEventListener('click', async (event) => {
  const tBtn = event.target.closest('[data-auth-tab]');
  if (tBtn) { authTab = tBtn.dataset.authTab; authErrorMessage = ''; authStatusNote = ''; render(); return; }

  const roleBtn = event.target.closest('[data-onb-role]');
  if (roleBtn && setupDraft) {
    const r = roleBtn.dataset.onbRole;
    const set = new Set(setupDraft.roles || []);
    if (set.has(r) && set.size > 1) set.delete(r); else set.add(r);
    setupDraft.roles = [...set];
    render(); return;
  }

  const catBtn = event.target.closest('[data-onb-cat]');
  if (catBtn && setupDraft) {
    const c = catBtn.dataset.onbCat;
    const set = new Set(setupDraft.categories || []);
    if (set.has(c) && set.size > 1) set.delete(c); else set.add(c);
    setupDraft.categories = [...set];
    render(); return;
  }

  const action = event.target.closest('[data-setup-action]')?.dataset.setupAction;
  if (!action) return;
  if (action === 'toggle-pw') { showPassword = !showPassword; render(); return; }
  if (action === 'onb-next') {
    if (setupStep === 1 && !(setupDraft?.name || setupDraft?.fullName || '').trim()) {
      toast('Enter your display name to continue.'); return;
    }
    if (setupStep === 3 && !(setupDraft?.workspaceName || '').trim()) {
      toast('Enter a workspace name.'); return;
    }
    setupStep = Math.min(4, setupStep + 1);
    render(); return;
  }
  if (action === 'onb-prev') { setupStep = Math.max(1, setupStep - 1); render(); return; }
  if (action === 'onb-complete') {
    if (saveSetup(true)) {
      toast('Workspace ready.');
      go('dashboard');
    }
    return;
  }
  if (action === 'reset-onb') {
    try { localStorage.removeItem(ONB_DONE_KEY); } catch {}
    setupDraft = localSetup();
    setupStep = 1;
    go('onboarding');
    return;
  }
  if (action === 'google-signin') {
    if (authBusy) return;
    authBusy = true; authErrorMessage = ''; authStatusNote = ''; render();
    try {
      const user = await window.briefreadAuth.signInWithGoogle();
      if (user) {
        toast('Signed in as ' + user.displayName);
        enterWorkspace(true);
      }
    } catch (err) {
      authErrorMessage = err?.message || 'Google Sign-In failed. Please try again.';
    } finally {
      authBusy = false;
      if (setupPages.has(state.page)) render();
    }
    return;
  }
  if (action === 'enter') { enterWorkspace(false); return; }
  if (action === 'start' || action === 'signin-page' || action === 'signup') { setupDraft = null; authErrorMessage = ''; authStatusNote = ''; go('signin'); return; }
  if (action === 'account') { setupDraft = localSetup(); go('account'); return; }
  if (action === 'exit') { setupDraft = null; authErrorMessage = ''; setupExit(); return; }
  if (action === 'guest') { setupDraft = null; authErrorMessage = ''; go('dashboard'); return; }
  if (action === 'signout') {
    await window.briefreadAuth?.signOut?.();
    try { writeLocal('briefread.studio.profile.active', false); } catch {}
    setupDraft = null;
    setupExit();
    toast('Signed out.');
  }
});
