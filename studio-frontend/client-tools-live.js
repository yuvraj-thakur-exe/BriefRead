/* Live Client Tools Extension: Inbox Queue, Permission-Gated Fetch & Match, Question Selection, Email Subject, and Workspace Document Sync. */
(function () {
  const QUEUE_KEY = 'briefread.inbox.queue.v1';
  const SELECTED_Q_KEY = 'briefread.plugin.selectedQuestions.v1';
  const EMAIL_SUBJECT_KEY = 'briefread.plugin.emailSubject.v1';
  const PERMS_KEY = 'briefread.studio.permissions.v1';

  const liveState = {
    queue: readJson(QUEUE_KEY, []),
    selectedQIds: readJson(SELECTED_Q_KEY, null),
    emailSubject: readString(EMAIL_SUBJECT_KEY, ''),
    proposals: [],
    lastLatencyMs: null,
    lastStatus: '',
    busyInbox: false,
    busySaveDoc: false,
    savedDocUrl: '',
  };

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function readString(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : raw;
    } catch {
      return fallback;
    }
  }

  function hasClientFetchPermission() {
    const perms = readJson(PERMS_KEY, {});
    return Boolean(perms?.allow_client_fetch);
  }

  function grantClientFetchPermission(granted) {
    const perms = readJson(PERMS_KEY, {
      require_approval: true,
      allow_plan_edit: true,
      allow_client_fetch: false,
      allow_research: true,
    });
    perms.allow_client_fetch = Boolean(granted);
    writeJson(PERMS_KEY, perms);
  }

  function activeQuestionsList() {
    if (!state?.brief || typeof active !== 'function') return [];
    return active(state.brief.client_questions || []);
  }

  function getSelectedQuestionIds() {
    const all = activeQuestionsList();
    if (!all.length) return [];
    if (!Array.isArray(liveState.selectedQIds)) {
      return all.map((q) => String(q.id));
    }
    const valid = new Set(all.map((q) => String(q.id)));
    return liveState.selectedQIds.filter((id) => valid.has(String(id)));
  }

  function applyComposerSelectionToDraft() {
    if (!state?.brief) {
      toast('Analyze a brief first to compose client questions.');
      return;
    }
    const all = activeQuestionsList();
    const chosenIds = new Set(getSelectedQuestionIds());
    const chosen = all.filter((q) => chosenIds.has(String(q.id)));
    const clientSelect = document.getElementById('clientRecipient');
    const formatSelect = document.getElementById('clientFormat');
    const draftArea = document.getElementById('clientDraft');
    const contacts = readJson('briefread.clients.v1', []);
    const activeContact = contacts.find((c) => c.id === clientSelect?.value) || contacts[0] || { name: 'there' };
    const projectTitle = typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(state.brief) : 'Your Project';
    const configs = readJson('briefread.plugin.configs.v1', {});
    const fmt = String(formatSelect?.value || activeContact?.type || 'whatsapp');
    const cfg = configs[fmt] || {};
    const replaceVars = (str) =>
      String(str || '')
        .replaceAll('{{project}}', projectTitle)
        .replaceAll('{{client}}', activeContact.name || 'there')
        .replaceAll('{{count}}', String(chosen.length));

    const greeting = replaceVars(cfg.greeting || `Hi ${activeContact.name || 'there'}, quick questions before we lock scope for ${projectTitle}:`);
    const lines = chosen.map((q, idx) => {
      const pTag = cfg.includePriorityTags ? `[${String(q.priority || 'medium').toUpperCase()}] ` : '';
      return `${idx + 1}. ${pTag}${q.question}`;
    });
    const closing = replaceVars(cfg.closing || 'Reply with your answers and I will update the project plan.');
    const sig = cfg.signature ? `\n\n— ${replaceVars(cfg.signature)}` : '';
    const nextDraft = [
      ...(fmt === 'email' && liveState.emailSubject.trim() ? [`Subject: ${replaceVars(liveState.emailSubject.trim())}`, ''] : []),
      greeting,
      '',
      ...(lines.length ? lines : ['(No questions selected — choose at least one question above.)']),
      '',
      closing + sig,
    ].join('\n');

    if (draftArea) {
      draftArea.value = nextDraft;
      draftArea.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (typeof clientTools === 'function') clientTools().draft = nextDraft;
    toast(`Updated draft with ${chosen.length} selected question(s).`);
  }

  function isClientToolsRoute() {
    return state?.page === 'plugins' || state?.page === 'workspace-clients';
  }

  async function refreshServerInbox() {
    if (!hasClientFetchPermission()) {
      toast('Enable "Allow inbox fetch" below before reading server messages.');
      return;
    }
    const gUser = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
    if (!gUser || gUser.isDemo) {
      liveState.lastStatus = 'Log in with Google to sync the live server inbox. Local queued messages remain ready below.';
      toast('Log in with Google to sync the server inbox.');
      if (typeof render === 'function' && isClientToolsRoute()) render();
      return;
    }
    liveState.busyInbox = true;
    if (typeof render === 'function' && isClientToolsRoute()) render();
    try {
      const res = await api('/api/client-plugins/inbox', {
        headers: { 'X-Briefread-Client-Permission': 'granted' },
      });
      const msgs = Array.isArray(res?.messages) ? res.messages : [];
      const merged = [...msgs];
      for (const loc of liveState.queue) {
        if (!merged.some((m) => m.id === loc.id || (m.text === loc.text && m.sender === loc.sender))) {
          merged.push(loc);
        }
      }
      liveState.queue = merged.slice(0, 40);
      writeJson(QUEUE_KEY, liveState.queue);
      liveState.lastLatencyMs = Number.isFinite(res?.latency_ms) ? res.latency_ms : liveState.lastLatencyMs;
      liveState.lastStatus = `Synced ${msgs.length} server message(s).`;
      toast('Client inbox refreshed.');
    } catch (err) {
      liveState.lastStatus = err?.message || 'Could not load inbox.';
      toast(liveState.lastStatus);
    } finally {
      liveState.busyInbox = false;
      if (typeof render === 'function' && isClientToolsRoute()) render();
    }
  }

  async function fetchAndMatchInbox() {
    if (!hasClientFetchPermission()) {
      toast('Enable "Allow inbox fetch" first.');
      return;
    }
    const gUser = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
    liveState.busyInbox = true;
    if (typeof render === 'function' && isClientToolsRoute()) render();
    try {
      if ((!gUser || gUser.isDemo) && liveState.queue.length && state?.brief) {
        const joinedReply = liveState.queue.map((m) => String(m.text || '').trim()).filter(Boolean).join('\n');
        const res = await post('/api/questionnaire/apply-reply', {
          brief: typeof normalizeBriefForApi === 'function' ? normalizeBriefForApi(state.brief) : state.brief,
          client_reply_text: joinedReply,
        });
        liveState.proposals = (res?.proposals || []).map((p) => ({
          target_id: p.target_id,
          field: p.target_label,
          proposed_value: p.proposed_answer,
          source_quote: p.source_quote,
        }));
        liveState.lastStatus = liveState.proposals.length
          ? `Matched ${liveState.proposals.length} update(s) from your local queue (log in with Google for live server inbox sync).`
          : `Checked ${liveState.queue.length} queued message(s); no new decision matches found.`;
        toast(liveState.lastStatus);
        return;
      }
      if (!gUser || gUser.isDemo) {
        liveState.lastStatus = 'Log in with Google to use server inbox sync, or queue a local message above first.';
        toast('Log in with Google to fetch the server inbox.');
        return;
      }
      const bodyPayload = { mode: 'fetch_and_match' };
      if (state?.brief) {
        bodyPayload.brief = typeof normalizeBriefForApi === 'function' ? normalizeBriefForApi(state.brief) : state.brief;
      }
      const res = await api('/api/client-plugins/inbox', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Briefread-Client-Permission': 'granted',
        },
        body: JSON.stringify(bodyPayload),
      });
      const msgs = Array.isArray(res?.messages) ? res.messages : [];
      if (msgs.length) {
        liveState.queue = msgs.slice(0, 40);
        writeJson(QUEUE_KEY, liveState.queue);
      }
      liveState.proposals = Array.isArray(res?.proposals) ? res.proposals : [];
      liveState.lastLatencyMs = Number.isFinite(res?.latency_ms) ? res.latency_ms : liveState.lastLatencyMs;
      liveState.lastStatus = liveState.proposals.length
        ? `Matched ${liveState.proposals.length} candidate decision update(s) from ${msgs.length} message(s). Review below before applying.`
        : `Checked ${msgs.length} queued message(s); no new automatic decision matches found.`;
      toast(liveState.lastStatus);
    } catch (err) {
      liveState.lastStatus = err?.message || 'Fetch & Match failed.';
      toast(liveState.lastStatus);
    } finally {
      liveState.busyInbox = false;
      if (typeof render === 'function' && isClientToolsRoute()) render();
    }
  }

  async function saveDraftToWorkspaceDocs() {
    const draftEl = document.getElementById('clientDraft');
    const content = String(draftEl?.value || '').trim();
    if (!content) {
      toast('Generate or write a client message draft first.');
      return;
    }
    const projectTitle = state?.brief && typeof generateSmartBriefTitle === 'function'
      ? generateSmartBriefTitle(state.brief)
      : 'Client Follow-up';
    const gUser = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
    if (!gUser || gUser.isDemo) {
      const demoDocs = readJson('briefread.demo.docs.v1', []);
      const entry = {
        id: 'doc_' + Date.now().toString(36),
        title: `${projectTitle} — Client Questionnaire Draft`,
        doc_type: 'brief',
        status: 'draft',
        content,
        updated_at: new Date().toISOString(),
      };
      writeJson('briefread.demo.docs.v1', [entry, ...(Array.isArray(demoDocs) ? demoDocs : [])].slice(0, 20));
      liveState.savedDocUrl = '#workspace-documents';
      liveState.lastStatus = 'Saved draft locally in this browser. Log in with Google to sync Documents to the cloud.';
      toast('Saved locally! Log in with Google to sync Documents to the cloud.');
      if (typeof render === 'function' && isClientToolsRoute()) render();
      return;
    }
    liveState.busySaveDoc = true;
    if (typeof render === 'function' && isClientToolsRoute()) render();
    try {
      const res = await api('/api/ops/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${projectTitle} — Client Questionnaire Draft`,
          doc_type: 'brief',
          status: 'draft',
          currency: 'USD',
          content,
        }),
      });
      liveState.lastLatencyMs = Number.isFinite(res?.latency_ms) ? res.latency_ms : liveState.lastLatencyMs;
      liveState.savedDocUrl = '#workspace-documents';
      liveState.lastStatus = `Saved draft to Workspace Documents (${res?.storage_mode || 'synced'}).`;
      if (typeof log === 'function') log('Saved client message draft to Workspace Documents');
      toast('Draft saved to Workspace Documents.');
    } catch (err) {
      toast(err?.status === 401 ? 'Log in with Google to save drafts to Workspace Documents.' : (err?.message || 'Could not save document draft.'));
    } finally {
      liveState.busySaveDoc = false;
      if (typeof render === 'function' && isClientToolsRoute()) render();
    }
  }

  function applyMatchedProposal(index) {
    const prop = liveState.proposals[index];
    if (!prop || !state?.brief) return;
    const decisions = state.brief.missing_decisions || [];
    const target = decisions.find((d) => d.id === prop.target_id || d.field === prop.field);
    if (!target) {
      toast('Target decision was not found in the active brief.');
      return;
    }
    target.resolved_value = String(prop.proposed_value || '').trim();
    target.human_confirmed = true;
    target.resolution_source = 'client_inbox_reviewed';
    liveState.proposals.splice(index, 1);
    if (window.briefreadPersistence?.autoSaveBrief) {
      window.briefreadPersistence.autoSaveBrief(state.brief, state.demo);
    }
    if (typeof log === 'function') log(`Confirmed "${target.field}" from client reply`);
    toast(`Confirmed "${target.field}".`);
    if (typeof render === 'function') render();
  }

  window.briefreadInboxSync = {
    onQueued(item) {
      if (!item?.text) return;
      liveState.queue = [item, ...liveState.queue].slice(0, 40);
      writeJson(QUEUE_KEY, liveState.queue);
      if (Number.isFinite(item.latencyMs)) liveState.lastLatencyMs = item.latencyMs;
      liveState.lastStatus = `Queued message from ${item.sender || 'Client'} (${item.channel || 'manual'}).`;
    },
  };

  window.renderClientToolsLiveExtension = function () {
    const allQ = activeQuestionsList();
    const selectedIds = new Set(getSelectedQuestionIds());
    const permGranted = hasClientFetchPermission();
    const latencyTag = liveState.lastLatencyMs !== null ? `<span class="tag">${esc(String(liveState.lastLatencyMs))} ms</span>` : '';

    return `
      <section class="card panel stack" style="margin-top:16px">
        <div class="row" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div class="grow">
            <h2>Composer Controls &amp; Workspace Sync</h2>
            <p class="muted">Select exact questions, customize email subject placeholders (<code>{{project}}</code>, <code>{{client}}</code>), and archive approved drafts to Documents.</p>
          </div>
          ${latencyTag}
        </div>
        <div class="row" style="gap:10px;align-items:flex-end;flex-wrap:wrap">
          <label class="field grow">
            <span>Email subject (for Email channel)</span>
            <input id="liveEmailSubjectInput" type="text" maxlength="140" value="${esc(liveState.emailSubject)}" placeholder="Quick scope questions for {{project}}">
          </label>
          <button type="button" class="secondary" data-live-ct="applyDraft">Update #clientDraft</button>
          <button type="button" class="primary" data-live-ct="saveDoc" ${liveState.busySaveDoc ? 'disabled' : ''}>${liveState.busySaveDoc ? 'Saving…' : 'Save Draft to Documents'}</button>
        </div>
        ${allQ.length ? `
          <div class="stack" style="gap:6px">
            <div class="row" style="justify-content:space-between;align-items:center">
              <strong style="font-size:13px">Active Client Questions (${selectedIds.size}/${allQ.length} selected)</strong>
              <div class="row" style="gap:6px">
                <button type="button" class="secondary sp-sm-btn" data-live-ct="selectAllQ">Select all</button>
                <button type="button" class="secondary sp-sm-btn" data-live-ct="clearAllQ">Clear</button>
              </div>
            </div>
            <div class="stack" style="gap:6px;max-height:220px;overflow:auto">
              ${allQ.map((q) => `<label class="check-line" style="padding:6px 8px;border:1px solid var(--br-border);border-radius:8px">
                <input type="checkbox" data-live-q-toggle="${esc(String(q.id))}" ${selectedIds.has(String(q.id)) ? 'checked' : ''}>
                <span style="font-size:13px"><strong>[${esc(String(q.priority || 'medium').toUpperCase())}]</strong> ${esc(q.question)}</span>
              </label>`).join('')}
            </div>
          </div>
        ` : '<p class="muted" style="margin:0">Analyze a brief first to filter and compose client clarification questions.</p>'}
      </section>

      <section class="card panel stack" style="margin-top:16px">
        <div class="row" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div class="grow">
            <h2>Queued Client Inbox &amp; Decision Matcher</h2>
            <p class="muted">Explicit permission is checked before reading server inbox messages or matching client replies to open decisions.</p>
          </div>
          <label class="check-line" style="white-space:nowrap">
            <input type="checkbox" id="liveInboxPermToggle" ${permGranted ? 'checked' : ''}>
            <span>Allow inbox fetch</span>
          </label>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="secondary" data-live-ct="refreshInbox" ${liveState.busyInbox ? 'disabled' : ''}>${liveState.busyInbox ? 'Checking…' : 'Sync Server Inbox'}</button>
          <button type="button" class="primary" data-live-ct="fetchMatch" ${liveState.busyInbox ? 'disabled' : ''}>Fetch &amp; Match Replies</button>
          ${liveState.queue.length ? '<button type="button" class="secondary" data-live-ct="clearQueue">Clear Local List</button>' : ''}
          ${liveState.savedDocUrl ? '<button type="button" class="secondary" data-nav="workspace-documents">Open Documents</button>' : ''}
        </div>
        ${liveState.lastStatus ? `<div class="notice" style="margin:0">${esc(liveState.lastStatus)}</div>` : ''}
        ${liveState.proposals.length ? `
          <div class="stack" style="gap:8px">
            <strong style="font-size:13px">Proposed Decision Updates (Review Before Applying)</strong>
            ${liveState.proposals.map((p, idx) => `
              <div class="card panel" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <div style="min-width:0">
                  <strong style="font-size:13px">${esc(p.field || p.target_id || 'Decision')}</strong>
                  <div class="muted" style="font-size:12px">Suggested value: <strong>${esc(p.proposed_value || '')}</strong> · Source quote: "${esc(p.source_quote || '')}"</div>
                </div>
                <div class="row" style="gap:6px">
                  <button type="button" class="primary sp-sm-btn" data-live-apply-prop="${idx}">Confirm &amp; Apply</button>
                  <button type="button" class="secondary sp-sm-btn" data-live-dismiss-prop="${idx}">Dismiss</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${liveState.queue.length ? `
          <div class="stack" style="gap:8px">
            ${liveState.queue.map((item, idx) => `
              <article class="card panel" style="padding:10px 12px">
                <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                  <div><strong>${esc(item.sender || 'Client')}</strong> <span class="tag">${esc(item.channel || 'manual')}</span></div>
                  <div class="row" style="gap:6px">
                    <button type="button" class="secondary sp-sm-btn" data-live-load-reply="${idx}">Load into Reply Matcher</button>
                    <button type="button" class="secondary sp-sm-btn" data-live-remove-q="${idx}">Remove</button>
                  </div>
                </div>
                <p style="margin:6px 0 0;font-size:13px;white-space:pre-wrap">${esc(item.text || '')}</p>
              </article>
            `).join('')}
          </div>
        ` : '<p class="muted" style="margin:0">No queued client messages yet. Paste a reply in "Import Message into Client Inbox Queue" above or click Sync Server Inbox.</p>'}
      </section>
    `;
  };

  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-live-ct],[data-live-load-reply],[data-live-remove-q],[data-live-apply-prop],[data-live-dismiss-prop]');
    if (!btn) return;
    const d = btn.dataset;
    if (d.liveCt === 'selectAllQ') {
      liveState.selectedQIds = activeQuestionsList().map((q) => String(q.id));
      writeJson(SELECTED_Q_KEY, liveState.selectedQIds);
      applyComposerSelectionToDraft();
      if (typeof render === 'function') render();
      return;
    }
    if (d.liveCt === 'clearAllQ') {
      liveState.selectedQIds = [];
      writeJson(SELECTED_Q_KEY, liveState.selectedQIds);
      applyComposerSelectionToDraft();
      if (typeof render === 'function') render();
      return;
    }
    if (d.liveCt === 'applyDraft') {
      applyComposerSelectionToDraft();
      return;
    }
    if (d.liveCt === 'saveDoc') {
      void saveDraftToWorkspaceDocs();
      return;
    }
    if (d.liveCt === 'refreshInbox') {
      void refreshServerInbox();
      return;
    }
    if (d.liveCt === 'fetchMatch') {
      void fetchAndMatchInbox();
      return;
    }
    if (d.liveCt === 'clearQueue') {
      liveState.queue = [];
      liveState.proposals = [];
      writeJson(QUEUE_KEY, []);
      liveState.lastStatus = 'Cleared local inbox list.';
      if (typeof render === 'function') render();
      return;
    }
    if (d.liveLoadReply !== undefined) {
      const item = liveState.queue[Number(d.liveLoadReply)];
      if (item) {
        const input = document.getElementById('matchReplyInput');
        if (input) {
          input.value = item.text || '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.scrollIntoView({ behavior: 'smooth', block: 'center' });
          toast(`Loaded message from ${item.sender || 'client'} into Reply Matcher.`);
        }
      }
      return;
    }
    if (d.liveRemoveQ !== undefined) {
      liveState.queue.splice(Number(d.liveRemoveQ), 1);
      writeJson(QUEUE_KEY, liveState.queue);
      if (typeof render === 'function') render();
      return;
    }
    if (d.liveApplyProp !== undefined) {
      applyMatchedProposal(Number(d.liveApplyProp));
      return;
    }
    if (d.liveDismissProp !== undefined) {
      liveState.proposals.splice(Number(d.liveDismissProp), 1);
      if (typeof render === 'function') render();
    }
  });

  document.addEventListener('change', (event) => {
    const el = event.target;
    if (el.id === 'liveInboxPermToggle') {
      grantClientFetchPermission(el.checked);
      toast(el.checked ? 'Client inbox permission enabled on this device.' : 'Client inbox permission disabled.');
      if (typeof render === 'function') render();
      return;
    }
    if (el.dataset?.liveQToggle !== undefined) {
      const id = String(el.dataset.liveQToggle);
      const next = new Set(getSelectedQuestionIds());
      if (el.checked) next.add(id);
      else next.delete(id);
      liveState.selectedQIds = [...next];
      writeJson(SELECTED_Q_KEY, liveState.selectedQIds);
      applyComposerSelectionToDraft();
      if (typeof render === 'function') render();
    }
  });

  document.addEventListener('input', (event) => {
    const el = event.target;
    if (el.id === 'liveEmailSubjectInput') {
      liveState.emailSubject = el.value;
      try {
        localStorage.setItem(EMAIL_SUBJECT_KEY, liveState.emailSubject);
      } catch {}
    }
  });
})();
