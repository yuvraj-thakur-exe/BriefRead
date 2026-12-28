/* Full-stack Client Plugins: WhatsApp / Instagram / Telegram / Email + 3-format /api/questionnaire + quote-verified /api/questionnaire/apply-reply matcher. */
const channelTypes = {
  whatsapp: { name: 'WhatsApp', hint: 'International phone number', example: '+91 98765 43210', color: '#30b779' },
  instagram: { name: 'Instagram', hint: 'Instagram username', example: 'clientstudio', color: '#dc70a5' },
  telegram: { name: 'Telegram', hint: 'Telegram username', example: 'clientstudio', color: '#56a9df' },
  email: { name: 'Email', hint: 'Email address', example: 'client@example.com', color: '#8baaf0' },
};
let clientToolState = null;

function clientTools() {
  if (!clientToolState) {
    clientToolState = {
      contacts: readLocal('briefread.client.contacts.v1', []),
      replies: readLocal('briefread.client.replies.v1', {}),
      pluginConfigs: readLocal('briefread.plugin.configs.v1', {}),
      pluginHistory: readLocal('briefread.plugin.history.v1', {}),
      selectedPlugin: 'whatsapp',
      pluginMode: 'edit', // edit | preview
      pluginDirty: false,
      pluginDraftCfg: null,
      editing: null,
      formOpen: false,
      channel: 'whatsapp',
      contactId: '',
      draft: '',
      format: 'short_message',
      selected: [],
      briefId: '',
      replyQuestion: '',
      replyText: '',
      replyOpen: true,
      matchInput: '',
      matchBusy: false,
      matchResult: null,
      matchError: '',
      appliedKeys: {},
    };
  }
  const c = clientToolState;
  const id = state.brief?.request_id || '';
  if (c.briefId !== id) {
    c.briefId = id;
    c.selected = active(state.brief?.client_questions).map((q) => q.id);
    c.replyQuestion = c.selected[0] || '';
    c.matchResult = null;
    c.matchError = '';
    c.appliedKeys = {};
  }
  return c;
}

