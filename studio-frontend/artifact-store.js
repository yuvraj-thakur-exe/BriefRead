/* Centralized typed artifact store, safe URL/path/secret guards, Markdown renderer, syntax highlighter & unified ZIP manifest. */
(function () {
  const STORE_PREFIX = 'briefread.artifact.v1.';
  const DEFAULT_NODES = [
    { id: 'req', title: 'Request', sub: 'Raw client input' },
    { id: 'ev', title: 'Evidence', sub: 'Source-linked items' },
    { id: 'dec', title: 'Decisions', sub: 'Gaps & signals' },
    { id: 'task', title: 'Plan & DoD', sub: 'Option A / B tasks' },
    { id: 'out', title: 'Handoff', sub: 'Prompt & ZIP pack' },
  ];
  const DEFAULT_EDGES = [
    { id: 'e1', from: 'req', to: 'ev', label: 'Extract' },
    { id: 'e2', from: 'ev', to: 'dec', label: 'Verify' },
    { id: 'e3', from: 'dec', to: 'task', label: 'Approve' },
    { id: 'e4', from: 'task', to: 'out', label: 'Compile' },
  ];

  function sanitizeUrl(raw) {
    const val = String(raw ?? '').trim();
    if (!val) return '';
    if (val.startsWith('#') || (val.startsWith('/') && !val.startsWith('//'))) return val;
    try {
      const u = new URL(val);
      return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href : '';
    } catch {
      return '';
    }
  }

  function sanitizeArchivePath(rawPath) {
    const cleaned = String(rawPath ?? '')
      .replace(/\0/g, '')
      .replace(/\\/g, '/')
      .replace(/^[a-zA-Z]:/, '')
      .trim();
    if (!cleaned || cleaned.startsWith('/')) return '';
    const segments = cleaned
      .split('/')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== '.');
    if (!segments.length || segments.some((s) => s === '..')) return '';
    return segments.map((s) => s.replace(/[<>:"|?*]/g, '_')).join('/');
  }

  function stripSecrets(text) {
    let out = String(text ?? '');
    out = out.replace(/\bAIza[0-9A-Za-z\-_]{30,}\b/g, '[REDACTED_API_KEY]');
    out = out.replace(/\bsk-(?:proj-|or-v1-)?[0-9A-Za-z\-_]{20,}\b/g, '[REDACTED_API_KEY]');
    out = out.replace(/\bgsk_[0-9A-Za-z]{20,}\b/g, '[REDACTED_API_KEY]');
    out = out.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]');
    out = out.replace(/\b(Authorization:\s*Bearer\s+)[A-Za-z0-9\-._~+/]{20,}/gi, '$1[REDACTED_TOKEN]');
    out = out.replace(/\b(SUPABASE_SERVICE_ROLE_KEY\s*=\s*["']?)[^\s"'#]{16,}/gi, '$1[REDACTED_SECRET]');
    out = out.replace(/\b(MONGODB_URI\s*=\s*["']?)mongodb(?:\+srv)?:\/\/[^\s"'#]+/gi, '$1[REDACTED_MONGODB_URI]');
    return out;
  }

  function defaultRecord(brief) {
    const pt = brief?.decision_gate?.project_type || 'project';
    const baseTitle = typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(brief) : `${title(pt)} brief`;
    return {
      project_id: brief?.request_id || 'DRAFT',
      artifact_version: 1,
      updated_at: new Date().toISOString(),
      updated_actor: 'system',
      baseline_locked: Boolean(brief?.baseline_locked),
      pinnedComments: [],
      customTitle: '',
      customSummary: '',
      customPrompt: null,
      customQuestionnaire: null,
      customReadme: null,
      fileOverrides: {},
      flowchart: DEFAULT_NODES.map((n) => ({ ...n })),
      flowchartEdges: DEFAULT_EDGES.map((e) => ({ ...e })),
      links: [
        { id: 'lnk_1', label: 'Primary deliverable reference', url: '', note: 'Add a client reference or staging URL.' },
      ],
      assets: [
        { id: 'img_1', title: 'Client visual reference', url: '', alt: `Visual reference for ${baseTitle}` },
      ],
      buttons: [
        { id: 'btn_1', label: 'Approve scope & continue', targetTab: 'questionnaire' },
      ],
      notesList: [],
      scopeTable: [
        { id: 'row_1', item: 'Discovery & Open Questions', owner: 'Client / PM', status: 'Pending' },
      ],
      layout: { density: 'comfortable', columns: 'two', showFlowchart: true },
      humanEditedFields: [],
      staleArtifacts: [],
      auditEvents: [],
      undoStack: [],
      redoStack: [],
      lastTitleHint: baseTitle,
    };
  }

  function keyFor(brief) {
    return STORE_PREFIX + String(brief?.request_id || 'DRAFT').replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  let current = null;
  let currentKey = '';

  function clonePayload(rec) {
    return {
      customTitle: rec.customTitle,
      customSummary: rec.customSummary,
      customPrompt: rec.customPrompt,
      customQuestionnaire: rec.customQuestionnaire,
      customReadme: rec.customReadme,
      fileOverrides: { ...rec.fileOverrides },
      flowchart: rec.flowchart.map((n) => ({ ...n })),
      flowchartEdges: rec.flowchartEdges.map((e) => ({ ...e })),
      links: rec.links.map((l) => ({ ...l })),
      assets: rec.assets.map((a) => ({ ...a })),
      buttons: rec.buttons.map((b) => ({ ...b })),
      notesList: [...rec.notesList],
      scopeTable: rec.scopeTable.map((r) => ({ ...r })),
      layout: { ...rec.layout },
    };
  }

  function applyPayload(rec, snap) {
    rec.customTitle = snap.customTitle;
    rec.customSummary = snap.customSummary;
    rec.customPrompt = snap.customPrompt;
    rec.customQuestionnaire = snap.customQuestionnaire;
    rec.customReadme = snap.customReadme;
    rec.fileOverrides = { ...snap.fileOverrides };
    rec.flowchart = snap.flowchart.map((n) => ({ ...n }));
    rec.flowchartEdges = snap.flowchartEdges.map((e) => ({ ...e }));
    rec.links = snap.links.map((l) => ({ ...l }));
    rec.assets = snap.assets.map((a) => ({ ...a }));
    rec.buttons = snap.buttons.map((b) => ({ ...b }));
    rec.notesList = [...snap.notesList];
    rec.scopeTable = snap.scopeTable.map((r) => ({ ...r }));
    rec.layout = { ...snap.layout };
  }

  function load(brief) {
    const k = keyFor(brief);
    if (current && currentKey === k) return current;
    currentKey = k;
    const base = defaultRecord(brief);
    try {
      const saved = JSON.parse(localStorage.getItem(k) || 'null');
      if (saved && typeof saved === 'object') {
        current = {
          ...base,
          ...saved,
          flowchart: Array.isArray(saved.flowchart) && saved.flowchart.length ? saved.flowchart : base.flowchart,
          flowchartEdges: Array.isArray(saved.flowchartEdges) ? saved.flowchartEdges : base.flowchartEdges,
          links: Array.isArray(saved.links) ? saved.links : base.links,
          assets: Array.isArray(saved.assets) ? saved.assets : base.assets,
          buttons: Array.isArray(saved.buttons) ? saved.buttons : base.buttons,
          notesList: Array.isArray(saved.notesList) ? saved.notesList : base.notesList,
          scopeTable: Array.isArray(saved.scopeTable) ? saved.scopeTable : base.scopeTable,
          layout: { ...base.layout, ...(saved.layout || {}) },
          fileOverrides: saved.fileOverrides && typeof saved.fileOverrides === 'object' ? saved.fileOverrides : {},
          humanEditedFields: Array.isArray(saved.humanEditedFields) ? saved.humanEditedFields : [],
          staleArtifacts: Array.isArray(saved.staleArtifacts) ? saved.staleArtifacts : [],
          auditEvents: Array.isArray(saved.auditEvents) ? saved.auditEvents.slice(0, 80) : [],
          undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-20) : [],
          redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-20) : [],
        };
        if (brief && saved.briefEdits && typeof saved.briefEdits === 'object') {
          if (saved.briefEdits.custom_title) brief.custom_title = saved.briefEdits.custom_title;
          if (Array.isArray(saved.briefEdits.confirmed_items)) brief.confirmed_items = saved.briefEdits.confirmed_items;
          if (Array.isArray(saved.briefEdits.missing_decisions)) brief.missing_decisions = saved.briefEdits.missing_decisions;
          if (Array.isArray(saved.briefEdits.client_questions)) brief.client_questions = saved.briefEdits.client_questions;
          if (Array.isArray(saved.briefEdits.exclusions)) brief.exclusions = saved.briefEdits.exclusions;
          if (Array.isArray(saved.briefEdits.definition_of_done)) brief.definition_of_done = saved.briefEdits.definition_of_done;
        }
        return current;
      }
    } catch {}
    current = base;
    return current;
  }

  function save(brief) {
    if (!brief) return;
    const rec = load(brief);
    rec.updated_at = new Date().toISOString();
    const toStore = {
      ...rec,
      undoStack: rec.undoStack.slice(-15),
      redoStack: rec.redoStack.slice(-15),
      auditEvents: rec.auditEvents.slice(0, 60),
      briefEdits: {
        custom_title: brief.custom_title || '',
        confirmed_items: brief.confirmed_items || [],
        missing_decisions: brief.missing_decisions || [],
        client_questions: brief.client_questions || [],
        exclusions: brief.exclusions || [],
        definition_of_done: brief.definition_of_done || [],
      },
    };
    try {
      localStorage.setItem(keyFor(brief), JSON.stringify(toStore));
    } catch {}
  }

  function pushUndo(brief) {
    const rec = load(brief);
    rec.undoStack.push(clonePayload(rec));
    if (rec.undoStack.length > 25) rec.undoStack.shift();
    rec.redoStack = [];
  }

  function undo(brief) {
    const rec = load(brief);
    if (!rec.undoStack.length) return false;
    rec.redoStack.push(clonePayload(rec));
    const prev = rec.undoStack.pop();
    applyPayload(rec, prev);
    rec.artifact_version += 1;
    rec.updated_actor = 'human';
    rec.auditEvents.unshift({ at: new Date().toISOString(), actor: 'human', action: 'undo', detail: 'Reverted last artifact edit' });
    save(brief);
    return true;
  }

  function redo(brief) {
    const rec = load(brief);
    if (!rec.redoStack.length) return false;
    rec.undoStack.push(clonePayload(rec));
    const next = rec.redoStack.pop();
    applyPayload(rec, next);
    rec.artifact_version += 1;
    rec.updated_actor = 'human';
    rec.auditEvents.unshift({ at: new Date().toISOString(), actor: 'human', action: 'redo', detail: 'Re-applied undone edit' });
    save(brief);
    return true;
  }

  function recordEdit(brief, meta) {
    const rec = load(brief);
    rec.artifact_version += 1;
    rec.updated_actor = meta.actor || 'human';
    if (meta.field && !rec.humanEditedFields.includes(meta.field)) {
      rec.humanEditedFields.push(meta.field);
    }
    const deps = Array.isArray(meta.dependents) ? meta.dependents : ['prompt', 'readme', 'files'];
    for (const d of deps) {
      if (!rec.staleArtifacts.includes(d)) rec.staleArtifacts.push(d);
    }
    rec.auditEvents.unshift({
      at: new Date().toISOString(),
      actor: meta.actor || 'human',
      action: meta.action || 'edit',
      element_id: meta.elementId || '',
      element_type: meta.elementType || 'text',
      detail: meta.detail || `Updated ${meta.elementId || 'artifact'}`,
      prev: String(meta.prev ?? '').slice(0, 240),
      next: String(meta.next ?? '').slice(0, 240),
    });
    save(brief);
  }

  function clearStale(brief, artifactName) {
    const rec = load(brief);
    rec.staleArtifacts = artifactName ? rec.staleArtifacts.filter((x) => x !== artifactName) : [];
    save(brief);
  }

  function buildAllQuestionnaireText(brief) {
    const qs = active(brief?.client_questions);
    if (!qs.length) return 'No open clarification questions remain for this brief.';
    const order = { high: 0, medium: 1, low: 2 };
    const sorted = [...qs].sort((a, b) => (order[a.priority] ?? 2) - (order[b.priority] ?? 2));
    return [
      `Client Clarification Questionnaire — ALL ${sorted.length} Active Question(s)`,
      '(Draft — human review required; never auto-sent)',
      '',
      ...sorted.map((q, i) => {
        const refs = (q.source_refs || []).length ? ` | Refs: ${q.source_refs.join(', ')}` : '';
        return `${i + 1}. [${String(q.priority || 'medium').toUpperCase()}] ${q.question}\n   Reason: ${q.reason || 'Confirms project scope.'}${refs}`;
      }),
    ].join('\n\n');
  }

  const DOC_FOLDER_MAP = new Set([
    'PRD.md', 'TRD.md', 'ARCHITECTURE.md', 'WORKFLOWS.md', 'API_SPEC.md',
    'DATABASE_SCHEMA.md', 'UI_UX_SPEC.md', 'REQUIREMENTS_REGISTER.md',
    'DECISIONS.md', 'DEFINITION_OF_DONE.md', 'RISKS_AND_EXCLUSIONS.md',
    'TEST_PLAN.md', 'SECURITY_PRIVACY.md', 'DEPLOYMENT.md', 'CHANGE_CONTROL.md',
    'DESIGN.md', 'REQUIREMENTS.md', 'ACCEPTANCE.md',
  ]);

  function buildUnifiedManifest(brief, opts = {}) {
    if (!brief) return [];
    const rec = load(brief);
    const includeSource = Boolean(opts.includeSource);
    const rawList = [];
    const seen = new Set();
    const profile =
      typeof classifyBriefPackageNeeds === 'function'
        ? classifyBriefPackageNeeds(brief)
        : (brief.package_profile || {
            discipline: 'fullstack_web',
            discipline_label: 'Web & Software',
            complexity: 'standard',
            needs_readme: true,
            needs_prompt_file: true,
            needs_prd: true,
            needs_trd: true,
            needs_architecture: true,
            needs_workflows: true,
            needs_api_spec: true,
            needs_database_schema: true,
            needs_ui_ux_spec: true,
            needs_docs_folder: true,
            has_open_questions: true,
            omitted_files: [],
            rationale: 'Standard package profile.',
          });
    if (!brief.package_profile) {
      brief.package_profile = profile;
    }

    const pushEntry = (rawPath, content, group) => {
      const p = sanitizeArchivePath(rawPath);
      if (!p || seen.has(p)) return;
      seen.add(p);
      const overrideHit = Object.prototype.hasOwnProperty.call(rec.fileOverrides, p);
      let finalContent = overrideHit ? rec.fileOverrides[p] : content;
      if (!overrideHit && p === 'README.md' && rec.customReadme !== null) finalContent = rec.customReadme;
      if (!overrideHit && p === 'PROMPT.md' && rec.customPrompt !== null) finalContent = rec.customPrompt;
      if (!overrideHit && p === 'QUESTIONNAIRE.md' && rec.customQuestionnaire !== null) finalContent = rec.customQuestionnaire;
      rawList.push({
        path: p,
        name: p.split('/').pop(),
        folder: p.includes('/') ? p.split('/').slice(0, -1).join('/') : '',
        content: stripSecrets(finalContent),
        group,
        modified: Boolean(
          overrideHit ||
          (p === 'README.md' && rec.customReadme !== null) ||
          (p === 'PROMPT.md' && rec.customPrompt !== null) ||
          (p === 'QUESTIONNAIRE.md' && rec.customQuestionnaire !== null)
        ),
      });
    };

    const readmeText = rec.customReadme !== null ? rec.customReadme : (typeof agentReadme === 'function' ? agentReadme(brief) : '');
    const promptText = rec.customPrompt !== null ? rec.customPrompt : (typeof buildProjectPromptText === 'function' ? buildProjectPromptText(brief) : '');
    const qText = rec.customQuestionnaire !== null ? rec.customQuestionnaire : buildAllQuestionnaireText(brief);

    const isSoftware = profile.discipline === 'fullstack_web' || profile.discipline === 'mobile_app';

    if (profile.needs_readme || rec.customReadme !== null) {
      pushEntry('README.md', readmeText, 'Core');
    }
    if (profile.needs_prompt_file || rec.customPrompt !== null) {
      pushEntry('PROMPT.md', promptText, 'Core');
    }
    if (rec.customQuestionnaire !== null || (isSoftware && profile.has_open_questions)) {
      pushEntry('QUESTIONNAIRE.md', qText, 'Core');
    }

    const bp = state.blueprint || (typeof buildInstantBlueprint === 'function' ? buildInstantBlueprint(brief) : null);
    for (const sec of (bp?.sections || [])) {
      const rawName = sec.filename || `${String(sec.title || 'section').replace(/\s+/g, '_').toUpperCase()}.md`;
      if (rawName === 'README.md' && !profile.needs_readme && rec.customReadme === null) continue;
      if (rawName === 'PROMPT.md' && !profile.needs_prompt_file && rec.customPrompt === null) continue;
      const mapped = (profile.needs_docs_folder && DOC_FOLDER_MAP.has(rawName)) ? `docs/${rawName}` : rawName;
      pushEntry(mapped, sec.content || '', isSoftware ? 'IDE Blueprint' : profile.discipline_label);
    }

    const coreHandoff = typeof handoffFiles === 'function' ? handoffFiles(brief, includeSource) : [];
    for (const f of coreHandoff) {
      if (f.name === 'README.md' && !profile.needs_readme && rec.customReadme === null) continue;
      if (f.name === 'PRD.md' && !profile.needs_prd) continue;
      if (f.name === 'TRD.md' && !profile.needs_trd) continue;
      if (f.name === 'DESIGN.md' && !profile.needs_ui_ux_spec) continue;
      const mapped = f.name === 'brief.json' ? 'data/brief.json' : ((profile.needs_docs_folder && DOC_FOLDER_MAP.has(f.name)) ? `docs/${f.name}` : f.name);
      pushEntry(mapped, f.content, f.name === 'brief.json' ? 'Data' : 'Handoff');
    }

    const manifestMeta = {
      project_id: rec.project_id,
      artifact_version: rec.artifact_version,
      updated_at: rec.updated_at,
      baseline_locked: Boolean(rec.baseline_locked),
      title: rec.customTitle || (typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(brief) : ''),
      summary: rec.customSummary || '',
      package_profile: profile,
      omitted_files: profile.omitted_files || [],
      flowchart: { nodes: rec.flowchart, edges: rec.flowchartEdges },
      links: rec.links.filter((l) => l.url || l.label),
      assets: rec.assets,
      buttons: rec.buttons,
      scope_table: rec.scopeTable,
      layout: rec.layout,
      stale_artifacts: rec.staleArtifacts,
      human_edited_fields: rec.humanEditedFields,
      file_count: rawList.length + 1,
    };
    pushEntry('data/artifact-manifest.json', JSON.stringify(manifestMeta, null, 2), 'Data');
    return rawList;
  }

  function renderSafeMarkdown(md) {
    const lines = String(md ?? '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let inCode = false;
    let codeBuf = [];
    let inList = false;

    const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };
    const formatInline = (text) => {
      let s = esc(text);
      s = s.replace(/`([^`]+)`/g, '<code class="sp-inline-code">$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
        const safe = sanitizeUrl(url.replace(/&amp;/g, '&'));
        return safe ? `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
      });
      return s;
    };

    for (const raw of lines) {
      if (raw.trim().startsWith('```')) {
        closeList();
        if (!inCode) { inCode = true; codeBuf = []; }
        else { out.push(`<pre class="sp-md-code"><code>${esc(codeBuf.join('\n'))}</code></pre>`); inCode = false; }
        continue;
      }
      if (inCode) { codeBuf.push(raw); continue; }
      const trimmed = raw.trim();
      if (!trimmed) { closeList(); continue; }
      if (/^---+$/.test(trimmed)) { closeList(); out.push('<hr class="sp-md-hr">'); continue; }
      const hMatch = raw.match(/^(#{1,4})\s+(.*)$/);
      if (hMatch) {
        closeList();
        const lvl = hMatch[1].length;
        out.push(`<h${Math.min(4, lvl)} class="sp-md-h${lvl}">${formatInline(hMatch[2])}</h${Math.min(4, lvl)}>`);
        continue;
      }
      if (trimmed.startsWith('> ')) {
        closeList();
        out.push(`<blockquote class="sp-md-quote">${formatInline(trimmed.slice(2))}</blockquote>`);
        continue;
      }
      if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        if (!inList) { out.push('<ul class="sp-md-list">'); inList = true; }
        out.push(`<li>${formatInline(trimmed.replace(/^([-*]|\d+\.)\s+/, ''))}</li>`);
        continue;
      }
      closeList();
      out.push(`<p class="sp-md-p">${formatInline(raw)}</p>`);
    }
    closeList();
    if (inCode) out.push(`<pre class="sp-md-code"><code>${esc(codeBuf.join('\n'))}</code></pre>`);
    return `<div class="sp-md-render">${out.join('')}</div>`;
  }

  function highlightLine(filePath, line) {
    const ext = String(filePath || '').split('.').pop().toLowerCase();
    const safe = esc(line || ' ');
    if (ext === 'json') {
      return safe
        .replace(/(&quot;[^&]+?&quot;)(\s*:)/g, '<span class="tok-key">$1</span>$2')
        .replace(/:\s*(&quot;[^&]*?&quot;)/g, ': <span class="tok-str">$1</span>')
        .replace(/\b(true|false|null)\b/g, '<span class="tok-bool">$1</span>')
        .replace(/\b(-?\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    }
    if (ext === 'md') {
      if (/^#{1,4}\s/.test(line)) return `<span class="tok-hd">${safe}</span>`;
      if (/^&gt;/.test(safe)) return `<span class="tok-quote">${safe}</span>`;
      return safe
        .replace(/(\*\*[^*]+?\*\*)/g, '<span class="tok-bold">$1</span>')
        .replace(/(`[^`]+?`)/g, '<span class="tok-code">$1</span>');
    }
    return safe;
  }

  window.briefreadArtifacts = {
    load,
    save,
    pushUndo,
    undo,
    redo,
    recordEdit,
    clearStale,
    sanitizeUrl,
    sanitizeArchivePath,
    stripSecrets,
    buildAllQuestionnaireText,
    buildUnifiedManifest,
    renderSafeMarkdown,
    highlightLine,
    reset(brief) {
      if (!brief) return;
      try { localStorage.removeItem(keyFor(brief)); } catch {}
      current = defaultRecord(brief);
      currentKey = keyFor(brief);
    },
  };
})();
