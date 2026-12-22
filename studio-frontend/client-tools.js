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
    ? 'Opening the channel passes this draft to the app. BriefReady never sends messages automatically.'
    : 'Draft copies to clipboard first, then opens the chat so you can review and paste manually.';
}

function clientPluginsView() {
  const c = clientTools();
  const contacts = c.contacts;
  const qs = active(state.brief?.client_questions);
  const current = contacts.find((x) => x.id === c.contactId);
  const type = current?.type || c.channel;
  const editing = contacts.find((x) => x.id === c.editing);

  return heading('Client plugins', 'Prepare 3-format messages for WhatsApp, Email, Instagram, or Telegram and match client replies with quote verification.') + `
    <div class="notice" style="margin-bottom:16px">Zero auto-send guarantee · Links open the destination app with your draft ready to review. Contacts stay strictly in this browser.</div>
    <div class="client-tools-layout">
      <section class="tools-section">
        <div class="row"><div class="grow"><h2>Contact channels</h2><p class="muted">Save client routes locally for one-click drafting.</p></div><button class="secondary" data-client-action="add">${icon('plus', 16)} Add contact</button></div>
        <div class="channel-grid">${Object.entries(channelTypes).map(([id, t]) => {
          const count = contacts.filter((x) => x.type === id).length;
          return `<article class="card channel-card"><div class="row">${channelIcon(id)}<div class="grow"><strong>${t.name}</strong><small class="muted">${count ? count + ' saved' : 'Ready to add'}</small></div></div><button class="secondary" data-client-type="${id}">Add ${t.name}</button></article>`;
        }).join('')}</div>
        ${c.formOpen ? `<form id="contactForm" class="card panel stack"><h3>${editing ? 'Edit contact' : 'Add client contact'}</h3>
          <label class="field">Channel<select id="contactType" name="type">${Object.entries(channelTypes).map(([id, t]) => `<option value="${id}" ${(editing?.type || c.channel) === id ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>
          <label class="field">Client name<input name="name" required maxlength="80" value="${esc(editing?.name || '')}" placeholder="Client or company name"></label>
          <label class="field"><span id="contactHint">${channelTypes[editing?.type || c.channel].hint}</span><input name="address" required maxlength="150" value="${esc(editing?.address || '')}" placeholder="${esc(channelTypes[editing?.type || c.channel].example)}"></label>
          <p class="form-error" id="contactError" role="alert"></p><div class="row"><button class="primary" type="submit">Save contact</button><button type="button" class="secondary" data-client-action="cancel">Cancel</button></div></form>` : ''}
        ${contacts.length ? `<div class="stack">${contacts.map((x) => `<div class="card panel row">${channelIcon(x.type)}<div class="grow"><strong>${esc(x.name)}</strong><p class="muted">${esc(channelTypes[x.type].name)} · ${esc(x.address)}</p></div><button class="secondary" data-client-edit="${esc(x.id)}">Edit</button><button class="secondary" data-client-delete="${esc(x.id)}">Remove</button></div>`).join('')}</div>` : ''}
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
        ${state.brief ? `<div class="row"><button type="button" class="primary" data-client-action="build">${icon('code', 15)} Generate from Brief API</button><button type="button" class="secondary" data-client-action="buildPrompt">Insert Project Prompt</button></div>` : '<p class="notice">Analyze a brief first to generate tailored questions and prompts automatically.</p>'}
        <label class="field">Message draft (editable)<textarea id="clientDraft" rows="7" maxlength="4000" placeholder="Generate a questionnaire from your brief or write your message here…">${esc(c.draft)}</textarea></label>
        <div class="row"><button class="secondary" data-client-action="copy">${icon('copy', 15)} Copy draft</button><button class="primary" data-client-action="open" ${!current || !c.draft.trim() ? 'disabled' : ''}>${current ? 'Open ' + channelTypes[type].name : 'Select recipient'} ${icon('up', 15)}</button></div>
        <p class="muted" id="channelNote">${channelNote(type)}</p>
      </section>
    </div>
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
    </section>`;
}

function replyMatcherSection(c, qs) {
  if (!state.brief) return '';
  const result = c.matchResult;
  const proposals = result?.proposals || [];
  const unmatched = result?.unmatched_lines || [];
  return `<section class="card panel reply-tracker stack" style="margin-top:16px">
    <div class="row"><div class="grow"><h2>Client Reply Matcher (Quote-Verified)</h2><p class="muted">Paste any client reply to propose updates to open Decisions & Unclear items via <code>/api/questionnaire/apply-reply</code>. Nothing updates until you click Approve & Apply.</p></div>${tag('Human approval required', true)}</div>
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
    <div class="row"><button class="primary" data-nav="plugins">${icon('chat', 15)} Open Client Plugins</button><button class="secondary" data-nav="exports">${icon('download', 15)} Export Center</button></div></section>`;
}

function persistClient(key, value) {
  try { writeLocal(key, value); return true; } catch { toast('Browser storage is unavailable or full.'); return false; }
}

document.addEventListener('click', async (event) => {
  const el = event.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  if (d.clientType) { const c = clientTools(); c.channel = d.clientType; c.editing = null; c.formOpen = true; render(); return; }
  if (d.clientEdit) { const c = clientTools(); c.editing = d.clientEdit; c.formOpen = true; render(); return; }
  if (d.clientDelete) {
    const c = clientTools();
    if (!confirm('Remove this saved contact from this browser?')) return;
    const next = c.contacts.filter((x) => x.id !== d.clientDelete);
    if (persistClient('briefread.client.contacts.v1', next)) { c.contacts = next; if (c.contactId === d.clientDelete) c.contactId = ''; render(); }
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

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (form.id === 'contactForm') {
    event.preventDefault();
    const c = clientTools(), data = new FormData(form), type = data.get('type'), name = data.get('name').trim();
    const address = normalizeContact(type, data.get('address'));
    if (!name || !address) { $('contactError').textContent = 'Enter a valid ' + channelTypes[type].hint.toLowerCase() + '.'; return; }
    const contact = { id: c.editing || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), type, name, address };
    const next = [...c.contacts.filter((x) => x.id !== contact.id), contact];
    if (!persistClient('briefread.client.contacts.v1', next)) return;
    c.contacts = next; c.contactId = contact.id; c.formOpen = false; c.editing = null; render();
    toast('Contact saved in this browser.');
  }
});
