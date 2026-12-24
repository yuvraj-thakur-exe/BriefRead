/* Interactive AI Chat Agent, Explicit Permission System, and Permission-Gated Client Inbox Fetcher. */
(function () {
  const PERMS_KEY = 'briefread.studio.permissions.v1';
  const DEFAULT_PERMS = {
    require_approval: true,
    allow_plan_edit: true,
    allow_client_fetch: false,
    allow_research: true,
  };

  function loadPerms() {
    try {
      const saved = JSON.parse(localStorage.getItem(PERMS_KEY) || '{}');
      return { ...DEFAULT_PERMS, ...(saved && typeof saved === 'object' ? saved : {}) };
    } catch {
      return { ...DEFAULT_PERMS };
    }
  }

  function savePerms(next) {
    try {
      localStorage.setItem(PERMS_KEY, JSON.stringify(next));
    } catch {}
  }

  const pendingActions = new Map();
  let perms = loadPerms();

  function applySingleMutation(act) {
    if (!state.brief && act.action !== 'fetch_client_inbox') {
      toast('Analyze a brief first.');
      return false;
    }
    const b = state.brief;
    switch (act.action) {
      case 'set_decision': {
        let target = act.target_id ? b.missing_decisions.find((m) => m.id === act.target_id) : null;
        if (!target) {
          target = b.missing_decisions.find((m) => /budget|price|cost/i.test(m.field) && /budget/i.test(act.label))
            || b.missing_decisions.find((m) => /date|deadline|timeline|launch/i.test(m.field) && /deadline/i.test(act.label));
        }
        if (target) {
          target.resolved_value = act.value;
          target.human_edited = true;
        } else {
          const id = 'M' + ((b.missing_decisions?.length || 0) + 1);
          b.missing_decisions.push({ id, field: act.label.replace(/^Update\s+/i, ''), status: 'To be confirmed', resolved_value: act.value, human_edited: true });
        }
        log('AI chat updated decision: ' + act.summary);
        break;
      }
      case 'add_exclusion': {
        if (!Array.isArray(b.exclusions)) b.exclusions = getEffectiveExclusions(b);
        b.exclusions.push({ id: 'ex_chat_' + Date.now().toString(36).slice(-4), item: act.value, reason: 'Added via AI chat (human approved).', source: 'human' });
        log('AI chat added exclusion: ' + act.value);
        break;
      }
      case 'add_question': {
        const id = 'Q' + ((b.client_questions?.length || 0) + 1);
        b.client_questions.push({ id, question: act.value, priority: 'medium', reason: 'Added via AI chat (human approved).', source_refs: [] });
        log('AI chat added question: ' + act.value);
        break;
      }
      case 'add_requirement': {
        const id = 'E' + ((b.confirmed_items?.length || 0) + 1);
        b.confirmed_items.push({ id, category: 'Deliverable', detail: act.value, source_quote: '', verified: false, human_approved: false, human_edited: true });
        log('AI chat added requirement (pending source quote): ' + act.value);
        break;
      }
      case 'add_dod': {
        const id = 'D' + ((b.definition_of_done?.length || 0) + 1);
        const refId = active(b.confirmed_items)[0]?.id || 'manual';
        b.definition_of_done.push({ id, text: act.value, derived_from_item_ids: [refId], checked: false });
        log('AI chat added task/DoD: ' + act.value);
        break;
      }
      case 'toggle_dod': {
        const d = b.definition_of_done.find((x) => x.id === act.target_id);
        if (d) { d.checked = true; log('AI chat completed ' + d.id); }
        break;
      }
      case 'dismiss_item': {
        const pools = [b.confirmed_items, b.unclear_items, b.missing_decisions, b.definition_of_done, b.client_questions];
        for (const arr of pools) {
          const hit = (arr || []).find((x) => x.id === act.target_id);
          if (hit) { hit.dismissed = true; log('AI chat dismissed ' + hit.id); break; }
        }
        break;
      }
      case 'select_plan_option': {
        if (typeof deliveryState !== 'undefined') deliveryState.preferredOption = act.value;
        log('AI chat switched plan to ' + act.label);
        break;
      }
      default:
        return false;
    }
    if (window.briefreadPersistence) window.briefreadPersistence.autoSaveBrief(b, state.demo);
    sendToStudio('loadDraft', { brief: b, text: state.text, context: state.context, files: state.files });
    return true;
  }

  async function fetchClientInboxWithPermission() {
    if (!perms.allow_client_fetch) {
      studioMessages.push({
        role: 'assistant',
        text: 'Permission required to read imported client messages.',
        permPrompt: 'allow_client_fetch',
      });
      paintStudioMessages();
      return;
    }
    try {
      const res = await api('/api/client-plugins/inbox', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-BriefRead-Client-Permission': 'granted',
        },
        body: JSON.stringify({
          mode: 'fetch_and_match',
          ...(state.brief ? { brief: normalizeBriefForApi(state.brief) } : {}),
        }),
      });
      const msgs = Array.isArray(res.messages) ? res.messages : [];
      const proposals = Array.isArray(res.proposals) ? res.proposals : [];
      if (!msgs.length) {
        studioMessages.push({
          role: 'assistant',
          text: 'Client inbox is empty. Open Client Plugins → "Queue Client Message" to import a WhatsApp/Email reply (BriefReady never scrapes private accounts without permission).',
        });
        paintStudioMessages();
        return;
      }
      studioMessages.push({
        role: 'assistant',
        text: `Fetched ${msgs.length} imported client message(s) (latest from ${msgs[0].sender} via ${msgs[0].channel}):\n“${msgs[0].text.slice(0, 260)}${msgs[0].text.length > 260 ? '…' : ''}”`,
      });
      if (proposals.length && state.brief) {
        for (const p of proposals) {
          const id = 'inbox_' + Math.random().toString(36).slice(2, 8);
          pendingActions.set(id, {
            id,
            action: 'set_decision',
            target_id: p.target_id,
            label: 'Apply Client Reply → ' + p.target_label,
            summary: p.proposed_answer + ' (Quote verified: ' + (p.verified ? 'yes' : 'no') + ')',
            value: p.proposed_answer,
          });
          studioMessages.push({
            role: 'assistant',
            text: `Matched reply for ${p.target_label}: "${p.source_quote}"`,
            actionId: id,
          });
        }
      }
      paintStudioMessages();
    } catch (err) {
      studioMessages.push({ role: 'assistant', text: 'Could not read client inbox: ' + (err?.message || 'error') });
      paintStudioMessages();
    }
  }

  window.briefreadChatAgent = {
    getPermissions: () => ({ ...perms }),
    setPermission(key, value) {
      if (!(key in DEFAULT_PERMS)) return;
      perms[key] = Boolean(value);
      savePerms(perms);
    },
    getPendingAction: (id) => pendingActions.get(id),
    stageProposedAction(raw) {
      if (!raw || !raw.action || !raw.value) return false;
      const act = {
        id: makeId('ai_act'),
        action: raw.action,
        label: String(raw.label || 'Suggested update').slice(0, 120),
        summary: String(raw.summary || raw.value).slice(0, 300),
        ...(raw.target_id ? { target_id: String(raw.target_id).slice(0, 40) } : {}),
        value: String(raw.value).slice(0, 600),
        requires_permission: true,
      };
      if (!perms.allow_plan_edit) {
        studioMessages.push({
          role: 'assistant',
          kind: 'note',
          text: `Proposed change (${act.label}: ${act.summary}), but AI plan edits are disabled in Permissions.`,
        });
        paintStudioMessages();
        return false;
      }
      pendingActions.set(act.id, act);
      studioMessages.push({
        role: 'assistant',
        kind: 'proposal',
        text: `${act.label}: ${act.summary}`,
        actionId: act.id,
      });
      paintStudioMessages();
      return true;
    },
    async approveAction(id) {
      const act = pendingActions.get(id);
      if (!act) return;
      if (act.action === 'fetch_client_inbox') {
        pendingActions.delete(id);
        await fetchClientInboxWithPermission();
        return;
      }
      if (applySingleMutation(act)) {
        pendingActions.delete(id);
        studioMessages.push({ role: 'assistant', text: `Applied: ${act.label}. Preview and plan updated.` });
        paintStudioMessages();
        toast('Applied: ' + act.label);
      }
    },
    rejectAction(id) {
      const act = pendingActions.get(id);
      pendingActions.delete(id);
      if (act) {
        studioMessages.push({ role: 'assistant', text: `Cancelled: ${act.label}. Nothing changed.` });
        paintStudioMessages();
      }
    },
    async grantAndFetchInbox() {
      perms.allow_client_fetch = true;
      savePerms(perms);
      toast('Client inbox permission granted.');
      await fetchClientInboxWithPermission();
    },
    async handleChatMessage(text) {
      const trimmed = String(text || '').trim();
      if (!trimmed) return false;
      const isCommand = /\b(add|set|change|update|exclude|mark|complete|finish|dismiss|remove|delete|switch|choose|pick|fetch|check|get|read|pull|sync)\b/i.test(trimmed);
      if (!isCommand) return false;

      try {
        const res = await post('/api/chat/command', {
          message: trimmed,
          brief: state.brief ? normalizeBriefForApi(state.brief) : null,
          permissions: {
            allow_plan_edit: perms.allow_plan_edit,
            require_approval: perms.require_approval,
            allow_client_fetch: perms.allow_client_fetch,
          },
        });
        if (res.requires_permission === 'allow_client_fetch') {
          studioMessages.push({ role: 'assistant', text: res.reply, permPrompt: 'allow_client_fetch' });
          paintStudioMessages();
          return true;
        }
        const actions = Array.isArray(res.proposed_actions) ? res.proposed_actions : [];
        if (!actions.length) return false;

        studioMessages.push({ role: 'assistant', text: res.reply });
        for (const act of actions) {
          if (act.action === 'fetch_client_inbox') {
            await fetchClientInboxWithPermission();
            continue;
          }
          if (!act.requires_permission && perms.allow_plan_edit && !perms.require_approval) {
            applySingleMutation(act);
            studioMessages.push({ role: 'assistant', text: `Applied automatically: ${act.label} — ${act.summary}` });
          } else {
            pendingActions.set(act.id, act);
            studioMessages.push({ role: 'assistant', text: `${act.label}: ${act.summary}`, actionId: act.id });
          }
        }
        paintStudioMessages();
        return true;
      } catch {
        return false;
      }
    },
    permissionsView() {
      const p = perms;
      const consent = window.briefreadConsent?.get?.();
      const toggleRow = (key, title, desc) => `<label class="card panel row" style="cursor:pointer;align-items:flex-start;gap:12px">
        <input type="checkbox" data-perm-key="${key}" ${p[key] ? 'checked' : ''} style="margin-top:4px;accent-color:var(--br-accent)">
        <div class="grow"><strong>${title}</strong><p class="muted" style="margin-top:2px">${desc}</p></div>
        ${tag(p[key] ? 'Allowed' : 'Blocked', !p[key])}
      </label>`;
      return heading('Permissions & Consent', 'Control AI edits, privacy consent, client inbox access, and browser data retention.') + `
        <div class="view-stack">
          ${toggleRow('require_approval', 'Require confirmation before AI edits Brief or Plan', 'Shows an Approve & Apply / Reject diff card before any scope item changes.')}
          ${toggleRow('allow_plan_edit', 'Allow AI chat to propose Plan, Budget, Deadline & Exclusion edits', 'Disable to keep AI chat strictly read-only.')}
          ${toggleRow('allow_client_fetch', 'Allow AI chat to read imported Client Inbox messages', 'Only covers messages you explicitly paste/import in Client Plugins — never scrapes private accounts.')}
          ${toggleRow('allow_research', 'Allow external Web Research queries', 'Sends sanitized search queries only — never raw client text or contact info.')}
          <section class="card panel row" style="align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
            <div class="grow"><strong>Terms & Privacy Consent</strong><p class="muted" style="margin-top:2px">${consent ? `Accepted ${esc(new Date(consent.acceptedAt).toLocaleString())} (v${esc(consent.version)})` : 'Not yet accepted on this browser. Required before Google Sign-In.'}</p></div>
            <div class="row" style="gap:8px"><button type="button" class="secondary" data-nav="policies">Read Policies</button>${consent ? '<button type="button" class="secondary" data-action="revokeConsent">Withdraw</button>' : ''}</div>
          </section>
          <section class="card panel row" style="align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
            <div class="grow"><strong>Browser Local Storage</strong><p class="muted" style="margin-top:2px">Delete saved briefs, contacts, plugin templates, and theme preferences from this browser.</p></div>
            <button type="button" class="secondary" data-action="clearAllLocalData">Clear local data</button>
          </section>
          <section class="card panel stack">
            <h2 style="margin:0">Hard Platform Safety Invariants</h2>
            <div class="row" style="justify-content:space-between"><span>Never auto-send emails or messages to clients</span>${tag('Locked ON', false)}</div>
            <div class="row" style="justify-content:space-between"><span>Zero provider API keys shipped to browser or ZIP</span>${tag('Locked ON', false)}</div>
            <div class="row" style="justify-content:space-between"><span>Verbatim quote check required for confirmed claims</span>${tag('Locked ON', false)}</div>
          </section>
        </div>`;
    },
  };

  document.addEventListener('change', (e) => {
    const key = e.target?.dataset?.permKey;
    if (key) {
      window.briefreadChatAgent.setPermission(key, e.target.checked);
      toast('Permission updated.');
      if (state.page === 'permissions' || (state.page === 'settings' && window.__brSettingsTab === 'permissions')) render();
    }
  });

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.chatApprove) await window.briefreadChatAgent.approveAction(btn.dataset.chatApprove);
    if (btn.dataset.chatReject) window.briefreadChatAgent.rejectAction(btn.dataset.chatReject);
    if (btn.dataset.chatGrantInbox) await window.briefreadChatAgent.grantAndFetchInbox();
    if (btn.dataset.chatDenyInbox) {
      studioMessages.push({ role: 'assistant', text: 'Permission denied. Client inbox was not read.' });
      paintStudioMessages();
    }
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'inboxEnqueueForm') return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const channel = String(fd.get('channel') || 'manual_import');
    const sender = String(fd.get('sender') || 'Client').trim();
    const text = String(fd.get('text') || '').trim();
    try {
      const res = await post('/api/client-plugins/inbox', {
        mode: 'enqueue',
        channel,
        sender,
        text,
      });
      if (window.briefreadInboxSync?.onQueued) {
        window.briefreadInboxSync.onQueued({
          id: res?.id || ('local_' + Date.now().toString(36)),
          channel,
          sender,
          text,
          createdAt: new Date().toISOString(),
          latencyMs: Number.isFinite(res?.latency_ms) ? res.latency_ms : null,
        });
      }
      e.target.reset();
      toast('Client message queued and ready in Inbox Queue.');
      log('Imported client message into inbox queue');
      if (typeof render === 'function' && state?.page === 'plugins') render();
    } catch (err) {
      toast(err?.message || 'Could not queue client message.');
    }
  });
})();
