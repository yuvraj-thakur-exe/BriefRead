/* Google-Only Sign-In (with required unchecked Privacy & Terms consent),
 * First-Time 3-Step Workspace Onboarding (#onboarding), and Profile (#account). */
const setupPages = new Set(['onboarding', 'signin', 'signup', 'account']);
const ONB_DONE_KEY = 'briefread.onboarding.completed.v1';
const WS_KEY = 'briefread.workspace.profile.v1';
const CONSENT_KEY = 'briefread.legal.consent.v1';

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
let setupStep = 1;
let authBusy = false;
let authErrorMessage = '';
let authConsentChecked = false; // ALWAYS starts unchecked

function getLegalConsent() {
  try {
    const raw = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
    return raw && raw.accepted ? raw : null;
  } catch { return null; }
}

function recordLegalConsent() {
  const payload = { accepted: true, version: '2026-12', acceptedAt: new Date().toISOString() };
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify(payload)); } catch {}
  return payload;
}

function revokeLegalConsent() {
  try { localStorage.removeItem(CONSENT_KEY); } catch {}
  authConsentChecked = false;
}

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
    destination: stored.destination === 'freelance' ? 'freelance' : 'dashboard',
    reduceMotion: Boolean(stored.reduceMotion),
  };
}

function activeGoogleUser() {
  return window.briefreadAuth?.getUser ? window.briefreadAuth.getUser() : null;
}

function isDemoSessionActive() {
  const u = activeGoogleUser();
  return Boolean(u?.isDemo || u?.provider === 'demo');
}

