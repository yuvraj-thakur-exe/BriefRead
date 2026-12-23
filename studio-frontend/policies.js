/* BriefReady Terms & Conditions, Privacy Policy, Consent, Storage, AI Policy & Acceptable Use. */
const policyDocuments = {
  terms: {
    title: 'Terms & Conditions',
    summary: 'Conditions governing use of BriefRead Studio. Effective December 2026.',
    sections: [
      ['Acceptance of Terms', 'By checking the consent box and signing in with Google, or by using BriefRead Studio as a guest, you agree to these Terms & Conditions and our Privacy Policy.'],
      ['Your Rights & Client Material', 'You retain ownership of every client request, file, brief, and export you enter. Submit only material you are authorized to process and review every output before sharing externally.'],
      ['No Automated Legal or Pricing Guarantees', 'BriefReady generates structured scoping drafts, open decision flags, and draft clauses. Draft clauses are not legal advice, and pricing/deadlines stay strictly To be confirmed until approved by you and your client.'],
      ['Human Approval Required', 'You remain responsible for verifying extracted requirements against original client words and approving final scope before quoting, coding, or sending client messages.'],
      ['Service Availability', 'BriefRead may update or limit features over time. Keep exported Markdown, JSON, or ZIP backups of important client documents.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    summary: 'How BriefRead handles requests, profiles, and browser storage.',
    sections: [
      ['Transient Processing by Default', 'Raw client requests remain in browser memory and transient server requests during analysis. BriefRead does not log raw client requests or store provider API keys in client bundles.'],
      ['Google Sign-In Identity', 'When you sign in with Google, BriefRead receives your display name, email, and optional profile photo URL solely to identify your workspace session and owner permissions.'],
      ['Browser-Local Persistence', 'Saved briefs, contacts, plugin templates, theme selection, and onboarding preferences stay inside your browser localStorage until you export or clear them from Permissions & Consent.'],
      ['Third-Party Services', 'When connected, requests sent for extraction or web research are routed through server-side APIs (briefread-api.vercel.app) using sanitized queries and server-only keys. Opening a WhatsApp, Email, Instagram, or Telegram draft leaves BriefRead for that service.'],
      ['Data Deletion & Requests', 'Clear all browser-stored records anytime under Permissions → Clear Local Data, or contact the deployment operator via github.com/yuvraj-thakur-exe/BriefRead.'],
    ],
  },
  consent: {
    title: 'Consent & Permissions',
    summary: 'Explicit opt-in rules for sign-in, AI edits, and client replies.',
    sections: [
      ['Explicit Sign-In Consent', 'The Privacy & Terms checkbox on the Sign-In page starts unchecked by default. You must actively tick it before clicking Continue with Google.'],
      ['AI Edit & Inbox Controls', 'Manage edit approval requirements, external research consent, and imported client inbox access under Permissions. You may withdraw Terms acceptance anytime.'],
    ],
  },
  storage: {
    title: 'Storage & Cookies',
    summary: 'Clear breakdown of what this browser stores.',
    sections: [
      ['Local Storage Keys', 'briefread.studio.projects.v1 (saved briefs), briefread.artifact.v1.* (preview edits), briefread.studio.theme.v1 (theme), briefread.client.contacts.v1 (contacts), briefread.plugin.configs.v1 (templates), and briefread.legal.consent.v1 (consent timestamp).'],
      ['No Advertising Trackers', 'BriefRead does not run ad pixels, cross-site trackers, or third-party marketing cookies.'],
    ],
  },
  ai: {
    title: 'AI Output & Review Policy',
    summary: 'How zero-assumption rules and quote checks operate.',
    sections: [
      ['Verbatim Quote Validation', 'Every confirmed item must contain an exact substring match against the original client request. Substring matching proves the text exists — human review verifies semantic intent.'],
      ['Unstated Facts Stay Open', 'Missing budgets, deadlines, revisions, or integrations remain labelled To be confirmed.'],
    ],
  },
  acceptable: {
    title: 'Acceptable Use Policy',
    summary: 'Responsible operation of client communications and tools.',
    sections: [
      ['Authorized Material Only', 'Do not upload confidential third-party data without consent or submit malicious/prompt-injection payloads against shared infrastructure.'],
      ['No Impersonation or Fabrication', 'Do not misrepresent AI drafts as signed client approvals.'],
    ],
  },
};

let selectedPolicy = 'terms';

function landingPolicyContent(id) {
  const p = policyDocuments[id] || policyDocuments.terms;
  return `<h2 id="landingPolicyTitle">${esc(p.title)}</h2><p class="muted">${esc(p.summary)}</p>
    ${p.sections.map(([titleText, body]) => `<section><h3>${esc(titleText)}</h3><p>${esc(body)}</p></section>`).join('')}`;
}

function policyView() {
  const p = policyDocuments[selectedPolicy] || policyDocuments.terms;
  const consent = window.briefreadConsent?.get?.();
  return heading('Policies, Terms & Conditions', 'Clear, plain-language legal, privacy, consent, and AI guidelines.') +
    `<div class="notice row" style="margin-bottom:16px;justify-content:space-between;flex-wrap:wrap;gap:8px">
      <span>${consent ? `Consent accepted on ${esc(new Date(consent.acceptedAt).toLocaleString())} (v${esc(consent.version)})` : 'Terms & Privacy not yet accepted on this browser.'}</span>
      ${consent ? '<button type="button" class="secondary sp-sm-btn" data-action="revokeConsent">Withdraw consent</button>' : '<button type="button" class="secondary sp-sm-btn" data-nav="signin">Go to Sign in</button>'}
    </div>
    <div class="policy-layout">
      <nav class="policy-nav" aria-label="Policy documents">${Object.entries(policyDocuments).map(([id, doc]) => `<button type="button" data-policy-open="${id}" class="${id === selectedPolicy ? 'selected' : ''}" aria-current="${id === selectedPolicy ? 'page' : 'false'}">${esc(doc.title)}</button>`).join('')}</nav>
      <article class="card panel policy-article">
        <span class="ed-kicker">Updated December 2026</span>
        <h2 style="margin-top:4px">${esc(p.title)}</h2><p class="muted">${esc(p.summary)}</p>
        ${p.sections.map(([titleText, body]) => `<section style="margin-top:16px"><h3>${esc(titleText)}</h3><p style="line-height:1.65">${esc(body)}</p></section>`).join('')}
      </article>
    </div>`;
}

document.addEventListener('click', (event) => {
  const close = event.target.closest('[data-close-landing-policy]');
  if (close) { $('landingPolicyDialog')?.close(); return; }
  const button = event.target.closest('[data-policy-open]');
  if (!button || !policyDocuments[button.dataset.policyOpen]) return;
  if (button.closest('.landing-page') || button.closest('.entry-page')) {
    let dialog = $('landingPolicyDialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'landingPolicyDialog';
      dialog.className = 'landing-policy-dialog';
      dialog.innerHTML = '<div id="landingPolicyContent"></div><button type="button" class="secondary" style="margin-top:14px" data-close-landing-policy>Close</button>';
      document.body.append(dialog);
    }
    $('landingPolicyContent').innerHTML = landingPolicyContent(button.dataset.policyOpen);
    dialog.setAttribute('aria-labelledby', 'landingPolicyTitle');
    if (!dialog.open) dialog.showModal();
    return;
  }
  selectedPolicy = button.dataset.policyOpen;
  go('policies');
});
