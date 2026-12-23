import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const APP_BASE_URL = (process.env.E2E_BASE_URL ?? 'https://briefready-unitycodes.web.app').replace(/\/+$/, '');
const API_BASE_URL = (process.env.E2E_API_BASE_URL ?? 'https://briefread-api.vercel.app').replace(/\/+$/, '');
const SKIP_API = process.env.E2E_SKIP_API === '1';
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
    } catch {
      // Retry until ready
    }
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
    try {
      this.ws.close();
    } catch {
      // ignore close errors
    }
  }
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
    const url = `${APP_BASE_URL}${routePath}`;
    await cdp.send('Page.navigate', { url });
    await new Promise((r) => setTimeout(r, 2500));

    const evalRes = await cdp.send('Runtime.evaluate', {
      expression: `(() => ({
        title: document.title,
        textLen: (document.body?.innerText || '').trim().length,
        hasSnippet: (document.body?.innerText || '').toLowerCase().includes(${JSON.stringify(expectedSnippet.toLowerCase())}),
        hasPublicCmsLabel: (document.body?.innerText || '').toLowerCase().includes('api keys cms'),
        hasSidebarReviewGroup: Array.from(document.querySelectorAll('#sidebar .nav-label')).some((el) => (el.textContent || '').trim().toUpperCase() === 'REVIEW'),
        hasDevNoise: /cloud db env not configured|universal\\/analyze|current display\\s+\\d+\\s*px/i.test(document.body?.innerText || ''),
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        hasEmoji: /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(document.body?.innerText || ''),
        bodySample: (document.body?.innerText || '').replace(/\\s+/g, ' ').slice(0, 180),
        apiOriginVal: document.getElementById('apiOrigin')?.value || ''
      }))()`,
      returnByValue: true,
    });

    const data = evalRes?.result?.value ?? {};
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
      ok: matched && !overflow && consoleErrors.length === 0 && exceptions.length === 0,
      hasSnippet: matched,
      overflow,
      scrollWidth: data.scrollWidth,
      clientWidth: data.clientWidth,
      hasEmoji: Boolean(data.hasEmoji),
      hasPublicCmsLabel: Boolean(data.hasPublicCmsLabel),
      hasSidebarReviewGroup: Boolean(data.hasSidebarReviewGroup),
      hasDevNoise: Boolean(data.hasDevNoise),
      outerVerticalOverflow: (data.scrollHeight ?? 0) > (data.innerHeight ?? 0) + 2,
      scrollHeight: data.scrollHeight,
      innerHeight: data.innerHeight,
      consoleErrors,
      exceptions,
      bodySample: data.bodySample,
    });
  }
  return results;
}

async function checkHttpHeaders(url, requiredHeaders) {
  const res = await fetch(url, { redirect: 'follow' });
  const missing = requiredHeaders.filter((h) => !res.headers.get(h));
  return {
    url,
    status: res.status,
    missingHeaders: missing,
    cspReportOnlyPresent: Boolean(res.headers.get('content-security-policy-report-only')),
    hstsPresent: Boolean(res.headers.get('strict-transport-security')),
    requestId: res.headers.get('x-request-id') ?? null,
    bodyJson: res.headers.get('content-type')?.includes('application/json') ? await res.json() : null,
  };
}

async function main() {
  const failures = [];
  const headerChecks = [
    await checkHttpHeaders(`${APP_BASE_URL}/`, [
      'x-content-type-options',
      'content-security-policy-report-only',
    ]),
    await checkHttpHeaders(`${APP_BASE_URL}/cms`, ['x-content-type-options']),
    await checkHttpHeaders(`${APP_BASE_URL}/studio.css`, ['x-content-type-options']),
    await checkHttpHeaders(`${APP_BASE_URL}/studio.js`, ['x-content-type-options']),
    await checkHttpHeaders(`${APP_BASE_URL}/mark.svg`, ['x-content-type-options']),
    await checkHttpHeaders(`${APP_BASE_URL}/media/briefread-overview.png`, ['x-content-type-options']),
  ];
  if (!SKIP_API) {
    headerChecks.push(
      await checkHttpHeaders(`${API_BASE_URL}/api/health`, ['x-content-type-options', 'x-request-id'])
    );
  }

  for (const hc of headerChecks) {
    if (hc.status < 200 || hc.status >= 400 || hc.missingHeaders.length > 0) {
      failures.push(`HTTP check failed for ${hc.url}: status=${hc.status}, missing=${hc.missingHeaders.join(',')}`);
    }
  }

  const chromePath = findChromeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'briefready-e2e-'));
  const port = 9222 + Math.floor(Math.random() * 500);
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let cdp;
  const routeChecks = [];
  try {
    await waitForJson(`http://127.0.0.1:${port}/json/version`);
    const targetRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    const target = await targetRes.json();
    cdp = new CdpSession(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const viewports = [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ];
    routeChecks.push(...(await checkRoute(cdp, '/', 'Turn freelance requests into', viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/#new', 'Build your briefs with BriefRead', viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/#freelance', 'Freelance toolkit', viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/#plugins', 'Client plugins', viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/#settings', 'Service status', viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/#permissions', 'Permissions & Consent', viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/#studio', 'Enjoy these tips while you wait', viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/#cms', 'Owner Vault', viewports)));
    routeChecks.push(...(await checkRoute(cdp, '/cms', 'Key Vault', viewports)));

    for (const rc of routeChecks) {
      if (!rc.ok) {
        failures.push(
          `Route ${rc.route} @ ${rc.viewport} failed: snippet=${rc.hasSnippet} overflow=${rc.overflow}(${rc.scrollWidth}/${rc.clientWidth}) errors=${rc.consoleErrors.length} exceptions=${rc.exceptions.length}`
        );
      }
      if (rc.hasPublicCmsLabel) {
        failures.push(`Route ${rc.route} @ ${rc.viewport} leaked public "API Keys CMS" label`);
      }
      if (rc.hasSidebarReviewGroup) {
        failures.push(`Route ${rc.route} @ ${rc.viewport} still renders global sidebar REVIEW group`);
      }
      if (rc.hasDevNoise) {
        failures.push(`Route ${rc.route} @ ${rc.viewport} leaked developer/env plumbing text`);
      }
      if (rc.route !== '/cms' && rc.outerVerticalOverflow) {
        failures.push(`Route ${rc.route} @ ${rc.viewport} scrolled outer viewport (${rc.scrollHeight}/${rc.innerHeight})`);
      }
      if ((rc.route === '/cms' || rc.route === '/#studio') && rc.hasEmoji) {
        failures.push(`Route ${rc.route} @ ${rc.viewport} rendered emoji characters`);
      }
    }
  } finally {
    if (cdp) cdp.close();
    chrome.kill();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup race on Windows
    }
  }

  console.log(JSON.stringify({ appBaseUrl: APP_BASE_URL, apiBaseUrl: SKIP_API ? null : API_BASE_URL, headerChecks, routeChecks, failures }, null, 2));
  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
