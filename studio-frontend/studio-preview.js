/* Native zero-iframe Split Studio tabbed canvas powered by BriefReadArtifacts single source of truth.
 * Covers: Preview (full typed editor + flowchart nodes & edges + undo/redo + AI sync diff),
 * Prompt, Questionnaire (all-question copy + edit/add/remove), AI README (safe Markdown preview + edit),
 * Unified IDE File Explorer / Code Editor / ZIP (exact manifest parity), Plugins, Share & Issue Report. */
(function () {
  const spState = {
    tab: 'preview', // preview | prompt | questionnaire | readme | code | plugins
    editMode: false,
    qFormat: 'standard_questionnaire',
    readmeView: 'preview', // preview | raw
    codeView: 'code', // code | preview
    activeFile: 'README.md',
    expandedFolders: { Core: true, docs: true, data: true },
    mobileView: false,
    selectedElementId: '',
    lastEditMeta: null,
    syncBusy: false,
    syncProposal: null,
    shareResult: null,
    shareError: '',
    shareBusy: false,
    shareConfig: {
      visibility: 'private',
      expires_in_hours: 72,
      include_source_request: false,
      sections: ['overview', 'requirements', 'decisions', 'questions'],
    },
    reportBusy: false,
    reportError: '',
    reportResult: null,
    sourceEditOpen: false,
    sourceDraft: '',
    sharedCache: {},
  };

  function art(b) {
    return window.briefreadArtifacts.load(b);
  }

  function getBriefTitle(b) {
    const rec = art(b);
    if (rec.customTitle && rec.customTitle.trim()) return rec.customTitle.trim();
    if (b?.custom_title && String(b.custom_title).trim()) return String(b.custom_title).trim();
    if (typeof generateSmartBriefTitle === 'function') return generateSmartBriefTitle(b);
    return `${title(b?.decision_gate?.project_type || 'project')} brief`;
  }

  function getBriefSummary(b) {
    const rec = art(b);
    if (rec.customSummary && rec.customSummary.trim()) return rec.customSummary.trim();
    return 'Source-linked project brief ready for human review before confirming timeline or budget.';
  }

  function getAllZipFiles(b) {
    if (!b) return [];
    if (!state.blueprint && typeof buildInstantBlueprint === 'function') {
      state.blueprint = buildInstantBlueprint(b);
    }
    return window.briefreadArtifacts.buildUnifiedManifest(b, { includeSource: false });
  }

  function getPromptContent(b) {
    const rec = art(b);
    if (rec.customPrompt !== null) return rec.customPrompt;
    return typeof buildProjectPromptText === 'function' ? buildProjectPromptText(b) : '';
  }

  function getQuestionnaireContent(b, forceAll = false) {
    const rec = art(b);
    if (!forceAll && rec.customQuestionnaire !== null) return rec.customQuestionnaire;
    if (forceAll) return window.briefreadArtifacts.buildAllQuestionnaireText(b);
    return typeof buildQuestionnaireText === 'function'
      ? buildQuestionnaireText(b, spState.qFormat)
      : window.briefreadArtifacts.buildAllQuestionnaireText(b);
  }

  function getReadmeContent(b) {
    const rec = art(b);
    if (rec.customReadme !== null) return rec.customReadme;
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
    const rec = art(b);
    if (!rec.layout.showFlowchart && !editing) return '';
    const counts = flowchartCounts(b);
    const nodes = rec.flowchart;
    const edges = rec.flowchartEdges || [];
    const stageTargets = [
      { type: 'page', target: 'overview' },
      { type: 'page', target: 'evidence' },
      { type: 'page', target: 'decision' },
      { type: 'page', target: 'tasks' },
      { type: 'tab', target: 'code' },
    ];
    return `<div class="sp-flow-wrap">
      <div class="sp-flow" role="region" aria-label="Project workflow pipeline">
        ${nodes.map((node, i) => {
          const dest = stageTargets[i] || { type: 'tab', target: 'preview' };
          const inner = `
            <div class="sp-flow-top"><span class="sp-flow-idx">0${i + 1}</span><span class="sp-flow-stat">${esc(counts[i] || '')}</span></div>
            ${editing
              ? `<input type="text" class="sp-inline-input" data-sp-flow-title="${i}" value="${esc(node.title)}" aria-label="Stage ${i + 1} title">
                 <input type="text" class="sp-inline-input small" data-sp-flow-sub="${i}" value="${esc(node.sub)}" aria-label="Stage ${i + 1} subtitle">`
              : `<strong>${esc(node.title)}</strong><small>${esc(node.sub)}</small>`}`;
          return `${editing
            ? `<div class="sp-flow-node ${spState.selectedElementId === 'node:' + node.id ? 'selected' : ''}" data-sp-select="node:${esc(node.id)}">${inner}</div>`
            : `<button type="button" class="sp-flow-node is-interactive ${spState.selectedElementId === 'node:' + node.id ? 'selected' : ''}" data-sp-flow-dest-type="${dest.type}" data-sp-flow-dest="${dest.target}" title="Open ${esc(node.title)}">${inner}</button>`}
          ${i < nodes.length - 1 ? `<span class="sp-flow-arrow" aria-hidden="true">${STUDIO_SVGS.arrowRight}</span>` : ''}`;
        }).join('')}
      </div>
      ${editing ? `<div class="sp-edge-list" aria-label="Diagram connections">
        ${edges.map((ed, i) => `<div class="sp-edge-row">
              <select class="sp-inline-select" data-sp-edge-from="${i}" aria-label="Connection ${i + 1} source">${nodes.map((n) => `<option value="${esc(n.id)}" ${ed.from === n.id ? 'selected' : ''}>${esc(n.title)}</option>`).join('')}</select>
              <span>→</span>
              <select class="sp-inline-select" data-sp-edge-to="${i}" aria-label="Connection ${i + 1} target">${nodes.map((n) => `<option value="${esc(n.id)}" ${ed.to === n.id ? 'selected' : ''}>${esc(n.title)}</option>`).join('')}</select>
              <input type="text" class="sp-inline-input small" data-sp-edge-label="${i}" value="${esc(ed.label || '')}" placeholder="Edge label" aria-label="Connection ${i + 1} label">
              <button type="button" class="sp-icon-mini" data-sp-del-edge="${i}" aria-label="Remove connection">×</button>
            </div>`).join('')}
        <button type="button" class="sp-link-btn" data-sp-action="addEdge">+ Add connection</button>
      </div>` : ''}
    </div>`;
  }

  function renderEmptyState() {
    return `<div class="sp-empty">
      <h3>No brief loaded yet</h3>
      <p>Paste a client request in the chat on the left, or load a starter sample to preview requirements, flowchart, prompt, questionnaire, AI README, and ZIP files.</p>
      <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
        <button type="button" class="primary" data-sp-action="loadSample">Load sample brief</button>
        <button type="button" class="secondary" data-xaction="back">Return to previous page</button>
      </div>
    </div>`;
  }

  function renderStaleBanner(b, artifactName) {
    const rec = art(b);
    if (!rec.staleArtifacts.includes(artifactName)) return '';
    return `<div class="sp-sync-banner" role="status">
      <span>Preview edits detected since this ${esc(artifactName)} was last synced.</span>
      <div class="row" style="gap:6px">
        <button type="button" class="secondary" data-sp-action="resyncLocal" data-sp-target="${esc(artifactName)}">Refresh from brief</button>
        <button type="button" class="primary" data-sp-action="syncWithAi">Sync with AI</button>
      </div>
    </div>`;
  }

  function renderSourceMessage(b) {
    const source = String(b?.original_request || '');
    const confirmedItems = active(b?.confirmed_items);
    const unclearItems = active(b?.unclear_items);
    const missingCount = active(b?.missing_decisions).filter((item) => !(item.resolved_value || '').trim()).length;
    const approvedCount = confirmedItems.filter((item) => item.human_approved && !item.human_rejected).length;
    const reviewCount = confirmedItems.filter((item) => !item.human_approved && !item.human_rejected).length;
    const ranges = [];
    const addExactRanges = (value, kind, id) => {
      const needle = String(value || '').trim();
      if (!needle || needle.length > source.length) return;
      const haystack = kind === 'unclear' ? source.toLocaleLowerCase() : source;
      const wanted = kind === 'unclear' ? needle.toLocaleLowerCase() : needle;
      let at = 0, count = 0;
      while ((at = haystack.indexOf(wanted, at)) >= 0 && count < 4) {
        ranges.push({ start: at, end: at + needle.length, kind, id });
        at += Math.max(1, needle.length); count++;
      }
    };
    confirmedItems.forEach((item) => {
      addExactRanges(item.detail, 'source-linked', item.id);
      if (!ranges.some((range) => range.kind === 'source-linked' && range.id === item.id)) {
        addExactRanges(item.source_quote, 'source-linked', item.id);
      }
    });
    unclearItems.forEach((item) => addExactRanges(item.term, 'unclear', item.id));
    const evidenceIds = new Set(ranges.filter((range) => range.kind === 'source-linked').map((range) => range.id));
    const evidenceCount = confirmedItems.filter((item) => evidenceIds.has(item.id)).length;
    const boundaries = [...new Set([0, source.length, ...ranges.flatMap(({ start, end }) => [start, end])])].sort((a, b) => a - b);
    const chunks = [];
    for (let i = 0; i < boundaries.length - 1; i++) {
      const start = boundaries[i], end = boundaries[i + 1];
      if (end <= start) continue;
      const matches = ranges.filter((range) => range.start < end && range.end > start);
      const kind = matches.some((range) => range.kind === 'unclear') ? 'unclear' : matches.length ? 'source-linked' : '';
      const text = source.slice(start, end);
      const previous = chunks[chunks.length - 1];
      if (previous?.kind === kind) previous.text += text;
      else chunks.push({ kind, text });
    }
    const sourceHtml = source
      ? chunks.map((chunk) => chunk.kind
        ? `<mark class="sp-source-mark is-${chunk.kind}">${esc(chunk.text)}</mark>`
        : esc(chunk.text)).join('')
      : '<span class="sp-source-empty">No client message has been saved for this brief.</span>';
    const editing = spState.sourceEditOpen;
    return `<section class="sp-source-card" aria-labelledby="spSourceTitle" data-sp-select="source-message">
      <header class="sp-source-head">
        <div><span class="sp-source-kicker">SOURCE</span><h3 id="spSourceTitle">Client message</h3><p>Pasted request · original wording</p></div>
        <div class="sp-source-actions">
          <button type="button" class="secondary sp-sm-btn" data-sp-action="copySourceMessage" ${source ? '' : 'disabled'}>Copy</button>
          <button type="button" class="secondary sp-sm-btn" data-sp-action="${editing ? 'cancelSourceEdit' : 'editSourceMessage'}" ${source ? '' : 'disabled'}>${editing ? 'Cancel edit' : 'Edit message'}</button>
        </div>
      </header>
      <div class="sp-source-summary" role="group" aria-label="Client message review signals">
        <div class="sp-source-signal is-linked"><strong>${evidenceCount}</strong><span>Evidence-linked</span><small>${approvedCount} approved · ${reviewCount} to review</small></div>
        <div class="sp-source-signal is-unclear"><strong>${unclearItems.length}</strong><span>Unclear terms</span></div>
        <div class="sp-source-signal is-missing"><strong>${missingCount}</strong><span>Missing details</span></div>
      </div>
      <div class="sp-source-legend" aria-label="Message highlight legend">
        <span><i class="is-source-linked"></i>Source match · solid underline</span>
        <span><i class="is-unclear"></i>Unclear · dashed underline</span>
        <span><i class="is-missing"></i>Missing · not stated</span>
      </div>
      ${editing ? `<div class="sp-source-editor"><label for="spSourceDraft">Edit the client message before updating this brief</label><textarea id="spSourceDraft" maxlength="20000" rows="9">${esc(spState.sourceDraft)}</textarea><p>Reanalyzing replaces the current draft and refreshes its evidence links. Nothing is sent to the client.</p><button type="button" class="primary sp-sm-btn" data-sp-action="reanalyzeSource">Update brief from message</button></div>` : `<div class="sp-source-body">${sourceHtml}</div><p class="sp-source-note">Solid underlines mark wording linked to a requirement; they do not mean you approved it. The count above separates your approvals from items still to review. Dashed underlines mark unclear terms. Missing details are listed below because they are not present in the message.</p>`}
    </section>`;
  }

  function renderPreviewTab(b) {
    if (!b) return renderEmptyState();
    const rec = art(b);
    const editing = spState.editMode;
    const confirmed = active(b.confirmed_items);
    const approved = confirmed.filter((x) => x.human_approved).length;
    const unclear = active(b.unclear_items);
    const missing = active(b.missing_decisions);
    const openMissing = missing.filter((m) => !(m.resolved_value || '').trim()).length;
    const questions = active(b.client_questions);
    const excl = typeof getEffectiveExclusions === 'function' ? getEffectiveExclusions(b).filter((x) => !x.dismissed) : [];
    const risks = active(b.risk_alerts);
    const comments = Array.isArray(rec.pinnedComments) ? rec.pinnedComments : (rec.pinnedComments = []);
    const layoutClass = `sp-doc density-${esc(rec.layout.density || 'comfortable')} cols-${esc(rec.layout.columns || 'two')}`;

    const changeQueueHtml = editing ? `<section class="sp-comment-queue" aria-label="Preview comments for your coding assistant">
      <div class="sp-sec-head">
        <div>
          <h3>Comments for your coding assistant (${comments.length})</h3>
          <small>Select an item in the preview and describe the change. Copy or download your notes to share them with Codex, Antigravity, or another assistant.</small>
        </div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button type="button" class="secondary sp-sm-btn" data-sp-action="copyAgentQueue" ${comments.length ? '' : 'disabled'}>Copy notes</button>
          <button type="button" class="secondary sp-sm-btn" data-sp-action="downloadAgentQueue" ${comments.length ? '' : 'disabled'}>Download notes</button>
        </div>
      </div>
      <div class="sp-comment-compose">
        <span class="sp-meta-chip">${esc(spState.selectedElementId || 'Whole brief (click an item below to target)')}</span>
        <input type="text" id="spPinCommentInput" class="sp-inline-input grow" placeholder="Write a change note for this element…" aria-label="Pinned review comment">
        <button type="button" class="primary sp-sm-btn" data-sp-action="addPinnedComment">Save comment</button>
      </div>
      ${comments.length ? `<div class="sp-list" style="margin-top:8px">${comments.map((cm) => `
        <div class="sp-item compact sp-comment-row">
          <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <span class="sp-id">${esc(cm.elementId)}</span>
              <span class="sp-status-pill ${cm.status === 'resolved' ? 'is-approved' : cm.status === 'copied_for_agent' ? 'is-modified' : 'is-pending'}">${cm.status === 'copied_for_agent' ? 'Copied for agent' : cm.status === 'resolved' ? 'Resolved' : 'Draft'}</span>
            </div>
            <div class="row" style="gap:6px">
              <button type="button" class="secondary sp-sm-btn" data-sp-resolve-comment="${esc(cm.id)}">${cm.status === 'resolved' ? 'Reopen' : 'Mark Resolved'}</button>
              <button type="button" class="sp-icon-mini" data-sp-del-comment="${esc(cm.id)}" aria-label="Remove comment">×</button>
            </div>
          </div>
          <p class="sp-item-main">${esc(cm.comment)}</p>
        </div>
      `).join('')}</div>` : '<p class="sp-muted" style="margin:6px 0 0">Select a requirement, stage, or section in the preview, then write a change note here.</p>'}
    </section>` : '';

    return `<div class="${layoutClass}">
      ${editing ? `<div class="sp-edit-toolbar" role="toolbar" aria-label="Editor controls">
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button type="button" class="secondary sp-sm-btn" data-sp-action="undo" ${rec.undoStack.length ? '' : 'disabled'}>Undo</button>
          <button type="button" class="secondary sp-sm-btn" data-sp-action="redo" ${rec.redoStack.length ? '' : 'disabled'}>Redo</button>
          <select class="sp-inline-select" data-sp-layout="density" aria-label="Layout density">
            <option value="comfortable" ${rec.layout.density === 'comfortable' ? 'selected' : ''}>Comfortable</option>
            <option value="compact" ${rec.layout.density === 'compact' ? 'selected' : ''}>Compact</option>
          </select>
          <select class="sp-inline-select" data-sp-layout="columns" aria-label="Column layout">
            <option value="two" ${rec.layout.columns === 'two' ? 'selected' : ''}>2 columns</option>
            <option value="single" ${rec.layout.columns === 'single' ? 'selected' : ''}>Single column</option>
          </select>
          <label class="sp-inline-check"><input type="checkbox" data-sp-layout="showFlowchart" ${rec.layout.showFlowchart ? 'checked' : ''}> Flowchart</label>
        </div>
        <div class="row" style="gap:6px">
          <button type="button" class="secondary sp-sm-btn" data-sp-action="syncWithAi" ${spState.syncBusy ? 'disabled' : ''}>${spState.syncBusy ? 'Checking AI…' : 'Sync with AI'}</button>
          <button type="button" class="primary sp-sm-btn" data-sp-action="saveAndExit">Save & Preview</button>
        </div>
      </div>` : (rec.staleArtifacts.length ? `<div class="sp-sync-banner" role="status">
        <span>Edits detected · Tabs to update: <strong>${esc(rec.staleArtifacts.join(', '))}</strong></span>
        <div class="row" style="gap:6px">
          <button type="button" class="primary sp-sm-btn" data-sp-action="syncWithAi">Sync with AI</button>
        </div>
      </div>` : '')}
      ${changeQueueHtml}

      <div class="sp-doc-head">
        <div class="grow stack" style="gap:6px">
          <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
            ${rec.baseline_locked ? tag('Baseline locked', true) : ''}
            ${tag('Source-linked', false)}
            ${rec.updatedAt ? `<span class="sp-muted" style="font-size:12px">Updated ${esc(new Date(rec.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}</span>` : ''}
          </div>
          ${editing
            ? `<input type="text" class="sp-inline-h1" data-sp-meta="customTitle" value="${esc(getBriefTitle(b))}" aria-label="Project title">
               <textarea class="sp-inline-textarea" rows="2" data-sp-meta="customSummary" aria-label="Project summary">${esc(getBriefSummary(b))}</textarea>`
            : `<h2>${esc(getBriefTitle(b))}</h2><p class="sp-muted">${esc(getBriefSummary(b))}</p>`}
        </div>
      </div>

      ${renderSourceMessage(b)}

      <div class="sp-kpi-strip" role="region" aria-label="Brief summary counts">
        <div class="sp-kpi-cell"><span>Requirements</span><strong>${confirmed.length}</strong></div>
        <div class="sp-kpi-cell"><span>Approved</span><strong>${approved}</strong></div>
        <div class="sp-kpi-cell"><span>Open decisions</span><strong>${openMissing}</strong></div>
        <div class="sp-kpi-cell"><span>Exclusions</span><strong>${excl.length}</strong></div>
      </div>

      ${(rec.layout.showFlowchart || editing) ? `<section class="sp-section">
        <div class="sp-sec-head"><h3>Project Pipeline</h3><small>${editing ? 'Edit stages and connections' : 'Click any stage to jump directly'}</small></div>
        ${renderFlowchart(b, editing)}
      </section>` : ''}

      <section class="sp-section">
        <div class="sp-sec-head"><h3>Requirements & Source Evidence (${confirmed.length})</h3><small>${approved} approved · ${confirmed.filter((x) => x.human_rejected).length} rejected</small></div>
        <div class="sp-list">
          ${confirmed.length ? confirmed.map((item) => {
            const stLabel = item.human_approved ? 'Approved' : item.human_rejected ? 'Rejected' : item.human_edited ? 'Modified' : !item.source_quote ? 'Source missing' : 'Pending review';
            const stCls = item.human_approved ? 'approved' : item.human_rejected ? 'rejected' : item.human_edited ? 'modified' : !item.source_quote ? 'missing' : 'pending';
            const qText = String(item.source_quote || '');
            const longQ = qText.length > 140;
            return `<article class="sp-item sp-req-row ${spState.selectedElementId === 'req:' + item.id ? 'selected' : ''}" data-sp-select="req:${esc(item.id)}">
              <div class="sp-req-head">
                <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
                  ${tag(item.category || 'Requirement')}
                  <span class="sp-id">${esc(item.id)}</span>
                  <span class="sp-status-pill is-${stCls}">${stLabel}</span>
                </div>
                <div class="sp-req-actions">
                  <button type="button" class="sp-ask-btn" data-sp-ask-line="${esc(qText || item.detail)}" data-sp-ask-id="${esc(item.id)}" title="Ask AI about this line">Ask AI</button>
                  <button type="button" class="sp-chip-btn ${item.human_approved ? 'on' : ''}" data-sp-toggle-approve="${esc(item.id)}">${item.human_approved ? 'Approved' : 'Approve'}</button>
                  <button type="button" class="sp-chip-btn reject ${item.human_rejected ? 'on' : ''}" data-sp-toggle-reject="${esc(item.id)}">${item.human_rejected ? 'Rejected' : 'Reject'}</button>
                </div>
              </div>
              ${editing
                ? `<input type="text" class="sp-inline-input" data-sp-req-detail="${esc(item.id)}" value="${esc(item.detail)}" aria-label="Requirement ${esc(item.id)}">`
                : `<p class="sp-item-main">${esc(item.detail)}</p>`}
              ${qText ? (longQ
                ? `<details class="sp-quote-wrap"><summary class="sp-quote"><strong>Source quote:</strong> “${esc(qText.slice(0, 120))}…” <small>Expand</small></summary><blockquote class="sp-quote is-full">“${esc(qText)}”</blockquote></details>`
                : `<blockquote class="sp-quote"><strong>Source quote:</strong> “${esc(qText)}”</blockquote>`) : `<p class="sp-muted" style="font-size:12px">No verbatim quote attached — review before approving.</p>`}
            </article>`;
          }).join('') : '<p class="sp-muted">No confirmed requirements extracted yet.</p>'}
        </div>
      </section>

      <div class="sp-two-col">
        <section class="sp-section">
          <div class="sp-sec-head"><h3>Pending Decisions (${openMissing}/${missing.length})</h3><button type="button" class="sp-link-btn" data-nav="decision">Open Decision Gate</button></div>
          <div class="sp-list">
            ${missing.length ? missing.map((m) => {
              const resolved = Boolean((m.resolved_value || '').trim());
              return `<div class="sp-item compact">
                <div class="row" style="justify-content:space-between;gap:8px">
                  <strong>${esc(m.field)}</strong>
                  <span class="sp-status-pill ${resolved ? 'is-approved' : 'is-pending'}">${resolved ? 'Resolved' : 'To be confirmed'}</span>
                </div>
                ${m.why_it_matters ? `<small class="sp-muted">${esc(m.why_it_matters)}</small>` : ''}
                ${editing
                  ? `<input type="text" class="sp-inline-input small" data-sp-dec-val="${esc(m.id)}" value="${esc(m.resolved_value || '')}" placeholder="To be confirmed" aria-label="Decision ${esc(m.field)}">`
                  : (resolved ? `<span class="sp-dec-val ok">${esc(m.resolved_value)}</span>` : '')}
              </div>`;
            }).join('') : '<div class="sp-completed-note">All project decisions are resolved.</div>'}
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
              </div>`).join('') : '<div class="sp-completed-note">No open client questions remaining.</div>'}
          </div>
        </section>
      </div>

      <div class="sp-two-col">
        <section class="sp-section">
          <div class="sp-sec-head"><h3>Reference Links (${rec.links.length})</h3>${editing ? '<button type="button" class="sp-link-btn" data-sp-action="addLink">+ Add link</button>' : ''}</div>
          <div class="sp-list">
            ${rec.links.map((lnk, i) => {
              const safeHref = window.briefreadArtifacts.sanitizeUrl(lnk.url);
              return `<div class="sp-item compact">
                ${editing
                  ? `<div class="stack" style="gap:5px">
                      <input type="text" class="sp-inline-input small" data-sp-link-label="${i}" value="${esc(lnk.label)}" placeholder="Link label" aria-label="Link ${i + 1} label">
                      <input type="url" class="sp-inline-input small" data-sp-link-url="${i}" value="${esc(lnk.url)}" placeholder="https://example.com" aria-label="Link ${i + 1} URL">
                      <div class="row"><input type="text" class="sp-inline-input small grow" data-sp-link-note="${i}" value="${esc(lnk.note || '')}" placeholder="Description" aria-label="Link ${i + 1} description"><button type="button" class="sp-icon-mini" data-sp-del-link="${i}" aria-label="Delete link">×</button></div>
                    </div>`
                  : `${safeHref ? `<a class="sp-ext-link" href="${esc(safeHref)}" target="_blank" rel="noopener noreferrer">${esc(lnk.label || safeHref)}</a>` : `<strong>${esc(lnk.label || 'Reference link')}</strong>`}${lnk.note ? `<small class="sp-muted">${esc(lnk.note)}</small>` : ''}`}
              </div>`;
            }).join('')}
          </div>
        </section>

        <section class="sp-section">
          <div class="sp-sec-head"><h3>Visual Assets & Alt Text (${rec.assets.length})</h3>${editing ? '<button type="button" class="sp-link-btn" data-sp-action="addAsset">+ Add asset</button>' : ''}</div>
          <div class="sp-list">
            ${rec.assets.map((as, i) => {
              const safeImg = window.briefreadArtifacts.sanitizeUrl(as.url);
              return `<div class="sp-item compact">
                ${editing
                  ? `<div class="stack" style="gap:5px">
                      <input type="text" class="sp-inline-input small" data-sp-asset-title="${i}" value="${esc(as.title)}" placeholder="Asset title" aria-label="Asset ${i + 1} title">
                      <input type="url" class="sp-inline-input small" data-sp-asset-url="${i}" value="${esc(as.url)}" placeholder="https://... (optional image URL)" aria-label="Asset ${i + 1} URL">
                      <div class="row"><input type="text" class="sp-inline-input small grow" data-sp-asset-alt="${i}" value="${esc(as.alt || '')}" placeholder="Image description / alt text" aria-label="Asset ${i + 1} alt text"><button type="button" class="sp-icon-mini" data-sp-del-asset="${i}" aria-label="Delete asset">×</button></div>
                    </div>`
                  : `${safeImg ? `<img class="sp-asset-thumb" src="${esc(safeImg)}" alt="${esc(as.alt || as.title)}">` : ''}<strong>${esc(as.title)}</strong><small class="sp-muted">${esc(as.alt || 'No description yet')}</small>`}
              </div>`;
            }).join('')}
          </div>
        </section>
      </div>

      <div class="sp-two-col">
        <section class="sp-section">
          <div class="sp-sec-head"><h3>Scope Matrix Table</h3>${editing ? '<button type="button" class="sp-link-btn" data-sp-action="addRow">+ Add row</button>' : ''}</div>
          <div class="sp-table-wrap">
            <table class="sp-data-table">
              <thead><tr><th>Item</th><th>Owner</th><th>Status</th>${editing ? '<th></th>' : ''}</tr></thead>
              <tbody>
                ${rec.scopeTable.map((row, i) => `<tr>
                  <td>${editing ? `<input type="text" class="sp-inline-input small" data-sp-row-item="${i}" value="${esc(row.item)}" aria-label="Row ${i + 1} item">` : esc(row.item)}</td>
                  <td>${editing ? `<input type="text" class="sp-inline-input small" data-sp-row-owner="${i}" value="${esc(row.owner)}" aria-label="Row ${i + 1} owner">` : esc(row.owner)}</td>
                  <td>${editing ? `<select class="sp-inline-select" data-sp-row-status="${i}" aria-label="Row ${i + 1} status">${['Pending', 'In Review', 'Approved', 'Deferred'].map((st) => `<option ${row.status === st ? 'selected' : ''}>${st}</option>`).join('')}</select>` : tag(row.status, row.status === 'Pending')}</td>
                  ${editing ? `<td><button type="button" class="sp-icon-mini" data-sp-del-row="${i}" aria-label="Remove row">×</button></td>` : ''}
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <section class="sp-section">
          <div class="sp-sec-head"><h3>Action Buttons & Notes</h3>${editing ? '<button type="button" class="sp-link-btn" data-sp-action="addButton">+ Add button</button>' : ''}</div>
          <div class="sp-list">
            <div class="row" style="gap:8px;flex-wrap:wrap">
              ${rec.buttons.map((btnObj, i) => editing
                ? `<div class="sp-edge-row">
                    <input type="text" class="sp-inline-input small" data-sp-btn-label="${i}" value="${esc(btnObj.label)}" aria-label="Button ${i + 1} label">
                    <select class="sp-inline-select" data-sp-btn-target="${i}" aria-label="Button ${i + 1} target">${['preview', 'prompt', 'questionnaire', 'readme', 'code', 'plugins'].map((t) => `<option value="${t}" ${btnObj.targetTab === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
                    <button type="button" class="sp-icon-mini" data-sp-del-btn="${i}" aria-label="Remove button">×</button>
                  </div>`
                : `<button type="button" class="secondary sp-sm-btn" data-sp-tab="${esc(btnObj.targetTab || 'questionnaire')}">${esc(btnObj.label)}</button>`).join('')}
            </div>
            ${editing
              ? `<textarea class="sp-inline-textarea" rows="3" data-sp-notes-list="1" placeholder="One checklist item or scope note per line…" aria-label="Custom notes list">${esc((rec.notesList || []).join('\n'))}</textarea>`
              : ((rec.notesList || []).length ? `<ul class="sp-md-list">${rec.notesList.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '')}
          </div>
        </section>
      </div>

      ${unclear.length || risks.length || excl.length ? `<div class="sp-two-col">
        <section class="sp-section">
          <div class="sp-sec-head"><h3>Unclear Terms & Risks</h3></div>
          <div class="sp-list">
            ${unclear.map((u) => `<div class="sp-item compact"><strong>${esc(u.term)}</strong><small class="sp-muted">${esc(u.reason)}</small></div>`).join('')}
            ${risks.map((r) => `<div class="sp-item compact"><strong>${esc(r.title)}</strong><small class="sp-muted">${esc(r.reason)}</small></div>`).join('')}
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

      ${rec.auditEvents.length ? `<section class="sp-section">
        <div class="sp-sec-head"><h3>Recent Artifact Audit Trail (${rec.auditEvents.length})</h3></div>
        <div class="sp-audit-strip">${rec.auditEvents.slice(0, 6).map((ev) => `<div class="sp-audit-row"><span class="sp-meta-chip">${esc(ev.actor)}</span><span class="grow">${esc(ev.detail)}</span><small class="sp-muted">${esc(new Date(ev.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}</small></div>`).join('')}</div>
      </section>` : ''}
    </div>`;
  }

  function renderDocTab(b, kind) {
    if (!b) return renderEmptyState();
    const editing = spState.editMode;
    const isPrompt = kind === 'prompt';
    const isQ = kind === 'questionnaire';
    const isReadme = kind === 'readme';
    const content = isPrompt ? getPromptContent(b) : isQ ? getQuestionnaireContent(b) : getReadmeContent(b);
    const activeQs = active(b.client_questions);
    const headingLabel = isPrompt ? 'Project Prompt' : isQ ? `Client Questionnaire (${activeQs.length} active)` : 'AI Agent README.md';
    const subLabel = isPrompt
      ? 'Zero-assumption build instructions derived from the active brief.'
      : isQ
        ? 'Edit questions below. Bottom Copy All Questionnaire always includes every active question.'
        : 'Standalone agent handoff instructions with quote-linked requirements.';

    let bodyHtml = '';
    if (isQ && !editing) {
      bodyHtml = `<div class="stack" style="gap:10px;margin-bottom:14px">
        <div class="row" style="justify-content:space-between">
          <strong>Active Questions (${activeQs.length})</strong>
          <button type="button" class="secondary sp-sm-btn" data-sp-action="addQuestion">+ Add question</button>
        </div>
        ${activeQs.map((q) => `<article class="sp-item compact">
          <div class="row" style="gap:6px;margin-bottom:4px">
            ${tag(title(q.priority || 'medium'), q.priority === 'high')}
            <span class="sp-id">${esc(q.id)}</span>
            ${(q.source_refs || []).length ? `<small class="sp-muted">Refs: ${esc(q.source_refs.join(', '))}</small>` : ''}
            <button type="button" class="sp-icon-mini" style="margin-left:auto" data-sp-del-q="${esc(q.id)}" aria-label="Remove question ${esc(q.id)}">×</button>
          </div>
          <input type="text" class="sp-inline-input small" data-sp-q-text="${esc(q.id)}" value="${esc(q.question)}" aria-label="Edit question ${esc(q.id)}">
          ${q.reason ? `<small class="sp-muted">${esc(q.reason)}</small>` : ''}
        </article>`).join('') || '<p class="sp-muted">No active questions.</p>'}
      </div>
      <details open class="sp-q-preview"><summary>Formatted ${esc(spState.qFormat.replace(/_/g, ' '))} preview</summary><pre class="sp-markdown-view">${esc(content)}</pre></details>`;
    } else if (editing) {
      bodyHtml = `<textarea class="sp-editor-area" data-sp-doc-edit="${kind}" aria-label="Edit ${headingLabel}">${esc(content)}</textarea>`;
    } else if (isReadme && spState.readmeView === 'preview') {
      bodyHtml = window.briefreadArtifacts.renderSafeMarkdown(content);
    } else {
      bodyHtml = `<pre class="sp-markdown-view">${esc(content)}</pre>`;
    }

    return `<div class="sp-doc-pane">
      ${renderStaleBanner(b, kind)}
      <div class="sp-doc-pane-head">
        <div><h3>${headingLabel}</h3><p class="sp-muted">${subLabel}</p></div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${isQ ? `<div class="sp-seg" role="tablist" aria-label="Questionnaire format">
            ${[['short_message', 'Short (Top 5)'], ['standard_questionnaire', 'Standard'], ['detailed_intake', 'Detailed']].map(([id, lbl]) => `<button type="button" class="${spState.qFormat === id ? 'active' : ''}" data-sp-qfmt="${id}">${lbl}</button>`).join('')}
          </div>` : ''}
          ${isReadme && !editing ? `<div class="sp-seg" role="tablist" aria-label="README view mode">
            <button type="button" class="${spState.readmeView === 'preview' ? 'active' : ''}" data-sp-rmview="preview">Preview</button>
            <button type="button" class="${spState.readmeView === 'raw' ? 'active' : ''}" data-sp-rmview="raw">Markdown</button>
          </div>` : ''}
        </div>
      </div>
      <div class="sp-doc-body">${bodyHtml}</div>
      <div class="sp-bottom-bar">
        <span class="sp-muted">${content.length.toLocaleString()} chars · ${editing ? 'Editing live (auto-saved)' : `v${art(b).artifact_version} synced`}</span>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${isQ ? '<button type="button" class="secondary" data-sp-tab="plugins">Open in Plugins</button>' : ''}
          ${isReadme ? '<button type="button" class="secondary" data-sp-action="downloadReadme">Download README.md</button>' : ''}
          <button type="button" class="primary" data-sp-action="${isPrompt ? 'copyPrompt' : isQ ? 'copyQuestionnaire' : 'copyReadme'}">${icon('copy', 15)} ${isPrompt ? 'Copy Prompt' : isQ ? 'Copy All Questionnaire' : 'Copy AI README'}</button>
        </div>
      </div>
    </div>`;
  }

  function renderCodeTab(b) {
    if (!b) return renderEmptyState();
    const files = getAllZipFiles(b);
    if (!files.some((f) => f.path === spState.activeFile)) {
      spState.activeFile = files[0]?.path || 'README.md';
    }
    const activeFile = files.find((f) => f.path === spState.activeFile) || files[0];
    const totalBytes = files.reduce((acc, f) => acc + new Blob([f.content]).size, 0);
    const editing = spState.editMode;
    const ext = String(activeFile?.path || '').split('.').pop().toLowerCase();

    const groups = {};
    for (const f of files) {
      const folder = f.folder || 'Core';
      (groups[folder] ||= []).push(f);
    }
    const treeHtml = Object.entries(groups).map(([folder, list]) => {
      const expanded = spState.expandedFolders[folder] !== false;
      return `<div class="sp-folder">
        <button type="button" class="sp-folder-head" data-sp-folder="${esc(folder)}" aria-expanded="${expanded}">
          <span class="sp-caret">${expanded ? '▾' : '▸'}</span><strong>${esc(folder === 'Core' ? '/' : folder + '/')}</strong><small>${list.length}</small>
        </button>
        ${expanded ? `<div class="sp-folder-files">${list.map((f) => `<button type="button" class="sp-tree-file ${f.path === activeFile?.path ? 'active' : ''}" data-sp-file="${esc(f.path)}">${icon('file', 13)}<span>${esc(f.name)}</span>${f.modified ? '<i class="sp-mod-dot" title="Edited"></i>' : ''}</button>`).join('')}</div>` : ''}
      </div>`;
    }).join('');

    let jsonWarning = '';
    if (ext === 'json' && activeFile?.content) {
      try { JSON.parse(activeFile.content); } catch (err) { jsonWarning = `Invalid JSON: ${err.message}`; }
    }

    let viewerBody = '';
    if (editing) {
      viewerBody = `<textarea class="sp-editor-area code" data-sp-code-edit="${esc(activeFile?.path || '')}" aria-label="Edit ${esc(activeFile?.path || '')}">${esc(activeFile?.content || '')}</textarea>`;
    } else if (ext === 'md' && spState.codeView === 'preview') {
      viewerBody = `<div class="sp-code-md-wrap">${window.briefreadArtifacts.renderSafeMarkdown(activeFile?.content || '')}</div>`;
    } else {
      const lines = String(activeFile?.content || '').split('\n');
      viewerBody = `<div class="sp-code-scroll" role="region" aria-label="File source code"><table class="sp-code-table"><tbody>${lines.map((line, i) => `<tr><td class="sp-ln">${i + 1}</td><td class="sp-lc">${window.briefreadArtifacts.highlightLine(activeFile?.path || '', line)}</td></tr>`).join('')}</tbody></table></div>`;
    }

    return `<div class="sp-ide">
      <div class="sp-ide-main">
        <aside class="sp-tree" aria-label="ZIP package file tree">
          <div class="sp-tree-head"><span>MANIFEST (${files.length})</span><small>${Math.max(1, Math.round(totalBytes / 1024))} KB</small></div>
          <div class="sp-tree-list">${treeHtml}</div>
        </aside>
        <section class="sp-viewer">
          <div class="sp-viewer-head">
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <strong>${esc(activeFile?.path || '')}</strong>
              <span class="sp-meta-chip">${esc(ext.toUpperCase() || 'TXT')}</span>
              <span class="sp-muted">${String(activeFile?.content || '').split('\n').length} lines</span>
              ${activeFile?.modified ? tag('Edited', false) : ''}
            </div>
            <div class="row" style="gap:6px;flex-wrap:wrap">
              ${ext === 'md' && !editing ? `<button type="button" class="secondary sp-sm-btn" data-sp-action="toggleCodeView">${spState.codeView === 'preview' ? 'Source' : 'Preview'}</button>` : ''}
              ${ext === 'json' ? `<button type="button" class="secondary sp-sm-btn" data-sp-action="formatJson">Format JSON</button>` : ''}
              <button type="button" class="secondary sp-sm-btn" data-sp-action="copyActiveFile">Copy</button>
              <button type="button" class="secondary sp-sm-btn" data-sp-action="downloadActiveFile">Download</button>
              <button type="button" class="secondary sp-sm-btn" data-sp-action="enhanceBlueprint">Enhance with AI</button>
            </div>
          </div>
          ${jsonWarning ? `<div class="sp-inline-error" role="alert">${esc(jsonWarning)}</div>` : ''}
          ${viewerBody}
        </section>
      </div>
      <div class="sp-bottom-bar">
        <span class="sp-muted">${files.length} files · Tree matches ZIP byte-for-byte · Secrets stripped automatically</span>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="secondary" data-sp-action="copyAllZipFiles">Copy All Docs</button>
          <button type="button" class="primary" data-sp-action="downloadZip">${icon('download', 15)} Download ZIP</button>
        </div>
      </div>
    </div>`;
  }

  function renderPluginsTab() {
    if (typeof clientPluginsView !== 'function') return renderEmptyState();
    return `<div class="sp-plugins-wrap"><div class="sp-plugins-inner">${clientPluginsView()}</div></div>`;
  }

  function paintStudioPane() {
    const root = $('spNativePane');
    if (!root) return;
    root.classList.toggle('mobile-view', spState.mobileView);
    const tab = spState.tab;
    const stale = state.brief ? art(state.brief).staleArtifacts : [];
    document.querySelectorAll('[data-sp-tab]').forEach((btn) => {
      if (btn.closest('.split-tabs')) {
        const isSel = btn.dataset.spTab === tab;
        btn.classList.toggle('selected', isSel);
        btn.classList.toggle('has-stale', stale.includes(btn.dataset.spTab === 'code' ? 'files' : btn.dataset.spTab));
        btn.setAttribute('aria-selected', String(isSel));
      }
    });
    const editBtn = $('spEditToggle');
    if (editBtn) {
      editBtn.classList.toggle('active', spState.editMode);
      editBtn.innerHTML = spState.editMode ? `${STUDIO_SVGS.eye} Preview` : `${icon('file', 15)} Edit & comment`;
    }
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
      if (state.brief) window.briefreadArtifacts.pushUndo(state.brief);
      spState.editMode = true;
      if (typeof waitingForReview !== 'undefined' && waitingForReview && state.brief) {
        waitingForReview = false;
        if (typeof paintStudioWait === 'function') paintStudioWait();
      }
      paintStudioPane();
      splitNotice('Edit mode active — changes save automatically.');
    } else {
      spState.editMode = false;
      const b = state.brief;
      if (b) {
        if (typeof buildInstantBlueprint === 'function') state.blueprint = buildInstantBlueprint(b);
        window.briefreadArtifacts.save(b);
        if (window.briefreadPersistence) window.briefreadPersistence.autoSaveBrief(b, state.demo);
      }
      paintStudioPane();
      splitNotice('Saved edits to workspace.');
    }
  }

  async function requestAiSync() {
    const b = state.brief;
    if (!b || spState.syncBusy) return;
    const rec = art(b);
    const meta = spState.lastEditMeta || {
      elementId: rec.auditEvents[0]?.element_id || 'brief_summary',
      elementType: rec.auditEvents[0]?.element_type || 'paragraph',
      prev: rec.auditEvents[0]?.prev || '',
      next: rec.auditEvents[0]?.next || getBriefSummary(b),
    };
    spState.syncBusy = true;
    paintStudioPane();
    try {
      const res = await post('/api/ai/sync-edit', {
        project_id: b.request_id || 'DRAFT',
        artifact_version: rec.artifact_version,
        edited_element_id: meta.elementId,
        previous_content: String(meta.prev || ''),
        new_content: String(meta.next || getBriefSummary(b)),
        element_type: meta.elementType || 'paragraph',
        user_instruction: 'Synchronize affected artifacts while preserving manual edits and verbatim quotes.',
        dependent_artifacts: ['prompt', 'questionnaire', 'readme', 'files'],
        baseline_locked: Boolean(rec.baseline_locked),
        human_edited_fields: rec.humanEditedFields,
        source_evidence: active(b.confirmed_items).slice(0, 15).map((x) => ({
          id: x.id,
          detail: x.detail,
          source_quote: x.source_quote || '',
          human_approved: Boolean(x.human_approved),
        })),
        approved_decisions: active(b.missing_decisions).filter((m) => m.resolved_value).map((m) => ({
          id: m.id,
          field: m.field,
          value: m.resolved_value,
        })),
        current_outputs: {
          prompt: getPromptContent(b).slice(0, 6000),
          questionnaire: getQuestionnaireContent(b, true).slice(0, 6000),
          readme: getReadmeContent(b).slice(0, 6000),
        },
      });
      spState.syncProposal = res;
      openSyncDiffDialog();
    } catch (err) {
      const msg = err?.message || 'AI sync service unavailable. Manual edits remain safely saved.';
      splitNotice(msg);
      if (typeof pushAssistantReply === 'function') {
        pushAssistantReply(`AI edit sync could not run (${msg}). Your edits are preserved locally.`, { meta: 'Error · Sync unavailable', stream: false, kind: 'error' });
      }
    } finally {
      spState.syncBusy = false;
      paintStudioPane();
    }
  }

  function openSyncDiffDialog() {
    const dlg = $('spSyncDialog');
    const body = $('spSyncBody');
    const prop = spState.syncProposal;
    if (!dlg || !body || !prop) return;
    const conflicts = prop.conflicts || [];
    const patches = prop.patches || [];
    body.innerHTML = `<div class="stack">
      <p class="muted">${esc(prop.summary || 'Review proposed artifact updates before applying.')}</p>
      ${conflicts.length ? `<div class="notice error"><strong>Conflicts flagged (${conflicts.length})</strong><ul class="sp-md-list">${conflicts.map((c) => `<li><b>${esc(c.field)}</b> (${esc(c.severity)}): ${esc(c.reason)}</li>`).join('')}</ul></div>` : ''}
      ${patches.length ? patches.map((p, i) => `<article class="sp-diff-card">
        <label class="row" style="gap:8px;cursor:pointer">
          <input type="checkbox" data-sp-patch-idx="${i}" ${p.requires_baseline_unlock || p.touches_human_edit ? '' : 'checked'}>
          <strong class="grow">${esc(p.artifact.toUpperCase())} — ${esc(p.summary)}</strong>
          ${p.requires_baseline_unlock ? tag('Locked baseline', true) : p.touches_human_edit ? tag('Human edit collision', true) : tag('Safe patch', false)}
        </label>
        <div class="sp-diff-grid">
          <div class="sp-diff-col before"><small>Before</small><pre>${esc(p.before_excerpt)}</pre></div>
          <div class="sp-diff-col after"><small>After</small><pre>${esc(p.after_excerpt)}</pre></div>
        </div>
      </article>`).join('') : '<p class="muted">No dependent artifacts needed changes.</p>'}
      <div class="row" style="justify-content:flex-end;gap:8px">
        <button type="button" class="secondary" data-sp-action="rejectSyncPatches">Reject all</button>
        ${patches.length ? '<button type="button" class="primary" data-sp-action="applySyncPatches">Approve & apply selected</button>' : ''}
      </div>
    </div>`;
    if (!dlg.open) dlg.showModal();
  }

  function applySelectedSyncPatches() {
    const b = state.brief;
    const prop = spState.syncProposal;
    if (!b || !prop) return;
    const rec = art(b);
    window.briefreadArtifacts.pushUndo(b);
    const checks = [...document.querySelectorAll('[data-sp-patch-idx]')].filter((el) => el.checked);
    const applied = [];
    for (const cb of checks) {
      const p = prop.patches[+cb.dataset.spPatchIdx];
      if (!p) continue;
      if (p.artifact === 'prompt' && p.proposed_content) rec.customPrompt = p.proposed_content;
      if (p.artifact === 'questionnaire' && p.proposed_content) rec.customQuestionnaire = p.proposed_content;
      if (p.artifact === 'readme' && p.proposed_content) rec.customReadme = p.proposed_content;
      window.briefreadArtifacts.clearStale(b, p.artifact);
      applied.push(p.artifact);
    }
    if (applied.length) {
      window.briefreadArtifacts.recordEdit(b, {
        actor: 'ai_approved',
        action: 'ai_sync_approved',
        detail: `Approved AI sync patches for: ${applied.join(', ')}`,
        dependents: [],
      });
      if (typeof pushAssistantReply === 'function') {
        pushAssistantReply(`Applied approved AI sync patches to: ${applied.join(', ')}.`, { meta: `Applied Change · v${rec.artifact_version}`, stream: false, kind: 'applied' });
      }
      splitNotice(`Applied ${applied.length} patch(es).`);
    }
    spState.syncProposal = null;
    $('spSyncDialog')?.close();
    paintStudioPane();
  }

  function buildScopeReportHtml(b) {
    const rec = art(b);
    const confirmed = active(b.confirmed_items);
    const missing = active(b.missing_decisions);
    const qs = active(b.client_questions);
    const excl = typeof getEffectiveExclusions === 'function' ? getEffectiveExclusions(b).filter((x) => !x.dismissed) : [];
    const counts = flowchartCounts(b);
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(getBriefTitle(b))} — Scope Report</title>
<style>body{font-family:Inter,system-ui,sans-serif;max-width:880px;margin:32px auto;padding:0 20px;color:#111827;line-height:1.55}h1{margin:0 0 6px}h2{margin:28px 0 10px;border-bottom:1px solid #e5e7eb;padding-bottom:6px;font-size:18px}.meta{color:#6b7280;font-size:13px}.flow{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:18px 0}.node{border:1px solid #d1d5db;border-radius:10px;padding:10px;background:#f9fafb}.card{border:1px solid #e5e7eb;border-radius:10px;padding:12px;margin:8px 0}.quote{border-left:3px solid #6366f1;padding:6px 10px;margin-top:6px;background:#f8fafc;color:#374151;font-size:13px}</style></head><body>
<h1>${esc(getBriefTitle(b))}</h1><div class="meta">Brief ${esc(b.request_id)} · v${rec.artifact_version} · Human review required before signing</div>
<p>${esc(getBriefSummary(b))}</p>
<div class="flow">${rec.flowchart.map((n, i) => `<div class="node"><strong>0${i + 1} ${esc(n.title)}</strong><br><small>${esc(n.sub)} · ${esc(counts[i] || '')}</small></div>`).join('')}</div>
<h2>Requirements & Verbatim Quotes (${confirmed.length})</h2>${confirmed.map((x) => `<div class="card"><strong>${esc(x.id)} · ${esc(x.category)}:</strong> ${esc(x.detail)}${x.source_quote ? `<div class="quote">“${esc(x.source_quote)}”</div>` : ''}</div>`).join('') || '<p>None recorded.</p>'}
<h2>Open Decisions (${missing.length})</h2><ul>${missing.map((m) => `<li><strong>${esc(m.field)}:</strong> ${esc(m.resolved_value || 'To be confirmed')}</li>`).join('') || '<li>None</li>'}</ul>
<h2>Client Questions (${qs.length})</h2><ol>${qs.map((q) => `<li>${esc(q.question)} (${esc(q.priority || 'medium')})</li>`).join('') || '<li>None</li>'}</ol>
<h2>Explicit Exclusions (${excl.length})</h2><ul>${excl.map((e) => `<li>${esc(e.item)}</li>`).join('') || '<li>None</li>'}</ul>
</body></html>`;
  }

  function openShareDialog() {
    const dlg = $('spShareDialog');
    const body = $('spShareBody');
    if (!dlg || !body) return;
    if (!state.brief) { splitNotice('Analyze a brief first to share.'); return; }
    const cfg = spState.shareConfig;
    const res = spState.shareResult;
    body.innerHTML = `<div class="stack">
      <p class="muted">Create a server-backed share link. Links are private by default and never contain API keys or credentials.</p>
      <div class="sp-two-col">
        <label class="field">Access level<select id="spShareVisibility">
          <option value="private" ${cfg.visibility === 'private' ? 'selected' : ''}>Private (sign-in required)</option>
          <option value="unlisted" ${cfg.visibility === 'unlisted' ? 'selected' : ''}>Unlisted (anyone with token)</option>
        </select></label>
        <label class="field">Expiry<select id="spShareExpiry">
          <option value="24" ${cfg.expires_in_hours === 24 ? 'selected' : ''}>24 hours</option>
          <option value="72" ${cfg.expires_in_hours === 72 ? 'selected' : ''}>3 days</option>
          <option value="168" ${cfg.expires_in_hours === 168 ? 'selected' : ''}>7 days</option>
          <option value="720" ${cfg.expires_in_hours === 720 ? 'selected' : ''}>30 days</option>
        </select></label>
      </div>
      <fieldset class="sp-fieldset"><legend>Included sections</legend>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          ${[['overview', 'Overview'], ['requirements', 'Requirements'], ['decisions', 'Decisions'], ['questions', 'Questions'], ['exclusions', 'Exclusions'], ['dod', 'DoD'], ['prompt', 'Prompt'], ['readme', 'README']].map(([id, lbl]) => `<label class="sp-inline-check"><input type="checkbox" data-sp-share-sec="${id}" ${cfg.sections.includes(id) ? 'checked' : ''}> ${lbl}</label>`).join('')}
        </div>
      </fieldset>
      <label class="check-line"><input type="checkbox" id="spShareIncludeSrc" ${cfg.include_source_request ? 'checked' : ''}> Include raw client request text (explicit opt-in)</label>
      ${spState.shareError ? `<div class="notice error" role="alert">${esc(spState.shareError)}</div>` : ''}
      ${res ? `<div class="sp-share-created stack">
        <strong>Share link created (${esc(res.visibility)})</strong>
        <input type="text" readonly value="${esc(res.share_url)}" aria-label="Created share URL">
        <small class="muted">Expires: ${esc(new Date(res.expires_at).toLocaleString())}</small>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="primary" data-sp-action="copyCreatedShareUrl">Copy Link</button>
          ${navigator.share ? '<button type="button" class="secondary" data-sp-action="nativeShareLink">Share…</button>' : ''}
          <button type="button" class="secondary" data-sp-action="revokeShareLink">Revoke Link</button>
        </div>
      </div>` : ''}
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="button" class="primary" data-sp-action="createShareLink" ${spState.shareBusy ? 'disabled' : ''}>${spState.shareBusy ? 'Creating…' : 'Create Share Link'}</button>
        <button type="button" class="secondary" data-sp-action="copyShareMd">Copy Sanitized Markdown</button>
        <button type="button" class="secondary" data-sp-action="downloadShareJson">Download JSON</button>
      </div>
    </div>`;
    if (!dlg.open) dlg.showModal();
  }

  function openReportDialog() {
    const dlg = $('spReportDialog');
    const body = $('spReportBody');
    if (!dlg || !body) return;
    body.innerHTML = `<form id="spIssueReportForm" class="stack">
      <p class="muted">Report an application bug, broken flow, inaccurate AI output, or privacy concern. Separate from Helpful/Needs improvement feedback and Scope Report exports.</p>
      <div class="sp-two-col">
        <label class="field">Category<select name="category" required>
          <option value="bug">Application bug</option>
          <option value="navigation">Broken navigation</option>
          <option value="ai_output">Incorrect AI output</option>
          <option value="preview">Incorrect preview</option>
          <option value="export">Export / ZIP problem</option>
          <option value="security">Security or privacy concern</option>
          <option value="other">Other feedback</option>
        </select></label>
        <label class="field">Severity<select name="severity">
          <option value="low">Low</option>
          <option value="medium" selected>Medium</option>
          <option value="high">High</option>
        </select></label>
      </div>
      <label class="field">Description<textarea name="description" required minlength="10" maxlength="3000" rows="4" placeholder="Describe what happened and what you expected…"></textarea></label>
      <label class="field">Reply email (optional)<input name="contact_email" type="email" maxlength="160" placeholder="you@example.com"></label>
      <label class="check-line"><input name="include_diagnostics" type="checkbox"> Include non-sensitive diagnostics (viewport ${window.innerWidth}×${window.innerHeight}, route #${esc(state.page)})</label>
      ${spState.reportError ? `<div class="notice error" role="alert">${esc(spState.reportError)}</div>` : ''}
      ${spState.reportResult ? `<div class="notice" role="status"><strong>Report received · Ref ${esc(spState.reportResult.reference_id)}</strong></div>` : ''}
      <div class="row" style="gap:8px;justify-content:space-between;flex-wrap:wrap">
        <button type="submit" class="primary" ${spState.reportBusy ? 'disabled' : ''}>${spState.reportBusy ? 'Submitting…' : 'Submit Report'}</button>
      </div>
    </form>`;
    if (!dlg.open) dlg.showModal();
  }

  function renderSharedView(token) {
    if (!token) return heading('Shared brief', 'No share token supplied.') + '<div class="card panel">Return to workspace to open a brief.</div>';
    const cached = spState.sharedCache[token];
    if (!cached) {
      spState.sharedCache[token] = { loading: true };
      void (async () => {
        try {
          const data = await api('/api/share/' + encodeURIComponent(token));
          spState.sharedCache[token] = { data };
        } catch (err) {
          spState.sharedCache[token] = { error: err?.message || 'Could not load shared brief.' };
        }
        if (state.page === 'share') render();
      })();
      return heading('Shared brief', 'Loading snapshot…') + '<div class="card panel">Fetching shared snapshot from server…</div>';
    }
    if (cached.loading) return heading('Shared brief', 'Loading snapshot…') + '<div class="card panel">Fetching shared snapshot from server…</div>';
    if (cached.error) return heading('Shared brief', 'Unable to open link') + `<div class="card panel stack"><div class="notice error">${esc(cached.error)}</div><button type="button" class="secondary" data-nav="dashboard">Open workspace</button></div>`;
    const d = cached.data;
    const snap = d.snapshot || {};
    return heading(esc(d.title || 'Shared brief'), `Read-only ${esc(d.visibility || 'shared')} snapshot · Expires ${d.expires_at ? esc(new Date(d.expires_at).toLocaleString()) : '—'}`) +
      `<div class="view-stack">
        <section class="card panel stack"><p>${esc(snap.summary || '')}</p></section>
        ${(snap.confirmed_items || []).length ? `<section class="card panel stack"><h2>Requirements (${snap.confirmed_items.length})</h2>${snap.confirmed_items.map((x) => `<div class="quote"><strong>${esc(x.id)}:</strong> ${esc(x.detail)}${x.source_quote ? `<p class="muted">“${esc(x.source_quote)}”</p>` : ''}</div>`).join('')}</section>` : ''}
        ${(snap.missing_decisions || []).length ? `<section class="card panel stack"><h2>Open Decisions (${snap.missing_decisions.length})</h2><ul>${snap.missing_decisions.map((m) => `<li><strong>${esc(m.field)}:</strong> ${esc(m.resolved_value || m.status || 'To be confirmed')}</li>`).join('')}</ul></section>` : ''}
        ${(snap.client_questions || []).length ? `<section class="card panel stack"><h2>Client Questions (${snap.client_questions.length})</h2><ol>${snap.client_questions.map((q) => `<li>${esc(q.question)}</li>`).join('')}</ol></section>` : ''}
      </div>`;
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
      spState.editMode = false;
      spState.sourceEditOpen = false;
      spState.sourceDraft = '';
      spState.activeFile = 'README.md';
      spState.lastEditMeta = null;
      spState.syncProposal = null;
      spState.shareResult = null;
      spState.shareError = '';
    },
    paint: paintStudioPane,
    toggleEdit: toggleEditMode,
    openShare: openShareDialog,
    openReport: openReportDialog,
    renderSharedView,
    getAllZipFiles,
  };

  document.addEventListener('click', async (e) => {
    const selEl = e.target.closest('[data-sp-select]');
    if (selEl && !e.target.closest('button,input,textarea,select,a')) {
      spState.selectedElementId = selEl.dataset.spSelect;
      if (spState.editMode) paintStudioPane();
    }
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.spResolveComment && state.brief) {
      const rec = art(state.brief);
      const item = (rec.pinnedComments || []).find((x) => x.id === btn.dataset.spResolveComment);
      if (item) {
        item.status = item.status === 'resolved' ? 'draft' : 'resolved';
        window.briefreadArtifacts.save(state.brief);
        paintStudioPane();
      }
      return;
    }
    if (btn.dataset.spDelComment && state.brief) {
      const rec = art(state.brief);
      rec.pinnedComments = (rec.pinnedComments || []).filter((x) => x.id !== btn.dataset.spDelComment);
      window.briefreadArtifacts.save(state.brief);
      paintStudioPane();
      return;
    }
    if (btn.dataset.spTab) { window.briefreadStudioPreview.openTab(btn.dataset.spTab); return; }
    if (btn.dataset.spQfmt) {
      spState.qFormat = btn.dataset.spQfmt;
      if (state.brief) art(state.brief).customQuestionnaire = null;
      paintStudioPane(); return;
    }
    if (btn.dataset.spRmview) { spState.readmeView = btn.dataset.spRmview; paintStudioPane(); return; }
    if (btn.dataset.spFolder) {
      const f = btn.dataset.spFolder;
      spState.expandedFolders[f] = spState.expandedFolders[f] === false;
      paintStudioPane(); return;
    }
    if (btn.dataset.spFile) { spState.activeFile = btn.dataset.spFile; paintStudioPane(); return; }
    if (btn.dataset.spAskLine) {
      if (typeof window.setStudioQuotedLine === 'function') window.setStudioQuotedLine(btn.dataset.spAskLine, btn.dataset.spAskId || '');
      return;
    }
    if (btn.dataset.spFlowDest) {
      if (btn.dataset.spFlowDestType === 'tab') {
        window.briefreadStudioPreview.openTab(btn.dataset.spFlowDest);
      } else if (typeof go === 'function') {
        go(btn.dataset.spFlowDest);
      }
      return;
    }
    if (btn.dataset.spToggleApprove && state.brief) {
      const item = (state.brief.confirmed_items || []).find((x) => x.id === btn.dataset.spToggleApprove);
      if (item && sourceMatches(state.brief, item)) {
        item.human_approved = !item.human_approved;
        if (item.human_approved) item.human_rejected = false;
        window.briefreadArtifacts.recordEdit(state.brief, { elementId: item.id, elementType: 'text', detail: `${item.human_approved ? 'Approved' : 'Unapproved'} ${item.id}`, dependents: ['prompt', 'readme', 'files'] });
        paintStudioPane();
      } else splitNotice('Source quote must match original text before approval.');
      return;
    }
    if (btn.dataset.spToggleReject && state.brief) {
      const item = (state.brief.confirmed_items || []).find((x) => x.id === btn.dataset.spToggleReject);
      if (item) {
        item.human_rejected = !item.human_rejected;
        if (item.human_rejected) item.human_approved = false;
        window.briefreadArtifacts.recordEdit(state.brief, { elementId: item.id, elementType: 'text', detail: `${item.human_rejected ? 'Rejected' : 'Cleared rejection on'} ${item.id}`, dependents: ['prompt', 'readme', 'files'] });
        paintStudioPane();
      }
      return;
    }
    if (btn.dataset.spDelEdge !== undefined && state.brief) {
      window.briefreadArtifacts.pushUndo(state.brief);
      art(state.brief).flowchartEdges.splice(+btn.dataset.spDelEdge, 1);
      window.briefreadArtifacts.recordEdit(state.brief, { elementId: 'flowchart_edges', elementType: 'flowchart_edge', detail: 'Removed diagram connection', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (btn.dataset.spDelLink !== undefined && state.brief) {
      window.briefreadArtifacts.pushUndo(state.brief);
      art(state.brief).links.splice(+btn.dataset.spDelLink, 1);
      window.briefreadArtifacts.recordEdit(state.brief, { elementId: 'links', elementType: 'link', detail: 'Removed reference link', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (btn.dataset.spDelAsset !== undefined && state.brief) {
      window.briefreadArtifacts.pushUndo(state.brief);
      art(state.brief).assets.splice(+btn.dataset.spDelAsset, 1);
      window.briefreadArtifacts.recordEdit(state.brief, { elementId: 'assets', elementType: 'image', detail: 'Removed visual asset', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (btn.dataset.spDelRow !== undefined && state.brief) {
      window.briefreadArtifacts.pushUndo(state.brief);
      art(state.brief).scopeTable.splice(+btn.dataset.spDelRow, 1);
      window.briefreadArtifacts.recordEdit(state.brief, { elementId: 'scope_table', elementType: 'table', detail: 'Removed table row', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (btn.dataset.spDelBtn !== undefined && state.brief) {
      window.briefreadArtifacts.pushUndo(state.brief);
      art(state.brief).buttons.splice(+btn.dataset.spDelBtn, 1);
      window.briefreadArtifacts.recordEdit(state.brief, { elementId: 'buttons', elementType: 'button', detail: 'Removed action button', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (btn.dataset.spDelQ && state.brief) {
      if (!confirm('Remove this question from the active questionnaire?')) return;
      const q = (state.brief.client_questions || []).find((x) => x.id === btn.dataset.spDelQ);
      if (q) {
        q.dismissed = true;
        window.briefreadArtifacts.recordEdit(state.brief, { elementId: q.id, elementType: 'text', detail: `Removed question ${q.id}`, dependents: ['questionnaire', 'files'] });
        paintStudioPane();
      }
      return;
    }

    const a = btn.dataset.spAction;
    if (!a) return;
    const b = state.brief;
    if (a === 'copySourceMessage' && b) {
      const source = String(b.original_request || '');
      if (source) {
        if (typeof copy === 'function') await copy(source);
        else await navigator.clipboard.writeText(source);
        splitNotice('Client message copied.');
      }
      return;
    }
    if (a === 'editSourceMessage' && b) {
      spState.sourceEditOpen = true;
      spState.sourceDraft = String(b.original_request || '');
      paintStudioPane();
      $('spSourceDraft')?.focus();
      return;
    }
    if (a === 'cancelSourceEdit') {
      spState.sourceEditOpen = false;
      spState.sourceDraft = '';
      paintStudioPane();
      return;
    }
    if (a === 'reanalyzeSource' && b) {
      const revisedSource = String($('spSourceDraft')?.value || '').trim();
      if (!revisedSource) { splitNotice('Add the client message before updating the brief.'); return; }
      state.text = revisedSource;
      state.context = '';
      state.files = [];
      state.brief = null;
      state.demo = false;
      spState.sourceEditOpen = false;
      spState.sourceDraft = '';
      if (typeof studioMessages !== 'undefined') {
        studioMessages.push({ id: 'm' + Date.now().toString(36), role: 'user', text: revisedSource });
        if (typeof paintStudioMessages === 'function') paintStudioMessages();
      }
      if (typeof startStudioAnalysis === 'function') startStudioAnalysis();
      else splitNotice('Brief analysis is unavailable right now. Your edited message is still in the chat.');
      return;
    }
    if (a === 'loadSample') {
      state.brief = demoBrief();
      state.demo = true;
      state.text = state.brief.original_request;
      window.briefreadStudioPreview.resetForNewBrief();
      studioResultReady = true;
      window.briefreadStudioPreview.openTab('preview');
      if (typeof pushAssistantReply === 'function') {
        pushAssistantReply('Loaded sample E-commerce website brief. All tabs are ready.', { meta: 'Local Sample · Instant', kind: 'analysis' });
      }
      return;
    }
    if (a === 'undo' && b) { if (window.briefreadArtifacts.undo(b)) { paintStudioPane(); splitNotice('Undid last change.'); } return; }
    if (a === 'redo' && b) { if (window.briefreadArtifacts.redo(b)) { paintStudioPane(); splitNotice('Redid change.'); } return; }
    if (a === 'saveAndExit') { toggleEditMode(false); return; }
    if (a === 'addPinnedComment' && b) {
      const inp = $('spPinCommentInput');
      const txt = String(inp?.value || '').trim();
      if (!txt) { splitNotice('Enter a comment before pinning.'); return; }
      const rec = art(b);
      rec.pinnedComments = rec.pinnedComments || [];
      rec.pinnedComments.unshift({
        id: 'cmt_' + Date.now().toString(36),
        elementId: spState.selectedElementId || 'brief:overview',
        comment: txt,
        status: 'draft',
        createdAt: new Date().toISOString(),
      });
      window.briefreadArtifacts.save(b);
      paintStudioPane();
      splitNotice('Comment saved. Copy your notes when you’re ready to share them.');
      return;
    }
    if (a === 'copyAgentQueue' && b) {
      const rec = art(b);
      const list = rec.pinnedComments || [];
      if (!list.length) return;
      const md = [
        `# Change Request Queue — ${getBriefTitle(b)}`,
        '> Exported from BriefReady Edit mode (not auto-sent to any external agent).',
        '',
        ...list.map((c, idx) => `${idx + 1}. **[${c.elementId}]** (${c.status}) — ${c.comment}`),
      ].join('\n');
      list.forEach((c) => { if (c.status === 'draft') c.status = 'copied_for_agent'; });
      window.briefreadArtifacts.save(b);
      await copy(md);
      paintStudioPane();
      splitNotice('Notes copied. Paste them into your coding assistant to request the changes.');
      return;
    }
    if (a === 'downloadAgentQueue' && b) {
      const rec = art(b);
      const list = rec.pinnedComments || [];
      if (!list.length) return;
      download('briefready-agent-changes.json', JSON.stringify({ title: getBriefTitle(b), exportedAt: new Date().toISOString(), sentToAgent: false, comments: list }, null, 2), 'application/json');
      splitNotice('Exported local agent change queue JSON.');
      return;
    }
    if (a === 'syncWithAi') { await requestAiSync(); return; }
    if (a === 'rejectSyncPatches') { spState.syncProposal = null; $('spSyncDialog')?.close(); splitNotice('Proposed AI edits rejected. Manual edits preserved.'); return; }
    if (a === 'applySyncPatches') { applySelectedSyncPatches(); return; }
    if (a === 'resyncLocal' && b) {
      const target = btn.dataset.spTarget;
      const rec = art(b);
      if (target === 'prompt') rec.customPrompt = null;
      if (target === 'questionnaire') rec.customQuestionnaire = null;
      if (target === 'readme') rec.customReadme = null;
      window.briefreadArtifacts.clearStale(b, target);
      paintStudioPane();
      splitNotice(`Refreshed ${target} from brief.`);
      return;
    }
    if (a === 'addEdge' && b) {
      const rec = art(b);
      window.briefreadArtifacts.pushUndo(b);
      rec.flowchartEdges.push({ id: 'e' + Date.now().toString(36), from: rec.flowchart[0]?.id || 'req', to: rec.flowchart[1]?.id || 'ev', label: 'Links to' });
      window.briefreadArtifacts.recordEdit(b, { elementId: 'flowchart_edges', elementType: 'flowchart_edge', detail: 'Added diagram connection', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (a === 'addLink' && b) {
      window.briefreadArtifacts.pushUndo(b);
      art(b).links.push({ id: 'lnk_' + Date.now().toString(36), label: 'New reference', url: '', note: '' });
      window.briefreadArtifacts.recordEdit(b, { elementId: 'links', elementType: 'link', detail: 'Added reference link', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (a === 'addAsset' && b) {
      window.briefreadArtifacts.pushUndo(b);
      art(b).assets.push({ id: 'img_' + Date.now().toString(36), title: 'New asset', url: '', alt: '' });
      window.briefreadArtifacts.recordEdit(b, { elementId: 'assets', elementType: 'image', detail: 'Added visual asset', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (a === 'addRow' && b) {
      window.briefreadArtifacts.pushUndo(b);
      art(b).scopeTable.push({ id: 'row_' + Date.now().toString(36), item: 'New item', owner: 'To be confirmed', status: 'Pending' });
      window.briefreadArtifacts.recordEdit(b, { elementId: 'scope_table', elementType: 'table', detail: 'Added table row', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (a === 'addButton' && b) {
      window.briefreadArtifacts.pushUndo(b);
      art(b).buttons.push({ id: 'btn_' + Date.now().toString(36), label: 'Open section', targetTab: 'prompt' });
      window.briefreadArtifacts.recordEdit(b, { elementId: 'buttons', elementType: 'button', detail: 'Added action button', dependents: ['files'] });
      paintStudioPane(); return;
    }
    if (a === 'addQuestion' && b) {
      const qText = prompt('Enter new client clarification question:');
      if (qText && qText.trim()) {
        const nextId = 'Q' + ((b.client_questions?.length || 0) + 1);
        b.client_questions = [...(b.client_questions || []), { id: nextId, question: qText.trim(), priority: 'medium', reason: 'Added manually by reviewer.', source_refs: [] }];
        art(b).customQuestionnaire = null;
        window.briefreadArtifacts.recordEdit(b, { elementId: nextId, elementType: 'text', detail: `Added question ${nextId}`, dependents: ['questionnaire', 'files'] });
        paintStudioPane();
      }
      return;
    }
    if (a === 'copyPrompt' && b) { await copy(getPromptContent(b)); splitNotice('Latest Prompt copied.'); }
    if (a === 'copyQuestionnaire' && b) { await copy(getQuestionnaireContent(b, true)); splitNotice(`Copied all ${active(b.client_questions).length} active question(s).`); }
    if (a === 'copyReadme' && b) { await copy(getReadmeContent(b)); splitNotice('Latest AI README copied.'); }
    if (a === 'downloadReadme' && b) { download('README.md', getReadmeContent(b), 'text/markdown'); splitNotice('README.md downloaded.'); }
    if (a === 'toggleCodeView') { spState.codeView = spState.codeView === 'preview' ? 'code' : 'preview'; paintStudioPane(); }
    if (a === 'formatJson' && b) {
      const f = getAllZipFiles(b).find((x) => x.path === spState.activeFile);
      if (f) {
        try {
          const pretty = JSON.stringify(JSON.parse(f.content), null, 2);
          art(b).fileOverrides[f.path] = pretty;
          window.briefreadArtifacts.save(b);
          paintStudioPane();
          splitNotice('JSON formatted.');
        } catch (err) {
          splitNotice('Cannot format invalid JSON: ' + err.message);
        }
      }
    }
    if (a === 'copyActiveFile' && b) {
      const f = getAllZipFiles(b).find((x) => x.path === spState.activeFile);
      if (f) { await copy(f.content); splitNotice(`Copied ${f.path}.`); }
    }
    if (a === 'downloadActiveFile' && b) {
      const f = getAllZipFiles(b).find((x) => x.path === spState.activeFile);
      if (f) { download(f.name, f.content, 'text/plain'); splitNotice(`Downloaded ${f.name}.`); }
    }
    if (a === 'copyAllZipFiles' && b) {
      await copy(getAllZipFiles(b).map((f) => `# ===== ${f.path} =====\n\n${f.content}`).join('\n\n'));
      splitNotice('All manifest files copied.');
    }
    if (a === 'downloadZip' && b) {
      const manifest = getAllZipFiles(b);
      download('briefread-project-pack.zip', zip(manifest.map((f) => ({ path: f.path, content: f.content }))));
      splitNotice(`ZIP downloaded (${manifest.length} files).`);
    }
    if (a === 'enhanceBlueprint' && b) {
      btn.disabled = true; btn.textContent = 'Enhancing…';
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
          paintStudioPane();
          splitNotice('Blueprint enhanced with live AI.');
        }
      } catch (err) {
        splitNotice(err?.message || 'AI enhancement unavailable.');
      } finally {
        if (btn.isConnected) { btn.disabled = false; btn.textContent = 'Enhance with AI'; }
      }
    }
    if (a === 'createShareLink' && b) {
      spState.shareBusy = true; spState.shareError = ''; openShareDialog();
      try {
        const payload = {
          brief_id: b.request_id || 'DRAFT',
          title: getBriefTitle(b),
          visibility: spState.shareConfig.visibility,
          expires_in_hours: Number(spState.shareConfig.expires_in_hours) || 72,
          include_source_request: Boolean(spState.shareConfig.include_source_request),
          sections: spState.shareConfig.sections.length ? spState.shareConfig.sections : ['overview'],
          snapshot: {
            project_type: b.decision_gate?.project_type || 'other',
            summary: getBriefSummary(b),
            ...(spState.shareConfig.include_source_request ? { original_request: b.original_request || '' } : {}),
            confirmed_items: active(b.confirmed_items).map((x) => ({
              id: x.id, category: x.category || 'Other', detail: x.detail, source_quote: x.source_quote || '', verified: Boolean(x.verified), human_approved: Boolean(x.human_approved),
            })),
            missing_decisions: active(b.missing_decisions).map((m) => ({
              id: m.id, field: m.field, status: m.status || 'To be confirmed', ...(m.resolved_value ? { resolved_value: m.resolved_value } : {}),
            })),
            client_questions: active(b.client_questions).map((q) => ({
              id: q.id, question: q.question, priority: q.priority || 'medium', ...(q.reason ? { reason: q.reason } : {}),
            })),
            exclusions: (typeof getEffectiveExclusions === 'function' ? getEffectiveExclusions(b) : []).filter((x) => !x.dismissed).map((e) => ({
              id: e.id || '', item: e.item, reason: e.reason || '',
            })),
            definition_of_done: active(b.definition_of_done).map((d) => ({
              id: d.id, text: d.text, checked: Boolean(d.checked), derived_from_item_ids: d.derived_from_item_ids || [],
            })),
            prompt: getPromptContent(b),
            readme: getReadmeContent(b),
          },
        };
        spState.shareResult = await post('/api/share', payload);
        splitNotice('Share link created.');
      } catch (err) {
        spState.shareResult = null;
        spState.shareError = err?.message || 'Share links are unavailable right now.';
      } finally {
        spState.shareBusy = false;
        openShareDialog();
      }
      return;
    }
    if (a === 'copyCreatedShareUrl' && spState.shareResult?.share_url) { await copy(spState.shareResult.share_url); splitNotice('Share link copied.'); }
    if (a === 'nativeShareLink' && spState.shareResult?.share_url) {
      try { await navigator.share({ title: getBriefTitle(b), url: spState.shareResult.share_url }); } catch {}
    }
    if (a === 'revokeShareLink' && spState.shareResult?.token) {
      try {
        await api('/api/share/' + encodeURIComponent(spState.shareResult.token), { method: 'DELETE' });
        spState.shareResult = null;
        spState.shareError = 'Share link revoked.';
        openShareDialog();
        splitNotice('Share link revoked.');
      } catch (err) {
        spState.shareError = err?.message || 'Could not revoke link.';
        openShareDialog();
      }
      return;
    }
    if (a === 'copyShareMd' && b) { await copy(markdown(spState.shareConfig.include_source_request)); splitNotice('Sanitized Markdown copied.'); }
    if (a === 'downloadShareJson' && b) {
      const data = structuredClone(b);
      if (!spState.shareConfig.include_source_request) delete data.original_request;
      download('briefread-share.json', JSON.stringify(data, null, 2), 'application/json');
      splitNotice('JSON snapshot downloaded.');
    }
    if (a === 'downloadReportHtml' && b) { download('briefread-scope-report.html', buildScopeReportHtml(b), 'text/html'); splitNotice('HTML scope report downloaded.'); }
    if (a === 'copyReportMd' && b) { await copy(markdown(false)); splitNotice('Report Markdown copied.'); }
    if (a === 'printReport' && b) {
      const win = window.open('', '_blank', 'width=900,height=700');
      if (win) { win.document.write(buildScopeReportHtml(b)); win.document.close(); win.print(); }
      else window.print();
    }
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'spIssueReportForm') return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const includeDiag = fd.get('include_diagnostics') === 'on';
    spState.reportBusy = true; spState.reportError = ''; spState.reportResult = null;
    openReportDialog();
    try {
      const payload = {
        category: String(fd.get('category') || 'bug'),
        severity: String(fd.get('severity') || 'medium'),
        description: String(fd.get('description') || '').trim(),
        page_context: state.page,
        brief_request_id: state.brief?.request_id || undefined,
        contact_email: String(fd.get('contact_email') || '').trim(),
        include_diagnostics: includeDiag,
        ...(includeDiag ? { diagnostics: { viewport: `${window.innerWidth}x${window.innerHeight}`, route: `#${state.page}` } } : {}),
      };
      spState.reportResult = await post('/api/reports', payload);
      splitNotice('Report submitted: ' + spState.reportResult.reference_id);
    } catch (err) {
      spState.reportError = err?.message || 'Issue reporting endpoint is unavailable.';
    } finally {
      spState.reportBusy = false;
      openReportDialog();
    }
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'spSourceDraft') { spState.sourceDraft = el.value; return; }
    const b = state.brief;
    if (!b) return;
    const rec = art(b);

    if (el.dataset.spMeta) {
      const prev = rec[el.dataset.spMeta];
      rec[el.dataset.spMeta] = el.value;
      spState.lastEditMeta = { elementId: el.dataset.spMeta, elementType: el.dataset.spMeta === 'customTitle' ? 'heading' : 'paragraph', prev, next: el.value };
      if (el.dataset.spMeta === 'customTitle') {
        b.custom_title = el.value;
        const hdr = $('spHeaderTitle'); if (hdr) hdr.textContent = el.value.trim() || getBriefTitle(b);
      }
      window.briefreadArtifacts.recordEdit(b, { field: el.dataset.spMeta, elementId: el.dataset.spMeta, elementType: el.dataset.spMeta === 'customTitle' ? 'heading' : 'paragraph', prev, next: el.value, detail: `Edited ${el.dataset.spMeta === 'customTitle' ? 'title' : 'summary'}`, dependents: ['prompt', 'readme', 'files'] });
    }
    if (el.dataset.spFlowTitle !== undefined) {
      const idx = +el.dataset.spFlowTitle;
      const prev = rec.flowchart[idx].title;
      rec.flowchart[idx].title = el.value;
      window.briefreadArtifacts.recordEdit(b, { elementId: `node_${idx}`, elementType: 'flowchart_node', prev, next: el.value, detail: `Renamed flowchart stage ${idx + 1}`, dependents: ['files'] });
    }
    if (el.dataset.spFlowSub !== undefined) {
      const idx = +el.dataset.spFlowSub;
      rec.flowchart[idx].sub = el.value;
      window.briefreadArtifacts.save(b);
    }
    if (el.dataset.spEdgeLabel !== undefined) {
      rec.flowchartEdges[+el.dataset.spEdgeLabel].label = el.value;
      window.briefreadArtifacts.save(b);
    }
    if (el.dataset.spLinkLabel !== undefined) { rec.links[+el.dataset.spLinkLabel].label = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spLinkUrl !== undefined) { rec.links[+el.dataset.spLinkUrl].url = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spLinkNote !== undefined) { rec.links[+el.dataset.spLinkNote].note = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spAssetTitle !== undefined) { rec.assets[+el.dataset.spAssetTitle].title = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spAssetUrl !== undefined) { rec.assets[+el.dataset.spAssetUrl].url = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spAssetAlt !== undefined) { rec.assets[+el.dataset.spAssetAlt].alt = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spRowItem !== undefined) { rec.scopeTable[+el.dataset.spRowItem].item = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spRowOwner !== undefined) { rec.scopeTable[+el.dataset.spRowOwner].owner = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spBtnLabel !== undefined) { rec.buttons[+el.dataset.spBtnLabel].label = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spNotesList) { rec.notesList = el.value.split('\n').map((s) => s.trim()).filter(Boolean); window.briefreadArtifacts.save(b); }
    if (el.dataset.spReqDetail) {
      const item = (b.confirmed_items || []).find((x) => x.id === el.dataset.spReqDetail);
      if (item) {
        const prev = item.detail;
        item.detail = el.value; item.human_edited = true; item.human_approved = false;
        spState.lastEditMeta = { elementId: item.id, elementType: 'text', prev, next: el.value };
        window.briefreadArtifacts.recordEdit(b, { field: `req:${item.id}`, elementId: item.id, elementType: 'text', prev, next: el.value, detail: `Edited requirement ${item.id}`, dependents: ['prompt', 'readme', 'files'] });
      }
    }
    if (el.dataset.spDecVal) {
      const m = (b.missing_decisions || []).find((x) => x.id === el.dataset.spDecVal);
      if (m) {
        m.resolved_value = el.value; m.human_edited = true;
        window.briefreadArtifacts.recordEdit(b, { field: `dec:${m.id}`, elementId: m.id, elementType: 'text', next: el.value, detail: `Updated decision ${m.field}`, dependents: ['prompt', 'questionnaire', 'readme', 'files'] });
      }
    }
    if (el.dataset.spQText) {
      const q = (b.client_questions || []).find((x) => x.id === el.dataset.spQText);
      if (q) {
        q.question = el.value;
        rec.customQuestionnaire = null;
        window.briefreadArtifacts.save(b);
      }
    }
    if (el.dataset.spExclItem) {
      if (!Array.isArray(b.exclusions) && typeof getEffectiveExclusions === 'function') b.exclusions = getEffectiveExclusions(b);
      const ex = (b.exclusions || []).find((x, i) => String(x.id || i) === el.dataset.spExclItem);
      if (ex) { ex.item = el.value; window.briefreadArtifacts.save(b); }
    }
    if (el.dataset.spDocEdit) {
      const kind = el.dataset.spDocEdit;
      if (kind === 'prompt') rec.customPrompt = el.value;
      if (kind === 'questionnaire') rec.customQuestionnaire = el.value;
      if (kind === 'readme') rec.customReadme = el.value;
      window.briefreadArtifacts.recordEdit(b, { field: kind, elementId: kind, elementType: 'text', detail: `Edited ${kind} manually`, dependents: ['files'] });
    }
    if (el.dataset.spCodeEdit) {
      rec.fileOverrides[el.dataset.spCodeEdit] = el.value;
      window.briefreadArtifacts.save(b);
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    const b = state.brief;
    if (el.id === 'spShareIncludeSrc') { spState.shareConfig.include_source_request = el.checked; openShareDialog(); return; }
    if (el.id === 'spShareVisibility') { spState.shareConfig.visibility = el.value; return; }
    if (el.id === 'spShareExpiry') { spState.shareConfig.expires_in_hours = Number(el.value); return; }
    if (el.dataset.spShareSec) {
      const sec = el.dataset.spShareSec;
      const cur = new Set(spState.shareConfig.sections);
      if (el.checked) cur.add(sec); else cur.delete(sec);
      spState.shareConfig.sections = [...cur];
      return;
    }
    if (!b) return;
    const rec = art(b);
    if (el.dataset.spLayout) {
      const key = el.dataset.spLayout;
      rec.layout[key] = el.type === 'checkbox' ? el.checked : el.value;
      window.briefreadArtifacts.save(b);
      paintStudioPane();
    }
    if (el.dataset.spEdgeFrom !== undefined) { rec.flowchartEdges[+el.dataset.spEdgeFrom].from = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spEdgeTo !== undefined) { rec.flowchartEdges[+el.dataset.spEdgeTo].to = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spRowStatus !== undefined) { rec.scopeTable[+el.dataset.spRowStatus].status = el.value; window.briefreadArtifacts.save(b); }
    if (el.dataset.spBtnTarget !== undefined) { rec.buttons[+el.dataset.spBtnTarget].targetTab = el.value; window.briefreadArtifacts.save(b); }
  });
})();
