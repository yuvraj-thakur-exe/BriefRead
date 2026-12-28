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
const freelanceState={type:'website',tab:'prompt',request:'',goal:'',deliverables:'',constraints:'',budget:'',deadline:'',revisions:'',details:{},prompt:'',proposal:'',checks:{},dirty:false,workNotes:'',review:null,analysis:null,analysisMode:'',analyzing:false,analysisError:''};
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
  const activeTab=f.tab||'prompt';
  const score=f.analysis?.quote_readiness?.score;
  const workstreams=(f.analysis?.workstreams||f.analysis?.detected_categories||[]).map(c=>c.label||c.category_id||c.id).filter(Boolean);
  let outputPanel='';
  if(activeTab==='prompt'){
    outputPanel=`<div class="stack">
      <div class="notice" id="freelanceStale" ${f.dirty?'':'hidden'}>Project details changed. Rebuild to refresh the prompt and proposal.</div>
      ${f.prompt?`<textarea class="fl-output" aria-label="Editable project prompt" data-freelance-output="prompt">${esc(f.prompt)}</textarea>
      <div class="row"><button type="button" class="primary" data-freelance-action="copyPrompt" ${f.dirty?'disabled':''}>${icon('copy',15)} Copy prompt</button><button type="button" class="secondary" data-freelance-action="download" ${f.dirty?'disabled':''}>${icon('download',15)} Download Markdown</button></div>`:'<div class="empty">Fill in the client request and click <strong>Generate prompt & proposal</strong> to create a structured project prompt.</div>'}
    </div>`;
  }else if(activeTab==='proposal'){
    outputPanel=f.proposal
      ?`<div class="stack"><textarea class="fl-output" aria-label="Editable client proposal" data-freelance-output="proposal">${esc(f.proposal)}</textarea><div class="row"><button type="button" class="primary" data-freelance-action="copyProposal" ${f.dirty?'disabled':''}>${icon('copy',15)} Copy proposal</button></div></div>`
      :'<div class="empty">Generate a brief to draft an editable client proposal.</div>';
  }else if(activeTab==='checklist'){
    outputPanel=`<div class="stack">
      <div class="row"><strong class="grow">Delivery readiness</strong>${tag(`${done}/${checks.length} reviewed`,done<checks.length)}</div>
      <div class="freelance-progress"><i style="width:${done/checks.length*100}%"></i></div>
      <div>${checks.map((c,i)=>`<label class="freelance-check"><span>${c}</span><select data-freelance-check="${i}">${[['','Pending'],['done','Checked'],['rework','Needs work'],['na','N/A']].map(([v,l])=>`<option value="${v}" ${(f.checks[i]||'')===v?'selected':''}>${l}</option>`).join('')}</select></label>`).join('')}</div>
    </div>`;
  }else{
    outputPanel=`<div class="stack">
      <p class="muted">Paste your delivery notes to check whether every agreed deliverable is covered.</p>
      <textarea aria-label="Delivery notes" rows="5" data-freelance-notes placeholder="Paste delivery notes…">${esc(f.workNotes)}</textarea>
      <div class="row"><button type="button" class="primary" data-freelance-action="review">Compare notes</button></div>
      ${f.review?`<div id="freelanceReviewResult" class="stack">${f.reviewCoverage!==undefined?`<div class="row"><strong class="grow">Deliverable coverage</strong>${tag(f.reviewCoverage+'%',f.reviewCoverage<100)}</div>`:''}${f.review.length?f.review.map(r=>`<div class="freelance-check"><span>${esc(r.text)}</span><small>${r.status==='partial_review'?'Partial':r.mentioned?'Mentioned':'Missing'}</small></div>`).join(''):'<p class="muted">Add one deliverable per line in the form to compare.</p>'}${f.reviewFollowup?`<div class="quote stack" style="margin:0"><small class="muted">Suggested follow-up</small><p style="white-space:pre-wrap;margin:4px 0">${esc(f.reviewFollowup)}</p><button type="button" class="secondary" data-freelance-action="copyFollowup">Copy follow-up</button></div>`:''}</div>`:''}
    </div>`;
  }
  return heading('Freelance toolkit','Build structured prompts, client proposals, and delivery checks for any project type.',
    `<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="secondary" data-freelance-action="fillSample">Fill example request</button>${state.brief?'<button type="button" class="secondary" data-freelance-action="import">Import active brief</button>':''}<button type="button" class="primary" data-freelance-action="openInStudio" ${!f.request.trim()&&!state.brief?'disabled':''}>Open in Brief Studio →</button></div>`)+`
    ${f.analysis?`<section class="card panel row" style="margin-bottom:16px;flex-wrap:wrap;gap:12px">
      <div class="grow"><h2>${esc(workstreams.join(', ')||type.label)}</h2><p class="muted">${(f.analysis.deliverables||[]).length} deliverable(s) identified</p></div>
      ${score!==undefined?tag(`Readiness: ${score}/100`,score<70):''}
    </section>`:''}
    ${f.analysisError?`<div class="notice" style="margin-bottom:16px">${esc(f.analysisError)}</div>`:''}
    <div class="fl-service-strip" role="group" aria-label="Service discipline">
      ${Object.entries(freelanceTypes).map(([id,t])=>`<button type="button" class="fl-service-pill ${id===f.type?'active':''}" data-fl-type-pill="${id}">${t.label}</button>`).join('')}
    </div>
    <div class="fl-grid">
      <form id="freelanceForm" class="card panel stack">
        <div class="fl-row-2">
          <label class="field"><span>Project type</span><select id="freelanceType">${Object.entries(freelanceTypes).map(([id,t])=>`<option value="${id}" ${id===f.type?'selected':''}>${t.label}</option>`).join('')}</select></label>
          ${field('goal','Goal & audience','Who is it for?')}
        </div>
        ${field('request','Client request','Paste the client’s message…',true)}
        ${field('deliverables','Deliverables','One deliverable per line…',true)}
        <div class="fl-row-2">
          ${field('budget','Budget','Leave blank if unconfirmed')}
          ${field('deadline','Deadline','Leave blank if unconfirmed')}
        </div>
        <div class="fl-row-2">
          ${field('revisions','Revisions & milestones','e.g. 2 rounds')}
          ${field('constraints','Constraints','Tools, style, brand rules')}
        </div>
        <details class="fl-details"><summary>More project details (${(freelanceDetails[f.type]||freelanceDetails.other).length})</summary>
          <div class="stack">${(freelanceDetails[f.type]||freelanceDetails.other).map(([key,label])=>`<label class="field"><span>${label}</span><textarea rows="2" data-freelance-detail="${key}" maxlength="4000" placeholder="Optional agreed details…">${esc(f.details[f.type]?.[key]||'')}</textarea></label>`).join('')}</div>
        </details>
        <div class="row"><button class="primary" type="submit" ${f.analyzing?'disabled':''}>${f.analyzing?'Generating…':'Generate prompt & proposal'}</button></div>
      </form>
      <section class="card panel">
        <div class="fl-tabs" role="tablist" aria-label="Toolkit output">
          ${[['prompt','Prompt'],['proposal','Proposal'],['checklist',`Checklist (${done}/${checks.length})`],['review','Delivery check']].map(([id,lbl])=>`<button type="button" class="${activeTab===id?'active':''}" data-fl-tab="${id}">${lbl}</button>`).join('')}
        </div>
        ${outputPanel}
      </section>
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
document.addEventListener('submit',async event=>{
  if(event.target.id!=='freelanceForm')return;
  event.preventDefault();if(!freelanceState.request.trim()){toast('Enter the client request first.');return;}
  freelanceState.analyzing=true;freelanceState.analysisError='';render();
  let serverCompiledPrompt='';
  try{
    if(state.api){
      const res=await post('/api/universal/analyze',{original_request:freelanceState.request.trim()});
      freelanceState.analysis=res?.analysis||null;
      freelanceState.analysisMode=res?.analysis_mode||'live';
      if(freelanceState.analysis?.deliverables?.length && !freelanceState.deliverables.trim()){
        freelanceState.deliverables=freelanceState.analysis.deliverables.map(d=>d.name||d.title||d.description).filter(Boolean).join('\n');
      }
      if(freelanceState.analysis){
        try{
          const promptRes=await post('/api/universal/prompt',{
            analysis:freelanceState.analysis,
            title:freelanceTypes[freelanceState.type]?.label||'Freelance project',
          });
          if(promptRes?.spec?.compiled_prompt_markdown){
            serverCompiledPrompt=promptRes.spec.compiled_prompt_markdown;
          }
        }catch{}
      }
      log('Ran Universal V2 freelance analysis');
    }
  }catch{
    freelanceState.analysisError='Structured local draft prepared (offline-safe mode).';
  }finally{
    freelanceState.analyzing=false;
  }
  freelanceState.prompt=serverCompiledPrompt||freelancePrompt(freelanceState);
  freelanceState.proposal=freelanceProposal(freelanceState);freelanceState.checks={};freelanceState.dirty=false;freelanceState.tab='prompt';render();toast('Prompt & proposal ready.');
});
document.addEventListener('click',async event=>{
  const flTypePill=event.target.closest('[data-fl-type-pill]')?.dataset.flTypePill;
  if(flTypePill){freelanceState.type=flTypePill;freelanceState.checks={};markFreelanceDirty();render();return;}
  const flTab=event.target.closest('[data-fl-tab]')?.dataset.flTab;
  if(flTab){freelanceState.tab=flTab;render();return;}
  const action=event.target.closest('[data-freelance-action]')?.dataset.freelanceAction;if(!action)return;
  if(action==='fillSample'){
    const presetSamples={
      website:{goal:'Local restaurant guests & takeaway customers',request:'We need a modern bilingual website for our new restaurant in Pune. Include home page, digital menu, table booking and online orders if possible. Need it ASAP, budget is around 40k.',deliverables:'Home page layout\nDigital menu\nTable booking flow\nOnline ordering scope',budget:'around 40k (to confirm currency)',deadline:'ASAP (to confirm exact date)',revisions:'2 rounds'},
      video:{goal:'Social audience & launch campaign viewers',request:'Create a 45-second promotional launch video and 3 vertical Reels cutdowns for our new cafe using phone-shot footage and our logo.',deliverables:'Hero 16:9 launch cut\n3 vertical 9:16 Reels\nLogo outro card',budget:'To be confirmed',deadline:'Next Friday',revisions:'2 rounds'},
      software:{goal:'Students & hostel managers',request:'Build a mobile/web app where students discover nearby hostels, compare rooms, and contact owners plus an admin dashboard.',deliverables:'Search & filter UI\nComparison cards\nOwner inquiry flow\nAdmin panel',budget:'To be confirmed',deadline:'Next month',revisions:'2 milestones'},
      design:{goal:'B2B SaaS founders',request:'Visual identity kit for a B2B invoicing SaaS including primary logo, responsive marks, palette, typography rules, and social banners.',deliverables:'Primary + icon logos\nColor & type guide\nSocial banner pack',budget:'To be confirmed',deadline:'Next quarter',revisions:'3 rounds'},
      other:{goal:'Operations team',request:'Scope an internal inventory & vendor intake workflow with weekly summary exports and approval alerts.',deliverables:'Intake form\nApproval queue\nWeekly CSV export',budget:'To be confirmed',deadline:'To be confirmed',revisions:'2 rounds'},
    };
    const ex=presetSamples[freelanceState.type]||presetSamples.website;
    Object.assign(freelanceState,{...ex,dirty:false,analysisError:''});
    render();toast('Example freelance brief prefilled — click Generate prompt & proposal.');
    return;
  }
  if(action==='openInStudio'){
    const text=freelanceState.request.trim()||state.brief?.original_request||'';
    if(!text){toast('Enter a client request first.');return;}
    if(freelanceState.request.trim()&&typeof window.briefreadReqIntel?.analyzeSync==='function'){
      const analyzed=window.briefreadReqIntel.analyzeSync(text);
      state.brief=analyzed;
      state.text=text;
    }
    go('studio');
    if(window.briefreadStudioPreview)window.briefreadStudioPreview.openTab('preview');
    return;
  }
  if(action==='import'&&state.brief){
    if(freelanceState.request&&!(await (window.briefreadConfirm?.('Replace the client request in this form with the current brief?',{title:'Replace form request?',confirmLabel:'Replace'})??Promise.resolve(true))))return;
    freelanceState.request=state.brief.original_request||'';markFreelanceDirty();render();toast('Current brief copied into the request field.');
  }
  if(action==='review'){
    try{
      if(state.api && freelanceState.deliverables.trim()){
        const res=await post('/api/freelance/delivery-check',{
          deliverables:freelanceState.deliverables,
          delivery_notes:freelanceState.workNotes,
          project_title:freelanceTypes[freelanceState.type]?.label||'Project',
        });
        freelanceState.review=(res.checks||[]).map(c=>({text:c.deliverable,mentioned:c.mentioned,status:c.status}));
        freelanceState.reviewFollowup=res.draft_followup_message||'';
        freelanceState.reviewCoverage=res.coverage_percent;
        log('Checked delivery coverage ('+res.coverage_percent+'%)');
        render();
        toast('Delivery check complete ('+res.coverage_percent+'% mentioned).');
        return;
      }
    }catch{}
    freelanceState.review=freelanceReview(freelanceState.deliverables,freelanceState.workNotes);
    render();
  }
  if(freelanceState.dirty&&['copyPrompt','copyProposal','download'].includes(action))return;
  if(action==='copyPrompt')await copy(freelanceState.prompt);
  if(action==='copyProposal')await copy(freelanceState.proposal);
  if(action==='copyFollowup'&&freelanceState.reviewFollowup)await copy(freelanceState.reviewFollowup);
  if(action==='download')download('freelance-project-prompt.md',freelanceState.prompt,'text/markdown');
});
