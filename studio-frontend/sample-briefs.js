/* Openable offline sample briefs, readiness score calculator, and reusable BriefCard / UI helpers. */
(function () {
  function escLocal(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  const PRESET_BRIEFS = {
    0: {
      request_id: 'SAMPLE-001',
      custom_title: 'Clothing Brand E-Commerce Website',
      savedAt: '2026-12-24T10:30:00.000Z',
      decision_gate: {
        project_type: 'website',
        ambiguity_severity: 3,
        has_clear_budget: false,
        has_hard_deadline: false,
        has_target_audience: false,
        has_deliverables: true,
        has_vague_adjectives: true,
        is_scope_creep_request: false,
      },
      confirmed_items: [
        { id: 'E1', category: 'Deliverable', detail: 'Modern e-commerce website for a clothing brand', source_quote: 'We need a modern e-commerce website for our clothing brand.', verified: true, human_approved: true },
        { id: 'E2', category: 'Functionality', detail: 'Customers can browse products in a catalog', source_quote: 'Customers should be able to browse products and contact us.', verified: true, human_approved: true },
        { id: 'E3', category: 'Functionality', detail: 'Customers can contact the brand directly', source_quote: 'Customers should be able to browse products and contact us.', verified: true, human_approved: false },
        { id: 'E4', category: 'Platform', detail: 'Fast loading & mobile-responsive storefront experience', source_quote: 'It should look premium, load quickly, and work well on mobile.', verified: true, human_approved: false },
        { id: 'E5', category: 'Content', detail: 'Client will supply product photos and existing logo', source_quote: 'We will provide product photos and the logo.', verified: true, human_approved: true },
      ],
      unclear_items: [
        { id: 'U1', term: 'look premium', reason: 'Subjective visual style — request 2–3 reference storefronts before designing.', source_quote: 'It should look premium, load quickly, and work well on mobile.' },
        { id: 'U2', term: 'launched soon', reason: 'No calendar launch date or milestone target is stated.', source_quote: 'We want it launched soon.' },
      ],
      missing_decisions: [
        { id: 'M1', field: 'Online checkout vs catalog-only', status: 'To be confirmed', why_it_matters: 'Browsing is requested, but payment gateway/cart checkout is unspecified.' },
        { id: 'M2', field: 'Exact target launch date', status: 'To be confirmed', why_it_matters: 'Needed to schedule design, catalog upload, and QA.' },
        { id: 'M3', field: 'Budget cap & revision rounds', status: 'To be confirmed', why_it_matters: 'Determines custom theme work vs lean MVP launch.' },
      ],
      client_questions: [
        { id: 'Q1', question: 'Do visitors need full online cart & payment checkout in Phase 1, or just product browsing + inquiry?', priority: 'high', reason: 'Separates catalog site from full e-commerce checkout.', source_refs: ['E2', 'M1'] },
        { id: 'Q2', question: 'What exact target date are you aiming to launch the store?', priority: 'high', reason: 'Clarifies "launched soon" without a date.', source_refs: ['U2', 'M2'] },
        { id: 'Q3', question: 'Could you share 2–3 clothing websites whose look feels "premium" to your team?', priority: 'medium', reason: 'Grounds visual direction before wireframing.', source_refs: ['U1'] },
      ],
      conflicts: [
        { id: 'C1', summary: 'Requests "e-commerce website" and "browse products", while online checkout is unconfirmed.' },
      ],
      definition_of_done: [
        { id: 'D1', text: 'Mobile-friendly clothing product catalog renders client photos smoothly.', derived_from_item_ids: ['E1', 'E2', 'E4', 'E5'], checked: false },
        { id: 'D2', text: 'Contact form / inquiry path reaches the brand reliably.', derived_from_item_ids: ['E3'], checked: false },
      ],
      exclusions: [
        { id: 'X1', item: 'Multi-currency ERP inventory sync (unless requested via Change Order)', reason: 'Not mentioned in original request.' },
        { id: 'X2', item: 'Product photography & copywriting production', reason: 'Client stated they will supply product photos and logo.' },
      ],
      risk_alerts: [
        { id: 'R1', title: 'Checkout scope undefined', severity: 'medium', reason: 'Cart, shipping rules, and tax logic materially affect timeline and quote.', source_quote: 'browse products and contact us' },
      ],
      sample_tasks: [
        { id: 'ST1', title: 'Confirm cart/checkout vs catalog-only with client', status: 'todo', priority: 'urgent', ref: 'M1' },
        { id: 'ST2', title: 'Collect 2–3 brand style references & high-res logo', status: 'in_progress', priority: 'high', ref: 'E5' },
        { id: 'ST3', title: 'Map mobile catalog grid & product detail template', status: 'todo', priority: 'medium', ref: 'E2' },
        { id: 'ST4', title: 'Draft Phase 1 storefront IA & contact inquiry flow', status: 'in_review', priority: 'medium', ref: 'E3' },
      ],
    },
    1: {
      request_id: 'SAMPLE-002',
      custom_title: 'Cafe Launch Promotional Video',
      savedAt: '2026-12-25T14:15:00.000Z',
      decision_gate: {
        project_type: 'video_production',
        ambiguity_severity: 4,
        has_clear_budget: false,
        has_hard_deadline: false,
        has_target_audience: false,
        has_deliverables: true,
        has_vague_adjectives: true,
        is_scope_creep_request: false,
      },
      confirmed_items: [
        { id: 'E1', category: 'Deliverable', detail: 'Primary launch promotional video for the new cafe', source_quote: 'Create an engaging promotional video for our new cafe.', verified: true, human_approved: true },
        { id: 'E2', category: 'Deliverable', detail: 'Vertical social media cutdown versions', source_quote: 'We need a few versions for social media and want it urgently.', verified: true, human_approved: false },
        { id: 'E3', category: 'Content', detail: 'Incorporate phone-shot footage and client cafe logo', source_quote: 'We can share some phone footage and the cafe logo.', verified: true, human_approved: true },
      ],
      unclear_items: [
        { id: 'U1', term: 'cinematic and professional', reason: 'Source clips are phone footage — clarify color grade, music & graphics expectations.', source_quote: 'Make it cinematic and professional.' },
        { id: 'U2', term: 'a few versions', reason: 'Exact count of Reels/Shorts/YouTube exports determines edit hours.', source_quote: 'We need a few versions for social media' },
        { id: 'U3', term: 'urgently', reason: 'No publish date or rush approval SLA specified.', source_quote: 'want it urgently.' },
      ],
      missing_decisions: [
        { id: 'M1', field: 'Exact number & length of social versions', status: 'To be confirmed', why_it_matters: '2 vs 5 vertical reels changes edit and captioning scope.' },
        { id: 'M2', field: 'Final publish deadline & rush turnaround', status: 'To be confirmed', why_it_matters: 'Needed before committing overnight or rush scheduling.' },
        { id: 'M3', field: 'Raw phone footage resolution & lighting check', status: 'To be confirmed', why_it_matters: 'Sets realistic polish level for "cinematic" look.' },
      ],
      client_questions: [
        { id: 'Q1', question: 'How many social media versions do you need, and which platforms (Instagram Reels, YouTube Shorts, 16:9)?', priority: 'high', reason: 'Clarifies "a few versions".', source_refs: ['E2', 'U2'] },
        { id: 'Q2', question: 'What exact day is your cafe launch announcement going live?', priority: 'high', reason: 'Replaces "urgently" with a concrete date.', source_refs: ['U3', 'M2'] },
        { id: 'Q3', question: 'Can you share 2–3 sample phone clips today so we can verify lighting & frame rate?', priority: 'medium', reason: 'Confirms footage compatibility before grading.', source_refs: ['E3', 'U1'] },
      ],
      conflicts: [
        { id: 'C1', summary: 'Requests "cinematic and professional" polish alongside unreviewed raw phone footage and urgent turnaround.' },
      ],
      definition_of_done: [
        { id: 'D1', text: 'Hero launch cut edited with branded cafe logo outro.', derived_from_item_ids: ['E1', 'E3'], checked: false },
        { id: 'D2', text: 'Confirmed social aspect-ratio exports delivered without watermark.', derived_from_item_ids: ['E2'], checked: false },
      ],
      exclusions: [
        { id: 'X1', item: 'On-site camera crew shoot or licensed commercial talent', reason: 'Client is supplying existing phone footage.' },
        { id: 'X2', item: 'Paid social media ad management', reason: 'Out of scope unless added separately.' },
      ],
      risk_alerts: [
        { id: 'R1', title: 'Urgent deadline without confirmed shoot/clip handoff time', severity: 'high', reason: 'Late raw footage delays edit delivery.', source_quote: 'share some phone footage' },
      ],
      sample_tasks: [
        { id: 'ST1', title: 'Audit sample phone clips & logo vector quality', status: 'in_progress', priority: 'high', ref: 'E3' },
        { id: 'ST2', title: 'Lock exact social cut count & launch date', status: 'todo', priority: 'urgent', ref: 'M1' },
        { id: 'ST3', title: 'Select licensed music track & build pacing cut', status: 'todo', priority: 'medium', ref: 'E1' },
        { id: 'ST4', title: 'Create branded cafe logo end-card template', status: 'done', priority: 'medium', ref: 'E3' },
      ],
    },
    2: {
      request_id: 'SAMPLE-003',
      custom_title: 'Student Hostel Discovery Mobile App',
      savedAt: '2026-12-23T18:00:00.000Z',
      decision_gate: {
        project_type: 'mobile_app',
        ambiguity_severity: 3,
        has_clear_budget: false,
        has_hard_deadline: false,
        has_target_audience: true,
        has_deliverables: true,
        has_vague_adjectives: true,
        is_scope_creep_request: false,
      },
      confirmed_items: [
        { id: 'E1', category: 'Audience', detail: 'Designed for students looking for nearby hostels', source_quote: 'Build an app where students can discover nearby hostels', verified: true, human_approved: true },
        { id: 'E2', category: 'Functionality', detail: 'Hostel discovery, side-by-side comparison & owner contact', source_quote: 'discover nearby hostels, compare them, and contact hostel owners.', verified: true, human_approved: true },
        { id: 'E3', category: 'Platform', detail: 'Web or internal admin panel for managing hostel listings', source_quote: 'We need an admin panel too.', verified: true, human_approved: false },
        { id: 'E4', category: 'Content', detail: 'Import initial sample hostel data from client spreadsheet', source_quote: 'We have some sample hostel data in a spreadsheet.', verified: true, human_approved: true },
      ],
      unclear_items: [
        { id: 'U1', term: 'simple to use', reason: 'Confirm must-have filters (rent range, distance, sharing type) to keep UI lean.', source_quote: 'It should be simple to use.' },
        { id: 'U2', term: 'considered later', reason: 'Online rent/booking payments deferred — clarify whether Phase 1 omits checkout.', source_quote: 'Payment can be considered later.' },
      ],
      missing_decisions: [
        { id: 'M1', field: 'Mobile platforms (Android, iOS, or PWA)', status: 'To be confirmed', why_it_matters: 'App store submission & framework setup depend on target OS.' },
        { id: 'M2', field: 'Owner contact mechanism (WhatsApp / Call / Form)', status: 'To be confirmed', why_it_matters: 'Direct deep-links are faster than in-app live chat.' },
        { id: 'M3', field: 'Phase 1 budget & launch semester', status: 'To be confirmed', why_it_matters: 'Fixes MVP scope ahead of college admission season.' },
      ],
      client_questions: [
        { id: 'Q1', question: 'Do you want Android first, both iOS & Android, or a mobile-first web app for Phase 1?', priority: 'high', reason: 'Determines engineering stack & release timeline.', source_refs: ['E1', 'M1'] },
        { id: 'Q2', question: 'Should "contact hostel owners" open a phone call / WhatsApp link or store an inquiry inside the admin panel?', priority: 'high', reason: 'Simplifies Phase 1 messaging.', source_refs: ['E2', 'M2'] },
        { id: 'Q3', question: 'Confirming online rent/booking payments are deferred to Phase 2?', priority: 'medium', reason: 'Matches "considered later" note in exclusions.', source_refs: ['U2'] },
      ],
      conflicts: [],
      definition_of_done: [
        { id: 'D1', text: 'Students can search, filter, and compare sample hostels imported from spreadsheet.', derived_from_item_ids: ['E1', 'E2', 'E4'], checked: false },
        { id: 'D2', text: 'Admin panel adds, edits, and hides hostel listings cleanly.', derived_from_item_ids: ['E3'], checked: false },
      ],
      exclusions: [
        { id: 'X1', item: 'Online rent collection, escrow & gateway integration', reason: 'Client noted payment will be considered later.' },
      ],
      risk_alerts: [
        { id: 'R1', title: 'Platform choice (iOS/Android vs Web) open', severity: 'medium', reason: 'Publishing timeline shifts depending on App Store / Play Store review.', source_quote: 'Build an app' },
      ],
      sample_tasks: [
        { id: 'ST1', title: 'Inspect client spreadsheet columns & normalize schema', status: 'done', priority: 'high', ref: 'E4' },
        { id: 'ST2', title: 'Confirm Android/iOS vs PWA target with client', status: 'todo', priority: 'urgent', ref: 'M1' },
        { id: 'ST3', title: 'Design hostel comparison cards (up to 3 side-by-side)', status: 'in_progress', priority: 'high', ref: 'E2' },
        { id: 'ST4', title: 'Outline admin CRUD permissions & CSV import flow', status: 'todo', priority: 'medium', ref: 'E3' },
      ],
    },
    3: {
      request_id: 'SAMPLE-004',
      custom_title: 'B2B Invoicing SaaS Visual Identity',
      savedAt: '2026-12-22T16:40:00.000Z',
      decision_gate: {
        project_type: 'branding_design',
        ambiguity_severity: 2,
        has_clear_budget: false,
        has_hard_deadline: true,
        has_target_audience: true,
        has_deliverables: true,
        has_vague_adjectives: true,
        is_scope_creep_request: false,
      },
      confirmed_items: [
        { id: 'E1', category: 'Audience', detail: 'Target market is B2B invoicing SaaS buyers', source_quote: 'We are launching a B2B invoicing SaaS', verified: true, human_approved: true },
        { id: 'E2', category: 'Deliverable', detail: 'Logo suite with responsive/monochrome variations', source_quote: 'Include logo variations, color palette, typography guidelines, and social media banner templates.', verified: true, human_approved: true },
        { id: 'E3', category: 'Deliverable', detail: 'Color palette, typography guidelines & social banner templates', source_quote: 'color palette, typography guidelines, and social media banner templates.', verified: true, human_approved: false },
        { id: 'E4', category: 'Constraint', detail: 'Planned launch next quarter', source_quote: 'Launch is next quarter.', verified: true, human_approved: true },
      ],
      unclear_items: [
        { id: 'U1', term: 'clean, trustworthy visual identity', reason: 'Confirm tone spectrum (modern fintech editorial vs traditional corporate).', source_quote: 'need a clean, trustworthy visual identity.' },
      ],
      missing_decisions: [
        { id: 'M1', field: 'Number of initial logo directions & revision rounds', status: 'To be confirmed', why_it_matters: 'Prevents unbounded design exploration.' },
        { id: 'M2', field: 'Final brand name & domain trademark clearance', status: 'To be confirmed', why_it_matters: 'Wordmark sizing depends on final name.' },
        { id: 'M3', field: 'Exact next-quarter launch month & handoff format', status: 'To be confirmed', why_it_matters: 'Figma brand book vs PDF + SVG pack.' },
      ],
      client_questions: [
        { id: 'Q1', question: 'Is the company name finalized, and should the logo emphasize a symbol mark or wordmark?', priority: 'high', reason: 'Required before sketching directions.', source_refs: ['E2', 'M2'] },
        { id: 'Q2', question: 'Which social channels need banner templates (LinkedIn, X, YouTube, Product Hunt)?', priority: 'medium', reason: 'Locks exact artboard sizes.', source_refs: ['E3'] },
      ],
      conflicts: [],
      definition_of_done: [
        { id: 'D1', text: 'Vector SVG/PNG logo suite delivered in light, dark, and icon-only lockups.', derived_from_item_ids: ['E2'], checked: false },
        { id: 'D2', text: 'Contrast-checked color tokens, typography scale, and editable social banners handed off.', derived_from_item_ids: ['E3'], checked: false },
      ],
      exclusions: [
        { id: 'X1', item: 'Product UI screen design & marketing website build', reason: 'Request specifies visual identity and banners only.' },
      ],
      risk_alerts: [],
      sample_tasks: [
        { id: 'ST1', title: 'Finalize company wordmark name & competitors audit', status: 'in_progress', priority: 'high', ref: 'M2' },
        { id: 'ST2', title: 'Present 2 clean B2B logo concepts & color directions', status: 'todo', priority: 'high', ref: 'E2' },
        { id: 'ST3', title: 'Build WCAG-checked palette & typography style guide', status: 'todo', priority: 'medium', ref: 'E3' },
        { id: 'ST4', title: 'Export editable LinkedIn & X banner templates', status: 'todo', priority: 'low', ref: 'E3' },
      ],
    },
  };

  function buildRichSampleBrief(sampleIdx) {
    const idx = Number(sampleIdx) || 0;
    const list = typeof samples !== 'undefined' && Array.isArray(samples) ? samples : [];
    const sampleMeta = list[idx] || list[0] || { name: 'Sample Project', cat: 'Project', level: 'Standard', text: '' };
    const preset = PRESET_BRIEFS[idx];
    if (preset) {
      const cloned = structuredClone(preset);
      cloned.schema_version = '1.0';
      cloned.original_request = sampleMeta.text || '';
      cloned.validation_warnings = [];
      cloned.provider_metadata = { provider: 'fake', model: 'Curated sample', schema_version: '1.0' };
      cloned.sample_index = idx;
      cloned.sample_level = sampleMeta.level || 'Standard';
      cloned.sample_cat = sampleMeta.cat || 'Project';
      return cloned;
    }
    const base = typeof buildLocalDraft === 'function'
      ? buildLocalDraft(sampleMeta.text || '')
      : {
          schema_version: '1.0',
          request_id: 'SAMPLE-' + String(idx + 1).padStart(3, '0'),
          original_request: sampleMeta.text || '',
          decision_gate: { project_type: 'other', ambiguity_severity: 2, has_clear_budget: false, has_hard_deadline: false, has_target_audience: false, has_deliverables: true, has_vague_adjectives: false, is_scope_creep_request: false },
          confirmed_items: [],
          unclear_items: [],
          missing_decisions: [],
          definition_of_done: [],
          client_questions: [],
          conflicts: [],
          risk_alerts: [],
          validation_warnings: [],
          provider_metadata: { provider: 'fake', model: 'Curated sample', schema_version: '1.0' },
        };
    base.request_id = 'SAMPLE-' + String(idx + 1).padStart(3, '0');
    base.custom_title = sampleMeta.name;
    base.sample_index = idx;
    base.sample_level = sampleMeta.level || 'Standard';
    base.sample_cat = sampleMeta.cat || 'Project';
    base.savedAt = new Date().toISOString();
    base.sample_tasks = [
      { id: 'ST1', title: 'Review source-linked requirements with client', status: 'in_progress', priority: 'high', ref: 'E1' },
      { id: 'ST2', title: 'Confirm open budget & deadline decisions', status: 'todo', priority: 'urgent', ref: 'M1' },
      { id: 'ST3', title: 'Share structured questionnaire & prepare handoff', status: 'todo', priority: 'medium', ref: 'Q1' },
    ];
    return base;
  }

  function computeBriefReadiness(b) {
    if (!b) return { score: 0, verifiedPct: 0, approvedPct: 0, resolvedPct: 0, conflictCount: 0, statusLabel: 'Draft', nextHint: 'Open a brief to inspect readiness.' };
    const reqs = (b.confirmed_items || []).filter((x) => !x.dismissed);
    const missing = (b.missing_decisions || []).filter((x) => !x.dismissed);
    const conflicts = (b.conflicts || []).filter((x) => !x.dismissed);
    const verifiedCount = reqs.filter((x) => x.verified || (typeof sourceMatches === 'function' && sourceMatches(b, x))).length;
    const approvedCount = reqs.filter((x) => x.human_approved && !x.human_rejected).length;
    const resolvedCount = missing.filter((m) => Boolean((m.resolved_value || '').trim())).length;

    const verifiedPct = reqs.length ? verifiedCount / reqs.length : 0;
    const approvedPct = reqs.length ? approvedCount / reqs.length : 0;
    const resolvedPct = missing.length ? resolvedCount / missing.length : 1;

    let raw = Math.round(verifiedPct * 35 + approvedPct * 30 + resolvedPct * 35 - Math.min(18, conflicts.length * 9));
    raw = Math.max(0, Math.min(100, raw));
    const statusLabel = raw >= 85 && !conflicts.length ? 'Ready for handoff' : raw >= 50 ? 'In review' : 'Needs clarification';
    const openDec = missing.length - resolvedCount;
    const unapproved = Math.max(0, reqs.length - approvedCount);
    let nextHint = 'Ready to share or export final handoff pack.';
    if (conflicts.length) nextHint = `${conflicts.length} scope conflict flagged — clarify before quoting.`;
    else if (openDec > 0) nextHint = `${openDec} open decision${openDec === 1 ? '' : 's'} remaining before lock.`;
    else if (unapproved > 0) nextHint = `${unapproved} requirement${unapproved === 1 ? '' : 's'} still await your explicit approval.`;
    return {
      score: raw,
      verifiedPct: Math.round(verifiedPct * 100),
      approvedPct: Math.round(approvedPct * 100),
      resolvedPct: Math.round(resolvedPct * 100),
      conflictCount: conflicts.length,
      approvedCount,
      reqTotal: reqs.length,
      openDecisions: openDec,
      decisionTotal: missing.length,
      statusLabel,
      nextHint,
    };
  }

  function renderBriefCardHtml({ titleText, summaryText, category, level, readiness, reqCount, openDecCount, updatedLabel, actionAttr, isSample, menuHtml = '' }) {
    const toneClass = readiness >= 80 ? 'is-high' : readiness >= 45 ? 'is-mid' : 'is-low';
    return `<article class="br-brief-card">
      <div class="br-brief-card-top">
        <div class="br-brief-badges">
          <span class="br-chip-cat">${escLocal(category || 'Project')}</span>
          ${level ? `<span class="br-chip-lvl">${escLocal(level)}</span>` : ''}
          ${isSample ? '<span class="br-chip-sample">Sample</span>' : ''}
        </div>
        <div class="br-brief-top-right">
          <span class="br-readiness-mini ${toneClass}" title="Project Readiness Score">${readiness}% ready</span>
          ${menuHtml}
        </div>
      </div>
      <h3 class="br-brief-title">${escLocal(titleText)}</h3>
      ${summaryText ? `<p class="br-brief-summary">${escLocal(summaryText)}</p>` : ''}
      <div class="br-brief-meta">
        <span>${reqCount} req${reqCount === 1 ? '' : 's'}</span>
        <span>·</span>
        <span>${openDecCount} open decision${openDecCount === 1 ? '' : 's'}</span>
        ${updatedLabel ? `<span>·</span><span>${escLocal(updatedLabel)}</span>` : ''}
      </div>
      <div class="br-brief-actions">
        <button type="button" class="primary sp-sm-btn grow" ${actionAttr}>${isSample ? 'Open sample brief →' : 'Open brief →'}</button>
      </div>
    </article>`;
  }

  window.briefreadSamples = {
    buildRichSampleBrief,
    computeBriefReadiness,
    renderBriefCardHtml,
  };
})();
