/* Owner-locked Private API Key Vault & Operations CMS Panel (#cms inside studio-frontend). */
const CMS_OWNER_EMAIL = 'yuvrajlaptop2008@gmail.com';
let cmsState = {
  tab: 'pools',
  loading: false,
  error: '',
  status: 0,
  checkedAt: 0,
  dashboard: null,
  deepHealth: null,
  notice: '',
  selectedPool: 'decision',
  addLabel: '',
  addKey: '',
  addSlot: '',
  bulkText: '',
  bulkMode: 'replace_pool',
};

function isCmsOwnerLocal() {
  const user = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
  if (!user || user.isDemo || user.provider === 'demo') return false;
  return Boolean(user.email && user.email.toLowerCase() === CMS_OWNER_EMAIL);
}

async function fetchCmsDashboard() {
  cmsState.loading = true;
  cmsState.error = '';
  cmsState.status = 0;
  render();
  try {
    const [dash, health] = await Promise.all([
      api('/api/cms/keys'),
      api('/api/health?deep=1').catch(() => api('/api/health').catch(() => null)),
    ]);
    cmsState.dashboard = dash;
    if (health) cmsState.deepHealth = health;
  } catch (err) {
    cmsState.dashboard = null;
    cmsState.error = err?.message || 'Unauthorized or CMS API unreachable.';
    if (/401|unauthorized|sign in/i.test(cmsState.error)) cmsState.status = 401;
    else if (/403|forbidden|owner/i.test(cmsState.error)) cmsState.status = 403;
  } finally {
    cmsState.loading = false;
    cmsState.checkedAt = Date.now();
    if (state.page === 'cms') render();
  }
}

