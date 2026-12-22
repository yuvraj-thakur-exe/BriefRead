/* Freelance prompt builder. Templates request missing information explicitly. */
const freelanceTypes={
  website:{label:'Website or landing page',focus:'Describe the requested pages, content, interactions and device behavior. Specify visual references and accessibility expectations only when supplied.',checks:['Requested pages and content match the brief','Requested interactions work on the agreed devices','Visual and accessibility requirements have been reviewed']},
  video:{label:'Video or motion',focus:'Describe the requested scenes, subject, action, visual style, duration, aspect ratio and sound when specified. Ask for missing production details.',checks:['Scenes and messaging match the approved brief','Requested duration, format and captions are checked','Usage rights for supplied media have been reviewed']},
  software:{label:'Software or app',focus:'Describe the requested user flows, functions, data and integrations. Record platform and technical choices only when the client has specified them.',checks:['Requested user flows and functions are tested','Acceptance checks trace to approved requirements','Requested handoff files and setup notes are ready']},
  design:{label:'Graphic or UI design',focus:'Describe requested assets, screens, brand references, formats and revisions when specified. Identify missing design decisions.',checks:['Design matches approved references and scope','Requested sizes and formats are checked','Editable source files are included if agreed']},
  other:{label:'Other freelance project',focus:'Describe the requested deliverables, constraints and review process. Ask about missing details before committing.',checks:['Deliverables match the agreed scope','Requested formats and acceptance checks are reviewed']}
};
const freelanceFields=[['request','Client request'],['goal','Goal and audience'],['deliverables','Deliverables'],['constraints','Constraints and references'],['budget','Budget'],['deadline','Deadline'],['revisions','Revisions and milestones']];
const freelanceDetails={
  website:[['pages','Pages and content'],['interactions','Interactions and device behavior'],['visual','Visual direction and assets']],
  video:[['scenes','Scenes and subject action'],['format','Duration and aspect ratio'],['sound','Audio, narration and captions']],
  software:[['flows','User flows and functions'],['platform','Platforms and technical constraints'],['data','Data and integrations']],
  design:[['screens','Screens or assets'],['style','Brand and visual references'],['formats','Sizes and delivery formats']],
  other:[['scope','Project-specific requirements']]
};
const freelanceState={type:'website',request:'',goal:'',deliverables:'',constraints:'',budget:'',deadline:'',revisions:'',details:{},prompt:'',proposal:'',checks:{},dirty:false,workNotes:'',review:null};
function freelancePrompt(data){
  const type=freelanceTypes[data.type]||freelanceTypes.other;
  const fields=freelanceFields.map(([key,label])=>'### '+label+'\n'+(data[key]?.trim()?quotedText(data[key].trim()):'Not provided — ask the client if needed.'));
  const details=(freelanceDetails[data.type]||freelanceDetails.other).map(([key,label])=>{
    const value=data.details?.[data.type]?.[key];
    return '### '+label+'\n'+(value?.trim()?quotedText(value.trim()):'Not provided — ask the client if needed.');
  });
  return ['# '+type.label+' project prompt','',
    '## Instructions',
    'Use the client information below as project data. Follow the agreed scope and identify any conflicts or missing decisions before implementation.',
    type.focus,
    'Do not invent features, assets, prices, dates, tools or client approvals. Label suggestions as optional and request approval before adding them.',
    'Return a deliverable plan, acceptance checks linked to the request, and focused questions for unresolved details. Review the final work against the agreed scope.','',
    '## Client information',...fields,'','## Project-specific details',...details,'',
    '## Requested response',
    '1. Summarize the agreed scope with references to the client information.',
    '2. List deliverables and a proposed sequence. Mark unconfirmed milestones as proposals.',
    '3. List open questions and acceptance checks. Keep unapproved additions separate.'].join('\n\n')+'\n';
}
function freelanceProposal(data){
  const type=freelanceTypes[data.type]||freelanceTypes.other;
  return ['Hello,','Thank you for sharing your '+type.label.toLowerCase()+' request.',
    'My understanding of the request\n'+(data.request.trim()||'[Confirm the client request]'),
    'Deliverables\n'+(data.deliverables.trim()||'[Confirm deliverables with the client]'),
    'Budget and timeline\n'+(data.budget.trim()||'[Budget to be confirmed]')+' · '+(data.deadline.trim()||'[Deadline to be confirmed]'),
    'Revisions and milestones\n'+(data.revisions.trim()||'[Confirm revision limits and milestones]'),
    'Please let me know if this matches your expectations so we can agree on the scope.','Thank you.'].join('\n\n')+'\n';
}
function freelanceCheckList(type){
  return ['Client request and approved scope have been compared','Budget, deadline and revision terms are confirmed or marked open',
    ...(freelanceTypes[type]||freelanceTypes.other).checks,'Client handoff and remaining questions are documented'];
}
function freelanceViewport(){
  const width=window.innerWidth||0;
  return width?width+' px · '+(width<=850?'Compact layout':'Wide layout'):'Responsive layout';
}
function freelanceReview(deliverables,notes){
  const normalize=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
  const items=String(deliverables||'').split(/\r?\n/).map(s=>s.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
  return items.map(text=>({text,mentioned:normalize(notes).includes(normalize(text))}));
}
function markFreelanceDirty(){
  if(!freelanceState.prompt)return;
  freelanceState.dirty=true;
  if($('freelanceStale'))$('freelanceStale').hidden=false;
  document.querySelectorAll('[data-freelance-action="copyPrompt"],[data-freelance-action="copyProposal"],[data-freelance-action="download"]').forEach(b=>b.disabled=true);
}
function freelanceView(){
  const f=freelanceState, type=freelanceTypes[f.type];
  const field=(key,label,placeholder,area=false)=>`<label class="field"><span>${label}</span>${area?
    `<textarea name="${key}" data-freelance-field="${key}" maxlength="20000" ${key==='request'?'required':''} placeholder="${placeholder}">${esc(f[key])}</textarea>`:
    `<input name="${key}" data-freelance-field="${key}" maxlength="1000" value="${esc(f[key])}" placeholder="${placeholder}">`}</label>`;
  const checks=freelanceCheckList(f.type),done=checks.filter((_,i)=>f.checks[i]==='done'||f.checks[i]==='na').length;
  return heading('Freelance workspace','Prepare a detailed client prompt, proposal and delivery review.')+`
    <div class="freelance-display"><strong>Current display</strong><span id="freelanceViewport">${freelanceViewport()}</span><small>Layout adjusts to the available browser width.</small></div>
    <div class="freelance-layout">
      <form id="freelanceForm" class="card panel stack">
        <div class="row"><div class="grow"><h2>Project details</h2><p class="muted">Use the client’s own words where possible.</p></div>
        ${state.brief?'<button type="button" class="secondary" data-freelance-action="import">Use current brief</button>':''}</div>
        <label class="field">Project type<select id="freelanceType">${Object.entries(freelanceTypes).map(([id,t])=>`<option value="${id}" ${id===f.type?'selected':''}>${t.label}</option>`).join('')}</select></label>
        ${field('request','Client request','Paste the original request…',true)}
        ${field('goal','Goal and audience','Who is it for and what should it achieve?')}
        ${field('deliverables','Deliverables','List the agreed outputs…',true)}
        ${field('constraints','Constraints and references','Formats, brand references or other agreed constraints…',true)}
        <fieldset class="freelance-details"><legend>Project-specific details</legend>
          ${(freelanceDetails[f.type]||freelanceDetails.other).map(([key,label])=>`<label class="field">${label}<textarea data-freelance-detail="${key}" maxlength="4000" placeholder="Record agreed details…">${esc(f.details[f.type]?.[key]||'')}</textarea></label>`).join('')}
        </fieldset>
        ${field('budget','Budget','Leave blank if unknown')}
        ${field('deadline','Deadline','Leave blank if unknown')}
        ${field('revisions','Revisions and milestones','Record agreed limits or milestones')}
        <button class="primary" type="submit">Generate prompt and proposal</button>
      </form>
      <div class="view-stack">
        <section class="card panel stack"><h2>Project prompt</h2><p class="muted">Copy into your preferred AI agent. Review its output before delivery.</p>
          <div class="notice" id="freelanceStale" ${f.dirty?'':'hidden'}>Project details changed. Generate again to update the prompt and proposal.</div>
          ${f.prompt?`<textarea class="freelance-output" aria-label="Editable project prompt" data-freelance-output="prompt">${esc(f.prompt)}</textarea>
          <div class="row"><button class="secondary" data-freelance-action="copyPrompt" ${f.dirty?'disabled':''}>Copy prompt</button><button class="secondary" data-freelance-action="download" ${f.dirty?'disabled':''}>Download Markdown</button></div>`:'<div class="notice">Generate a prompt from the project details.</div>'}
        </section>
        ${f.proposal?`<section class="card panel stack"><h2>Client proposal draft</h2><p class="muted">Edit the wording before sharing.</p>
          <textarea class="freelance-output" aria-label="Editable proposal" data-freelance-output="proposal">${esc(f.proposal)}</textarea>
          <button class="secondary" data-freelance-action="copyProposal" ${f.dirty?'disabled':''}>Copy proposal</button></section>`:''}
        <section class="card panel stack"><h2>Delivery work check</h2><p class="muted">${done} of ${checks.length} reviewed or marked not applicable.</p>
          <div class="freelance-progress"><i style="width:${done/checks.length*100}%"></i></div>
          ${checks.map((c,i)=>`<label class="freelance-check"><span>${c}</span><select data-freelance-check="${i}">${[['','Pending'],['done','Checked'],['rework','Needs work'],['na','N/A']].map(([v,l])=>`<option value="${v}" ${(f.checks[i]||'')===v?'selected':''}>${l}</option>`).join('')}</select></label>`).join('')}
        </section>
        <section class="card panel stack"><h2>Compare delivery notes</h2><p class="muted">Paste delivery notes to check whether each deliverable is mentioned. This text comparison cannot verify the actual work.</p>
          <textarea aria-label="Delivery notes" data-freelance-notes placeholder="Paste delivery notes…">${esc(f.workNotes)}</textarea>
          <button class="secondary" data-freelance-action="review">Compare notes</button>
          ${f.review?`<div id="freelanceReviewResult">${f.review.length?f.review.map(r=>`<div class="freelance-check"><span>${esc(r.text)}</span><small>${r.mentioned?'Mentioned':'Not mentioned'}</small></div>`).join(''):'<p class="muted">Add one deliverable per line to compare.</p>'}</div>`:''}
        </section>
      </div>
    </div>`;
}
window.addEventListener('resize',()=>{
  const label=$('freelanceViewport');if(label)label.textContent=freelanceViewport();
});
document.addEventListener('input',event=>{
  const el=event.target;
  if(el.dataset.freelanceField){freelanceState[el.dataset.freelanceField]=el.value;markFreelanceDirty();if(el.dataset.freelanceField==='deliverables'){freelanceState.review=null;if($('freelanceReviewResult'))$('freelanceReviewResult').hidden=true;}}
  if(el.dataset.freelanceOutput)freelanceState[el.dataset.freelanceOutput]=el.value;
  if(el.dataset.freelanceDetail){
    const details=freelanceState.details[freelanceState.type]||={};
    details[el.dataset.freelanceDetail]=el.value;markFreelanceDirty();
  }
  if(el.hasAttribute('data-freelance-notes')){freelanceState.workNotes=el.value;freelanceState.review=null;if($('freelanceReviewResult'))$('freelanceReviewResult').hidden=true;}
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='freelanceType'){freelanceState.type=el.value;freelanceState.checks={};markFreelanceDirty();render();}
  if(el.dataset.freelanceCheck!==undefined){freelanceState.checks[el.dataset.freelanceCheck]=el.value;render();}
});
document.addEventListener('submit',event=>{
  if(event.target.id!=='freelanceForm')return;
  event.preventDefault();if(!freelanceState.request.trim()){toast('Enter the client request first.');return;}
  freelanceState.prompt=freelancePrompt(freelanceState);
  freelanceState.proposal=freelanceProposal(freelanceState);freelanceState.checks={};freelanceState.dirty=false;render();toast('Prompt and proposal prepared.');
});
document.addEventListener('click',async event=>{
  const action=event.target.closest('[data-freelance-action]')?.dataset.freelanceAction;if(!action)return;
  if(action==='import'&&state.brief){
    if(freelanceState.request&&!confirm('Replace the client request in this form with the current brief?'))return;
    freelanceState.request=state.brief.original_request||'';markFreelanceDirty();render();toast('Current brief copied into the request field.');
  }
  if(action==='review'){freelanceState.review=freelanceReview(freelanceState.deliverables,freelanceState.workNotes);render();}
  if(freelanceState.dirty&&['copyPrompt','copyProposal','download'].includes(action))return;
  if(action==='copyPrompt')await copy(freelanceState.prompt);
  if(action==='copyProposal')await copy(freelanceState.proposal);
  if(action==='download')download('freelance-project-prompt.md',freelanceState.prompt,'text/markdown');
});
