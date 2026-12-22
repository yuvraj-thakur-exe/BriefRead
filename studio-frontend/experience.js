/* Split studio shown after submitting a brief. */
const embeddedPreview=new URLSearchParams(location.search).has('preview');
let studioMounted=false,waitingForReview=true,studioProcessing=false,studioResultReady=false,processingRun=0,processingIndex=0;
let landingObserver=null,landingScrollHandler=null;
const studioMessages=[];
const processingSteps=[
  ['Read request','Collect the client’s source text'],
  ['Find evidence','Identify candidate requirements'],
  ['Check decisions','Flag missing details and questions'],
  ['Prepare brief','Arrange the review workspace']
];
const landingUseCases=[
  {name:'Websites',title:'Scope a website project',text:'Capture pages, features, content responsibilities and launch expectations in one brief.',output:'Example output · Product browsing, contact flow and mobile requirements'},
  {name:'Campaigns',title:'Prepare a campaign brief',text:'Clarify the audience, creative assets, formats and delivery dates before production begins.',output:'Example output · Video versions, source footage and delivery questions'},
  {name:'Mobile apps',title:'Define an app’s first release',text:'Separate confirmed features from future ideas and identify decisions the client still needs to make.',output:'Example output · Discovery, comparison and contact flows'}
];
const landingTours=[
  {file:'briefread-overview',name:'Product overview',description:'See how BriefRead connects a client request to evidence, open decisions and a project brief.',transcript:'Start with the client’s original request. Review source quotes and open decisions. Finish by checking the evidence, questions and handoff tasks.'},
  {file:'briefread-workflow',name:'Workflow tour',description:'Follow the capture, review and delivery stages of a typical brief.',transcript:'Capture the client request and audience. Review evidence and confirm missing details. Deliver a plan with tasks and acceptance checks.'}
];
function landingTourPanel(index){
  const tour=landingTours[index],base='media/'+tour.file;
  return `<div class="tour-player"><video controls playsinline preload="metadata" poster="${base}.png" aria-label="${tour.name}">
    <source src="${base}.mp4" type="video/mp4"><track kind="captions" src="${base}.vtt" srclang="en" label="English">
    Your browser does not support video. Read the transcript alongside the tour.
  </video></div><div class="tour-copy"><span>VISUAL PRODUCT TOUR · 8 SEC</span><h3>${tour.name}</h3>
    <p>${tour.description}</p><details><summary>Read transcript</summary><p>${tour.transcript}</p></details></div>`;
}
const landingTreeNodes=[
  {name:'Evidence',icon:'scan',title:'Trace every requirement',text:'Review the source quotes behind confirmed requirements and correct interpretations that need attention.'},
  {name:'Decisions',icon:'gauge',title:'Resolve what is still open',text:'Identify missing details and prepare focused questions before agreeing on scope.'},
  {name:'Delivery',icon:'list',title:'Prepare the handoff',text:'Turn the reviewed scope into a task plan and acceptance checks for your team.'}
];
function landingUsePanel(index){
  const item=landingUseCases[index];
  return `<article class="landing-use-copy landing-use-card"><span>PROJECT EXAMPLE</span><h3>${item.title}</h3><p>${item.text}</p><small>${item.output}</small></article>`;
}
function landingScreen(){
  return `<div class="landing-page">
    <header class="landing-header">
      <div class="landing-brand"><span class="landing-mark"><img src="mark.svg" alt=""></span><span>BriefRead <b>Studio</b></span></div>
      <nav class="landing-nav" id="landingNav" aria-label="Product information"><button data-landing-scroll="benefits">About</button><button data-landing-scroll="workflow">How it works</button><button data-landing-scroll="freelance">Freelancing</button><button data-landing-scroll="features">Capabilities</button><button data-landing-scroll="results">Results</button>
      </nav>
      <div class="landing-header-actions"><button class="landing-primary" data-setup-action="signin-page">Get started ${icon('arrow',16)}</button><button class="landing-menu" data-xaction="landing-menu" aria-label="Toggle navigation" aria-controls="landingNav" aria-expanded="false">${icon('menu',19)}</button></div>
      <span class="landing-progress" aria-hidden="true"></span>
    </header>
    <main class="landing-main">
      <section class="landing-hero">
        <div class="landing-copy">
          <div class="landing-badge"><i></i> Client scoping software</div>
          <h1>Turn freelance requests into <span>clear project briefs.</span></h1>
          <p>BriefRead helps freelancers, agencies and product teams prepare client proposals, detailed AI prompts and delivery checks for websites, videos, software and design projects.</p>
          <div class="landing-cta"><button class="landing-primary" data-setup-action="signin-page">Get started ${icon('arrow',18)}</button></div>
          <div class="landing-hero-points"><span>✓ Source evidence</span><span>✓ Open decisions</span><span>✓ Delivery handoff</span></div>
          <div class="landing-note">Designed for client discovery, scope review and project delivery.</div>
        </div>
        <div class="landing-visual" aria-label="Illustration of a sample brief overview">
          <div class="landing-particles" aria-hidden="true">${Array.from({length:8},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div>
          <div class="landing-glow"></div>
          <div class="landing-orbit" aria-hidden="true"></div>
          <div class="landing-preview-card">
            <div class="landing-preview-bar"><i></i><i></i><i></i><span>BriefRead / Overview</span></div>
            <div class="landing-preview-body">
              <div class="landing-preview-label">SAMPLE PROJECT</div>
              <h2>E-commerce website</h2>
              <div class="landing-preview-stats"><div><small>Evidence</small><strong>05</strong></div><div><small>Open decisions</small><strong>03</strong></div></div>
              <div class="landing-preview-row"><span>✓</span> Requirements captured</div>
              <div class="landing-preview-row"><span>✓</span> Questions ready to review</div>
              <div class="landing-preview-meter" aria-hidden="true"><i></i></div>
            </div>
          </div>
          <div class="landing-float">${icon('chat',20)} Client questions</div>
          <div class="landing-float-secondary">${icon('scan',17)} Evidence linked</div>
        </div>
      </section>
      <section class="landing-benefits" id="landingBenefits">
        <div class="landing-section-title"><span>WHY BRIEFREAD</span><h2>Make the next client conversation count.</h2><p>Keep the important details visible from the first request through handoff.</p></div>
        <div class="landing-benefit-grid">
          ${[['scan','Know what was agreed','Connect each requirement to the client’s original words so your team can review the evidence.'],['gauge','Find the gaps early','See unclear terms and open decisions, then prepare targeted questions for the client.'],['list','Hand off a usable plan','Organize tasks and acceptance checks, then export the brief for your team.']].map(([ic,h,p],i)=>`<article class="landing-benefit"><span class="benefit-icon">${icon(ic,22)}</span><small>0${i+1}</small><h3>${h}</h3><p>${p}</p></article>`).join('')}
        </div>
      </section>
      <section class="landing-workflow" id="landingWorkflow">
        <div class="landing-section-title"><span>THE WORKFLOW</span><h2>See how a brief takes shape</h2><p>Three connected stages carry a client request from its original wording to a reviewed handoff.</p></div>
        <div class="landing-tree">
          <div class="tree-root">${icon('file',20)} <span>Client request</span></div>
          <svg class="tree-connectors" viewBox="0 0 900 70" preserveAspectRatio="none" aria-hidden="true">
            <path class="tree-line" d="M450 0V35M150 70V35H750V70M450 35V70"/>
            <path class="tree-flow" d="M450 0V35M150 70V35H750V70M450 35V70"/>
          </svg>
          <div class="tree-branches">
            ${landingTreeNodes.map((node,i)=>`<article class="tree-node info-tree-node"><span>${icon(node.icon,21)}</span><strong>${node.name}</strong><small>0${i+1}</small><h3>${node.title}</h3><p>${node.text}</p></article>`).join('')}
          </div>
        </div>
      </section>
      <section class="landing-tour" id="landingTour">
        <div class="landing-section-title"><span>PRODUCT TOUR</span><h2>Watch a brief take shape.</h2><p>Explore two short visual tours of the workspace and its review process.</p></div>
        <div class="tour-tabs" aria-label="Choose a product tour">${landingTours.map((tour,i)=>`<button data-tour-index="${i}" aria-pressed="${i===0}" class="${i===0?'selected':''}">${tour.name}</button>`).join('')}</div>
        <div class="tour-panel" id="landingTourPanel">${landingTourPanel(0)}</div>
      </section>
      <section class="landing-features" id="landingFeatures">
        <div class="landing-section-title"><span>CAPABILITIES</span><h2>Tools for a clearer scope</h2><p>BriefRead supports the review and documentation work around a client project.</p></div>
        <div class="landing-feature-grid">
          ${[['scan','Evidence review','Compare each candidate requirement with the client’s original words and approve the scope after review.'],['chat','Client questions','Identify unclear language and open decisions, then prepare focused follow-ups for the client.'],['list','Delivery planning','Review task and acceptance-check suggestions against the approved requirements.'],['file','Agent README','Copy or download a standalone Markdown handoff with approved scope and pending questions.'],['layers','Project documents','Download a ZIP with PRD, TRD, design requirements, decisions, acceptance checks and a requirements register.'],['gauge','Scope control','Keep open decisions and proposed interpretations visible so an agent can flag gaps before implementation.']].map(([ic,h,p])=>`<article class="landing-feature"><span>${icon(ic,22)}</span><h3>${h}</h3><p>${p}</p></article>`).join('')}
        </div>
      </section>
      <section class="landing-freelance" id="landingFreelance">
        <div class="landing-section-title"><span>FREELANCE WORKFLOW</span><h2>From client request to delivery review.</h2>
          <p>Prepare the scope, write a client-facing proposal and check the handoff against what was agreed.</p></div>
        <div class="freelance-story">
          <div class="freelance-story-steps">
            ${[['file','Capture the request','Record the goal, audience, deliverables, budget, deadline and revision limits. Leave unknown details open.'],['code','Prepare the prompt','Create a detailed, editable prompt for your AI agent with project-specific instructions and questions.'],['check','Check the delivery','Review a project checklist and compare delivery notes against the agreed deliverables.']].map(([ic,h,p],i)=>`<article><span class="story-icon">${icon(ic,20)}</span><div><small>0${i+1}</small><h3>${h}</h3><p>${p}</p></div></article>`).join('')}
          </div>
          <aside class="prompt-example" aria-label="Illustrative website prompt">
            <div class="prompt-example-bar"><span>Example prompt</span><b>Website</b></div>
            <p>Client request</p><blockquote>“Create a landing page for a local bakery with a menu and contact details.”</blockquote>
            <p>Prompt instructions</p><div class="prompt-example-text">Describe the requested page and content. Preserve the client’s wording. Ask about brand assets and delivery date if they are missing.</div>
            <div class="prompt-example-tags"><span>Scope linked</span><span>Questions open</span></div>
          </aside>
        </div>
        <div class="landing-project-types">
          ${[['globe','Websites','Page structure, requested interactions, content and device behavior.'],['play','Videos','Scenes, subject, movement, duration, format and sound when specified.'],['code','Software','User flows, functions, platforms and integrations when agreed.'],['layers','Design','Screens, visual references, asset formats and revision limits.']].map(([ic,h,p])=>`<article><span>${icon(ic,21)}</span><h3>${h}</h3><p>${p}</p></article>`).join('')}
        </div>
        <div class="proposal-example"><span>PROPOSAL LINE EXAMPLES</span><p>“My understanding of your request is [scope].”</p><p>“The agreed deliverables are [deliverables], with [revisions] and a target date of [date].”</p><small>Replace the placeholders with confirmed client details before sharing.</small></div>
      </section>
      <section class="landing-uses" id="landingUses">
        <div class="landing-section-title"><span>USE CASES</span><h2>Where BriefRead fits</h2><p>Different project types can use the same evidence and decision review process.</p></div>
        <div class="landing-use-grid">${landingUseCases.map((_,i)=>landingUsePanel(i)).join('')}</div>
      </section>
      <section class="landing-results" id="landingResults">
        <div class="landing-section-title"><span>EXPECTED OUTPUT</span><h2>What a handoff contains</h2><p>For example, a client asks for product browsing on a clothing website. BriefRead can preserve that statement as evidence and leave checkout open until the client confirms it.</p></div>
        <div class="result-grid">
          ${[['README.md','Agent instructions and approved scope'],['PRD.md','Product requirements and open decisions'],['TRD.md','Approved technical requirements and unresolved choices'],['DESIGN.md','Source-backed design requirements'],['REQUIREMENTS.md','Approved and pending evidence'],['Project ZIP','Decisions, acceptance checks and structured JSON']].map(([name,desc])=>`<article class="result-item"><strong>${name}</strong><p>${desc}</p></article>`).join('')}
        </div>
        <p class="result-note">The user reviews source quotes and approves requirements. Missing details remain open for clarification, and generated documents require review.</p>
      </section>
      <footer class="landing-footer"><span>BriefRead Studio · Product information</span><div class="policy-footer-links"><button data-policy-open="terms">Terms</button><button data-policy-open="privacy">Privacy</button><button data-policy-open="storage">Storage</button><button data-policy-open="ai">AI policy</button><button data-policy-open="acceptable">Acceptable use</button></div></footer>
      <dialog id="landingPolicyDialog" class="landing-policy-dialog"><div id="landingPolicyContent"></div><button data-close-landing-policy>Close</button></dialog>
    </main>
  </div>`;
}
function stopLandingMotion(){
  landingObserver?.disconnect();landingObserver=null;
  const root=$('experienceRoot');
  if(root&&landingScrollHandler)root.removeEventListener('scroll',landingScrollHandler);
  landingScrollHandler=null;
}
function startLandingMotion(){
  const root=$('experienceRoot'),page=root?.querySelector('.landing-page');
  if(!page)return;
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion');
  landingScrollHandler=()=>{
    const range=root.scrollHeight-root.clientHeight;
    page.style.setProperty('--scroll-progress',range>0?String(Math.min(1,root.scrollTop/range)):'0');
  };
  root.addEventListener('scroll',landingScrollHandler,{passive:true});
  landingScrollHandler();
  if(reduce||!('IntersectionObserver' in window))return;
  const targets=page.querySelectorAll('.landing-section-title,.landing-tree,.landing-feature,.landing-benefit,.landing-use-panel,.tour-panel,.landing-footer');
  landingObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add('is-visible');landingObserver?.unobserve(entry.target);}
    });
  },{root,threshold:0.12});
  targets.forEach((el,i)=>{
    el.classList.add('will-reveal');el.style.setProperty('--reveal-delay',(i%3)*65+'ms');landingObserver.observe(el);
  });
}
function studioShell(){
  return `<div class="split-studio">
    <header class="split-header">
      <button class="split-back" data-xnav="welcome">← Back to start</button>
      <strong>BriefRead Studio</strong>
      <div class="split-header-actions"><button data-xaction="remix">Remix</button><button data-xaction="share">Share</button><button data-xaction="export">Export</button><button data-xaction="settings" aria-label="Settings">${icon('settings',16)}</button></div>
    </header>
    <div class="split-layout">
      <aside class="split-chat" aria-label="Brief chat">
        <div class="split-chat-head"><span class="split-spark">✦</span><strong>Brief assistant</strong><button data-xaction="clear" aria-label="Clear chat" title="Clear chat">${icon('plus',16)}</button></div>
        <div class="split-messages" id="splitMessages" aria-live="polite"></div>
        <div class="split-compose">
          <div class="split-suggestions" aria-label="Suggested questions">
            <button data-xaction="ask" data-query="Summarize the brief">Summary</button>
            <button data-xaction="ask" data-query="What is missing?">Missing items</button>
            <button data-xaction="ask" data-query="What questions should I ask?">Questions</button>
            <button data-xaction="ask" data-query="What is excluded?">Exclusions</button>
            <button data-xaction="ask" data-query="Show risks">Risks</button>
            <button data-xaction="ask" data-query="Option A vs B">Option A/B</button>
            <button data-xaction="ask" data-query="Fetch client messages">Fetch Client</button>
          </div>
          <form id="splitForm">
            <textarea id="splitInput" aria-label="Message brief assistant" placeholder="Ask a question or add a client request…" maxlength="20000" rows="2"></textarea>
            <div class="split-compose-actions"><button type="button" data-xaction="attach" aria-label="Attach text">${icon('plus',17)}</button><input id="splitFile" type="file" accept=".txt,.md" hidden><span>Brief tools</span><button class="split-send" type="submit" aria-label="Send message">↑</button></div>
          </form>
        </div>
      </aside>
      <section class="split-preview" aria-label="Workspace preview">
        <div class="split-toolbar" style="flex-wrap:wrap;gap:8px">
          <div class="split-tabs" style="flex-wrap:wrap;gap:4px">
            <button class="selected" data-xaction="preview">◉ Preview</button>
            <button type="button" class="split-quick-btn" data-xaction="copyPrompt">Copy Prompt</button>
            <button type="button" class="split-quick-btn" data-xaction="copyQuestionnaire">Copy Questionnaire</button>
            <button type="button" class="split-quick-btn" data-xaction="copyReadme">Copy AI README</button>
            <button type="button" class="split-quick-btn split-quick-btn--primary" data-xaction="downloadZip">Download ZIP</button>
            <button type="button" class="split-quick-btn split-quick-btn--mint" data-xaction="plugins">Plugins</button>
            <button data-xaction="dashboard" aria-label="Dashboard" title="Dashboard">${icon('grid',16)}</button>
            <button data-xaction="saved" aria-label="My briefs" title="My briefs">${icon('folder',16)}</button>
            <button data-xaction="blueprint" aria-label="IDE Blueprint" title="IDE Blueprint">${icon('code',16)}</button>
          </div>
          <div class="split-address"><button data-xaction="device" aria-label="Toggle preview size" title="Toggle preview size">${icon('phone',15)}</button><span id="splitPath">/</span><button data-xaction="refresh" aria-label="Reload preview" title="Reload preview">${icon('activity',15)}</button><button data-xaction="fullscreen" aria-label="Fullscreen preview" title="Fullscreen preview">⛶</button></div>
          <button class="split-edit" data-xaction="edit">${icon('file',15)} Edit</button>
        </div>
        <div class="split-stage" id="splitStage">
          <div class="split-wait" id="splitWait"></div>
          <div class="split-frame-wrap" id="splitFrameWrap" hidden><iframe id="splitFrame" title="BriefRead workspace preview"></iframe></div>
        </div>
      </section>
    </div>
    <div class="split-toast" id="splitToast" role="status" hidden></div>
  </div>`;
}
function submitBriefToStudio(){
  if(embeddedPreview){
    window.parent.postMessage({type:'briefread-studio-submit',text:state.text,context:state.context,files:state.files},location.origin);return;
  }
  if(state.busy||(!state.text.trim()&&!state.files.length))return;
  studioMessages.length=0;
  studioMessages.push({role:'user',text:state.text.trim()||'Review the attached files'});
  studioResultReady=false;waitingForReview=true;go('studio');startStudioAnalysis();
}
function syncExperience(page){
  if(embeddedPreview&&previewReady)sendStudioSnapshot();
  const root=$('experienceRoot');if(!root)return;
  const active=page==='studio'&&!embeddedPreview;
  const landing=page==='welcome'&&!embeddedPreview;
    const setup=setupPages.has(page);
  root.hidden=!(active||landing||setup);
  document.body.classList.toggle('studio-open',active||landing||setup);
  document.querySelector('.app').inert=active||landing||setup;
  stopLandingMotion();
  if(setup){if(studioMounted){processingRun++;studioProcessing=false;}studioMounted=false;root.innerHTML=entryScreen(page);root.scrollTop=0;return;}
  if(landing){studioMounted=false;root.innerHTML=landingScreen();root.scrollTop=0;startLandingMotion();return;}
  if(!active){if(studioMounted){processingRun++;studioProcessing=false;}studioMounted=false;return;}
  if(studioMounted)return;
  studioMounted=true;root.innerHTML=studioShell();
  const frame=$('splitFrame');
  frame.onload=()=>sendToStudio('hydrate',{brief:state.brief,text:state.text,context:state.context,files:state.files,demo:state.demo,page:studioResultReady?'overview':null});
  frame.src='?preview=1#new';
  if(!studioMessages.length)studioMessages.push({role:'assistant',text:'Welcome to BriefRead Studio. Enter a client request or open a workspace tool.'});
  paintStudioMessages();paintStudioWait();
}
let previewReady=false;
function sendToStudio(action,value){
  const frame=$('splitFrame');
  if(frame?.contentWindow)frame.contentWindow.postMessage({type:'briefread-studio-command',action,value},location.origin);
}
function sendStudioSnapshot(){
  window.parent.postMessage({type:'briefread-studio-snapshot',brief:state.brief,text:state.text,context:state.context,files:state.files,demo:state.demo,page:state.page},location.origin);
}
function paintStudioMessages(){
  const log=$('splitMessages');if(!log)return;
  log.innerHTML=studioMessages.map(m=>{
    let extra='';
    if(m.actionId){
      extra=`<div class="chat-perm-card"><button type="button" class="approve" data-chat-approve="${esc(m.actionId)}">Approve & Apply</button><button type="button" data-chat-reject="${esc(m.actionId)}">Reject</button></div>`;
    }else if(m.permPrompt==='allow_client_fetch'){
      extra='<div class="chat-perm-card"><button type="button" class="approve" data-chat-grant-inbox="1">Allow & Fetch Inbox</button><button type="button" data-chat-deny-inbox="1">Deny</button></div>';
    }
    return `<div class="split-message ${m.role}"><small>${m.role==='user'?'You':'Brief assistant'}</small><p style="white-space:pre-wrap">${esc(m.text)}</p>${extra}</div>`;
  }).join('');
  log.scrollTop=log.scrollHeight;
}
function paintStudioWait(){
  const wait=$('splitWait');if(!wait)return;
  wait.hidden=!waitingForReview;$('splitFrameWrap').hidden=waitingForReview;
  if(!waitingForReview)return;
  if(!studioProcessing){
    wait.innerHTML='<div class="processing-panel"><div class="processing-orb">✦</div><h2>Start with a client request</h2><p>Open the brief editor to begin your review.</p><button class="processing-link" data-xaction="edit">Open brief editor</button></div>';return;
  }
  wait.innerHTML=`<div class="processing-panel">
    <div class="processing-orb" aria-hidden="true">✦</div>
    <div class="processing-kicker">BRIEFREAD PROCESSING</div>
    <h2>Analyzing your request</h2><p>Preparing a source-linked draft for review.</p>
    <div class="processing-track" role="progressbar" aria-label="Brief processing" aria-valuemin="0" aria-valuemax="4" aria-valuenow="${processingIndex}"><i style="width:${processingIndex*25}%"></i></div>
    <div class="processing-steps" aria-live="polite">${processingSteps.map(([title,sub],i)=>`<div class="processing-step ${i<processingIndex?'done':i===processingIndex?'current':''}"><span>${i<processingIndex?'✓':String(i+1).padStart(2,'0')}</span><div><strong>${title}</strong><small>${sub}</small></div>${i===processingIndex?'<b class="processing-pulse"></b>':''}</div>`).join('')}</div>
  </div>`;
}
const processingPause=()=>new Promise(resolve=>setTimeout(resolve,350));
async function collectStudioSource(){
  const parts=[state.text.trim(),state.context.trim()].filter(Boolean),warnings=[];
  let remaining=250000;
  for(const file of state.files){
    if(!/\.(txt|md|csv|json)$/i.test(file.name)){warnings.push(file.name+' needs the connected service for extraction.');continue;}
    try{
      const content=(await file.text()).trim();
      if(content.length>remaining)warnings.push(file.name+' was shortened for the local draft.');
      if(remaining>0&&content){parts.push(content.slice(0,remaining));remaining-=Math.min(content.length,remaining);}
    }catch{warnings.push('Could not read '+file.name+'.');}
  }
  return {source:parts.join('\n\n'),warnings};
}
async function startStudioAnalysis(){
  const run=++processingRun;
  studioProcessing=true;waitingForReview=true;studioResultReady=false;processingIndex=0;paintStudioWait();
  const advance=async index=>{processingIndex=index;paintStudioWait();await processingPause();return run===processingRun;};
  try{
    const collected=await collectStudioSource();
    if(run!==processingRun||!await advance(1))return;
    let brief=buildLocalDraft(collected.source);
    brief.validation_warnings.push(...collected.warnings);
    if(!await advance(2))return;
    if(state.api){
      const form=new FormData();form.set('original_request',state.text);
      if(state.context.trim())form.set('project_context',state.context.trim());
      state.files.forEach(file=>form.append('files',file,file.name));
      try{
        // Adaptive Intelligence Router: choose cheapest reliable model tier BEFORE calling models
        const routeRes=await post('/api/ai/route-intent',{
          text:state.text,
          has_attachments:state.files.length>0,
          has_active_brief:Boolean(state.brief),
          task_hint:'extract',
          execute_decision_if_selected:true,
        }).catch(()=>({route:'decision_then_llm',use_decision_model:true,use_llm_model:true,reason:'Default dual-model pipeline.',estimated_usage:'Decision Gate + LLM'}));
        state.routeDecision=routeRes;

        if(routeRes.route==='deterministic'){
          studioMessages.push({role:'assistant',text:`[Smart Router · Local Rules · 0 AI calls] ${routeRes.reason}`});
        }else if(routeRes.route==='decision_only'){
          state.gate=routeRes.decision_2_signals?{verdict:'clarify',decision_2_signals:routeRes.decision_2_signals}:null;
          const sig=routeRes.decision_2_signals;
          const summary=sig
            ?`Vague risk: ${Math.round((sig.p_vague_adjectives||0)*100)}% · Budget stated: ${Math.round((sig.p_clear_budget||0)*100)}% · Deadline stated: ${Math.round((sig.p_hard_deadline||0)*100)}% · Prompt injection: ${Math.round((sig.p_prompt_injection||0)*100)}%`
            :'Decision model triage completed (zero LLM output tokens).';
          studioProcessing=false;studioResultReady=Boolean(state.brief);waitingForReview=false;
          studioMessages.push({role:'assistant',text:`[Smart Router · Decision Model Only · 0 LLM output tokens]\n${routeRes.reason}\n${summary}`});
          paintStudioMessages();paintStudioWait();
          return;
        }

        // Call Decision API separately ONLY when router chose dual-model; skip on llm_only to save tokens & latency
        const [result,gate]=await Promise.all([
          api('/api/extract',{method:'POST',body:form,signal:AbortSignal.timeout(30000)}),
          routeRes.use_decision_model && state.text.trim().length>=2
            ? post('/api/ai/decision',{original_request:state.text}).catch(()=>null)
            : Promise.resolve(null),
        ]);
        if(!result.decision_gate||!Array.isArray(result.confirmed_items))throw new Error('Unexpected response');
        const hasBinaryFiles=state.files.some(f=>!/\.(txt|md|csv|json)$/i.test(f.name));
        brief={...result,original_request:hasBinaryFiles?(result.original_request||collected.source):collected.source,
          confirmed_items:result.confirmed_items.map(item=>({...item,human_approved:false}))};
        state.gate=gate;
      }catch(err){
        brief.validation_warnings.push('Live API unavailable ('+(err?.message||'network error')+'). Showing offline fallback draft.');
      }
      if(run!==processingRun)return;
    }
    if(!await advance(3))return;
    if(run!==processingRun)return;
    state.brief=brief;state.demo=false;resetResults();
    if(window.briefreadPersistence)window.briefreadPersistence.autoSaveBrief(brief,false);
    log('Analyzed & saved brief '+brief.request_id);
    studioProcessing=false;studioResultReady=true;waitingForReview=false;
    const rBadge=state.routeDecision?` [Smart Router: ${state.routeDecision.estimated_usage||state.routeDecision.route}]`:'';
    studioMessages.push({role:'assistant',text:'Your draft is ready. '+brief.confirmed_items.length+' requirement(s) and '+(brief.missing_decisions||[]).length+' open decision(s) ready in the preview.'+rBadge+(brief.provider_metadata?.provider==='local'?' (Offline fallback draft)':'')});
    paintStudioMessages();paintStudioWait();
    sendToStudio('loadDraft',{brief,text:state.text,context:state.context,files:state.files});
  }catch{
    if(run!==processingRun)return;
    studioProcessing=false;waitingForReview=true;paintStudioWait();
    studioMessages.push({role:'assistant',text:'The draft could not be prepared. Your request is still available in the editor.'});paintStudioMessages();
  }
}
function showStudioPage(page){
  if(studioProcessing){processingRun++;studioProcessing=false;}
  waitingForReview=false;paintStudioWait();sendToStudio('navigate',page);
  if($('splitPath'))$('splitPath').textContent='/'+page;
}
function briefChatAnswer(text,brief){
  const q=text.toLowerCase().trim();
  if(/^(help|what can you do)[?.!]*$/.test(q))return 'I can summarize your real analyzed brief, list missing decisions, questions, risks, exclusions, Option A vs B release trade-offs, and open Delivery or Client Plugin tools.';
  const kind=/^(summarize|summary|brief summary)/.test(q)?'summary':
    /^(what is missing|what's missing|missing items|open decisions)/.test(q)?'missing':
    /^(what questions|client questions|suggest questions)/.test(q)?'questions':
    /^(what risks|show risks|list risks)/.test(q)?'risks':
    /^(what is excluded|exclusions|not included)/.test(q)?'exclusions':
    /^(option a|options|option a vs b|lean)/.test(q)?'options':null;
  if(!kind)return null;
  if(!brief)return 'There is no analyzed brief yet. Paste a client request to analyze it with the live API.';
  if(kind==='exclusions'){
    const list=typeof getEffectiveExclusions==='function'?getEffectiveExclusions(brief).filter(x=>!x.dismissed):[];
    return list.length?list.map(x=>'• NOT INCLUDED: '+x.item).join('\n'):'No exclusions recorded.';
  }
  if(kind==='options'){
    const opts=typeof buildLocalSolutionOptions==='function'?buildLocalSolutionOptions(brief):[];
    return opts.length?opts.map(o=>'• '+o.label+': '+o.summary).join('\n'):'Run Task Plan to compare Option A vs Option B.';
  }
  const items=kind==='summary'?(brief.confirmed_items||[]).map(x=>x.detail):
    kind==='missing'?(brief.missing_decisions||[]).map(x=>x.field+': '+(x.resolved_value||x.why_it_matters||'To be confirmed')):
    kind==='questions'?(brief.client_questions||[]).map(x=>x.question):
    (brief.risk_alerts||[]).map(x=>x.title+': '+x.reason);
  const clean=items.filter(Boolean).slice(0,6);
  return clean.length?clean.map(x=>'• '+x).join('\n'):'No items are recorded for that section of the active brief.';
}
function sendStudioMessage(text){
  text=text.trim();if(!text)return;
  const q=text.toLowerCase();
  const currentBrief=state.brief&&(!state.text.trim()||!state.brief.original_request||state.brief.original_request.trim().startsWith(state.text.trim()))?state.brief:null;
  if(window.briefreadChatAgent){
    studioMessages.push({role:'user',text});paintStudioMessages();
    void window.briefreadChatAgent.handleChatMessage(text).then(async handled=>{
      if(handled)return;
      const answer=briefChatAnswer(text,currentBrief);
      if(answer){studioMessages.push({role:'assistant',text:answer+' [Smart Router: 0 AI calls]'});paintStudioMessages();return;}
      // Adaptive triage: if user asks a risk/readiness question, run Decision Model ONLY (0 LLM tokens!)
      if(state.api && /\b(is this|check if|ready to quote|too vague|scope creep|risky|safe|injection|audit)\b/i.test(text)){
        try{
          const triage=await post('/api/ai/route-intent',{text,has_active_brief:Boolean(currentBrief),task_hint:'triage',execute_decision_if_selected:true});
          const sig=triage?.decision_2_signals;
          if(sig){
            studioMessages.push({role:'assistant',text:`[Smart Router · Decision Model Only · 0 LLM output tokens]\nVague risk: ${Math.round((sig.p_vague_adjectives||0)*100)}% · Budget stated: ${Math.round((sig.p_clear_budget||0)*100)}% · Deadline stated: ${Math.round((sig.p_hard_deadline||0)*100)}% · Deliverables: ${Math.round((sig.p_deliverables||0)*100)}% · Prompt injection: ${Math.round((sig.p_prompt_injection||0)*100)}%`});
            paintStudioMessages();return;
          }
        }catch{}
      }
      if(q.endsWith('?')&&!/^open /.test(q)){
        studioMessages.push({role:'assistant',text:'I can edit your brief/plan (e.g. "Set budget to $4,500", "Add exclusion: paid fonts", "Switch to Option A"), fetch imported client messages, or answer questions about the brief.'});
        paintStudioMessages();return;
      }
      const commands=[['open sample','sample'],['review evidence','evidence'],['check decisions','decision'],['client questions','questions'],['plan delivery','tasks'],['client plugins','plugins'],['permissions','permissions'],['cms','cms'],['export','exports']];
      const command=commands.find(([phrase])=>q===phrase||q==='open '+phrase);
      if(command){
        if(command[1]==='sample'){waitingForReview=false;paintStudioWait();sendToStudio('sample');}
        else showStudioPage(command[1]);
        studioMessages.push({role:'assistant',text:'Opening '+command[0]+' in the preview.'});
        paintStudioMessages();
      }else{
        state.text=text;state.files=[];startStudioAnalysis();
      }
    });
    return;
  }
  const answer=briefChatAnswer(text,currentBrief);
  if(answer){
    studioMessages.push({role:'user',text},{role:'assistant',text:answer});paintStudioMessages();return;
  }
  if(q.endsWith('?')&&!/^open /.test(q)){
    studioMessages.push({role:'user',text},{role:'assistant',text:'I can summarize the active brief, list missing items, risks and client questions, or open a workspace tool. Try “What is missing?”'});
    paintStudioMessages();return;
  }
  const commands=[['open sample','sample'],['review evidence','evidence'],['check decisions','decision'],['client questions','questions'],['plan delivery','tasks'],['client plugins','plugins'],['export','exports']];
  const command=commands.find(([phrase])=>q===phrase||q==='open '+phrase);
  if(command){
    studioMessages.push({role:'user',text});
    if(command[1]==='sample'){waitingForReview=false;paintStudioWait();sendToStudio('sample');}
    else showStudioPage(command[1]);
    studioMessages.push({role:'assistant',text:'Opening that tool in the preview.'});
  }else{
    if(state.text.trim()&&state.text!==text&&!confirm('Replace the current brief request with this message?'))return;
    state.text=text;state.files=[];
    studioMessages.push({role:'user',text});
    startStudioAnalysis();
  }
  paintStudioMessages();
}
function splitNotice(text){
  const el=$('splitToast');if(!el)return;el.textContent=text;el.hidden=false;
  clearTimeout(splitNotice.timer);splitNotice.timer=setTimeout(()=>el.hidden=true,3200);
}
document.addEventListener('click',async e=>{
  const tour=e.target.closest('[data-tour-index]');
  if(tour){
    const index=Number(tour.dataset.tourIndex);if(!landingTours[index])return;
    document.querySelectorAll('[data-tour-index]').forEach(b=>{
      const selected=Number(b.dataset.tourIndex)===index;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));
    });
    $('landingTourPanel').innerHTML=landingTourPanel(index);return;
  }
  const scroll=e.target.closest('[data-landing-scroll]');
  if(scroll){
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion');
    $('landingNav')?.classList.remove('menu-open');
    document.querySelector('.landing-menu')?.setAttribute('aria-expanded','false');
    const sections={benefits:'landingBenefits',workflow:'landingWorkflow',tour:'landingTour',features:'landingFeatures',freelance:'landingFreelance',uses:'landingUses',results:'landingResults'};
    $(sections[scroll.dataset.landingScroll])?.scrollIntoView({behavior:reduce?'auto':'smooth'});return;
  }
  const b=e.target.closest('[data-xnav],[data-xaction]');if(!b)return;
  if(b.dataset.xnav){go(b.dataset.xnav);return;}
  const a=b.dataset.xaction;
  if(a==='landing-menu'){
    const nav=$('landingNav'),open=nav.classList.toggle('menu-open');
    b.setAttribute('aria-expanded',String(open));
  }
  if(a==='login'){if(activeGoogleUser?.()||activeLocalProfileName()){setupDraft=localSetup();go('account');}else{setupDraft=null;go('signin');}}
  if(a==='ask')sendStudioMessage(b.dataset.query);
  if(a==='copyPrompt'){if(!state.brief){splitNotice('Analyze a brief first.');return;}await copy(buildProjectPromptText(state.brief));splitNotice('Project prompt copied.');}
  if(a==='copyQuestionnaire'){if(!state.brief){splitNotice('Analyze a brief first.');return;}await copy(buildQuestionnaireText(state.brief,'short_message'));splitNotice('Questionnaire copied.');}
  if(a==='copyReadme'){if(!state.brief){splitNotice('Analyze a brief first.');return;}await copy(agentReadme(state.brief));splitNotice('AI README copied.');}
  if(a==='downloadZip'){if(!state.brief){splitNotice('Analyze a brief first.');return;}download('briefread-project-handoff.zip',zip(handoffFiles(state.brief,false)));splitNotice('Project handoff ZIP downloaded.');}
  if(a==='plugins'){showStudioPage('plugins');}
  if(a==='preview')showStudioPage(studioResultReady?'overview':'new');
  if(a==='edit'||a==='remix')showStudioPage('new');
  if(a==='dashboard'||a==='saved'||a==='blueprint'||a==='settings'||a==='export')showStudioPage(a==='export'?'exports':a);
  if(a==='refresh'){$('splitFrame').src='?preview=1&reload='+Date.now()+'#new';}
  if(a==='device')$('splitFrameWrap').classList.toggle('mobile');
  if(a==='fullscreen'){try{if(document.fullscreenElement)await document.exitFullscreen();else await $('splitStage').requestFullscreen();}catch{splitNotice('Fullscreen is unavailable in this browser.');}}
  if(a==='attach')$('splitFile').click();
  if(a==='clear'){studioMessages.length=0;studioMessages.push({role:'assistant',text:'Chat cleared.'});paintStudioMessages();}
  if(a==='share'){try{await navigator.clipboard.writeText(location.origin+location.pathname+'#studio');splitNotice('Studio link copied. Brief data stays local.');}catch{splitNotice('Copy the studio address from your browser.');}}
});
document.addEventListener('submit',e=>{
  if(e.target.id==='splitForm'){e.preventDefault();const input=$('splitInput');const text=input.value;input.value='';sendStudioMessage(text);}
});
document.addEventListener('keydown',e=>{
  if(e.target.id==='splitInput'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('splitForm').requestSubmit();}
});
document.addEventListener('change',async e=>{
  if(e.target.id==='splitFile'&&e.target.files[0]){
    const file=e.target.files[0];e.target.value='';
    if(file.size>20000){splitNotice('Choose a text file under 20 KB.');return;}
    try{$('splitInput').value=(await file.text()).slice(0,20000);$('splitInput').focus();}catch{splitNotice('Could not read the file.');}
  }
  if(embeddedPreview&&previewReady)sendStudioSnapshot();
});
if(embeddedPreview){
  document.body.classList.add('is-preview');
  const mountPreviewSubnav=()=>{
    const bar=document.querySelector('.topbar');
    if(!bar||document.querySelector('.preview-subnav'))return;
    const nav=document.createElement('nav');
    nav.className='preview-subnav';
    nav.setAttribute('aria-label','Preview pages');
    const items=[['overview','Overview'],['evidence','Evidence'],['decision','Decisions'],['questions','Questions'],['tasks','Task Plan'],['dod','DoD'],['changes','Changes'],['blueprint','Blueprint'],['exports','Exports'],['plugins','Plugins'],['freelance','Freelance'],['permissions','Permissions'],['cms','CMS'],['settings','Settings']];
    nav.innerHTML=items.map(([id,label])=>`<button type="button" data-nav="${id}" class="${state.page===id?'active':''}">${label}</button>`).join('');
    bar.insertAdjacentElement('afterend',nav);
  };
  setTimeout(mountPreviewSubnav,0);
  window.addEventListener('hashchange',()=>{
    document.querySelectorAll('.preview-subnav button').forEach(b=>b.classList.toggle('active',b.dataset.nav===state.page));
  });
  window.addEventListener('message',e=>{
    if(e.source!==window.parent||e.origin!==location.origin||e.data?.type!=='briefread-studio-command')return;
    const {action,value}=e.data;
    if(action==='hydrate'&&value){
      state.brief=value.brief;state.text=value.text||'';state.context=value.context||'';state.files=value.files||[];state.demo=Boolean(value.demo);
      previewReady=true;if(value.page)go(value.page);else render();
    }
    if(action==='loadDraft'&&value){
      state.brief=value.brief;state.text=value.text||'';state.context=value.context||'';state.files=value.files||[];state.demo=false;resetResults();go('overview');
    }
    if(action==='navigate'&&pages[value]&&value!=='studio')go(value);
    if(action==='sample'&&(!state.brief||state.demo||confirm('Replace the active brief with the curated sample?')))preview();
  });
  document.addEventListener('input',()=>{if(previewReady)sendStudioSnapshot();});
}else{
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==$('splitFrame')?.contentWindow)return;
    if(e.data?.type==='briefread-studio-submit'){
      state.text=e.data.text||'';state.context=e.data.context||'';state.files=e.data.files||[];
      studioMessages.push({role:'user',text:state.text||'Review the attached files'});paintStudioMessages();startStudioAnalysis();return;
    }
    if(e.data?.type!=='briefread-studio-snapshot')return;
    state.brief=e.data.brief;state.text=e.data.text||'';state.context=e.data.context||'';state.files=e.data.files||[];state.demo=Boolean(e.data.demo);
    if($('splitPath'))$('splitPath').textContent=e.data.page==='new'?'/':'/'+e.data.page;
  });
}
if(!embeddedPreview&&!location.hash){
  state.page='welcome';history.replaceState({page:'welcome'},'', '#welcome');
}
applyWorkspacePreferences();
syncExperience(state.page);
