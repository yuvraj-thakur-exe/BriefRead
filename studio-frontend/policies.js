/* Deployment-specific policy drafts. Update before public use. */
const policyDocuments={
  terms:{title:'Terms of use',summary:'Conditions for using BriefRead Studio.',sections:[
    ['Using the workspace','Use BriefRead to prepare and review project briefs. You are responsible for checking outputs, obtaining permission to use client material and deciding what to share.'],
    ['Your material','You retain your rights in the requests and files you provide. Only submit material you have permission to use. Review exported documents before sending them to an agent or client.'],
    ['Responsible use','Follow the acceptable use policy and respect the rights of clients and other people. Stop using the workspace if you cannot meet these conditions.'],
    ['Availability and outputs','The local workspace may change or be unavailable. Drafts and suggested questions can be incomplete or incorrect. Confirm requirements with the client before making commitments.'],
    ['External services','If you configure an analysis service or open a client channel, that service’s terms may apply. Review its destination and your draft before sharing.']
  ]},
  privacy:{title:'Privacy notice',summary:'How this version handles information.',sections:[
    ['Information used','The workspace handles requests, attachments, evidence, client contact details, replies and an optional local display name. Avoid entering sensitive information unless you are authorized to use it.'],
    ['Local storage','Saved briefs, contacts, replies, display name and the configured service address are stored in this browser. They remain until removed from the app or browser storage. Other people using the same browser profile may access them.'],
    ['External processing','When a service address is configured and you send a request, the request, context and attachments are sent to that service for analysis. The service may use its own providers and retention rules. Client-channel links open third-party services. Browser voice input may use the browser provider’s speech service.'],
    ['Your choices','You can remove saved projects and contacts in the workspace or clear this site’s browser data. For data sent to an external service, contact that service’s operator. Hosting providers may keep their own access logs.'],
    ['Operator and requests','Live deployment: briefready-unitycodes.web.app (Firebase Hosting) with server API at briefread-api.vercel.app (Vercel). Guest requests stay transient in browser memory; contact the repository operator (github.com/yuvraj-thakur-exe/BriefRead) for privacy requests.']
  ]},
  storage:{title:'Storage & cookies',summary:'What this browser stores for the app.',sections:[
    ['Browser storage','BriefRead uses local browser storage for saved projects, contacts, replies, the display name, profile preferences and service settings. Freelance prompt drafts and delivery checks stay in the current page session and are lost on reload. Export or copy anything you need.'],
    ['Cookies and tracking','This frontend does not set its own cookies or include analytics or advertising trackers. A deployed host or connected service may have different practices.'],
    ['Removing data','Use the relevant workspace controls to remove saved items. Clearing this site’s data in browser settings removes local storage for this site. Export anything you need first.']
  ]},
  ai:{title:'AI & output policy',summary:'How drafts are generated and reviewed.',sections:[
    ['Source-based drafts','The offline first pass uses rules to identify possible requirements and missing details. Connected analysis depends on the configured service. Neither mode guarantees a correct interpretation.'],
    ['Human approval','Review source quotes and explicitly approve requirements in Evidence. Agent handoffs label pending interpretations and open decisions. An agent may still make mistakes, so review its work against the approved scope.'],
    ['Sharing with agents','The README and ZIP may contain client quotations and decisions. Review them before sharing with an AI provider. Full source inclusion is optional, and quotes remain in the handoff.']
  ]},
  acceptable:{title:'Acceptable use',summary:'Responsible use of client material and workspace tools.',sections:[
    ['Permission','Use only material you have permission to process. Respect client confidentiality and intellectual property.'],
    ['Responsible use','Do not use the workspace to misrepresent client approvals, fabricate evidence or share someone’s private information without permission.'],
    ['Reporting concerns','Contact the operator of your deployment with concerns. The operator must provide a working contact before public launch.']
  ]}
};
let selectedPolicy='terms';
function landingPolicyContent(id){
  const p=policyDocuments[id];if(!p)return '';
  return `<h2 id="landingPolicyTitle">${p.title}</h2><p>${p.summary}</p>
    <div class="notice">Live deployment · BriefReady Studio (briefready-unitycodes.web.app) · Transient guest default, real Google Auth, zero auto-send.</div>
    ${p.sections.map(([title,body])=>`<section><h3>${title}</h3><p>${body}</p></section>`).join('')}`;
}
function policyView(){
  const p=policyDocuments[selectedPolicy]||policyDocuments.terms;
  return heading('Policies & terms','Information about using this BriefRead deployment.')+`<div class="policy-layout">
    <nav class="policy-nav" aria-label="Policy documents">${Object.entries(policyDocuments).map(([id,doc])=>`<button data-policy-open="${id}" class="${id===selectedPolicy?'selected':''}" aria-current="${id===selectedPolicy?'page':'false'}">${doc.title}</button>`).join('')}</nav>
    <article class="card panel policy-article"><div class="notice">Live deployment · BriefReady Studio (briefready-unitycodes.web.app) + API (briefread-api.vercel.app). Review drafts with legal counsel before signing binding contracts.</div>
      <h2>${p.title}</h2><p class="muted">${p.summary}</p>
      ${p.sections.map(([title,body])=>`<section><h3>${title}</h3><p>${body}</p></section>`).join('')}
    </article></div>`;
}
document.addEventListener('click',event=>{
  const close=event.target.closest('[data-close-landing-policy]');
  if(close){$('landingPolicyDialog')?.close();return;}
  const button=event.target.closest('[data-policy-open]');if(!button||!policyDocuments[button.dataset.policyOpen])return;
  if(button.closest('.landing-page')){
    const dialog=$('landingPolicyDialog');$('landingPolicyContent').innerHTML=landingPolicyContent(button.dataset.policyOpen);
    dialog.setAttribute('aria-labelledby','landingPolicyTitle');dialog.showModal();return;
  }
  selectedPolicy=button.dataset.policyOpen;go('policies');
});
