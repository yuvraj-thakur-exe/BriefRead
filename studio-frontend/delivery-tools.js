/* Full-stack Delivery Tools: Task Plan (Option A/B), DoD, Change Orders, Pushback, Calculator, Exclusions & Clauses, Export Helpers. */
let deliveryState = {
  planKey: '',
  planData: null,
  planLoading: false,
  taskStatus: {},
  pushbackTone: 'professional',
  calcCurrency: 'USD',
  calcQuote: '',
  calcPct: '',
  calcRate: '',
  calcHours: '',
  questionFormat: 'short_message',
};

function escapeReg(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildLocalSolutionOptions(brief) {
  const confirmed = active(brief?.confirmed_items);
  const openMissing = active(brief?.missing_decisions).filter((m) => !(m.resolved_value || '').trim());
  const openUnclear = active(brief?.unclear_items);
  const core = confirmed.filter((c) => c.category === 'Deliverable' || c.category === 'Platform');
  const leanItems = core.length ? core : confirmed.slice(0, Math.min(2, confirmed.length));
  return [
    {
      id: 'option_a_lean',
      label: 'Option A — Lean First Release',
      strategy: 'lean_mvp',
      summary: leanItems.length
        ? `Ship ${leanItems.length} core requirement(s) first and move open decisions or extras to Phase 2.`
        : 'Pause delivery commitments until at least one verifiable deliverable is confirmed.',
      included_item_ids: leanItems.map((x) => x.id),
      deferred_or_open_ids: [...openMissing.map((x) => x.id), ...openUnclear.map((x) => x.id)],
      trade_offs: [
        'Lower rework risk while budget, deadline, or style references stay open.',
        'Defers secondary polish and optional integrations to a written Change Order.',
        'Pricing and delivery dates remain To be confirmed.',
      ],
      next_client_decision: 'Confirm if a phased first release matches your launch goal.',
    },
    {
      id: 'option_b_full',
      label: 'Option B — Complete Scoped Release',
      strategy: 'full_scope',
      summary: confirmed.length
        ? `Deliver all ${confirmed.length} requirement(s) in one launch after resolving every open gap.`
        : 'Collect complete written specifications before quoting or starting build.',
      included_item_ids: confirmed.map((x) => x.id),
      deferred_or_open_ids: [...openMissing.map((x) => x.id), ...openUnclear.map((x) => x.id)],
      trade_offs: [
        'Single unified launch with fewer phased handoffs once scope is frozen.',
        'Higher scope-creep risk if started while open decisions stay unconfirmed.',
        'Final effort, cost, and timeline remain To be confirmed.',
      ],
      next_client_decision: 'Resolve all P0/P1 client questions so full scope can be quoted.',
    },
  ];
}

function buildLocalPlanTasks(brief) {
  const tasks = [];
  active(brief?.missing_decisions)
    .filter((m) => !(m.resolved_value || '').trim())
    .forEach((m) => {
      tasks.push({
        id: 't_' + m.id,
        phase: 'Discovery',
        priority: 'P0',
        title: 'Confirm ' + m.field,
        rationale: m.why_it_matters || 'Open decision must be resolved before quoting.',
        owner_role: 'Client / PM',
        source_refs: [m.id],
      });
    });
  active(brief?.unclear_items).forEach((u) => {
    tasks.push({
      id: 't_' + u.id,
      phase: 'Discovery',
      priority: 'P0',
      title: 'Clarify “' + u.term + '”',
      rationale: u.reason || 'Subjective term requires concrete criteria or reference.',
      owner_role: 'Client / PM',
      source_refs: [u.id],
    });
  });
  active(brief?.confirmed_items).forEach((c) => {
    tasks.push({
      id: 't_' + c.id,
      phase: 'Build',
      priority: 'P1',
      title: c.detail,
      rationale: 'Derived from source quote ' + c.id + ' (' + c.category + ').',
      owner_role: c.category === 'Design' ? 'Designer' : c.category === 'Content' ? 'Content / Client' : 'Builder',
      source_refs: [c.id],
    });
  });
  active(brief?.definition_of_done).forEach((d) => {
    tasks.push({
      id: 't_' + d.id,
      phase: 'Acceptance',
      priority: 'P2',
      title: d.text,
      rationale: 'Acceptance verification tied to ' + ((d.derived_from_item_ids || []).join(', ') || 'confirmed scope') + '.',
      owner_role: 'QA / Reviewer',
      source_refs: d.derived_from_item_ids || [],
    });
  });
  return tasks;
}

function getEffectiveExclusions(brief) {
  if (Array.isArray(brief?.exclusions) && brief.exclusions.length) return brief.exclusions;
  const pt = String(brief?.decision_gate?.project_type || 'other');
  const defaults = pt.includes('video')
    ? [
        { id: 'ex_src', item: 'Editable project files (.prproj / .aep / .drp) & raw footage archives', reason: 'Requires explicit written scope and licensing.' },
        { id: 'ex_lic', item: 'Paid stock footage, commercial music licenses, and voiceover talent fees', reason: 'Third-party licensing costs remain outside editing scope.' },
        { id: 'ex_rev', item: 'Unlimited revisions or unstated cutdown ratios', reason: 'Revision rounds stay To be confirmed.' },
      ]
    : [
        { id: 'ex_copy', item: 'Original copywriting, blog articles, and photography shoots', reason: 'Client content ownership must be confirmed first.' },
        { id: 'ex_host', item: 'Domain fees, paid hosting subscriptions, and third-party SaaS bills', reason: 'Ongoing infrastructure costs are excluded unless agreed in writing.' },
        { id: 'ex_seo', item: 'Ongoing SEO campaigns, paid ads management, and traffic guarantees', reason: 'Post-launch marketing sits outside initial delivery.' },
        { id: 'ex_rev', item: 'Unlisted integrations, post-launch retainers, and unlimited revisions', reason: 'Additional requests require a written Change Order.' },
      ];
  return defaults;
}

function getEffectiveClauses(brief) {
  if (Array.isArray(brief?.boundary_clauses) && brief.boundary_clauses.length) return brief.boundary_clauses;
  const confirmedCount = active(brief?.confirmed_items).length;
  const exclCount = getEffectiveExclusions(brief).filter((x) => !x.dismissed).length;
  return [
    { id: 'bc_scope', title: 'Scope Definition Clause (Draft)', clause_text: `Deliverables are limited to the ${confirmedCount} reviewed requirement(s) in the approved BriefRead scope. Unstated deliverables remain out of scope until agreed in writing.` },
    { id: 'bc_rev', title: 'Revision Cap Clause (Draft)', clause_text: 'Included revision rounds: To be confirmed before signing. Extra revisions require written approval and a separate fee (To be confirmed).' },
    { id: 'bc_change', title: 'Change Order Clause (Draft)', clause_text: 'Additions or changes affecting scope, schedule, or cost require a written Change Order approved by both parties before work begins.' },
    { id: 'bc_excl', title: 'Explicit Exclusions Clause (Draft)', clause_text: `The ${exclCount} item(s) listed under Not Included are excluded unless added by a signed Change Order.` },
    { id: 'bc_cancel', title: 'Pause & Cancellation Terms (Draft)', clause_text: 'Deposit, notice period, and kill-fee terms: To be confirmed. (Draft placeholder only — not legal advice.)' },
  ];
}

function buildQuestionnaireText(brief, format = 'short_message') {
  const qs = active(brief?.client_questions);
  if (!qs.length) return 'No open clarification questions remain for this brief.';
  const order = { high: 0, medium: 1, low: 2 };
  const sorted = [...qs].sort((a, b) => (order[a.priority] ?? 2) - (order[b.priority] ?? 2));
  if (format === 'short_message') {
    const top = (sorted.filter((q) => q.priority === 'high').length ? sorted.filter((q) => q.priority === 'high') : sorted).slice(0, 5);
    return ['Hello! To avoid assumptions and scope the project accurately, could you briefly confirm:', '', ...top.map((q, i) => `${i + 1}. ${q.question}`), '', 'Short bullet answers are completely fine.'].join('\n');
  }
  if (format === 'standard_questionnaire') {
    return ['Project Discovery Questionnaire (Draft — Review Before Sending)', '', ...sorted.map((q, i) => `${i + 1}. [${String(q.priority || 'medium').toUpperCase()}] ${q.question}\n   Why it matters: ${q.reason || 'Confirms project scope.'}`)].join('\n\n');
  }
  return ['# Detailed Client Intake Form (Draft — Review Before Sending)', '', ...sorted.map((q, i) => `## ${i + 1}. [${String(q.priority || 'medium').toUpperCase()}] ${q.question}\n- **Why it matters:** ${q.reason || 'Confirms scope.'}\n- **Refs:** ${(q.source_refs || []).join(', ') || 'General scope'}\n- **Client response:** To be confirmed`)].join('\n\n');
}

function buildProjectPromptText(brief) {
  if (!brief) return '';
  const approved = active(brief.confirmed_items).filter((x) => x.human_approved && sourceMatches(brief, x));
  const pending = active(brief.confirmed_items).filter((x) => !approved.includes(x));
  const missing = active(brief.missing_decisions);
  const excl = getEffectiveExclusions(brief).filter((x) => !x.dismissed);
  return [
    `# Project Implementation Prompt (${title(brief.decision_gate?.project_type)})`,
    '',
    '## Working Rules (Zero-Assumption)',
    '- Implement ONLY explicitly approved requirements linked to exact source quotes.',
    '- Do NOT invent unstated features, budgets, dates, tech stacks, or third-party integrations.',
    '- Keep pending items and open decisions clearly marked `To be confirmed`.',
    '',
    `## Approved Requirements (${approved.length})`,
    approved.length ? approved.map((x) => `- [${x.id}] (${x.category}) ${x.detail}\n  Quote: "${x.source_quote}"`).join('\n') : '- None approved yet — review Evidence tab before coding.',
    '',
    `## Pending Review (${pending.length})`,
    pending.length ? pending.map((x) => `- [${x.id}] ${x.detail} (Pending human approval)`).join('\n') : '- None.',
    '',
    `## Open Decisions (${missing.length})`,
    missing.length ? missing.map((m) => `- ${m.field}: ${m.resolved_value || 'To be confirmed'}`).join('\n') : '- None open.',
    '',
    `## Explicit Exclusions (${excl.length})`,
    excl.map((x) => `- NOT INCLUDED: ${x.item}`).join('\n'),
  ].join('\n');
}

function buildPushbackScripts(deltas) {
  const verified = (deltas || []).filter((d) => d.change_type !== 'unclear_change');
  const lines = verified.length ? verified.map((d) => `- ${d.summary}`).join('\n') : '- [Summarize the requested scope addition]';
  return {
    collaborative: `Great idea! I reviewed your follow-up request and noticed these item(s) sit outside our locked baseline:\n${lines}\n\nI would be glad to help with this. Would you like me to send a quick Change Order with updated timeline and cost (To be confirmed) before starting?`,
    professional: `Thank you for the update. To keep our project aligned with the approved scope, the following item(s) fall outside our current baseline:\n${lines}\n\nPlease confirm whether you want these added as a separate Change Order (timeline and cost: To be confirmed) or deferred to Phase 2.`,
    firm: `Per our approved baseline, the item(s) below are outside current project scope:\n${lines}\n\nWork on additional items cannot begin until a written Change Order is approved with revised scope, cost, and timeline (To be confirmed).`,
  };
}

function calcEstimateMarkup() {
  const q = parseFloat(deliveryState.calcQuote);
  const pct = parseFloat(deliveryState.calcPct);
  const rate = parseFloat(deliveryState.calcRate);
  const hrs = parseFloat(deliveryState.calcHours);
  const cur = (deliveryState.calcCurrency || 'USD').toUpperCase().slice(0, 6);
  const byPct = Number.isFinite(q) && q >= 0 && Number.isFinite(pct) && pct >= 0 ? Math.round(q * (pct / 100) * 100) / 100 : null;
  const byHrs = Number.isFinite(rate) && rate >= 0 && Number.isFinite(hrs) && hrs >= 0 ? Math.round(rate * hrs * 100) / 100 : null;
  return `<section class="card panel stack">
    <div class="row"><div class="grow"><h2>Change Cost Calculator</h2><p class="muted">Calculated strictly from your own inputs — not AI pricing.</p></div>${tag('User estimate only', true)}</div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">
      <label class="field">Currency<input data-calc="calcCurrency" maxlength="6" value="${esc(cur)}"></label>
      <label class="field">Original quote<input type="number" min="0" data-calc="calcQuote" placeholder="e.g. 2000" value="${esc(deliveryState.calcQuote)}"></label>
      <label class="field">Scope increase %<input type="number" min="0" data-calc="calcPct" placeholder="e.g. 20" value="${esc(deliveryState.calcPct)}"></label>
      <label class="field">Hourly rate<input type="number" min="0" data-calc="calcRate" placeholder="e.g. 50" value="${esc(deliveryState.calcRate)}"></label>
      <label class="field">Extra hours<input type="number" min="0" data-calc="calcHours" placeholder="e.g. 8" value="${esc(deliveryState.calcHours)}"></label>
    </div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
      <div class="quote"><small class="muted">By % of original quote</small><div id="calcPctOut" style="font-size:20px;font-weight:700;margin-top:4px">${byPct !== null ? esc(cur + ' ' + byPct.toLocaleString()) : 'Enter quote & %'}</div></div>
      <div class="quote"><small class="muted">By hourly rate × extra hours</small><div id="calcHrsOut" style="font-size:20px;font-weight:700;margin-top:4px">${byHrs !== null ? esc(cur + ' ' + byHrs.toLocaleString()) : 'Enter rate & hours'}</div></div>
    </div>
    <div class="row"><button type="button" class="secondary" data-action="verifyEstimate">Recalculate on server</button><small id="calcApiStatus" class="muted"></small></div>
  </section>`;
}

function updateCalcOutputs() {
  const q = parseFloat(deliveryState.calcQuote);
  const pct = parseFloat(deliveryState.calcPct);
  const rate = parseFloat(deliveryState.calcRate);
  const hrs = parseFloat(deliveryState.calcHours);
  const cur = (deliveryState.calcCurrency || 'USD').toUpperCase().slice(0, 6);
  const byPct = Number.isFinite(q) && q >= 0 && Number.isFinite(pct) && pct >= 0 ? Math.round(q * (pct / 100) * 100) / 100 : null;
  const byHrs = Number.isFinite(rate) && rate >= 0 && Number.isFinite(hrs) && hrs >= 0 ? Math.round(rate * hrs * 100) / 100 : null;
  if ($('calcPctOut')) $('calcPctOut').textContent = byPct !== null ? `${cur} ${byPct.toLocaleString()}` : 'Enter quote & %';
  if ($('calcHrsOut')) $('calcHrsOut').textContent = byHrs !== null ? `${cur} ${byHrs.toLocaleString()}` : 'Enter rate & hours';
}

async function syncPlanFromApi(brief) {
  if (!brief || !state.api) return;
  const key = brief.request_id + ':' + active(brief.confirmed_items).length + ':' + active(brief.missing_decisions).length;
  if (deliveryState.planKey === key && deliveryState.planData) return;
  deliveryState.planKey = key;
  deliveryState.planLoading = true;
  try {
    const res = await post('/api/plan', { brief: normalizeBriefForApi(brief) });
    deliveryState.planData = res;
    if (state.page === 'tasks') render();
  } catch {
    deliveryState.planData = null;
  } finally {
    deliveryState.planLoading = false;
  }
}

function enhancedTaskPlanView(brief) {
  void syncPlanFromApi(brief);
  const data = deliveryState.planData;
  const options = data?.solution_options?.length ? data.solution_options : buildLocalSolutionOptions(brief);
  const tasks = data?.tasks?.length ? data.tasks : buildLocalPlanTasks(brief);
  const phases = ['Discovery', 'Build', 'Acceptance'];
  return heading('Task plan', 'Option A vs Option B release comparison and phased delivery board derived strictly from the brief.', btn('Copy Prompt', 'copyPrompt', 'copy')) + `
    <div class="view-stack">
      <section class="card panel stack">
        <div class="row"><div class="grow"><h2>Release Options (Option A vs Option B)</h2><p class="muted">Compare phased MVP vs full-scope launch before committing timeline or cost.</p></div>${tag(data ? 'Synced' : 'Draft suggestion', !data)}</div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">
          ${options.map((opt) => `<article class="card panel stack" style="background:rgba(16,20,31,0.55)">
            <div class="row"><strong class="grow">${esc(opt.label)}</strong>${tag((opt.included_item_ids || []).length + ' in / ' + (opt.deferred_or_open_ids || []).length + ' open')}</div>
            <p class="muted">${esc(opt.summary)}</p>
            <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.5">${(opt.trade_offs || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
            <div class="quote"><small class="muted">Next client decision</small><div>${esc(opt.next_client_decision)}</div></div>
          </article>`).join('')}
        </div>
      </section>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">
        ${phases.map((phase) => {
          const list = tasks.filter((t) => t.phase === phase);
          return `<section class="card panel stack">
            <div class="row"><h2 class="grow">${phase}</h2>${tag(String(list.length), phase === 'Discovery' && list.length > 0)}</div>
            ${list.length ? list.map((t) => {
              const st = deliveryState.taskStatus[t.id] || 'todo';
              return `<article class="quote stack" style="margin:0">
                <div class="row">${tag(t.priority || 'P1', t.priority === 'P0')}<select data-task-status="${esc(t.id)}" aria-label="Status for ${esc(t.title)}" style="font-size:12px;padding:4px 6px"><option value="todo" ${st === 'todo' ? 'selected' : ''}>To do</option><option value="in_progress" ${st === 'in_progress' ? 'selected' : ''}>In progress</option><option value="blocked" ${st === 'blocked' ? 'selected' : ''}>Blocked</option><option value="done" ${st === 'done' ? 'selected' : ''}>Done</option></select></div>
                <strong>${esc(t.title)}</strong>
                <small class="muted">${esc(t.rationale || '')}</small>
                <small class="muted">${esc(t.owner_role || 'Builder')} · Refs: ${esc((t.source_refs || []).join(', ') || 'none')}</small>
              </article>`;
            }).join('') : '<p class="muted">No tasks in this phase.</p>'}
          </section>`;
        }).join('')}
      </div>
    </div>`;
}

function enhancedDodView(brief) {
  const items = active(brief.definition_of_done);
  const checked = items.filter((d) => d.checked).length;
  const pct = items.length ? Math.round((checked / items.length) * 100) : 0;
  return heading('Definition of Done', 'Editable acceptance checks linked strictly to confirmed source requirements.', '<div class="row">' + btn('Add check', 'addDod', 'plus') + btn('Copy checklist', 'copyDod', 'copy') + '</div>') + `
    <div class="view-stack">
      <div class="card panel stack">
        <div class="row"><strong class="grow">Completion progress</strong>${tag(`${checked} of ${items.length} done (${pct}%)`, pct < 100)}</div>
        <div class="freelance-progress"><i style="width:${pct}%"></i></div>
      </div>
      <div class="stack">
        ${items.map((d) => `<div class="card panel row" style="align-items:flex-start">
          <label class="check-line grow" style="margin:0"><input type="checkbox" data-dod="${esc(d.id)}" ${d.checked ? 'checked' : ''}><span><strong>${esc(d.text)}</strong><small class="muted" style="display:block">Derived from: ${esc((d.derived_from_item_ids || []).join(', ') || 'none')}</small></span></label>
          <button type="button" class="secondary" data-dismiss-dod="${esc(d.id)}" aria-label="Remove check">Remove</button>
        </div>`).join('') || '<div class="card empty">No acceptance items recorded yet.</div>'}
      </div>
    </div>`;
}

function renderChangeOrderResult(res) {
  if (!res) return '';
  const deltas = Array.isArray(res.deltas) ? res.deltas : [];
  const scripts = res.pushback_scripts || buildPushbackScripts(deltas);
  const tone = deliveryState.pushbackTone || 'professional';
  const badgeLabel = { added: 'Added scope', modified: 'Modified', removed: 'Removed', unclear_change: 'Unclear change' };
  return `<div class="view-stack" style="margin-top:16px">
    <section class="card panel stack">
      <div class="row"><h2 class="grow">Detected Scope Deltas (${deltas.length})</h2>${tag(res.is_scope_change_detected ? 'Scope change detected' : 'No scope creep', Boolean(res.is_scope_change_detected))}</div>
      ${deltas.length ? deltas.map((d) => `<article class="quote stack" style="margin:0">
        <div class="row">${tag(badgeLabel[d.change_type] || d.change_type, d.change_type === 'added' || d.change_type === 'removed')}${tag(d.verified === false ? 'Review quote' : 'Quote verified', d.verified === false)}</div>
        <strong>${esc(d.summary)}</strong>
        <p class="muted">${esc(d.impact_note || '')}</p>
        ${d.source_quote ? `<small class="muted">“${esc(d.source_quote)}”</small>` : ''}
      </article>`).join('') : '<p class="muted">No scope changes detected against this baseline.</p>'}
    </section>
    ${res.draft_change_order_note ? `<section class="card panel stack">
      <div class="row"><h2 class="grow">Draft Change-Order Note</h2>${btn('Copy note', 'copyChangeNote', 'copy')}</div>
      <div class="quote" style="white-space:pre-wrap">${esc(res.draft_change_order_note)}</div>
    </section>` : ''}
    <section class="card panel stack">
      <div class="row"><h2 class="grow">3-Tone Pushback Scripts (Draft Only)</h2>${btn('Copy script', 'copyPushback', 'copy')}</div>
      <div class="row">${[['collaborative', 'Collaborative'], ['professional', 'Professional'], ['firm', 'Firm']].map(([id, label]) => `<button type="button" class="${tone === id ? 'primary' : 'secondary'}" data-pushback-tone="${id}">${label}</button>`).join('')}</div>
      <div class="quote" id="pushbackText" style="white-space:pre-wrap">${esc(scripts[tone] || '')}</div>
    </section>
  </div>`;
}

function enhancedChangeOrderView(brief) {
  return heading('Change orders', 'Compare follow-up requests against your baseline, copy polite pushback scripts, and estimate extra cost from your own inputs.') + `
    <div class="view-stack">
      <div class="card panel">
        <form id="changeForm" class="stack">
          <div class="field"><label for="followup">Follow-up client message</label><textarea id="followup" required placeholder="Paste follow-up request (e.g., Also add online payments, multi-language support, and an admin dashboard)…"></textarea></div>
          <div class="row"><button class="primary" type="submit">Detect scope changes</button>${tag('Baseline stays locked', false)}</div>
        </form>
      </div>
      <div id="changeOutput">${state.change ? renderChangeOrderResult(state.change) : ''}</div>
      ${calcEstimateMarkup()}
    </div>`;
}

function buildInstantBlueprint(brief) {
  if (!brief) return null;
  const profile = typeof classifyBriefPackageNeeds === 'function'
    ? classifyBriefPackageNeeds(brief)
    : { discipline: 'fullstack_web', discipline_label: title(brief.decision_gate?.project_type || 'project'), complexity: 'standard', needs_readme: true, needs_prompt_file: true, needs_prd: true, needs_trd: true, needs_architecture: true, needs_workflows: true, needs_api_spec: true, needs_database_schema: true, needs_ui_ux_spec: true, has_open_questions: true, omitted_files: [], rationale: 'Software blueprint' };
  const openMissing = active(brief.missing_decisions).filter((m) => !(m.resolved_value || '').trim());

  // Non-software creative / service / static-web / ai_automation briefs get tailored production docs,
  // omitting boilerplate PRD/TRD/Architecture/API/DB templates completely.
  if (profile.discipline !== 'fullstack_web' && profile.discipline !== 'mobile_app') {
    const tailored = typeof buildTailoredPackFiles === 'function'
      ? buildTailoredPackFiles(brief, false)
      : { profile, sections: [] };
    return {
      gate_verdict: openMissing.length ? `Clarify ${openMissing.length} open decision(s) before locking scope` : 'Ready for review',
      mode: 'instant_local',
      package_profile: profile,
      omitted_files: profile.omitted_files || [],
      sections: tailored.sections,
    };
  }

  const pt = title(brief.decision_gate?.project_type || 'project');
  const confirmed = active(brief.confirmed_items);
  const approved = confirmed.filter((x) => x.human_approved && sourceMatches(brief, x));
  const pending = confirmed.filter((x) => !approved.includes(x));
  const unclear = active(brief.unclear_items);
  const missing = active(brief.missing_decisions);
  const dod = active(brief.definition_of_done);
  const qs = active(brief.client_questions);
  const risks = active(brief.risk_alerts);
  const excl = getEffectiveExclusions(brief).filter((x) => !x.dismissed);
  const clauses = getEffectiveClauses(brief);
  const sig = brief.decision_2_signals || state.gate?.decision_2_signals;
  const bullet = (arr, fn) => arr.length ? arr.map(fn).join('\n') : '- None recorded (To be confirmed).';
  const reqRows = bullet(confirmed, (x) => `- **[${x.id}] (${x.category})** ${x.detail}\n  - Status: ${x.human_approved ? 'Approved' : 'Pending human review'}\n  - Quote: "${x.source_quote || 'None'}"`);
  const decRows = bullet(missing, (m) => `- **[${m.id}] ${m.field}:** ${m.resolved_value || 'To be confirmed'}${m.why_it_matters ? ` — ${m.why_it_matters}` : ''}`);
  const dodRows = bullet(dod, (d) => `- [${d.checked ? 'x' : ' '}] **${d.id}:** ${d.text} (refs: ${(d.derived_from_item_ids || []).join(', ') || 'none'})`);
  const qRows = bullet(qs, (q, i) => `${i + 1}. **[${String(q.priority || 'medium').toUpperCase()}]** ${q.question}${q.reason ? ` — ${q.reason}` : ''}`);
  const exclRows = bullet(excl, (ex) => `- NOT INCLUDED: ${ex.item} — ${ex.reason || 'Out of scope'}`);
  const riskRows = bullet(risks, (r) => `- **[${r.severity || 'medium'}] ${r.title}:** ${r.reason}`);
  const unclearRows = bullet(unclear, (u) => `- **${u.term}:** ${u.reason}`);
  const techItems = confirmed.filter((x) => /platform|functionality|technical|integration|performance/i.test(x.category || '') || /\b(api|mobile|responsive|load|database|admin|speed|video|format)\b/i.test(x.detail || ''));
  const designItems = confirmed.filter((x) => /design|visual|brand|logo|layout|ui|ux|cinematic|premium|modern/i.test(`${x.category} ${x.detail}`));
  const optA = buildLocalSolutionOptions(brief)[0];
  const optB = buildLocalSolutionOptions(brief)[1];
  const planTasks = buildLocalPlanTasks(brief);

  const candidateSections = [
    { include: profile.needs_readme, filename: 'README.md', title: 'Agent Handoff README', summary: 'Zero-assumption rules, approved vs pending scope, and working guide.', content: agentReadme(brief) },
    { include: profile.needs_prd, filename: 'PRD.md', title: 'Product Requirements', summary: `${confirmed.length} requirement(s), ${openMissing.length} open decision(s).`, content: `# Product Requirements Document — ${pt}\n\nBrief ID: \`${brief.request_id}\`\n\n## Requirements\n${reqRows}\n\n## Open Decisions\n${decRows}\n\n## Explicit Exclusions\n${exclRows}\n` },
    { include: profile.needs_trd, filename: 'TRD.md', title: 'Technical Requirements', summary: 'Strictly derived technical scope without invented stack choices.', content: `# Technical Requirements — ${pt}\n\n> Stack, hosting, and architecture choices stay \`To be confirmed\` unless stated in client quotes.\n\n## Quoted Technical Needs\n${bullet(techItems, (x) => `- **[${x.id}]** ${x.detail} ("${x.source_quote || ''}")`)}\n\n## Open Technical Decisions\n${decRows}\n` },
    { include: profile.needs_architecture, filename: 'ARCHITECTURE.md', title: 'System Architecture', summary: 'High-level flow aligned strictly to approved requirements.', content: `# Architecture Outline — ${pt}\n\n\`\`\`\nClient Request -> Evidence Register -> Decision Gate -> Option A/B Plan -> Reviewed Handoff\n\`\`\`\n\n- Confirmed requirements: ${confirmed.length}\n- Pending approval: ${pending.length}\n- Open decisions: ${openMissing.length}\n- Integration points: To be confirmed.\n` },
    { include: profile.needs_workflows, filename: 'WORKFLOWS.md', title: 'Delivery Workflows', summary: 'Phased task plan across Discovery, Build, and Acceptance.', content: `# Delivery Workflows — ${pt}\n\n## ${optA.label}\n${optA.summary}\n\n## ${optB.label}\n${optB.summary}\n\n## Phased Tasks\n${bullet(planTasks, (t) => `- [${t.phase} · ${t.priority}] ${t.title} — ${t.owner_role}`)}\n` },
    { include: profile.needs_api_spec, filename: 'API_SPEC.md', title: 'API Contract Outline', summary: 'Endpoints stay unassumed until backend scope is confirmed.', content: `# API Contract Outline — ${pt}\n\nStatus: To be confirmed based on approved technical requirements.\n\n## Candidate Endpoints\n- Derive endpoints strictly from approved Functionality items:\n${bullet(techItems, (x) => `  - [${x.id}] ${x.detail}`)}\n` },
    { include: profile.needs_database_schema, filename: 'DATABASE_SCHEMA.md', title: 'Data Model Outline', summary: 'Entities tied to confirmed workflows only.', content: `# Database Schema Outline — ${pt}\n\nStatus: To be confirmed (no database engine assumed).\n\n## Candidate Entities\n${bullet(confirmed, (x) => `- Derive schema fields only after confirming **[${x.id}]** (${x.detail})`)}` },
    { include: profile.needs_ui_ux_spec, filename: 'UI_UX_SPEC.md', title: 'UI/UX & Design Spec', summary: 'Design expectations and unresolved style adjectives.', content: `# UI/UX Specification — ${pt}\n\n## Quoted Design & Brand Notes\n${bullet(designItems, (x) => `- **[${x.id}]** ${x.detail} ("${x.source_quote || ''}")`)}\n\n## Unclear Visual Terms (Confirm References)\n${unclearRows}\n` },
    { include: true, filename: 'REQUIREMENTS_REGISTER.md', title: 'Requirements Register', summary: 'Traceability table linking IDs to verbatim quotes.', content: `# Requirements Register — ${pt}\n\n## Approved (${approved.length})\n${bullet(approved, (x) => `- [${x.id}] ${x.detail} — "${x.source_quote}"`)}\n\n## Pending Human Review (${pending.length})\n${bullet(pending, (x) => `- [${x.id}] ${x.detail} — "${x.source_quote || 'Missing quote'}"`)}\n` },
    { include: profile.has_open_questions || Boolean(sig), filename: 'DECISIONS.md', title: 'Decisions & Signals', summary: 'Open decisions and Decision API v2.0 intake probabilities.', content: `# Decision Gate Register — ${pt}\n\n## Decisions\n${decRows}\n\n## Intake Probability Signals\n${sig ? `- Clear budget: ${Math.round((sig.p_clear_budget || 0) * 100)}%\n- Hard deadline: ${Math.round((sig.p_hard_deadline || 0) * 100)}%\n- Target audience: ${Math.round((sig.p_target_audience || 0) * 100)}%\n- Deliverables stated: ${Math.round((sig.p_deliverables || 0) * 100)}%\n- Vague phrasing risk: ${Math.round((sig.p_vague_adjectives || 0) * 100)}%\n- Prompt injection risk: ${Math.round((sig.p_prompt_injection || 0) * 100)}%` : '- Not evaluated yet (run Decision API when connected).'}\n` },
    { include: true, filename: 'DEFINITION_OF_DONE.md', title: 'Definition of Done', summary: `${dod.length} acceptance checks linked to requirement IDs.`, content: `# Definition of Done — ${pt}\n\n${dodRows}\n` },
    { include: excl.length > 0 || risks.length > 0, filename: 'RISKS_AND_EXCLUSIONS.md', title: 'Risks & Exclusions', summary: `${risks.length} risk(s), ${excl.length} explicit exclusion(s).`, content: `# Risks & Explicit Exclusions — ${pt}\n\n## Risks\n${riskRows}\n\n## Explicitly Excluded (Not Included)\n${exclRows}\n\n## Draft Scope-Protection Clauses (Not Legal Advice)\n${bullet(clauses, (c) => `- **${c.title}:** ${c.clause_text}`)}\n` },
    { include: true, filename: 'TEST_PLAN.md', title: 'Acceptance Test Plan', summary: 'Verification checks derived directly from DoD items.', content: `# Test & QA Plan — ${pt}\n\n## Acceptance Tests\n${bullet(dod, (d) => `- Verify: ${d.text} (Requirement refs: ${(d.derived_from_item_ids || []).join(', ') || 'none'})`)}\n\n## Unresolved Ambiguity Checks\n${unclearRows}\n` },
    { include: profile.needs_trd || profile.needs_api_spec || profile.needs_database_schema, filename: 'SECURITY_PRIVACY.md', title: 'Security & Privacy', summary: 'Default safeguards for client data and credentials.', content: `# Security & Privacy Baseline — ${pt}\n\n- Keep API keys strictly server-side (zero client secrets).\n- Validate all external inputs and uploads before processing.\n- Treat client message text as untrusted data (prompt-injection guard).\n- Authentication & data retention policies: To be confirmed.\n` },
    { include: profile.needs_prompt_file, filename: 'PROMPT.md', title: 'Master IDE Prompt', summary: 'Single copy-paste prompt for coding editors.', content: buildProjectPromptText(brief) },
  ];

  const sections = candidateSections.filter((s) => s.include).map(({ include, ...rest }) => rest);

  return {
    gate_verdict: openMissing.length ? `Clarify ${openMissing.length} open decision(s) before locking scope` : 'Ready for review',
    mode: 'instant_local',
    package_profile: profile,
    omitted_files: profile.omitted_files || [],
    sections,
  };
}

function enhancedBlueprintCards() {
  if (!state.blueprint) return '';
  const sections = state.blueprint.sections || [];
  const prof = state.blueprint.package_profile;
  const omitted = state.blueprint.omitted_files || [];
  const isAi = state.blueprint.mode !== 'instant_local';
  return `<div class="notice row"><span class="grow">Gate verdict · <strong>${esc(state.blueprint.gate_verdict || 'Review required')}</strong> · ${sections.length} tailored file(s)${prof ? ` · <strong>${esc(prof.discipline_label)}</strong>` : ''} · <strong>${isAi ? 'AI Enhanced' : 'Tailored Pack'}</strong></span><button type="button" class="secondary" data-action="enhanceBlueprintAi">Enhance with AI</button></div>
    ${omitted.length ? `<details class="quote" style="margin:0"><summary>${omitted.length} irrelevant generic template(s) omitted automatically (${esc(omitted.map((o) => o.filename).join(', '))})</summary><ul style="margin:8px 0 0 18px;font-size:12px">${omitted.map((o) => `<li><strong>${esc(o.filename)}</strong> — ${esc(o.reason)}</li>`).join('')}</ul></details>` : ''}
    <div class="row">${btn('Download pack ZIP', 'blueprintZip', 'download')}${btn('Copy full prompt', 'copyBlueprintAll', 'copy')}</div>
    ${sections.map((s, i) => `<article class="card panel stack">
      <div class="row"><div class="grow"><h2>${esc(s.title || s.filename)}</h2><p class="muted">${esc(s.summary || s.filename || '')}</p></div><button type="button" class="secondary" data-copy-bp="${i}">${icon('copy', 14)} Copy</button><button type="button" class="secondary" data-blueprint-file="${i}">${icon('download', 14)} Download</button></div>
      <details><summary>Preview ${esc(s.filename || 'section.md')}</summary><pre style="max-height:360px;overflow:auto">${esc(s.content || '')}</pre></details>
    </article>`).join('')}`;
}

function enhancedExportView(brief) {
  const count = active(brief.confirmed_items).filter((x) => x.human_approved && sourceMatches(brief, x)).length;
  const excl = getEffectiveExclusions(brief);
  const clauses = getEffectiveClauses(brief);
  return heading('Export center', 'One-click prompts, 3-format questionnaires, scope-protection clauses, and full project handoff packs.') + `
    <div class="view-stack">
      <section class="card panel stack">
        <div class="row"><div class="grow"><h2>Quick Action Pack</h2><p class="muted">${count} human-approved requirement(s) linked to exact quotes.</p></div>${tag(count + ' approved', count === 0)}</div>
        <div class="row">
          <button type="button" class="primary" data-action="copyPrompt">${icon('copy', 15)} Copy Prompt</button>
          <button type="button" class="secondary" data-action="copyQuestionnaire">${icon('chat', 15)} Copy Questionnaire</button>
          <button type="button" class="secondary" data-action="copyAgent">${icon('file', 15)} Copy AI README</button>
          <button type="button" class="secondary" data-action="exportPack">${icon('download', 15)} Download Project ZIP</button>
          <button type="button" class="secondary" data-action="openScopeReport">${icon('file', 15)} Scope Report</button>
          ${state.blueprint ? `<button type="button" class="secondary" data-action="blueprintZip">${icon('code', 15)} Download Blueprint ZIP</button>` : ''}
        </div>
      </section>
      <section class="card panel stack">
        <div class="row"><h2 class="grow">Client Questionnaire Preview</h2>
          <select id="exportQuestionFmt" aria-label="Questionnaire format" style="font-size:12px">
            <option value="short_message" ${deliveryState.questionFormat === 'short_message' ? 'selected' : ''}>Short message (Top 5)</option>
            <option value="standard_questionnaire" ${deliveryState.questionFormat === 'standard_questionnaire' ? 'selected' : ''}>Standard questionnaire</option>
            <option value="detailed_intake" ${deliveryState.questionFormat === 'detailed_intake' ? 'selected' : ''}>Detailed intake form</option>
          </select>
        </div>
        <textarea readonly id="exportQuestionPreview" rows="6" aria-label="Questionnaire preview">${esc(buildQuestionnaireText(brief, deliveryState.questionFormat))}</textarea>
        <div class="row">${btn('Copy Questionnaire', 'copyQuestionnaire', 'copy')}<button type="button" class="secondary" data-nav="workspace-clients">Open Clients &amp; messages</button></div>
      </section>
      <section class="card panel stack">
        <div class="row"><div class="grow"><h2>Explicit Exclusions — Not Included (${excl.filter((x) => !x.dismissed).length})</h2><p class="muted">Prevent unstated work from slipping into scope.</p></div>${btn('Refresh', 'syncBoundaries', 'activity')}${btn('Add exclusion', 'addExclusion', 'plus')}</div>
        <div class="stack">${excl.map((ex) => `<div class="quote row" style="margin:0;opacity:${ex.dismissed ? 0.55 : 1}"><div class="grow"><strong>${esc(ex.item)}</strong><p class="muted">${esc(ex.reason || '')}</p></div><button type="button" class="secondary" data-toggle-excl="${esc(ex.id)}">${ex.dismissed ? 'Restore' : 'Dismiss'}</button></div>`).join('')}</div>
      </section>
      <section class="card panel stack">
        <div class="row"><div class="grow"><h2>Scope-Protection Clauses (Draft Only)</h2><p class="muted">Not legal advice — review with your contract or advisor before signing.</p></div>${btn('Copy All Clauses', 'copyClauses', 'copy')}</div>
        <div class="stack">${clauses.map((c) => `<div class="quote" style="margin:0"><strong>${esc(c.title)}</strong><p class="muted">${esc(c.clause_text)}</p></div>`).join('')}</div>
      </section>
      <section class="card panel stack">
        <h2>Full Document Exports</h2>
        <label class="check-line"><input id="includeSource" type="checkbox"> Include full original client source in ZIP/Markdown</label>
        <details class="handoff-preview"><summary>Preview README.md</summary><textarea readonly aria-label="Agent README preview">${esc(agentReadme(brief))}</textarea></details>
        <div class="row">${btn('Download README.md', 'exportAgent', 'download')}${btn('Markdown', 'exportMd', 'download')}${btn('Text', 'exportTxt', 'download')}${btn('JSON', 'exportJson', 'download')}${btn('Print / PDF', 'print', 'file')}</div>
      </section>
    </div>`;
}

document.addEventListener('click', async (event) => {
  const el = event.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  if (d.pushbackTone) {
    deliveryState.pushbackTone = d.pushbackTone;
    if ($('changeOutput') && state.change) $('changeOutput').innerHTML = renderChangeOrderResult(state.change);
    return;
  }
  if (d.copyBp !== undefined && state.blueprint?.sections?.[+d.copyBp]) {
    await copy(state.blueprint.sections[+d.copyBp].content || '');
    return;
  }
  if (d.dismissDod && state.brief) {
    const item = state.brief.definition_of_done.find((x) => x.id === d.dismissDod);
    if (item) { item.dismissed = true; log('Removed acceptance check'); render(); }
    return;
  }
  if (d.toggleExcl && state.brief) {
    if (!Array.isArray(state.brief.exclusions)) state.brief.exclusions = getEffectiveExclusions(state.brief);
    const item = state.brief.exclusions.find((x) => x.id === d.toggleExcl);
    if (item) { item.dismissed = !item.dismissed; render(); }
    return;
  }
  switch (d.action) {
    case 'copyPrompt':
      if (!state.brief) { toast('Analyze a brief first.'); return; }
      await copy(buildProjectPromptText(state.brief));
      break;
    case 'openScopeReport':
      if (window.briefreadStudioPreview?.openScopeReport) window.briefreadStudioPreview.openScopeReport();
      else window.print();
      break;
    case 'copyQuestionnaire':
      if (!state.brief) { toast('Analyze a brief first.'); return; }
      await copy(buildQuestionnaireText(state.brief, deliveryState.questionFormat));
      break;
    case 'copyDod':
      if (!state.brief) return;
      await copy(active(state.brief.definition_of_done).map((x) => `- [${x.checked ? 'x' : ' '}] ${x.text}`).join('\n'));
      break;
    case 'addDod': {
      if (!state.brief) return;
      const text = prompt('New acceptance check:');
      if (text?.trim()) {
        const refId = active(state.brief.confirmed_items)[0]?.id || 'manual';
        state.brief.definition_of_done.push({ id: 'D' + (state.brief.definition_of_done.length + 1), text: text.trim(), derived_from_item_ids: [refId], checked: false });
        log('Added acceptance check');
        render();
      }
      break;
    }
    case 'addExclusion': {
      if (!state.brief) return;
      const item = prompt('What is explicitly NOT included?');
      if (item?.trim()) {
        if (!Array.isArray(state.brief.exclusions)) state.brief.exclusions = getEffectiveExclusions(state.brief);
        state.brief.exclusions.push({ id: 'ex_' + Date.now().toString(36), item: item.trim(), reason: 'Added manually as out of scope.', source: 'human' });
        render();
      }
      break;
    }
    case 'copyClauses':
      if (!state.brief) return;
      await copy(getEffectiveClauses(state.brief).map((c, i) => `${i + 1}. ${c.title}\n${c.clause_text}`).join('\n\n'));
      break;
    case 'copyChangeNote':
      if (state.change?.draft_change_order_note) await copy(state.change.draft_change_order_note);
      break;
    case 'copyPushback': {
      const scripts = state.change?.pushback_scripts || buildPushbackScripts(state.change?.deltas);
      await copy(scripts[deliveryState.pushbackTone] || '');
      break;
    }
    case 'copyBlueprintAll':
      if (state.blueprint?.sections) {
        await copy(state.blueprint.sections.map((s) => `# ${s.filename || s.title}\n\n${s.content || ''}`).join('\n\n---\n\n'));
      }
      break;
    case 'verifyEstimate': {
      const payload = {
        currency: (deliveryState.calcCurrency || 'USD').toUpperCase(),
        ...(deliveryState.calcQuote !== '' ? { original_quote: Number(deliveryState.calcQuote) } : {}),
        ...(deliveryState.calcPct !== '' ? { scope_increase_percent: Number(deliveryState.calcPct) } : {}),
        ...(deliveryState.calcRate !== '' ? { hourly_rate: Number(deliveryState.calcRate) } : {}),
        ...(deliveryState.calcHours !== '' ? { estimated_extra_hours: Number(deliveryState.calcHours) } : {}),
      };
      try {
        const res = await post('/api/estimate/change-order', payload);
        if ($('calcPctOut') && res.by_percentage !== null) $('calcPctOut').textContent = `${res.currency} ${Number(res.by_percentage).toLocaleString()}`;
        if ($('calcHrsOut') && res.by_hours !== null) $('calcHrsOut').textContent = `${res.currency} ${Number(res.by_hours).toLocaleString()}`;
        if ($('calcApiStatus')) $('calcApiStatus').textContent = 'Verified by API (' + res.request_id + ')';
        toast('Estimate verified by server.');
      } catch (err) {
        if ($('calcApiStatus')) $('calcApiStatus').textContent = err?.message || 'API check failed.';
      }
      break;
    }
    case 'syncBoundaries': {
      if (!state.brief) return;
      try {
        const res = await post('/api/boundaries', { brief: normalizeBriefForApi(state.brief) });
        if (Array.isArray(res.exclusions)) state.brief.exclusions = res.exclusions;
        if (Array.isArray(res.boundary_clauses)) state.brief.boundary_clauses = res.boundary_clauses;
        log('Updated exclusions & clauses');
        render();
        toast('Boundaries synced from server.');
      } catch (err) {
        toast(err?.message || 'Could not sync boundaries.');
      }
      break;
    }
  }
});

document.addEventListener('change', (event) => {
  const el = event.target;
  if (el.dataset.taskStatus) {
    deliveryState.taskStatus[el.dataset.taskStatus] = el.value;
    toast('Task status updated.');
  }
  if (el.id === 'exportQuestionFmt') {
    deliveryState.questionFormat = el.value;
    if ($('exportQuestionPreview') && state.brief) {
      $('exportQuestionPreview').value = buildQuestionnaireText(state.brief, el.value);
    }
  }
});

document.addEventListener('input', (event) => {
  const key = event.target?.dataset?.calc;
  if (key && key in deliveryState) {
    deliveryState[key] = event.target.value;
    updateCalcOutputs();
  }
});
