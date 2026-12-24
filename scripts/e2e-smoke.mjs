import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const APP_BASE_URL = (process.env.E2E_BASE_URL ?? 'https://briefready-unitycodes.web.app').replace(/\/+$/, '');
const WORKSPACE_BASE_URL = `${APP_BASE_URL}/workspace.html`;
const API_BASE_URL = (process.env.E2E_API_BASE_URL ?? 'https://briefread-api.vercel.app').replace(/\/+$/, '');
const SKIP_API = process.env.E2E_SKIP_API === '1';
const SKIP_HEADERS = process.env.E2E_SKIP_HEADERS === '1';
const SKIP_NEXT = process.env.E2E_SKIP_NEXT === '1';
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function findChromeBinary() {
  for (const candidate of CHROME_CANDIDATES) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  throw new Error('No Chromium/Chrome executable found. Set CHROME_PATH to run E2E smoke checks.');
}

async function waitForJson(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Chrome DevTools endpoint at ${url}`);
}

class CdpSession {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    try { this.ws.close(); } catch {}
  }
}

async function evalJs(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return res?.result?.value;
}

async function checkRoute(cdp, routePath, expectedSnippet, viewports) {
  const results = [];
  for (const vp of viewports) {
    cdp.events = [];
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 1,
      mobile: vp.width < 600,
    });
    await cdp.send('Page.navigate', { url: `${APP_BASE_URL}${routePath}` });
    await new Promise((r) => setTimeout(r, 1800));

    const data = await evalJs(cdp, `(() => ({
      title: document.title,
      hasSnippet: (document.body?.innerText || '').toLowerCase().includes(${JSON.stringify(expectedSnippet.toLowerCase())}),
      hasRemixBtn: Array.from(document.querySelectorAll('button')).some((b) => (b.textContent || '').trim().toLowerCase() === 'remix'),
      hasPublicCmsLabel: (document.body?.innerText || '').toLowerCase().includes('api keys cms'),
      hasSidebarReviewGroup: Array.from(document.querySelectorAll('#sidebar .nav-label')).some((el) => (el.textContent || '').trim().toUpperCase() === 'REVIEW'),
      hasDevNoise: /cloud db env not configured|universal\\/analyze|current display\\s+\\d+\\s*px/i.test(document.body?.innerText || ''),
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      overflowElements: Array.from(document.querySelectorAll('body *')).map((el) => {
        const rect = el.getBoundingClientRect();
        return { tag: el.tagName, id: el.id || '', className: typeof el.className === 'string' ? el.className.slice(0, 100) : '', right: Math.round(rect.right), width: Math.round(rect.width) };
      }).filter((el) => el.right > window.innerWidth + 1 && el.width > 0).slice(0, 8),
      hasEmoji: /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(document.body?.innerText || ''),
      apiOriginVal: document.getElementById('apiOrigin')?.value || ''
    }))()`) ?? {};

    const consoleErrors = cdp.events
      .filter((e) => e.method === 'Runtime.consoleAPICalled' && e.params?.type === 'error')
      .map((e) => (e.params?.args ?? []).map((a) => a.value ?? a.description ?? '').join(' '));
    const exceptions = cdp.events
      .filter((e) => e.method === 'Runtime.exceptionThrown')
      .map((e) => e.params?.exceptionDetails?.text ?? 'exception');

    const overflow = (data.scrollWidth ?? 0) > (data.clientWidth ?? 0) + 2;
    const matched = Boolean(data.hasSnippet) || (data.apiOriginVal || '').toLowerCase().includes(expectedSnippet.toLowerCase());
    results.push({
      route: routePath,
      viewport: `${vp.width}x${vp.height}`,
      ok: matched && !overflow && !data.hasRemixBtn && consoleErrors.length === 0 && exceptions.length === 0,
      hasSnippet: matched,
      hasRemixBtn: Boolean(data.hasRemixBtn),
      overflow,
      scrollWidth: data.scrollWidth,
      clientWidth: data.clientWidth,
      overflowElements: data.overflowElements || [],
      hasEmoji: Boolean(data.hasEmoji),
      hasPublicCmsLabel: Boolean(data.hasPublicCmsLabel),
      hasSidebarReviewGroup: Boolean(data.hasSidebarReviewGroup),
      hasDevNoise: Boolean(data.hasDevNoise),
      outerVerticalOverflow: (data.scrollHeight ?? 0) > (data.innerHeight ?? 0) + 2,
      consoleErrors,
      exceptions,
    });
  }
  return results;
}

async function runInteractiveWorkflows(cdp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const workflows = [];

  // 1. Navigation History: open #saved -> #studio -> click Back -> must return to #saved (NOT #welcome/#new)
  await cdp.send('Page.navigate', { url: `${WORKSPACE_BASE_URL}#saved` });
  await new Promise((r) => setTimeout(r, 900));
  await evalJs(cdp, `go('studio');`);
  await new Promise((r) => setTimeout(r, 600));
  await evalJs(cdp, `document.querySelector('[data-xaction="back"]')?.click();`);
  await new Promise((r) => setTimeout(r, 500));
  const backHash = await evalJs(cdp, `location.hash`);
  workflows.push({ name: 'back_preserves_origin_page', ok: backHash === '#saved', detail: backHash });

  // 2. Load sample -> Edit preview title + flowchart node + link -> Save -> reload -> verify persistence
  await evalJs(cdp, `go('studio');`);
  await new Promise((r) => setTimeout(r, 500));
  await evalJs(cdp, `document.querySelector('[data-sp-action="loadSample"]')?.click();`);
  await new Promise((r) => setTimeout(r, 400));
  await evalJs(cdp, `document.querySelector('[data-xaction="edit"]')?.click();`);
  await new Promise((r) => setTimeout(r, 300));
  await evalJs(cdp, `(() => {
    const t = document.querySelector('[data-sp-meta="customTitle"]');
    if (t) { t.value = 'Persisted Studio Title'; t.dispatchEvent(new Event('input', { bubbles: true })); }
    const n = document.querySelector('[data-sp-flow-title="0"]');
    if (n) { n.value = 'Client Intake'; n.dispatchEvent(new Event('input', { bubbles: true })); }
    document.querySelector('[data-sp-action="saveAndExit"]')?.click();
  })()`);
  await new Promise((r) => setTimeout(r, 400));
  const savedCheck = await evalJs(cdp, `(() => ({
    title: document.getElementById('spHeaderTitle')?.textContent || '',
    hasStage: (document.getElementById('spNativePane')?.innerText || '').includes('Client Intake'),
    hasStaleBanner: (document.getElementById('spNativePane')?.innerText || '').includes('Edits detected'),
  }))()`);
  workflows.push({ name: 'preview_edit_save_stale_sync', ok: savedCheck.title === 'Persisted Studio Title' && savedCheck.hasStage && savedCheck.hasStaleBanner, detail: savedCheck });

  // 3. Prompt, Questionnaire (all questions), AI README rendered preview
  await evalJs(cdp, `document.querySelector('[data-sp-tab="prompt"]')?.click();`);
  const promptOk = await evalJs(cdp, `Boolean(document.querySelector('[data-sp-action="copyPrompt"]'))`);
  await evalJs(cdp, `document.querySelector('[data-sp-tab="questionnaire"]')?.click();`);
  const qOk = await evalJs(cdp, `Boolean(document.querySelector('[data-sp-action="copyQuestionnaire"]') && document.querySelectorAll('[data-sp-q-text]').length >= 3)`);
  await evalJs(cdp, `document.querySelector('[data-sp-tab="readme"]')?.click();`);
  const readmeOk = await evalJs(cdp, `Boolean(document.querySelector('.sp-md-render') && document.querySelector('[data-sp-action="copyReadme"]'))`);
  workflows.push({ name: 'studio_doc_tabs_complete', ok: Boolean(promptOk && qOk && readmeOk), detail: { promptOk, qOk, readmeOk } });

  // 4. Unified Code / ZIP folder tree manifest
  await evalJs(cdp, `document.querySelector('[data-sp-tab="code"]')?.click();`);
  const zipCheck = await evalJs(cdp, `(() => {
    const files = window.briefreadStudioPreview.getAllZipFiles(state.brief);
    const domCount = document.querySelectorAll('[data-sp-file]').length;
    return { manifestCount: files.length, domCount, hasDocsFolder: files.some(f => f.path.startsWith('docs/')), hasDataFolder: files.some(f => f.path.startsWith('data/')), hasZipBtn: Boolean(document.querySelector('[data-sp-action="downloadZip"]')) };
  })()`);
  workflows.push({ name: 'code_tree_matches_manifest', ok: zipCheck.manifestCount === zipCheck.domCount && zipCheck.hasDocsFolder && zipCheck.hasDataFolder && zipCheck.hasZipBtn, detail: zipCheck });

  // 5. Plugins Edit / Preview persistence
  await evalJs(cdp, `document.querySelector('[data-sp-tab="plugins"]')?.click();`);
  await new Promise((r) => setTimeout(r, 300));
  await evalJs(cdp, `(() => {
    const g = document.querySelector('[data-plugin-field="greeting"]');
    if (g) { g.value = 'Hi team — custom plugin check for {{project}}'; g.dispatchEvent(new Event('input', { bubbles: true })); }
    document.getElementById('pluginConfigForm')?.requestSubmit();
  })()`);
  await new Promise((r) => setTimeout(r, 300));
  const pluginOk = await evalJs(cdp, `(document.getElementById('spNativePane')?.innerText || '').includes('custom plugin check')`);
  workflows.push({ name: 'plugin_edit_save_preview', ok: Boolean(pluginOk), detail: { pluginOk } });

  // 6. Share & Issue Report dialogs open cleanly (no Remix button)
  await evalJs(cdp, `document.querySelector('[data-xaction="share"]')?.click();`);
  const shareDlgOk = await evalJs(cdp, `Boolean(document.getElementById('spShareDialog')?.open && document.querySelector('[data-sp-action="createShareLink"]'))`);
  await evalJs(cdp, `document.querySelector('[data-xaction="closeShare"]')?.click();`);
  await evalJs(cdp, `document.querySelector('[data-xaction="report"]')?.click();`);
  const reportDlgOk = await evalJs(cdp, `Boolean(document.getElementById('spReportDialog')?.open && document.getElementById('spIssueReportForm'))`);
  await evalJs(cdp, `document.querySelector('[data-xaction="closeReport"]')?.click();`);
  workflows.push({ name: 'share_and_report_dialogs_real', ok: Boolean(shareDlgOk && reportDlgOk), detail: { shareDlgOk, reportDlgOk } });

  // 7. Reload persistence of artifact edits & plugin template
  await cdp.send('Page.reload');
  await new Promise((r) => setTimeout(r, 1200));
  const reloadCheck = await evalJs(cdp, `(() => {
    const raw = localStorage.getItem('briefread.artifact.v1.SAMPLE-001') || '';
    const pRaw = localStorage.getItem('briefread.plugin.configs.v1') || '';
    return { hasArtifact: raw.includes('Persisted Studio Title'), hasPlugin: pRaw.includes('custom plugin check') };
  })()`);
  workflows.push({ name: 'reload_persistence_verified', ok: Boolean(reloadCheck.hasArtifact && reloadCheck.hasPlugin), detail: reloadCheck });

  // 8. Verify all 4 themes switch instantaneously and persist cleanly
  const themeSwitchCheck = await evalJs(cdp, `(() => {
    const results = [];
    for (const id of ['atelier', 'obsidian', 'midnight']) {
      window.briefreadTheme.set(id, true);
      results.push({ id, attr: document.documentElement.dataset.theme, stored: localStorage.getItem('briefread.studio.theme.v1') });
    }
    window.briefreadTheme.set('forest', true);
    const removedThemeFallsBack = document.documentElement.dataset.theme === 'atelier';
    window.briefreadTheme.set('atelier', true);
    return { results, removedThemeFallsBack };
  })()`);
  workflows.push({
    name: 'available_theme_switching_and_removed_theme_fallback',
    ok: Array.isArray(themeSwitchCheck?.results) && themeSwitchCheck.results.length === 3 && themeSwitchCheck.results.every((t) => t.attr === t.id && t.stored === t.id) && themeSwitchCheck.removedThemeFallsBack,
    detail: themeSwitchCheck,
  });

  // 9. Google-only Sign-In with unchecked Privacy & Terms consent gate
  await cdp.send('Page.navigate', { url: `${WORKSPACE_BASE_URL}#signin` });
  await new Promise((r) => setTimeout(r, 900));
  const signinCheck = await evalJs(cdp, `(() => {
    const cb = document.getElementById('signinTermsCheck');
    const gBtn = document.querySelector('[data-setup-action="google-signin"]');
    const before = { unchecked: cb ? !cb.checked : false, disabledBefore: gBtn ? gBtn.disabled : false, hasEmailTab: Boolean(document.querySelector('[data-auth-tab="email"]')), hasGuest: (document.body?.innerText || '').includes('Continue as guest') };
    if (cb) cb.click();
    return { ...before, enabledAfter: Boolean(document.querySelector('[data-setup-action="google-signin"]')?.disabled === false) };
  })()`);
  workflows.push({
    name: 'google_only_signin_consent_gate',
    ok: signinCheck.unchecked && signinCheck.disabledBefore && !signinCheck.hasEmailTab && !signinCheck.hasGuest && signinCheck.enabledAfter,
    detail: signinCheck,
  });

  // 10. Activity & Search completely removed + 8-card Sample Gallery + Landing video tour
  await cdp.send('Page.navigate', { url: `${WORKSPACE_BASE_URL}#samples` });
  await new Promise((r) => setTimeout(r, 700));
  const shellAndGallery = await evalJs(cdp, `(() => ({
    hasActivityBtn: Boolean(document.querySelector('#sidebar [data-nav="activity"]')),
    hasSearchBtn: Boolean(document.getElementById('searchTrigger')),
    sampleCards: document.querySelectorAll('.showcase-card, .sample-card').length,
    hasTasksBtn: Boolean(document.querySelector('#sidebar [data-nav="tasks"]')),
    hasCalendarBtn: Boolean(document.querySelector('#sidebar [data-nav="calendar"]')),
    hasMcpBtn: Boolean(document.querySelector('#sidebar [data-nav="mcp"]')),
    hasClientsBtn: Boolean(document.querySelector('#sidebar [data-nav="workspace-clients"]')),
    hasDocumentsBtn: Boolean(document.querySelector('#sidebar [data-nav="workspace-documents"]')),
  }))()`);
  await cdp.send('Page.navigate', { url: `${APP_BASE_URL}/` });
  await new Promise((r) => setTimeout(r, 800));
  const landingReferenceOk = await evalJs(cdp, `Boolean(document.getElementById('mosaic') && document.getElementById('clock') && document.getElementById('pricing') && (document.body?.innerText || '').includes('One app for'))`);
  workflows.push({
    name: 'workspace_navigation_gallery_and_landing_reference',
    ok: !shellAndGallery.hasActivityBtn && !shellAndGallery.hasSearchBtn && shellAndGallery.sampleCards >= 8 && shellAndGallery.hasTasksBtn && shellAndGallery.hasCalendarBtn && shellAndGallery.hasMcpBtn && shellAndGallery.hasClientsBtn && shellAndGallery.hasDocumentsBtn && Boolean(landingReferenceOk),
    detail: { ...shellAndGallery, landingReferenceOk },
  });

  return workflows;
}

