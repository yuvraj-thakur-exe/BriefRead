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

  const PENDING_STORE_KEY = 'briefread.studio.pending.v1';
  const pendingActions = new Map();
  let perms = loadPerms();

  function loadStoredPending() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(PENDING_STORE_KEY) || '{}');
      Object.entries(saved).forEach(([id, act]) => {
        if (act && typeof act === 'object' && act.action) pendingActions.set(id, act);
      });
    } catch {}
  }
  loadStoredPending();

  function saveStoredPending() {
    try {
      const obj = {};
      for (const [id, act] of pendingActions.entries()) obj[id] = act;
      sessionStorage.setItem(PENDING_STORE_KEY, JSON.stringify(obj));
    } catch {}
  }

  function showUserNotice(msg) {
    if (state.page === 'studio' && typeof splitNotice === 'function') splitNotice(msg);
    else if (typeof toast === 'function') toast(msg);
  }

  function ensureDraftBrief(seedTitle = '') {
    if (state.brief) return state.brief;
    const cleanSeed = String(seedTitle || state.text || 'Untitled Project').trim().slice(0, 120);
    state.brief = {
      schema_version: '1.0',
      request_id: 'DRAFT_' + Date.now().toString(36).toUpperCase(),
      original_request: state.text || cleanSeed,
      custom_title: cleanSeed,
      decision_gate: { project_type: 'other', ambiguity_severity: 1, has_clear_budget: false, has_hard_deadline: false, has_target_audience: false, has_deliverables: false, has_vague_adjectives: false, is_scope_creep_request: false },
      confirmed_items: [],
      unclear_items: [],
      missing_decisions: [
        { id: 'M1', field: 'Budget range', status: 'To be confirmed' },
        { id: 'M2', field: 'Target launch / deadline', status: 'To be confirmed' },
      ],
      client_questions: [],
      definition_of_done: [],
      exclusions: [],
      risk_alerts: [],
    };
    state.demo = false;
    if (typeof waitingForReview !== 'undefined' && waitingForReview) {
      waitingForReview = false;
      if (typeof paintStudioWait === 'function') paintStudioWait();
    }
    return state.brief;
  }

  function refreshStudioSurface(b) {
    if (window.briefreadArtifacts && b) window.briefreadArtifacts.save(b);
    if (window.briefreadPersistence && b) window.briefreadPersistence.autoSaveBrief(b, state.demo);
    if (typeof renderNav === 'function') renderNav();
    if (typeof waitingForReview !== 'undefined' && waitingForReview && b) {
      waitingForReview = false;
      if (typeof paintStudioWait === 'function') paintStudioWait();
    }
    if (state.page === 'studio' && window.briefreadStudioPreview) {
      window.briefreadStudioPreview.paint();
    } else if (typeof render === 'function') {
      render();
    }
    if (typeof sendToStudio === 'function') {
      sendToStudio('loadDraft', { brief: b, text: state.text, context: state.context, files: state.files });
    }
  }

  function applySingleMutation(act) {
    const viewOnlyActions = new Set([
      'switch_studio_tab',
      'set_questionnaire_format',
      'copy_output',
      'toggle_edit_mode',
      'navigate_page',
      'prepare_calendar_event',
      'draft_client_message',
      'switch_theme',
      'web_research',
    ]);
    const autoDraftActions = new Set([
      'update_title',
      'update_summary',
      'update_prompt',
      'update_readme',
      'set_decision',
      'add_requirement',
      'add_exclusion',
      'add_question',
      'add_dod',
      'add_workspace_task',
      'move_workspace_task',
      'delete_workspace_task',
      'prepare_calendar_event',
    ]);
    if (!state.brief && autoDraftActions.has(act.action)) {
      if (['update_title', 'update_summary', 'update_prompt', 'update_readme', 'set_decision', 'add_requirement', 'add_exclusion', 'add_question', 'add_dod'].includes(act.action)) {
        ensureDraftBrief(act.action === 'update_title' ? act.value : '');
      }
    }
    if (!state.brief && !viewOnlyActions.has(act.action) && !['fetch_client_inbox', 'add_workspace_task', 'move_workspace_task', 'delete_workspace_task', 'prepare_calendar_event'].includes(act.action)) {
      showUserNotice('Analyze or load a brief first.');
      return false;
    }
    const b = state.brief;
    // Normalize if LLM staged "Set Project Title" via set_decision
    let effectiveAction = act.action;
    if (effectiveAction === 'set_decision' && (/\btitle\b|project\s*name/i.test(act.label || '') || /^update\s+project\s+title/i.test(act.summary || ''))) {
      effectiveAction = 'update_title';
    }
    switch (effectiveAction) {
      case 'approve_requirement': {
        const items = active(b.confirmed_items);
        if (act.target_id === 'all_verified' || act.value === 'all_verified') {
          let approvedNow = 0;
          let unverifiedSkipped = 0;
          items.forEach((item) => {
            if (typeof sourceMatches === 'function' && !sourceMatches(b, item)) {
              unverifiedSkipped += 1;
              return;
            }
            item.human_rejected = false;
            if (!item.human_approved) {
              item.human_approved = true;
              approvedNow += 1;
            }
          });
          log(`AI chat approved ${approvedNow} verified requirement(s)`);
          if (unverifiedSkipped) toast(`${approvedNow} verified item(s) approved; ${unverifiedSkipped} unquoted item(s) need manual source quotes.`);
          refreshStudioSurface(b);
          return true;
        }
        const target = (b.confirmed_items || []).find((x) => String(x.id).toUpperCase() === String(act.target_id || act.value).toUpperCase());
        if (!target) { toast(`Requirement ${act.target_id || ''} was not found.`); return false; }
        if (typeof sourceMatches === 'function' && !sourceMatches(b, target)) {
          toast(`${target.id} lacks a verbatim source match — add a quote before approving.`);
          return false;
        }
        target.dismissed = false;
        target.human_rejected = false;
        target.human_approved = true;
        log('AI chat approved requirement ' + target.id);
        refreshStudioSurface(b);
        return true;
      }
      case 'reject_requirement': {
        const target = (b.confirmed_items || []).find((x) => String(x.id).toUpperCase() === String(act.target_id || act.value).toUpperCase());
        if (!target) { toast(`Requirement ${act.target_id || ''} was not found.`); return false; }
        target.human_approved = false;
        target.human_rejected = true;
        log('AI chat flagged requirement ' + target.id + ' as rejected');
        refreshStudioSurface(b);
        return true;
      }
      case 'restore_requirement': {
        const tid = String(act.target_id || act.value).toUpperCase();
        const pools = [b.confirmed_items, b.unclear_items, b.missing_decisions, b.definition_of_done, b.client_questions];
        let found = false;
        for (const arr of pools) {
          const hit = (arr || []).find((x) => String(x.id).toUpperCase() === tid);
          if (hit) {
            hit.dismissed = false;
            if ('human_rejected' in hit) hit.human_rejected = false;
            found = true;
            break;
          }
        }
        if (!found) { toast(`Item ${tid} not found.`); return false; }
        log('AI chat restored ' + tid);
        refreshStudioSurface(b);
        return true;
      }
      case 'edit_requirement': {
        const target = (b.confirmed_items || []).find((x) => String(x.id).toUpperCase() === String(act.target_id).toUpperCase());
        if (!target) { toast(`Requirement ${act.target_id || ''} was not found.`); return false; }
        const prev = target.detail;
        target.detail = act.value;
        target.human_edited = true;
        target.human_approved = false;
        if (window.briefreadArtifacts) {
          window.briefreadArtifacts.recordEdit(b, { field: `req:${target.id}`, elementId: target.id, elementType: 'text', prev, next: act.value, detail: `Edited ${target.id} via chat`, dependents: ['prompt', 'readme', 'files'] });
        }
        log('AI chat edited requirement ' + target.id);
        refreshStudioSurface(b);
        return true;
      }
      case 'update_title': {
        const clean = String(act.value || '')
          .replace(/^(?:update|set|change|rename)\s+(?:the\s+)?(?:project\s+|brief\s+)?title\s*(?:to|:|=)\s*/i, '')
          .replace(/^["']|["']$/g, '')
          .trim()
          .slice(0, 80);
        if (!clean) return false;
        b.custom_title = clean;
        const rec = window.briefreadArtifacts?.load?.(b);
        if (rec) rec.customTitle = clean;
        const hdr = $('spHeaderTitle');
        if (hdr) hdr.textContent = clean;
        log('AI chat renamed brief to ' + clean);
        refreshStudioSurface(b);
        return true;
      }
      case 'update_summary': {
        const clean = String(act.value || '').trim().slice(0, 500);
        if (!clean) return false;
        const rec = window.briefreadArtifacts?.load?.(b);
        if (rec) rec.customSummary = clean;
        log('AI chat updated brief summary');
        refreshStudioSurface(b);
        return true;
      }
      case 'update_prompt': {
        const ok = window.briefreadStudioPreview?.setPromptContent?.(act.value);
        if (ok) {
          log('AI agent updated Project Prompt');
          if (state.page === 'studio' && window.briefreadStudioPreview?.openTab) window.briefreadStudioPreview.openTab('prompt');
          showUserNotice('Project Prompt optimized and saved.');
          return true;
        }
        return false;
      }
      case 'update_readme': {
        const ok = window.briefreadStudioPreview?.setReadmeContent?.(act.value);
        if (ok) {
          log('AI agent updated AI README');
          if (state.page === 'studio' && window.briefreadStudioPreview?.openTab) window.briefreadStudioPreview.openTab('readme');
          showUserNotice('AI README optimized and saved.');
          return true;
        }
        return false;
      }
      case 'undo_last_edit': {
        if (window.briefreadArtifacts?.undo?.(b)) {
          log('AI chat reverted last edit');
          refreshStudioSurface(b);
          return true;
        }
        toast('Nothing to undo right now.');
        return false;
      }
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
        refreshStudioSurface(b);
        return true;
      }
      case 'add_exclusion': {
        if (!Array.isArray(b.exclusions)) b.exclusions = getEffectiveExclusions(b);
        b.exclusions.push({ id: 'ex_chat_' + Date.now().toString(36).slice(-4), item: act.value, reason: 'Added via AI chat (human approved).', source: 'human' });
        log('AI chat added exclusion: ' + act.value);
        refreshStudioSurface(b);
        return true;
      }
      case 'add_question': {
        const id = 'Q' + ((b.client_questions?.length || 0) + 1);
        b.client_questions.push({ id, question: act.value, priority: 'medium', reason: 'Added via AI chat (human approved).', source_refs: [] });
        log('AI chat added question: ' + act.value);
        refreshStudioSurface(b);
        return true;
      }
      case 'add_requirement': {
        const id = 'E' + ((b.confirmed_items?.length || 0) + 1);
        b.confirmed_items.push({ id, category: 'Deliverable', detail: act.value, source_quote: '', verified: false, human_approved: false, human_edited: true });
        log('AI chat added requirement (pending source quote): ' + act.value);
        refreshStudioSurface(b);
        return true;
      }
      case 'add_dod': {
        const id = 'D' + ((b.definition_of_done?.length || 0) + 1);
        const refId = active(b.confirmed_items)[0]?.id || 'manual';
        b.definition_of_done.push({ id, text: act.value, derived_from_item_ids: [refId], checked: false });
        log('AI chat added task/DoD: ' + act.value);
        refreshStudioSurface(b);
        return true;
      }
      case 'toggle_dod': {
        const tid = String(act.target_id || act.value).toUpperCase();
        const d = (b.definition_of_done || []).find((x) => String(x.id).toUpperCase() === tid);
        if (!d) { toast(`DoD item ${tid} not found.`); return false; }
        d.checked = act.value === 'open' ? false : act.value === 'done' ? true : !d.checked;
        log(`AI chat marked ${d.id} ${d.checked ? 'complete' : 'open'}`);
        refreshStudioSurface(b);
        return true;
      }
      case 'dismiss_item': {
        const tid = String(act.target_id || act.value).toUpperCase();
        const pools = [b.confirmed_items, b.unclear_items, b.missing_decisions, b.definition_of_done, b.client_questions];
        let hit = null;
        for (const arr of pools) {
          hit = (arr || []).find((x) => String(x.id).toUpperCase() === tid);
          if (hit) { hit.dismissed = true; break; }
        }
        if (!hit) return false;
        log('AI chat dismissed ' + hit.id);
        refreshStudioSurface(b);
        return true;
      }
      case 'select_plan_option': {
        if (typeof deliveryState !== 'undefined') deliveryState.preferredOption = act.value;
        log('AI chat switched plan to ' + act.label);
        refreshStudioSurface(b);
        return true;
      }
      case 'switch_studio_tab': {
        const valid = new Set(['preview', 'planner', 'prompt', 'questionnaire', 'readme', 'code', 'plugins']);
        const tab = valid.has(act.value) ? act.value : 'preview';
        if (state.page !== 'studio' && typeof go === 'function') go('studio');
        if (window.briefreadStudioPreview?.openTab) {
          window.briefreadStudioPreview.openTab(tab);
        }
        return true;
      }
      case 'web_research': {
        if (!perms.allow_research) {
          showUserNotice('Web research is turned off in Permissions.');
          return false;
        }
        if (window.briefreadPlanner?.runPlannerWebSearch) {
          void window.briefreadPlanner.runPlannerWebSearch(act.value);
        }
        return true;
      }
      case 'set_questionnaire_format': {
        if (state.page !== 'studio' && typeof go === 'function') go('studio');
        if (window.briefreadStudioPreview) {
          window.briefreadStudioPreview.setQFormat?.(act.value);
          window.briefreadStudioPreview.openTab?.('questionnaire');
        }
        return true;
      }
      case 'copy_output': {
        if (!b) { toast('Load a brief first.'); return false; }
        const which = act.value;
        if (which === 'zip') {
          const files = window.briefreadStudioPreview?.getAllZipFiles ? window.briefreadStudioPreview.getAllZipFiles(b) : handoffFiles(b, false);
          download('briefread-project-handoff.zip', zip(files));
          splitNotice('Project handoff ZIP downloaded.');
          return true;
        }
        const textOut = which === 'readme'
          ? (window.briefreadArtifacts?.load?.(b)?.customReadme ?? agentReadme(b))
          : which === 'questionnaire'
            ? (typeof buildQuestionnaireText === 'function' ? buildQuestionnaireText(b, window.briefreadStudioPreview?.state?.qFormat || 'standard_questionnaire') : '')
            : (window.briefreadArtifacts?.load?.(b)?.customPrompt ?? buildProjectPromptText(b));
        if (typeof copy === 'function') void copy(textOut);
        splitNotice(`${which.toUpperCase()} copied to clipboard.`);
        return true;
      }
      case 'toggle_edit_mode': {
        if (state.page !== 'studio' && typeof go === 'function') go('studio');
        if (window.briefreadStudioPreview?.setEdit) {
          const next = act.value === 'off' ? false : act.value === 'on' ? true : !window.briefreadStudioPreview.state?.editMode;
          window.briefreadStudioPreview.setEdit(next);
        }
        return true;
      }
      case 'navigate_page': {
        if (typeof go === 'function') {
          go(act.value);
          return true;
        }
        return false;
      }
      case 'add_workspace_task': {
        if (window.briefreadWorkspaceTasks?.create) {
          const st = ['backlog', 'todo', 'in_progress', 'in_review', 'done'].includes(act.status || act.meta?.status)
            ? (act.status || act.meta?.status)
            : 'todo';
          const items = String(act.value || '')
            .split(/\r?\n+/)
            .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
            .filter(Boolean)
            .slice(0, 12);
          if (!items.length) return false;
          for (const titleLine of items) {
            void window.briefreadWorkspaceTasks.create(titleLine, { ...(act.meta || {}), status: st });
          }
          log(`AI agent added ${items.length} task(s) to ${st}`);
          showUserNotice(
            items.length === 1
              ? `Task added to ${st.replace(/_/g, ' ')}: "${items[0]}"`
              : `Added ${items.length} tasks to ${st.replace(/_/g, ' ')}.`
          );
          return true;
        }
        return false;
      }
      case 'move_workspace_task': {
        const nextSt = ['backlog', 'todo', 'in_progress', 'in_review', 'done'].includes(act.status || act.meta?.status)
          ? (act.status || act.meta?.status)
          : 'in_progress';
        if (window.briefreadWorkspaceTasks?.move) {
          void window.briefreadWorkspaceTasks.move(act.target_id || act.value, nextSt).then((moved) => {
            showUserNotice(moved ? `Moved "${moved.title}" to ${nextSt.replace(/_/g, ' ')}.` : `Task "${act.target_id || act.value}" was not found.`);
          });
          return true;
        }
        return false;
      }
      case 'delete_workspace_task': {
        if (window.briefreadWorkspaceTasks?.remove) {
          void window.briefreadWorkspaceTasks.remove(act.target_id || act.value).then((removed) => {
            showUserNotice(removed ? `Removed task "${removed.title}".` : `Task "${act.target_id || act.value}" was not found.`);
          });
          return true;
        }
        return false;
      }
      case 'prepare_calendar_event': {
        const titleVal = act.value || (b ? `${generateSmartBriefTitle(b)} Review` : 'Scope Review');
        if (window.briefreadCalendarAgent?.scheduleEvent) {
          void window.briefreadCalendarAgent.scheduleEvent({
            title: titleVal,
            date: act.date || act.meta?.date || '',
            time: act.time || act.meta?.time || '',
            agenda: act.summary || '',
          }).then((res) => {
            if (res?.created) showUserNotice(`Added "${titleVal}" to Google Calendar.`);
            else showUserNotice(`Calendar event ready to review: "${titleVal}"`);
          });
          return true;
        }
        const dlg = $('calendarPrepDialog');
        const tInp = $('calTitle');
        if (tInp) tInp.value = titleVal;
        if (dlg && typeof dlg.showModal === 'function') {
          dlg.showModal();
        } else if (typeof go === 'function') {
          go('calendar');
        }
        return true;
      }
      case 'draft_client_message': {
        const validChannels = ['whatsapp', 'email', 'instagram', 'telegram'];
        const rawVal = String(act.value || '').trim();
        const isChannelOnly = validChannels.includes(rawVal.toLowerCase());
        const channel = validChannels.includes(String(act.target_id || '').toLowerCase())
          ? String(act.target_id).toLowerCase()
          : (isChannelOnly ? rawVal.toLowerCase() : 'whatsapp');
        if (typeof clientTools === 'function') {
          const c = clientTools();
          c.channel = channel;
          c.draft = isChannelOnly
            ? (typeof renderClientDraft === 'function' ? renderClientDraft(c) : c.draft)
            : rawVal;
          const draftEl = document.getElementById('clientDraftBox');
          if (draftEl) draftEl.value = c.draft;
        }
        if (state.page === 'studio' && window.briefreadStudioPreview?.openTab) {
          window.briefreadStudioPreview.openTab('plugins');
        } else if (typeof go === 'function') {
          go('workspace-clients');
        }
        showUserNotice(`Prepared ${channel} client message in Plugins (review before sending — never auto-sent).`);
        return true;
      }
      case 'switch_theme': {
        if (window.briefreadTheme?.set) {
          window.briefreadTheme.set(act.value, true);
          toast(`Switched theme to ${act.value}.`);
          return true;
        }
        return false;
      }
      default:
        return false;
    }
  }

  function parseLocalCommand(message, brief, p) {
    const low = message.toLowerCase();
    const mk = (action, label, summary, value, reqPerm, extra = {}) => ({
      id: 'loc_' + Date.now().toString(36).slice(-4) + '_' + Math.random().toString(36).slice(2, 5),
      action,
      label,
      summary,
      value,
      requires_permission: Boolean(reqPerm),
      ...extra,
    });
    const out = [];
    if (/\bapprove\b.*\b(all|verified|requirements|items)\b/i.test(low)) {
      out.push(mk('approve_requirement', 'Approve All Verified Requirements', 'Approve every source-verified requirement in the Review tab.', 'all_verified', p.require_approval, { target_id: 'all_verified' }));
    } else {
      const m = message.match(/\b(?:approve|confirm|accept)\s+(?:requirement\s+)?([EC]\d+)\b/i);
      if (m?.[1]) out.push(mk('approve_requirement', `Approve Requirement ${m[1].toUpperCase()}`, `Mark ${m[1].toUpperCase()} as human-approved.`, m[1].toUpperCase(), p.require_approval, { target_id: m[1].toUpperCase() }));
    }
    const rj = message.match(/\b(?:reject|decline|unapprove|flag)\s+(?:requirement\s+)?([EC]\d+)\b/i);
    if (rj?.[1]) out.push(mk('reject_requirement', `Reject Requirement ${rj[1].toUpperCase()}`, `Flag ${rj[1].toUpperCase()} as rejected / needs clarification.`, rj[1].toUpperCase(), p.require_approval, { target_id: rj[1].toUpperCase() }));
    const rs = message.match(/\b(?:restore|reopen|bring back|undismiss)\s+([ECUMDQ]\d+)\b/i);
    if (rs?.[1]) out.push(mk('restore_requirement', `Restore ${rs[1].toUpperCase()}`, `Restore ${rs[1].toUpperCase()} to active review.`, rs[1].toUpperCase(), p.require_approval, { target_id: rs[1].toUpperCase() }));
    const bm = message.match(/\b(?:set|change|update|budget)\b[^0-9$₹€£]{0,20}((?:[$₹€£]\s*|USD\s*|INR\s*|EUR\s*)?\d[\d,.]*(?:\s*(?:k|usd|inr|eur|gbp))?)/i);
    if (bm && /\bbudget|price|cost\b/i.test(message)) out.push(mk('set_decision', 'Update Budget Decision', `Set budget to ${bm[1].trim()}.`, bm[1].trim(), p.require_approval));
    const em = message.match(/\b(?:add|include|note)\s+(?:an?\s+)?exclusion(?:\s*[:\-]\s*|\s+for\s+|\s+that\s+)(.+)/i) || message.match(/\bexclude\s+(.+)/i);
    if (em?.[1]) out.push(mk('add_exclusion', 'Add Scope Exclusion', `Add "${em[1].trim().replace(/[.]+$/, '')}" to Exclusions.`, em[1].trim().replace(/[.]+$/, ''), p.require_approval));
    const tm = message.match(/\b(?:rename|set|change|update)\s+(?:the\s+)?(?:project|brief)?\s*title\s*(?:to|:|=)\s*(.+)/i) || message.match(/\brename\s+(?:this\s+)?(?:project|brief)\s+to\s+(.+)/i);
    if (tm?.[1]) out.push(mk('update_title', 'Update Project Title', `Rename active brief to "${tm[1].trim()}".`, tm[1].trim(), p.require_approval));
    const tabMap = [
      [/\b(?:preview|review)\s+tab\b|\bopen\s+(?:preview|review)\b|\bswitch\s+to\s+(?:preview|review)\b/i, 'preview', 'Preview & Review'],
      [/\b(?:planner|pre-?start)\s+tab\b|\bopen\s+(?:the\s+)?(?:pre-?start\s+)?planner\b|\bswitch\s+to\s+planner\b/i, 'planner', 'Pre-Start Planner'],
      [/\b(?:prompt)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?prompt\b/i, 'prompt', 'Prompt'],
      [/\b(?:questionnaire|questions)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?(?:questionnaire|client questions)\b/i, 'questionnaire', 'Questionnaire'],
      [/\b(?:readme|ai\s+readme)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?(?:ai\s+)?readme\b/i, 'readme', 'AI README'],
      [/\b(?:code|zip|files)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?(?:code\s*\/?\s*zip|code|files|zip|export)\b/i, 'code', 'Code / ZIP'],
      [/\b(?:plugins?|clients?)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?plugins\b/i, 'plugins', 'Plugins'],
    ];
    for (const [re, tab, lbl] of tabMap) {
      if (re.test(message)) { out.push(mk('switch_studio_tab', `Open ${lbl} Tab`, `Switched output view to ${lbl}.`, tab, false)); break; }
    }
    const pageMap = [
      [/\b(?:open|go to|switch to)\s+(?:the\s+)?(?:home|dashboard)\b/i, 'dashboard', 'Home'],
      [/\b(?:open|go to|switch to)\s+(?:my\s+|saved\s+)?(?:projects|briefs)\b/i, 'saved', 'Projects'],
      [/\b(?:open|go to|switch to)\s+(?:the\s+)?tasks?(?:\s+board|\s+page)?\b/i, 'tasks', 'Tasks'],
      [/\b(?:open|go to|switch to)\s+(?:the\s+)?templates?\b|\bsample gallery\b/i, 'samples', 'Templates'],
      [/\b(?:open|go to|switch to)\s+(?:clients(?:\s*&\s*messages)?)\b/i, 'workspace-clients', 'Clients & Messages'],
      [/\b(?:open|go to|switch to)\s+freelance(?:\s+workspace|\s+toolkit)?\b/i, 'freelance', 'Freelance Workspace'],
      [/\b(?:open|go to|switch to)\s+(?:google\s+)?calendar\b/i, 'calendar', 'Calendar'],
      [/\b(?:open|go to|switch to)\s+(?:connect\s+)?mcp\b/i, 'mcp', 'Connect MCP'],
      [/\b(?:open|go to|switch to)\s+(?:workspace\s+)?settings\b/i, 'settings', 'Settings'],
      [/\b(?:open|go to|switch to)\s+permissions?\b/i, 'permissions', 'Permissions'],
    ];
    for (const [re, pg, lbl] of pageMap) {
      if (re.test(message)) { out.push(mk('navigate_page', `Open ${lbl}`, `Opened ${lbl}.`, pg, false)); break; }
    }
    const statusExtract = (txt) => {
      const l = String(txt || '').toLowerCase();
      if (/\bbacklog\b/.test(l)) return 'backlog';
      if (/\bin[\s_-]*review\b/.test(l)) return 'in_review';
      if (/\bin[\s_-]*progress\b/.test(l)) return 'in_progress';
      if (/\bdone\b|\bcompleted?\b/.test(l)) return 'done';
      return 'todo';
    };
    const mv = message.match(/\b(?:move|set|mark)\s+(?:task\s+)?["']?(.+?)["']?\s+(?:to|as)\s+(backlog|to\s*do|in\s*progress|in\s*review|done|completed?)\b/i);
    if (mv?.[1] && mv?.[2]) {
      const nextSt = statusExtract(mv[2]);
      out.push(mk('move_workspace_task', `Move Task to ${nextSt.replace(/_/g, ' ')}`, `Move "${mv[1].trim()}" to ${nextSt.replace(/_/g, ' ')}.`, mv[1].trim(), false, { target_id: mv[1].trim(), status: nextSt }));
    }
    const tsk = message.match(/\b(?:create|add|save)\s+(?:a\s+)?(?:workspace\s+|kanban\s+|board\s+)?task\s*(?:to\s+(?:backlog|to\s*do|in\s*progress|in\s*review|done)\s*)?(?::|-|called|named)?\s*(.+)/i);
    if (tsk?.[1]) {
      let cleanTask = tsk[1].trim().replace(/\s+(?:to|in|into)\s+(?:my\s+)?(?:backlog|to\s*do|in\s*progress|in\s*review|done)\s*$/i, '').trim();
      const targetSt = statusExtract(message);
      if (cleanTask) out.push(mk('add_workspace_task', `Add Task to ${targetSt.replace(/_/g, ' ')}`, `Save "${cleanTask}" in ${targetSt.replace(/_/g, ' ')}.`, cleanTask, p.require_approval, { status: targetSt, meta: { status: targetSt, priority: 'medium' } }));
    }
    const cal = message.match(/\b(?:add|create|schedule|book)\s+(?:a\s+)?(?:google\s+)?calendar\s+(?:event|meeting|call|reminder)\s*(?:for|called|named|:)?\s*(.+)/i);
    if (cal?.[1]) {
      const dtM = cal[1].match(/\b(\d{4}-\d{2}-\d{2})\b/);
      const tmM = cal[1].match(/\b(\d{1,2}:\d{2})\b/);
      const cleanCal = cal[1].replace(/\b(?:on|at|for)\s+\d{4}-\d{2}-\d{2}\b/gi, '').replace(/\b(?:at)\s+\d{1,2}:\d{2}\b/gi, '').trim();
      out.push(mk('prepare_calendar_event', 'Add Google Calendar Event', `Schedule "${cleanCal || 'Scope Review'}" in Google Calendar.`, cleanCal || 'Scope Review', p.require_approval, { ...(dtM?.[1] ? { date: dtM[1] } : {}), ...(tmM?.[1] ? { time: tmM[1] } : {}) }));
    }
    const th = message.match(/\b(?:switch|change|set)\s+(?:the\s+)?theme\s+(?:to\s+)?(atelier|light|obsidian|dark|midnight)\b/i);
    if (th?.[1]) {
      const m = th[1].toLowerCase() === 'light' ? 'atelier' : th[1].toLowerCase() === 'dark' ? 'obsidian' : th[1].toLowerCase();
      out.push(mk('switch_theme', `Switch Theme to ${m}`, `Applied ${m} theme.`, m, false));
    }
    if (/\b(?:enable|turn on|open|enter|disable|turn off|exit)\s+edit\s+mode\b/i.test(low)) {
      const off = /\b(?:disable|turn off|exit)\b/i.test(low);
      out.push(mk('toggle_edit_mode', off ? 'Exit Edit Mode' : 'Enable Preview Edit Mode', off ? 'Returned Preview to read mode.' : 'Enabled inline edit mode in Preview.', off ? 'off' : 'on', false));
    }
    if (/\b(?:copy|export|download)\s+(?:the\s+)?(prompt|questionnaire|ai\s+readme|readme|zip)\b/i.test(low)) {
      const w = /\bzip\b/i.test(low) ? 'zip' : /\breadme\b/i.test(low) ? 'readme' : /\bquestionnaire\b/i.test(low) ? 'questionnaire' : 'prompt';
      out.push(mk('copy_output', w === 'zip' ? 'Download ZIP' : `Copy ${w.toUpperCase()}`, w === 'zip' ? 'Downloaded project ZIP.' : `Copied ${w} to clipboard.`, w, false));
    }
    return { proposed_actions: out, reply: out.length ? (out.every((x) => !x.requires_permission) ? `Done — ${out.map((x) => x.summary).join(' ')}` : `I prepared ${out.length} update(s). Review and approve below.`) : '' };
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
    getPendingAction: (id) => {
      if (pendingActions.has(id)) return pendingActions.get(id);
      if (typeof studioMessages !== 'undefined') {
        const hit = studioMessages.find((m) => m.actionId === id && m.actionData);
        if (hit?.actionData) {
          pendingActions.set(id, hit.actionData);
          return hit.actionData;
        }
      }
      return undefined;
    },
    getPendingCount: () => pendingActions.size,
    stageProposedActions(rawList) {
      const list = Array.isArray(rawList) ? rawList : [rawList];
      let staged = 0;
      for (const raw of list) {
        if (!raw || !raw.action || !raw.value) continue;
        const immediate = raw.requires_permission === false;
        const act = {
          id: raw.id || ('ai_act_' + Date.now().toString(36).slice(-4) + '_' + Math.random().toString(36).slice(2, 5)),
          action: raw.action,
          label: String(raw.label || 'Workspace action').slice(0, 120),
          summary: String(raw.summary || raw.value).slice(0, 320),
          ...(raw.target_id ? { target_id: String(raw.target_id).slice(0, 120) } : {}),
          ...(raw.status ? { status: String(raw.status) } : {}),
          ...(raw.date ? { date: String(raw.date) } : {}),
          ...(raw.time ? { time: String(raw.time) } : {}),
          ...(raw.meta ? { meta: raw.meta } : {}),
          value: String(raw.value).slice(0, 4000),
          requires_permission: immediate ? false : true,
        };
        if (immediate && !act.requires_permission) {
          applySingleMutation(act);
          continue;
        }
        if (!perms.allow_plan_edit) {
          studioMessages.push({
            role: 'assistant',
            kind: 'note',
            text: `I could stage **${act.label}** (${act.summary}), but chat plan edits are currently turned off in Permissions.`,
          });
          continue;
        }
        pendingActions.set(act.id, act);
        saveStoredPending();
        studioMessages.push({
          role: 'assistant',
          kind: 'proposal',
          text: `**${act.label}** — ${act.summary}`,
          actionId: act.id,
          actionData: act,
        });
        staged += 1;
      }
      if (staged > 0) paintStudioMessages();
      return staged > 0;
    },
    stageProposedAction(raw) {
      return this.stageProposedActions([raw]);
    },
    async approveAllPending() {
      const entries = [...pendingActions.entries()];
      if (!entries.length) return;
      let count = 0;
      for (const [id, act] of entries) {
        if (act.action === 'fetch_client_inbox') {
          pendingActions.delete(id);
          await fetchClientInboxWithPermission();
          count += 1;
        } else if (applySingleMutation(act)) {
          pendingActions.delete(id);
          count += 1;
        }
      }
      saveStoredPending();
      if (count > 0) {
        studioMessages.push({ role: 'assistant', kind: 'applied', text: `All set — applied ${count} approved change(s). Preview and workspace are updated.` });
        paintStudioMessages();
        showUserNotice(`Applied ${count} change(s).`);
      }
    },
    async approveAction(id) {
      const act = this.getPendingAction(id);
      if (!act) {
        if (typeof studioMessages !== 'undefined') {
          const msg = studioMessages.find((m) => m.actionId === id);
          if (msg) { delete msg.actionId; paintStudioMessages(); }
        }
        showUserNotice('That proposal already expired — send the command again if still needed.');
        return;
      }
      if (act.action === 'fetch_client_inbox') {
        pendingActions.delete(id);
        saveStoredPending();
        await fetchClientInboxWithPermission();
        return;
      }
      if (applySingleMutation(act)) {
        pendingActions.delete(id);
        saveStoredPending();
        studioMessages.push({ role: 'assistant', kind: 'applied', text: `Done — applied **${act.label}**. Everything is updated.` });
        paintStudioMessages();
        showUserNotice('Applied: ' + act.label);
      } else {
        paintStudioMessages();
      }
    },
    rejectAction(id) {
      const act = this.getPendingAction(id);
      pendingActions.delete(id);
      saveStoredPending();
      if (act) {
        studioMessages.push({ role: 'assistant', text: `No problem, skipped **${act.label}**. Nothing changed.` });
      } else if (typeof studioMessages !== 'undefined') {
        const msg = studioMessages.find((m) => m.actionId === id);
        if (msg) delete msg.actionId;
      }
      paintStudioMessages();
    },
    async grantAndFetchInbox() {
      perms.allow_client_fetch = true;
      savePerms(perms);
      toast('Client inbox permission granted.');
      await fetchClientInboxWithPermission();
    },
    async handleChatMessage(text) {
      const trimmed = String(text || '').trim().replace(/^\/+/, '');
      if (!trimmed) return false;
      const isCommand = /\b(approve|confirm|accept|reject|decline|unapprove|flag|restore|reopen|undismiss|edit|rename|add|create|set|change|update|exclude|mark|check|uncheck|complete|finish|dismiss|remove|delete|switch|choose|pick|open|go to|show|copy|export|download|enable|disable|turn on|turn off|enter|exit|draft|schedule|prepare|fetch|get|read|pull|sync|undo|revert|theme)\b/i.test(trimmed);
      if (!isCommand) return false;

      let res = null;
      try {
        res = await post('/api/chat/command', {
          message: trimmed,
          brief: state.brief ? normalizeBriefForApi(state.brief) : null,
          permissions: {
            allow_plan_edit: perms.allow_plan_edit,
            require_approval: perms.require_approval,
            allow_client_fetch: perms.allow_client_fetch,
          },
        });
      } catch {
        res = parseLocalCommand(trimmed, state.brief, perms);
      }

      if (res?.requires_permission === 'allow_client_fetch') {
        studioMessages.push({ role: 'assistant', text: res.reply, permPrompt: 'allow_client_fetch' });
        paintStudioMessages();
        return true;
      }
      if (!Array.isArray(res?.proposed_actions) || !res.proposed_actions.length) {
        const localFallback = parseLocalCommand(trimmed, state.brief, perms);
        if (localFallback.proposed_actions.length) res = localFallback;
      }
      const actions = Array.isArray(res?.proposed_actions) ? res.proposed_actions : [];
      if (!actions.length) return false;

      if (res.requires_permission === 'allow_plan_edit') {
        studioMessages.push({ role: 'assistant', kind: 'note', text: res.reply });
        paintStudioMessages();
        return true;
      }

      const appliedAuto = [];
      let stagedCount = 0;
      for (const act of actions) {
        if (act.action === 'fetch_client_inbox') {
          await fetchClientInboxWithPermission();
          continue;
        }
        const safeAuto = !act.requires_permission || (perms.allow_plan_edit && !perms.require_approval);
        if (safeAuto) {
          if (applySingleMutation(act)) appliedAuto.push(act.summary || act.label);
        } else if (perms.allow_plan_edit) {
          pendingActions.set(act.id, act);
          studioMessages.push({ role: 'assistant', kind: 'proposal', text: `**${act.label}** — ${act.summary}`, actionId: act.id });
          stagedCount += 1;
        }
      }
      if (appliedAuto.length) {
        studioMessages.push({ role: 'assistant', kind: 'applied', text: res.reply || `Done — ${appliedAuto.join(' ')}` });
      } else if (stagedCount > 0 && res.reply) {
        toast(`${stagedCount} change(s) ready to approve in chat.`);
      }
      paintStudioMessages();
      return appliedAuto.length > 0 || stagedCount > 0;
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
    if (btn.dataset.chatApproveAll) await window.briefreadChatAgent.approveAllPending();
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