function channelIcon(type) {
  const shapes = {
    whatsapp: '<path d="M20 11.5a8 8 0 0 1-12 7l-5 1.5 1.5-4.7A8 8 0 1 1 20 11.5Z"/><path d="M9 8c0 3 3 6 6 7l1-2-2-1-1 1-2-2 1-1-1-2z"/>',
    instagram: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.5"/><circle cx="17" cy="7" r=".8" fill="currentColor"/>',
    telegram: '<path d="m3 11 18-7-4 16-6-5-4 3 1-6 10-6-12 7z"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  };
  return `<span class="channel-icon ${type}"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[type]}</svg></span>`;
}

function normalizeContact(type, value) {
  const v = value.trim();
  if (type === 'whatsapp') {
    const digits = v.replace(/[\s()+-]/g, '');
    return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
  }
  if (type === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : null;
  const handle = v.replace(/^@/, '');
  const pattern = type === 'telegram' ? /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/ : /^[a-zA-Z0-9._]{1,30}$/;
  return pattern.test(handle) ? handle : null;
}

function contactLink(type, address, message) {
  const encoded = encodeURIComponent(message);
  if (type === 'whatsapp') return 'https://wa.me/' + address + '?text=' + encoded;
  if (type === 'instagram') return 'https://ig.me/m/' + address;
  if (type === 'telegram') return 'https://t.me/' + address;
  if (type === 'email') return 'mailto:' + encodeURIComponent(address).replace('%40', '@') + '?subject=' + encodeURIComponent('Project clarification questions') + '&body=' + encoded;
  return '';
}

async function buildClientDraft() {
  const c = clientTools();
  if (state.brief && state.api) {
    try {
      const res = await post('/api/questionnaire', { brief: normalizeBriefForApi(state.brief), format: c.format });
      if (res?.formatted_text) {
        c.draft = res.formatted_text;
        return true;
      }
    } catch {
      // Fall through cleanly to local builder
    }
  }
  if (state.brief && typeof buildQuestionnaireText === 'function') {
    c.draft = buildQuestionnaireText(state.brief, c.format);
    return true;
  }
  const qs = active(state.brief?.client_questions).filter((q) => c.selected.includes(q.id));
  if (!qs.length) {
    toast('Select at least one client question or open a brief first.');
    return false;
  }
  c.draft = 'Hello! I reviewed your project request. Could you help clarify these points?\n\n' + qs.map((q, i) => (i + 1) + '. ' + q.question).join('\n') + '\n\nThank you!';
  return true;
}

function openClientQuestions() {
  const c = clientTools();
  go('plugins');
  c.selected = active(state.brief?.client_questions).map((q) => q.id);
  void buildClientDraft().then((ok) => { if (ok) render(); });
}

function channelNote(type) {
  return type === 'whatsapp' || type === 'email'
    ? 'Opening the channel passes this draft to the app. BriefRead never sends messages automatically.'
    : 'Draft copies to clipboard first, then opens the chat so you can review and paste manually.';
}

function defaultPluginConfig(id) {
  const t = channelTypes[id] || channelTypes.whatsapp;
  return {
    channel: id,
    label: t.name,
    greeting: `Hello! I reviewed your request for {{project}} and have a few quick questions to finalize scope.`,
    closing: 'Reply whenever convenient — happy to clarify in a short call if easier.',
    signature: activeLocalProfileName?.() || '',
    includePriorityTags: true,
    updatedAt: null,
  };
}

function getPluginConfig(c, id) {
  const saved = c.pluginConfigs?.[id];
  return { ...defaultPluginConfig(id), ...(saved && typeof saved === 'object' ? saved : {}) };
}

function renderPluginEditorPanel(c) {
  const pid = c.selectedPlugin || 'whatsapp';
  const t = channelTypes[pid] || channelTypes.whatsapp;
  const saved = getPluginConfig(c, pid);
  const cfg = c.pluginDraftCfg && c.pluginDraftCfg.channel === pid ? c.pluginDraftCfg : saved;
  const history = Array.isArray(c.pluginHistory?.[pid]) ? c.pluginHistory[pid] : [];
  const sampleQs = active(state.brief?.client_questions).slice(0, 3);
  const previewBody = [
    cfg.greeting.replace('{{project}}', state.brief && typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(state.brief) : 'your project'),
    '',
    ...(sampleQs.length
      ? sampleQs.map((q, i) => `${i + 1}. ${cfg.includePriorityTags ? `[${String(q.priority || 'medium').toUpperCase()}] ` : ''}${q.question}`)
      : ['1. What is your target launch date?', '2. Do you have a budget range in mind?']),
    '',
    cfg.closing,
    ...(cfg.signature ? ['', '— ' + cfg.signature] : []),
  ].join('\n');

  return `<section class="card panel stack plugin-editor-card" style="margin-top:16px">
    <div class="row" style="flex-wrap:wrap;gap:10px">
      <div class="row grow" style="gap:10px">${channelIcon(pid)}<div><h2>${esc(t.name)} Integration Template</h2><small class="muted">${c.pluginDirty ? 'Unsaved edits' : (saved.updatedAt ? 'Saved ' + new Date(saved.updatedAt).toLocaleString() : 'Default template')}</small></div></div>
      <div class="sp-seg" role="tablist" aria-label="Plugin view mode">
        <button type="button" class="${c.pluginMode === 'edit' ? 'active' : ''}" data-plugin-mode="edit">Edit</button>
        <button type="button" class="${c.pluginMode === 'preview' ? 'active' : ''}" data-plugin-mode="preview">Preview</button>
      </div>
    </div>
    ${c.pluginMode === 'edit'
      ? `<form id="pluginConfigForm" class="stack">
          <label class="field">Opening greeting<textarea name="greeting" data-plugin-field="greeting" rows="2" maxlength="500" required>${esc(cfg.greeting)}</textarea></label>
          <label class="field">Closing line<input name="closing" data-plugin-field="closing" maxlength="300" value="${esc(cfg.closing)}"></label>
          <label class="field">Signature<input name="signature" data-plugin-field="signature" maxlength="100" value="${esc(cfg.signature)}" placeholder="Your name or studio"></label>
          <label class="check-line"><input type="checkbox" data-plugin-field="includePriorityTags" ${cfg.includePriorityTags ? 'checked' : ''}> Include [HIGH]/[MEDIUM] priority tags in drafts</label>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button type="submit" class="primary">Save Template</button>
            <button type="button" class="secondary" data-plugin-mode="preview">Preview ${c.pluginDirty ? 'Unsaved Changes' : 'Template'}</button>
            ${c.pluginDirty ? '<button type="button" class="secondary" data-client-action="cancelPluginEdit">Cancel</button>' : ''}
          </div>
        </form>`
      : `<div class="stack">
          ${c.pluginDirty ? '<div class="notice">Previewing unsaved changes. Return to Edit and click Save Template to persist.</div>' : ''}
          <pre class="sp-markdown-view">${esc(previewBody)}</pre>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button type="button" class="secondary" data-plugin-mode="edit">Back to Edit</button>
            <button type="button" class="primary" data-client-action="loadPluginIntoComposer">Use in Composer</button>
          </div>
        </div>`}
    ${history.length ? `<details class="plugin-history"><summary>Version history (${history.length})</summary><div class="stack" style="margin-top:8px">${history.slice(0, 5).map((h, i) => `<div class="row"><small class="grow muted">v${history.length - i} · ${esc(new Date(h.savedAt).toLocaleString())} — ${esc((h.greeting || '').slice(0, 60))}</small><button type="button" class="secondary sp-sm-btn" data-plugin-restore="${i}">Restore</button></div>`).join('')}</div></details>` : ''}
  </section>`;
}

function clientPluginsView() {
  void requestOpsClients();
  const c = clientTools();
  const contacts = c.contacts;
  const search = opsClientsState.search.trim().toLowerCase();
  const visibleContacts = contacts.filter((x) => !search || `${x.name} ${x.address} ${x.company || ''}`.toLowerCase().includes(search));
  const syncLabel = opsClientsState.sync === 'connected' ? 'Synced to workspace' : opsClientsState.sync === 'checking' ? 'Checking workspace…' : 'Saved on this device';
  const qs = active(state.brief?.client_questions);
  const current = contacts.find((x) => x.id === c.contactId);
  const type = current?.type || c.channel;
  const editing = contacts.find((x) => x.id === c.editing);

  return heading('Client tools', 'Manage WhatsApp/Email/Instagram/Telegram templates, compose 3-format client messages, and match replies to open scope decisions.', `<div class="row" style="gap:8px;flex-wrap:wrap"><span class="task-sync-state">${esc(syncLabel)}</span><button type="button" class="secondary" data-ops-action="refreshClients">Refresh contacts</button></div>`) +
    (typeof window.briefreadToolsAuthBanner === 'function' ? window.briefreadToolsAuthBanner('live cloud contact & inbox sync', 'Channel templates, local contacts, message drafting, and quote-verified reply matching work right here.') : '') + `
    ${opsClientsState.error ? `<p class="task-sync-message" role="status">${esc(opsClientsState.error)}</p>` : ''}
    <div class="client-tools-layout">
      <section class="tools-section">
        <div class="row" style="flex-wrap:wrap"><div class="grow"><h2>Client directory</h2><p class="muted">Keep contacts near the drafts and project questions you prepare for them.</p></div><button class="secondary" data-client-action="add">${icon('plus', 16)} Add contact</button></div>
        <label class="field"><span>Search contacts</span><input id="opsClientSearch" type="search" value="${esc(opsClientsState.search)}" placeholder="Name, email or channel" aria-label="Search client contacts"></label>
        <p class="muted">${visibleContacts.length} contact${visibleContacts.length === 1 ? '' : 's'} shown · Message drafts stay under your control.</p>
        <div class="channel-grid">${Object.entries(channelTypes).map(([id, t]) => {
          const count = contacts.filter((x) => x.type === id).length;
          const isSel = c.selectedPlugin === id;
          return `<article class="card channel-card ${isSel ? 'plugin-selected' : ''}"><div class="row">${channelIcon(id)}<div class="grow"><strong>${t.name}</strong><small class="muted">${count ? count + ' saved' : 'Ready to configure'}</small></div></div><div class="row" style="gap:6px"><button type="button" class="${isSel ? 'primary' : 'secondary'} grow" data-plugin-select="${id}">${isSel ? 'Selected' : 'Edit'}</button><button type="button" class="secondary" data-client-type="${id}">+ Contact</button></div></article>`;
        }).join('')}</div>
        ${c.formOpen ? `<form id="contactForm" class="card panel stack"><h3>${editing ? 'Edit contact' : 'Add client contact'}</h3>
          <label class="field">Channel<select id="contactType" name="type">${Object.entries(channelTypes).map(([id, t]) => `<option value="${id}" ${(editing?.type || c.channel) === id ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>
          <label class="field">Client name<input name="name" required maxlength="80" value="${esc(editing?.name || '')}" placeholder="Client or company name"></label>
          <label class="field"><span id="contactHint">${channelTypes[editing?.type || c.channel].hint}</span><input name="address" required maxlength="150" value="${esc(editing?.address || '')}" placeholder="${esc(channelTypes[editing?.type || c.channel].example)}"></label>
          <p class="form-error" id="contactError" role="alert"></p><div class="row"><button class="primary" type="submit">Save contact</button><button type="button" class="secondary" data-client-action="cancel">Cancel</button></div></form>` : ''}
        ${visibleContacts.length ? `<div class="stack">${visibleContacts.map((x) => `<div class="card panel row">${channelIcon(x.type)}<div class="grow"><strong>${esc(x.name)}</strong><p class="muted">${esc(channelTypes[x.type]?.name || 'Client')} · ${esc(x.address)}${x.opsId ? ' · Synced' : ' · On this device'}</p></div><button class="secondary" data-client-edit="${esc(x.id)}">Edit</button><button class="secondary" data-client-delete="${esc(x.id)}">Remove</button></div>`).join('')}</div>` : `<div class="ws-recent-empty">${search ? 'No contacts match that search.' : 'No contacts yet. Add a client to prepare a message draft.'}</div>`}
      </section>
      <section class="card panel tools-section stack">
        <h2>3-Format Message Composer</h2>
        <div class="row">
          <label class="field grow">Recipient<select id="clientRecipient"><option value="">Choose a saved contact</option>${contacts.map((x) => `<option value="${esc(x.id)}" ${c.contactId === x.id ? 'selected' : ''}>${esc(x.name)} · ${channelTypes[x.type].name}</option>`).join('')}</select></label>
          <label class="field grow">Format<select id="clientFormat">
            <option value="short_message" ${c.format === 'short_message' ? 'selected' : ''}>Short message (Top 5 P0)</option>
            <option value="standard_questionnaire" ${c.format === 'standard_questionnaire' ? 'selected' : ''}>Standard questionnaire</option>
            <option value="detailed_intake" ${c.format === 'detailed_intake' ? 'selected' : ''}>Detailed intake form (MD)</option>
          </select></label>
        </div>
        ${state.brief ? `<div class="row"><button type="button" class="primary" data-client-action="build">${icon('code', 15)} Generate from Brief</button><button type="button" class="secondary" data-client-action="buildPrompt">Insert Project Prompt</button></div>` : `<div class="notice row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span>Load a sample brief or pick a quick snippet below to compose client questions right away.</span><button type="button" class="secondary sp-sm-btn" data-client-action="loadSampleIntoTools">Load sample brief</button></div>`}
        <div class="snippet-bar" aria-label="Quick client message snippets">
          <button type="button" class="filter-pill" data-snippet="kickoff">Scope kickoff</button>
          <button type="button" class="filter-pill" data-snippet="budget">Budget & date</button>
          <button type="button" class="filter-pill" data-snippet="revision">Revision check</button>
          <button type="button" class="filter-pill" data-snippet="baseline">Approve baseline</button>
        </div>
        <label class="field">Message draft (editable)<textarea id="clientDraft" rows="7" maxlength="4000" placeholder="Generate a questionnaire from your brief, pick a snippet, or write your message here…">${esc(c.draft)}</textarea></label>
        <div class="row"><button class="secondary" data-client-action="copy">${icon('copy', 15)} Copy draft</button><button class="primary" data-client-action="open" ${!current || !c.draft.trim() ? 'disabled' : ''}>${current ? 'Open ' + channelTypes[type].name : 'Select recipient'} ${icon('up', 15)}</button></div>
        <p class="muted" id="channelNote">${channelNote(type).replace(/\bBriefRead\b/g, 'BriefReady')}</p>
      </section>
    </div>
    ${renderPluginEditorPanel(c)}
    ${replyMatcherSection(c, qs)}
    <section class="card panel stack" style="margin-top:16px">
      <div class="row"><div class="grow"><h2>Import Message into Client Inbox Queue</h2><p class="muted">Queue a pasted client WhatsApp, Email, Instagram, or Telegram message so AI Chat can fetch it on request with your explicit permission. BriefReady never scrapes private accounts.</p></div>${tag('Permission-gated', false)}</div>
      <form id="inboxEnqueueForm" class="stack">
        <div class="row">
          <label class="field grow">Channel<select name="channel"><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="instagram">Instagram</option><option value="telegram">Telegram</option><option value="manual_import">Other / Paste</option></select></label>
          <label class="field grow">Sender name<input name="sender" required maxlength="100" placeholder="e.g. Client Name"></label>
        </div>
        <textarea name="text" rows="3" required maxlength="10000" placeholder="Paste the client's message or reply snippet…"></textarea>
        <div class="row"><button type="submit" class="primary">Queue Client Message</button><button type="button" class="secondary" data-nav="permissions">Manage Permissions</button></div>
      </form>
    </section>
    ${typeof window.renderClientToolsLiveExtension === 'function' ? window.renderClientToolsLiveExtension() : ''}`;
}

function replyMatcherSection(c, qs) {
  if (!state.brief) return '';
  const result = c.matchResult;
  const proposals = result?.proposals || [];
  const unmatched = result?.unmatched_lines || [];
  return `<section class="card panel reply-tracker stack" style="margin-top:16px">
    <div class="row"><div class="grow"><h2>Client reply matcher</h2><p class="muted">Paste a client reply to suggest updates to open decisions. Nothing applies until you approve.</p></div>${tag('Approval required', true)}</div>
    <textarea id="matchReplyInput" rows="4" maxlength="10000" placeholder='Paste client reply (e.g., "Budget is $4,500 USD. Launch deadline is 2027-02-15. Hosting will stay on our Vercel account.")…'>${esc(c.matchInput)}</textarea>
    <div class="row"><button type="button" class="primary" data-client-action="matchReply" ${c.matchBusy ? 'disabled' : ''}>${c.matchBusy ? 'Matching quotes…' : 'Match reply to open decisions'}</button></div>
    ${c.matchError ? `<div class="notice error">${esc(c.matchError)}</div>` : ''}
    ${proposals.length ? `<div class="stack">${proposals.map((p, idx) => {
      const k = p.target_type + ':' + p.target_id;
      const done = Boolean(c.appliedKeys[k]);
      return `<article class="quote row" style="margin:0;align-items:flex-start"><div class="grow stack">
        <div class="row"><strong>${esc(p.target_label)}</strong>${tag(p.verified ? 'Quote verified' : 'Unverified quote', !p.verified)}</div>
        <p>${esc(p.proposed_answer)}</p>
        <small class="muted">Source quote: “${esc(p.source_quote)}”</small>
      </div><button type="button" class="${done ? 'secondary' : 'primary'}" data-apply-proposal="${idx}" ${done || !p.verified ? 'disabled' : ''}>${done ? 'Applied' : 'Approve & Apply'}</button></article>`;
    }).join('')}</div>` : result ? '<p class="muted">No direct matches found for open missing decisions.</p>' : ''}
    ${unmatched.length ? `<div class="notice"><strong>Unmatched reply lines (check for scope creep):</strong><ul style="margin:6px 0 0;padding-left:18px">${unmatched.map((line) => `<li>${esc(line)}</li>`).join('')}</ul></div>` : ''}
    <div class="row"><button type="button" class="secondary" data-nav="decision">Review Decisions</button><button type="button" class="secondary" data-nav="changes">Open Change Orders</button></div>
  </section>`;
}

function readinessPanel(b) {
  const evidence = active(b.confirmed_items), missing = active(b.missing_decisions), qs = active(b.client_questions);
  const pending = missing.filter((m) => !(m.resolved_value || '').trim()).length;
  const unverified = evidence.filter((e) => !e.verified).length;
  const rows = [
    ['Evidence quotes', evidence.length ? (unverified ? unverified + ' awaiting verification' : 'All quotes verified') : 'No requirements recorded', 'evidence', evidence.length > 0 && unverified === 0],
    ['Scope decisions', pending ? pending + ' open' : 'All recorded decisions resolved', 'decision', pending === 0 && missing.length > 0],
    ['Client follow-up', qs.length ? qs.length + ' open question(s)' : 'No open questions', 'plugins', qs.length === 0],
  ];
  return `<section class="card panel stack"><div><h2>Review checklist</h2><p class="muted">Snapshot of verified evidence, open decisions, and client questions.</p></div>
    ${rows.map(([label, status, page, done]) => `<div class="readiness-row"><span class="readiness-dot ${done ? 'done' : ''}"></span><div class="grow"><strong>${label}</strong><small class="muted">${status}</small></div><button class="secondary" data-nav="${page}">Open</button></div>`).join('')}
    <div class="row"><button class="primary" data-nav="workspace-clients">${icon('chat', 15)} Open Clients &amp; messages</button><button class="secondary" data-nav="exports">${icon('download', 15)} Export Center</button></div></section>`;
}

function persistClient(key, value) {
  try { writeLocal(key, value); return true; } catch { toast('Browser storage is unavailable or full.'); return false; }
}

document.addEventListener('click', async (event) => {
  const el = event.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  if (d.snippet) {
    const c = clientTools();
    const proj = state.brief && typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(state.brief) : 'your project';
    const recipientName = c.contacts.find((x) => x.id === c.contactId)?.name || 'there';
    const snippets = {
      kickoff: `Hi ${recipientName},\n\nThanks for sharing details on ${proj}. I reviewed the request and put together our confirmed scope plus a few open questions before we lock timeline and cost.\n\nCould you review and reply when convenient?`,
      budget: `Hi ${recipientName},\n\nTo scope ${proj} accurately without assumptions, could you confirm:\n1. Target launch date / milestone\n2. Comfortable budget range\n3. Who will supply copy/media assets\n\nShort bullet replies are completely fine.`,
      revision: `Hi ${recipientName},\n\nBefore starting ${proj}, let's confirm how many revision rounds you would like included so expectations stay clear for both of us.`,
      baseline: `Hi ${recipientName},\n\nPlease confirm if the reviewed deliverables for ${proj} look complete. Once approved, we will lock this baseline and handle any later additions via a written Change Order.`,
    };
    c.draft = snippets[d.snippet] || '';
    if (state.page === 'studio' && window.briefreadStudioPreview) window.briefreadStudioPreview.paint();
    else render();
    toast('Snippet loaded into composer.');
    return;
  }
  if (d.pluginSelect) {
    const c = clientTools();
    if (c.pluginDirty && !(await (window.briefreadConfirm?.('Discard unsaved edits on the current plugin template?', { title: 'Discard template edits?', confirmLabel: 'Discard' }) ?? Promise.resolve(true)))) return;
    c.selectedPlugin = d.pluginSelect;
    c.pluginDraftCfg = null;
    c.pluginDirty = false;
    c.pluginMode = 'edit';
    if (state.page === 'studio' && window.briefreadStudioPreview) window.briefreadStudioPreview.paint();
    else render();
    return;
  }
  if (d.pluginMode) {
    const c = clientTools();
    c.pluginMode = d.pluginMode;
    if (state.page === 'studio' && window.briefreadStudioPreview) window.briefreadStudioPreview.paint();
    else render();
    return;
  }
  if (d.pluginRestore !== undefined) {
    const c = clientTools();
    const pid = c.selectedPlugin || 'whatsapp';
    const snap = c.pluginHistory?.[pid]?.[+d.pluginRestore];
    if (snap) {
      c.pluginDraftCfg = { ...snap, channel: pid };
      c.pluginDirty = true;
      c.pluginMode = 'edit';
      if (state.page === 'studio' && window.briefreadStudioPreview) window.briefreadStudioPreview.paint();
      else render();
      toast('Version loaded into editor — click Save Template to persist.');
    }
    return;
  }
  if (d.clientType) { const c = clientTools(); c.channel = d.clientType; c.editing = null; c.formOpen = true; render(); return; }
  if (d.clientEdit) { const c = clientTools(); c.editing = d.clientEdit; c.formOpen = true; render(); return; }
  if (d.clientDelete) {
    const c = clientTools();
    const target = c.contacts.find((x) => x.id === d.clientDelete);
    if (!(await (window.briefreadConfirm?.('Remove this saved contact?', { title: 'Remove contact?', confirmLabel: 'Remove' }) ?? Promise.resolve(true)))) return;
    const next = c.contacts.filter((x) => x.id !== d.clientDelete);
    if (persistClient('briefread.client.contacts.v1', next)) {
      c.contacts = next;
      if (c.contactId === d.clientDelete) c.contactId = '';
      render();
    }
    const gUser = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
    if (gUser && !gUser.isDemo && target?.opsId && typeof api === 'function') {
      try {
        await api('/api/ops/clients/' + encodeURIComponent(target.opsId), { method: 'DELETE' });
        toast('Contact removed from workspace.');
      } catch {
        toast('Removed locally; workspace API deletion unavailable.');
      }
    }
    return;
  }
  if (d.applyProposal !== undefined) {
    const c = clientTools();
    const p = c.matchResult?.proposals?.[+d.applyProposal];
    if (!p || !state.brief || !p.verified) return;
    if (p.target_type === 'missing_decision') {
      const m = state.brief.missing_decisions.find((x) => x.id === p.target_id);
      if (m) { m.resolved_value = p.proposed_answer; m.human_edited = true; }
    } else {
      const u = state.brief.unclear_items.find((x) => x.id === p.target_id);
      if (u) { u.reason = 'Client clarification approved: ' + p.proposed_answer; u.human_edited = true; }
    }
    c.appliedKeys[p.target_type + ':' + p.target_id] = true;
    log('Applied quote-verified client reply to ' + p.target_label);
    toast('Approved and applied to ' + p.target_label);
    render();
    return;
  }
  if (!d.clientAction) return;
  const c = clientTools();
  switch (d.clientAction) {
    case 'cancelPluginEdit':
      c.pluginDraftCfg = null;
      c.pluginDirty = false;
      if (state.page === 'studio' && window.briefreadStudioPreview) window.briefreadStudioPreview.paint();
      else render();
      break;
    case 'loadPluginIntoComposer': {
      const pid = c.selectedPlugin || 'whatsapp';
      const cfg = c.pluginDraftCfg || getPluginConfig(c, pid);
      const activeQs = active(state.brief?.client_questions);
      c.draft = [
        cfg.greeting.replace('{{project}}', state.brief && typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(state.brief) : 'your project'),
        '',
        ...(activeQs.length ? activeQs.map((q, i) => `${i + 1}. ${cfg.includePriorityTags ? `[${String(q.priority || 'medium').toUpperCase()}] ` : ''}${q.question}`) : ['1. Please share your target deadline and budget range.']),
        '',
        cfg.closing,
        ...(cfg.signature ? ['', '— ' + cfg.signature] : []),
      ].join('\n');
      if (state.page === 'studio' && window.briefreadStudioPreview) window.briefreadStudioPreview.paint();
      else render();
      toast('Template loaded into composer.');
      break;
    }
    case 'loadSampleIntoTools':
      if (typeof demoBrief === 'function') {
        state.brief = window.briefreadSamples?.buildRichSampleBrief ? window.briefreadSamples.buildRichSampleBrief(0) : demoBrief();
        state.demo = true;
        await buildClientDraft();
        render();
        toast('Sample brief & questions loaded into Client tools.');
      }
      break;
    case 'add': c.editing = null; c.formOpen = true; render(); break;
    case 'cancel': c.formOpen = false; c.editing = null; render(); break;
    case 'build': if (await buildClientDraft()) { render(); toast('Questionnaire generated.'); } break;
    case 'buildPrompt':
      if (!state.brief || typeof buildProjectPromptText !== 'function') return;
      c.draft = buildProjectPromptText(state.brief);
      render();
      toast('Project prompt loaded into composer.');
      break;
    case 'copy': if (!c.draft.trim()) { toast('Write or generate a draft first.'); return; } await copy(c.draft); break;
    case 'open': {
      const contact = c.contacts.find((x) => x.id === c.contactId);
      if (!contact || !c.draft.trim()) return;
      let targetUrl = contactLink(contact.type, contact.address, c.draft);
      let copyFirst = contact.type === 'instagram' || contact.type === 'telegram';
      if (state.api) {
        try {
          const check = await post('/api/client-plugins/validate-contact', {
            channel: contact.type,
            address: contact.address,
            message: c.draft,
          });
          if (check?.valid && check.safe_url) {
            targetUrl = check.safe_url;
            copyFirst = Boolean(check.copy_first_required);
          }
        } catch {
          // Keep safe client-validated fallback URL
        }
      }
      if (copyFirst) await copy(c.draft);
      if (!targetUrl) return;
      const link = document.createElement('a');
      link.href = targetUrl; link.target = '_blank'; link.rel = 'noopener noreferrer';
      document.body.append(link); link.click(); link.remove();
      log('Validated & opened ' + channelTypes[contact.type].name + ' contact route');
      toast('Draft opened in ' + channelTypes[contact.type].name + '. Review and send manually.');
      break;
    }
    case 'matchReply': {
      if (!state.brief || c.matchInput.trim().length < 3) { toast('Paste a client reply first.'); return; }
      c.matchBusy = true; c.matchError = ''; c.appliedKeys = {};
      render();
      try {
        c.matchResult = await post('/api/questionnaire/apply-reply', {
          brief: normalizeBriefForApi(state.brief),
          client_reply_text: c.matchInput.trim(),
        });
        log('Matched client reply against open decisions');
      } catch (err) {
        c.matchError = err?.message || 'Reply matching failed.';
      } finally {
        c.matchBusy = false;
        render();
      }
      break;
    }
    case 'questions': openClientQuestions(); break;
  }
});