async function checkHttpHeaders(url, requiredHeaders) {
  const res = await fetch(url, { redirect: 'follow' });
  const missing = requiredHeaders.filter((h) => !res.headers.get(h));
  return { url, status: res.status, missingHeaders: missing };
}

async function main() {
  const failures = [];
  const headerChecks = SKIP_HEADERS ? [] : [
    await checkHttpHeaders(`${APP_BASE_URL}/`, ['x-content-type-options', 'content-security-policy-report-only']),
    await checkHttpHeaders(`${APP_BASE_URL}/cms`, ['x-content-type-options']),
    await checkHttpHeaders(`${APP_BASE_URL}/artifact-store.js`, ['x-content-type-options']),
  ];
  if (!SKIP_API) {
    headerChecks.push(await checkHttpHeaders(`${API_BASE_URL}/api/health`, ['x-content-type-options', 'x-request-id']));
  }
  for (const hc of headerChecks) {
    if (hc.status < 200 || hc.status >= 400 || hc.missingHeaders.length > 0) {
      failures.push(`HTTP check failed for ${hc.url}: status=${hc.status}, missing=${hc.missingHeaders.join(',')}`);
    }
  }

  const chromePath = findChromeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'briefready-e2e-'));
  const port = 9222 + Math.floor(Math.random() * 500);
  const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${port}`, `--user-data-dir=${userDataDir}`, 'about:blank'], { stdio: 'ignore' });

  let cdp;
  const routeChecks = [];
  let workflows = [];
  try {
    await waitForJson(`http://127.0.0.1:${port}/json/version`);
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    cdp = new CdpSession(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const all7Viewports = [
      { width: 1440, height: 900 },
      { width: 1280, height: 720 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 430, height: 932 },
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ];
    routeChecks.push(...(await checkRoute(cdp, '/', 'One app for', [{ width: 1440, height: 900 }, { width: 390, height: 844 }])));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#signin', 'Continue with Google', [{ width: 1440, height: 900 }, { width: 390, height: 844 }])));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#signup', 'Welcome to BriefReady', [{ width: 1440, height: 900 }, { width: 390, height: 844 }])));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#dashboard', 'Build your brief with BriefReady', [{ width: 1440, height: 900 }, { width: 390, height: 844 }])));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#new', 'Build your brief with BriefReady', all7Viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#studio', 'Enjoy these tips while you wait', all7Viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#freelance', 'Freelance toolkit', [{ width: 1440, height: 900 }, { width: 360, height: 800 }])));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#plugins', 'Client plugins', [{ width: 1440, height: 900 }, { width: 360, height: 800 }])));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#settings', 'Appearance & Themes', [{ width: 1440, height: 900 }, { width: 390, height: 844 }])));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#permissions', 'Permissions & Consent', [{ width: 1440, height: 900 }])));
    routeChecks.push(...(await checkRoute(cdp, '/workspace.html#cms', 'Owner Vault', [{ width: 1440, height: 900 }])));
    if (!SKIP_NEXT) routeChecks.push(...(await checkRoute(cdp, '/cms', 'Private Owner Gateway', [{ width: 1440, height: 900 }])));

    workflows = await runInteractiveWorkflows(cdp);

    for (const rc of routeChecks) {
      if (!rc.ok) failures.push(`Route ${rc.route} @ ${rc.viewport} failed: snippet=${rc.hasSnippet} remix=${rc.hasRemixBtn} overflow=${rc.overflow}(${rc.scrollWidth}/${rc.clientWidth}) errors=${rc.consoleErrors.length} exc=${rc.exceptions.length}`);
      if (rc.hasPublicCmsLabel) failures.push(`Route ${rc.route} @ ${rc.viewport} leaked public API Keys CMS label`);
      if (rc.hasSidebarReviewGroup) failures.push(`Route ${rc.route} @ ${rc.viewport} leaked sidebar REVIEW group`);
      if (rc.hasDevNoise) failures.push(`Route ${rc.route} @ ${rc.viewport} leaked dev/env noise`);
      if (rc.route !== '/cms' && rc.route !== '/' && rc.outerVerticalOverflow) failures.push(`Route ${rc.route} @ ${rc.viewport} scrolled outer viewport`);
      if ((rc.route === '/cms' || rc.route === '/#studio') && rc.hasEmoji) failures.push(`Route ${rc.route} @ ${rc.viewport} rendered emoji`);
    }
    for (const wf of workflows) {
      if (!wf.ok) failures.push(`Workflow ${wf.name} failed: ${JSON.stringify(wf.detail)}`);
    }
  } finally {
    if (cdp) cdp.close();
    chrome.kill();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }

  console.log(JSON.stringify({ appBaseUrl: APP_BASE_URL, headerChecks, routeCount: routeChecks.length, workflows, failures }, null, 2));
  if (failures.length > 0) process.exit(1);
}

main().catch((err) => { console.error(err); process.exit(1); });
