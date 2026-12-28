/* Clean Bento Multilingual Interactive Sample Brief Preview for BriefReady Homepage */
(function () {
  const escHtml = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const DEMO_PRESETS = {
    en_shop: {
      id: 'en_shop',
      langLabel: 'English',
      projectType: 'Website',
      clientName: 'Restaurant Website Request',
      vagueTerms: 'modern, ASAP, if possible, around 40k',
      segments: [
        { text: 'Need a ' },
        { text: 'modern', kind: 'unclear', reqId: 'U1' },
        { text: ' ' },
        { text: 'website', kind: 'confirmed', reqId: 'C1' },
        { text: ' ' },
        { text: 'ASAP', kind: 'unclear', reqId: 'U2' },
        { text: '. It should have a ' },
        { text: 'home page, menu and contact page', kind: 'confirmed', reqId: 'C2' },
        { text: '. ' },
        { text: 'Online orders if possible', kind: 'unclear', reqId: 'U3' },
        { text: '. Budget is ' },
        { text: 'around 40k', kind: 'unclear', reqId: 'U4' },
        { text: '.' },
      ],
      confirmed: [
        {
          id: 'C1',
          kind: 'DELIVERABLE',
          title: 'Deliverable: Website',
          quote: 'website',
          explanation: 'Explicitly stated deliverable backed by exact wording in the request.',
          approved: true,
        },
        {
          id: 'C2',
          kind: 'PAGES',
          title: 'Pages: Home, Menu, Contact',
          quote: 'home page, menu and contact page',
          explanation: 'Explicitly enumerated pages verified verbatim in the original message.',
          approved: true,
        },
      ],
      unclear: [
        {
          id: 'U1',
          term: 'modern',
          reason: 'Style: "modern" needs reference examples.',
          quote: 'modern',
          question: 'Could you share 2–3 reference websites that reflect the modern look you want?',
        },
        {
          id: 'U2',
          term: 'ASAP',
          reason: 'Deadline: What exact date is "ASAP"?',
          quote: 'ASAP',
          question: 'What exact calendar date do you mean by "ASAP"?',
        },
        {
          id: 'U3',
          term: 'Online orders if possible',
          reason: 'Online ordering: Is it included in the current scope or planned for later?',
          quote: 'Online orders if possible',
          question: 'Should online ordering be included in Phase 1 or planned for a later phase?',
        },
        {
          id: 'U4',
          term: 'around 40k',
          reason: 'Budget: Is 40k a firm limit, and which currency?',
          quote: 'around 40k',
          question: 'Is 40k a firm budget limit, and which currency does it refer to?',
        },
      ],
      missing: [
        { id: 'M1', field: 'Who writes the page copy?', why: 'Not present in the original request — no fabricated quote attached.', resolvedText: 'Confirmed: Client provides copy' },
        { id: 'M2', field: 'How many revision rounds are included?', why: 'Not present in the original request — no fabricated quote attached.', resolvedText: 'Confirmed: 2 revision rounds included' },
      ],
      tasks: [
        { stage: 'To Do', title: 'Set up Website structure & responsive layout', ref: 'C1' },
        { stage: 'To Do', title: 'Build Home, Menu, and Contact pages', ref: 'C2' },
        { stage: 'In Review', title: 'Confirm content ownership & revision cap before kickoff', ref: 'M1 / M2' },
      ],
      questions: [
        { num: '01', priority: 'HIGH', text: 'What exact calendar date do you mean by "ASAP"?' },
        { num: '02', priority: 'HIGH', text: 'Is 40k a firm budget limit, and which currency does it refer to?' },
        { num: '03', priority: 'HIGH', text: 'Should online ordering be included in the current scope or planned for later?' },
        { num: '04', priority: 'HIGH', text: 'Who writes the page copy?' },
        { num: '05', priority: 'HIGH', text: 'How many revision rounds are included?' },
        { num: '06', priority: 'MEDIUM', text: 'Could you share 2–3 reference examples for what "modern" means to you?' },
      ],
    },
    hinglish: {
      id: 'hinglish',
      langLabel: 'हिंदी / Hinglish',
      projectType: 'Clothing Store',
      clientName: 'WhatsApp · Clothing Shop Brief',
      vagueTerms: 'modern, simple, fast, jaldi, around 25k',
      segments: [
        { text: 'Bhai hamari clothing shop ke liye ek ', kind: 'unclear', reqId: 'U1' },
        { text: 'modern website chahiye. ', kind: 'unclear', reqId: 'U1' },
        { text: 'Simple aur fast honi chahiye, jaldi chahiye.', kind: 'unclear', reqId: 'U2' },
        { text: '\n' },
        { text: 'Online payment add karna hai', kind: 'confirmed', reqId: 'C1' },
        { text: ' aur ' },
        { text: 'budget around 25k hai.', kind: 'unclear', reqId: 'U3' },
        { text: '\n' },
        { text: 'Customers sab products aur sizes dekh sakein.', kind: 'confirmed', reqId: 'C2' },
      ],
      confirmed: [
        {
          id: 'C1',
          kind: 'FEATURE',
          title: 'Online payment integration (UPI / cards / gateway TBD)',
          quote: '“Online payment add karna hai”',
          approved: true,
        },
        {
          id: 'C2',
          kind: 'REQUIREMENT',
          title: 'Product catalog showing clothing items and available sizes',
          quote: '“Customers sab products aur sizes dekh sakein.”',
          approved: true,
        },
      ],
      unclear: [
        {
          id: 'U1',
          term: 'modern website',
          reason: 'Original wording kept — request 2–3 reference clothing sites.',
          quote: '“modern website chahiye.”',
        },
        {
          id: 'U2',
          term: 'Simple aur fast, jaldi chahiye',
          reason: '"Jaldi" gives no fixed launch date or turnaround SLA.',
          quote: '“Simple aur fast honi chahiye, jaldi chahiye.”',
        },
        {
          id: 'U3',
          term: 'around 25k',
          reason: 'Confirm if ₹25,000 covers domain, hosting & payment gateway charges.',
          quote: '“budget around 25k hai.”',
        },
      ],
      missing: [
        { id: 'M1', field: 'Exact launch date ("jaldi" clarified)', why: 'Sets realistic schedule for design, upload, and testing.', resolvedText: 'Confirmed: Launch in 21 days' },
        { id: 'M2', field: 'Preferred payment gateway (Razorpay / Stripe)', why: 'Determines KYC requirements and checkout setup.', resolvedText: 'Confirmed: Razorpay UPI + Cards' },
        { id: 'M3', field: 'Who provides product photos & size charts', why: 'Needed before catalog population.', resolvedText: 'Confirmed: Client sends Drive folder' },
        { id: 'M4', field: 'COD / shipping rules & revision rounds', why: 'Avoids surprise scope additions mid-project.', resolvedText: 'Confirmed: Prepaid + 2 revision rounds' },
      ],
      tasks: [
        { stage: 'To Do', title: 'Collect product photos, sizes & logo in original quality', ref: 'M3' },
        { stage: 'To Do', title: 'Confirm Razorpay / UPI merchant account access', ref: 'C1 / M2' },
        { stage: 'In Progress', title: 'Design mobile catalog grid with size selector', ref: 'C2' },
        { stage: 'In Review', title: 'Verify checkout flow & order summary receipt', ref: 'C1' },
      ],
      questions: [
        { num: '01', priority: 'HIGH', text: '“Jaldi” ka exact target launch date kya hai?' },
        { num: '02', priority: 'HIGH', text: '₹25k budget mein domain, hosting aur payment gateway charges alag honge ya included?' },
        { num: '03', priority: 'HIGH', text: 'Online payment ke liye Razorpay/UPI ya koi aur provider use karna hai?' },
        { num: '04', priority: 'MEDIUM', text: '“Modern” look ke liye 2–3 reference websites share kar sakte hain?' },
        { num: '05', priority: 'MEDIUM', text: 'Product photos, prices aur size chart kaun provide karega?' },
        { num: '06', priority: 'MEDIUM', text: 'COD (Cash on Delivery) ya return policy Phase 1 mein chahiye?' },
      ],
    },
    es: {
      id: 'es',
      langLabel: 'Español',
      projectType: 'Video Campaign',
      clientName: 'Email · Video Promocional',
      vagueTerms: 'moderno, corto, profesional, lo antes posible, aproximado',
      segments: [
        { text: 'Hola, necesitamos un ', kind: 'unclear', reqId: 'U1' },
        { text: 'video promocional moderno para nuestra cafetería. ', kind: 'unclear', reqId: 'U1' },
        { text: 'Que sea corto y profesional, lo antes posible.', kind: 'unclear', reqId: 'U2' },
        { text: '\n' },
        { text: 'Incluir clips verticales para Reels', kind: 'confirmed', reqId: 'C1' },
        { text: ' y ' },
        { text: 'nuestro logo al final.', kind: 'confirmed', reqId: 'C2' },
        { text: '\n' },
        { text: 'Presupuesto aproximado 1.200.', kind: 'unclear', reqId: 'U3' },
      ],
      confirmed: [
        {
          id: 'C1',
          kind: 'FEATURE',
          title: 'Vertical social cutdowns formatted for Instagram Reels',
          quote: '“Incluir clips verticales para Reels”',
          approved: true,
        },
        {
          id: 'C2',
          kind: 'REQUIREMENT',
          title: 'Branded end-card showing the client cafe logo',
          quote: '“nuestro logo al final.”',
          approved: true,
        },
      ],
      unclear: [
        {
          id: 'U1',
          term: 'video promocional moderno',
          reason: 'Subjective pacing/grade — request 1–2 visual reference videos.',
          quote: '“video promocional moderno para nuestra cafetería.”',
        },
        {
          id: 'U2',
          term: 'corto, profesional, lo antes posible',
          reason: 'Exact duration (15s vs 60s) and publish date are missing.',
          quote: '“Que sea corto y profesional, lo antes posible.”',
        },
        {
          id: 'U3',
          term: 'aproximado 1.200',
          reason: 'Currency (EUR/USD) and music licensing fees are unconfirmed.',
          quote: '“Presupuesto aproximado 1.200.”',
        },
      ],
      missing: [
        { id: 'M1', field: 'Exact publish date & rush schedule', why: 'Replaces “lo antes posible” with a real deadline.', resolvedText: 'Confirmed: Delivery in 7 days' },
        { id: 'M2', field: 'Exact count & duration of Reels clips', why: 'Determines edit, captioning, and export effort.', resolvedText: 'Confirmed: 3 clips × 30 sec' },
        { id: 'M3', field: 'Who supplies raw footage & voiceover', why: 'Clarifies editing vs on-site production scope.', resolvedText: 'Confirmed: Client provides 4K clips' },
        { id: 'M4', field: 'Revision rounds & music license budget', why: 'Prevents unbounded re-edits or copyright risk.', resolvedText: 'Confirmed: 2 rounds + royalty-free track' },
      ],
      tasks: [
        { stage: 'To Do', title: 'Review client raw footage & vector logo file', ref: 'C2 / M3' },
        { stage: 'To Do', title: 'Confirm clip lengths & publish date', ref: 'M1 / M2' },
        { stage: 'In Progress', title: 'Edit hero cut & licensed music sync', ref: 'C1' },
        { stage: 'In Review', title: 'Export 9:16 Reels cutdowns with logo outro', ref: 'C1 / C2' },
      ],
      questions: [
        { num: '01', priority: 'HIGH', text: '¿Cuál es la fecha exacta de publicación del video?' },
        { num: '02', priority: 'HIGH', text: '¿El presupuesto de 1.200 es en EUR o USD, e incluye licencias de música?' },
        { num: '03', priority: 'HIGH', text: '¿Cuántos clips verticales para Reels y de qué duración necesitan?' },
        { num: '04', priority: 'MEDIUM', text: '¿Pueden compartir 1–2 videos de referencia del estilo “moderno”?' },
        { num: '05', priority: 'MEDIUM', text: '¿Quién grabará o enviará el material en bruto?' },
        { num: '06', priority: 'MEDIUM', text: '¿Cuántas rondas de cambios quieren incluir?' },
      ],
    },
    fr: {
      id: 'fr',
      langLabel: 'Français',
      projectType: 'Mobile App MVP',
      clientName: 'Brief · Application Mobile',
      vagueTerms: 'simple, moderne, autour de 5 000 €, rapide',
      segments: [
        { text: 'Bonjour, nous voulons une ', kind: 'unclear', reqId: 'U1' },
        { text: 'application mobile simple et moderne pour réserver des salles.', kind: 'confirmed', reqId: 'C1' },
        { text: '\n' },
        { text: 'Paiement en ligne requis,', kind: 'confirmed', reqId: 'C2' },
        { text: ' ' },
        { text: 'budget autour de 5 000 €.', kind: 'unclear', reqId: 'U2' },
        { text: '\n' },
        { text: 'Lancement rapide prévu.', kind: 'unclear', reqId: 'U3' },
      ],
      confirmed: [
        {
          id: 'C1',
          kind: 'REQUIREMENT',
          title: 'Mobile room-booking flow for end users',
          quote: '“application mobile simple et moderne pour réserver des salles.”',
          approved: true,
        },
        {
          id: 'C2',
          kind: 'FEATURE',
          title: 'Online payment integrated at checkout',
          quote: '“Paiement en ligne requis”',
          approved: true,
        },
      ],
      unclear: [
        {
          id: 'U1',
          term: 'simple et moderne',
          reason: 'Subjective visual & UX bar — confirm reference apps.',
          quote: '“application mobile simple et moderne”',
        },
        {
          id: 'U2',
          term: 'autour de 5 000 €',
          reason: 'Clarify VAT, store fees & maintenance outside MVP.',
          quote: '“budget autour de 5 000 €.”',
        },
        {
          id: 'U3',
          term: 'Lancement rapide',
          reason: 'No target App Store / Play Store launch date specified.',
          quote: '“Lancement rapide prévu.”',
        },
      ],
      missing: [
        { id: 'M1', field: 'iOS, Android, or cross-platform launch', why: 'Doubles or halves build & QA time.', resolvedText: 'Confirmed: Cross-platform MVP' },
        { id: 'M2', field: 'Exact store submission target date', why: 'Accounts for Apple/Google review windows.', resolvedText: 'Confirmed: Beta in 6 weeks' },
        { id: 'M3', field: 'Admin dashboard for managing room schedules', why: 'Separates mobile client from back-office tool.', resolvedText: 'Confirmed: Lightweight web admin' },
        { id: 'M4', field: 'Cancellation & refund rules', why: 'Required before coding online payment logic.', resolvedText: 'Confirmed: Free cancel 24h before' },
      ],
      tasks: [
        { stage: 'To Do', title: 'Lock iOS/Android target & developer accounts', ref: 'M1' },
        { stage: 'To Do', title: 'Confirm cancellation policy & Stripe merchant setup', ref: 'C2 / M4' },
        { stage: 'In Progress', title: 'Build room search & booking calendar flow', ref: 'C1' },
        { stage: 'In Review', title: 'End-to-end payment + receipt testing', ref: 'C2' },
      ],
      questions: [
        { num: '01', priority: 'HIGH', text: 'Souhaitez-vous iOS, Android ou les deux plateformes dès le lancement ?' },
        { num: '02', priority: 'HIGH', text: 'Quelle est la date exacte visée pour la mise en ligne ?' },
        { num: '03', priority: 'HIGH', text: 'Le budget de 5 000 € inclut-il la TVA et les frais de publication store ?' },
        { num: '04', priority: 'MEDIUM', text: 'Quelles règles d’annulation et de remboursement s’appliquent ?' },
        { num: '05', priority: 'MEDIUM', text: 'Faut-il un back-office admin pour gérer les disponibilités ?' },
        { num: '06', priority: 'MEDIUM', text: 'Pouvez-vous partager 2 applications dont le style vous plaît ?' },
      ],
    },
  };

  const STAGE_META = [
    { num: '01', name: 'Request', hint: 'Raw wording', reqTab: 'confirmed', cardFocus: 'source' },
    { num: '02', name: 'Evidence', hint: 'Source quotes', reqTab: 'confirmed', cardFocus: 'requirements' },
    { num: '03', name: 'Decisions', hint: 'Unclear & missing', reqTab: 'missing', cardFocus: 'questions' },
    { num: '04', name: 'Tasks', hint: 'Delivery plan', reqTab: 'tasks', cardFocus: 'requirements' },
    { num: '05', name: 'Handoff', hint: 'Editable brief', reqTab: 'confirmed', cardFocus: 'document' },
  ];

  let activePresetId = 'en_shop';
  let activeLoopStep = 0; // 0..4 (manual step switching — zero auto-play!)
  let activeReqTab = 'confirmed'; // confirmed | unclear | missing | tasks
  let highlightedId = 'C1';

  const approvedOverrides = new Map();
  const resolvedMissing = new Set();
  const docDrafts = new Map();
  const docDirty = new Set();
  const checklistState = new Map();

  function iconSvg(name, size = 15) {
    const map = {
      quote: '<path d="M6 17h3l2-4V7H5v6h3l-2 4Zm8 0h3l2-4V7h-6v6h3l-2 4Z"/>',
      arrowUpRight: '<path d="M7 17 17 7M9 7h8v8"/>',
      question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.8-2.5 2-2.5 4M12 17h.01"/>',
      pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
      play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
      globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>',
      check: '<path d="m5 12 4 4L19 6"/>',
    };
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${map[name] || ''}</svg>`;
  }

  function scheduleNextStep() {
    // Manual interaction only — auto-play removed per product preference.
  }

  function buildDefaultBriefMarkdown(preset) {
    const features = preset.confirmed.filter((x) => x.kind === 'FEATURE');
    const reqs = preset.confirmed.filter((x) => x.kind !== 'FEATURE');
    const openMissing = preset.missing.filter((m) => !resolvedMissing.has(`${preset.id}:${m.id}`));
    const lines = ['# Project Brief', '', '## Confirmed'];
    if (features.length) {
      lines.push('', '**Features**');
      features.forEach((f) => lines.push(`- ${f.title} (source: ${f.quote})`));
    }
    if (reqs.length) {
      lines.push('', '**Requirements**');
      reqs.forEach((r) => lines.push(`- ${r.title} (source: ${r.quote})`));
    }
    lines.push('', '## Deliverables checklist');
    preset.confirmed.forEach((c) => {
      const ck = checklistState.has(`${preset.id}:${c.id}`) ? checklistState.get(`${preset.id}:${c.id}`) : false;
      lines.push(`- [${ck ? 'x' : ' '}] ${c.title}`);
    });
    lines.push('', '## To be confirmed');
    if (openMissing.length) {
      openMissing.forEach((m) => lines.push(`- ${m.field}: To be confirmed`));
    } else {
      lines.push('- All core missing decisions confirmed!');
    }
    return lines.join('\n');
  }

  function getBriefText(preset) {
    return docDrafts.has(preset.id) ? docDrafts.get(preset.id) : buildDefaultBriefMarkdown(preset);
  }

  function downloadFile(filename, content, type = 'text/markdown;charset=utf-8') {
    try {
      const blob = new Blob([content], { type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 500);
    } catch {}
  }

  function renderRequirementsPanel(preset) {
    if (activeReqTab === 'confirmed') {
      return preset.confirmed
        .map((r) => {
          const key = `${preset.id}:${r.id}`;
          const isApproved = approvedOverrides.has(key) ? approvedOverrides.get(key) : r.approved;
          const isHl = highlightedId === r.id;
          return `<article class="bento-req-card ${isHl ? 'is-highlighted' : ''}" data-demo-highlight="${escHtml(r.id)}">
            <div class="bento-req-meta">
              <span class="bento-dot is-confirmed" aria-hidden="true"></span>
              <span class="bento-tag-type">${escHtml(r.kind)}</span>
              <span class="bento-tag-verified">VERIFIED</span>
              <div class="bento-req-actions">
                <button type="button" class="demo-mini-btn ${isApproved ? 'is-approved' : ''}" data-demo-approve="${escHtml(r.id)}">${isApproved ? 'Approved' : 'Approve'}</button>
              </div>
            </div>
            <strong>${escHtml(r.title)}</strong>
            ${r.explanation ? `<p class="bento-desc">${escHtml(r.explanation)}</p>` : ''}
            <small class="bento-quote">Evidence: “${escHtml(String(r.quote || '').replace(/^[“"]+|[”"]+$/g, ''))}”</small>
          </article>`;
        })
        .join('');
    }
    if (activeReqTab === 'unclear') {
      return preset.unclear
        .map((u) => {
          const isHl = highlightedId === u.id;
          return `<article class="bento-req-card is-unclear ${isHl ? 'is-highlighted' : ''}" data-demo-highlight="${escHtml(u.id)}">
            <div class="bento-req-meta">
              <span class="bento-dot is-unclear" aria-hidden="true"></span>
              <span class="bento-tag-type is-unclear">UNCLEAR</span>
            </div>
            <strong>“${escHtml(u.term)}”</strong>
            <p class="bento-desc">${escHtml(u.reason)}</p>
            <small class="bento-quote">${escHtml(u.quote)}</small>
          </article>`;
        })
        .join('');
    }
    if (activeReqTab === 'missing') {
      return preset.missing
        .map((m) => {
          const isRes = resolvedMissing.has(`${preset.id}:${m.id}`);
          return `<article class="bento-req-card is-missing ${isRes ? 'is-resolved' : ''}">
            <div class="bento-req-meta">
              <span class="bento-dot ${isRes ? 'is-confirmed' : 'is-missing'}" aria-hidden="true"></span>
              <span class="bento-tag-type ${isRes ? '' : 'is-missing'}">${isRes ? 'CONFIRMED' : 'TO BE CONFIRMED'}</span>
              <div class="bento-req-actions">
                <button type="button" class="demo-mini-btn ${isRes ? 'is-approved' : ''}" data-demo-resolve="${escHtml(m.id)}">${isRes ? 'Undo' : 'Confirm'}</button>
              </div>
            </div>
            <strong>${escHtml(m.field)}</strong>
            <p class="bento-desc">${escHtml(isRes ? m.resolvedText : m.why)}</p>
          </article>`;
        })
        .join('');
    }
    return preset.tasks
      .map(
        (t) => `<article class="bento-req-card">
          <div class="bento-req-meta">
            <span class="bento-tag-type">${escHtml(t.stage)}</span>
            <span class="bento-tag-verified">Ref: ${escHtml(t.ref)}</span>
          </div>
          <strong>${escHtml(t.title)}</strong>
        </article>`
      )
      .join('');
  }

  function renderInteractiveDemo(animateSwap = false) {
    const root = document.getElementById('interactiveDemoRoot');
    if (!root) return;
    const preset = DEMO_PRESETS[activePresetId] || DEMO_PRESETS.en_shop;
    const activeMeta = STAGE_META[activeLoopStep] || STAGE_META[0];
    const confirmedCount = preset.confirmed.length;
    const unclearCount = preset.unclear.length;
    const openMissingCount = preset.missing.filter((m) => !resolvedMissing.has(`${preset.id}:${m.id}`)).length;
    const resolvedMissingCount = preset.missing.length - openMissingCount;

    const sourceHtml = preset.segments
      .map((seg) => {
        if (seg.text === '\n') return '<br>';
        if (seg.kind === 'confirmed') {
          const isHit = highlightedId === seg.reqId;
          return `<mark class="bento-mark-confirmed ${isHit ? 'is-active' : ''}" data-demo-mark="${escHtml(seg.reqId)}">${escHtml(seg.text)}</mark>`;
        }
        if (seg.kind === 'unclear') {
          const isHit = highlightedId === seg.reqId;
          return `<mark class="bento-mark-unclear ${isHit ? 'is-active' : ''}" data-demo-mark="${escHtml(seg.reqId)}">${escHtml(seg.text)}</mark>`;
        }
        return escHtml(seg.text);
      })
      .join('');

    const briefMarkdown = getBriefText(preset);
    const isDirty = docDirty.has(preset.id);

    root.innerHTML = `
      <div class="demo-preset-bar" role="group" aria-label="Sample preview actions">
        <span class="demo-lang-label">Scripted example · click any step or phrase to inspect</span>
        <a class="demo-open-studio-btn" href="workspace.html#dashboard" style="text-decoration:none;margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:99px;border:1px solid #171815;background:#ffffff;color:#171815;font-size:12.5px;font-weight:600">Open Studio →</a>
      </div>

      <div class="demo-loop-bar" role="tablist" aria-label="BriefReady 5-stage workflow">
        ${STAGE_META.map(
          (st, idx) =>
            `<button type="button" role="tab" class="demo-step-btn ${activeLoopStep === idx ? 'is-current' : ''}" data-demo-loop="${idx}" aria-selected="${activeLoopStep === idx}" aria-pressed="${activeLoopStep === idx}">
              <small>${st.num} · ${escHtml(st.hint)}</small>
              <strong>${escHtml(st.name)}</strong>
            </button>`
        ).join('')}
      </div>

      <div class="bento-preview-shell">
        <div class="bento-kpi-row" role="group" aria-label="Requirement status summary">
          <button type="button" class="bento-kpi-card ${activeReqTab === 'confirmed' ? 'is-selected' : ''}" data-demo-reqtab="confirmed">
            <span class="bento-kpi-num is-confirmed">${confirmedCount}</span>
            <span class="bento-kpi-copy"><strong>Confirmed</strong><small>Ready to go</small></span>
            <span class="bento-kpi-arrow">${iconSvg('arrowUpRight', 15)}</span>
          </button>
          <button type="button" class="bento-kpi-card ${activeReqTab === 'unclear' ? 'is-selected' : ''}" data-demo-reqtab="unclear">
            <span class="bento-kpi-num is-unclear">${unclearCount}</span>
            <span class="bento-kpi-copy"><strong>Unclear</strong><small>Needs definition</small></span>
            <span class="bento-kpi-arrow">${iconSvg('arrowUpRight', 15)}</span>
          </button>
          <button type="button" class="bento-kpi-card ${activeReqTab === 'missing' ? 'is-selected' : ''}" data-demo-reqtab="missing">
            <span class="bento-kpi-num is-missing">${openMissingCount}</span>
            <span class="bento-kpi-copy"><strong>Missing</strong><small>${openMissingCount === 0 ? 'All confirmed' : 'Not mentioned'}</small></span>
            <span class="bento-kpi-arrow">${iconSvg('arrowUpRight', 15)}</span>
          </button>
        </div>

        <div class="bento-grid-2x2">
          <div class="bento-col">
            <!-- 01 / SOURCE -->
            <section class="bento-card ${activeMeta.cardFocus === 'source' ? 'is-focused-card' : ''}" aria-label="Original client request">
              <div class="bento-card-head">
                <div>
                  <span class="bento-kicker">01 / SOURCE · ${escHtml(preset.langLabel.toUpperCase())}</span>
                  <h3>Original request</h3>
                </div>
                <span class="bento-icon-chip is-sky" aria-hidden="true">${iconSvg('quote', 16)}</span>
              </div>
              <div class="bento-source-box">${sourceHtml}</div>
              <div class="bento-legend-row">
                <span><i class="is-confirmed"></i>Confirmed</span>
                <span><i class="is-unclear"></i>Unclear</span>
                <span><i class="is-missing"></i>Missing (${openMissingCount})</span>
              </div>
              <p class="bento-vague-line"><strong>Vague language:</strong> ${escHtml(preset.vagueTerms)}</p>
            </section>

            <!-- 03 / YOUR DOCUMENT -->
            <section class="bento-card ${activeMeta.cardFocus === 'document' ? 'is-focused-card' : ''}" aria-label="Editable project brief">
              <div class="bento-card-head">
                <div>
                  <span class="bento-kicker">03 / YOUR DOCUMENT</span>
                  <h3>Editable project brief</h3>
                </div>
                <span class="bento-editable-pill">Editable</span>
              </div>
              <div class="bento-doc-toolbar">
                <span class="bento-save-state ${isDirty ? 'is-dirty' : ''}">${isDirty ? 'Unsaved changes' : 'All changes saved'}</span>
                <div class="bento-doc-btns">
                  <button type="button" class="bento-text-btn" data-demo-reset-doc="1">Reset brief</button>
                  <button type="button" class="bento-btn" data-demo-save-doc="1">Save changes</button>
                  <button type="button" class="bento-btn is-strong" data-demo-copy-brief="1">Copy brief ${iconSvg('arrowUpRight', 12)}</button>
                  <button type="button" class="bento-btn" data-demo-export-md="1">Export MD</button>
                </div>
              </div>
              <p class="bento-doc-note">Runs locally in this preview — nothing is stored or sent automatically. Sign in to save and share links.</p>
              <textarea id="bentoBriefEditor" class="bento-textarea" aria-label="Editable project brief markdown" spellcheck="false">${escHtml(briefMarkdown)}</textarea>
              <div class="bento-checklist-wrap">
                <div class="bento-checklist-head"><strong>Deliverables checklist</strong><span>${preset.confirmed.length} items</span></div>
                ${preset.confirmed
                  .map((c) => {
                    const ck = checklistState.has(`${preset.id}:${c.id}`) ? checklistState.get(`${preset.id}:${c.id}`) : false;
                    return `<label class="bento-check-row"><input type="checkbox" data-demo-check="${escHtml(c.id)}" ${ck ? 'checked' : ''}><span>${escHtml(c.title)}</span></label>`;
                  })
                  .join('')}
              </div>
            </section>
          </div>

          <div class="bento-col">
            <!-- 02 / REQUIREMENTS -->
            <section class="bento-card ${activeMeta.cardFocus === 'requirements' ? 'is-focused-card' : ''} ${animateSwap ? 'is-swapping' : ''}" aria-label="Review extracted details">
              <div class="bento-card-head">
                <div>
                  <span class="bento-kicker">02 / REQUIREMENTS</span>
                  <h3>Review the details</h3>
                </div>
                <span class="bento-icon-chip" aria-hidden="true">${iconSvg('arrowUpRight', 16)}</span>
              </div>
              <div class="bento-tabs" role="tablist" aria-label="Requirement filters">
                <button type="button" role="tab" aria-selected="${activeReqTab === 'confirmed'}" data-demo-reqtab="confirmed">Confirmed <span>${confirmedCount}</span></button>
                <button type="button" role="tab" aria-selected="${activeReqTab === 'unclear'}" data-demo-reqtab="unclear">Unclear <span>${unclearCount}</span></button>
                <button type="button" role="tab" aria-selected="${activeReqTab === 'missing'}" data-demo-reqtab="missing">Missing <span>${openMissingCount}</span></button>
                <button type="button" role="tab" aria-selected="${activeReqTab === 'tasks'}" data-demo-reqtab="tasks">Tasks <span>${preset.tasks.length}</span></button>
              </div>
              <div class="bento-req-scroll">${renderRequirementsPanel(preset)}</div>
            </section>

            <!-- 04 / NEXT STEPS -->
            <section class="bento-card ${activeMeta.cardFocus === 'questions' ? 'is-focused-card' : ''}" aria-label="Questions for your client">
              <div class="bento-card-head">
                <div>
                  <span class="bento-kicker">04 / NEXT STEPS</span>
                  <h3>Questions for your client</h3>
                </div>
                <span class="bento-icon-chip is-rose" aria-hidden="true">${iconSvg('question', 16)}</span>
              </div>
              <div class="bento-q-sub">
                <span>Decisions to confirm before work begins (${resolvedMissingCount}/${preset.missing.length} resolved).</span>
                <button type="button" class="bento-text-btn is-bold" data-demo-copy-qs="1">Copy all ${iconSvg('arrowUpRight', 12)}</button>
              </div>
              <ol class="bento-q-list">
                ${preset.questions
                  .map(
                    (q) => `<li class="bento-q-item">
                      <span class="bento-q-num">${escHtml(q.num)}</span>
                      <div class="bento-q-body">
                        <span class="bento-prio ${q.priority === 'HIGH' ? 'is-high' : 'is-med'}">${escHtml(q.priority)}</span>
                        <p>${escHtml(q.text)}</p>
                      </div>
                    </li>`
                  )
                  .join('')}
              </ol>
            </section>
          </div>
        </div>

        <div class="demo-bottom-cta">
          <small>Supports English, हिंदी / Hinglish, Español, Français &amp; more · zero assumptions, always human-reviewed.</small>
          <div class="hero-ctas">
            <a class="pill hero-cta-primary" href="sign-up.html">Continue in your account ↗</a>
            <a class="pill hero-cta-secondary" href="login.html">Log in / Demo login ↗</a>
          </div>
        </div>
      </div>
    `;
  }

  document.addEventListener('input', (e) => {
    if (e.target.id === 'bentoBriefEditor') {
      docDrafts.set(activePresetId, e.target.value);
      docDirty.add(activePresetId);
      const st = document.querySelector('.bento-save-state');
      if (st) {
        st.textContent = 'Unsaved changes';
        st.classList.add('is-dirty');
      }
    }
  });

  document.addEventListener('change', (e) => {
    const id = e.target.dataset?.demoCheck;
    if (id) {
      checklistState.set(`${activePresetId}:${id}`, Boolean(e.target.checked));
      if (!docDirty.has(activePresetId)) {
        const preset = DEMO_PRESETS[activePresetId];
        docDrafts.delete(activePresetId);
        const editor = document.getElementById('bentoBriefEditor');
        if (editor) editor.value = buildDefaultBriefMarkdown(preset);
      }
    }
  });

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('button, mark, article[data-demo-highlight]');
    if (!btn) return;
    if (btn.dataset.demoPreset) {
      activePresetId = btn.dataset.demoPreset;
      const p = DEMO_PRESETS[activePresetId];
      highlightedId = p.confirmed[0]?.id || '';
      renderInteractiveDemo(true);
      scheduleNextStep();
      return;
    }
    if (btn.dataset.demoLoop !== undefined) {
      activeLoopStep = Number(btn.dataset.demoLoop);
      activeReqTab = STAGE_META[activeLoopStep]?.reqTab || 'confirmed';
      renderInteractiveDemo(true);
      scheduleNextStep();
      return;
    }
    if (btn.dataset.demoReqtab) {
      activeReqTab = btn.dataset.demoReqtab;
      activeLoopStep = activeReqTab === 'tasks' ? 3 : activeReqTab === 'missing' ? 2 : 1;
      renderInteractiveDemo(true);
      scheduleNextStep();
      return;
    }
    if (btn.dataset.demoMark) {
      const id = btn.dataset.demoMark;
      highlightedId = id;
      activeReqTab = id.startsWith('U') ? 'unclear' : 'confirmed';
      renderInteractiveDemo(false);
      scheduleNextStep();
      return;
    }
    if (btn.dataset.demoApprove) {
      e.stopPropagation();
      const preset = DEMO_PRESETS[activePresetId];
      const req = preset.confirmed.find((r) => r.id === btn.dataset.demoApprove);
      if (req) {
        const k = `${preset.id}:${req.id}`;
        const cur = approvedOverrides.has(k) ? approvedOverrides.get(k) : req.approved;
        approvedOverrides.set(k, !cur);
        renderInteractiveDemo(false);
        scheduleNextStep();
      }
      return;
    }
    if (btn.dataset.demoHighlight && !e.target.closest('button')) {
      highlightedId = btn.dataset.demoHighlight;
      renderInteractiveDemo(false);
      return;
    }
    if (btn.dataset.demoResolve) {
      e.stopPropagation();
      const k = `${activePresetId}:${btn.dataset.demoResolve}`;
      if (resolvedMissing.has(k)) resolvedMissing.delete(k);
      else resolvedMissing.add(k);
      if (!docDirty.has(activePresetId)) docDrafts.delete(activePresetId);
      renderInteractiveDemo(false);
      scheduleNextStep();
      return;
    }
    if (btn.dataset.demoResetDoc) {
      docDrafts.delete(activePresetId);
      docDirty.delete(activePresetId);
      renderInteractiveDemo(false);
      return;
    }
    if (btn.dataset.demoSaveDoc) {
      const editor = document.getElementById('bentoBriefEditor');
      if (editor) docDrafts.set(activePresetId, editor.value);
      docDirty.delete(activePresetId);
      renderInteractiveDemo(false);
      return;
    }
    if (btn.dataset.demoCopyBrief) {
      const preset = DEMO_PRESETS[activePresetId];
      const text = getBriefText(preset);
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied';
        setTimeout(() => { if (btn) btn.innerHTML = `Copy brief ${iconSvg('arrowUpRight', 12)}`; }, 1600);
      } catch {}
      return;
    }
    if (btn.dataset.demoExportMd) {
      const preset = DEMO_PRESETS[activePresetId];
      downloadFile(`briefready-${preset.id}.md`, getBriefText(preset));
      return;
    }
    if (btn.dataset.demoCopyQs) {
      const preset = DEMO_PRESETS[activePresetId];
      const text = preset.questions.map((q) => `${q.num}. [${q.priority}] ${q.text}`).join('\n');
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied';
        setTimeout(() => { if (btn) btn.innerHTML = `Copy all ${iconSvg('arrowUpRight', 12)}`; }, 1600);
      } catch {}
    }
  });

  window.briefreadLandingDemo = {
    jumpToStep(stepIdx) {
      activeLoopStep = Math.max(0, Math.min(STAGE_META.length - 1, Number(stepIdx) || 0));
      activeReqTab = STAGE_META[activeLoopStep]?.reqTab || 'confirmed';
      renderInteractiveDemo(true);
      document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    render: () => renderInteractiveDemo(false),
  };

  renderInteractiveDemo(false);
})();