function seedDemoWorkspaceIfEmpty() {
  try {
    const demoKey = 'briefread.tasks.v1.demo:demo-tester-01';
    if (typeof state !== 'undefined' && Array.isArray(state.saved) && state.saved.length === 0 && window.briefreadSamples?.buildRichSampleBrief) {
      const s0 = window.briefreadSamples.buildRichSampleBrief(0);
      const s1 = window.briefreadSamples.buildRichSampleBrief(1);
      if (s0 && s1) {
        const seeded = [
          {
            title: s0.custom_title || 'Clothing Brand E-Commerce Website',
            savedAt: s0.savedAt || new Date().toISOString(),
            brief: structuredClone(s0),
            demo: true,
            storage: 'browser',
          },
          {
            title: s1.custom_title || 'Cafe Launch Promotional Video',
            savedAt: s1.savedAt || new Date(Date.now() - 86400000).toISOString(),
            brief: structuredClone(s1),
            demo: true,
            storage: 'browser',
          },
        ];
        state.saved = seeded;
        if (typeof saveProjects === 'function') saveProjects();
      }
    }
    const existingTasks = readLocal(demoKey, null);
    if (!Array.isArray(existingTasks) || existingTasks.length === 0) {
      const demoTasks = [
        { id: 'local_demo_1', title: 'Confirm cart/checkout vs catalog-only with client', description: 'Linked to M1 in Clothing Brand E-Commerce Website.', status: 'todo', priority: 'urgent', project_id: 'SAMPLE-001', due_date: null, updated_at: new Date().toISOString(), localOnly: true },
        { id: 'local_demo_2', title: 'Collect 2–3 brand style references & high-res logo', description: 'Linked to E5 in Clothing Brand E-Commerce Website.', status: 'in_progress', priority: 'high', project_id: 'SAMPLE-001', due_date: null, updated_at: new Date().toISOString(), localOnly: true },
        { id: 'local_demo_3', title: 'Audit sample phone clips & logo vector quality', description: 'Linked to E3 in Cafe Launch Promotional Video.', status: 'in_review', priority: 'high', project_id: 'SAMPLE-002', due_date: null, updated_at: new Date().toISOString(), localOnly: true },
        { id: 'local_demo_4', title: 'Create branded cafe logo end-card template', description: 'Linked to E3 in Cafe Launch Promotional Video.', status: 'done', priority: 'medium', project_id: 'SAMPLE-002', due_date: null, updated_at: new Date().toISOString(), localOnly: true },
      ];
      writeLocal(demoKey, demoTasks);
      if (typeof taskOwnerKey !== 'undefined') taskOwnerKey = '';
    }
    const existingContacts = readLocal('briefread.client.contacts.v1', []);
    if (!Array.isArray(existingContacts) || existingContacts.length === 0) {
      writeLocal('briefread.client.contacts.v1', [
        { id: 'demo_c1', opsId: '', type: 'whatsapp', name: 'Aarav Mehta', address: '919820112233' },
        { id: 'demo_c2', opsId: '', type: 'email', name: 'Maya Studio', address: 'maya@example.com' },
      ]);
      if (typeof clientToolState !== 'undefined' && clientToolState) {
        clientToolState.contacts = readLocal('briefread.client.contacts.v1', []);
      }
    }
    const existingQueue = readLocal('briefread.inbox.queue.v1', []);
    if (!Array.isArray(existingQueue) || existingQueue.length === 0) {
      writeLocal('briefread.inbox.queue.v1', [
        {
          id: 'demo_msg_1',
          channel: 'whatsapp',
          sender: 'Aarav Mehta',
          text: 'Phase 1 needs only product catalog & WhatsApp inquiry (checkout later). Target launch date is 2027-02-15. Budget is $3,500 USD.',
          received_at: new Date().toISOString(),
        },
      ]);
    }
    const existingCal = readLocal('briefread.calendar.drafts.v1', []);
    if (!Array.isArray(existingCal) || existingCal.length === 0) {
      const tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
      const dStr = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, '0')}-${String(tmr.getDate()).padStart(2, '0')}`;
      writeLocal('briefread.calendar.drafts.v1', [
        {
          id: 'demo_cal_1',
          title: 'BriefReady · Scope Alignment & Decision Review',
          date: dStr,
          time: '11:00',
          duration: 30,
          agenda: 'Confirm checkout scope, target launch date, and visual references.',
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  } catch {}
}

function resetDemoWorkspace() {
  try {
    const demoKey = 'briefread.tasks.v1.demo:demo-tester-01';
    localStorage.removeItem(demoKey);
    if (typeof state !== 'undefined') {
      state.saved = (state.saved || []).filter((item) => !item.demo);
      if (typeof saveProjects === 'function') saveProjects();
      state.brief = null;
      state.text = '';
    }
    if (typeof taskOwnerKey !== 'undefined') taskOwnerKey = '';
  } catch {}
  seedDemoWorkspaceIfEmpty();
  toast('Demo workspace reset with fresh sample projects and tasks.');
  if (typeof render === 'function') render();
}

window.briefreadDemo = {
  isActive: isDemoSessionActive,
  seed: seedDemoWorkspaceIfEmpty,
  reset: resetDemoWorkspace,
};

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
  if (state.page === 'signin' || state.page === 'signup') {
    window.location.assign(window.location.protocol === 'file:' ? 'index.html' : '/index.html');
    return;
  }
  if (embeddedPreview) { go('dashboard'); return; }
  const setupRoutes = new Set(['onboarding', 'signin', 'signup', 'account']);
  const previous = readNavStack().slice().reverse().find(entry =>
    entry?.page && !setupRoutes.has(entry.page) && pages[entry.page]
  );
  go(previous?.page || 'dashboard');
}

function saveSetup(markComplete = false) {
  const d = setupDraft || localSetup();
  const displayName = String(d.name || d.fullName || '').trim();
  if (!displayName) { toast('Enter your display name to continue.'); return false; }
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
  if (sessionStorage.getItem('briefready.new-workspace') === '1') {
    sessionStorage.removeItem('briefready.new-workspace');
  }
  const returnHash = sessionStorage.getItem('briefread.post_signin_hash');
  if (returnHash) {
    sessionStorage.removeItem('briefread.post_signin_hash');
    const target = typeof parseHashRoute === 'function' ? parseHashRoute(returnHash) : returnHash.replace(/^#/, '');
    if (target) {
      go(target);
      return;
    }
  }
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
      <h1>Welcome to BriefReady.</h1>
      <p class="muted">Tell us how you would like to appear inside your workspace.</p>
      <div class="entry-form">
        <label class="field">Full name<input data-setup-field="fullName" maxlength="64" value="${esc(d.fullName || '')}" placeholder="e.g. Aarav Kulkarni"></label>
        <label class="field">Preferred display name *<input data-setup-field="name" maxlength="40" required value="${esc(d.name || '')}" placeholder="e.g. Aarav"></label>
        <label class="field">Professional title (optional)<input data-setup-field="title" maxlength="80" value="${esc(d.title || '')}" placeholder="e.g. Independent Product Designer"></label>
        <label class="field">Profile photo URL (optional)<input data-setup-field="photoURL" type="url" value="${esc(d.photoURL || '')}" placeholder="https://..."></label>
      </div>
      <div class="row" style="justify-content:space-between;margin-top:22px">
        <button type="button" class="secondary" data-setup-action="exit">Cancel</button>
        <button type="button" class="primary" data-setup-action="onb-next">Continue ${icon('arrow', 15)}</button>
      </div>`;
  } else if (setupStep === 2) {
    body = `<span class="entry-eyebrow">Step 2 of 3 · What You Do</span>
      <h1>Tailor your scoping focus.</h1>
      <p class="muted">Choose your roles and project categories.</p>
      <div class="stack" style="margin-top:16px">
        <div>
          <strong style="font-size:13px">Your role(s)</strong>
          <div class="onb-chip-grid">${setupRoles.map((r) => `<button type="button" class="onb-chip ${(d.roles || []).includes(r) ? 'active' : ''}" data-onb-role="${esc(r)}">${esc(r)}</button>`).join('')}</div>
        </div>
        <div>
          <strong style="font-size:13px">Work categories</strong>
          <div class="onb-chip-grid">${setupCategories.map((c) => `<button type="button" class="onb-chip ${(d.categories || []).includes(c) ? 'active' : ''}" data-onb-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
        </div>
        <label class="field">Custom specialty (optional)<input data-setup-field="customCategory" maxlength="60" value="${esc(d.customCategory || '')}" placeholder="e.g. Shopify migrations"></label>
      </div>
      <div class="row" style="justify-content:space-between;margin-top:22px">
        <button type="button" class="secondary" data-setup-action="onb-prev">Back</button>
        <button type="button" class="primary" data-setup-action="onb-next">Continue ${icon('arrow', 15)}</button>
      </div>`;
  } else if (setupStep === 3) {
    body = `<span class="entry-eyebrow">Step 3 of 3 · Workspace Setup</span>
      <h1>Set up your studio.</h1>
      <p class="muted">Name your workspace and pick a theme.</p>
      <div class="entry-form">
        <label class="field">Workspace name *<input data-setup-field="workspaceName" maxlength="60" value="${esc(d.workspaceName || '')}" placeholder="e.g. Northstar Studio"></label>
        <div class="row" style="gap:10px">
          <label class="field grow">Workspace type<select data-setup-field="workspaceKind">
            <option value="personal" ${d.workspaceKind !== 'team' ? 'selected' : ''}>Personal workspace</option>
            <option value="team" ${d.workspaceKind === 'team' ? 'selected' : ''}>Team workspace</option>
          </select></label>
          <label class="field grow">Language<select data-setup-field="language"><option value="English" selected>English</option></select></label>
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
      <p class="muted">Everything is prepared to scope client projects clearly.</p>
      <div class="onb-summary-box">
        <div><small>Name</small><strong>${esc(d.name || d.fullName || 'Member')}</strong></div>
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
      <div class="landing-brand"><span class="landing-mark"><img src="mark.svg" alt=""></span><span>BriefReady</span></div>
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
    const signingUp = page === 'signup';
    if (gUser) {
      const isDemo = Boolean(gUser.isDemo || gUser.provider === 'demo');
      const initial = (gUser.displayName || gUser.email || 'U')[0].toUpperCase();
      body = `<div class="account-brand"><img src="mark.svg" alt=""></div>
        <span class="entry-eyebrow">${isDemo ? 'Demo Sandbox Active' : signingUp ? 'Workspace Ready' : 'Signed In'}</span>
        <h1>${isDemo ? 'Testing in Demo Mode' : signingUp ? 'Your workspace is ready' : 'Welcome back'}</h1>
        <p class="muted" style="margin:0 0 12px">${isDemo ? 'Explore every brief, quote, task, and export flow in this local browser sandbox. No Google account is required.' : signingUp ? 'You are already signed in with Google. Open your workspace or continue with another account.' : 'Continue where you left off in BriefReady.'}</p>
        <div class="entry-profile-bar"><span class="account-avatar ${isDemo ? 'is-demo' : ''}">${esc(initial)}</span><div><strong>${esc(gUser.displayName)}${isDemo ? ' <span class="demo-inline-pill">Demo</span>' : ''}</strong><small>${esc(gUser.email)}</small></div></div>
        <button class="landing-primary entry-wide" data-setup-action="enter">${isDemo || isOnboardingComplete() ? 'Open Dashboard' : 'Continue Onboarding'} ${icon('arrow', 17)}</button>
        ${isDemo ? '<button type="button" class="entry-text-action" data-setup-action="switch-account">Sign in with a Google account</button><button type="button" class="entry-text-action" data-setup-action="reset-demo">Reset demo data</button>' : `<button type="button" class="entry-text-action" data-setup-action="switch-account">Use a different Google account</button>
        <div class="account-divider"><span>or test in demo mode</span></div>
        <div class="demo-login-box" aria-label="Demo tester login">
          <div class="demo-login-head">
            <span class="demo-login-icon" aria-hidden="true">${icon('play', 14)}</span>
            <div class="demo-login-copy">
              <strong>Demo Tester Login</strong>
              <small>demo@briefready.app · Isolated local sandbox</small>
            </div>
            <span class="demo-inline-pill">1-Click</span>
          </div>
          <button type="button" class="demo-entry-button" data-setup-action="demo-signin" ${authBusy ? 'disabled' : ''}>
            ${icon('arrow', 15)} Try Demo Login
          </button>
        </div>`}`;
    } else {
      body = `<div class="account-brand"><img src="mark.svg" alt=""></div>
        <h1>${signingUp ? 'Create your BriefReady account' : 'Log in to BriefReady'}</h1>
        <p class="account-switch">${signingUp ? 'Already have an account?' : 'New to BriefReady?'} <button type="button" class="inline-link" data-setup-action="${signingUp ? 'signin-page' : 'signup'}">${signingUp ? 'Log in' : 'Sign up'}</button></p>
        <div class="account-divider"><span>Continue with Google</span></div>
        <label class="consent-box" for="signinTermsCheck">
          <input type="checkbox" id="signinTermsCheck" ${authConsentChecked ? 'checked' : ''}>
          <span>I agree to the <button type="button" class="inline-link" data-policy-open="privacy">Privacy Policy</button> and <button type="button" class="inline-link" data-policy-open="terms">Terms &amp; Conditions</button>.</span>
        </label>
        <button type="button" class="google-entry-button" data-setup-action="google-signin" ${authBusy || !authConsentChecked ? 'disabled' : ''} aria-describedby="consentHint">
          <span class="google-letter" aria-hidden="true">G</span> ${authBusy ? 'Connecting to Google…' : 'Continue with Google'}
        </button>
        <p id="consentHint" class="muted" style="font-size:12px;margin:10px 0 0">${authConsentChecked ? 'Ready to sign in with Google.' : 'Check the Privacy & Terms box above to enable Google Sign-In.'}</p>
        <div class="account-divider"><span>or test instantly</span></div>
        <div class="demo-login-box" aria-label="Demo tester login">
          <div class="demo-login-head">
            <span class="demo-login-icon" aria-hidden="true">${icon('play', 14)}</span>
            <div class="demo-login-copy">
              <strong>Demo Tester Login</strong>
              <small>demo@briefready.app · Isolated local sandbox</small>
            </div>
            <span class="demo-inline-pill">1-Click</span>
          </div>
          <button type="button" class="demo-entry-button" data-setup-action="demo-signin" ${authBusy ? 'disabled' : ''}>
            ${icon('arrow', 15)} Try Demo Login
          </button>
          <p class="demo-login-note">Preloads sample briefs and tasks in this browser. No Google account needed. Owner Vault, Google Calendar OAuth, and cloud sync stay locked.</p>
        </div>
        ${!authReady ? '<p class="notice" style="margin-top:12px">Google Sign-In is unavailable in this environment. Use Demo Login above to test the workspace.</p>' : ''}
        ${authErrorMessage ? `<p class="notice error" role="alert" style="margin-top:12px">${esc(authErrorMessage)}</p>` : ''}`;
    }
  } else {
    const d = setupDraft;
    const isDemo = Boolean(gUser?.isDemo || gUser?.provider === 'demo');
    body = `<span class="entry-eyebrow">${isDemo ? 'Demo Profile' : 'Profile'}</span><h1>Profile & preferences</h1>
      <p class="muted">${gUser ? esc(gUser.email) + (isDemo ? ' · Local demo sandbox' : '') : 'Local workspace preferences'}</p>
      <form id="setupForm" class="entry-form">
        <label class="field">Display name<input data-setup-field="name" maxlength="48" required value="${esc(d.name || '')}"></label>
        <label class="field">Professional title<input data-setup-field="title" maxlength="80" value="${esc(d.title || '')}" placeholder="e.g. Product Designer"></label>
        <label class="field">Default start page<select data-setup-field="destination">
          <option value="dashboard" ${d.destination === 'dashboard' ? 'selected' : ''}>Dashboard</option>
          <option value="freelance" ${d.destination === 'freelance' ? 'selected' : ''}>Freelance studio</option>
        </select></label>
        <label class="setup-check"><input type="checkbox" data-setup-field="reduceMotion" ${d.reduceMotion ? 'checked' : ''}> Reduce interface motion</label>
        <button class="landing-primary entry-wide" type="submit">Save preferences</button>
      </form>
      <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">
        <button type="button" class="secondary grow" data-setup-action="reset-onb">Re-run onboarding</button>
        ${isDemo ? '<button type="button" class="secondary grow" data-setup-action="reset-demo">Reset demo data</button>' : ''}
        ${gUser ? '<button type="button" class="secondary grow" data-setup-action="signout">Sign out</button>' : ''}
      </div>`;
  }

  const accountScreen=page==='signin'||page==='signup';
  return `<div class="entry-page ${accountScreen?'account-entry':''}">
    ${accountScreen?`<svg class="account-pattern" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><pattern id="accountPixels" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#c3dbf9"/><path d="M0 0h4v4H0zm4 4h4v4H4z" fill="#a6c7ef"/></pattern>
      <pattern id="accountDots" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#a7bea8"/><path d="M3 0h2v3h3v2H5v3H3V5H0V3h3z" fill="#eaeae8"/></pattern></defs>
      <path fill="url(#accountPixels)" d="M0 0h1200v800H0z"/>
      <defs><g id="accountSeatedFigure" shape-rendering="crispEdges">
        <path fill="url(#accountDots)" d="M105 400h18v-26h28v-14h20v18h-16v32h-16v55h28v14h69v18h-79v-12h-34v-18h-18zM152 494h16v91h-16zm-35 91h86v12h-86z"/>
        <path fill="url(#accountDots)" d="M160 222h16v-18h36v12h16v24h-10v28h-18v16h-36v-20h-14v-28h10zM163 280h40v18h19v42h13v51h-18v33h-67v-19h-16v-65h12v-36h17z"/>
        <path fill="#f4a48c" d="M203 226h17v14h13v17h-15v17h-20v-13h-12v-17h17zM198 265h18v25h-23v-11h5z"/>
        <path fill="url(#accountDots)" d="M151 405h67v13h36v17h24v19h-14v16h-51v-14h-48v-16h-14zM251 449h20v21h-10v69h-12v32h-20v-14h8v-75h10z"/>
        <path fill="#f4a48c" d="M230 558h19v12h24v14h-47v-12h4z"/>
        <path class="account-arm" fill="#f4a48c" d="M205 322h18v17h19v14h24v12h-37v-10h-21z"/>
        <path fill="url(#accountDots)" d="M175 301h30v17h15v16h-20v-12h-25z"/>
      </g></defs>
      <g class="account-sprite"><use href="#accountSeatedFigure"/></g>
      <g class="account-sprite second" transform="translate(1200 20) scale(-1 1)"><use href="#accountSeatedFigure"/></g>
    </svg>`:''}
    <header class="entry-header">
      <button type="button" class="entry-back" data-setup-action="exit">${STUDIO_SVGS?.arrowLeft || ''} Back</button>
      <div class="landing-brand"><span class="landing-mark"><img src="mark.svg" alt=""></span><span>BriefReady</span></div>
    </header>
    <main class="entry-main br-view-enter">
      <aside class="entry-story">
        <div class="landing-badge"><i></i> BriefReady Studio</div>
        <h2>Turn client conversations into <span>clear, buildable scope.</span></h2>
        <p>Every confirmed requirement stays linked to an exact client quote. Missing details stay open until confirmed.</p>
        <div class="entry-story-art" aria-hidden="true">
          <span>${icon('file', 18)} Request</span>
          <span>${icon('scan', 18)} Evidence</span>
          <span>${icon('layers', 18)} Handoff</span>
        </div>
      </aside>
      <section class="entry-card">${body}</section>
    </main>
  </div>`;
}

