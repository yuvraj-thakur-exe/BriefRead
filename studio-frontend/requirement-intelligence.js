/* Evidence-Based Requirement Intelligence Workspace (#intelligence)
 * Connects live to POST /api/analyze/requirements with deterministic offline rule fallback.
 * Single authoritative reviewed state syncs Brief, Checklist, Questions (3 tones), Scope & Exports. */
(function () {
  const RI_STORAGE_KEY = 'briefread.req_intel.v2';
  const CATEGORIES = [
    'Deliverables', 'Pages / Screens', 'Features', 'Design / Style', 'Content',
    'Timeline', 'Budget', 'Technical Constraints', 'Acceptance Criteria', 'Other',
  ];
  const PROJECT_TYPES = [
    ['website', 'Website'], ['ecommerce', 'E-commerce'], ['mobile_app', 'Mobile App'],
    ['saas', 'SaaS Platform'], ['dashboard', 'Dashboard'], ['branding', 'Branding'],
    ['marketing', 'Marketing'], ['content_creation', 'Content Creation'], ['software', 'General Software'],
  ];

  const riState = {
    inputText: '',
    snapshot: null,
    subTab: 'review', // overview | review | brief | checklist | questions | scope
    filter: 'all', // all | confirmed | unclear | missing | vague
    tone: 'professional', // friendly | professional | formal
    highlightedId: '',
    pulseTimer: 0,
    busy: false,
    error: '',
    saveStatus: 'Saved locally',
    editingId: '',
    addOpen: false,
    editorOpen: false,
    reqSeq: 1,
    activeRequestId: 0,
  };

  function riEsc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function riIcon(name, size = 15) {
    const shapes = {
      check: '<path d="m5 12 4 4L19 6"/>',
      alert: '<path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
      gap: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.8-2.5 2-2.5 4M12 17h.01"/>',
      copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>',
      download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
      edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
      up: '<path d="m18 15-6-6-6 6"/>',
      down: '<path d="m6 9 6 6 6-6"/>',
      scan: '<path d="M4 7V4h3M17 4h3v3M4 17v3h3M17 20h3v-3M8 12h8"/>',
    };
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name] || ''}</svg>`;
  }

  function loadStored() {
    try {
      const raw = localStorage.getItem(RI_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.snapshot && parsed.snapshot.originalRequest) {
        riState.snapshot = parsed.snapshot;
        riState.inputText = parsed.snapshot.originalRequest;
        if (parsed.tone) riState.tone = parsed.tone;
      }
    } catch {}
  }

  function saveStored() {
    try {
      localStorage.setItem(
        RI_STORAGE_KEY,
        JSON.stringify({ snapshot: riState.snapshot, tone: riState.tone })
      );
      riState.saveStatus = 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      riState.saveStatus = 'Memory only';
    }
  }

  function findQuoteOffset(source, quote, occ = 0) {
    const q = String(quote || '').trim();
    if (!q || !source) return null;
    const hits = [];
    let from = 0;
    while (from <= source.length - q.length) {
      const idx = source.indexOf(q, from);
      if (idx === -1) break;
      hits.push({ start: idx, end: idx + q.length, verificationStatus: 'verified_exact' });
      from = idx + Math.max(1, q.length);
    }
    if (hits.length) return hits[Math.min(occ, hits.length - 1)];
    const lowSrc = source.toLowerCase();
    const lowQ = q.toLowerCase();
    const idx = lowSrc.indexOf(lowQ);
    if (idx !== -1) return { start: idx, end: idx + q.length, verificationStatus: 'verified_normalized' };
    return null;
  }

  /* Deterministic browser-side fallback mirroring src/lib/requirement-analysis/ */
  function runLocalDeterministicAnalysis(text, tone = 'professional') {
    const src = String(text || '').trim();
    const reqs = [];
    const seen = new Set();
    let seq = 1;
    const addItem = (item) => {
      const k = `${item.status}|${item.category}|${item.title.toLowerCase()}`;
      if (seen.has(k)) return;
      seen.add(k);
      reqs.push(item);
    };

    const devRx = /\b(e-?commerce\s+(?:website|store)|online\s+store|mobile\s+app(?:lication)?|dashboard|saas\s+(?:app|platform)|promo(?:tional)?\s+video|video|logo|website|web\s*site|landing\s+page)\b/iu;
    const dm = devRx.exec(src);
    if (dm?.[0]) {
      const sp = findQuoteOffset(src, dm[0]);
      if (sp) {
        addItem({
          id: `C${seq++}`,
          title: `Deliverable: ${dm[0].charAt(0).toUpperCase() + dm[0].slice(1)}`,
          statement: `Client explicitly requested: ${dm[0]}.`,
          status: 'confirmed',
          category: 'Deliverables',
          evidence: [{ quote: dm[0], ...sp }],
          explanation: 'Explicitly stated deliverable supported by exact source wording.',
          priority: 'high',
          impact: ['scope', 'cost'],
          sourceType: 'rule',
          reviewed: false,
          edited: false,
        });
      }
    }

    const pageRx = /\b((?:home|about|menu|contact|pricing|services|blog|faq|shop|products?|catalog(?:ue)?|gallery|portfolio|login|checkout)(?:\s+page)?(?:\s*(?:,|and|&)\s*(?:home|about|menu|contact|pricing|services|blog|faq|shop|products?|catalog(?:ue)?|gallery|portfolio|login|checkout)(?:\s+page)?)+)/giu;
    let pm;
    while ((pm = pageRx.exec(src)) !== null) {
      const q = pm[1].trim();
      const sp = findQuoteOffset(src, q);
      if (sp) {
        const list = q.replace(/\bpages?\b/gi, '').split(/\s*(?:,|and|&)\s*/i).map((s) => s.trim()).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(', ');
        addItem({
          id: `C${seq++}`,
          title: `Pages: ${list}`,
          statement: `Requested pages / sections: ${list}.`,
          status: 'confirmed',
          category: 'Pages / Screens',
          evidence: [{ quote: q, ...sp }],
          explanation: 'Explicitly listed pages verified verbatim in the request.',
          priority: 'high',
          impact: ['scope', 'timeline'],
          sourceType: 'rule',
          reviewed: false,
          edited: false,
        });
      }
    }

    const conds = src.match(/[^.!?\n]*(?:\bif\s+possible\b|\bmaybe\b|\boptional(?:ly)?\b|\bmight\b|\bhopefully\b)[^.!?\n]*/giu) || [];
    for (const raw of conds) {
      const q = raw.trim();
      const sp = findQuoteOffset(src, q);
      if (sp) {
        const name = q.replace(/\b(?:if\s+possible|maybe|optional(?:ly)?|might|hopefully)\b/giu, '').trim() || q;
        addItem({
          id: `U${seq++}`,
          title: `${name}: Included in current scope or later?`,
          statement: `Conditional requirement: "${q}".`,
          status: 'unclear',
          category: 'Features',
          evidence: [{ quote: q, ...sp }],
          explanation: 'Uses conditional wording and cannot be treated as agreed scope.',
          suggestedQuestion: `Should "${name}" be included in the current scope or planned for later?`,
          priority: 'high',
          impact: ['scope', 'cost', 'timeline'],
          sourceType: 'rule',
          reviewed: false,
          edited: false,
        });
      }
    }

    const budRx = /\b((?:around|about|approx(?:imately)?|roughly|~)\s*[$₹€£]?\s*\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?)\b/giu;
    let bm;
    while ((bm = budRx.exec(src)) !== null) {
      const q = bm[1].trim();
      const sp = findQuoteOffset(src, q);
      if (sp) {
        const num = q.match(/\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?/)?.[0] || q;
        addItem({
          id: `U${seq++}`,
          title: `Budget: Is ${num} a firm limit, and which currency?`,
          statement: `Approximate budget ("${q}") lacks a confirmed limit or currency.`,
          status: 'unclear',
          category: 'Budget',
          evidence: [{ quote: q, ...sp }],
          explanation: 'Budget is stated approximately rather than as a firm cap.',
          suggestedQuestion: `Is ${num} a firm limit, and which currency does it refer to?`,
          priority: 'high',
          impact: ['cost', 'scope'],
          sourceType: 'rule',
          reviewed: false,
          edited: false,
          vagueTerm: 'around',
        });
      }
    }

    const dlRx = /\b(asap|urgent(?:ly)?|soon|jaldi|next\s+week)\b/giu;
    let tlm;
    while ((tlm = dlRx.exec(src)) !== null) {
      const q = tlm[0].trim();
      const sp = findQuoteOffset(src, q);
      if (sp) {
        addItem({
          id: `U${seq++}`,
          title: `Deadline: What exact date is "${q}"?`,
          statement: `Relative deadline "${q}" has no exact calendar date.`,
          status: 'unclear',
          category: 'Timeline',
          evidence: [{ quote: q, ...sp }],
          explanation: 'Relative timing cannot be scheduled without an exact target date.',
          suggestedQuestion: `What exact date is "${q}"?`,
          priority: 'high',
          impact: ['timeline', 'cost'],
          sourceType: 'rule',
          reviewed: false,
          edited: false,
          vagueTerm: q.toLowerCase(),
        });
      }
    }

    const vagueFound = [];
    for (const term of ['modern', 'simple', 'clean', 'fast', 'premium', 'minimal', 'professional', 'engaging']) {
      const rx = new RegExp(`\\b${term}\\b`, 'i');
      const m = rx.exec(src);
      if (m) {
        vagueFound.push(term);
        const sp = findQuoteOffset(src, m[0]);
        if (sp) {
          addItem({
            id: `U${seq++}`,
            title: `Style: "${m[0]}" needs reference examples.`,
            statement: `Subjective adjective "${m[0]}" needs concrete visual references.`,
            status: 'unclear',
            category: 'Design / Style',
            evidence: [{ quote: m[0], ...sp }],
            explanation: `"${m[0]}" is subjective and needs examples to align expectations.`,
            suggestedQuestion: `Could you share 2–3 examples showing what "${m[0]}" means to you?`,
            priority: 'medium',
            impact: ['acceptance', 'timeline'],
            sourceType: 'rule',
            reviewed: false,
            edited: false,
            vagueTerm: term,
          });
        }
      }
    }

    const missing = [];
    if (!/\b(?:copy|content|write)\b/i.test(src)) {
      missing.push({
        id: 'M_content_owner',
        title: 'Who writes the page copy?',
        statement: 'Content ownership is not mentioned in the original request.',
        status: 'missing',
        category: 'Content',
        evidence: [],
        explanation: 'Not present in the original request — no fabricated quote attached.',
        suggestedQuestion: 'Who writes the page copy?',
        priority: 'high',
        impact: ['timeline', 'scope', 'cost'],
        sourceType: 'rule',
        reviewed: false,
        edited: false,
      });
    }
    if (!/\b(?:revision|rounds?)\b/i.test(src)) {
      missing.push({
        id: 'M_revision_rounds',
        title: 'How many revision rounds are included?',
        statement: 'Revision count is not mentioned in the original request.',
        status: 'missing',
        category: 'Acceptance Criteria',
        evidence: [],
        explanation: 'Not present in the original request — no fabricated quote attached.',
        suggestedQuestion: 'How many revision rounds are included?',
        priority: 'high',
        impact: ['cost', 'timeline', 'acceptance'],
        sourceType: 'rule',
        reviewed: false,
        edited: false,
      });
    }

    const snap = {
      schemaVersion: '2.0',
      requestId: `ri_local_${Date.now().toString(36)}`,
      originalRequest: src,
      projectType: /video/i.test(src) ? 'content_creation' : /app/i.test(src) ? 'mobile_app' : /dashboard/i.test(src) ? 'dashboard' : /shop|store|orders?|payment/i.test(src) ? 'ecommerce' : 'website',
      projectTypeConfidence: 0.85,
      analysisMode: 'rule_fallback',
      analyzedAt: new Date().toISOString(),
      requirements: reqs,
      missingItems: missing,
      vagueTerms: vagueFound,
      warnings: [{ itemId: 'system', code: 'AI_FALLBACK_USED', message: 'Analyzed locally with deterministic verification rules.' }],
      counts: { total: 0, confirmed: 0, unclear: 0, missing: 0, vagueTerms: vagueFound.length, reviewed: 0 },
      readinessScore: 0,
      projectBriefMarkdown: '',
      checklist: [],
      questions: [],
      scope: { confirmed: [], proposed: [], excluded: [], pendingDecisions: [] },
    };
    return syncSnapshot(snap, tone);
  }

  function applyTone(q, tone) {
    const clean = String(q || '').trim();
    if (!clean) return clean;
    if (tone === 'friendly') return `Quick check — ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
    if (tone === 'formal') return `Kindly confirm prior to commencement: ${clean}`;
    return clean;
  }

  function syncSnapshot(snap, tone = riState.tone) {
    if (!snap) return null;
    const reqs = Array.isArray(snap.requirements) ? snap.requirements : [];
    const miss = Array.isArray(snap.missingItems) ? snap.missingItems : [];
    const confirmed = reqs.filter((r) => r.status === 'confirmed' && r.evidence?.length);
    const unclear = reqs.filter((r) => r.status === 'unclear');
    const missingTotal = miss.length + reqs.filter((r) => r.status === 'missing').length;
    const reviewed = reqs.filter((r) => r.reviewed).length + miss.filter((m) => m.reviewed).length;

    const prevChecked = new Map((snap.checklist || []).map((t) => [t.id, t.completed]));
    const customTasks = (snap.checklist || []).filter((t) => t.custom);
    const derivedTasks = confirmed.map((c, i) => ({
      id: `T_${i + 1}_${c.id}`,
      text: c.title.replace(/^(?:Deliverable|Pages|Feature):\s*/i, '').trim() || c.statement,
      derivedFromIds: [c.id],
      completed: Boolean(prevChecked.get(`T_${i + 1}_${c.id}`)),
    }));

    const qSeen = new Set();
    const qs = [];
    const addQ = (id, srcId, status, priority, cat, text) => {
      const norm = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (!norm || qSeen.has(norm)) return;
      qSeen.add(norm);
      qs.push({ id, sourceItemId: srcId, status, priority, category: cat, question: applyTone(text, tone), rawQuestion: text, tone });
    };
    unclear.forEach((u) => addQ(`Q_${u.id}`, u.id, 'unclear', u.priority || 'medium', u.category, u.suggestedQuestion || `Could you clarify: ${u.title}?`));
    miss.forEach((m) => addQ(`Q_${m.id}`, m.id, 'missing', m.priority || 'high', m.category, m.suggestedQuestion || m.title));

    const lines = ['# Project Brief', '', '## Confirmed'];
    if (!confirmed.length) lines.push('- No confirmed requirements verified yet.');
    confirmed.forEach((c) => lines.push(`- **[${c.category}]** ${c.title} (evidence: "${c.evidence[0].quote}")`));
    lines.push('', '## Deliverables Checklist');
    const allTasks = [...derivedTasks, ...customTasks];
    if (!allTasks.length) lines.push('- Pending confirmed requirements.');
    allTasks.forEach((t) => lines.push(`- [${t.completed ? 'x' : ' '}] ${t.text}`));
    lines.push('', '## To be confirmed');
    unclear.forEach((u) => lines.push(`- ${u.title} — To be confirmed`));
    miss.forEach((m) => lines.push(`- ${m.title} — To be confirmed`));

    const totalFactors = Math.max(1, confirmed.length + unclear.length + missingTotal);
    const readiness = Math.max(0, Math.min(100, Math.round(((confirmed.length + confirmed.filter((c) => c.reviewed).length * 0.2) / totalFactors) * 100)));

    snap.counts = { total: reqs.length + miss.length, confirmed: confirmed.length, unclear: unclear.length, missing: missingTotal, vagueTerms: (snap.vagueTerms || []).length, reviewed };
    snap.readinessScore = readiness;
    snap.checklist = allTasks;
    snap.questions = qs;
    snap.projectBriefMarkdown = lines.join('\n');
    snap.scope = {
      confirmed: confirmed.map((c) => ({ id: c.id, title: c.title, category: c.category })),
      proposed: unclear.map((u) => ({ id: u.id, title: u.title, note: 'Needs confirmation before committing.' })),
      excluded: [{ id: 'EX_UNCONFIRMED', title: 'Unstated features & optional extras', reason: 'Requires a written Change Order.' }],
      pendingDecisions: [...unclear.map((u) => ({ id: u.id, title: u.title, question: u.suggestedQuestion || u.title })), ...miss.map((m) => ({ id: m.id, title: m.title, question: m.suggestedQuestion || m.title }))],
    };
    return snap;
  }

  function isRiActive() {
    if (typeof state === 'undefined') return false;
    return state.page === 'intelligence' || (state.page === 'studio' && window.briefreadStudioPreview?.state?.tab === 'intelligence');
  }

  function repaintRi() {
    if (typeof state === 'undefined') return;
    if (state.page === 'studio' && window.briefreadStudioPreview?.state?.tab === 'intelligence') {
      window.briefreadStudioPreview.paint();
    } else if (state.page === 'intelligence' && typeof render === 'function') {
      render();
    }
  }

  function renderEmbedded(brief) {
    const reqText = String(brief?.original_request || '').trim();
    if (reqText && (!riState.snapshot || riState.snapshot.originalRequest !== reqText)) {
      riState.inputText = reqText;
      riState.snapshot = runLocalDeterministicAnalysis(reqText, riState.tone);
      riState.editorOpen = false;
      saveStored();
    }
    return view(true);
  }

  async function runAnalysis(text, mode = 'auto') {
    const clean = String(text || '').trim();
    if (!clean) {
      riState.error = 'Paste a client request before running analysis.';
      repaintRi();
      return;
    }
    const reqTicket = ++riState.activeRequestId;
    riState.busy = true;
    riState.error = '';
    riState.inputText = clean;
    repaintRi();

    try {
      const origin = (typeof state !== 'undefined' && state.api ? state.api : 'https://briefread-api.vercel.app').replace(/\/+$/, '');
      const res = await fetch(origin + '/api/analyze/requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original_request: clean,
          mode,
          tone: riState.tone,
          existing_human_items: riState.snapshot?.originalRequest === clean
            ? (riState.snapshot.requirements || []).filter((r) => r.edited || r.reviewed || r.sourceType === 'human')
            : undefined,
          existing_human_missing: riState.snapshot?.originalRequest === clean
            ? (riState.snapshot.missingItems || []).filter((m) => m.edited || m.reviewed || m.sourceType === 'human')
            : undefined,
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (reqTicket !== riState.activeRequestId) return; // prevent stale overwrite
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      riState.snapshot = syncSnapshot(data, riState.tone);
    } catch {
      if (reqTicket !== riState.activeRequestId) return;
      riState.snapshot = runLocalDeterministicAnalysis(clean, riState.tone);
      riState.error = '';
    } finally {
      if (reqTicket === riState.activeRequestId) {
        riState.busy = false;
        riState.editorOpen = false;
        saveStored();
        repaintRi();
      }
    }
  }

  function buildLayeredMessageHtml(snap) {
    const src = String(snap?.originalRequest || '');
    const anns = [];
    for (const r of snap?.requirements || []) {
      if (r.status === 'missing') continue;
      for (const ev of r.evidence || []) {
        if (ev.end > ev.start && ev.start >= 0 && ev.start < src.length) {
          anns.push({ id: r.id, start: ev.start, end: Math.min(ev.end, src.length), status: r.status });
        }
      }
    }
    if (!anns.length) return riEsc(src).replace(/\n/g, '<br>');
    const bounds = Array.from(new Set([0, src.length, ...anns.flatMap((a) => [a.start, a.end])])).sort((a, b) => a - b);
    let out = '';
    for (let i = 0; i < bounds.length - 1; i++) {
      const s = bounds[i];
      const e = bounds[i + 1];
      const txt = riEsc(src.slice(s, e)).replace(/\n/g, '<br>');
      const cov = anns.filter((a) => a.start <= s && a.end >= e);
      if (!cov.length) { out += txt; continue; }
      const primary = cov.some((c) => c.status === 'unclear') ? 'unclear' : 'confirmed';
      const ids = Array.from(new Set(cov.map((c) => c.id)));
      const active = ids.includes(riState.highlightedId);
      out += `<mark role="button" tabindex="0" class="ri-hl is-${primary} ${active ? 'is-pulse' : ''}" data-ri-jump-card="${riEsc(ids[0])}" data-ri-ids="${riEsc(ids.join(','))}" title="Linked to: ${riEsc(ids.join(', '))}">${txt}</mark>`;
    }
    return out;
  }

  function renderBoardCards(snap) {
    const items = [...(snap.requirements || []), ...(snap.missingItems || [])];
    const filtered = items.filter((item) => {
      if (riState.filter === 'all') return true;
      if (riState.filter === 'vague') return Boolean(item.vagueTerm || item.category === 'Design / Style');
      return item.status === riState.filter;
    });
    if (!filtered.length) return '<div class="ri-empty">No items match this filter.</div>';

    return filtered.map((item) => {
      const isEditing = riState.editingId === item.id;
      const isHl = riState.highlightedId === item.id;
      const evQuote = item.evidence?.[0]?.quote || '';
      if (isEditing) {
        return `<article class="ri-card is-editing" id="ri-card-${riEsc(item.id)}">
          <div class="ri-edit-grid">
            <label class="field">Title<input data-ri-ed-title="${riEsc(item.id)}" value="${riEsc(item.title)}"></label>
            <label class="field">Description<textarea rows="2" data-ri-ed-stmt="${riEsc(item.id)}">${riEsc(item.statement)}</textarea></label>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <label class="field grow">Classification<select data-ri-ed-status="${riEsc(item.id)}">
                <option value="confirmed" ${item.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
                <option value="unclear" ${item.status === 'unclear' ? 'selected' : ''}>Unclear</option>
                <option value="missing" ${item.status === 'missing' ? 'selected' : ''}>Missing</option>
              </select></label>
              <label class="field grow">Category<select data-ri-ed-cat="${riEsc(item.id)}">
                ${CATEGORIES.map((c) => `<option value="${riEsc(c)}" ${item.category === c ? 'selected' : ''}>${riEsc(c)}</option>`).join('')}
              </select></label>
            </div>
            <label class="field">Suggested question<input data-ri-ed-q="${riEsc(item.id)}" value="${riEsc(item.suggestedQuestion || '')}"></label>
            <div class="row" style="gap:8px;justify-content:flex-end">
              <button type="button" class="secondary sp-sm-btn" data-ri-action="cancelEdit">Cancel</button>
              <button type="button" class="primary sp-sm-btn" data-ri-save-edit="${riEsc(item.id)}">Save changes</button>
            </div>
          </div>
        </article>`;
      }
      return `<article class="ri-card is-${item.status} ${isHl ? 'is-pulse' : ''}" id="ri-card-${riEsc(item.id)}">
        <div class="ri-card-head">
          <span class="ri-status-pill is-${item.status}">${riIcon(item.status === 'confirmed' ? 'check' : item.status === 'unclear' ? 'alert' : 'gap', 12)} ${item.status.toUpperCase()}</span>
          <span class="ri-cat-pill">${riEsc(item.category)}</span>
          ${item.reviewed ? '<span class="ri-rev-pill">Reviewed</span>' : ''}
          <div class="ri-card-tools">
            <button type="button" class="ri-icon-btn" data-ri-review="${riEsc(item.id)}" title="${item.reviewed ? 'Unmark reviewed' : 'Mark reviewed'}">${riIcon('check', 13)}</button>
            <button type="button" class="ri-icon-btn" data-ri-edit="${riEsc(item.id)}" title="Edit">${riIcon('edit', 13)}</button>
            <button type="button" class="ri-icon-btn is-danger" data-ri-delete="${riEsc(item.id)}" title="Delete">${riIcon('trash', 13)}</button>
          </div>
        </div>
        <strong class="ri-card-title">${riEsc(item.title)}</strong>
        ${evQuote
          ? `<button type="button" class="ri-ev-btn" data-ri-jump-src="${riEsc(item.id)}">Evidence: “${riEsc(evQuote)}”</button>`
          : '<span class="ri-no-ev">Not present in the original request (no fabricated quote).</span>'}
        <p class="ri-card-exp">${riEsc(item.explanation)}</p>
        ${item.suggestedQuestion ? `<p class="ri-card-q"><strong>Question:</strong> ${riEsc(item.suggestedQuestion)}</p>` : ''}
      </article>`;
    }).join('');
  }

  function renderSecondaryPanel(snap) {
    if (riState.subTab === 'overview') {
      return `<div class="ri-overview-grid">
        <div class="card panel"><h3>Analysis Summary</h3><p class="muted">Project type: <strong>${riEsc(PROJECT_TYPES.find(([k]) => k === snap.projectType)?.[1] || snap.projectType)}</strong> · Mode: <strong>${riEsc(snap.analysisMode)}</strong></p><p class="muted">Every confirmed item holds a verified source quotation. Unclear and missing items stay strictly separated until reviewed.</p></div>
        <div class="card panel"><h3>Warnings &amp; Guards (${(snap.warnings || []).length})</h3>${(snap.warnings || []).length ? `<ul class="ri-warn-list">${snap.warnings.map((w) => `<li><strong>${riEsc(w.code)}</strong>: ${riEsc(w.message)}</li>`).join('')}</ul>` : '<p class="muted">Zero verification warnings.</p>'}</div>
      </div>`;
    }
    if (riState.subTab === 'brief') {
      return `<section class="card panel stack">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
          <h3>Synchronized Project Brief</h3>
          <div class="row" style="gap:6px">
            <button type="button" class="secondary sp-sm-btn" data-ri-action="copyBrief">${riIcon('copy', 13)} Copy Brief</button>
            <button type="button" class="primary sp-sm-btn" data-ri-action="exportMd">${riIcon('download', 13)} Export MD</button>
            <button type="button" class="secondary sp-sm-btn" data-ri-action="exportJson">${riIcon('download', 13)} Export JSON</button>
          </div>
        </div>
        <pre class="ri-pre">${riEsc(snap.projectBriefMarkdown)}</pre>
      </section>`;
    }
    if (riState.subTab === 'checklist') {
      return `<section class="card panel stack">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
          <h3>Deliverables Checklist (${snap.checklist.length})</h3>
          <small class="muted">Derived strictly from Confirmed requirements.</small>
        </div>
        <div class="ri-list">${snap.checklist.map((t, i) => `<div class="ri-task-row"><label><input type="checkbox" data-ri-task-check="${riEsc(t.id)}" ${t.completed ? 'checked' : ''}><span class="${t.completed ? 'is-done' : ''}">${riEsc(t.text)}</span></label><button type="button" class="ri-icon-btn is-danger" data-ri-task-del="${i}" aria-label="Delete task">${riIcon('trash', 13)}</button></div>`).join('') || '<p class="muted">Confirm requirements to generate checklist items.</p>'}</div>
        <form id="riAddTaskForm" class="row" style="gap:8px"><input id="riNewTaskText" class="grow" placeholder="Add a deliverable task..." required><button type="submit" class="primary sp-sm-btn">${riIcon('plus', 13)} Add</button></form>
      </section>`;
    }
    if (riState.subTab === 'questions') {
      return `<section class="card panel stack">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
          <h3>Client Questionnaire (${snap.questions.length})</h3>
          <div class="row" style="gap:6px;flex-wrap:wrap">
            ${['friendly', 'professional', 'formal'].map((t) => `<button type="button" class="sp-sm-btn ${riState.tone === t ? 'primary' : 'secondary'}" data-ri-tone="${t}">${t.charAt(0).toUpperCase() + t.slice(1)}</button>`).join('')}
            <button type="button" class="secondary sp-sm-btn" data-ri-action="copyQuestions">${riIcon('copy', 13)} Copy all</button>
          </div>
        </div>
        <ol class="ri-q-list">${snap.questions.map((q, idx) => `<li class="ri-q-card"><span class="ri-q-num">${String(idx + 1).padStart(2, '0')}</span><div class="grow"><span class="ri-prio-tag is-${q.priority}">${q.priority.toUpperCase()}</span><p>${riEsc(q.question)}</p></div><div class="row" style="gap:4px"><button type="button" class="ri-icon-btn" data-ri-q-move="${idx}:-1" title="Move up">${riIcon('up', 13)}</button><button type="button" class="ri-icon-btn" data-ri-q-move="${idx}:1" title="Move down">${riIcon('down', 13)}</button></div></li>`).join('') || '<p class="muted">Zero open questions remaining.</p>'}</ol>
      </section>`;
    }
    if (riState.subTab === 'scope') {
      const s = snap.scope;
      return `<div class="ri-scope-grid">
        <div class="card panel"><h3>Confirmed Scope (${s.confirmed.length})</h3><ul>${s.confirmed.map((c) => `<li><strong>${riEsc(c.category)}:</strong> ${riEsc(c.title)}</li>`).join('') || '<li class="muted">None yet.</li>'}</ul></div>
        <div class="card panel"><h3>Proposed / Conditional (${s.proposed.length})</h3><ul>${s.proposed.map((c) => `<li>${riEsc(c.title)} — <small class="muted">${riEsc(c.note)}</small></li>`).join('') || '<li class="muted">None.</li>'}</ul></div>
        <div class="card panel"><h3>Excluded (${s.excluded.length})</h3><ul>${s.excluded.map((c) => `<li><strong>${riEsc(c.title)}:</strong> ${riEsc(c.reason)}</li>`).join('')}</ul></div>
        <div class="card panel"><h3>Pending Decisions (${s.pendingDecisions.length})</h3><ul>${s.pendingDecisions.map((c) => `<li>${riEsc(c.title)}</li>`).join('') || '<li class="muted">All resolved.</li>'}</ul></div>
      </div>`;
    }
    return '';
  }

  function syncRiToStudioBrief() {
    const snap = riState.snapshot;
    if (!snap || typeof state === 'undefined') return;
    const confirmed = (snap.requirements || []).filter((r) => r.status === 'confirmed' && r.evidence?.length);
    const unclear = (snap.requirements || []).filter((r) => r.status === 'unclear');
    const missing = snap.missingItems || [];
    if (!state.brief) {
      state.brief = {
        request_id: 'RI_' + Date.now().toString(36),
        original_request: snap.originalRequest,
        decision_gate: { project_type: snap.projectType || 'website', completeness_score: snap.readinessScore / 100 },
        confirmed_items: [],
        unclear_items: [],
        missing_decisions: [],
        client_questions: [],
        exclusions: [],
        risk_alerts: [],
        definition_of_done: [],
      };
    }
    state.brief.original_request = snap.originalRequest;
    state.brief.confirmed_items = confirmed.map((r, i) => ({
      id: r.id || `C${i + 1}`,
      category: r.category || 'Requirement',
      detail: r.title || r.statement,
      source_quote: r.evidence?.[0]?.quote || '',
      human_approved: Boolean(r.reviewed),
      human_edited: Boolean(r.edited),
    }));
    state.brief.unclear_items = unclear.map((u, i) => ({
      id: u.id || `U${i + 1}`,
      term: u.evidence?.[0]?.quote || u.title,
      reason: u.explanation || u.suggestedQuestion || 'Needs clarification.',
    }));
    state.brief.missing_decisions = missing.map((m, i) => ({
      id: m.id || `M${i + 1}`,
      field: m.title || m.statement,
      why_it_matters: m.explanation || 'Missing from original client request.',
      resolved_value: '',
    }));
    state.brief.client_questions = (snap.questions || []).map((q, i) => ({
      id: q.id || `Q${i + 1}`,
      question: q.question,
      priority: q.priority || 'medium',
      reason: q.reason || '',
      source_refs: q.sourceIds || [],
    }));
    if (window.briefreadArtifacts?.save) window.briefreadArtifacts.save(state.brief);
    if (typeof buildInstantBlueprint === 'function') state.blueprint = buildInstantBlueprint(state.brief);
    if (window.briefreadStudioPreview?.openTab) {
      window.briefreadStudioPreview.openTab('preview');
    }
    toast(`Synced ${confirmed.length} confirmed, ${unclear.length} unclear & ${missing.length} missing item(s) to Brief.`);
  }

  function view(embedded = false) {
    if (!riState.snapshot) loadStored();
    const snap = riState.snapshot;

    if (!snap || riState.editorOpen) {
      return `<section class="ri-shell">
        <div class="ri-head"><div><span class="workspace-kicker">EVIDENCE-BASED REQUIREMENT INTELLIGENCE</span><h1>Every word is accounted for.</h1><p class="muted">The request is read clause by clause. Each phrase becomes a confirmed fact, an open question, or a gap.</p></div>
        ${snap ? '<button type="button" class="secondary sp-sm-btn" data-ri-action="closeEditor">Back to review</button>' : ''}</div>
        <section class="card panel stack">
          <label class="field"><span>Client request (any language)</span><textarea id="riInputText" rows="6" maxlength="20000" placeholder="Paste any client email, WhatsApp message, or project notes...">${riEsc(riState.inputText || 'Need a modern website ASAP. It should have a home page, menu and contact page. Online orders if possible. Budget is around 40k.')}</textarea></label>
          <div class="row" style="gap:8px;flex-wrap:wrap;justify-content:space-between">
            <button type="button" class="secondary sp-sm-btn" data-ri-action="loadExample">Load restaurant website example</button>
            <button type="button" class="primary" data-ri-action="analyze" ${riState.busy ? 'disabled' : ''}>${riIcon('scan', 15)} ${riState.busy ? 'Analyzing clauses...' : 'Analyze requirements'}</button>
          </div>
          ${riState.error ? `<p class="form-error" role="alert">${riEsc(riState.error)}</p>` : ''}
        </section>
      </section>`;
    }

    const modeLabel = snap.analysisMode === 'hybrid_ai' ? 'Hybrid AI + Rules' : snap.analysisMode === 'rule_fallback' ? 'Deterministic Rules' : 'Verified Rules';
    const subTabs = embedded
      ? [['review', 'Review Board'], ['scope', 'Scope Matrix'], ['questions', 'Questions (3 tones)'], ['overview', 'Warnings & Gaps']]
      : [['overview', 'Overview'], ['review', 'Review'], ['brief', 'Project Brief'], ['checklist', 'Checklist'], ['questions', 'Client Questions'], ['scope', 'Scope']];
    return `<section class="ri-shell">
      <div class="ri-topbar card panel">
        <div>
          <span class="workspace-kicker">REQUIREMENT INTELLIGENCE · ${riEsc(PROJECT_TYPES.find(([k]) => k === snap.projectType)?.[1] || snap.projectType)}</span>
          <h1>Every word is accounted for.</h1>
        </div>
        <div class="ri-top-pills">
          <span class="ri-meta-pill">${riEsc(modeLabel)}</span>
          <span class="ri-meta-pill is-score">Readiness: ${snap.readinessScore}%</span>
          <span class="ri-meta-pill">${riEsc(riState.saveStatus)}</span>
          ${embedded ? `<button type="button" class="primary sp-sm-btn" data-ri-action="syncToBrief">Apply to Brief</button>` : ''}
          <button type="button" class="secondary sp-sm-btn" data-ri-action="openEditor">New / Edit Request</button>
        </div>
      </div>

      <div class="ri-kpi-strip">
        <button type="button" class="ri-kpi ${riState.filter === 'confirmed' ? 'active' : ''}" data-ri-filter="confirmed"><strong class="is-confirmed">${snap.counts.confirmed}</strong><span>Confirmed</span></button>
        <button type="button" class="ri-kpi ${riState.filter === 'unclear' ? 'active' : ''}" data-ri-filter="unclear"><strong class="is-unclear">${snap.counts.unclear}</strong><span>Unclear</span></button>
        <button type="button" class="ri-kpi ${riState.filter === 'missing' ? 'active' : ''}" data-ri-filter="missing"><strong class="is-missing">${snap.counts.missing}</strong><span>Missing</span></button>
        <button type="button" class="ri-kpi ${riState.filter === 'vague' ? 'active' : ''}" data-ri-filter="vague"><strong>${snap.counts.vagueTerms}</strong><span>Vague Terms</span></button>
      </div>

      <div class="ri-split">
        <section class="card panel ri-left-pane" aria-label="Original client message">
          <div class="row" style="justify-content:space-between;margin-bottom:10px">
            <h2>Client Message</h2>
            <div class="ri-legend"><span><i class="is-confirmed"></i>Confirmed</span><span><i class="is-unclear"></i>Unclear</span></div>
          </div>
          <div class="ri-source-viewer" id="riSourceViewer">${buildLayeredMessageHtml(snap)}</div>
          <p class="muted" style="font-size:12px;margin-top:10px">Click any highlighted phrase to scroll to and highlight its requirement card.</p>
        </section>

        <section class="card panel ri-right-pane" aria-label="Requirement Review Board">
          <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            <h2>Review Board</h2>
            <button type="button" class="secondary sp-sm-btn" data-ri-action="toggleAdd">${riIcon('plus', 13)} Add requirement</button>
          </div>
          <div class="ri-filter-row" role="tablist">
            ${[['all', 'All'], ['confirmed', 'Confirmed'], ['unclear', 'Unclear'], ['missing', 'Missing'], ['vague', 'Vague Terms']].map(([id, lbl]) => `<button type="button" role="tab" aria-selected="${riState.filter === id}" class="${riState.filter === id ? 'active' : ''}" data-ri-filter="${id}">${lbl}</button>`).join('')}
          </div>
          ${riState.addOpen ? `<form id="riAddReqForm" class="ri-add-form">
            <input name="title" placeholder="Requirement title" required>
            <input name="quote" placeholder="Exact quote from message (required for Confirmed)">
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <select name="status"><option value="unclear">Unclear</option><option value="confirmed">Confirmed</option><option value="missing">Missing</option></select>
              <select name="category">${CATEGORIES.map((c) => `<option value="${riEsc(c)}">${riEsc(c)}</option>`).join('')}</select>
              <button type="submit" class="primary sp-sm-btn">Add</button>
            </div>
          </form>` : ''}
          <div class="ri-cards-scroll">${renderBoardCards(snap)}</div>
        </section>
      </div>

      <nav class="ri-subtabs" aria-label="Analysis views">
        ${subTabs.map(([id, lbl]) => `<button type="button" class="${riState.subTab === id ? 'active' : ''}" data-ri-subtab="${id}">${lbl}</button>`).join('')}
        <button type="button" class="ri-export-inline" data-ri-action="exportMd">${riIcon('download', 13)} Export MD</button>
      </nav>
      ${riState.subTab !== 'review' ? renderSecondaryPanel(snap) : ''}
    </section>`;
  }

  function pulseItem(id) {
    riState.highlightedId = id;
    clearTimeout(riState.pulseTimer);
    repaintRi();
    riState.pulseTimer = setTimeout(() => {
      riState.highlightedId = '';
      repaintRi();
    }, 2400);
  }

  function findItemById(id) {
    const snap = riState.snapshot;
    if (!snap) return null;
    const req = (snap.requirements || []).find((r) => r.id === id);
    if (req) return { list: 'requirements', item: req };
    const miss = (snap.missingItems || []).find((m) => m.id === id);
    if (miss) return { list: 'missingItems', item: miss };
    return null;
  }

  document.addEventListener('click', async (e) => {
    if (!isRiActive()) return;
    const el = e.target.closest('button, mark');
    if (!el) return;

    if (el.dataset.riFilter) { riState.filter = el.dataset.riFilter; repaintRi(); return; }
    if (el.dataset.riSubtab) { riState.subTab = el.dataset.riSubtab; repaintRi(); return; }
    if (el.dataset.riTone) {
      riState.tone = el.dataset.riTone;
      syncSnapshot(riState.snapshot, riState.tone);
      saveStored();
      repaintRi(); return;
    }
    if (el.dataset.riJumpCard) {
      const id = el.dataset.riJumpCard;
      riState.filter = 'all';
      pulseItem(id);
      setTimeout(() => document.getElementById('ri-card-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
      return;
    }
    if (el.dataset.riJumpSrc) {
      const id = el.dataset.riJumpSrc;
      pulseItem(id);
      setTimeout(() => document.querySelector(`[data-ri-ids*="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
      return;
    }
    if (el.dataset.riReview) {
      const hit = findItemById(el.dataset.riReview);
      if (hit) { hit.item.reviewed = !hit.item.reviewed; syncSnapshot(riState.snapshot); saveStored(); repaintRi(); }
      return;
    }
    if (el.dataset.riEdit) { riState.editingId = el.dataset.riEdit; repaintRi(); return; }
    if (el.dataset.riSaveEdit) {
      const id = el.dataset.riSaveEdit;
      const hit = findItemById(id);
      if (hit) {
        const nextStatus = document.querySelector(`[data-ri-ed-status="${id}"]`)?.value || hit.item.status;
        if (nextStatus === 'confirmed' && !(hit.item.evidence || []).length) {
          toast('Cannot confirm without a verified quote from the original request.');
          return;
        }
        hit.item.title = document.querySelector(`[data-ri-ed-title="${id}"]`)?.value.trim() || hit.item.title;
        hit.item.statement = document.querySelector(`[data-ri-ed-stmt="${id}"]`)?.value.trim() || hit.item.statement;
        hit.item.category = document.querySelector(`[data-ri-ed-cat="${id}"]`)?.value || hit.item.category;
        hit.item.suggestedQuestion = document.querySelector(`[data-ri-ed-q="${id}"]`)?.value.trim() || '';
        hit.item.status = nextStatus;
        hit.item.edited = true;
        riState.editingId = '';
        syncSnapshot(riState.snapshot);
        saveStored();
        repaintRi();
      }
      return;
    }
    if (el.dataset.riDelete) {
      const id = el.dataset.riDelete;
      riState.snapshot.requirements = (riState.snapshot.requirements || []).filter((r) => r.id !== id);
      riState.snapshot.missingItems = (riState.snapshot.missingItems || []).filter((m) => m.id !== id);
      syncSnapshot(riState.snapshot);
      saveStored();
      repaintRi(); return;
    }
    if (el.dataset.riTaskDel !== undefined) {
      riState.snapshot.checklist.splice(Number(el.dataset.riTaskDel), 1);
      saveStored(); repaintRi(); return;
    }
    if (el.dataset.riQMove) {
      const [idxStr, dirStr] = el.dataset.riQMove.split(':');
      const idx = Number(idxStr);
      const target = idx + Number(dirStr);
      const list = riState.snapshot.questions;
      if (target >= 0 && target < list.length) {
        [list[idx], list[target]] = [list[target], list[idx]];
        saveStored(); repaintRi();
      }
      return;
    }
    const act = el.dataset.riAction;
    if (act === 'openEditor') { riState.editorOpen = true; repaintRi(); }
    if (act === 'closeEditor') { riState.editorOpen = false; repaintRi(); }
    if (act === 'cancelEdit') { riState.editingId = ''; repaintRi(); }
    if (act === 'toggleAdd') { riState.addOpen = !riState.addOpen; repaintRi(); }
    if (act === 'loadExample') {
      const ta = document.getElementById('riInputText');
      if (ta) ta.value = 'Need a modern website ASAP. It should have a home page, menu and contact page. Online orders if possible. Budget is around 40k.';
    }
    if (act === 'analyze') {
      const ta = document.getElementById('riInputText');
      await runAnalysis(ta ? ta.value : riState.inputText, 'auto');
    }
    if (act === 'copyBrief') { await navigator.clipboard.writeText(riState.snapshot.projectBriefMarkdown); toast('Project brief copied.'); }
    if (act === 'copyQuestions') { await navigator.clipboard.writeText(riState.snapshot.questions.map((q, i) => `${i + 1}. [${q.priority.toUpperCase()}] ${q.question}`).join('\n')); toast('Questions copied.'); }
    if (act === 'syncToBrief') { syncRiToStudioBrief(); return; }
    if (act === 'exportMd') download('briefready-intelligence-brief.md', riState.snapshot.projectBriefMarkdown, 'text/markdown');
    if (act === 'exportJson') download('briefready-intelligence.json', JSON.stringify(riState.snapshot, null, 2), 'application/json');
  });

  document.addEventListener('change', (e) => {
    if (!isRiActive()) return;
    if (e.target.dataset?.riTaskCheck) {
      const t = (riState.snapshot?.checklist || []).find((x) => x.id === e.target.dataset.riTaskCheck);
      if (t) { t.completed = Boolean(e.target.checked); syncSnapshot(riState.snapshot); saveStored(); repaintRi(); }
    }
  });

  document.addEventListener('submit', (e) => {
    if (!isRiActive()) return;
    if (e.target.id === 'riAddReqForm') {
      e.preventDefault();
      const fd = new FormData(e.target);
      const t = String(fd.get('title') || '').trim();
      const q = String(fd.get('quote') || '').trim();
      let st = String(fd.get('status') || 'unclear');
      const cat = String(fd.get('category') || 'Other');
      const sp = q ? findQuoteOffset(riState.snapshot.originalRequest, q) : null;
      if (st === 'confirmed' && !sp) {
        st = 'unclear';
        toast('Quote not found in source text — added as Unclear for safety.');
      }
      if (st === 'missing') {
        riState.snapshot.missingItems.push({ id: `HM_${riState.reqSeq++}`, title: t, statement: t, status: 'missing', category: cat, evidence: [], explanation: 'Added manually as missing information.', suggestedQuestion: t, priority: 'medium', impact: ['scope'], sourceType: 'human', reviewed: true, edited: true });
      } else {
        riState.snapshot.requirements.push({ id: `HR_${riState.reqSeq++}`, title: t, statement: t, status: st, category: cat, evidence: sp ? [{ quote: q, ...sp }] : [], explanation: 'Added manually by human reviewer.', priority: 'medium', impact: ['scope'], sourceType: 'human', reviewed: true, edited: true });
      }
      riState.addOpen = false;
      syncSnapshot(riState.snapshot);
      saveStored(); repaintRi();
    }
    if (e.target.id === 'riAddTaskForm') {
      e.preventDefault();
      const inp = document.getElementById('riNewTaskText');
      if (inp?.value.trim()) {
        riState.snapshot.checklist.push({ id: `T_custom_${Date.now().toString(36)}`, text: inp.value.trim(), derivedFromIds: ['human'], completed: false, custom: true });
        saveStored(); repaintRi();
      }
    }
  });

  async function analyzeLive(text, mode = 'auto', existingHumanItems, existingHumanMissing) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    try {
      const origin = (typeof state !== 'undefined' && state.api ? state.api : 'https://briefread-api.vercel.app').replace(/\/+$/, '');
      const res = await fetch(origin + '/api/analyze/requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original_request: clean,
          mode,
          tone: riState.tone,
          existing_human_items: existingHumanItems,
          existing_human_missing: existingHumanMissing,
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      return syncSnapshot(data, riState.tone);
    } catch {
      return runLocalDeterministicAnalysis(clean, riState.tone);
    }
  }

  window.briefreadReqIntel = {
    view,
    renderEmbedded,
    findQuoteOffset,
    analyzeSync: (text, tone = 'professional') => runLocalDeterministicAnalysis(text, tone),
    analyzeLive,
    CATEGORIES,
    PROJECT_TYPES,
    analyzeText(text) {
      riState.inputText = text;
      riState.editorOpen = false;
      void runAnalysis(text, 'auto');
    },
  };
})();
