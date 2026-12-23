/* Native zero-iframe Split Studio tabbed canvas: Preview (+ flowchart), Prompt, Questionnaire, AI README, Code/ZIP editor, Plugins, Live Edit mode, Share & Report dialogs. */
(function () {
  const DEFAULT_FLOWCHART = [
    { id: 'req', title: 'Request', sub: 'Raw client input' },
    { id: 'ev', title: 'Evidence', sub: 'Source-linked items' },
    { id: 'dec', title: 'Decisions', sub: 'Gaps & signals' },
    { id: 'task', title: 'Plan & DoD', sub: 'Option A / B tasks' },
    { id: 'out', title: 'Handoff', sub: 'Prompt & ZIP pack' },
  ];

  const spState = {
    tab: 'preview', // preview | prompt | questionnaire | readme | code | plugins
    editMode: false,
    qFormat: 'short_message',
    activeFile: 'README.md',
    customTitle: '',
    customSummary: '',
    flowchart: DEFAULT_FLOWCHART.map((n) => ({ ...n })),
    customPrompt: null,
    customQuestionnaire: null,
    customReadme: null,
    fileOverrides: {},
    editSnapshot: null,
    mobileView: false,
    includeSourceShare: false,
  };

  function getBriefTitle(b) {
    if (spState.customTitle.trim()) return spState.customTitle.trim();
    if (typeof generateSmartBriefTitle === 'function') return generateSmartBriefTitle(b);
    return `${title(b?.decision_gate?.project_type || 'project')} brief`;
  }

  function getBriefSummary(b) {
    if (spState.customSummary.trim()) return spState.customSummary.trim();
    if (state.routeDecision?.reason) return state.routeDecision.reason;
    return 'Source-linked project brief prepared for human review before committing scope, timeline, or cost.';
  }

  function ensureBlueprint(b) {
    if (!b) return null;
    if (!state.blueprint && typeof buildInstantBlueprint === 'function') {
      state.blueprint = buildInstantBlueprint(b);
    }
    return state.blueprint;
  }

  function getAllZipFiles(b) {
    if (!b) return [];
    const base = [];
    const seen = new Set();
    const bp = ensureBlueprint(b);
    const bpFiles = (bp?.sections || []).map((s) => ({
      name: s.filename || `${String(s.title || 'section').replace(/\s+/g, '_').toUpperCase()}.md`,
      content: s.content || '',
      group: 'IDE Blueprint',
    }));
    for (const f of bpFiles) {
      if (!seen.has(f.name)) {
        seen.add(f.name);
        base.push(f);
      }
    }
    const core = typeof handoffFiles === 'function' ? handoffFiles(b, false) : [];
    for (const f of core) {
      if (!seen.has(f.name)) {
        seen.add(f.name);
        base.push({ name: f.name, content: f.content, group: 'Handoff Pack' });
      }
    }
    return base.map((f) => ({
      ...f,
      content: Object.prototype.hasOwnProperty.call(spState.fileOverrides, f.name)
        ? spState.fileOverrides[f.name]
        : f.name === 'README.md' && spState.customReadme !== null
          ? spState.customReadme
          : f.content,
      modified: Object.prototype.hasOwnProperty.call(spState.fileOverrides, f.name) || (f.name === 'README.md' && spState.customReadme !== null),
    }));
  }

  function getPromptContent(b) {
    if (spState.customPrompt !== null) return spState.customPrompt;
    return typeof buildProjectPromptText === 'function' ? buildProjectPromptText(b) : '';
  }

  function getQuestionnaireContent(b) {
    if (spState.customQuestionnaire !== null) return spState.customQuestionnaire;
    return typeof buildQuestionnaireText === 'function' ? buildQuestionnaireText(b, spState.qFormat) : '';
  }

  function getReadmeContent(b) {
    if (spState.customReadme !== null) return spState.customReadme;
    return typeof agentReadme === 'function' ? agentReadme(b) : '';
  }

  function flowchartCounts(b) {
    if (!b) return ['0', '0', '0', '0', '0'];
    const conf = active(b.confirmed_items);
    const openDec = active(b.missing_decisions).filter((m) => !(m.resolved_value || '').trim()).length;
    const dod = active(b.definition_of_done).length;
    const files = getAllZipFiles(b).length;
    return [
      `${(b.original_request || '').trim().split(/\s+/).filter(Boolean).length}w`,
      `${conf.length} req`,
      `${openDec} open`,
      `${dod} DoD`,
      `${files} files`,
    ];
  }

  function renderFlowchart(b, editing) {
    const counts = flowchartCounts(b);
    return `<div class="sp-flow" role="region" aria-label="Project workflow flowchart">
      ${spState.flowchart.map((node, i) => `
        <div class="sp-flow-node">
          <div class="sp-flow-top"><span class="sp-flow-idx">0${i + 1}</span><span class="sp-flow-stat">${esc(counts[i] || '')}</span></div>
          ${editing
            ? `<input type="text" class="sp-inline-input" data-sp-flow-title="${i}" value="${esc(node.title)}" aria-label="Stage ${i + 1} title">
               <input type="text" class="sp-inline-input small" data-sp-flow-sub="${i}" value="${esc(node.sub)}" aria-label="Stage ${i + 1} subtitle">`
            : `<strong>${esc(node.title)}</strong><small>${esc(node.sub)}</small>`}
        </div>
        ${i < spState.flowchart.length - 1 ? `<span class="sp-flow-arrow" aria-hidden="true">${STUDIO_SVGS.arrowRight}</span>` : ''}
      `).join('')}
    </div>`;
  }

  function renderLineNumberedCode(text) {
    const lines = String(text || '').split('\n');
    return `<div class="sp-code-scroll" role="region" aria-label="File source code"><table class="sp-code-table"><tbody>${lines.map((line, i) => `<tr><td class="sp-ln">${i + 1}</td><td class="sp-lc">${esc(line || ' ')}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function renderEmptyState() {
    return `<div class="sp-empty">
      <h3>No brief loaded yet</h3>
      <p>Paste a client request in the chat on the left, or load a starter sample to preview requirements, flowchart, prompt, questionnaire, AI README, and ZIP files.</p>
      <div class="row" style="justify-content:center;gap:8px">
        <button type="button" class="primary" data-sp-action="loadSample">Load sample brief</button>
        <button type="button" class="secondary" data-xaction="back">Open New brief</button>
      </div>
    </div>`;
  }

  function renderPreviewTab(b) {
    if (!b) return renderEmptyState();
    const editing = spState.editMode;
    const confirmed = active(b.confirmed_items);
    const approved = confirmed.filter((x) => x.human_approved).length;
    const unclear = active(b.unclear_items);
    const missing = active(b.missing_decisions);
    const openMissing = missing.filter((m) => !(m.resolved_value || '').trim()).length;
    const questions = active(b.client_questions);
    const excl = typeof getEffectiveExclusions === 'function' ? getEffectiveExclusions(b).filter((x) => !x.dismissed) : [];
    const risks = active(b.risk_alerts);
    const isOffline = b.provider_metadata?.provider === 'local';

    return `<div class="sp-doc">
      <div class="sp-doc-head">
        <div class="grow stack" style="gap:6px">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <span class="sp-eyebrow">${esc(b.request_id || 'DRAFT')}</span>
            ${state.routeDecision?.route && typeof friendlyRouteLabel === 'function' ? tag(friendlyRouteLabel(state.routeDecision.route), false) : ''}
            ${tag(isOffline ? 'Offline fallback' : 'Source-linked', isOffline)}
            ${editing ? tag('Editing live — click Done to sync agent', true) : ''}
          </div>
          ${editing
            ? `<input type="text" class="sp-inline-h1" data-sp-meta="customTitle" value="${esc(getBriefTitle(b))}" aria-label="Project title">
               <textarea class="sp-inline-textarea" rows="2" data-sp-meta="customSummary" aria-label="Project summary">${esc(getBriefSummary(b))}</textarea>`
            : `<h2>${esc(getBriefTitle(b))}</h2><p class="sp-muted">${esc(getBriefSummary(b))}</p>`}
        </div>
      </div>

      <div class="sp-kpi-row">
        <div class="sp-kpi"><b>${confirmed.length}</b><small>Requirements</small></div>
        <div class="sp-kpi"><b>${approved}</b><small>Approved</small></div>
        <div class="sp-kpi"><b>${openMissing}</b><small>Open decisions</small></div>
        <div class="sp-kpi"><b>${excl.length}</b><small>Exclusions</small></div>
      </div>

      <section class="sp-section">
        <div class="sp-sec-head"><h3>Project Flowchart</h3><small>${editing ? 'Edit stage labels directly' : 'Live stage counts from active brief'}</small></div>
        ${renderFlowchart(b, editing)}
      </section>

      <section class="sp-section">
        <div class="sp-sec-head"><h3>Requirements & Source Evidence (${confirmed.length})</h3><small>${approved} human-approved</small></div>
        <div class="sp-list">
          ${confirmed.length ? confirmed.map((item) => `
            <article class="sp-item">
              <div class="row" style="gap:6px;margin-bottom:4px">
                ${tag(item.category || 'Requirement')}
                <span class="sp-id">${esc(item.id)}</span>
                <button type="button" class="sp-ask-btn" data-sp-ask-line="${esc(item.source_quote || item.detail)}" data-sp-ask-id="${esc(item.id)}" title="Ask AI about this line">Ask AI</button>
                <button type="button" class="sp-chip-btn ${item.human_approved ? 'on' : ''}" data-sp-toggle-approve="${esc(item.id)}">${item.human_approved ? 'Approved' : 'Approve'}</button>
              </div>
              ${editing
                ? `<input type="text" class="sp-inline-input" data-sp-req-detail="${esc(item.id)}" value="${esc(item.detail)}" aria-label="Requirement ${esc(item.id)}">`
                : `<p class="sp-item-main">${esc(item.detail)}</p>`}
              ${item.source_quote ? `<blockquote class="sp-quote">“${esc(item.source_quote)}”</blockquote>` : ''}
            </article>`).join('') : '<p class="sp-muted">No confirmed requirements extracted yet.</p>'}
        </div>
      </section>

      <div class="sp-two-col">
        <section class="sp-section">
          <div class="sp-sec-head"><h3>Open Decisions (${missing.length})</h3></div>
          <div class="sp-list">
            ${missing.length ? missing.map((m) => `
              <div class="sp-item compact">
                <strong>${esc(m.field)}</strong>
                ${editing
                  ? `<input type="text" class="sp-inline-input small" data-sp-dec-val="${esc(m.id)}" value="${esc(m.resolved_value || '')}" placeholder="To be confirmed" aria-label="Decision ${esc(m.field)}">`
                  : `<span class="sp-dec-val ${m.resolved_value ? 'ok' : ''}">${esc(m.resolved_value || 'To be confirmed')}</span>`}
              </div>`).join('') : '<p class="sp-muted">No missing decisions.</p>'}
          </div>
        </section>

        <section class="sp-section">
          <div class="sp-sec-head"><h3>Client Questions (${questions.length})</h3><button type="button" class="sp-link-btn" data-sp-tab="questionnaire">Open all</button></div>
          <div class="sp-list">
            ${questions.length ? questions.map((q) => `
              <div class="sp-item compact">
                ${editing
                  ? `<input type="text" class="sp-inline-input small" data-sp-q-text="${esc(q.id)}" value="${esc(q.question)}" aria-label="Question ${esc(q.id)}">`
                  : `<p class="sp-item-main">${esc(q.question)}</p>`}
                <small class="sp-muted">${esc(title(q.priority || 'medium'))} priority</small>
              </div>`).join('') : '<p class="sp-muted">No open questions.</p>'}
          </div>
        </section>
      </div>

      ${unclear.length || risks.length || excl.length ? `<div class="sp-two-col">
        <section class="sp-section">
          <div class="sp-sec-head"><h3>Unclear Terms & Risks</h3></div>
          <div class="sp-list">
            ${unclear.map((u) => `<div class="sp-item compact"><strong>${esc(u.term)}</strong><small class="sp-muted">${esc(u.reason)}</small></div>`).join('')}
            ${risks.map((r) => `<div class="sp-item compact"><strong>${esc(r.title)}</strong><small class="sp-muted">${esc(r.reason)}</small></div>`).join('')}
            ${!unclear.length && !risks.length ? '<p class="sp-muted">No risks or unclear terms flagged.</p>' : ''}
          </div>
        </section>
        <section class="sp-section">
          <div class="sp-sec-head"><h3>Explicit Exclusions (${excl.length})</h3></div>
          <div class="sp-list">
            ${excl.length ? excl.map((ex, i) => `<div class="sp-item compact">${editing
              ? `<input type="text" class="sp-inline-input small" data-sp-excl-item="${esc(ex.id || i)}" value="${esc(ex.item)}" aria-label="Exclusion ${i + 1}">`
              : `<p class="sp-item-main">${esc(ex.item)}</p>`}</div>`).join('') : '<p class="sp-muted">No exclusions listed.</p>'}
          </div>
        </section>
      </div>` : ''}
    </div>`;
  }

  function renderDocTab(b, kind) {
    if (!b) return renderEmptyState();
    const editing = spState.editMode;
    const isPrompt = kind === 'prompt';
    const isQ = kind === 'questionnaire';
    const content = isPrompt ? getPromptContent(b) : isQ ? getQuestionnaireContent(b) : getReadmeContent(b);
    const headingLabel = isPrompt ? 'Project Prompt' : isQ ? 'Client Questionnaire' : 'AI Agent README.md';
    const subLabel = isPrompt
      ? 'Zero-assumption build instructions derived from the active brief.'
      : isQ
        ? 'Ready-to-send client clarification questions (never auto-sent).'
        : 'Standalone agent handoff instructions with quote-linked requirements.';

    return `<div class="sp-doc-pane">
      <div class="sp-doc-pane-head">
        <div>
          <h3>${headingLabel}</h3>
          <p class="sp-muted">${subLabel}</p>
        </div>
        ${isQ ? `<div class="sp-seg" role="tablist" aria-label="Questionnaire format">
          ${[['short_message', 'Short'], ['standard_questionnaire', 'Standard'], ['detailed_intake', 'Detailed']].map(([id, lbl]) => `<button type="button" class="${spState.qFormat === id ? 'active' : ''}" data-sp-qfmt="${id}">${lbl}</button>`).join('')}
        </div>` : ''}
      </div>
      <div class="sp-doc-body">
        ${editing
          ? `<textarea class="sp-editor-area" data-sp-doc-edit="${kind}" aria-label="Edit ${headingLabel}">${esc(content)}</textarea>`
          : `<pre class="sp-markdown-view">${esc(content)}</pre>`}
      </div>
      <div class="sp-bottom-bar">
        <span class="sp-muted">${content.length.toLocaleString()} chars · ${editing ? 'Live editing' : 'Synced with brief'}</span>
        <div class="row" style="gap:8px">
          ${isQ ? '<button type="button" class="secondary" data-sp-tab="plugins">Open in Plugins</button>' : ''}
          ${kind === 'readme' ? '<button type="button" class="secondary" data-sp-action="downloadReadme">Download README.md</button>' : ''}
          <button type="button" class="primary" data-sp-action="${isPrompt ? 'copyPrompt' : isQ ? 'copyQuestionnaire' : 'copyReadme'}">${icon('copy', 15)} ${isPrompt ? 'Copy Prompt' : isQ ? 'Copy All Questionnaire' : 'Copy AI README'}</button>
        </div>
      </div>
    </div>`;
  }

  function renderCodeTab(b) {
    if (!b) return renderEmptyState();
    const files = getAllZipFiles(b);
    if (!files.some((f) => f.name === spState.activeFile)) {
      spState.activeFile = files[0]?.name || 'README.md';
    }
    const activeFile = files.find((f) => f.name === spState.activeFile) || files[0];
    const totalBytes = files.reduce((acc, f) => acc + new Blob([f.content]).size, 0);
    const editing = spState.editMode;

    return `<div class="sp-ide">
      <div class="sp-ide-main">
        <aside class="sp-tree" aria-label="ZIP package files">
          <div class="sp-tree-head"><span>FILES (${files.length})</span><small>${Math.max(1, Math.round(totalBytes / 1024))} KB</small></div>
          <div class="sp-tree-list">
            ${files.map((f) => `<button type="button" class="sp-tree-file ${f.name === activeFile?.name ? 'active' : ''}" data-sp-file="${esc(f.name)}">${icon('file', 13)}<span>${esc(f.name)}</span>${f.modified ? '<i class="sp-mod-dot" title="Edited"></i>' : ''}</button>`).join('')}
          </div>
        </aside>
        <section class="sp-viewer">
          <div class="sp-viewer-head">
            <div class="row" style="gap:8px">
              <strong>${esc(activeFile?.name || '')}</strong>
              <span class="sp-muted">${esc(activeFile?.group || '')} · ${String(activeFile?.content || '').split('\n').length} lines</span>
              ${activeFile?.modified ? tag('Edited', false) : ''}
            </div>
            <div class="row" style="gap:6px">
              <button type="button" class="secondary" data-sp-action="copyActiveFile" style="padding:4px 10px;min-height:28px;font-size:12px">Copy file</button>
              <button type="button" class="secondary" data-sp-action="downloadActiveFile" style="padding:4px 10px;min-height:28px;font-size:12px">Download file</button>
              <button type="button" class="secondary" data-sp-action="enhanceBlueprint" style="padding:4px 10px;min-height:28px;font-size:12px">Enhance with AI</button>
            </div>
          </div>
          ${editing
            ? `<textarea class="sp-editor-area code" data-sp-code-edit="${esc(activeFile?.name || '')}" aria-label="Edit ${esc(activeFile?.name || '')}">${esc(activeFile?.content || '')}</textarea>`
            : renderLineNumberedCode(activeFile?.content || '')}
        </section>
      </div>
      <div class="sp-bottom-bar">
        <span class="sp-muted">${files.length} files included in ZIP · Instant local-first Blueprint</span>
        <div class="row" style="gap:8px">
          <button type="button" class="secondary" data-sp-action="copyAllZipFiles">Copy All Docs</button>
          <button type="button" class="primary" data-sp-action="downloadZip">${icon('download', 15)} Download ZIP</button>
        </div>
      </div>
    </div>`;
  }

  function renderPluginsTab() {
    if (typeof clientPluginsView !== 'function') return renderEmptyState();
    const editing = spState.editMode;
    return `<div class="sp-plugins-wrap">
      ${editing ? `<div class="sp-edit-banner"><strong>Edit mode active</strong> — edit contacts, message format, or draft copy below. Click <b>Preview</b> to return and notify the agent.</div>` : ''}
      <div class="sp-plugins-inner">${clientPluginsView()}</div>
    </div>`;
  }

  function snapshotForDiff(b) {
    return {
      title: getBriefTitle(b),
      summary: getBriefSummary(b),
      flowchart: spState.flowchart.map((n) => `${n.title}|${n.sub}`),
      reqs: active(b?.confirmed_items).map((x) => `${x.id}:${x.detail}`),
      decs: active(b?.missing_decisions).map((x) => `${x.id}:${x.resolved_value || ''}`),
      qs: active(b?.client_questions).map((x) => `${x.id}:${x.question}`),
      promptLen: spState.customPrompt === null ? -1 : spState.customPrompt.length,
      qLen: spState.customQuestionnaire === null ? -1 : spState.customQuestionnaire.length,
      readmeLen: spState.customReadme === null ? -1 : spState.customReadme.length,
      fileKeys: Object.entries(spState.fileOverrides).map(([k, v]) => `${k}:${v.length}`),
    };
  }

  function summarizeDiff(before, after) {
    if (!before || !after) return [];
    const changes = [];
    if (before.title !== after.title) changes.push(`title → "${after.title}"`);
    if (before.summary !== after.summary) changes.push('project summary');
    const flowChanged = after.flowchart.filter((s, i) => s !== before.flowchart[i]).length;
    if (flowChanged) changes.push(`${flowChanged} flowchart stage(s)`);
    const reqChanged = after.reqs.filter((s, i) => s !== before.reqs[i]).length;
    if (reqChanged) changes.push(`${reqChanged} requirement(s)`);
    const decChanged = after.decs.filter((s, i) => s !== before.decs[i]).length;
    if (decChanged) changes.push(`${decChanged} decision(s)`);
    const qChanged = after.qs.filter((s, i) => s !== before.qs[i]).length;
    if (qChanged) changes.push(`${qChanged} client question(s)`);
    if (before.promptLen !== after.promptLen) changes.push('project prompt');
    if (before.qLen !== after.qLen) changes.push('questionnaire copy');
    if (before.readmeLen !== after.readmeLen) changes.push('AI README');
    const fileDiff = JSON.stringify(before.fileKeys) !== JSON.stringify(after.fileKeys);
    if (fileDiff) changes.push('ZIP file source code');
    return changes;
  }

  function paintStudioPane() {
    const root = $('spNativePane');
    if (!root) return;
    root.classList.toggle('mobile-view', spState.mobileView);
    const tab = spState.tab;
    document.querySelectorAll('[data-sp-tab]').forEach((btn) => {
      if (btn.closest('.split-tabs')) {
        btn.classList.toggle('selected', btn.dataset.spTab === tab);
        btn.setAttribute('aria-pressed', String(btn.dataset.spTab === tab));
      }
    });
    const editBtn = $('spEditToggle');
    if (editBtn) {
      editBtn.classList.toggle('active', spState.editMode);
      editBtn.innerHTML = spState.editMode
        ? `${STUDIO_SVGS.eye} Preview`
        : `${icon('file', 15)} Edit`;
    }
    const addr = $('splitPath');
    if (addr) addr.textContent = `/${tab}${spState.editMode ? ' · editing' : ''}`;
    const hdrTitle = $('spHeaderTitle');
    if (hdrTitle) hdrTitle.textContent = state.brief ? getBriefTitle(state.brief) : 'New Session';

    const b = state.brief;
    if (tab === 'preview') root.innerHTML = renderPreviewTab(b);
    else if (tab === 'prompt') root.innerHTML = renderDocTab(b, 'prompt');
    else if (tab === 'questionnaire') root.innerHTML = renderDocTab(b, 'questionnaire');
    else if (tab === 'readme') root.innerHTML = renderDocTab(b, 'readme');
    else if (tab === 'code') root.innerHTML = renderCodeTab(b);
    else if (tab === 'plugins') root.innerHTML = renderPluginsTab();
  }

  function toggleEditMode(force) {
    const next = typeof force === 'boolean' ? force : !spState.editMode;
    if (next === spState.editMode) return;
    if (next) {
      spState.editSnapshot = snapshotForDiff(state.brief);
      spState.editMode = true;
      if (typeof waitingForReview !== 'undefined' && waitingForReview && state.brief) {
        waitingForReview = false;
        if (typeof paintStudioWait === 'function') paintStudioWait();
      }
      paintStudioPane();
      if (spState.tab === 'plugins') {
        setTimeout(() => $('clientDraft')?.focus(), 0);
      }
      splitNotice('Edit mode enabled — click Preview when done.');
    } else {
      const before = spState.editSnapshot;
      spState.editMode = false;
      spState.editSnapshot = null;
      const b = state.brief;
      if (b && typeof buildInstantBlueprint === 'function') {
        state.blueprint = buildInstantBlueprint(b);
      }
      if (typeof deliveryState !== 'undefined') deliveryState.planKey = '';
      if (b && window.briefreadPersistence) window.briefreadPersistence.autoSaveBrief(b, state.demo);
      const after = snapshotForDiff(b);
      const diff = summarizeDiff(before, after);
      paintStudioPane();
      if (diff.length && typeof pushAssistantReply === 'function') {
        log('Edited brief in Split Studio: ' + diff.join(', '));
        pushAssistantReply(
          `Detected your edits (${diff.join(', ')}). Updated Preview, Flowchart, Prompt, Questionnaire, AI README, and all ZIP files to match.`,
          { meta: 'Smart Sync · Local Rules · Ran for 0.1s' }
        );
      }
      splitNotice(diff.length ? 'Saved & synced all tabs.' : 'Returned to preview.');
    }
  }

  function buildHtmlReport(b) {
    const confirmed = active(b.confirmed_items);
    const missing = active(b.missing_decisions);
    const qs = active(b.client_questions);
    const excl = typeof getEffectiveExclusions === 'function' ? getEffectiveExclusions(b).filter((x) => !x.dismissed) : [];
    const counts = flowchartCounts(b);
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(getBriefTitle(b))} — Scope Report</title>
<style>body{font-family:Inter,system-ui,sans-serif;max-width:880px;margin:32px auto;padding:0 20px;color:#111827;line-height:1.55}h1{margin:0 0 6px}h2{margin:28px 0 10px;border-bottom:1px solid #e5e7eb;padding-bottom:6px;font-size:18px}.meta{color:#6b7280;font-size:13px}.flow{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:18px 0}.node{border:1px solid #d1d5db;border-radius:10px;padding:10px;background:#f9fafb}.node strong{display:block;font-size:13px}.node small{color:#6b7280;font-size:12px}.card{border:1px solid #e5e7eb;border-radius:10px;padding:12px;margin:8px 0}.quote{border-left:3px solid #6366f1;padding:6px 10px;margin-top:6px;background:#f8fafc;color:#374151;font-size:13px}</style></head><body>
<h1>${esc(getBriefTitle(b))}</h1><div class="meta">Brief ${esc(b.request_id)} · Generated ${esc(new Date().toLocaleString())} · Human review required before signing</div>
<p>${esc(getBriefSummary(b))}</p>
<div class="flow">${spState.flowchart.map((n, i) => `<div class="node"><strong>0${i + 1} ${esc(n.title)}</strong><small>${esc(n.sub)} · ${esc(counts[i] || '')}</small></div>`).join('')}</div>
<h2>Requirements & Verbatim Quotes (${confirmed.length})</h2>${confirmed.map((x) => `<div class="card"><strong>${esc(x.id)} · ${esc(x.category)}:</strong> ${esc(x.detail)}${x.source_quote ? `<div class="quote">“${esc(x.source_quote)}”</div>` : ''}</div>`).join('') || '<p>None recorded.</p>'}
<h2>Open Decisions (${missing.length})</h2><ul>${missing.map((m) => `<li><strong>${esc(m.field)}:</strong> ${esc(m.resolved_value || 'To be confirmed')}</li>`).join('') || '<li>None</li>'}</ul>
<h2>Client Questions (${qs.length})</h2><ol>${qs.map((q) => `<li>${esc(q.question)} (${esc(q.priority || 'medium')})</li>`).join('') || '<li>None</li>'}</ol>
<h2>Explicit Exclusions (${excl.length})</h2><ul>${excl.map((e) => `<li>${esc(e.item)}</li>`).join('') || '<li>None</li>'}</ul>
</body></html>`;
  }

  function openShareDialog() {
    const dlg = $('spShareDialog');
    if (!dlg) return;
    if (!state.brief) { splitNotice('Analyze a brief first to share.'); return; }
    $('spShareBody').innerHTML = `
      <div class="stack">
        <p class="muted">Share a sanitized brief summary with zero API keys or private credentials.</p>
        <label class="check-line"><input type="checkbox" id="spShareIncludeSrc" ${spState.includeSourceShare ? 'checked' : ''}> Include raw client request text</label>
        <textarea readonly rows="7" style="font-size:12px">${esc(markdown(spState.includeSourceShare))}</textarea>
        <div class="row" style="flex-wrap:wrap;gap:8px">
          <button type="button" class="primary" data-sp-action="copyShareMd">Copy Markdown</button>
          <button type="button" class="secondary" data-sp-action="copyShareLink">Copy Studio Link</button>
          <button type="button" class="secondary" data-sp-action="downloadShareJson">Download JSON</button>
        </div>
      </div>`;
    if (!dlg.open) dlg.showModal();
  }

  function openReportDialog() {
    const dlg = $('spReportDialog');
    if (!dlg) return;
    if (!state.brief) { splitNotice('Analyze a brief first to build a report.'); return; }
    const b = state.brief;
    const confirmed = active(b.confirmed_items);
    const missing = active(b.missing_decisions).filter((m) => !(m.resolved_value || '').trim());
    const qs = active(b.client_questions);
    $('spReportBody').innerHTML = `
      <div class="stack">
        <div class="row"><div class="grow"><h3>${esc(getBriefTitle(b))}</h3><small class="muted">Brief ${esc(b.request_id)} · ${confirmed.length} requirement(s), ${missing.length} open decision(s), ${qs.length} question(s)</small></div></div>
        <div class="sp-report-preview">${renderFlowchart(b, false)}
          <div class="quote" style="margin:8px 0"><strong>Summary:</strong> ${esc(getBriefSummary(b))}</div>
          <div class="quote" style="margin:8px 0"><strong>Open decisions:</strong> ${missing.map((m) => esc(m.field)).join(', ') || 'None'}</div>
        </div>
        <div class="row" style="flex-wrap:wrap;gap:8px">
          <button type="button" class="primary" data-sp-action="downloadReportHtml">${icon('download', 15)} Download HTML Report</button>
          <button type="button" class="secondary" data-sp-action="printReport">Print / Save PDF</button>
          <button type="button" class="secondary" data-sp-action="copyReportMd">Copy Report Markdown</button>
        </div>
      </div>`;
    if (!dlg.open) dlg.showModal();
  }

  window.briefreadStudioPreview = {
    state: spState,
    openTab(tab) {
      spState.tab = tab;
      if (typeof studioProcessing !== 'undefined' && studioProcessing) {
        processingRun++;
        studioProcessing = false;
      }
      waitingForReview = false;
      if (typeof paintStudioWait === 'function') paintStudioWait();
      paintStudioPane();
    },
    resetForNewBrief() {
      spState.customTitle = '';
      spState.customSummary = '';
      spState.customPrompt = null;
      spState.customQuestionnaire = null;
      spState.customReadme = null;
      spState.fileOverrides = {};
      spState.editMode = false;
      spState.activeFile = 'README.md';
    },
    paint: paintStudioPane,
    toggleEdit: toggleEditMode,
    openShare: openShareDialog,
    openReport: openReportDialog,
    getAllZipFiles,
  };

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.spTab) {
      window.briefreadStudioPreview.openTab(btn.dataset.spTab);
      return;
    }
    if (btn.dataset.spQfmt) {
      spState.qFormat = btn.dataset.spQfmt;
      spState.customQuestionnaire = null;
      paintStudioPane();
      return;
    }
    if (btn.dataset.spFile) {
      spState.activeFile = btn.dataset.spFile;
      paintStudioPane();
      return;
    }
    if (btn.dataset.spAskLine) {
      if (typeof window.setStudioQuotedLine === 'function') {
        window.setStudioQuotedLine(btn.dataset.spAskLine, btn.dataset.spAskId || '');
      }
      return;
    }
    if (btn.dataset.spToggleApprove && state.brief) {
      const item = (state.brief.confirmed_items || []).find((x) => x.id === btn.dataset.spToggleApprove);
      if (item && sourceMatches(state.brief, item)) {
        item.human_approved = !item.human_approved;
        log(item.human_approved ? 'Approved ' + item.id : 'Removed approval on ' + item.id);
        paintStudioPane();
      } else {
        splitNotice('Source quote must match original text before approval.');
      }
      return;
    }
    const a = btn.dataset.spAction;
    if (!a) return;
    const b = state.brief;
    if (a === 'loadSample') {
      state.brief = demoBrief();
      state.demo = true;
      state.text = state.brief.original_request;
      window.briefreadStudioPreview.resetForNewBrief();
      studioResultReady = true;
      window.briefreadStudioPreview.openTab('preview');
      if (typeof pushAssistantReply === 'function') {
        pushAssistantReply('Loaded sample E-commerce website brief. All tabs (Preview, Prompt, Questionnaire, AI README, Code/ZIP) are ready.', { meta: 'Local Sample · Instant' });
      }
      return;
    }
    if (a === 'copyPrompt' && b) { await copy(getPromptContent(b)); splitNotice('Prompt copied.'); }
    if (a === 'copyQuestionnaire' && b) { await copy(getQuestionnaireContent(b)); splitNotice('All questionnaire copied.'); }
    if (a === 'copyReadme' && b) { await copy(getReadmeContent(b)); splitNotice('AI README copied.'); }
    if (a === 'downloadReadme' && b) { download('README.md', getReadmeContent(b), 'text/markdown'); splitNotice('README.md downloaded.'); }
    if (a === 'copyActiveFile' && b) {
      const f = getAllZipFiles(b).find((x) => x.name === spState.activeFile);
      if (f) { await copy(f.content); splitNotice(`Copied ${f.name}.`); }
    }
    if (a === 'downloadActiveFile' && b) {
      const f = getAllZipFiles(b).find((x) => x.name === spState.activeFile);
      if (f) { download(f.name, f.content, 'text/plain'); splitNotice(`Downloaded ${f.name}.`); }
    }
    if (a === 'copyAllZipFiles' && b) {
      await copy(getAllZipFiles(b).map((f) => `# ===== ${f.name} =====\n\n${f.content}`).join('\n\n'));
      splitNotice('All ZIP files copied.');
    }
    if (a === 'downloadZip' && b) {
      download('briefread-project-pack.zip', zip(getAllZipFiles(b).map((f) => ({ name: f.name, content: f.content }))));
      splitNotice('Project ZIP downloaded.');
    }
    if (a === 'enhanceBlueprint' && b) {
      btn.disabled = true;
      btn.textContent = 'Enhancing…';
      try {
        const res = await post('/api/ai/generate-prompt', {
          brief: normalizeBriefForApi(b),
          preset: 'multi_file_zip',
          gate_mode: 'allow_open_placeholders',
          stack: {},
          project_title: getBriefTitle(b),
          prefer_ai: true,
        });
        if (Array.isArray(res?.sections) && res.sections.length) {
          state.blueprint = res;
          spState.fileOverrides = {};
          paintStudioPane();
          splitNotice('Blueprint enhanced with live AI.');
        }
      } catch (err) {
        splitNotice(err?.message || 'AI enhancement unavailable — keeping instant blueprint.');
      } finally {
        if (btn.isConnected) { btn.disabled = false; btn.textContent = 'Enhance with AI'; }
      }
    }
    if (a === 'copyShareMd' && b) { await copy(markdown(spState.includeSourceShare)); splitNotice('Shareable Markdown copied.'); }
    if (a === 'copyShareLink') { await copy(location.origin + location.pathname + '#studio'); splitNotice('Studio link copied.'); }
    if (a === 'downloadShareJson' && b) {
      const data = structuredClone(b);
      if (!spState.includeSourceShare) delete data.original_request;
      download('briefread-share.json', JSON.stringify(data, null, 2), 'application/json');
      splitNotice('JSON snapshot downloaded.');
    }
    if (a === 'downloadReportHtml' && b) {
      download('briefread-report.html', buildHtmlReport(b), 'text/html');
      splitNotice('HTML Report downloaded.');
    }
    if (a === 'copyReportMd' && b) { await copy(markdown(false)); splitNotice('Report Markdown copied.'); }
    if (a === 'printReport' && b) {
      const win = window.open('', '_blank', 'width=900,height=700');
      if (win) { win.document.write(buildHtmlReport(b)); win.document.close(); win.print(); }
      else window.print();
    }
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    const b = state.brief;
    if (el.dataset.spMeta) {
      spState[el.dataset.spMeta] = el.value;
      if (el.dataset.spMeta === 'customTitle' && b) {
        b.custom_title = el.value;
        const hdr = $('spHeaderTitle');
        if (hdr) hdr.textContent = el.value.trim() || getBriefTitle(b);
      }
    }
    if (el.dataset.spFlowTitle !== undefined) spState.flowchart[+el.dataset.spFlowTitle].title = el.value;
    if (el.dataset.spFlowSub !== undefined) spState.flowchart[+el.dataset.spFlowSub].sub = el.value;
    if (el.dataset.spReqDetail && b) {
      const item = (b.confirmed_items || []).find((x) => x.id === el.dataset.spReqDetail);
      if (item) { item.detail = el.value; item.human_edited = true; item.human_approved = false; }
    }
    if (el.dataset.spDecVal && b) {
      const m = (b.missing_decisions || []).find((x) => x.id === el.dataset.spDecVal);
      if (m) { m.resolved_value = el.value; m.human_edited = true; }
    }
    if (el.dataset.spQText && b) {
      const q = (b.client_questions || []).find((x) => x.id === el.dataset.spQText);
      if (q) q.question = el.value;
    }
    if (el.dataset.spExclItem && b) {
      if (!Array.isArray(b.exclusions) && typeof getEffectiveExclusions === 'function') b.exclusions = getEffectiveExclusions(b);
      const ex = (b.exclusions || []).find((x, i) => String(x.id || i) === el.dataset.spExclItem);
      if (ex) ex.item = el.value;
    }
    if (el.dataset.spDocEdit) {
      if (el.dataset.spDocEdit === 'prompt') spState.customPrompt = el.value;
      if (el.dataset.spDocEdit === 'questionnaire') spState.customQuestionnaire = el.value;
      if (el.dataset.spDocEdit === 'readme') spState.customReadme = el.value;
    }
    if (el.dataset.spCodeEdit) spState.fileOverrides[el.dataset.spCodeEdit] = el.value;
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'spShareIncludeSrc') {
      spState.includeSourceShare = e.target.checked;
      openShareDialog();
    }
  });
})();