function cmsPoolCards(pools) {
  const list = Array.isArray(pools) ? pools : [];
  return list.map((p) => {
    const pol = p.policy || {};
    const keys = Array.isArray(p.keys) ? p.keys : [];
    const targetSlots = pol.target_slots || 0;
    return `<article class="card panel stack cms-pool-card">
      <div class="row" style="flex-wrap:wrap;gap:8px">
        <div class="grow">
          <h2>${esc(pol.label || pol.pool)}</h2>
          <p class="muted">${esc(pol.description || '')} · Strategy: ${esc(pol.strategy || 'round_robin')} · Target slots: ${targetSlots}</p>
        </div>
        ${tag('Circuit: ' + (p.circuit_state || 'CLOSED'), p.circuit_state && p.circuit_state !== 'CLOSED')}
        ${tag(`${p.healthy_count || 0}/${keys.length} healthy`, (p.healthy_count || 0) === 0)}
      </div>
      <div class="row" style="flex-wrap:wrap">
        <button type="button" class="secondary" data-cms-rotate="${esc(pol.pool)}" data-cms-rotate-action="rotate_next">Rotate Next</button>
        <button type="button" class="secondary" data-cms-test-pool="${esc(pol.pool)}">Test All Keys</button>
        <button type="button" class="secondary" data-cms-rotate="${esc(pol.pool)}" data-cms-rotate-action="reset_all_cooldowns">Reset Cooldowns</button>
        <span class="muted" style="font-size:12px">Requests: ${p.total_requests || 0} · 429 hits: ${p.total_rate_limit_hits || 0}</span>
      </div>
      ${keys.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px">
        <thead><tr style="text-align:left;border-bottom:1px solid rgba(255,255,255,0.1)">
          <th style="padding:8px 6px">Slot</th><th style="padding:8px 6px">Label</th><th style="padding:8px 6px">Fingerprint</th>
          <th style="padding:8px 6px">Status</th><th style="padding:8px 6px">Reqs / 429</th><th style="padding:8px 6px">Actions</th>
        </tr></thead>
        <tbody>${keys.map((k) => `<tr style="border-bottom:1px solid rgba(255,255,255,0.06)">
          <td style="padding:8px 6px">#${esc(k.slot)}${k.is_next ? ' <span class="tag">Next</span>' : ''}</td>
          <td style="padding:8px 6px"><strong>${esc(k.label)}</strong><br><small class="muted">${esc(k.source)}</small></td>
          <td style="padding:8px 6px;font-family:monospace">${esc(k.fingerprint || k.masked_suffix)}</td>
          <td style="padding:8px 6px">${tag(k.status, k.status !== 'healthy')}${k.cooldown_remaining_ms > 0 ? ` <small class="muted">${Math.ceil(k.cooldown_remaining_ms / 1000)}s</small>` : ''}</td>
          <td style="padding:8px 6px">${k.total_requests || 0} / ${k.rate_limit_hits || 0}</td>
          <td style="padding:8px 6px"><div class="row" style="gap:4px;flex-wrap:wrap">
            <button type="button" class="secondary" data-cms-test-key="${esc(k.id)}" data-cms-pool="${esc(pol.pool)}" style="padding:4px 8px;font-size:11px">Test</button>
            <button type="button" class="secondary" data-cms-toggle-key="${esc(k.id)}" data-cms-enabled="${k.enabled ? '0' : '1'}" style="padding:4px 8px;font-size:11px">${k.enabled ? 'Pause' : 'Resume'}</button>
            <button type="button" class="secondary" data-cms-reset-key="${esc(k.id)}" style="padding:4px 8px;font-size:11px">Reset</button>
            ${k.source === 'cms' ? `<button type="button" class="secondary" data-cms-delete-key="${esc(k.id)}" style="padding:4px 8px;font-size:11px">Delete</button>` : ''}
          </div></td>
        </tr>`).join('')}</tbody>
      </table></div>` : '<p class="muted">No keys loaded in this pool yet. Add or bulk-import keys below.</p>'}
    </article>`;
  }).join('');
}

function cmsInfraPanel() {
  const h = cmsState.deepHealth;
  const rows = [
    ['Gemini Extraction LLM', Boolean(h?.providers?.gemini?.configured), h?.providers?.gemini?.model || 'Missing GEMINI_API_KEY'],
    ['Gemini Decision API v2.0', Boolean(h?.decision_api?.configured), h?.decision_api?.model || 'Missing Decision key'],
    ['OpenRouter Fallback', Boolean(h?.providers?.openrouter?.configured), h?.providers?.openrouter?.model || 'Optional'],
    ['Supabase PostgreSQL', Boolean(h?.persistence?.supabase_configured), 'Add SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in Vercel'],
    ['MongoDB Atlas', Boolean(h?.persistence?.mongodb_configured), 'Resume Cluster0 + add MONGODB_URI in Vercel'],
    ['Upstash Redis Rate Limit', h?.rate_limiter?.backend && h.rate_limiter.backend !== 'memory_fallback', 'Current: ' + (h?.rate_limiter?.backend || 'memory_fallback')],
    ['Firebase Google Auth (Server)', Boolean(h?.auth?.firebase_configured), 'Check FIREBASE_PROJECT_ID / Admin config'],
    ['Vault Durability', cmsState.dashboard?.storage_mode === 'durable_db', 'Mode: ' + (cmsState.dashboard?.storage_mode || 'unknown')],
  ];
  const envTemplate = [
    'SUPABASE_URL=',
    'SUPABASE_SERVICE_ROLE_KEY=',
    'NEXT_PUBLIC_SUPABASE_URL=',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=',
    'MONGODB_URI=',
    'MONGODB_DB_NAME=briefready',
    'UPSTASH_REDIS_REST_URL=',
    'UPSTASH_REDIS_REST_TOKEN=',
    'R2_ACCOUNT_ID=',
    'R2_ACCESS_KEY_ID=',
    'R2_SECRET_ACCESS_KEY=',
    'R2_BUCKET_NAME=',
  ].join('\n');
  return `<div class="view-stack">
    <section class="card panel stack">
      <div class="row"><div class="grow"><h2>Cloud Infrastructure Readiness</h2><p class="muted">Live probe from <code>/api/health?deep=1</code> — zero guessed states.</p></div><button type="button" class="secondary" data-cms-action="refresh">Re-probe live</button></div>
      <div class="stack">${rows.map(([label, ok, detail]) => `<div class="readiness-row"><span class="readiness-dot ${ok ? 'done' : ''}"></span><div class="grow"><strong>${esc(label)}</strong><small class="muted" style="display:block">${esc(detail)}</small></div>${tag(ok ? 'Configured' : 'Pending', !ok)}</div>`).join('')}</div>
    </section>
    <section class="card panel stack">
      <div class="row"><div class="grow"><h2>Vercel Production Env Checklist</h2><p class="muted">Variable names only — never paste secrets into chat.</p></div><button type="button" class="secondary" data-cms-action="copyEnv">Copy template</button></div>
      <pre id="cmsEnvChecklist">${esc(envTemplate)}</pre>
    </section>
  </div>`;
}

function cmsView() {
  const user = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
  if (!user) {
    return heading('Owner Vault', 'Owner-locked encrypted API key rotation & operations console.') + `
      <section class="card panel stack" style="max-width:560px">
        <h2>Restricted Owner Gateway</h2>
        <p class="muted">Sign in with the authorized owner Google account to manage encrypted Decision API and LLM rotation pools.</p>
        <div class="row">
          <button type="button" class="primary" data-setup-action="google-signin">Continue with Google</button>
          <a class="secondary" href="/cms" style="text-decoration:none;display:inline-flex;align-items:center;padding:8px 14px">Open Full Vault</a>
        </div>
      </section>`;
  }

  if (!isCmsOwnerLocal()) {
    return heading('Owner Vault', '403 · Restricted owner access.') + `
      <section class="card panel stack" style="max-width:560px">
        <h2>Unauthorized Google Account</h2>
        <p class="muted">Signed in as <strong>${esc(user.email)}</strong>. Access to the encrypted Owner Vault is locked server-side to the authorized owner account only.</p>
        <div class="row"><button type="button" class="secondary" data-setup-action="signout">Switch account</button></div>
      </section>`;
  }

  if (!cmsState.dashboard && !cmsState.loading && !cmsState.error) {
    void fetchCmsDashboard();
  }

  const d = cmsState.dashboard;
  const pools = d?.pools || [];
  const totalKeys = pools.reduce((acc, p) => acc + (p.keys?.length || 0), 0);
  const healthyKeys = pools.reduce((acc, p) => acc + (p.healthy_count || 0), 0);
  const totalReqs = pools.reduce((acc, p) => acc + (p.total_requests || 0), 0);
  const total429 = pools.reduce((acc, p) => acc + (p.total_rate_limit_hits || 0), 0);
  const configuredServices = [
    Boolean(cmsState.deepHealth?.providers?.gemini?.configured),
    Boolean(cmsState.deepHealth?.decision_api?.configured),
    Boolean(cmsState.deepHealth?.auth?.firebase_configured),
    Boolean(d?.storage_mode === 'durable_db'),
  ].filter(Boolean).length;
  const storageMode = d?.storage_mode || 'runtime_memory';
  const durable = storageMode === 'durable_db';
  const checkedLabel = cmsState.checkedAt ? new Date(cmsState.checkedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Not checked yet';

  return heading('CMS dashboard', 'Manage provider key pools, inspect service readiness, and review rotation activity.',
    '<div class="row"><button type="button" class="secondary" data-cms-action="refresh">Refresh</button><a class="primary" href="/cms" style="text-decoration:none;display:inline-flex;align-items:center;padding:8px 14px">Standalone Vault</a></div>') + `
    ${cmsState.notice ? `<div class="notice" style="margin-bottom:14px">${esc(cmsState.notice)}</div>` : ''}
    ${cmsState.error ? `<div class="notice error" style="margin-bottom:14px">${esc(cmsState.error)}</div>` : ''}
    ${cmsState.loading && !d ? '<div class="card panel"><p class="muted">Loading encrypted CMS dashboard from Vercel API…</p></div>' : ''}
    ${d ? `<div class="view-stack">
      <section class="card panel cms-status-hero" aria-label="CMS service overview">
        <div><span class="workspace-kicker">SYSTEM OVERVIEW</span><h2>Provider operations</h2><p>${cmsState.deepHealth ? `${configuredServices}/4 core service checks ready.` : 'Service health is unavailable until the live probe completes.'} Key material stays masked in this dashboard.</p></div>
        <span class="integration-state ${durable ? 'is-ready' : 'is-manual'}">${durable ? 'Durable storage' : 'Runtime storage'}</span>
        <div class="cms-status-meta"><span><i class="cms-status-dot ${durable ? 'is-ready' : ''}"></i>${durable ? 'Vault changes persist in database' : 'Vault changes may reset when the server restarts'}</span><span>Health checked ${checkedLabel}</span></div>
      </section>
      <div class="grid cms-metric-grid">
        <div class="card metric"><span class="metric-icon">${icon('shield', 18)}</span><b>${healthyKeys}/${totalKeys}</b><small>Healthy keys</small></div>
        <div class="card metric"><span class="metric-icon">${icon('layers', 18)}</span><b>${pools.length}</b><small>Key pools</small></div>
        <div class="card metric"><span class="metric-icon">${icon('activity', 18)}</span><b>${totalReqs}</b><small>Total requests</small></div>
        <div class="card metric"><span class="metric-icon">${icon('gauge', 18)}</span><b>${total429}</b><small>429 failovers</small></div>
      </div>
      <div class="cms-tab-row">
        <div class="cms-tabs" role="tablist" aria-label="CMS dashboard sections">
          <button type="button" role="tab" aria-selected="${cmsState.tab === 'pools'}" class="${cmsState.tab === 'pools' ? 'is-active' : ''}" data-cms-tab="pools">Pools &amp; Slots</button>
          <button type="button" role="tab" aria-selected="${cmsState.tab === 'events'}" class="${cmsState.tab === 'events' ? 'is-active' : ''}" data-cms-tab="events">Events &amp; Logs</button>
          <button type="button" role="tab" aria-selected="${cmsState.tab === 'infra'}" class="${cmsState.tab === 'infra' ? 'is-active' : ''}" data-cms-tab="infra">Infrastructure</button>
        </div>
        ${tag('Storage: ' + (d.storage_mode || 'runtime_memory'), d.storage_mode !== 'durable_db')}
      </div>
      ${cmsState.tab === 'pools' ? `
        ${cmsPoolCards(pools)}
        <section class="card panel stack">
          <h2>Add or Replace Single Key</h2>
          <form id="cmsAddKeyForm" class="stack">
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
              <label class="field">Pool<select name="pool" id="cmsAddPool">
                ${[['decision', 'Decision API (3 slots)'], ['extraction', 'Primary LLM (5 slots)'], ['prompt_gen', 'Prompt Gen LLM (5 slots)'], ['openrouter', 'OpenRouter'], ['groq', 'Groq']].map(([id, label]) => `<option value="${id}" ${cmsState.selectedPool === id ? 'selected' : ''}>${label}</option>`).join('')}
              </select></label>
              <label class="field">Label<input name="label" required maxlength="80" placeholder="e.g. Decision Key #1" value="${esc(cmsState.addLabel)}"></label>
              <label class="field">Slot (optional)<input name="slot" type="number" min="1" max="20" placeholder="Auto" value="${esc(cmsState.addSlot)}"></label>
            </div>
            <label class="field">API Key (encrypted server-side with AES-256-GCM)<input name="apiKey" type="password" required autocomplete="off" placeholder="Paste API key…"></label>
            <div class="row"><button type="submit" class="primary">Encrypt & Save Key</button><label class="check-line"><input type="checkbox" name="verifyBeforeSave"> Probe key before saving</label></div>
          </form>
        </section>
        <section class="card panel stack">
          <h2>Bulk Import Keys (.env / one per line)</h2>
          <form id="cmsBulkForm" class="stack">
            <div class="row">
              <label class="field grow">Target Pool<select name="pool">
                ${[['decision', 'Decision API'], ['extraction', 'Primary LLM'], ['prompt_gen', 'Prompt Gen LLM'], ['openrouter', 'OpenRouter'], ['groq', 'Groq']].map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}
              </select></label>
              <label class="field grow">Mode<select name="mode">
                <option value="replace_pool">Replace pool</option>
                <option value="fill_empty">Fill empty slots</option>
                <option value="append">Append</option>
              </select></label>
            </div>
            <textarea name="rawKeysText" rows="4" required placeholder="Paste 1 key per line or KEY_1=..." autocomplete="off"></textarea>
            <div class="row"><button type="submit" class="primary">Bulk Import & Encrypt</button></div>
          </form>
        </section>
      ` : ''}
      ${cmsState.tab === 'events' ? `
        <section class="card panel stack">
          <div class="row"><h2 class="grow">Recent Rotation & Audit Events</h2><button type="button" class="secondary" data-cms-action="exportEvents">Export JSON</button></div>
          ${(d.recent_events || []).length ? `<div class="stack">${d.recent_events.slice(0, 40).map((ev) => `<div class="quote row" style="margin:0"><div class="grow"><strong>${esc(ev.event_type)}</strong> · ${esc(ev.pool)}${ev.slot ? ' #' + ev.slot : ''}${ev.reason ? ' — ' + esc(ev.reason) : ''}<br><small class="muted">${esc(ev.fingerprint)} · by ${esc(ev.actor)}</small></div><small class="muted">${esc(new Date(ev.ts).toLocaleTimeString())}</small></div>`).join('')}</div>` : '<p class="muted">No rotation events recorded yet.</p>'}
        </section>
      ` : ''}
      ${cmsState.tab === 'infra' ? cmsInfraPanel() : ''}
    </div>` : ''}`;
}

document.addEventListener('click', async (event) => {
  const el = event.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  if (d.cmsTab) { cmsState.tab = d.cmsTab; render(); return; }
  if (d.cmsAction === 'refresh') { await fetchCmsDashboard(); return; }
  if (d.cmsAction === 'copyEnv') {
    const text = $('cmsEnvChecklist')?.textContent || '';
    if (text) await copy(text);
    return;
  }
  if (d.cmsAction === 'exportEvents' && cmsState.dashboard?.recent_events) {
    download('cms-rotation-events.json', JSON.stringify(cmsState.dashboard.recent_events, null, 2), 'application/json');
    toast('Audit events exported.');
    return;
  }
  if (d.cmsRotate && d.cmsRotateAction) {
    try {
      await post('/api/cms/keys/rotate', { pool: d.cmsRotate, action: d.cmsRotateAction });
      cmsState.notice = `Pool "${d.cmsRotate}" updated (${d.cmsRotateAction}).`;
      await fetchCmsDashboard();
    } catch (err) {
      cmsState.error = err?.message || 'Rotation failed.';
      render();
    }
    return;
  }
  if (d.cmsTestPool) {
    try {
      toast('Probing pool ' + d.cmsTestPool + '…');
      await post('/api/cms/keys/test', { testPool: d.cmsTestPool });
      cmsState.notice = `Pool "${d.cmsTestPool}" probed.`;
      await fetchCmsDashboard();
    } catch (err) {
      cmsState.error = err?.message || 'Pool probe failed.';
      render();
    }
    return;
  }
  if (d.cmsTestKey) {
    try {
      toast('Testing key…');
      const res = await post('/api/cms/keys/test', { keyId: d.cmsTestKey, pool: d.cmsPool });
      cmsState.notice = res?.ok ? 'Key probe succeeded.' : 'Key probe reported failure.';
      await fetchCmsDashboard();
    } catch (err) {
      cmsState.error = err?.message || 'Key probe failed.';
      render();
    }
    return;
  }
  if (d.cmsToggleKey) {
    try {
      await api('/api/cms/keys/' + encodeURIComponent(d.cmsToggleKey), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle', enabled: d.cmsEnabled === '1' }),
      });
      await fetchCmsDashboard();
    } catch (err) {
      cmsState.error = err?.message || 'Toggle failed.';
      render();
    }
    return;
  }
  if (d.cmsResetKey) {
    try {
      await api('/api/cms/keys/' + encodeURIComponent(d.cmsResetKey), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_cooldown' }),
      });
      await fetchCmsDashboard();
    } catch (err) {
      cmsState.error = err?.message || 'Reset failed.';
      render();
    }
    return;
  }
  if (d.cmsDeleteKey && await (window.briefreadConfirm?.('Delete this key permanently from the CMS vault?', { title: 'Delete CMS key?', confirmLabel: 'Delete key' }) ?? Promise.resolve(true))) {
    try {
      await api('/api/cms/keys/' + encodeURIComponent(d.cmsDeleteKey), { method: 'DELETE' });
      cmsState.notice = 'Key removed from vault.';
      await fetchCmsDashboard();
    } catch (err) {
      cmsState.error = err?.message || 'Delete failed.';
      render();
    }
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (form.id === 'cmsAddKeyForm') {
    event.preventDefault();
    const fd = new FormData(form);
    const slotVal = String(fd.get('slot') || '').trim();
    const payload = {
      pool: String(fd.get('pool')),
      label: String(fd.get('label')).trim(),
      apiKey: String(fd.get('apiKey')).trim(),
      ...(slotVal ? { slot: Number(slotVal), replaceSlot: true } : {}),
      verifyBeforeSave: Boolean(fd.get('verifyBeforeSave')),
    };
    try {
      await post('/api/cms/keys', payload);
      form.reset();
      cmsState.notice = 'Key encrypted and saved to ' + payload.pool + '.';
      await fetchCmsDashboard();
    } catch (err) {
      cmsState.error = err?.message || 'Failed to save key.';
      render();
    }
  }
  if (form.id === 'cmsBulkForm') {
    event.preventDefault();
    const fd = new FormData(form);
    try {
      const res = await post('/api/cms/keys/bulk', {
        pool: String(fd.get('pool')),
        mode: String(fd.get('mode')),
        rawKeysText: String(fd.get('rawKeysText')),
      });
      form.reset();
      cmsState.notice = `Bulk import completed (${res?.imported_count ?? 0} imported).`;
      await fetchCmsDashboard();
    } catch (err) {
      cmsState.error = err?.message || 'Bulk import failed.';
      render();
    }
  }
});