window.briefreadConsent = { get: getLegalConsent, record: recordLegalConsent, revoke: revokeLegalConsent };
window.addEventListener('briefread:auth-change', () => {
  const currentPage = typeof state !== 'undefined' && state?.page
    ? state.page
    : (location.hash || '').replace(/^#/, '');
  if (typeof renderNav === 'function' && typeof state !== 'undefined') renderNav();
  if (setupPages.has(currentPage) && typeof render === 'function') render();
});
window.addEventListener('briefread:auth-redirect-signin', () => {
  const currentPage = typeof state !== 'undefined' && state?.page
    ? state.page
    : (location.hash || '').replace(/^#/, '');
  if (setupPages.has(currentPage)) {
    recordLegalConsent();
    if (typeof state !== 'undefined') enterWorkspace(true);
    else location.hash = '#onboarding';
  }
});

document.addEventListener('change', (event) => {
  if (event.target.id === 'signinTermsCheck') {
    authConsentChecked = Boolean(event.target.checked);
    authErrorMessage = '';
    render();
  }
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
  }
});

document.addEventListener('click', async (event) => {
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
  if (action === 'onb-next') {
    if (setupStep === 1 && !(setupDraft?.name || setupDraft?.fullName || '').trim()) { toast('Enter your display name to continue.'); return; }
    if (setupStep === 3 && !(setupDraft?.workspaceName || '').trim()) { toast('Enter a workspace name.'); return; }
    setupStep = Math.min(4, setupStep + 1);
    render(); return;
  }
  if (action === 'onb-prev') { setupStep = Math.max(1, setupStep - 1); render(); return; }
  if (action === 'onb-complete') {
    if (saveSetup(true)) {
      try { sessionStorage.removeItem('briefready.new-workspace'); } catch {}
      toast('Workspace ready.');
      const prefs = localSetup();
      setupDraft = null;
      go(prefs.destination || 'dashboard');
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
  if (action === 'demo-signin') {
    if (authBusy) return;
    authBusy = true; authErrorMessage = '';
    try {
      const currentUser = activeGoogleUser();
      if (currentUser && !currentUser.isDemo) {
        await window.briefreadAuth?.signOut?.();
      }
      const demoUser = window.briefreadAuth?.signInAsDemo?.();
      if (!demoUser) {
        authErrorMessage = 'Demo Login is unavailable in this browser.';
        render();
        return;
      }
      if (!localStorage.getItem(ONB_DONE_KEY)) {
        writeLocal('briefread.studio.setup', {
          ...newLocalSetup(),
          fullName: demoUser.displayName,
          name: 'Demo Tester',
          workspaceName: 'Demo Studio',
          destination: 'dashboard',
        });
      }
      seedDemoWorkspaceIfEmpty();
      try { sessionStorage.removeItem('briefready.new-workspace'); } catch {}
      toast('Signed in as Demo Tester (local sandbox).');
      enterWorkspace(false);
    } catch (err) {
      authErrorMessage = err?.message || 'Could not start Demo Login.';
      render();
    } finally {
      authBusy = false;
    }
    return;
  }
  if (action === 'reset-demo') {
    resetDemoWorkspace();
    return;
  }
  if (action === 'google-signin') {
    if (!authConsentChecked) {
      authErrorMessage = 'Please check the Privacy Policy & Terms box before signing in.';
      render(); return;
    }
    if (authBusy) return;
    authBusy = true; authErrorMessage = ''; render();
    recordLegalConsent();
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
  if (action === 'start' || action === 'signin-page' || action === 'signup') {
    setupDraft = null; authErrorMessage = ''; authConsentChecked = false; go(action==='signup'?'signup':'signin'); return;
  }
  if (action === 'account') { setupDraft = localSetup(); go('account'); return; }
  if (action === 'exit') { setupDraft = null; authErrorMessage = ''; setupExit(); return; }
  if (action === 'signout') {
    await window.briefreadAuth?.signOut?.();
    try { writeLocal('briefread.studio.profile.active', false); } catch {}
    setupDraft = null; authConsentChecked = false;
    setupExit();
    toast('Signed out.');
  }
  if (action === 'switch-account') {
    await window.briefreadAuth?.signOut?.();
    try { writeLocal('briefread.studio.profile.active', false); } catch {}
    setupDraft = null; authErrorMessage = ''; authConsentChecked = false;
    go('signin');
    toast('Choose the Google account you want to use.');
  }
});
