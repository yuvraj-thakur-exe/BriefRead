/* Native zero-iframe Split Studio tabbed canvas powered by BriefReadArtifacts single source of truth.
 * 5 canonical tabs:
 *   1. Preview       — Full unified Brief + Requirement Intelligence + Decisions + Questions + DoD + Option A/B + Plan + Scope Table
 *   2. Tasks         — Prompt-driven Kanban (To Do, In Progress, In Review, Done) synced automatically from brief
 *   3. Questionnaire — Dedicated 3-format Client Questionnaire (Short, Standard, Detailed)
 *   4. Docs          — Project Prompt & AI README (safe Markdown preview + raw edit)
 *   5. Code / ZIP    — Tailored IDE file tree, syntax highlighting, editor & byte-for-byte ZIP export */
(function () {
  const initialPendingTab = window.__brPendingStudioTab || '';
  if (initialPendingTab) { try { delete window.__brPendingStudioTab; } catch { window.__brPendingStudioTab = ''; } }
  const TAB_ALIASES = {
    intelligence: 'preview',
    planner: 'preview',
    aitools: 'ai-tools',
    'ai-tools': 'ai-tools',
    prompt: { tab: 'docs', doc: 'prompt' },
    readme: { tab: 'docs', doc: 'readme' },
  };
  const DEFAULT_EXAMPLE_REQUEST = 'Need a modern website ASAP. It should have a home page, menu and contact page. Online orders if possible. Budget is around 40k.';
  const PV_CATEGORIES = [
    'Deliverables', 'Pages / Screens', 'Features', 'Design / Style', 'Content',
    'Timeline', 'Budget', 'Technical Constraints', 'Acceptance Criteria', 'Other',
  ];
  const spState = {
    tab: 'preview', // preview | tasks | questionnaire | docs | code
    docTab: 'prompt', // prompt | readme
    reviewFilter: 'all', // all | confirmed | unclear | missing | vague
    contextTab: 'scope', // scope | plan | assets | activity
    addReqOpen: false,
    editingItemId: '',
    analysisBusy: false,
    analysisMode: '', // hybrid_ai | rule_fallback | verified_rules
    intakeText: DEFAULT_EXAMPLE_REQUEST,
    editMode: false,
    highlightedReqId: '',
    pulseTimer: 0,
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
    shareErrorCode: '',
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

  function pvIcon(name, size = 14) {
    const shapes = {
      check: '<path d="m5 12 4 4L19 6"/>',
      x: '<path d="M18 6 6 18M6 6l12 12"/>',
      alert: '<path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
      gap: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.8-2.5 2-2.5 4M12 17h.01"/>',
      scan: '<path d="M4 7V4h3M17 4h3v3M4 17v3h3M17 20h3v-3M8 12h8"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
      trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
      chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
      copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>',
      download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
    };
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name] || ''}</svg>`;
  }

  function findSourceSpan(source, quote) {
    const q = String(quote || '').trim();
    const s = String(source || '');
    if (!q || !s) return null;
    if (window.briefreadReqIntel?.findQuoteOffset) {
      return window.briefreadReqIntel.findQuoteOffset(s, q);
    }
    const idx = s.indexOf(q);
    if (idx !== -1) return { start: idx, end: idx + q.length, verificationStatus: 'verified_exact' };
    const lowIdx = s.toLowerCase().indexOf(q.toLowerCase());
    if (lowIdx !== -1) return { start: lowIdx, end: lowIdx + q.length, verificationStatus: 'verified_normalized' };
    return null;
  }

  function buildUnifiedItems(b) {
    const source = String(b?.original_request || '');
    const items = [];
    active(b?.confirmed_items).forEach((c) => {
      const quote = String(c.source_quote || '').trim();
      const span = quote ? findSourceSpan(source, quote) : null;
      const verified = Boolean(span);
      items.push({
        id: c.id,
        kind: 'confirmed_list',
        status: verified ? 'confirmed' : 'unclear',
        verified,
        category: c.category || 'Deliverables',
        title: c.detail || 'Requirement',
        quote: verified ? quote : '',
        span,
        explanation: verified
          ? 'Verified verbatim in the original client request.'
          : 'No exact matching quote found in original text — review before approving.',
        question: verified ? '' : 'Can you confirm this requirement explicitly?',
        approved: Boolean(c.human_approved),
        rejected: Boolean(c.human_rejected),
        edited: Boolean(c.human_edited),
        raw: c,
      });
    });
    active(b?.unclear_items).forEach((u) => {
      const term = String(u.term || '').trim();
      const span = term ? findSourceSpan(source, term) : null;
      items.push({
        id: u.id,
        kind: 'unclear_list',
        status: 'unclear',
        verified: Boolean(span),
        category: u.category || 'Features',
        title: term ? `Clarify “${term}”` : (u.reason || 'Unclear wording'),
        quote: span ? term : '',
        span,
        explanation: u.reason || 'Ambiguous, approximate, or conditional wording needs confirmation.',
        question: u.suggested_question || (term ? `What specifically do you mean by “${term}”?` : ''),
        vague: true,
        raw: u,
      });
    });
    active(b?.missing_decisions).forEach((m) => {
      const resolved = Boolean((m.resolved_value || '').trim());
      items.push({
        id: m.id,
        kind: 'missing_list',
        status: resolved ? 'confirmed' : 'missing',
        verified: resolved,
        category: m.category || 'Other',
        title: m.field || 'Missing decision',
        quote: '',
        span: null,
        explanation: m.why_it_matters || 'Not mentioned in the original client request.',
        question: resolved ? '' : (m.suggested_question || `Could you confirm ${(m.field || 'this detail').toLowerCase()}?`),
        resolvedValue: m.resolved_value || '',
        reviewerNote: m.reviewer_note || '',
        approved: resolved,
        raw: m,
      });
    });
    return items;
  }

  function renderUnifiedSourceHtml(source, items) {
    if (!source) return '<span class="sp-muted">No client message saved for this brief yet.</span>';
    const anns = [];
    items.forEach((it) => {
      if (it.span && it.span.end > it.span.start && it.status !== 'missing') {
        anns.push({ id: it.id, start: it.span.start, end: Math.min(it.span.end, source.length), status: it.status });
      }
    });
    if (!anns.length) return esc(source).replace(/\n/g, '<br>');
    const bounds = Array.from(new Set([0, source.length, ...anns.flatMap((a) => [a.start, a.end])])).sort((a, b) => a - b);
    let html = '';
    for (let i = 0; i < bounds.length - 1; i++) {
      const s = bounds[i];
      const e = bounds[i + 1];
      const txt = esc(source.slice(s, e)).replace(/\n/g, '<br>');
      const cov = anns.filter((a) => a.start <= s && a.end >= e);
      if (!cov.length) { html += txt; continue; }
      const primary = cov.some((c) => c.status === 'unclear') ? 'unclear' : 'confirmed';
      const ids = Array.from(new Set(cov.map((c) => c.id)));
      const focused = ids.includes(spState.highlightedReqId);
      html += `<mark role="button" tabindex="0" class="pv-hl is-${primary}${focused ? ' is-pulse' : ''}" data-pv-jump-card="${esc(ids[0])}" data-pv-ids="${esc(ids.join(','))}" title="Linked to: ${esc(ids.join(', '))}">${txt}</mark>`;
    }
    return html;
  }

  function focusUnifiedItem(id, target) {
    spState.highlightedReqId = id;
    spState.selectedElementId = id;
    clearTimeout(spState.pulseTimer);
    paintStudioPane();
    requestAnimationFrame(() => {
      const sel = target === 'source'
        ? `.pv-hl[data-pv-ids*="${CSS.escape(id)}"]`
        : `#pv-card-${CSS.escape(id)}`;
      document.querySelector(sel)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    });
    spState.pulseTimer = setTimeout(() => {
      if (spState.highlightedReqId === id) {
        spState.highlightedReqId = '';
        paintStudioPane();
      }
    }, 2400);
  }

  async function runUnifiedAnalysis(rawText) {
    const clean = String(rawText || '').trim();
    if (!clean) { splitNotice('Paste a client message before running analysis.'); return; }
    if (spState.analysisBusy) return;
    spState.analysisBusy = true;
    spState.intakeText = clean;
    paintStudioPane();
    try {
      const existingHuman = state.brief?.original_request === clean
        ? active(state.brief.confirmed_items).filter((x) => x.human_approved || x.human_edited).map((x) => ({
            id: x.id, title: x.detail, statement: x.detail, status: 'confirmed', category: x.category || 'Deliverables',
            evidence: x.source_quote ? [{ quote: x.source_quote, ...(findSourceSpan(clean, x.source_quote) || { start: 0, end: 0 }) }] : [],
            reviewed: Boolean(x.human_approved), edited: Boolean(x.human_edited), sourceType: 'human',
          }))
        : undefined;
      const snap = window.briefreadReqIntel?.analyzeLive
        ? await window.briefreadReqIntel.analyzeLive(clean, 'auto', existingHuman)
        : (window.briefreadReqIntel?.analyzeSync ? window.briefreadReqIntel.analyzeSync(clean) : null);
      if (!snap) throw new Error('Analyzer unavailable');

      const prevBrief = state.brief?.original_request === clean ? state.brief : null;
      const resolvedMap = new Map(active(prevBrief?.missing_decisions).map((m) => [String(m.field || '').toLowerCase(), m]));
      const approvedQuotes = new Set(active(prevBrief?.confirmed_items).filter((c) => c.human_approved).map((c) => String(c.source_quote || '').toLowerCase()));

      const reqs = (snap.requirements || []).filter((r) => r.status === 'confirmed' && r.evidence?.length);
      const unclear = (snap.requirements || []).filter((r) => r.status === 'unclear');
      const missing = snap.missingItems || [];

      const nextBrief = {
        ...(prevBrief || {}),
        request_id: prevBrief?.request_id || ('REQ_' + Date.now().toString(36)),
        original_request: clean,
        decision_gate: {
          ...(prevBrief?.decision_gate || {}),
          project_type: snap.projectType || 'website',
          completeness_score: (snap.readinessScore || 30) / 100,
        },
        confirmed_items: reqs.map((r, i) => {
          const q = r.evidence?.[0]?.quote || '';
          return {
            id: r.id || `C${i + 1}`,
            category: r.category || 'Deliverables',
            detail: r.title || r.statement,
            source_quote: q,
            human_approved: Boolean(r.reviewed || approvedQuotes.has(q.toLowerCase())),
            human_edited: Boolean(r.edited),
          };
        }),
        unclear_items: unclear.map((u, i) => ({
          id: u.id || `U${i + 1}`,
          category: u.category || 'Features',
          term: u.evidence?.[0]?.quote || u.title,
          reason: u.explanation || 'Needs clarification before confirming scope.',
          suggested_question: u.suggestedQuestion || '',
        })),
        missing_decisions: missing.map((m, i) => {
          const prevM = resolvedMap.get(String(m.title || '').toLowerCase());
          return {
            id: m.id || `M${i + 1}`,
            category: m.category || 'Other',
            field: m.title || m.statement,
            why_it_matters: m.explanation || 'Not mentioned in the original client request.',
            suggested_question: m.suggestedQuestion || '',
            resolved_value: prevM?.resolved_value || '',
            reviewer_note: prevM?.reviewer_note || '',
          };
        }),
        client_questions: (snap.questions || []).map((q, i) => ({
          id: q.id || `Q${i + 1}`,
          question: q.question,
          priority: q.priority || 'medium',
          reason: q.reason || '',
          source_refs: q.sourceIds || [],
        })),
        exclusions: prevBrief?.exclusions || [],
        risk_alerts: prevBrief?.risk_alerts || [],
        definition_of_done: prevBrief?.definition_of_done || [],
      };
      state.brief = nextBrief;
      if (!Array.isArray(nextBrief.definition_of_done) || !nextBrief.definition_of_done.length) {
        nextBrief.definition_of_done = reqs.slice(0, 6).map((r, i) => ({
          id: `DOD_${i + 1}`,
          text: `Deliver & verify: ${r.title || r.statement}`,
          checked: false,
          source_refs: [r.id || `C${i + 1}`],
        }));
      }
      nextBrief.sample_tasks = buildAutoBriefTasks(nextBrief);
      state.text = clean;
      state.demo = false;
      spState.analysisMode = snap.analysisMode || 'verified_rules';
      spState.sourceEditOpen = false;
      if (typeof buildInstantBlueprint === 'function') state.blueprint = buildInstantBlueprint(nextBrief);
      window.briefreadArtifacts.save(nextBrief);
      if (window.briefreadPersistence) window.briefreadPersistence.autoSaveBrief(nextBrief, false);
      const label = spState.analysisMode === 'hybrid_ai' ? 'Hybrid AI + Rules' : 'Verified Rules';
      splitNotice(`Analysis complete (${label}) — ${reqs.length} confirmed, ${unclear.length} unclear, ${missing.length} missing.`);
    } catch (err) {
      splitNotice(err?.message || 'Could not run analysis.');
    } finally {
      spState.analysisBusy = false;
      paintStudioPane();
    }
  }

  function renderEmptyState() {
    const mergedPlan = window.briefreadPlanner?.renderPlannerTab ? window.briefreadPlanner.renderPlannerTab(null) : '';
    return `<div class="pv-shell">
      <div class="pv-empty-wrap">
        <section class="pv-empty-card">
          <span class="pv-empty-eyebrow">Unified Preview &amp; Requirement Intelligence</span>
          <h2>Every word is accounted for.</h2>
          <p>Paste any client request in any language. BriefReady extracts verified facts with exact source quotes, flags unclear terms, detects missing decisions, and syncs Tasks, Docs, and Code / ZIP automatically.</p>
          <textarea id="pvIntakeText" class="pv-intake-textarea" maxlength="20000" aria-label="Client request to analyze" placeholder="Paste any client email, WhatsApp message, or project notes...">${esc(spState.intakeText)}</textarea>
          <div class="pv-empty-actions">
            <button type="button" class="secondary sp-sm-btn" data-sp-action="loadSample">Load Sample Project</button>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button type="button" class="secondary sp-sm-btn" data-xaction="back">Back</button>
              <button type="button" class="primary sp-sm-btn" data-sp-action="analyzeIntake" ${spState.analysisBusy ? 'disabled' : ''}>${pvIcon('scan', 14)} ${spState.analysisBusy ? 'Analyzing clauses…' : 'Analyze Requirements'}</button>
            </div>
          </div>
        </section>
        ${mergedPlan}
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

  function renderPreviewTab(b) {
    if (!b) return renderEmptyState();
    const rec = art(b);
    const editing = spState.editMode;
    const source = String(b.original_request || '');
    const allItems = buildUnifiedItems(b);
    const confirmedItems = allItems.filter((x) => x.status === 'confirmed');
    const unclearItems = allItems.filter((x) => x.status === 'unclear');
    const missingItems = allItems.filter((x) => x.status === 'missing');
    const approvedCount = confirmedItems.filter((x) => x.approved).length;
    const excl = typeof getEffectiveExclusions === 'function' ? getEffectiveExclusions(b).filter((x) => !x.dismissed) : [];
    const risks = active(b.risk_alerts);
    const questions = active(b.client_questions);
    const comments = Array.isArray(rec.pinnedComments) ? rec.pinnedComments : (rec.pinnedComments = []);

    const findSignalValue = (catRx, termRx, preferUnclear = false) => {
      const confHit = confirmedItems.find((x) => catRx.test(x.category) || termRx.test(x.title) || termRx.test(x.quote));
      const uncHit = unclearItems.find((u) => catRx.test(u.category) || termRx.test(u.quote) || termRx.test(u.title));
      const missHit = missingItems.find((m) => catRx.test(m.category) || termRx.test(m.title));
      if (preferUnclear && uncHit) return `${uncHit.quote || uncHit.title} (clarify)`;
      if (confHit) return confHit.quote || confHit.title;
      if (uncHit) return `${uncHit.quote || uncHit.title} (clarify)`;
      if (missHit && missHit.resolvedValue) return missHit.resolvedValue;
      return 'To be confirmed';
    };
    const detectLangLabel = (txt) => {
      if (/[\u0900-\u097F]/.test(txt)) return 'Hindi / Devanagari';
      if (/[\u0980-\u09FF]/.test(txt)) return 'Bengali';
      if (/[\u0B80-\u0BFF]/.test(txt)) return 'Tamil';
      if (/[\u0600-\u06FF]/.test(txt)) return 'Arabic';
      if (/[\u3040-\u30FF]/.test(txt)) return 'Japanese';
      if (/[\u4E00-\u9FFF]/.test(txt)) return 'Chinese';
      if (/\b(hai|nahi|chahiye|banwana|karna|aur|bhi|paisa|jaldi)\b/i.test(txt)) return 'Hinglish / Bilingual';
      return 'English';
    };
    const budgetSignal = findSignalValue(/\bBudget\b/i, /\b(budget|cost|price|fee|around\s+\d|\d+\s*k\b|₹|\$|usd|inr|rupees?)\b/i, true);
    const deadlineSignal = findSignalValue(/\b(Timeline|Constraint)\b/i, /\b(deadline|timeline|target date|delivery date|due date|asap|soon|urgent\w*|next week|next month|next quarter|\d+\s*(?:days?|weeks?|months?))\b/i, true);
    const platformSignal = findSignalValue(/\b(Platform|Deliverable)\b/i, /\b(website|mobile|ios|android|web|responsive|shopify|saas|video|reel|e-?commerce)\b/i, false);
    const inputLangLabel = detectLangLabel(source);
    const briefTasksCount = getBriefBoardTasks(b).length;

    const rd = window.briefreadSamples?.computeBriefReadiness ? window.briefreadSamples.computeBriefReadiness(b) : null;
    const readinessScore = rd ? rd.score : Math.round((confirmedItems.length / Math.max(1, confirmedItems.length + unclearItems.length + missingItems.length)) * 100);
    const rdClass = readinessScore >= 75 ? 'is-high' : readinessScore >= 40 ? '' : 'is-low';
    const modeLabel = spState.analysisMode === 'hybrid_ai' ? 'Hybrid AI + Rules' : spState.analysisMode === 'rule_fallback' ? 'Verified Rules' : 'Source-linked';
    const projType = title(b?.decision_gate?.project_type || 'website');

    const gUser = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
    const bannerHtml = state.demo
      ? `<div class="pv-banner is-sample" role="status">
          <div class="pv-banner-copy"><strong>Interactive sample brief</strong><span>Click any phrase or card to jump between exact quotes, test edits, and preview exports.</span></div>
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <button type="button" class="primary sp-sm-btn" data-sp-action="duplicateSample">Use as starting point</button>
            ${!gUser ? '<button type="button" class="secondary sp-sm-btn" data-sp-action="duplicateSampleSignedIn">Sign in to save</button>' : ''}
          </div>
        </div>`
      : (!gUser
        ? `<div class="pv-banner" role="status">
            <div class="pv-banner-copy"><strong>Guest mode</strong><span>Edits stay local in this browser. Sign in with Google anytime to save across sessions.</span></div>
            <button type="button" class="secondary sp-sm-btn" data-setup-action="signin-page">Sign in to save</button>
          </div>`
        : '');

    const syncBannerHtml = rec.staleArtifacts.length
      ? `<div class="pv-banner is-sync" role="status">
          <div class="pv-banner-copy"><strong>Edits ready to sync</strong><span>Out of sync: ${esc(rec.staleArtifacts.join(', '))}</span></div>
          <button type="button" class="primary sp-sm-btn" data-sp-action="syncWithAi" ${spState.syncBusy ? 'disabled' : ''}>${spState.syncBusy ? 'Syncing…' : 'Sync with AI'}</button>
        </div>`
      : '';

    const filteredItems = allItems.filter((it) => {
      if (spState.reviewFilter === 'all') return true;
      if (spState.reviewFilter === 'vague') return Boolean(it.vague || it.category === 'Design / Style');
      return it.status === spState.reviewFilter;
    });

    const boardCardsHtml = filteredItems.length
      ? filteredItems.map((it) => {
          const isEditing = spState.editingItemId === it.id;
          const isHl = spState.highlightedReqId === it.id;
          if (isEditing) {
            return `<article class="pv-card is-${it.status}" id="pv-card-${esc(it.id)}">
              <div class="pv-add-form" style="border:0;padding:0;background:transparent">
                <input data-pv-ed-title="${esc(it.id)}" value="${esc(it.kind === 'unclear_list' ? (it.raw.term || '') : (it.kind === 'missing_list' ? (it.raw.field || '') : (it.raw.detail || '')))}" placeholder="Requirement title">
                <textarea rows="2" data-pv-ed-note="${esc(it.id)}" placeholder="Reasoning / explanation">${esc(it.explanation)}</textarea>
                <div class="row" style="gap:6px;flex-wrap:wrap">
                  <select data-pv-ed-cat="${esc(it.id)}" style="flex:1 1 160px">${PV_CATEGORIES.map((c) => `<option value="${esc(c)}" ${it.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
                  <button type="button" class="secondary sp-sm-btn" data-pv-cancel-edit="1">Cancel</button>
                  <button type="button" class="primary sp-sm-btn" data-pv-save-edit="${esc(it.id)}" data-pv-kind="${esc(it.kind)}">Save</button>
                </div>
              </div>
            </article>`;
          }
          const statusLbl = it.status === 'confirmed' ? 'CONFIRMED' : it.status === 'unclear' ? 'UNCLEAR' : 'MISSING';
          const statusIco = it.status === 'confirmed' ? 'check' : it.status === 'unclear' ? 'alert' : 'gap';
          const stateBadge = it.approved ? '<span class="pv-chip-meta is-ok">Approved</span>' : it.rejected ? '<span class="pv-chip-meta">Skipped</span>' : it.edited ? '<span class="pv-chip-meta">Edited</span>' : '';
          return `<article class="pv-card is-${it.status}${it.rejected ? ' is-rejected' : ''}${isHl ? ' is-pulse' : ''}" id="pv-card-${esc(it.id)}" data-sp-select="${esc(it.id)}">
            <div class="pv-card-top">
              <span class="pv-status is-${it.status}">${pvIcon(statusIco, 11)} ${statusLbl}</span>
              <span class="pv-chip-meta">${esc(it.category)}</span>
              ${stateBadge}
              <div class="pv-card-tools">
                <button type="button" class="pv-icon-btn" data-sp-ask-line="${esc(it.quote || it.title)}" data-sp-ask-id="${esc(it.id)}" title="Ask AI about this item" aria-label="Ask AI">${pvIcon('chat', 12)}</button>
                ${it.kind === 'confirmed_list' ? `<button type="button" class="pv-icon-btn${it.approved ? ' is-active' : ''}" data-sp-toggle-approve="${esc(it.id)}" title="${it.approved ? 'Approved' : 'Approve requirement'}" aria-label="Approve">${pvIcon('check', 12)}</button>` : ''}
                ${it.kind === 'confirmed_list' ? `<button type="button" class="pv-icon-btn${it.rejected ? ' is-reject-active' : ''}" data-sp-toggle-reject="${esc(it.id)}" title="${it.rejected ? 'Restore' : 'Skip / Reject'}" aria-label="Reject">${pvIcon('x', 12)}</button>` : ''}
                <button type="button" class="pv-icon-btn" data-pv-edit-item="${esc(it.id)}" title="Edit item" aria-label="Edit">${pvIcon('edit', 12)}</button>
                <button type="button" class="pv-icon-btn is-danger" data-pv-del-item="${esc(it.id)}" data-pv-kind="${esc(it.kind)}" title="Delete item" aria-label="Delete">${pvIcon('trash', 12)}</button>
              </div>
            </div>
            <div class="pv-card-title">${esc(it.title)}</div>
            ${it.quote
              ? `<button type="button" class="pv-quote-btn" data-pv-jump-src="${esc(it.id)}" title="Highlight quote in client message">Evidence: “${esc(it.quote)}”</button>`
              : (it.status === 'missing' ? '<span class="pv-no-quote">Not present in original request — no fabricated quote.</span>' : (it.resolvedValue ? `<span class="pv-chip-meta is-ok">Answer: ${esc(it.resolvedValue)}</span>` : ''))}
            <p class="pv-card-note">${esc(it.explanation)}</p>
            ${it.question ? `<p class="pv-card-q"><strong>Question:</strong> ${esc(it.question)}</p>` : ''}
            ${it.kind === 'missing_list' ? `<div class="pv-card-actions">
              <button type="button" class="pv-mini-btn" data-sp-quick-resolve="${esc(it.id)}">${it.resolvedValue ? 'Edit answer' : 'Mark resolved'}</button>
              <button type="button" class="pv-mini-btn" data-sp-dec-note="${esc(it.id)}">${it.reviewerNote ? 'Edit note' : 'Add note'}</button>
              <button type="button" class="pv-mini-btn" data-sp-gen-q="${esc(it.id)}">Send to Docs</button>
            </div>` : ''}
          </article>`;
        }).join('')
      : '<div class="pv-empty-inline">No items match this filter yet. Try switching filters or adding a requirement above.</div>';

    const dod = active(b.definition_of_done);
    const dodDone = dod.filter((d) => d.checked).length;
    const verifiedPct = rd ? rd.verifiedPct : (confirmedItems.length ? 100 : 0);
    const approvedPct = confirmedItems.length ? Math.round((approvedCount / confirmedItems.length) * 100) : 0;
    const resolvedDecisionsCount = missingItems.filter((m) => m.resolvedValue).length;
    const resolvedPct = missingItems.length ? Math.round((resolvedDecisionsCount / missingItems.length) * 100) : 100;
    const dodPct = dod.length ? Math.round((dodDone / dod.length) * 100) : 0;
    const nextHint = rd?.nextHint || (missingItems.length > resolvedDecisionsCount ? 'Confirm open client decisions before locking budget or timeline.' : 'Approve verified items before generating final handoff docs.');
    const optA = b.option_a || {
      title: 'Option A · Lean Phase 1',
      summary: confirmedItems.length
        ? `Core verified scope (${confirmedItems.slice(0, 3).map((x) => x.title).join(', ')})`
        : 'Core confirmed deliverables only — unconfirmed items deferred.',
      items: confirmedItems.slice(0, 4).map((x) => x.title),
    };
    const optB = b.option_b || {
      title: 'Option B · Full Requested Scope',
      summary: 'Includes Phase 1 core plus conditional/unclear items once client confirms open decisions.',
      items: [...confirmedItems.slice(0, 3).map((x) => x.title), ...unclearItems.slice(0, 3).map((u) => `${u.title} (pending clarity)`)],
    };

    const editToolbarHtml = editing
      ? `<div class="pv-banner" role="toolbar" aria-label="Editor controls">
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <button type="button" class="secondary sp-sm-btn" data-sp-action="undo" ${rec.undoStack.length ? '' : 'disabled'}>Undo</button>
            <button type="button" class="secondary sp-sm-btn" data-sp-action="redo" ${rec.redoStack.length ? '' : 'disabled'}>Redo</button>
            <select class="sp-inline-select" data-sp-layout="density" aria-label="Layout density">
              <option value="comfortable" ${rec.layout.density === 'comfortable' ? 'selected' : ''}>Comfortable</option>
              <option value="compact" ${rec.layout.density === 'compact' ? 'selected' : ''}>Compact</option>
            </select>
          </div>
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <button type="button" class="secondary sp-sm-btn" data-sp-action="syncWithAi" ${spState.syncBusy ? 'disabled' : ''}>Sync with AI</button>
            <button type="button" class="primary sp-sm-btn" data-sp-action="saveAndExit">Save &amp; Done</button>
          </div>
        </div>`
      : '';

    const fullDetailsSectionsHtml = `
      <div class="pv-context-grid">
        <section class="pv-context-card">
          <h4>Open Decisions (${missingItems.filter((m) => !m.resolvedValue).length}/${missingItems.length}) <button type="button" class="pv-mini-btn" data-sp-tab="questionnaire">Questionnaire →</button></h4>
          ${missingItems.length ? `<div class="stack" style="gap:8px">${missingItems.map((m) => `<div class="sp-item compact">
            <div class="row" style="justify-content:space-between;gap:8px;align-items:center">
              <strong>${esc(m.title)}</strong>
              <span class="sp-status-pill ${m.resolvedValue ? 'is-approved' : 'is-pending'}">${m.resolvedValue ? 'Confirmed' : 'To be confirmed'}</span>
            </div>
            ${m.explanation ? `<small class="sp-muted">${esc(m.explanation)}</small>` : ''}
            ${m.resolvedValue ? `<span class="sp-dec-val ok">${esc(m.resolvedValue)}</span>` : ''}
            ${m.reviewerNote ? `<small class="sp-dec-note">Note: ${esc(m.reviewerNote)}</small>` : ''}
            <div class="row" style="gap:5px;flex-wrap:wrap;margin-top:4px">
              <button type="button" class="pv-mini-btn" data-sp-quick-resolve="${esc(m.id)}">${m.resolvedValue ? 'Edit answer' : 'Mark resolved'}</button>
              <button type="button" class="pv-mini-btn" data-sp-dec-note="${esc(m.id)}">${m.reviewerNote ? 'Edit note' : 'Add note'}</button>
              <button type="button" class="pv-mini-btn" data-sp-gen-q="${esc(m.id)}">Add question</button>
            </div>
          </div>`).join('')}</div>` : '<div class="pv-empty-inline">All key decisions are confirmed.</div>'}
        </section>

        <section class="pv-context-card">
          <h4>Questions for Your Client (${questions.length}) <button type="button" class="pv-mini-btn" data-sp-tab="questionnaire">View All &amp; Copy →</button></h4>
          ${questions.length ? `<div class="stack" style="gap:6px">${questions.slice(0, 6).map((q, qi) => `<div class="sp-item compact">
            <div class="row" style="justify-content:space-between;gap:6px"><small class="sp-muted">Q${qi + 1} · ${esc(title(q.priority || 'medium'))}</small></div>
            <p class="sp-item-main" style="margin:2px 0 0;font-size:12.5px">${esc(q.question)}</p>
          </div>`).join('')}${questions.length > 6 ? `<small class="sp-muted">+${questions.length - 6} more in Questionnaire tab</small>` : ''}</div>` : '<div class="pv-empty-inline">No open questions remaining.</div>'}
        </section>

        <section class="pv-context-card">
          <h4>Words That Need Clarity &amp; Risks (${unclearItems.length + risks.length})</h4>
          <ul class="pv-context-list">
            ${unclearItems.map((u) => `<li><strong>${esc(u.quote || u.title)}:</strong> ${esc(u.explanation)}</li>`).join('')}
            ${risks.map((rk) => `<li><strong>Risk — ${esc(rk.title)}:</strong> ${esc(rk.reason)}</li>`).join('')}
            ${(!unclearItems.length && !risks.length) ? '<li>No ambiguous wording or risk alerts detected.</li>' : ''}
          </ul>
        </section>

        <section class="pv-context-card">
          <h4>Not Included / Exclusions (${excl.length})</h4>
          ${excl.length ? `<div class="stack" style="gap:6px">${excl.map((ex, i) => `<div class="sp-item compact">${editing
            ? `<input type="text" class="sp-inline-input small" data-sp-excl-item="${esc(ex.id || i)}" value="${esc(ex.item)}" aria-label="Exclusion ${i + 1}">`
            : `<p class="sp-item-main" style="margin:0;font-size:12.5px">${esc(ex.item)}</p>`}</div>`).join('')}</div>` : '<div class="pv-empty-inline">No explicit exclusions listed yet.</div>'}
        </section>

        <section class="pv-context-card">
          <h4>Definition of Done (${dodDone}/${dod.length}) ${editing ? '<button type="button" class="pv-mini-btn" data-pv-action="addDod">+ Add DoD</button>' : ''}</h4>
          ${dod.length ? `<div class="stack" style="gap:6px">${dod.map((d) => `<label class="row" style="gap:8px;align-items:flex-start;font-size:12.5px;cursor:pointer">
            <input type="checkbox" data-pv-dod-check="${esc(d.id)}" ${d.checked ? 'checked' : ''} style="margin-top:2px">
            <span style="${d.checked ? 'text-decoration:line-through;opacity:.65' : ''}">${esc(d.text)}</span>
          </label>`).join('')}</div>` : '<div class="pv-empty-inline">Confirm requirements to generate acceptance checklist items.</div>'}
        </section>

        <section class="pv-context-card">
          <h4>Scope Options (Option A vs Option B)</h4>
          <div class="stack" style="gap:8px">
            <div class="sp-item compact">
              <strong>${esc(optA.title || 'Option A · Lean MVP')}</strong>
              <small class="sp-muted">${esc(optA.summary || '')}</small>
              ${(optA.items || []).length ? `<ul class="pv-context-list" style="margin-top:4px">${(optA.items || []).slice(0, 4).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
            </div>
            <div class="sp-item compact">
              <strong>${esc(optB.title || 'Option B · Full Scope')}</strong>
              <small class="sp-muted">${esc(optB.summary || '')}</small>
              ${(optB.items || []).length ? `<ul class="pv-context-list" style="margin-top:4px">${(optB.items || []).slice(0, 4).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
            </div>
          </div>
        </section>

        <section class="pv-context-card" style="grid-column:1/-1">
          <h4>Scope Matrix Table (${rec.scopeTable.length}) ${editing ? '<button type="button" class="pv-mini-btn" data-sp-action="addRow">+ Add row</button>' : ''}</h4>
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
      </div>

      ${window.briefreadPlanner?.renderPlannerTab ? window.briefreadPlanner.renderPlannerTab(b) : ''}

      <div class="pv-context-grid">
        <div class="pv-context-card">
          <h4>Reference Links (${rec.links.length}) ${editing ? '<button type="button" class="pv-mini-btn" data-sp-action="addLink">+ Add</button>' : ''}</h4>
          ${rec.links.length ? rec.links.map((lnk, i) => {
            const safeHref = window.briefreadArtifacts.sanitizeUrl(lnk.url);
            return editing
              ? `<div class="stack" style="gap:4px"><input class="sp-inline-input small" data-sp-link-label="${i}" value="${esc(lnk.label)}" placeholder="Label"><input class="sp-inline-input small" data-sp-link-url="${i}" value="${esc(lnk.url)}" placeholder="https://..."></div>`
              : `<div style="font-size:12.5px">${safeHref ? `<a href="${esc(safeHref)}" target="_blank" rel="noopener noreferrer">${esc(lnk.label || safeHref)}</a>` : `<strong>${esc(lnk.label)}</strong>`}${lnk.note ? ` <span class="sp-muted">— ${esc(lnk.note)}</span>` : ''}</div>`;
          }).join('') : '<div class="pv-empty-inline">No reference links yet.</div>'}
        </div>
        <div class="pv-context-card">
          <h4>Visual Assets (${rec.assets.length}) ${editing ? '<button type="button" class="pv-mini-btn" data-sp-action="addAsset">+ Add</button>' : ''}</h4>
          ${rec.assets.length ? rec.assets.map((as, i) => editing
            ? `<div class="stack" style="gap:4px"><input class="sp-inline-input small" data-sp-asset-title="${i}" value="${esc(as.title)}" placeholder="Title"><input class="sp-inline-input small" data-sp-asset-url="${i}" value="${esc(as.url)}" placeholder="Image URL"></div>`
            : `<div style="font-size:12.5px"><strong>${esc(as.title)}</strong> <span class="sp-muted">${esc(as.alt || '')}</span></div>`).join('') : '<div class="pv-empty-inline">No assets attached yet.</div>'}
        </div>
        <div class="pv-context-card" style="grid-column:1/-1">
          <h4>Review Notes &amp; Audit (${comments.length} notes · ${rec.auditEvents.length} events) <button type="button" class="pv-mini-btn" data-sp-action="copyAgentQueue" ${comments.length ? '' : 'disabled'}>Copy notes</button></h4>
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <input type="text" id="spPinCommentInput" class="sp-inline-input grow" placeholder="Add a review note for this brief..." aria-label="Pinned review comment">
            <button type="button" class="primary sp-sm-btn" data-sp-action="addPinnedComment">Save note</button>
          </div>
          ${comments.length ? `<ul class="pv-context-list">${comments.map((cm) => `<li><strong>${esc(cm.elementId)}:</strong> ${esc(cm.comment)}</li>`).join('')}</ul>` : ''}
          ${rec.auditEvents.length ? `<ul class="pv-context-list">${rec.auditEvents.slice(0, 5).map((ev) => `<li><strong>${esc(ev.actor)}</strong> — ${esc(ev.detail)}</li>`).join('')}</ul>` : ''}
        </div>
      </div>`;

    return `<div class="pv-shell">
      ${editToolbarHtml}
      ${bannerHtml}
      ${syncBannerHtml}

      <header class="pv-hero">
        <div class="pv-hero-left">
          <div class="pv-eyebrow-row">
            <span class="pv-badge-meta">${esc(projType)}</span>
            <span class="pv-badge-meta is-ai">${esc(modeLabel)}</span>
            ${rec.baseline_locked ? '<span class="pv-badge-meta">Baseline locked</span>' : ''}
            ${rec.updatedAt || b.savedAt ? `<span>Updated ${esc(new Date(rec.updatedAt || b.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}</span>` : ''}
          </div>
          ${editing
            ? `<input type="text" class="sp-inline-h1" data-sp-meta="customTitle" value="${esc(getBriefTitle(b))}" aria-label="Project title">
               <textarea class="sp-inline-textarea" rows="2" data-sp-meta="customSummary" aria-label="Project summary">${esc(getBriefSummary(b))}</textarea>`
            : `<h2>${esc(getBriefTitle(b))}</h2><p class="pv-hero-summary">${esc(getBriefSummary(b))}</p>`}
        </div>
        <div class="pv-hero-right">
          <span class="pv-readiness ${rdClass}"><span class="pv-readiness-dot"></span>${readinessScore}% Ready</span>
          <button type="button" class="secondary sp-sm-btn" data-sp-action="editSourceMessage">${pvIcon('edit', 13)} Edit Source</button>
          <button type="button" class="primary sp-sm-btn" data-sp-action="reanalyzeWithIntel" ${spState.analysisBusy ? 'disabled' : ''}>${pvIcon('scan', 13)} ${spState.analysisBusy ? 'Analyzing…' : 'Analyze Clauses'}</button>
        </div>
      </header>

      <div class="pv-kpis" role="region" aria-label="Evidence classification summary">
        <button type="button" class="pv-kpi${spState.reviewFilter === 'confirmed' ? ' active' : ''}" data-pv-filter="confirmed">
          <span class="pv-kpi-top"><span>Confirmed</span><span class="pv-dot is-confirmed"></span></span>
          <span class="pv-kpi-val"><strong>${confirmedItems.length}</strong><small>${approvedCount} approved</small></span>
        </button>
        <button type="button" class="pv-kpi${spState.reviewFilter === 'unclear' ? ' active' : ''}" data-pv-filter="unclear">
          <span class="pv-kpi-top"><span>Unclear</span><span class="pv-dot is-unclear"></span></span>
          <span class="pv-kpi-val"><strong>${unclearItems.length}</strong><small>Needs clarity</small></span>
        </button>
        <button type="button" class="pv-kpi${spState.reviewFilter === 'missing' ? ' active' : ''}" data-pv-filter="missing">
          <span class="pv-kpi-top"><span>Missing</span><span class="pv-dot is-missing"></span></span>
          <span class="pv-kpi-val"><strong>${missingItems.length}</strong><small>Not mentioned</small></span>
        </button>
        <button type="button" class="pv-kpi" data-pv-filter="all">
          <span class="pv-kpi-top"><span>Exclusions &amp; Risks</span><span class="pv-dot is-excluded"></span></span>
          <span class="pv-kpi-val"><strong>${excl.length + risks.length}</strong><small>Show all items</small></span>
        </button>
      </div>

      <section class="pv-snapshot-band" aria-label="Project constraints and readiness breakdown">
        <div class="pv-snapshot-grid">
          <div class="pv-snap-tile">
            <span>Timeline &amp; Deadline</span>
            <strong>${esc(deadlineSignal)}</strong>
          </div>
          <div class="pv-snap-tile">
            <span>Budget Cap</span>
            <strong>${esc(budgetSignal)}</strong>
          </div>
          <div class="pv-snap-tile">
            <span>Platform &amp; Output</span>
            <strong>${esc(platformSignal)}</strong>
          </div>
          <div class="pv-snap-tile">
            <span>Source Language &amp; Tasks</span>
            <strong>${esc(inputLangLabel)} · ${briefTasksCount} task${briefTasksCount === 1 ? '' : 's'}</strong>
          </div>
        </div>
        <div class="pv-readiness-panel">
          <div class="pv-readiness-bars">
            <div class="pv-bar-item"><span>Quote Verification</span><b>${verifiedPct}%</b><div><i style="width:${verifiedPct}%"></i></div></div>
            <div class="pv-bar-item"><span>Human Approval</span><b>${approvedPct}%</b><div><i style="width:${approvedPct}%"></i></div></div>
            <div class="pv-bar-item"><span>Decision Clarity</span><b>${resolvedPct}%</b><div><i style="width:${resolvedPct}%"></i></div></div>
            <div class="pv-bar-item"><span>DoD Progress</span><b>${dodPct}%</b><div><i style="width:${dodPct}%"></i></div></div>
          </div>
          <div class="pv-next-step">
            <span>Next recommended step</span>
            <strong>${esc(nextHint)}</strong>
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <button type="button" class="pv-mini-btn is-highlight" data-sp-tab="ai-tools">Best AI Tools (12) →</button>
              <button type="button" class="pv-mini-btn" data-sp-tab="tasks">Tasks (${briefTasksCount}) →</button>
              <button type="button" class="pv-mini-btn" data-sp-tab="questionnaire">Questionnaire (${questions.length}) →</button>
              <button type="button" class="pv-mini-btn" data-sp-tab="docs">Docs →</button>
              <button type="button" class="pv-mini-btn" data-sp-tab="code">Code / ZIP →</button>
            </div>
          </div>
        </div>
      </section>

      <section class="pv-workbench" id="spUnifiedBoard" aria-label="Unified source tracing and requirement review">
        <div class="pv-pane pv-source-pane">
          <div class="pv-pane-head">
            <div class="pv-pane-title">
              <span class="pv-pane-kicker">Source</span>
              <h3>Client Message</h3>
            </div>
            <div class="row" style="gap:6px">
              <button type="button" class="pv-mini-btn" data-sp-action="copySourceMessage" ${source ? '' : 'disabled'}>${pvIcon('copy', 12)} Copy</button>
              <button type="button" class="pv-mini-btn" data-sp-action="${spState.sourceEditOpen ? 'cancelSourceEdit' : 'editSourceMessage'}">${spState.sourceEditOpen ? 'Cancel' : 'Edit'}</button>
            </div>
          </div>
          <div class="pv-legend">
            <span><i class="is-confirmed"></i>Confirmed</span>
            <span><i class="is-unclear"></i>Unclear</span>
          </div>
          ${spState.sourceEditOpen
            ? `<div class="pv-add-form">
                <textarea id="spSourceDraft" rows="8" maxlength="20000" aria-label="Edit client message">${esc(spState.sourceDraft)}</textarea>
                <div class="row" style="gap:6px;justify-content:flex-end">
                  <button type="button" class="secondary sp-sm-btn" data-sp-action="cancelSourceEdit">Cancel</button>
                  <button type="button" class="primary sp-sm-btn" data-sp-action="reanalyzeSource" ${spState.analysisBusy ? 'disabled' : ''}>${spState.analysisBusy ? 'Analyzing…' : 'Save & Re-analyze'}</button>
                </div>
              </div>`
            : `<div class="pv-source-box">${renderUnifiedSourceHtml(source, allItems)}</div>`}
          <p class="pv-source-hint">Click any highlighted phrase to jump to its requirement card. Green marks verified exact quotes; amber marks vague, conditional, or approximate wording.</p>
        </div>

        <div class="pv-pane">
          <div class="pv-pane-head">
            <div class="pv-pane-title">
              <h3>Review Board</h3>
              <small>${filteredItems.length} of ${allItems.length}</small>
            </div>
            <button type="button" class="pv-mini-btn" data-sp-action="toggleAddReq">${pvIcon('plus', 12)} Add item</button>
          </div>
          <div class="pv-filters" role="tablist" aria-label="Filter requirements">
            ${[['all', 'All'], ['confirmed', 'Confirmed'], ['unclear', 'Unclear'], ['missing', 'Missing'], ['vague', 'Vague']].map(([id, lbl]) => `<button type="button" role="tab" aria-selected="${spState.reviewFilter === id}" class="pv-filter-btn${spState.reviewFilter === id ? ' active' : ''}" data-pv-filter="${id}">${lbl}</button>`).join('')}
          </div>
          ${spState.addReqOpen ? `<form id="pvAddReqForm" class="pv-add-form">
            <input name="title" placeholder="Requirement or missing decision title" required>
            <input name="quote" placeholder="Exact quote from client message (required for Confirmed)">
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <select name="status" style="flex:1 1 130px"><option value="unclear">Unclear</option><option value="confirmed">Confirmed</option><option value="missing">Missing</option></select>
              <select name="category" style="flex:1 1 160px">${PV_CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select>
              <button type="submit" class="primary sp-sm-btn">Add</button>
            </div>
          </form>` : ''}
          <div class="pv-board-scroll">${boardCardsHtml}</div>
        </div>
      </section>

      <section class="pv-context" aria-label="Full brief details and plan">
        ${fullDetailsSectionsHtml}
      </section>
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
          ${isQ ? '<button type="button" class="secondary" data-sp-action="openClientsWithBrief">Draft in Clients &amp; Messages →</button>' : ''}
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
        <aside class="sp-tree" aria-label="Project package file tree">
          <div class="sp-tree-head"><span>Project Files (${files.length})</span><small>${Math.max(1, Math.round(totalBytes / 1024))} KB</small></div>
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
            </div>
          </div>
          ${jsonWarning ? `<div class="sp-inline-error" role="alert">${esc(jsonWarning)}</div>` : ''}
          ${viewerBody}
        </section>
      </div>
      <div class="sp-bottom-bar">
        <span class="sp-muted">${files.length} files · Preview matches downloadable ZIP · Sensitive values omitted</span>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="secondary" data-sp-action="copyAllZipFiles">Copy All Docs</button>
          <button type="button" class="primary" data-sp-action="downloadZip">${icon('download', 15)} Download ZIP</button>
        </div>
      </div>
    </div>`;
  }

  function buildAutoBriefTasks(b) {
    if (!b) return [];
    const tasks = [];
    const conf = active(b.confirmed_items);
    const unclear = active(b.unclear_items);
    const missing = active(b.missing_decisions);
    const dod = active(b.definition_of_done);

    if (conf.length) {
      tasks.push({
        id: 'BT_DONE_AUDIT',
        title: `Source quotes verified (${conf.length} confirmed item${conf.length === 1 ? '' : 's'})`,
        status: 'done',
        priority: 'medium',
        ref: conf[0]?.id || 'Source',
      });
    }
    missing.filter((m) => (m.resolved_value || '').trim()).forEach((m, i) => {
      tasks.push({
        id: `BT_M_DONE_${i}`,
        title: `Confirmed ${m.field}: ${m.resolved_value}`,
        status: 'done',
        priority: 'low',
        ref: m.id,
      });
    });
    dod.filter((d) => d.checked).forEach((d, i) => {
      tasks.push({
        id: `BT_DOD_DONE_${i}`,
        title: d.text,
        status: 'done',
        priority: 'medium',
        ref: d.id,
      });
    });

    missing.filter((m) => !(m.resolved_value || '').trim()).slice(0, 4).forEach((m, i) => {
      tasks.push({
        id: `BT_M_${i}`,
        title: `Confirm with client: ${m.field}`,
        status: 'todo',
        priority: 'high',
        ref: m.id,
      });
    });
    unclear.slice(0, 4).forEach((u, i) => {
      tasks.push({
        id: `BT_U_${i}`,
        title: `Clarify unclear phrase: “${u.term || u.reason}”`,
        status: 'in_review',
        priority: 'high',
        ref: u.id,
      });
    });
    conf.forEach((item, i) => {
      const status = item.human_approved ? 'in_progress' : (i < 2 ? 'todo' : 'in_review');
      tasks.push({
        id: `BT_E_${i}`,
        title: item.detail,
        status,
        priority: item.human_approved ? 'high' : 'medium',
        ref: item.id,
      });
    });
    dod.filter((d) => !d.checked).slice(0, 3).forEach((d, i) => {
      tasks.push({
        id: `BT_DOD_${i}`,
        title: d.text,
        status: 'todo',
        priority: 'medium',
        ref: d.id,
      });
    });
    return tasks;
  }

  function getBriefBoardTasks(b) {
    if (!b) return [];
    if (!Array.isArray(b.sample_tasks) || !b.sample_tasks.length) {
      const ws = (window.briefreadWorkspaceTasks?.list?.() || []).filter((t) => t.project_id === b.request_id);
      if (ws.length) return ws;
      b.sample_tasks = buildAutoBriefTasks(b);
    }
    return b.sample_tasks;
  }

  function renderBriefTasksTab(b) {
    if (!b) return renderEmptyState();
    const list = getBriefBoardTasks(b);
    const cols = [['todo', 'To Do'], ['in_progress', 'In Progress'], ['in_review', 'In Review'], ['done', 'Done']];
    const prios = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['urgent', 'Urgent']];
    return `<div class="sp-doc-pane">
      <div class="sp-doc-pane-head">
        <div>
          <h3>Tasks &amp; Next Actions (${list.length})</h3>
          <p class="sp-muted">Auto-generated from your prompt, verified quotes, unclear items, and open decisions for ${esc(getBriefTitle(b))}.</p>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="secondary sp-sm-btn" data-sp-action="refreshBriefTasks" title="Regenerate tasks from latest brief">Sync from Brief</button>
          <button type="button" class="secondary sp-sm-btn" data-xnav="tasks" title="Open full workspace Kanban board">Open Board →</button>
          <button type="button" class="primary sp-sm-btn" data-sp-action="addBriefTask">+ Add task</button>
        </div>
      </div>
      <div class="sp-tasks-grid">
        ${cols.map(([st, lbl]) => {
          const items = list.filter((t) => t.status === st);
          return `<section class="sp-task-col" aria-label="${esc(lbl)}">
            <header class="sp-task-col-head"><strong>${esc(lbl)}</strong><span>${items.length}</span></header>
            <div class="sp-task-col-body">
              ${items.length ? items.map((t) => `<article class="sp-task-card">
                <div class="row" style="justify-content:space-between;gap:6px;align-items:center">
                  ${t.ref ? `<button type="button" class="sp-id sp-ref-jump" data-sp-jump-ref="${esc(t.ref)}" title="Jump to ${esc(t.ref)} in Preview">${esc(t.ref)}</button>` : '<span></span>'}
                  <select class="sp-inline-select sp-prio-select" data-sp-task-priority="${esc(t.id)}" aria-label="Priority for ${esc(t.title)}">
                    ${prios.map(([pid, plbl]) => `<option value="${pid}" ${(t.priority || 'medium') === pid ? 'selected' : ''}>${plbl}</option>`).join('')}
                  </select>
                </div>
                <p class="sp-task-title">${esc(t.title)}</p>
                <div class="sp-task-actions">
                  <select class="sp-inline-select grow" data-sp-task-status="${esc(t.id)}" aria-label="Status for ${esc(t.title)}">
                    ${cols.map(([sid, slbl]) => `<option value="${sid}" ${t.status === sid ? 'selected' : ''}>${slbl}</option>`).join('')}
                  </select>
                  <button type="button" class="secondary sp-sm-btn" data-sp-edit-task="${esc(t.id)}" title="Edit task title">Edit</button>
                  <button type="button" class="sp-icon-mini" data-sp-del-task="${esc(t.id)}" aria-label="Delete task" title="Delete task">×</button>
                </div>
              </article>`).join('') : '<p class="sp-muted" style="font-size:12px">No tasks here yet.</p>'}
            </div>
          </section>`;
        }).join('')}
      </div>
    </div>`;
  }

  function renderDocsTab(b) {
    if (!b) return renderEmptyState();
    const stale = art(b).staleArtifacts || [];
    const items = [
      ['prompt', 'Project Prompt'],
      ['readme', 'AI README'],
    ];
    return `<div class="sp-docs-shell">
      <div class="sp-docs-nav" role="tablist" aria-label="Handoff documents">
        ${items.map(([id, lbl]) => {
          const activeDoc = spState.docTab === id;
          const isStale = stale.includes(id);
          return `<button type="button" role="tab" aria-selected="${activeDoc}" class="sp-docs-nav-btn ${activeDoc ? 'active' : ''}" data-sp-doc-tab="${id}">${lbl}${isStale ? '<i class="sp-mod-dot" title="Out of sync with brief edits"></i>' : ''}</button>`;
        }).join('')}
      </div>
      ${renderDocTab(b, spState.docTab)}
    </div>`;
  }

  const TAB_RENDERERS = {
    preview: (b) => renderPreviewTab(b),
    'ai-tools': (b) => (window.briefreadPlanner?.renderAiToolsTab ? window.briefreadPlanner.renderAiToolsTab(b) : renderEmptyState()),
    tasks: (b) => renderBriefTasksTab(b),
    questionnaire: (b) => renderDocTab(b, 'questionnaire'),
    docs: (b) => renderDocsTab(b),
    code: (b) => renderCodeTab(b),
  };

  function paintStudioPane() {
    const root = $('spNativePane');
    if (!root) return;
    root.classList.toggle('mobile-view', spState.mobileView);
    const tab = TAB_RENDERERS[spState.tab] ? spState.tab : 'preview';
    const stale = state.brief ? art(state.brief).staleArtifacts : [];
    const docsStale = stale.some((x) => x === 'prompt' || x === 'questionnaire' || x === 'readme');
    document.querySelectorAll('.split-tabs [data-sp-tab]').forEach((btn) => {
      const target = btn.dataset.spTab;
      const isSel = target === tab;
      const isStale = target === 'docs' ? docsStale : stale.includes(target === 'code' ? 'files' : target);
      btn.classList.toggle('selected', isSel);
      btn.classList.toggle('has-stale', isStale);
      btn.setAttribute('aria-selected', String(isSel));
    });
    const editBtn = $('spEditToggle');
    if (editBtn) {
      editBtn.classList.toggle('active', spState.editMode);
      editBtn.innerHTML = spState.editMode ? `${STUDIO_SVGS.eye} Preview` : `${icon('file', 15)} Edit & comment`;
    }
    const hdrTitle = $('spHeaderTitle');
    if (hdrTitle) hdrTitle.textContent = state.brief ? getBriefTitle(state.brief) : 'New Session';
    const tasksTabBtn = document.querySelector('.split-tabs [data-sp-tab="tasks"]');
    if (tasksTabBtn) {
      const cnt = state.brief ? getBriefBoardTasks(state.brief).length : (window.briefreadWorkspaceTasks?.list?.()?.length || 0);
      tasksTabBtn.textContent = cnt ? `Tasks (${cnt})` : 'Tasks';
    }

    root.innerHTML = TAB_RENDERERS[tab](state.brief);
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
      <label class="check-line"><input type="checkbox" id="spShareIncludeSrc" ${cfg.include_source_request ? 'checked' : ''}> Include original client message <span class="muted">(off by default for privacy)</span></label>
      ${spState.shareError ? `<div class="notice error" role="alert">${esc(spState.shareError)}</div>` : ''}
      ${res ? `<div class="sp-share-created stack">
        <strong>Share link created (${esc(res.visibility)})</strong>
        <input type="text" readonly value="${esc(res.share_url)}" aria-label="Created share URL">
        <small class="muted">${res.expires_at ? `Expires: ${esc(new Date(res.expires_at).toLocaleString())}` : 'Read-only snapshot embedded in URL — no server storage used.'}</small>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="primary" data-sp-action="copyCreatedShareUrl">Copy Link</button>
          ${navigator.share ? '<button type="button" class="secondary" data-sp-action="nativeShareLink">Share…</button>' : ''}
          ${res.portable ? '' : '<button type="button" class="secondary" data-sp-action="revokeShareLink">Revoke Link</button>'}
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

  function encodePortableSnapshot(payload) {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return 'snap_' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodePortableSnapshot(token) {
    if (!token || !token.startsWith('snap_')) return null;
    try {
      const b64 = token.slice(5).replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
      const bin = atob(b64 + pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch { return null; }
  }

  function renderSharedView(token) {
    if (!token) return heading('Shared brief', 'No share token supplied.') + '<div class="card panel">Return to workspace to open a brief.</div>';
    if (token.startsWith('snap_')) {
      const snapDoc = decodePortableSnapshot(token);
      if (!snapDoc || typeof snapDoc !== 'object') {
        return heading('Shared brief', 'Invalid snapshot link') + '<div class="card panel stack"><p class="muted">This share link appears incomplete or damaged.</p><button type="button" class="secondary" data-nav="dashboard">Open workspace</button></div>';
      }
      spState.sharedCache[token] = { data: snapDoc };
    }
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
    return heading(esc(d.title || 'Shared brief'), `Read-only ${esc(d.visibility || 'shared')} snapshot${d.expires_at ? ` · Expires ${esc(new Date(d.expires_at).toLocaleString())}` : ''}`) +
      `<div class="view-stack">
        ${snap.summary ? `<section class="card panel stack"><p>${esc(snap.summary)}</p></section>` : ''}
        ${snap.original_request ? `<section class="card panel stack"><h2>Original Client Request</h2><p>${esc(snap.original_request)}</p></section>` : ''}
        ${(snap.confirmed_items || []).length ? `<section class="card panel stack"><h2>Requirements (${snap.confirmed_items.length})</h2>${snap.confirmed_items.map((x) => `<div class="quote"><strong>${esc(x.id)}:</strong> ${esc(x.detail)}${x.source_quote ? `<p class="muted">“${esc(x.source_quote)}”</p>` : ''}</div>`).join('')}</section>` : ''}
        ${(snap.missing_decisions || []).length ? `<section class="card panel stack"><h2>Open Decisions (${snap.missing_decisions.length})</h2><ul>${snap.missing_decisions.map((m) => `<li><strong>${esc(m.field)}:</strong> ${esc(m.resolved_value || m.status || 'To be confirmed')}</li>`).join('')}</ul></section>` : ''}
        ${(snap.client_questions || []).length ? `<section class="card panel stack"><h2>Client Questions (${snap.client_questions.length})</h2><ol>${snap.client_questions.map((q) => `<li>${esc(q.question)}</li>`).join('')}</ol></section>` : ''}
        ${(snap.exclusions || []).length ? `<section class="card panel stack"><h2>Explicit Exclusions (${snap.exclusions.length})</h2><ul>${snap.exclusions.map((e) => `<li>${esc(e.item)}</li>`).join('')}</ul></section>` : ''}
        ${(snap.definition_of_done || []).length ? `<section class="card panel stack"><h2>Definition of Done (${snap.definition_of_done.length})</h2><ul>${snap.definition_of_done.map((item) => `<li>${item.checked ? '[x]' : '[ ]'} ${esc(item.text)}</li>`).join('')}</ul></section>` : ''}
      </div>`;
  }

  window.briefreadStudioPreview = {
    state: spState,
    openTab(tab) {
      if (tab === 'plugins') {
        if (typeof go === 'function') go('workspace-clients');
        return;
      }
      const mapped = TAB_ALIASES[tab];
      if (mapped && typeof mapped === 'object') {
        spState.tab = mapped.tab;
        spState.docTab = mapped.doc;
      } else {
        spState.tab = TAB_RENDERERS[mapped || tab] ? (mapped || tab) : 'preview';
      }
      if (tab === 'planner') {
        spState.contextTab = 'plan';
      }
      if (typeof studioProcessing !== 'undefined' && studioProcessing) {
        processingRun++;
        studioProcessing = false;
      }
      waitingForReview = false;
      if (typeof paintStudioWait === 'function') paintStudioWait();
      paintStudioPane();
      if (tab === 'planner') {
        requestAnimationFrame(() => document.getElementById('spPlanSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      } else if (tab === 'intelligence') {
        requestAnimationFrame(() => document.getElementById('spUnifiedBoard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      }
    },
    syncAutoTasks(b) {
      if (!b) return;
      b.sample_tasks = buildAutoBriefTasks(b);
      window.briefreadArtifacts.save(b);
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
    setEdit(on) {
      spState.editMode = Boolean(on);
      if (state.brief) spState.tab = 'preview';
      paintStudioPane();
    },
    setQFormat(fmt) {
      spState.qFormat = fmt;
      if (state.brief) art(state.brief).customQuestionnaire = null;
      paintStudioPane();
    },
    openShare: openShareDialog,
    openReport: openReportDialog,
    renderSharedView,
    getAllZipFiles,
    getWorkspaceSnapshot() {
      const b = state.brief;
      const tasks = window.briefreadWorkspaceTasks?.list?.() || [];
      const ct = typeof clientTools === 'function' ? clientTools() : null;
      const zipFiles = b ? getAllZipFiles(b) : [];
      const activeFileObj = zipFiles.find((f) => f.path === spState.activeFile) || zipFiles[0] || null;
      const plannerCtx = window.briefreadPlanner?.detectWorkContext ? window.briefreadPlanner.detectWorkContext(b) : null;
      return {
        active_tab: spState.tab || 'preview',
        preview_summary: b
          ? `${getBriefTitle(b)} · ${active(b.confirmed_items).filter((x) => x.human_approved).length}/${active(b.confirmed_items).length} approved, ${active(b.missing_decisions).filter((m) => !(m.resolved_value || '').trim()).length} open decisions, ${active(b.unclear_items).length} unclear, ${active(b.definition_of_done).length} DoD`
          : 'No active brief loaded yet.',
        planner_summary: plannerCtx ? `Category: ${plannerCtx.label}` : '',
        prompt_text: b ? getPromptContent(b).slice(0, 5500) : '',
        questionnaire_text: b ? getQuestionnaireContent(b, true).slice(0, 4500) : '',
        readme_text: b ? getReadmeContent(b).slice(0, 5500) : '',
        code_manifest: zipFiles.length
          ? `Files (${zipFiles.length}): ${zipFiles.map((f) => f.path).join(', ')}${activeFileObj ? `\n\nActive File (${activeFileObj.path}):\n${String(activeFileObj.content || '').slice(0, 2200)}` : ''}`
          : '',
        plugins_state: ct
          ? `Active channel: ${ct.channel}; contacts saved: ${(ct.contacts || []).length}; draft length: ${(ct.draft || '').length} chars${ct.draft ? `\nCurrent draft:\n${ct.draft.slice(0, 1400)}` : ''}`
          : '',
        tasks_summary: tasks.length
          ? (() => {
              const order = [['todo', 'To Do'], ['in_progress', 'In Progress'], ['in_review', 'In Review'], ['done', 'Done'], ['backlog', 'Backlog']];
              const groups = order.map(([st, lbl]) => {
                const list = tasks.filter((t) => t.status === st);
                return list.length ? `${lbl} (${list.length}): ${list.slice(0, 6).map((t) => t.title).join('; ')}` : `${lbl} (0)`;
              });
              return `Kanban Memory (${tasks.length} total) — ${groups.join(' | ')}`;
            })()
          : 'Kanban Memory (0 tasks across Backlog, To Do, In Progress, In Review, Done).',
      };
    },
    setPromptContent(nextText) {
      if (!state.brief || !String(nextText || '').trim()) return false;
      const rec = art(state.brief);
      window.briefreadArtifacts.pushUndo(state.brief);
      const prev = getPromptContent(state.brief);
      rec.customPrompt = String(nextText).trim();
      window.briefreadArtifacts.recordEdit(state.brief, { field: 'prompt_text', elementId: 'prompt_doc', elementType: 'markdown', prev: prev.slice(0, 200), next: rec.customPrompt.slice(0, 200), detail: 'Agent optimized Project Prompt', dependents: [] });
      window.briefreadArtifacts.save(state.brief);
      paintStudioPane();
      return true;
    },
    setReadmeContent(nextText) {
      if (!state.brief || !String(nextText || '').trim()) return false;
      const rec = art(state.brief);
      window.briefreadArtifacts.pushUndo(state.brief);
      const prev = getReadmeContent(state.brief);
      rec.customReadme = String(nextText).trim();
      window.briefreadArtifacts.recordEdit(state.brief, { field: 'readme_text', elementId: 'readme_doc', elementType: 'markdown', prev: prev.slice(0, 200), next: rec.customReadme.slice(0, 200), detail: 'Agent optimized AI README', dependents: [] });
      window.briefreadArtifacts.save(state.brief);
      paintStudioPane();
      return true;
    },
  };

  document.addEventListener('click', async (e) => {
    const markReq = e.target.closest('[data-sp-mark-req]');
    if (markReq && state.brief) {
      const reqId = markReq.dataset.spMarkReq;
      spState.highlightedReqId = reqId;
      spState.selectedElementId = 'req:' + reqId;
      paintStudioPane();
      requestAnimationFrame(() => {
        document.querySelector(`[data-sp-select="req:${CSS.escape(reqId)}"]`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    const selEl = e.target.closest('[data-sp-select]');
    if (selEl && !e.target.closest('button,input,textarea,select,a')) {
      spState.selectedElementId = selEl.dataset.spSelect;
      if (spState.editMode) paintStudioPane();
    }
    const focusTarget = e.target.closest('[data-sp-focus-req]');
    if (focusTarget && state.brief) {
      const reqId = focusTarget.dataset.spFocusReq;
      spState.highlightedReqId = reqId;
      spState.selectedElementId = 'req:' + reqId;
      paintStudioPane();
      requestAnimationFrame(() => {
        const markEl = document.querySelector(`.sp-source-mark[data-sp-mark-req="${CSS.escape(reqId)}"]`) || document.querySelector('.sp-source-card');
        markEl?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    const pvMark = e.target.closest('[data-pv-jump-card]');
    if (pvMark && state.brief) {
      focusUnifiedItem(pvMark.dataset.pvJumpCard, 'card');
      return;
    }
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.spJumpRef && state.brief) {
      const refId = btn.dataset.spJumpRef;
      spState.tab = 'preview';
      if (/^E\d+/i.test(refId)) {
        spState.highlightedReqId = refId;
        spState.selectedElementId = 'req:' + refId;
      }
      paintStudioPane();
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-sp-select="req:${CSS.escape(refId)}"]`) || document.querySelector(`[data-sp-quick-resolve="${CSS.escape(refId)}"]`)?.closest('.sp-item');
        el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    if (btn.dataset.spEditTask && state.brief) {
      const list = getBriefBoardTasks(state.brief);
      const t = list.find((x) => x.id === btn.dataset.spEditTask);
      if (t) {
        const nextTitle = await (window.briefreadPrompt?.('Edit task title:', t.title, { title: 'Edit brief task', confirmLabel: 'Save task' }) ?? Promise.resolve(null));
        if (nextTitle && nextTitle.trim()) {
          t.title = nextTitle.trim();
          paintStudioPane();
          splitNotice('Task updated.');
        }
      }
      return;
    }
    if (btn.dataset.spDelTask && state.brief) {
      state.brief.sample_tasks = getBriefBoardTasks(state.brief).filter((x) => x.id !== btn.dataset.spDelTask);
      paintStudioPane();
      splitNotice('Task removed.');
      return;
    }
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
    if (btn.dataset.pvAction === 'addDod' && state.brief) {
      const text = await (window.briefreadPrompt?.('Enter acceptance criterion for Definition of Done:', '', { title: 'Add Definition of Done', confirmLabel: 'Add' }) ?? Promise.resolve(null));
      if (text && text.trim()) {
        state.brief.definition_of_done = [...(state.brief.definition_of_done || []), { id: 'DOD_' + Date.now().toString(36), text: text.trim(), checked: false }];
        window.briefreadArtifacts.save(state.brief);
        paintStudioPane();
      }
      return;
    }
    if (btn.dataset.spTab) { window.briefreadStudioPreview.openTab(btn.dataset.spTab); return; }
    if (btn.dataset.pvFilter) { spState.reviewFilter = btn.dataset.pvFilter; paintStudioPane(); return; }
    if (btn.dataset.pvContext) { spState.contextTab = btn.dataset.pvContext; paintStudioPane(); return; }
    if (btn.dataset.pvJumpCard) { focusUnifiedItem(btn.dataset.pvJumpCard, 'card'); return; }
    if (btn.dataset.pvJumpSrc) { focusUnifiedItem(btn.dataset.pvJumpSrc, 'source'); return; }
    if (btn.dataset.pvEditItem) { spState.editingItemId = btn.dataset.pvEditItem; paintStudioPane(); return; }
    if (btn.dataset.pvCancelEdit) { spState.editingItemId = ''; paintStudioPane(); return; }
    if (btn.dataset.pvSaveEdit && state.brief) {
      const id = btn.dataset.pvSaveEdit;
      const kind = btn.dataset.pvKind;
      const tVal = String(document.querySelector(`[data-pv-ed-title="${CSS.escape(id)}"]`)?.value || '').trim();
      const nVal = String(document.querySelector(`[data-pv-ed-note="${CSS.escape(id)}"]`)?.value || '').trim();
      const cVal = String(document.querySelector(`[data-pv-ed-cat="${CSS.escape(id)}"]`)?.value || '').trim();
      if (kind === 'confirmed_list') {
        const it = (state.brief.confirmed_items || []).find((x) => x.id === id);
        if (it) { it.detail = tVal || it.detail; it.category = cVal || it.category; it.human_edited = true; }
      } else if (kind === 'unclear_list') {
        const it = (state.brief.unclear_items || []).find((x) => x.id === id);
        if (it) { it.term = tVal || it.term; it.reason = nVal || it.reason; it.category = cVal || it.category; }
      } else if (kind === 'missing_list') {
        const it = (state.brief.missing_decisions || []).find((x) => x.id === id);
        if (it) { it.field = tVal || it.field; it.why_it_matters = nVal || it.why_it_matters; it.category = cVal || it.category; }
      }
      spState.editingItemId = '';
      window.briefreadArtifacts.recordEdit(state.brief, { elementId: id, elementType: 'text', detail: `Edited item ${id}`, dependents: ['prompt', 'questionnaire', 'readme', 'files'] });
      paintStudioPane();
      splitNotice('Requirement updated.');
      return;
    }
    if (btn.dataset.pvDelItem && state.brief) {
      const id = btn.dataset.pvDelItem;
      const kind = btn.dataset.pvKind;
      if (kind === 'confirmed_list') state.brief.confirmed_items = (state.brief.confirmed_items || []).filter((x) => x.id !== id);
      if (kind === 'unclear_list') state.brief.unclear_items = (state.brief.unclear_items || []).filter((x) => x.id !== id);
      if (kind === 'missing_list') state.brief.missing_decisions = (state.brief.missing_decisions || []).filter((x) => x.id !== id);
      window.briefreadArtifacts.recordEdit(state.brief, { elementId: id, elementType: 'text', detail: `Removed item ${id}`, dependents: ['prompt', 'questionnaire', 'readme', 'files'] });
      paintStudioPane();
      splitNotice('Item removed.');
      return;
    }
    if (btn.dataset.spDocTab) {
      spState.tab = 'docs';
      spState.docTab = btn.dataset.spDocTab;
      paintStudioPane(); return;
    }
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
    if (btn.dataset.spFocusReq && state.brief) {
      const reqId = btn.dataset.spFocusReq;
      spState.highlightedReqId = reqId;
      spState.selectedElementId = 'req:' + reqId;
      paintStudioPane();
      requestAnimationFrame(() => {
        const markEl = document.querySelector(`.sp-source-mark[data-sp-mark-req="${CSS.escape(reqId)}"]`) || document.querySelector('.sp-source-card');
        markEl?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    if (btn.dataset.spQuickResolve && state.brief) {
      const m = (state.brief.missing_decisions || []).find((x) => x.id === btn.dataset.spQuickResolve);
      if (m) {
        const val = await (window.briefreadPrompt?.(`Confirm answer for: ${m.field}`, m.resolved_value || '', { title: 'Resolve open decision', confirmLabel: 'Save answer' }) ?? Promise.resolve(null));
        if (val !== null) {
          m.resolved_value = val.trim();
          m.human_edited = true;
          window.briefreadArtifacts.recordEdit(state.brief, { elementId: m.id, elementType: 'text', detail: `Resolved ${m.field}`, dependents: ['prompt', 'questionnaire', 'readme', 'files'] });
          paintStudioPane();
          splitNotice(val.trim() ? 'Decision resolved — Readiness Score updated.' : 'Decision cleared.');
        }
      }
      return;
    }
    if (btn.dataset.spDecNote && state.brief) {
      const m = (state.brief.missing_decisions || []).find((x) => x.id === btn.dataset.spDecNote);
      if (m) {
        const note = await (window.briefreadPrompt?.(`Add reviewer note for: ${m.field}`, m.reviewer_note || '', { title: 'Reviewer note', confirmLabel: 'Save note' }) ?? Promise.resolve(null));
        if (note !== null) {
          m.reviewer_note = note.trim();
          window.briefreadArtifacts.save(state.brief);
          paintStudioPane();
          splitNotice('Decision note saved.');
        }
      }
      return;
    }
    if (btn.dataset.spGenQ && state.brief) {
      const m = (state.brief.missing_decisions || []).find((x) => x.id === btn.dataset.spGenQ);
      if (m) {
        const existing = (state.brief.client_questions || []).find((q) => !q.dismissed && (q.source_refs || []).includes(m.id));
        if (!existing) {
          const nextId = 'Q' + ((state.brief.client_questions?.length || 0) + 1);
          state.brief.client_questions = [...(state.brief.client_questions || []), {
            id: nextId,
            question: `Could you confirm ${m.field.toLowerCase()}?`,
            priority: 'high',
            reason: m.why_it_matters || 'Clarifies open decision before kickoff.',
            source_refs: [m.id],
          }];
          art(state.brief).customQuestionnaire = null;
          window.briefreadArtifacts.recordEdit(state.brief, { elementId: nextId, elementType: 'text', detail: `Generated question for ${m.field}`, dependents: ['questionnaire', 'files'] });
          splitNotice('Added follow-up question to Questionnaire.');
        } else {
          splitNotice('Question already in Questionnaire — opening tab.');
        }
        window.briefreadStudioPreview.openTab('questionnaire');
      }
      return;
    }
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
      if (!(await (window.briefreadConfirm?.('Remove this question from the active questionnaire?', { title: 'Remove question?', confirmLabel: 'Remove' }) ?? Promise.resolve(true)))) return;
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
    if (a === 'analyzeIntake') {
      const txt = String($('pvIntakeText')?.value || spState.intakeText || '').trim();
      await runUnifiedAnalysis(txt);
      return;
    }
    if (a === 'reanalyzeWithIntel' && b) {
      await runUnifiedAnalysis(b.original_request || '');
      return;
    }
    if (a === 'toggleAddReq') {
      spState.addReqOpen = !spState.addReqOpen;
      paintStudioPane();
      return;
    }
    if (a === 'reanalyzeSource' && b) {
      const revisedSource = String($('spSourceDraft')?.value || '').trim();
      if (!revisedSource) { splitNotice('Add the client message before updating the brief.'); return; }
      await runUnifiedAnalysis(revisedSource);
      return;
    }
    if (a === 'openClientsWithBrief' && b) {
      if (typeof clientTools === 'function' && typeof buildQuestionnaireText === 'function') {
        const ct = clientTools();
        ct.draft = buildQuestionnaireText(b, spState.qFormat);
        persistClient?.('briefread.client.draft.v1', ct.draft);
      }
      if (typeof go === 'function') go('workspace-clients');
      return;
    }
    if (a === 'duplicateSample') {
      if (typeof duplicateActiveSampleToWorkspace === 'function') await duplicateActiveSampleToWorkspace(false);
      return;
    }
    if (a === 'duplicateSampleSignedIn') {
      if (typeof duplicateActiveSampleToWorkspace === 'function') await duplicateActiveSampleToWorkspace(true);
      return;
    }
    if (a === 'refreshBriefTasks' && b) {
      b.sample_tasks = buildAutoBriefTasks(b);
      window.briefreadArtifacts.save(b);
      paintStudioPane();
      splitNotice(`Synced ${b.sample_tasks.length} tasks from brief.`);
      return;
    }
    if (a === 'addBriefTask' && b) {
      const tTitle = await (window.briefreadPrompt?.('Enter a task for this project brief.', '', { title: 'Add brief task', confirmLabel: 'Add task' }) ?? Promise.resolve(null));
      if (tTitle && tTitle.trim()) {
        const list = getBriefBoardTasks(b);
        list.unshift({ id: 'BT_' + Date.now().toString(36), title: tTitle.trim(), status: 'todo', priority: 'medium', ref: 'Scope' });
        b.sample_tasks = list;
        if (window.briefreadWorkspaceTasks?.create && !state.demo) {
          void window.briefreadWorkspaceTasks.create(tTitle.trim(), { status: 'todo', project_id: b.request_id });
        }
        paintStudioPane();
        splitNotice('Task added to brief board.');
      }
      return;
    }
    if (a === 'loadSample') {
      if (typeof openSampleBrief === 'function') openSampleBrief(0);
      else {
        state.brief = demoBrief();
        state.demo = true;
        state.text = state.brief.original_request;
        window.briefreadStudioPreview.resetForNewBrief();
        studioResultReady = true;
        window.briefreadStudioPreview.openTab('preview');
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
    if (a === 'createShareLink' && b) {
      spState.shareBusy = true; spState.shareError = ''; spState.shareErrorCode = ''; openShareDialog();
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
      try {
        spState.shareResult = await post('/api/share', payload);
        spState.shareError = '';
        spState.shareErrorCode = '';
        splitNotice('Share link created.');
      } catch (err) {
        const portablePayload = {
          title: getBriefTitle(b),
          visibility: 'portable snapshot',
          snapshot: {
            summary: payload.snapshot.summary,
            ...(payload.include_source_request && payload.snapshot.original_request ? { original_request: payload.snapshot.original_request } : {}),
            ...(spState.shareConfig.sections.includes('requirements') ? { confirmed_items: payload.snapshot.confirmed_items } : {}),
            ...(spState.shareConfig.sections.includes('decisions') ? { missing_decisions: payload.snapshot.missing_decisions } : {}),
            ...(spState.shareConfig.sections.includes('questions') ? { client_questions: payload.snapshot.client_questions } : {}),
            ...(spState.shareConfig.sections.includes('exclusions') ? { exclusions: payload.snapshot.exclusions } : {}),
            ...(spState.shareConfig.sections.includes('dod') ? { definition_of_done: payload.snapshot.definition_of_done } : {}),
          },
        };
        const snapToken = encodePortableSnapshot(portablePayload);
        const snapUrl = `${location.origin}${location.pathname}#share/${snapToken}`;
        if (snapUrl.length <= 16000) {
          spState.shareResult = { visibility: 'portable snapshot', share_url: snapUrl, expires_at: null, portable: true };
          spState.shareError = '';
          spState.shareErrorCode = '';
          splitNotice('Portable share link created.');
        } else {
          spState.shareResult = null;
          spState.shareError = err?.message || 'Snapshot is too large for a URL link. Copy Markdown or download JSON instead.';
          spState.shareErrorCode = err?.code || '';
        }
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
    if (el.dataset.pvDodCheck && b) {
      const d = (b.definition_of_done || []).find((x) => x.id === el.dataset.pvDodCheck);
      if (d) {
        d.checked = Boolean(el.checked);
        window.briefreadArtifacts.save(b);
        paintStudioPane();
      }
      return;
    }
    if (el.dataset.spTaskStatus && b) {
      const list = getBriefBoardTasks(b);
      const t = list.find((x) => x.id === el.dataset.spTaskStatus);
      if (t) {
        t.status = el.value;
        b.sample_tasks = list;
        window.briefreadArtifacts.save(b);
        paintStudioPane();
        splitNotice('Task moved to ' + el.options[el.selectedIndex].text + '.');
      }
      return;
    }
    if (el.dataset.spTaskPriority && b) {
      const list = getBriefBoardTasks(b);
      const t = list.find((x) => x.id === el.dataset.spTaskPriority);
      if (t) {
        t.priority = el.value;
        b.sample_tasks = list;
        window.briefreadArtifacts.save(b);
        paintStudioPane();
        splitNotice('Priority updated to ' + el.options[el.selectedIndex].text + '.');
      }
      return;
    }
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

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'pvAddReqForm' && state.brief) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const tVal = String(fd.get('title') || '').trim();
      const qVal = String(fd.get('quote') || '').trim();
      const cat = String(fd.get('category') || 'Deliverables');
      let st = String(fd.get('status') || 'unclear');
      if (!tVal) return;
      const span = qVal ? findSourceSpan(state.brief.original_request || '', qVal) : null;
      if (st === 'confirmed' && !span) {
        st = 'unclear';
        splitNotice('Quote not found in client message — added as Unclear for safety.');
      }
      if (st === 'confirmed') {
        state.brief.confirmed_items = [...(state.brief.confirmed_items || []), {
          id: 'HC_' + Date.now().toString(36), category: cat, detail: tVal, source_quote: qVal, human_approved: true, human_edited: true,
        }];
      } else if (st === 'missing') {
        state.brief.missing_decisions = [...(state.brief.missing_decisions || []), {
          id: 'HM_' + Date.now().toString(36), category: cat, field: tVal, why_it_matters: 'Added manually as missing information.', resolved_value: '',
        }];
      } else {
        state.brief.unclear_items = [...(state.brief.unclear_items || []), {
          id: 'HU_' + Date.now().toString(36), category: cat, term: qVal || tVal, reason: tVal,
        }];
      }
      spState.addReqOpen = false;
      window.briefreadArtifacts.recordEdit(state.brief, { elementId: 'manual_req', elementType: 'text', detail: `Added ${st} item: ${tVal}`, dependents: ['prompt', 'questionnaire', 'readme', 'files'] });
      paintStudioPane();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hlTarget = e.target.closest?.('.pv-hl[data-pv-jump-card]');
    if (hlTarget && state.brief) {
      e.preventDefault();
      focusUnifiedItem(hlTarget.dataset.pvJumpCard, 'card');
      return;
    }
    const focusTarget = e.target.closest?.('blockquote[data-sp-focus-req]');
    if (!focusTarget || !state.brief) return;
    e.preventDefault();
    focusUnifiedItem(focusTarget.dataset.spFocusReq, 'source');
  });
})();