document.addEventListener('input', (event) => {
  const el = event.target;
  if (el.id === 'clientDraft') {
    const c = clientTools();
    c.draft = el.value;
    const button = document.querySelector('[data-client-action="open"]');
    if (button) button.disabled = !c.contactId || !c.draft.trim();
  }
  if (el.id === 'matchReplyInput') clientTools().matchInput = el.value;
  if (el.dataset.pluginField) {
    const c = clientTools();
    const pid = c.selectedPlugin || 'whatsapp';
    if (!c.pluginDraftCfg || c.pluginDraftCfg.channel !== pid) {
      c.pluginDraftCfg = { ...getPluginConfig(c, pid), channel: pid };
    }
    c.pluginDraftCfg[el.dataset.pluginField] = el.type === 'checkbox' ? el.checked : el.value;
    c.pluginDirty = true;
  }
});

document.addEventListener('change', (event) => {
  const el = event.target;
  if (el.id === 'clientRecipient') { clientTools().contactId = el.value; render(); }
  if (el.id === 'clientFormat') { clientTools().format = el.value; }
  if (el.id === 'contactType') {
    const t = channelTypes[el.value], form = $('contactForm');
    if ($('contactHint')) $('contactHint').textContent = t.hint;
    if (form?.elements?.address) form.elements.address.placeholder = t.example;
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (form.id === 'pluginConfigForm') {
    event.preventDefault();
    const c = clientTools();
    const pid = c.selectedPlugin || 'whatsapp';
    const nextCfg = {
      ...getPluginConfig(c, pid),
      ...(c.pluginDraftCfg || {}),
      channel: pid,
      updatedAt: new Date().toISOString(),
    };
    if (!nextCfg.greeting || !nextCfg.greeting.trim()) {
      toast('Opening greeting cannot be empty.');
      return;
    }
    const prevSaved = c.pluginConfigs?.[pid];
    if (prevSaved) {
      const list = Array.isArray(c.pluginHistory[pid]) ? c.pluginHistory[pid] : [];
      c.pluginHistory[pid] = [{ ...prevSaved, savedAt: prevSaved.updatedAt || new Date().toISOString() }, ...list].slice(0, 10);
      persistClient('briefread.plugin.history.v1', c.pluginHistory);
    }
    c.pluginConfigs[pid] = nextCfg;
    if (!persistClient('briefread.plugin.configs.v1', c.pluginConfigs)) return;
    c.pluginDraftCfg = null;
    c.pluginDirty = false;
    c.pluginMode = 'preview';
    log('Saved ' + channelTypes[pid].name + ' plugin template');
    if (state.page === 'studio' && window.briefreadStudioPreview) window.briefreadStudioPreview.paint();
    else render();
    toast(channelTypes[pid].name + ' template saved.');
    return;
  }
  if (form.id === 'contactForm') {
    event.preventDefault();
    const c = clientTools(), data = new FormData(form), type = data.get('type'), name = data.get('name').trim();
    const address = normalizeContact(type, data.get('address'));
    if (!name || !address) { $('contactError').textContent = 'Enter a valid ' + channelTypes[type].hint.toLowerCase() + '.'; return; }
    const prev = c.editing ? c.contacts.find((x) => x.id === c.editing) : null;
    const contact = { id: c.editing || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), opsId: prev?.opsId || '', type, name, address };
    const next = [...c.contacts.filter((x) => x.id !== contact.id), contact];
    if (!persistClient('briefread.client.contacts.v1', next)) return;
    c.contacts = next; c.contactId = contact.id; c.formOpen = false; c.editing = null; render();
    const gUser = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
    if (gUser && !gUser.isDemo && typeof api === 'function') {
      const payload = {
        name: contact.name,
        email: type === 'email' ? contact.address : '',
        notes: `Channel: ${channelTypes[type].name} · ${contact.address}`,
      };
      try {
        const res = contact.opsId
          ? await api('/api/ops/clients/' + encodeURIComponent(contact.opsId), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
          : await api('/api/ops/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (res?.data?.id) {
          contact.opsId = res.data.id;
          persistClient('briefread.client.contacts.v1', c.contacts);
          if (typeof opsClientsState !== 'undefined') opsClientsState.sync = 'connected';
          render();
        }
        toast('Contact saved to workspace.');
      } catch {
        toast('Contact saved on this device.');
      }
      return;
    }
    toast('Contact saved in this browser.');
  }
});
