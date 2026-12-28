/* Split studio shown after submitting a brief. */
const embeddedPreview=new URLSearchParams(location.search).has('preview');
let studioMounted=false,waitingForReview=true,studioProcessing=false,studioResultReady=false,processingRun=0,processingIndex=0;
let landingObserver=null,landingScrollHandler=null;
let tipIndex=0,tipTimer=null,msgSeq=0;
const tipAddedToInput=new Set();
const studioMessages=[];
const STUDIO_CHAT_SESSION_KEY='briefread.studio.chat.v1';
const STUDIO_SLASH_COMMANDS=[
  {cmd:'/auto ',insert:'/auto ',desc:'Auto-select best skill, scale, tools & model'},
  {cmd:'/study ',insert:'Study https://',desc:'Study any website URL & plan how to build one like it'},
  {cmd:'/blueprint ',insert:'Study a software/app blueprint for ',desc:'Plan website, desktop software, mobile app, API, or game'},
  {cmd:'/task ',insert:'Add task to backlog: ',desc:'Save task in Backlog, To Do, In Progress, In Review, or Done'},
  {cmd:'/calendar ',insert:'Add Google Calendar event: Scope Review on ',desc:'Schedule an event in Google Calendar or download .ics'},
  {cmd:'/client ',insert:'Draft a friendly WhatsApp message for the client confirming open decisions and scope',desc:'Write an editable client message in Clients'},
  {cmd:'/optimize',insert:'Check all my tabs (Preview, Tasks, Docs, Code / ZIP) and optimize the Project Prompt',desc:'Cross-check tabs and optimize prompt output'},
  {cmd:'/plan ',insert:'Build a pre-start project plan for ',desc:'Open Pre-Start Plan inside Preview'},
  {cmd:'/which ai',insert:'Which AI is best for each stage of this project?',desc:'Compare best AI tools per task'},
  {cmd:'/search ',insert:'Search web for ',desc:'Browse live sanitized web results'},
  {cmd:'/mode lite',insert:'/lite ',desc:'Switch chat to Lite (fast Groq) mode'},
  {cmd:'/mode think',insert:'/think ',desc:'Switch chat to Think (balanced) mode'},
  {cmd:'/mode deep',insert:'/deep ',desc:'Switch chat to Deep (research + full planner) mode'},
  {cmd:'/tab planner',insert:'Open Planner tab',desc:'Open Pre-Start Plan inside Preview'},
  {cmd:'/approve E1',insert:'Approve E1',desc:'Approve requirement in Review Board'},
  {cmd:'/approve all',insert:'Approve all verified requirements',desc:'Approve every source-verified item'},
  {cmd:'/reject E1',insert:'Reject E1',desc:'Flag E1 for clarification'},
  {cmd:'/rename ',insert:'Rename project to ',desc:'Rename the active brief'},
  {cmd:'/budget ',insert:'Set budget to ',desc:'Update budget decision'},
  {cmd:'/deadline ',insert:'Set deadline to ',desc:'Update target launch date'},
  {cmd:'/exclude ',insert:'Add exclusion: ',desc:'Exclude an out-of-scope item'},
  {cmd:'/question ',insert:'Add question: ',desc:'Add a client question'},
  {cmd:'/tab preview',insert:'Open Preview tab',desc:'Review brief, evidence & requirements'},
  {cmd:'/tab docs',insert:'Open Docs tab',desc:'Questionnaire, Project Prompt & AI README'},
  {cmd:'/tab prompt',insert:'Open Prompt tab',desc:'View or copy AI build prompt'},
  {cmd:'/tab questionnaire',insert:'Open Questionnaire tab',desc:'Inspect short/standard/detailed Q&A'},
  {cmd:'/tab readme',insert:'Open AI README tab',desc:'View or edit README.md'},
  {cmd:'/tab code',insert:'Open Code / ZIP tab',desc:'Inspect files or download ZIP'},
  {cmd:'/edit on',insert:'Enable edit mode',desc:'Turn on inline Preview editor'},
  {cmd:'/tasks',insert:'Open Tasks',desc:'Jump to Kanban task board'},
  {cmd:'/calendar',insert:'Schedule a calendar event for Scope Review',desc:'Open calendar event draft'},
  {cmd:'/draft whatsapp',insert:'Draft a WhatsApp message to client',desc:'Prepare editable client reply'},
  {cmd:'/theme obsidian',insert:'Switch theme to Obsidian',desc:'Toggle dark/light workspace theme'},
  {cmd:'/fetch',insert:'Fetch client messages',desc:'Check permission-gated Client Inbox'},
];
let studioChatMode=(()=>{try{const m=localStorage.getItem('briefread.chat.mode');return ['auto','lite','think','deep'].includes(m)?m:'auto';}catch{return 'auto';}})();
let studioWebBrowse=(()=>{try{return localStorage.getItem('briefread.chat.web')==='1';}catch{return false;}})();
const STUDIO_MODE_META={
  auto:{label:'Auto',hint:'Picks the best depth automatically'},
  lite:{label:'Lite',hint:'Quick replies & small edits'},
  think:{label:'Think',hint:'Balanced planning & trade-offs'},
  deep:{label:'Deep',hint:'Full project plan & website study'},
};
function setStudioChatMode(mode){
  if(!['auto','lite','think','deep'].includes(mode))return;
  studioChatMode=mode;
  try{localStorage.setItem('briefread.chat.mode',mode);}catch{}
  const trigger=$('splitModeTrigger');
  if(trigger){
    const lbl=STUDIO_MODE_META[mode]?.label||'Auto';
    trigger.innerHTML=`<span>${esc(lbl)}</span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
  }
  document.querySelectorAll('[data-chat-mode]').forEach(btn=>{
    const active=btn.dataset.chatMode===mode;
    btn.classList.toggle('active',active);
    btn.setAttribute('aria-checked',String(active));
  });
  const menu=$('splitModeMenu');
  if(menu)menu.hidden=true;
  const tBtn=$('splitModeTrigger');
  if(tBtn)tBtn.setAttribute('aria-expanded','false');
}
window.briefreadChatMode={get:()=>studioChatMode,set:setStudioChatMode,web:()=>studioWebBrowse};
let slashActiveIndex=0;
function currentChatSessionId(){
  return state.brief?.request_id||'session_default';
}
function persistStudioChat(){
  try{
    const id=currentChatSessionId();
    const raw=JSON.parse(sessionStorage.getItem(STUDIO_CHAT_SESSION_KEY)||'{}');
    const clean=studioMessages.slice(-40).map(m=>({
      id:m.id,role:m.role,kind:m.kind,text:m.fullText||m.text||'',fullText:m.fullText||m.text||'',
      meta:m.meta||'',checklist:m.checklist||null,sources:m.sources||null,followUps:m.followUps||null,
      actionId:m.actionId||null,actionData:m.actionData||null,feedback:m.feedback||null,
    }));
    raw[id]=clean;
    sessionStorage.setItem(STUDIO_CHAT_SESSION_KEY,JSON.stringify(raw));
  }catch{}
}
function restoreStudioChat(){
  try{
    const raw=JSON.parse(sessionStorage.getItem(STUDIO_CHAT_SESSION_KEY)||'{}');
    const saved=raw[currentChatSessionId()];
    if(Array.isArray(saved)&&saved.length){
      studioMessages.length=0;
      saved.forEach(m=>studioMessages.push({...m,streaming:false}));
      return true;
    }
  }catch{}
  return false;
}
function buildStudioWelcome(b){
  if(!b)return 'Hey there! Paste a client message or rough project notes in any language and I will organize them into a source-linked brief. You can also ask me to open any workspace tab or use `/` commands.';
  const titleText=typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(b):'your project';
  const reqs=active(b.confirmed_items);
  const approved=reqs.filter(x=>x.human_approved&&!x.human_rejected).length;
  const openDec=active(b.missing_decisions).filter(m=>!(m.resolved_value||'').trim()).length;
  return `I have **${titleText}** open (${reqs.length} requirement${reqs.length===1?'':'s'}, ${approved} approved, ${openDec} open decision${openDec===1?'':'s'}). Ask me anything in any language — I'll reply in the same language, update **Preview**, switch between **Tasks**, **Docs** (`+'`Questionnaire`, `Project Prompt`, `AI README`'+`), and **Code / ZIP**, or add Tasks directly.`;
}
const STUDIO_SVGS={
  spark:'<svg class="studio-svg-spark" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="brSparkG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#60a5fa"/><stop offset="50%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#34d399"/></linearGradient></defs><path fill="url(#brSparkG)" d="M12 2c1.1 5.2 3.4 7.5 8.6 8.6-5.2 1.1-7.5 3.4-8.6 8.6-1.1-5.2-3.4-7.5-8.6-8.6C8.6 9.5 10.9 7.2 12 2z"/></svg>',
  arrowLeft:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m6 6-6-6 6-6"/></svg>',
  arrowRight:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  arrowUp:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>',
  check:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
  eye:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/></svg>',
  maximize:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3"/></svg>',
  thumbUp:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v11M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>',
  thumbDown:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V3M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg>'
};
const studioTips=[
  {
    id:'evidence',
    title:'Zero-assumption evidence',
    desc:'Every confirmed requirement links to an exact verbatim quote from the client request so nothing is invented.',
    tone:'emerald',
    ico:'<path d="M9 12l2 2 4-4"/><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'
  },
  {
    id:'router',
    title:'Adaptive Smart Router',
    desc:'Edits run locally with zero AI calls, triage uses the Decision Model only, and complex briefs run dual-model.',
    tone:'sky',
    ico:'<path d="M3 12h4l3-7 4 14 3-7h4"/>'
  },
  {
    id:'decision',
    title:'Decision Gate v2.0',
    desc:'Deterministic checks flag vague wording, unstated budgets, missing deadlines, and scope risks early.',
    tone:'amber',
    ico:'<path d="M12 9v4m0 4h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>'
  },
  {
    id:'options',
    title:'Option A vs Option B',
    desc:'Compare a lean first release with full scope, then capture the next actions and acceptance checks.',
    tone:'indigo',
    ico:'<rect x="3" y="4" width="8" height="16" rx="2"/><rect x="13" y="4" width="8" height="10" rx="2"/>'
  },
  {
    id:'inbox',
    title:'Permission-gated replies',
    desc:'Draft WhatsApp or email follow-ups in Clients and verify each answer against exact quotes before applying.',
    tone:'rose',
    ico:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
  },
  {
    id:'blueprint',
    title:'Tailored IDE Blueprint',
    desc:'Export clean specs, PRD, architecture docs, and AI README matched strictly to the project discipline.',
    tone:'violet',
    ico:'<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>'
  }
];
function buildDynamicChecklist(rawText,files=[],routeTier='auto'){
  const text=String(rawText||'').trim();
  const lower=text.toLowerCase();
  const wordCount=text?text.split(/\s+/).length:0;
  if(!files.length&&/^(hi|hello|hey|yo|sup|help|what can you do)[!.?\s]*$/i.test(text)){
    return [];
  }
  if(routeTier==='deterministic'){
    return [];
  }
  if(routeTier==='decision_only'){
    return [
      {label:'Measure scope clarity on incoming wording',status:'pending'},
      {label:/ignore previous|system prompt/i.test(lower)?'Audit request boundaries & safety':'Check timeline, budget & deliverable gaps',status:'pending'},
    ];
  }
  const steps=[];
  if(files.length){
    const names=files.slice(0,2).map(f=>f.name).join(', ')+(files.length>2?` +${files.length-2}`:'');
    steps.push({label:`Read uploaded sources (${names})`,status:'pending'});
  }
  if(/[^\x00-\x7F]/.test(text)){
    steps.push({label:'Detect source language & preserve verbatim phrasing',status:'pending'});
  }else if(wordCount>0){
    steps.push({label:`Parse ${wordCount}-word client message into clauses`,status:'pending'});
  }
  if(/\b(e-?commerce|store|shop|checkout|cart|payment|orders?)\b/.test(lower)){
    steps.push({label:'Verify product catalog, ordering & checkout scope',status:'pending'});
  }else if(/\b(video|reel|reels|promo|trailer|edit|youtube|footage|audio|voice)\b/.test(lower)){
    steps.push({label:'Inventory video formats, raw footage & revision scope',status:'pending'});
  }else if(/\b(mobile|ios|android|app|flutter|react native)\b/.test(lower)){
    steps.push({label:'Audit mobile platforms, core flows & offline requirements',status:'pending'});
  }else if(/\b(logo|brand|branding|poster|thumbnail|figma|ui|ux|design)\b/.test(lower)){
    steps.push({label:'Extract visual deliverables, dimensions & asset ownership',status:'pending'});
  }else if(/\b(website|web\s*site|landing|page|pages|dashboard|saas|portal|api)\b/.test(lower)){
    steps.push({label:'Map requested pages, navigation & platform constraints',status:'pending'});
  }else{
    steps.push({label:'Extract core deliverables with verbatim quotes',status:'pending'});
  }
  const vagueHits=(lower.match(/\b(soon|asap|urgent|urgently|modern|premium|clean|simple|professional|engaging|fast|quickly|cheap|few|some|maybe|later|around|if possible)\b/g)||[])
    .filter((v,i,a)=>a.indexOf(v)===i).slice(0,3);
  if(vagueHits.length&&routeTier!=='llm_only'){
    steps.push({label:`Flag ambiguous wording (${vagueHits.join(', ')}) for clarification`,status:'pending'});
  }
  if(!/budget|cost|price|₹|\$|usd|inr|k\b/.test(lower)||/around|approx|maybe|budget/i.test(lower)){
    steps.push({label:'Separate unstated budget, deadline & copy-ownership decisions',status:'pending'});
  }
  steps.push({label:'Generate Definition of Done, Scope Options & Kanban tasks',status:'pending'});
  steps.push({label:'Sync Questionnaire, Project Prompt & downloadable handoff files',status:'pending'});
  return steps;
}
function buildConversationalWorkChecklist(text,currentBrief,opts={}){
  const lower=String(text||'').toLowerCase();
  const steps=[];
  const {refUrlClean,webSearchIntent,wantWeb,activeMode,hasStudyOrAdvisorIntent}=opts;
  if(currentBrief){
    const titleText=typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(currentBrief):'active project';
    steps.push({label:`Inspect brief context (${titleText})`,status:'running'});
  }else{
    steps.push({label:'Detect intent & source language',status:'running'});
  }
  if(refUrlClean){
    const host=refUrlClean.replace(/^https?:\/\//,'').split('/')[0];
    steps.push({label:`Inspect structure & stack patterns from ${host}`,status:'pending'});
  }else if(webSearchIntent||wantWeb){
    steps.push({label:webSearchIntent?`Search web sources for "${webSearchIntent[1].slice(0,42)}"`:'Verify technical options against public sources',status:'pending'});
  }else if(hasStudyOrAdvisorIntent){
    steps.push({label:'Evaluate architecture, stack & recommended AI tools',status:'pending'});
  }
  if(/\b(task|kanban|backlog|todo|to-?do|in progress|calendar|schedule|meeting)\b/i.test(lower)){
    steps.push({label:'Prepare Kanban task / calendar updates',status:'pending'});
  }
  if(/\b(question|questionnaire|client|whatsapp|email|reply|message|copy|missing|decision)\b/i.test(lower)){
    steps.push({label:'Cross-check open decisions & client follow-up wording',status:'pending'});
  }
  if(/\b(prompt|readme|code|zip|optimi|brief|doc|preview)\b/i.test(lower)){
    steps.push({label:'Audit Preview, Docs & downloadable project files for gaps',status:'pending'});
  }
  steps.push({label:`Prepare ${STUDIO_MODE_META[activeMode]?.label||activeMode} reply in matching language`,status:'pending'});
  return steps;
}
function formatElapsed(ms){
  const sec=Math.max(0.1,(ms||100)/1000);
  return sec<1?`${sec.toFixed(1)}s`:`${Math.round(sec)}s`;
}
function friendlyProviderLabel(provider,model){
  const providerId=String(provider||'').trim().toLowerCase();
  const modelId=String(model||'').trim();
  if(!modelId){
    if(providerId==='gemini')return 'Gemini';
    if(providerId==='groq')return 'Groq';
    if(providerId==='openrouter')return 'OpenRouter';
    return providerId?providerId.replace(/[_-]+/g,' ').replace(/\b\w/g,s=>s.toUpperCase()):'AI review';
  }
  const shortModel=modelId.split('/').pop().replace(/[_-]+/g,' ').trim();
  let readable=shortModel;
  if(/^gpt\s/i.test(readable))readable=readable.replace(/^gpt\s/i,'GPT ');
  else if(/^claude\s/i.test(readable))readable=readable.replace(/^claude\s/i,'Claude ');
  else if(/^gemini\s/i.test(readable))readable=readable.replace(/^gemini\s/i,'Gemini ');
  else readable=readable.replace(/^([a-z])/i,(_,letter)=>letter.toUpperCase());
  const source=providerId==='openrouter'?(/\bgpt\b/i.test(readable)?'OpenAI · OpenRouter':/claude/i.test(readable)?'Anthropic · OpenRouter':'OpenRouter'):providerId==='groq'?'Groq':providerId==='gemini'?'Google':'AI service';
  return `${readable.slice(0,56)} · ${source}`;
}
function tierLabel(route){
  if(route==='deterministic')return 'Local Rules · 0 AI calls';
  if(route==='decision_only')return 'Decision Model Only';
  if(route==='llm_only')return 'LLM Fast Path';
  if(route==='decision_then_llm')return 'Decision + LLM';
  return 'Smart Router';
}
function stopTipTimer(){
  if(tipTimer){clearInterval(tipTimer);tipTimer=null;}
}
function startTipTimer(){
  // Manual carousel navigation only — prevents continuous DOM re-render & scroll resets.
  stopTipTimer();
}
function stepStudioTip(delta){
  tipIndex=(tipIndex+delta+studioTips.length)%studioTips.length;
  updateWaitTipsOnly();
}
function gotoStudioTip(idx){
  tipIndex=((Number(idx)||0)%studioTips.length+studioTips.length)%studioTips.length;
  updateWaitTipsOnly();
}
function renderTipsCarouselInner(){
  const n=studioTips.length;
  const prevIdx=(tipIndex-1+n)%n;
  const nextIdx=(tipIndex+1)%n;
  const cardHtml=(t,role,idx)=>`<button type="button" class="wk-tip-card is-${role} tone-${t.tone}" data-tip-goto="${idx}" aria-label="${esc(t.title)}">
    <span class="wk-tip-glow tone-${t.tone}" aria-hidden="true">
      <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="url(#wkGrad-${t.id})" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <defs><linearGradient id="wkGrad-${t.id}" x1="2" y1="2" x2="22" y2="22"><stop offset="0%" stop-color="#60a5fa"/><stop offset="50%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#34d399"/></linearGradient></defs>
        ${t.ico}
      </svg>
    </span>
    <strong>${esc(t.title)}</strong>
    <small>${esc(t.desc)}</small>
  </button>`;
  return `<div class="wk-tips-stage">
    <div class="wk-tips-track">
      ${cardHtml(studioTips[prevIdx],'side',prevIdx)}
      ${cardHtml(studioTips[tipIndex],'current',tipIndex)}
      ${cardHtml(studioTips[nextIdx],'side',nextIdx)}
    </div>
    <button type="button" class="wk-tip-arrow is-prev" data-tip-step="-1" aria-label="Previous tip"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
    <button type="button" class="wk-tip-arrow is-next" data-tip-step="1" aria-label="Next tip"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
  </div>`;
}
function updateWaitTipsOnly(){
  const host=document.getElementById('wkTipsHost');
  if(!host)return;
  host.innerHTML=renderTipsCarouselInner();
}
function reduceMotionOn(){
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion');
}
function pushAssistantReply(text,opts={}){
  const msg={
    id:'m'+(++msgSeq),
    role:'assistant',
    kind:opts.kind||'analysis',
    text:opts.stream===false||reduceMotionOn()?text:'',
    fullText:text,
    meta:opts.meta||'',
    checklist:opts.checklist||null,
    actionId:opts.actionId||null,
    permPrompt:opts.permPrompt||null,
    retryText:opts.retryText||'',
    streaming:opts.stream!==false&&!reduceMotionOn(),
    feedback:null
  };
  studioMessages.push(msg);
  paintStudioMessages();
  if(msg.streaming)streamMessageText(msg,text);
  return msg;
}
function streamMessageText(msg,fullText){
  const target=String(fullText||'');
  msg.fullText=target;
  if(reduceMotionOn()||!target){
    msg.text=target;msg.streaming=false;paintStudioMessages();return;
  }
  const tokens=target.split(/(\s+)/);
  let i=0;
  msg.streaming=true;
  msg.text='';
  clearInterval(msg._streamTimer);
  const step=Math.max(1,Math.ceil(tokens.length/42));
  msg._streamTimer=setInterval(()=>{
    if(!studioMounted){clearInterval(msg._streamTimer);return;}
    i=Math.min(tokens.length,i+step);
    msg.text=tokens.slice(0,i).join('');
    const node=document.querySelector(`[data-msg-id="${msg.id}"] .chat-body`);
    const log=$('splitMessages');
    if(node){
      node.textContent=msg.text;
      if(i<tokens.length)node.insertAdjacentHTML('beforeend','<span class="chat-caret" aria-hidden="true"></span>');
      if(log)log.scrollTop=log.scrollHeight;
    }else{
      paintStudioMessages();
    }
    if(i>=tokens.length){
      clearInterval(msg._streamTimer);
      msg.streaming=false;
      paintStudioMessages();
    }
  },28);
}
const landingUseCases=[
  {name:'Websites',title:'Scope a website project',text:'Capture pages, features, content responsibilities and launch expectations in one brief.',output:'Example output · Product browsing, contact flow and mobile requirements'},
  {name:'Campaigns',title:'Prepare a campaign brief',text:'Clarify the audience, creative assets, formats and delivery dates before production begins.',output:'Example output · Video versions, source footage and delivery questions'},
  {name:'Mobile apps',title:'Define an app’s first release',text:'Separate confirmed features from future ideas and identify decisions the client still needs to make.',output:'Example output · Discovery, comparison and contact flows'}
];
const landingTours=[
  {file:'briefread-overview',name:'Product overview',description:'See how BriefReady connects a client request to evidence, open decisions and a project brief.',transcript:'Start with the client’s original request. Review source quotes and open decisions. Finish by checking the evidence, questions and handoff tasks.'},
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
function landingScreen(){return renderBriefReadyStory();}
function stopLandingMotion(){
  stopStoryEffects();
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
  if(page.classList.contains('br-story')){startStoryEffects(root,page);return;}
  window.briefreadTheme?.initReveals?.(root);
  if(window.__brSimTimer)clearInterval(window.__brSimTimer);
  if(!reduce){
    let simIdx=0;
    window.__brSimTimer=setInterval(()=>{
      const steps=document.querySelectorAll('#simSteps .sim-step');
      if(!steps.length)return;
      simIdx=(simIdx+1)%steps.length;
      steps.forEach((el,i)=>el.classList.toggle('active',i===simIdx));
    },2600);
  }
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
let studioQuotedLine=null;
function setStudioQuotedLine(line,refId=''){
  const clean=String(line||'').trim().slice(0,1500);
  if(!clean)return;
  studioQuotedLine={text:clean,refId:String(refId||'')};
  renderStudioQuotePill();
  const input=$('splitInput');
  if(input){
    input.placeholder=refId?`Ask AI about ${refId}…`:'Ask AI about the selected line…';
    input.focus();
  }
}
window.setStudioQuotedLine=setStudioQuotedLine;
function clearStudioQuotedLine(){
  studioQuotedLine=null;
  renderStudioQuotePill();
  const input=$('splitInput');
  if(input)input.placeholder='Ask anything, discuss a line, or paste a client request...';
}
function renderStudioQuotePill(){
  const host=$('splitQuotePill');
  if(!host)return;
  if(!studioQuotedLine){host.hidden=true;host.innerHTML='';return;}
  host.hidden=false;
  const label=studioQuotedLine.refId?`Asking about ${studioQuotedLine.refId}`:'Selected line';
  host.innerHTML=`<div class="chat-quote-pill"><div class="grow"><strong>${esc(label)}</strong><small>${esc(studioQuotedLine.text.slice(0,140))}${studioQuotedLine.text.length>140?'…':''}</small></div><button type="button" data-xaction="clearQuote" aria-label="Remove quoted line">×</button></div>`;
}
function buildChatBriefContext(b){
  if(!b)return undefined;
  const artComments=window.briefreadArtifacts?.getRecord?.(b)?.pinnedComments?.slice(0,8).map(c=>`[${c.elementId}] (${c.status}) ${c.comment}`)||[];
  const reqs=active(b.confirmed_items);
  const approvedCount=reqs.filter(x=>x.human_approved&&!x.human_rejected).length;
  const wsTaskCount=window.briefreadWorkspaceTasks?.list?.()?.length||0;
  return {
    title:String(typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(b):'').slice(0,160),
    project_type:String(b.decision_gate?.project_type||'').slice(0,60),
    active_tab:`${window.briefreadStudioPreview?.state?.tab||'preview'} (${approvedCount}/${reqs.length} requirements approved; ${wsTaskCount} workspace tasks)`,
    request_excerpt:String(b.original_request||'').slice(0,2500),
    requirements:reqs.slice(0,14).map(x=>String(`[${x.id}${x.human_approved?' approved':x.human_rejected?' rejected':' pending'}] ${x.detail}`).slice(0,400)),
    open_decisions:active(b.missing_decisions).filter(x=>!(x.resolved_value||'').trim()).slice(0,10).map(x=>String(`[${x.id}] ${x.field||'Open decision'}`).slice(0,300)),
    resolved_decisions:active(b.missing_decisions).filter(x=>(x.resolved_value||'').trim()).slice(0,10).map(x=>String(`[${x.id}] ${x.field}: ${x.resolved_value}`).slice(0,300)),
    unclear_terms:active(b.unclear_items).slice(0,10).map(x=>String(`${x.term}: ${x.reason}`).slice(0,240)),
    exclusions:typeof getEffectiveExclusions==='function'?getEffectiveExclusions(b).filter(x=>!x.dismissed).slice(0,8).map(x=>String(x.item||'').slice(0,300)):[],
    dod_summary:active(b.definition_of_done).slice(0,10).map(d=>String(`[${d.id} ${d.checked?'done':'open'}] ${d.text}`).slice(0,300)),
    ...(artComments.length?{pinned_comments:artComments}:{}),
  };
}
function renderChatMarkdown(raw){
  const text=String(raw||'');
  if(!text.trim())return '';
  const blocks=[];
  const withCodePlaceholders=text.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g,(_,lang,code)=>{
    const idx=blocks.length;
    blocks.push(`<pre class="chat-code"><code>${esc(code.replace(/\n$/,''))}</code></pre>`);
    return `@@CHATCODE_${idx}@@`;
  });
  const formatInline=s=>esc(s)
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,(_,label,href)=>{
      const safe=window.briefreadArtifacts?.sanitizeUrl?window.briefreadArtifacts.sanitizeUrl(href):href;
      return safe?`<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`:label;
    })
    .replace(/`([^`\n]+)`/g,'<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
  const lines=withCodePlaceholders.split('\n');
  const out=[];
  let inList=false;
  for(const line of lines){
    const trimmed=line.trim();
    const codeMatch=trimmed.match(/^@@CHATCODE_(\d+)@@$/);
    if(codeMatch){
      if(inList){out.push('</ul>');inList=false;}
      out.push(blocks[Number(codeMatch[1])]||'');
      continue;
    }
    const bulletMatch=trimmed.match(/^(?:[-*•]|\d+\.)\s+(.+)$/);
    if(bulletMatch){
      if(!inList){out.push('<ul class="chat-list">');inList=true;}
      out.push(`<li>${formatInline(bulletMatch[1])}</li>`);
      continue;
    }
    if(inList){out.push('</ul>');inList=false;}
    if(!trimmed)continue;
    if(trimmed.startsWith('### ')||trimmed.startsWith('## ')){
      out.push(`<strong class="chat-subhead">${formatInline(trimmed.replace(/^#{2,3}\s+/,''))}</strong>`);
    }else if(trimmed.startsWith('> ')){
      out.push(`<blockquote class="chat-quote">${formatInline(trimmed.slice(2))}</blockquote>`);
    }else{
      out.push(`<p>${formatInline(trimmed)}</p>`);
    }
  }
  if(inList)out.push('</ul>');
  return out.join('');
}
window.briefreadRenderChatMarkdown=renderChatMarkdown;
function studioShell(){
  const initialTitle=state.brief&&typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(state.brief):'New Session';
  let savedWidth=356;
  try{const w=Number(localStorage.getItem('briefread.ai_panel_width'));if(w>=300&&w<=480)savedWidth=w;}catch{}
  return `<div class="split-studio">
    <header class="split-header">
      <div class="split-header-left">
        <button class="split-back" data-xaction="back">${STUDIO_SVGS.arrowLeft} Back</button>
        <nav class="split-crumb" aria-label="Workspace breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><button type="button" class="split-title-btn" data-xaction="renameTitle" title="Click to rename brief"><strong id="spHeaderTitle">${esc(initialTitle)}</strong></button></nav>
      </div>
      <div class="split-header-actions"><button type="button" data-xaction="report">Report</button><button type="button" data-xaction="share">Share</button><button type="button" data-xaction="export">Export</button><button type="button" data-xaction="settings" aria-label="Settings">${icon('settings',16)}</button></div>
    </header>
    <div class="split-layout" id="splitLayout" style="--ai-panel-width:${savedWidth}px">
      <aside class="split-chat" id="splitChat" aria-label="Brief chat">
        <div class="split-chat-head"><img class="split-chat-logo" src="mark.svg" alt="" aria-hidden="true"><div class="split-chat-brand"><strong>Project chat</strong><small>Scope, evidence, and next steps</small></div><div class="split-chat-head-actions"><button type="button" data-xaction="clear" aria-label="Start a new chat" title="Start a new chat">${icon('plus',16)}</button><button type="button" data-xaction="toggleAiPanel" aria-label="Collapse chat panel" title="Collapse chat panel">${STUDIO_SVGS.arrowLeft}</button></div></div>
        <div class="split-messages" id="splitMessages" aria-live="polite"></div>
        <div class="split-compose">
          <div id="splitQuotePill" hidden></div>
          <div id="splitSlashMenu" class="chat-slash-menu" role="listbox" aria-label="Quick chat commands" hidden></div>
          <form id="splitForm">
            <textarea id="splitInput" aria-label="Message in project chat" placeholder="Ask naturally, run / commands, or paste a client request…" maxlength="20000" rows="2"></textarea>
            <div class="split-compose-actions">
              <div class="split-compose-group">
                <button type="button" class="chat-icon-btn" data-xaction="attach" aria-label="Attach text" title="Attach .txt or .md">${icon('plus',17)}</button>
                <input id="splitFile" type="file" accept=".txt,.md" hidden>
                <button type="button" id="splitWebToggle" class="chat-web-toggle ${studioWebBrowse?'active':''}" data-xaction="toggleWebBrowse" aria-pressed="${studioWebBrowse}" title="Toggle live web research during chat">${icon('globe',15)}<span>Web</span></button>
                <div class="chat-mode-dropdown">
                  <button type="button" id="splitModeTrigger" class="chat-mode-trigger" data-xaction="toggleModeMenu" aria-haspopup="menu" aria-expanded="false" aria-controls="splitModeMenu" title="Select response mode"><span>${esc(STUDIO_MODE_META[studioChatMode]?.label||'Auto')}</span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg></button>
                  <div id="splitModeMenu" class="chat-mode-menu" role="menu" aria-label="Choose response mode" hidden>
                    ${Object.entries(STUDIO_MODE_META).map(([id,meta])=>`<button type="button" class="chat-mode-option ${studioChatMode===id?'active':''}" role="menuitemradio" aria-checked="${studioChatMode===id}" data-chat-mode="${id}"><strong>${esc(meta.label)}</strong><small>${esc(meta.hint)}</small></button>`).join('')}
                  </div>
                </div>
              </div>
              <div class="split-compose-sendgroup">
                <button type="button" id="splitVoice" class="chat-icon-btn" aria-label="Voice input (auto-detects language)" aria-pressed="false" title="Voice input (auto-detects language)">${studioIcon('mic',17)}</button>
                <button class="split-send" type="submit" aria-label="Send message">${STUDIO_SVGS.arrowUp}</button>
              </div>
            </div>
          </form>
        </div>
      </aside>
      <div class="split-resizer" id="splitResizer" role="separator" aria-orientation="vertical" aria-label="Resize AI panel" tabindex="0"></div>
      <section class="split-preview" aria-label="Workspace preview">
        <div class="split-toolbar">
          <button type="button" class="split-ai-reopen" id="splitAiReopen" data-xaction="toggleAiPanel" aria-label="Show project chat">${icon('chat',16)}<span>Chat</span></button>
          <div class="split-tabs" role="tablist" aria-label="Brief views">
            <button type="button" class="selected" role="tab" aria-selected="true" data-sp-tab="preview">${STUDIO_SVGS.eye} Preview</button>
            <button type="button" class="split-quick-btn split-quick-btn--ai" role="tab" aria-selected="false" data-sp-tab="ai-tools">${studioIcon('spark',14)} AI Tools <span class="sp-tab-badge">12</span></button>
            <button type="button" class="split-quick-btn" role="tab" aria-selected="false" data-sp-tab="tasks">Tasks</button>
            <button type="button" class="split-quick-btn" role="tab" aria-selected="false" data-sp-tab="questionnaire">${icon('chat',14)} Questionnaire</button>
            <button type="button" class="split-quick-btn" role="tab" aria-selected="false" data-sp-tab="docs">${icon('file',14)} Docs</button>
            <button type="button" class="split-quick-btn split-quick-btn--primary" role="tab" aria-selected="false" data-sp-tab="code">${icon('code',14)} Code / ZIP</button>
          </div>
          <button type="button" class="split-edit" id="spEditToggle" data-xaction="edit">${icon('file',15)} Edit</button>
        </div>
        <div class="split-stage" id="splitStage">
          <div class="split-wait" id="splitWait"></div>
          <div class="sp-native-pane" id="spNativePane" hidden></div>
        </div>
      </section>
    </div>
    <dialog id="spShareDialog" class="sp-dialog"><div class="sp-dialog-head"><strong>Share brief snapshot</strong><button type="button" data-xaction="closeShare" aria-label="Close">Close</button></div><div id="spShareBody"></div></dialog>
    <dialog id="spReportDialog" class="sp-dialog"><div class="sp-dialog-head"><strong>Report an issue</strong><button type="button" data-xaction="closeReport" aria-label="Close">Close</button></div><div id="spReportBody"></div></dialog>
    <dialog id="spSyncDialog" class="sp-dialog sp-dialog-wide"><div class="sp-dialog-head"><strong>Review AI edit proposals</strong><button type="button" data-xaction="closeSync" aria-label="Close">Close</button></div><div id="spSyncBody"></div></dialog>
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
  const setup=setupPages.has(page);
  if(!active&&studioMounted)stopSpeechInput();
  root.hidden=!(active||setup);
  document.body.classList.toggle('studio-open',active||setup);
  document.querySelector('.app').inert=active||setup;
  stopLandingMotion();
  if(setup){stopTipTimer();if(studioMounted){processingRun++;studioProcessing=false;}studioMounted=false;root.innerHTML=entryScreen(page);root.scrollTop=0;return;}
  if(!active){stopTipTimer();if(studioMounted){stopSpeechInput();processingRun++;studioProcessing=false;}studioMounted=false;return;}
  if(studioMounted)return;
  studioMounted=true;root.innerHTML=studioShell();
  bindSpeechInput($('splitVoice'),$('splitInput'),message=>splitNotice(message));
  const composer=$('splitInput');
  const sendButton=$('splitForm')?.querySelector('.split-send');
  function refreshComposer(){
    composer.style.height='auto';
    composer.style.height=Math.min(180,Math.max(48,composer.scrollHeight))+'px';
    if(sendButton)sendButton.disabled=!composer.value.trim();
  }
  composer.addEventListener('input',refreshComposer);
  $('splitForm').addEventListener('reset',()=>setTimeout(refreshComposer,0));
  composer.refreshComposer=refreshComposer;refreshComposer();
  if(state.brief){waitingForReview=false;studioResultReady=true;}
  if(!studioMessages.length&&!restoreStudioChat()){
    studioMessages.push({
      id:'m'+(++msgSeq),
      role:'assistant',
      meta:'BriefReady Studio · Ready',
      text:buildStudioWelcome(state.brief),
      streaming:false,
      feedback:null
    });
  }
  bindSlashMenu();
  paintStudioMessages();paintStudioWait();
  if(window.briefreadStudioPreview&&!waitingForReview)window.briefreadStudioPreview.paint();
  if(waitingForReview)startTipTimer();
}
let previewReady=false;
function sendToStudio(action,value){
  if(action==='loadDraft'&&value?.brief){
    state.brief=value.brief;
    if(typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(value.brief);
    if(window.briefreadStudioPreview){window.briefreadStudioPreview.resetForNewBrief();window.briefreadStudioPreview.syncAutoTasks?.(state.brief);if(!waitingForReview)window.briefreadStudioPreview.paint();}
    return;
  }
  if(action==='navigate'&&value&&window.briefreadStudioPreview){
    const map={overview:'preview',blueprint:'code',exports:'code',plugins:'plugins',questions:'questionnaire'};
    window.briefreadStudioPreview.openTab(map[value]||'preview');
    return;
  }
  if(action==='sample'){
    state.brief=demoBrief();state.demo=true;state.text=state.brief.original_request;
    if(window.briefreadStudioPreview){window.briefreadStudioPreview.resetForNewBrief();window.briefreadStudioPreview.openTab('preview');}
  }
}
function sendStudioSnapshot(){
  window.parent.postMessage({type:'briefread-studio-snapshot',brief:state.brief,text:state.text,context:state.context,files:state.files,demo:state.demo,page:state.page},location.origin);
}
function paintStudioMessages(){
  const log=$('splitMessages');if(!log)return;
  const atBottom=log.scrollHeight-log.scrollTop-log.clientHeight<48;
  const previousScroll=log.scrollTop;
  const openChecks=new Set([...log.querySelectorAll('.split-message:has(.chat-checklist[open])')].map(el=>el.dataset.msgId));
  const pendingCount=window.briefreadChatAgent?.getPendingCount?.()||0;
  const batchBar=pendingCount>=2?`<div class="chat-batch-bar"><span><strong>${pendingCount}</strong> staged update(s) ready</span><button type="button" class="primary" style="padding:5px 12px;font-size:11px" data-chat-approve-all="1">Approve All (${pendingCount})</button></div>`:'';
  log.innerHTML=studioMessages.map((m,idx)=>{
    const mid=m.id||('legacy-'+idx);
    if(!m.id)m.id=mid;
    if(m.role==='user'){
      return `<div class="split-message user" data-msg-id="${esc(mid)}"><p>${esc(m.text)}</p></div>`;
    }
    let checklistHtml='';
    if(Array.isArray(m.checklist)&&m.checklist.length){
      const doneCount=m.checklist.filter(s=>s.status==='done').length;
      const allDone=doneCount===m.checklist.length;
      const headerTxt=allDone?(m.workedFor?`Worked for ${m.workedFor}`:`Completed ${doneCount} checks`):`Working on checklist (${doneCount}/${m.checklist.length})`;
      const clockSvg='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
      const chevSvg='<svg class="chat-check-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
      const circleCheckSvg='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>';
      const circlePendingSvg='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity="0.45"/></svg>';
      checklistHtml=`<details class="chat-checklist" ${allDone?'':'open'} aria-label="Work execution checklist">
        <summary class="chat-checklist-head"><span class="chat-check-clock">${clockSvg}</span><span class="chat-check-title">${esc(headerTxt)}</span>${chevSvg}</summary>
        <div class="chat-checklist-steps" role="list">
        ${m.checklist.map(step=>{
          const status=step.status||'pending';
          const mark=status==='done'?circleCheckSvg:status==='running'?'<span class="chat-spinner" aria-hidden="true"></span>':circlePendingSvg;
          const statusLabel=status==='done'?'Complete':status==='running'?'In progress':'Pending';
          return `<div class="chat-step ${esc(status)}" role="listitem"><span class="chat-step-mark" role="img" aria-label="${statusLabel}" title="${statusLabel}">${mark}</span><div class="chat-step-copy"><strong>${esc(step.label)}</strong>${step.detail?`<small>${esc(step.detail)}</small>`:''}</div></div>`;
        }).join('')}
        </div>
      </details>`;
    }
    let extra='';
    if(m.actionId){
      const stillPending=Boolean(window.briefreadChatAgent?.getPendingAction?.(m.actionId));
      extra=stillPending
        ?`<div class="chat-perm-card"><button type="button" class="approve" data-chat-approve="${esc(m.actionId)}">Approve & Apply</button><button type="button" data-chat-reject="${esc(m.actionId)}">Reject</button></div>`
        :'';
    }else if(m.permPrompt==='allow_client_fetch'){
      extra='<div class="chat-perm-card"><button type="button" class="approve" data-chat-grant-inbox="1">Allow & Fetch Inbox</button><button type="button" data-chat-deny-inbox="1">Deny</button></div>';
    }
    const kindLabel=m.kind==='error'?'Could not finish':m.kind==='applied'?'Applied change':m.kind==='proposal'?'Suggested change':m.kind==='note'?'Note':m.actionId?'Suggested change':m.permPrompt?'Permission needed':'Brief update';
    const metaHtml=`<div class="chat-meta-row"><span class="chat-kind-badge kind-${esc(m.actionId?'proposal':m.kind||'analysis')}">${esc(kindLabel)}</span>${m.meta?`<span class="chat-meta">${esc(m.meta)}</span>`:''}</div>`;
    const bodyHtml=m.text||m.streaming
      ?(m.streaming
        ?`<p class="chat-body">${esc(m.text)}<span class="chat-caret" aria-hidden="true"></span></p>`
        :`<div class="chat-body chat-md">${renderChatMarkdown(m.text)}</div>`)
      :'';
    const sourcesHtml=!m.streaming&&Array.isArray(m.sources)&&m.sources.length
      ?`<div class="chat-sources-strip">${m.sources.slice(0,4).map(s=>{
        const href=window.briefreadArtifacts?.sanitizeUrl?window.briefreadArtifacts.sanitizeUrl(s.url):s.url;
        return href?`<a class="chat-source-pill" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${icon('globe',12)} <span>${esc(s.title)}</span></a>`:'';
      }).join('')}</div>`
      :'';
    const followUpsHtml=!m.streaming&&Array.isArray(m.followUps)&&m.followUps.length
      ?`<div class="chat-followups">${m.followUps.slice(0,3).map(q=>`<button type="button" class="chat-followup-btn" data-chat-followup="${esc(q)}">${esc(q)}</button>`).join('')}</div>`
      :'';
    const retryHtml=m.retryText?`<div class="chat-perm-card"><button type="button" class="secondary" data-chat-retry="${esc(m.retryText)}">Retry</button></div>`:'';
    const feedbackHtml=!m.streaming&&m.kind!=='error'&&(m.text||m.actionId)?`<div class="chat-feedback"><button type="button" data-msg-copy="${esc(mid)}" aria-label="Copy response" title="Copy response">${icon('copy',13)}</button><button type="button" class="${m.feedback==='up'?'active':''}" data-msg-feedback="up" data-msg-target="${esc(mid)}" aria-label="Helpful" aria-pressed="${m.feedback==='up'}">${STUDIO_SVGS.thumbUp}</button><button type="button" class="${m.feedback==='down'?'active':''}" data-msg-feedback="down" data-msg-target="${esc(mid)}" aria-label="Needs improvement" aria-pressed="${m.feedback==='down'}">${STUDIO_SVGS.thumbDown}</button></div>`:'';
    return `<div class="split-message assistant ${m.kind==='error'?'is-error':''}" data-msg-id="${esc(mid)}">${metaHtml}${checklistHtml}${bodyHtml}${sourcesHtml}${followUpsHtml}${extra}${retryHtml}${feedbackHtml}</div>`;
  }).join('')+batchBar;
  log.querySelectorAll('.split-message').forEach(el=>{
    if(openChecks.has(el.dataset.msgId)){const details=el.querySelector('.chat-checklist');if(details)details.open=true;}
  });
  log.scrollTop=atBottom?log.scrollHeight:previousScroll;
  persistStudioChat();
}
function buildProjectKickoffData(){
  const raw=[state.brief?.custom_title||'',state.brief?.original_request||'',state.text||'',state.context||''].join(' ').trim();
  const ctx=window.briefreadPlanner?.detectWorkContext?window.briefreadPlanner.detectWorkContext(state.brief,raw):{kind:'general',label:'Custom Project Scope'};
  const tasks=window.briefreadWorkspaceTasks?.summaryByStatus?.()||{backlog:[],todo:[],in_progress:[],in_review:[],done:[]};
  const byKind={
    game:{
      kicker:'BROWSER & MULTIPLAYER GAME WORKSPACE',
      headline:'Plan netcode, loop speed & art before coding',
      sub:'Compare Phaser/Three.js engines, split solo vs multiplayer phases, and track tasks right from Backlog to Done.',
      cards:[
        {icon:'compass',title:'Lock game loop & room architecture',desc:'Separate local client physics/rendering from authoritative WebSocket rooms.',prompt:'Build a pre-start plan for a browser game including FPS targets, netcode, and Which AI tool to use per stage.'},
        {icon:'globe',title:'Study a live game or engine site',desc:'Paste any public site URL to inspect sections, assets, stack hints, and build checklist.',actionTab:'planner'},
        {icon:'check',title:'Compare AI stack for code & assets',desc:'Choose fast Groq coding loops vs visual sprite/SFX generation cleanly.',prompt:'Which AI tools are best for gameplay coding, shaders, HUD icons, and QA on this game?'},
      ],
    },
    video:{
      kicker:'VIDEO & CAMPAIGN PRODUCTION WORKSPACE',
      headline:'Align deliverables, aspect ratios & revisions early',
      sub:'Verify shot requirements, prepare client clarification drafts, and map shoot/edit tasks before kickoff.',
      cards:[
        {icon:'chat',title:'Draft client kickoff questions',desc:'Confirm script approval, voiceover language, 16:9 / 9:16 exports, and revision caps.',prompt:'Write a friendly WhatsApp message confirming open budget, launch deadline, and video aspect ratio deliverables.'},
        {icon:'calendar',title:'Schedule shoot or review call',desc:'Create a prefilled Google Calendar event or .ics invite for client sign-off.',actionNav:'calendar'},
        {icon:'compass',title:'Compare AI tools for script & motion',desc:'Separate script writing, voice synthesis, B-roll generation, and motion editing tools.',prompt:'Which AI tools are best for script hooks, voiceover, and motion graphics on this campaign?'},
      ],
    },
    mobile:{
      kicker:'MOBILE APPLICATION WORKSPACE',
      headline:'Define iOS/Android parity, permissions & offline cache',
      sub:'Audit store requirements, auth/push flows, and push Phase 1 milestones straight to Kanban Tasks.',
      cards:[
        {icon:'compass',title:'Plan screens, auth & offline sync',desc:'Map React Native / Flutter vs native Swift/Kotlin before starting Sprint 1.',prompt:'Create a pre-start mobile app architecture plan covering auth, push notifications, and offline storage.'},
        {icon:'globe',title:'Study Any Website or App Blueprint',desc:'Paste a competitor URL or select Mobile App Blueprint inside Planner.',actionTab:'planner'},
        {icon:'code',title:'Prepare clean project task columns',desc:'Seed Backlog, To Do, and In Progress tasks with priority tracking.',prompt:'Add 3 initial mobile setup tasks to To Do and Backlog for this project.'},
      ],
    },
    design:{
      kicker:'BRAND & UI/UX DESIGN WORKSPACE',
      headline:'Protect creative directions & export specs cleanly',
      sub:'Keep logo concepts, palette tokens, exclusions, and file format deliverables crystal clear before starting.',
      cards:[
        {icon:'chat',title:'Send scope boundaries to client',desc:'Confirm deliverable sizes (SVG/Figma/PDF) and explicit exclusions without auto-sending.',prompt:'Draft a polite email clarifying deliverable formats, revision rounds, and missing brand references.'},
        {icon:'globe',title:'Study a reference design site',desc:'Inspect public palette hex cues, section hierarchy, and typography structure.',actionTab:'planner'},
        {icon:'compass',title:'Pick right AI tools for brand vs UI',desc:'Keep final SVG paths & accessible contrast under designer review.',prompt:'Which AI tools work best for logo ideation, layout systems, and accessibility QA?'},
      ],
    },
    web:{
      kicker:'WEBSITE & SAAS PRODUCT WORKSPACE',
      headline:'Study a reference site or verify full-stack scope',
      sub:'Inspect public URLs, cross-check Frontend/Backend/DB needs, and lock DoD criteria before coding.',
      cards:[
        {icon:'globe',title:'Study Any Website URL',desc:'Paste any public website URL to extract UI sections, stack hints, and a custom build prompt.',actionTab:'planner'},
        {icon:'code',title:'Optimize Prompt & Code / ZIP',desc:'Cross-check Preview evidence against your Prompt, AI README, and downloadable bundle.',prompt:'Check all my workspace tabs and suggest optimizations for the build prompt and task plan.'},
        {icon:'calendar',title:'Book client scope alignment',desc:'Add a milestone review directly to Google Calendar or .ics.',prompt:'Add a Google Calendar event for Website Scope Alignment tomorrow at 11:00.'},
      ],
    },
    general:{
      kicker:'PROJECT SCOPING & PLANNING WORKSPACE',
      headline:'Start from a client request or study any website',
      sub:'BriefReady links requirements to exact quotes, flags open decisions, tracks Kanban memory, and prepares safe handoffs.',
      cards:[
        {icon:'globe',title:'Study Any Website & Build Like It',desc:'Enter any website URL to see what frontend, backend, database, and AI stack you need.',actionTab:'planner'},
        {icon:'check',title:'Kanban Task Memory & Google Calendar',desc:'Track Backlog, To Do, In Progress, In Review, Done, or ask the agent to save tasks and events.',actionNav:'tasks'},
        {icon:'chat',title:'Ask the Multi-Tool AI Agent',desc:'Chat across Preview, Tasks, Docs (Questionnaire, Prompt & README), and Code / ZIP using Auto scale.',actionFocusInput:true},
      ],
    },
  };
  const chosen=byKind[ctx.kind]||byKind.general;
  return {...chosen,ctx,tasks};
}
window.briefreadRefreshTasksBadge=()=>{
  if(window.briefreadStudioPreview?.paint)window.briefreadStudioPreview.paint();
};
function paintStudioWait(){
  const wait=$('splitWait'),pane=$('spNativePane');if(!wait)return;
  wait.hidden=!waitingForReview;
  if(pane)pane.hidden=waitingForReview;
  stopTipTimer();
  if(!waitingForReview){
    if(window.briefreadStudioPreview)window.briefreadStudioPreview.paint();
    return;
  }
  const subText=studioProcessing
    ?(state.routeDecision?.reason||'Analyzing your brief')
    :'Loading your workspace';
  wait.innerHTML=`<div class="wk-shell is-minimal">
    <header class="wk-wait-head">
      <span class="wk-wait-sub">${studioProcessing?'<span class="tips-live-dot" aria-hidden="true"></span>':''}${esc(subText)}</span>
      <h2>Enjoy these tips while you wait</h2>
    </header>
    <div id="wkTipsHost">${renderTipsCarouselInner()}</div>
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
  const startedAt=performance.now();
  studioProcessing=true;waitingForReview=true;studioResultReady=false;processingIndex=0;
  const checklist=buildDynamicChecklist(state.text,state.files,'auto');
  const activeMsg={
    id:'m'+(++msgSeq),
    role:'assistant',
    meta:'Choosing a review path…',
    text:'',
    checklist:checklist.length?checklist:null,
    streaming:true,
    feedback:null
  };
  studioMessages.push(activeMsg);
  const setStep=(idx,status)=>{
    if(!activeMsg.checklist||!activeMsg.checklist[idx])return;
    activeMsg.checklist[idx].status=status;
    paintStudioMessages();
  };
  paintStudioMessages();paintStudioWait();
  let completedWithProvider='';
  const advance=async idx=>{
    if(activeMsg.checklist){
      activeMsg.checklist.forEach((s,i)=>{
        if(i<idx)s.status='done';
        else if(i===idx)s.status='running';
      });
    }
    processingIndex=idx;
    paintStudioMessages();paintStudioWait();
    await processingPause();
    return run===processingRun;
  };
  try{
    if(!await advance(0))return;
    const collected=await collectStudioSource();
    if(run!==processingRun)return;
    setStep(0,'done');
    let brief=buildLocalDraft(collected.source);
    brief.validation_warnings.push(...collected.warnings);
    if(!await advance(1))return;
    if(state.api){
      const form=new FormData();form.set('original_request',state.text);
      if(state.context.trim())form.set('project_context',state.context.trim());
      state.files.forEach(file=>form.append('files',file,file.name));
      try{
        const routeRes=await post('/api/ai/route-intent',{
          text:state.text,
          has_attachments:state.files.length>0,
          has_active_brief:Boolean(state.brief),
          task_hint:'extract',
          execute_decision_if_selected:true,
        }).catch(()=>({route:'decision_then_llm',use_decision_model:true,use_llm_model:true,reason:'Default dual-model pipeline.',estimated_usage:'Decision Gate + LLM'}));
        state.routeDecision=routeRes;
        activeMsg.meta=routeRes.route==='decision_only'?'Quick check · gathering missing details':'Full brief review · checking source material';

        if(routeRes.route==='deterministic'){
          activeMsg.checklist=null;
          activeMsg.meta='Ready';
          studioProcessing=false;waitingForReview=false;
          streamMessageText(activeMsg,'This request did not need a full brief. Add more project details or ask me a question to continue.');
          paintStudioWait();
          return;
        }
        if(routeRes.route==='decision_only'){
          state.gate=routeRes.decision_2_signals?{verdict:'clarify',decision_2_signals:routeRes.decision_2_signals}:null;
          activeMsg.checklist=buildDynamicChecklist(state.text,state.files,'decision_only').map(s=>({...s,status:'done'}));
          activeMsg.meta='A few details to confirm';
          studioProcessing=false;studioResultReady=Boolean(state.brief);waitingForReview=false;
          streamMessageText(activeMsg,'I found a few details that may need your input. Review the open decisions and questions in the brief before moving ahead.');
          paintStudioWait();
          return;
        }

        if(routeRes.route==='llm_only'&&activeMsg.checklist&&activeMsg.checklist.length>3){
          activeMsg.checklist=buildDynamicChecklist(state.text,state.files,'llm_only');
          activeMsg.checklist[0].status='done';
          activeMsg.checklist[1].status='running';
          paintStudioMessages();
        }
        if(activeMsg.checklist&&activeMsg.checklist[2])setStep(2,'running');
        const [result,gate]=await Promise.all([
          api('/api/extract',{method:'POST',body:form,signal:AbortSignal.timeout(30000)}),
          routeRes.use_decision_model && state.text.trim().length>=2
            ? post('/api/ai/decision',{original_request:state.text}).catch(()=>null)
            : Promise.resolve(null),
        ]);
        if(!result.decision_gate||!Array.isArray(result.confirmed_items))throw new Error('Unexpected response');
        completedWithProvider=friendlyProviderLabel(result.provider_metadata?.provider,result.provider_metadata?.model);
        const hasBinaryFiles=state.files.some(f=>!/\.(txt|md|csv|json)$/i.test(f.name));
        brief={...result,original_request:hasBinaryFiles?(result.original_request||collected.source):collected.source,
          confirmed_items:result.confirmed_items.map(item=>({...item,human_approved:false}))};
        state.gate=gate;
      }catch{ /* Keep the local draft available when the service cannot be reached. */ }
      if(run!==processingRun)return;
    }
    if(activeMsg.checklist){
      activeMsg.checklist.forEach((s,i)=>{s.status=i<activeMsg.checklist.length-1?'done':'running';});
      paintStudioMessages();
    }
    await processingPause();
    if(run!==processingRun)return;
    state.brief=brief;state.demo=false;resetResults();
    if(typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(brief);
    if(window.briefreadStudioPreview){
      window.briefreadStudioPreview.resetForNewBrief();
      window.briefreadStudioPreview.syncAutoTasks?.(brief);
    }
    if(window.briefreadPersistence)window.briefreadPersistence.autoSaveBrief(brief,false);
    log('Analyzed & saved brief '+brief.request_id);
    if(activeMsg.checklist)activeMsg.checklist.forEach(s=>{s.status='done';});
    activeMsg.workedFor=formatElapsed(performance.now()-startedAt);
    activeMsg.meta=completedWithProvider?`${completedWithProvider} · Ready for review`:state.api?'Local draft · service unavailable':'Local draft · saved on this device';
    studioProcessing=false;studioResultReady=true;waitingForReview=false;
    const isFirstBrief=(state.saved?.length||0)<=1;
    const replyText=isFirstBrief
      ?'Your first brief is ready! Click any requirement on the right to verify its exact client quote and resolve open decisions before quoting.'
      :'Your brief is ready. Review the requirements, source quotes, and open questions on the right before sharing it.';
    paintStudioMessages();paintStudioWait();
    streamMessageText(activeMsg,replyText);
    if(window.briefreadStudioPreview)window.briefreadStudioPreview.openTab('preview');
    if(isFirstBrief&&typeof splitNotice==='function')splitNotice('First brief ready — click any requirement to inspect its source quote.');
  }catch{
    if(run!==processingRun)return;
    studioProcessing=false;waitingForReview=true;paintStudioWait();
    activeMsg.meta='Needs another try';
    streamMessageText(activeMsg,'The draft could not be prepared. Your request is still available in the editor.');
  }
}
function showStudioPage(page){
  if(studioProcessing){processingRun++;studioProcessing=false;}
  waitingForReview=false;paintStudioWait();
  if(window.briefreadStudioPreview){
    const tabMap={overview:'preview',preview:'preview',prompt:'prompt',questions:'questionnaire',questionnaire:'questionnaire',readme:'readme',code:'code',blueprint:'code',exports:'code',plugins:'plugins'};
    if(tabMap[page]){window.briefreadStudioPreview.openTab(tabMap[page]);return;}
  }
  go(page);
}
function briefChatAnswer(text,brief){
  const q=text.toLowerCase().trim();
  if(/^(help|what can you do|कैसे काम|मदद|क्या कर सकते)/iu.test(q)){
    return 'I can help you walk through every part of your project:\n- **Pre-Start Planning:** Switch between **Lite**, **Think**, and **Deep** modes, open the **Planner** tab, compare **which AI is best for each task**, or push milestones to Kanban Tasks\n- **Live Web Lookup:** Toggle **Web** or say `search web for ...` for sanitized real citations\n- **Review & workspace control:** Say `approve E1`, `approve all verified`, `rename project to ...`, `open Prompt`, `open Planner`, or type `/` to browse quick actions.';
  }
  if(/\b(rea|reverse engineer|study\s+(?:this|the|a)?\s*(?:website|site|app|software|tool|game)|like this (?:site|website|app))\b/i.test(q)||/https?:\/\/\S+/i.test(text)){
    if(window.briefreadPlanner?.buildOfflineStudyReport){
      const urlM=text.match(/https?:\/\/[^\s<>"'`)\]]+/i);
      const rep=window.briefreadPlanner.buildOfflineStudyReport(urlM?urlM[0]:'',text,'auto');
      window.briefreadPlanner.setStudyResult?.(rep);
      const rea=rep.rea_skill||{};
      return [
        `**${rea.name||'Study Any Website · Analysis'}**`,
        `- **Inspection focus:** \`${rea.first_tool||''}\``,
        `- **What you need:** ${(rep.what_you_need||[]).map(w=>`**${w.layer}**: ${(w.items||[]).join(', ')}`).join(' · ')}`,
        `- **Open unknowns (To be confirmed):** ${(rep.unknowns_to_confirm||[]).join(' ')}`,
        '',
        'Open the **Planner** tab to inspect live URL sections, push phases to Tasks, or copy the generated Architecture Prompt.',
      ].join('\n');
    }
  }
  if(/\b(which ai|best ai|which model|ai is better|ai tool)\b/i.test(q)&&window.briefreadPlanner?.formatAiAdvisorMarkdown){
    return window.briefreadPlanner.formatAiAdvisorMarkdown(brief,text);
  }
  if(/\b(pre-?start|before starting|plan this project|planning|roadmap|make.*plan)\b/i.test(q)&&window.briefreadPlanner?.formatPreStartPlanMarkdown){
    return window.briefreadPlanner.formatPreStartPlanMarkdown(brief,text);
  }
  if(/(?:what.?s next|next step|how am i looking|status|progress|where are we|क्या करना|आगे)/iu.test(q)){
    if(!brief)return 'Nothing is loaded yet — paste a client message here or pick a template from Home to start scoping.';
    const reqs=active(brief.confirmed_items);
    const approved=reqs.filter(x=>x.human_approved&&!x.human_rejected).length;
    const unquoted=reqs.filter(x=>typeof sourceMatches==='function'&&!sourceMatches(brief,x)).length;
    const openDec=active(brief.missing_decisions).filter(m=>!(m.resolved_value||'').trim()).length;
    const openQs=active(brief.client_questions).length;
    return `Here is where **${typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(brief):'your brief'}** stands:\n- **Requirements:** ${approved} of ${reqs.length} approved${unquoted?` (${unquoted} still need a verbatim source match)`:''}\n- **Open decisions:** ${openDec} remaining\n- **Client questions:** ${openQs} ready\n\nWould you like me to approve the source-verified items, open the **Questionnaire** tab, or draft a client message?`;
  }
  const kind=/(?:summarize|summary|brief summary|सारांश|resumen)/iu.test(q)?'summary':
    /(?:what is missing|what's missing|missing items|open decisions|कमी|अधूरा|पेंडिंग|faltante)/iu.test(q)?'missing':
    /(?:what questions|client questions|suggest questions|सवाल|प्रश्न|preguntas)/iu.test(q)?'questions':
    /(?:what risks|show risks|list risks|जोखिम|खतरा|riesgos)/iu.test(q)?'risks':
    /(?:what is excluded|exclusions|not included|बाहर|शामिल नहीं|exclusiones)/iu.test(q)?'exclusions':
    /(?:option a|options|option a vs b|lean|विकल्प)/iu.test(q)?'options':null;
  if(!kind)return null;
  if(!brief)return 'There is no active brief yet. Paste any client request or notes (in any language) and I will extract a source-linked draft.';
  if(kind==='exclusions'){
    const list=typeof getEffectiveExclusions==='function'?getEffectiveExclusions(brief).filter(x=>!x.dismissed):[];
    return list.length?list.map(x=>'- **NOT INCLUDED:** '+x.item).join('\n'):'No exclusions recorded.';
  }
  if(kind==='options'){
    const opts=typeof buildLocalSolutionOptions==='function'?buildLocalSolutionOptions(brief):[];
    return opts.length?opts.map(o=>`- **${o.label}:** ${o.summary}`).join('\n'):'Ask me to compare a lean first release with the full requested scope.';
  }
  const items=kind==='summary'?(brief.confirmed_items||[]).map(x=>`\`${x.id}\` ${x.detail}`):
    kind==='missing'?(brief.missing_decisions||[]).map(x=>`**${x.field}:** `+(x.resolved_value||x.why_it_matters||'To be confirmed')):
    kind==='questions'?(brief.client_questions||[]).map(x=>x.question):
    (brief.risk_alerts||[]).map(x=>`**${x.title}:** ${x.reason}`);
  const clean=items.filter(Boolean).slice(0,6);
  return clean.length?clean.map(x=>'- '+x).join('\n'):'No items are recorded for that section of the active brief.';
}
function sendStudioMessage(text,options={}){
  text=text.trim();if(!text)return;
  const startedAt=performance.now();
  const q=text.toLowerCase();
  const quoted=studioQuotedLine?studioQuotedLine.text:'';
  const quotedRef=studioQuotedLine?studioQuotedLine.refId:'';
  clearStudioQuotedLine();
  const userDisplay=quoted?`> ${quotedRef?quotedRef+': ':''}"${quoted.slice(0,120)}${quoted.length>120?'…':''}"\n${text}`:text;
  const currentBrief=state.brief;

  if(!quoted&&/^(hi|hello|hey|yo|sup|how are you|thanks|thank you|good morning|good evening|namaste|namaskar|hola|bonjour|salam|नमस्ते|こんにちは|你好)[!।.,\s？！؟]*$/iu.test(q)){
    studioMessages.push({id:'m'+(++msgSeq),role:'user',text:userDisplay});
    if(/^(thanks|thank you)/i.test(q)){
      pushAssistantReply(currentBrief?'Anytime! Let me know if you want to check open decisions, switch output tabs, or draft the client message next.':'Anytime! Drop in a client request whenever you are ready to scope.',{meta:'BriefReady Studio'});
    }else if(/how are you/i.test(q)){
      pushAssistantReply(currentBrief?`Doing great and ready to help with **${generateSmartBriefTitle(currentBrief)}**. Want to review open decisions or check what is approved so far?`:'Doing great and ready to help you scope! Paste a client message in any language, or type `/` to explore workspace shortcuts.',{meta:'BriefReady Studio'});
    }else{
      pushAssistantReply(buildStudioWelcome(currentBrief),{meta:'BriefReady Studio'});
    }
    return;
  }

  // Run structured extraction in ANY language/script whenever the message is substantial non-question prose,
  // unless user supplied a URL to study or asked an AI-advisor / pre-start / REA planning question.
  const urlMatch=text.match(/https?:\/\/[^\s<>"'`)\]]+/i);
  const hasStudyOrAdvisorIntent=Boolean(urlMatch)||/\b(study\s+(?:any\s+|this\s+|the\s+|an?\s+)?[\w\s.-]{0,40}?(?:website|site|app|software|tool|game)|like\s+this\s+(?:site|website|app)|similar\s+(?:website|site|app)|which\s+ai|best\s+ai|pre-?start|make\s+a\s+plan)\b/i.test(q);
  const isQuestionEnd=/[?？؟]$/.test(text.trim());
  const nonAsciiMultiClause=/[^\x00-\x7F]/.test(text)&&(text.length>=40||text.split(/[।॥。？！\n,]/).filter(Boolean).length>=2);
  const latinRequestCues=/\b(we need|i need|create|build|make|looking for|promotional|website|landing page|mobile app|video|logo|draft|convert|analyze|summarise|summarize)\b/i.test(text);
  const analyticalQuestion=/^(?:what|why|how|should|explain|rewrite|draft a reply|compare)\b/i.test(q);
  const looksLikeNewRequest=!quoted&&!hasStudyOrAdvisorIntent&&!isQuestionEnd&&!analyticalQuestion&&(nonAsciiMultiClause||(text.split(/\s+/).length>=16&&(latinRequestCues||/[.;\n]/.test(text))));
  if(looksLikeNewRequest){
    studioMessages.push({id:'m'+(++msgSeq),role:'user',text:userDisplay});paintStudioMessages();
    state.text=text;state.files=[];startStudioAnalysis();
    return;
  }

  if(!options.retry)studioMessages.push({id:'m'+(++msgSeq),role:'user',text:userDisplay});
  paintStudioMessages();

  const describeChatHttpError=(err)=>{
    const st=Number(err?.status||0);
    if(st===400)return 'Invalid request payload (HTTP 400). Please shorten or clarify your message.';
    if(st===401)return 'Authentication required (HTTP 401). Sign in and try again.';
    if(st===403)return 'Permission denied (HTTP 403). This action is restricted.';
    if(st===408||err?.code==='TIMEOUT')return 'Request timed out. Your message was preserved — click Retry.';
    if(st===409)return 'Version conflict (HTTP 409). Refresh the brief before retrying.';
    if(st===422)return 'AI returned an invalid structured response (HTTP 422). Nothing was modified.';
    if(st===429)return 'Rate limit reached (HTTP 429). Wait a few seconds and click Retry.';
    if(st>=500)return `Server error (HTTP ${st}). No changes were applied — try again shortly.`;
    return err?.message||'Could not reach the AI service. Your message was kept.';
  };

  const modePrefix=text.match(/^\/(auto|lite|think|deep)\s+([\s\S]+)$/i);
  if(modePrefix){
    setStudioChatMode(modePrefix[1].toLowerCase());
    text=modePrefix[2].trim();
  }
  const activeMode=options.modeOverride||studioChatMode||'auto';
  const webSearchIntent=/^(?:search(?:\s+web|\s+online)?|browse|look\s*up)\s+(?:for\s+)?(.+)/i.exec(text);
  const refUrlClean=urlMatch?urlMatch[0].replace(/[.,;!?]+$/,''):null;
  const runConversationalChat=async()=>{
    const perms=window.briefreadChatAgent?.getPermissions?.()||{allow_research:true,allow_plan_edit:true,require_approval:true};
    const workspaceTabs=window.briefreadStudioPreview?.getWorkspaceSnapshot?.();
    const wantWeb=Boolean(studioWebBrowse||webSearchIntent||refUrlClean||(activeMode==='deep'&&/\b(which ai|best ai|compare|benchmark|library|framework|engine|latest)\b/i.test(text)))&&perms.allow_research;
    const steps=buildConversationalWorkChecklist(text,currentBrief,{refUrlClean,webSearchIntent,wantWeb,activeMode,hasStudyOrAdvisorIntent});
    const pendingMsg={id:'m'+(++msgSeq),role:'assistant',kind:'analysis',meta:`${activeMode.toUpperCase()} · Agent working…`,text:'',checklist:steps,streaming:true,feedback:null};
    studioMessages.push(pendingMsg);paintStudioMessages();

    let clientWebResults=[];
    if(webSearchIntent&&!perms.allow_research){
      pendingMsg.checklist=null;
      pendingMsg.streaming=false;
      pendingMsg.text='Web search is currently disabled in **Permissions**. Enable Web Research there to browse external results.';
      paintStudioMessages();
      return;
    }

    if(webSearchIntent&&state.api&&perms.allow_research){
      steps[0].status='done';
      if(steps[1])steps[1].status='running';
      paintStudioMessages();
      try{
        const rRes=await post('/api/research',{query:webSearchIntent[1].slice(0,120),max_results:5});
        clientWebResults=rRes.results||[];
        if(steps[1]){steps[1].status='done';steps[1].detail=`${clientWebResults.length} source(s) found`;}
      }catch{
        if(steps[1]){steps[1].status='done';steps[1].detail='Search unavailable offline';}
      }
    }else if(wantWeb){
      steps[0].status='done';
      if(steps[1])steps[1].status='running';
      paintStudioMessages();
    }else{
      steps[0].status='done';
    }
    const lastStep=steps[steps.length-1];
    if(lastStep)lastStep.status='running';
    paintStudioMessages();

    if(state.api){
      try{
        const history=studioMessages
          .filter(m=>m.id!==pendingMsg.id&&m.kind!=='error'&&(m.text||m.fullText))
          .filter(m=>!(m.role==='user'&&m.text===userDisplay))
          .slice(-8)
          .map(m=>({role:m.role==='user'?'user':'assistant',text:String(m.fullText||m.text||'').slice(0,2000)}));
        const res=await post('/api/ai/chat',{
          message:text,
          mode:activeMode,
          use_browser:Boolean(studioWebBrowse||webSearchIntent||refUrlClean),
          permissions:{allow_research:Boolean(perms.allow_research),allow_plan_edit:Boolean(perms.allow_plan_edit),require_approval:Boolean(perms.require_approval)},
          ...(quoted?{quoted_line:quoted.slice(0,1500)}:{}),
          history,
          ...(currentBrief?{brief_context:buildChatBriefContext(currentBrief)}:{}),
          ...(workspaceTabs?{workspace_tabs:workspaceTabs}:{}),
        });
        if(res?.reference_study&&window.briefreadPlanner?.setStudyResult){
          window.briefreadPlanner.setStudyResult(res.reference_study);
        }
        if(res?.reply){
          if(Array.isArray(res.activity_steps)&&res.activity_steps.length){
            pendingMsg.checklist=res.activity_steps;
          }else{
            steps.forEach(s=>{s.status='done';});
          }
          pendingMsg.workedFor=formatElapsed(performance.now()-startedAt);
          const srcList=(Array.isArray(res.research_sources)&&res.research_sources.length)?res.research_sources:clientWebResults;
          if(srcList.length)pendingMsg.sources=srcList;
          pendingMsg.kind='analysis';
          const skillLabelMap={
            rea_reference_study:'Study Any Website',
            reference_study:'Study Any Website',
            general_colleague:'Project Agent',
            scope_curator:'Scope Editor',
            web_researcher:'Web Research',
            client_comms_writer:'Client Comms',
            prompt_and_pack_optimizer:'Prompt & Pack Optimizer',
            prestart_architect:'Pre-Start Planner',
          };
          const resolvedMode=String(res.agent_meta?.selected_mode||res.mode_used||activeMode).toUpperCase();
          const rawSkill=String(res.agent_meta?.selected_skill||'');
          const skillTag=rawSkill?` · ${skillLabelMap[rawSkill]||rawSkill.replace(/\brea_/gi,'').replace(/_/g,' ')}`:'';
          const scaleLead=res.agent_meta?.auto_scaled?`Auto · ${resolvedMode}`:resolvedMode;
          pendingMsg.meta=`${scaleLead}${skillTag} · ${formatElapsed(performance.now()-startedAt)}`;
          pendingMsg.followUps=Array.isArray(res.follow_ups)?res.follow_ups.slice(0,3):[];
          if(res.suggested_title&&currentBrief&&!currentBrief.custom_title){
            const cleanTitle=String(res.suggested_title).trim().slice(0,80);
            if(cleanTitle&&!/^project\s*\d+$/i.test(cleanTitle)){
              currentBrief.custom_title=cleanTitle;
              if($('spHeaderTitle'))$('spHeaderTitle').textContent=cleanTitle;
            }
          }
          streamMessageText(pendingMsg,res.reply);
          const aiActs=Array.isArray(res.proposed_actions)&&res.proposed_actions.length?res.proposed_actions:(res.proposed_action?[res.proposed_action]:[]);
          if(aiActs.length&&window.briefreadChatAgent?.stageProposedActions){
            window.briefreadChatAgent.stageProposedActions(aiActs);
          }
          return;
        }
        throw Object.assign(new Error('No reply was returned. Try again.'),{status:422});
      }catch(err){
        steps.forEach(s=>{s.status='done';});
        if((refUrlClean||hasStudyOrAdvisorIntent)&&state.api){
          try{
            const studyRep=await post('/api/reference-study',{...(refUrlClean?{url:refUrlClean}:{}),query:text.slice(0,1400)});
            if(studyRep?.rea_skill){
              window.briefreadPlanner?.setStudyResult?.(studyRep);
              const obs=studyRep.website_observation;
              if(obs?.url)pendingMsg.sources=[{title:obs.title||obs.url,url:obs.final_url||obs.url,snippet:obs.meta_description||''}];
              pendingMsg.kind='analysis';
              pendingMsg.meta=`${activeMode.toUpperCase()} · Study Any Website`;
              pendingMsg.followUps=['Open Planner tab','Push all phases to Tasks'];
              const lines=[
                `**${studyRep.rea_skill.name}**`,
                obs&&obs.reachable?`- **Inspected Site:** [${obs.title}](${obs.final_url}) — **Sections:** ${(obs.sections_detected||[]).join(', ')||'Baseline'} · **Tech:** ${(obs.tech_signals||[]).join(', ')||'To be confirmed'}`:`- **Study Focus:** \`${studyRep.rea_skill.first_tool_or_command}\``,
                ...(studyRep.what_you_need||[]).map(w=>`- **${w.layer}:** ${(w.items||[]).join('; ')}`),
                `- **Unknowns (To be confirmed):** ${(studyRep.unknowns_to_confirm||[]).join(' ')}`,
                '',
                'Full **Architecture & UI Build Prompts** and **Task Roadmap** are loaded in your **Planner** tab.',
              ];
              streamMessageText(pendingMsg,lines.join('\n'));
              return;
            }
          }catch{}
        }
        if(clientWebResults.length){
          pendingMsg.kind='analysis';
          pendingMsg.meta=`${activeMode.toUpperCase()} · Live Web Results`;
          pendingMsg.sources=clientWebResults;
          streamMessageText(pendingMsg,'Here is what came back from the web search:\n\n'+clientWebResults.map((r,i)=>`${i+1}. [${r.title}](${r.url}) — ${r.snippet}`).join('\n'));
          return;
        }
        const localAnswer=briefChatAnswer(text,currentBrief);
        if(localAnswer){
          pendingMsg.kind='analysis';pendingMsg.meta=`${activeMode.toUpperCase()} · Workspace Advisor`;
          streamMessageText(pendingMsg,localAnswer);return;
        }
        pendingMsg.streaming=false;
        pendingMsg.kind='error';
        pendingMsg.retryText=text;
        pendingMsg.meta=`HTTP ${err?.status||'ERR'} · Failed after ${formatElapsed(performance.now()-startedAt)}`;
        pendingMsg.text=describeChatHttpError(err);
        paintStudioMessages();
        return;
      }
    }
    steps.forEach(s=>{s.status='done';});
    pendingMsg.workedFor=formatElapsed(performance.now()-startedAt);
    const localAnswer=briefChatAnswer(text,currentBrief);
    if(localAnswer){
      pendingMsg.kind='analysis';
      pendingMsg.meta=`${activeMode.toUpperCase()} · Workspace Advisor · ${formatElapsed(performance.now()-startedAt)}`;
      streamMessageText(pendingMsg,localAnswer);
      return;
    }
    pendingMsg.streaming=false;
    pendingMsg.kind='error';
    pendingMsg.retryText=text;
    pendingMsg.meta='Offline · No AI provider configured';
    pendingMsg.text='No live AI backend is connected. Switch to Planner tab, or ask about AI tools, pre-start plan, summary, or open decisions.';
    paintStudioMessages();
  };

  const cleanSlash=text.startsWith('/');
  const cmdTarget=cleanSlash?text.slice(1).trim():text;
  const multiToolAgentPrompt=!cleanSlash&&(
    Boolean(refUrlClean)||
    /\b(optimi[sz]e|cross-?check|compare|write.*(?:message|whatsapp|email)|message.*for.*client|draft.*(?:message|whatsapp|email).*(?:confirm|scope|reply)|other tabs|all tabs|prompt.*readme|code.*zip)\b/i.test(cmdTarget)
  );
  if(window.briefreadChatAgent&&!webSearchIntent&&!multiToolAgentPrompt&&(cleanSlash||/\b(approve|confirm|accept|reject|decline|unapprove|flag|restore|reopen|undismiss|edit|rename|add|create|set|change|update|exclude|mark|check|uncheck|complete|finish|dismiss|remove|delete|switch|choose|pick|open|go to|show|copy|export|download|enable|disable|turn on|turn off|enter|exit|draft|schedule|prepare|fetch|get|read|pull|sync|undo|revert|theme)\b/i.test(cmdTarget))){
    void window.briefreadChatAgent.handleChatMessage(cmdTarget).then(async handled=>{
      if(handled)return;
      const isOwner=typeof isCmsOwnerLocal==='function'&&isCmsOwnerLocal();
      const commands=[['open sample','sample'],['review evidence','evidence'],['check decisions','decision'],['client questions','questions'],['plan delivery','tasks'],['client plugins','plugins'],['permissions','permissions'],['export','exports'],...(isOwner?[['vault','cms'],['cms','cms']]:[])];
      const command=commands.find(([phrase])=>q===phrase||q==='open '+phrase);
      if(command){
        if(command[1]==='sample'){waitingForReview=false;paintStudioWait();sendToStudio('sample');}
        else showStudioPage(command[1]);
    pushAssistantReply('Opening '+command[0]+' in the preview.',{meta:'Opening your brief'});
        return;
      }
      await runConversationalChat();
    });
    return;
  }
  void runConversationalChat();
}
function getFilteredSlashCommands(val){
  const v=String(val||'');
  if(!v.startsWith('/'))return [];
  const query=v.slice(1).toLowerCase().trim();
  return STUDIO_SLASH_COMMANDS.filter(item=>!query||item.cmd.toLowerCase().includes(query)||item.desc.toLowerCase().includes(query)).slice(0,8);
}
function renderSlashMenu(){
  const input=$('splitInput'),menu=$('splitSlashMenu');
  if(!input||!menu)return;
  const items=getFilteredSlashCommands(input.value);
  if(!items.length){menu.hidden=true;menu.innerHTML='';return;}
  if(slashActiveIndex>=items.length)slashActiveIndex=0;
  menu.hidden=false;
  menu.innerHTML=items.map((item,i)=>`<button type="button" class="chat-slash-item ${i===slashActiveIndex?'active':''}" role="option" aria-selected="${i===slashActiveIndex}" data-slash-idx="${i}"><strong>${esc(item.cmd)}</strong><span>${esc(item.desc)}</span></button>`).join('');
}
function bindSlashMenu(){
  const input=$('splitInput'),menu=$('splitSlashMenu');
  if(!input||!menu||input.dataset.slashBound)return;
  input.dataset.slashBound='1';
  input.addEventListener('input',()=>{slashActiveIndex=0;renderSlashMenu();});
  menu.addEventListener('mousedown',e=>{
    const btn=e.target.closest('[data-slash-idx]');
    if(!btn)return;
    e.preventDefault();
    const items=getFilteredSlashCommands(input.value);
    const chosen=items[+btn.dataset.slashIdx];
    if(!chosen)return;
    input.value=chosen.insert;
    menu.hidden=true;
    input.refreshComposer?.();
    input.focus();
    if(!chosen.insert.endsWith(' '))$('splitForm')?.requestSubmit();
  });
}
function splitNotice(text){
  const el=$('splitToast');if(!el)return;el.textContent=text;el.hidden=false;
  clearTimeout(splitNotice.timer);splitNotice.timer=setTimeout(()=>el.hidden=true,3200);
}
document.addEventListener('click',async e=>{
  const kickoffCard=e.target.closest('[data-kickoff-prompt],[data-kickoff-focus]');
  if(kickoffCard){
    if(kickoffCard.dataset.kickoffPrompt){sendStudioMessage(kickoffCard.dataset.kickoffPrompt);return;}
    if(kickoffCard.dataset.kickoffFocus){$('splitInput')?.focus();return;}
  }
  const addTipBtn=e.target.closest('[data-tip-add]');
  if(addTipBtn){
    const tip=studioTips.find(item=>item.id===addTipBtn.dataset.tipAdd);
    const input=$('splitInput');
    if(!tip||!input)return;
    const suggestion=`Help me apply this BriefReady tip to the current brief:\n${tip.title}\n${tip.desc}`;
    if(!input.value.includes(suggestion))input.value=input.value.trim()?`${input.value.trim()}\n\n${suggestion}`:suggestion;
    tipAddedToInput.add(tip.id);
    input.refreshComposer?.();
    input.focus();
    paintStudioWait();
    splitNotice('Tip added to the chat draft. Review it before sending.');
    return;
  }
  const tipBtn=e.target.closest('[data-tip-step],[data-tip-goto]');
  if(tipBtn){
    if(tipBtn.dataset.tipStep)stepStudioTip(Number(tipBtn.dataset.tipStep));
    else{tipIndex=Number(tipBtn.dataset.tipGoto)%studioTips.length;paintStudioWait();}
    startTipTimer();
    return;
  }
  const retryBtn=e.target.closest('[data-chat-retry]');
  if(retryBtn){
    const failed=retryBtn.closest('[data-msg-id]')?.dataset.msgId;
    const index=studioMessages.findIndex(m=>m.id===failed);
    if(index>=0)studioMessages.splice(index,1);
    sendStudioMessage(retryBtn.dataset.chatRetry,{retry:true});return;
  }
  const fbBtn=e.target.closest('[data-msg-feedback]');
  if(fbBtn){
    const target=studioMessages.find(m=>m.id===fbBtn.dataset.msgTarget);
    if(target){
      target.feedback=target.feedback===fbBtn.dataset.msgFeedback?null:fbBtn.dataset.msgFeedback;
      paintStudioMessages();
    }
    return;
  }
  const copyMsgBtn=e.target.closest('[data-msg-copy]');
  if(copyMsgBtn){
    const target=studioMessages.find(m=>m.id===copyMsgBtn.dataset.msgCopy);
    if(target&&(target.fullText||target.text)){
      await copy(target.fullText||target.text);
      splitNotice('Reply copied.');
    }
    return;
  }
  const followBtn=e.target.closest('[data-chat-followup]');
  if(followBtn){
    const prompt=followBtn.dataset.chatFollowup;
    if(prompt)sendStudioMessage(prompt);
    return;
  }
  const demoVidBtn=e.target.closest('[data-demo-vid]');
  if(demoVidBtn){
    const idx=Number(demoVidBtn.dataset.demoVid);
    const tour=landingTours[idx];
    const vid=$('landingHeroVideo');
    if(tour&&vid){
      document.querySelectorAll('[data-demo-vid]').forEach(b=>b.classList.toggle('active',Number(b.dataset.demoVid)===idx));
      vid.poster='media/'+tour.file+'.png';
      vid.innerHTML=`<source src="media/${tour.file}.mp4" type="video/mp4"><track kind="captions" src="media/${tour.file}.vtt" srclang="en" label="English">`;
      vid.load();
      vid.play().catch(()=>{});
    }
    return;
  }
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
    const sections={benefits:'landingWorkflow',workflow:'landingWorkflow',evidence:'landingEvidence',tour:'landingWorkflow',features:'landingEvidence',freelance:'landingFreelance',security:'landingSecurity',faq:'landingFaq',uses:'landingFreelance',results:'landingSecurity'};
    $(sections[scroll.dataset.landingScroll])?.scrollIntoView({behavior:reduce?'auto':'smooth'});return;
  }
  const modeBtn=e.target.closest('[data-chat-mode]');
  if(modeBtn){
    setStudioChatMode(modeBtn.dataset.chatMode);
    if(state.page==='studio'&&typeof splitNotice==='function')splitNotice(`Mode set to ${STUDIO_MODE_META[modeBtn.dataset.chatMode]?.label||modeBtn.dataset.chatMode}`);
    return;
  }
  if(!e.target.closest('.chat-mode-dropdown')){
    const menu=$('splitModeMenu'),trig=$('splitModeTrigger');
    if(menu&&!menu.hidden){menu.hidden=true;if(trig)trig.setAttribute('aria-expanded','false');}
  }
  const b=e.target.closest('[data-xnav],[data-xaction]');if(!b)return;
  if(b.dataset.xnav){go(b.dataset.xnav);return;}
  const a=b.dataset.xaction;
  if(a==='toggleModeMenu'){
    const menu=$('splitModeMenu');
    if(menu){
      const nextOpen=menu.hidden;
      menu.hidden=!nextOpen;
      b.setAttribute('aria-expanded',String(nextOpen));
    }
    return;
  }
  if(a==='toggleWebBrowse'){
    studioWebBrowse=!studioWebBrowse;
    try{localStorage.setItem('briefread.chat.web',studioWebBrowse?'1':'0');}catch{}
    b.classList.toggle('active',studioWebBrowse);
    b.setAttribute('aria-pressed',String(studioWebBrowse));
    splitNotice(studioWebBrowse?'Live web lookup enabled for chat.':'Live web lookup off (Deep mode auto-lookup remains available).');
    return;
  }
  if(a==='landing-menu'){
    const nav=$('landingNav'),open=nav.classList.toggle('menu-open');
    b.setAttribute('aria-expanded',String(open));
  }
  if(b.dataset.tipStep){stepStudioTip(Number(b.dataset.tipStep));return;}
  if(b.dataset.tipGoto!==undefined){gotoStudioTip(Number(b.dataset.tipGoto));return;}
  if(a==='clearQuote'){clearStudioQuotedLine();return;}
  if(a==='renameTitle'){
    const current=state.brief&&typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(state.brief):'New Session';
    const next=await (window.briefreadPrompt?.('Enter a new name for this brief.',current,{title:'Rename brief',confirmLabel:'Rename'})??Promise.resolve(null));
    if(next&&next.trim()){
      const clean=next.trim().slice(0,80);
      if(state.brief)state.brief.custom_title=clean;
      if(window.briefreadArtifacts&&state.brief){window.briefreadArtifacts.load(state.brief).customTitle=clean;window.briefreadArtifacts.save(state.brief);}
      if($('spHeaderTitle'))$('spHeaderTitle').textContent=clean;
      if(window.briefreadStudioPreview)window.briefreadStudioPreview.paint();
      if(state.brief&&window.briefreadPersistence)window.briefreadPersistence.autoSaveBrief(state.brief,state.demo);
      splitNotice('Brief renamed to '+clean);
    }
    return;
  }
  if(a==='back'){
    if(typeof goBackFromStudio==='function'){goBackFromStudio();return;}
    const target=typeof lastNonStudioPage==='string'&&lastNonStudioPage&&lastNonStudioPage!=='studio'?lastNonStudioPage:'dashboard';
    go(target);
    return;
  }
  if(a==='login'){if(activeGoogleUser?.()||activeLocalProfileName()){setupDraft=localSetup();go('account');}else{setupDraft=null;go('signin');}}
  if(a==='ask')sendStudioMessage(b.dataset.query);
  if(a==='copyPrompt'){if(!state.brief){splitNotice('Analyze a brief first.');return;}await copy(buildProjectPromptText(state.brief));splitNotice('Project prompt copied.');}
  if(a==='copyQuestionnaire'){if(!state.brief){splitNotice('Analyze a brief first.');return;}await copy(buildQuestionnaireText(state.brief,'short_message'));splitNotice('Questionnaire copied.');}
  if(a==='copyReadme'){if(!state.brief){splitNotice('Analyze a brief first.');return;}await copy(agentReadme(state.brief));splitNotice('AI README copied.');}
  if(a==='downloadZip'){if(!state.brief){splitNotice('Analyze a brief first.');return;}download('briefread-project-handoff.zip',zip(window.briefreadStudioPreview?window.briefreadStudioPreview.getAllZipFiles(state.brief):handoffFiles(state.brief,false)));splitNotice('Project handoff ZIP downloaded.');}
  if(a==='plugins'){window.briefreadStudioPreview?.openTab('plugins');}
  if(a==='preview'){window.briefreadStudioPreview?.openTab('preview');}
  if(a==='toggleAiPanel'){
    const layout=$('splitLayout');
    if(layout){
      const collapsed=layout.classList.toggle('ai-collapsed');
      const reopen=$('splitAiReopen');
      if(reopen)reopen.setAttribute('aria-expanded',String(!collapsed));
    }
    return;
  }
  if(a==='edit'){window.briefreadStudioPreview?.toggleEdit();return;}
  if(a==='report'){window.briefreadStudioPreview?.openReport();return;}
  if(a==='closeReport'){$('spReportDialog')?.close();return;}
  if(a==='closeSync'){$('spSyncDialog')?.close();return;}
  if(a==='share'){window.briefreadStudioPreview?.openShare();return;}
  if(a==='closeShare'){$('spShareDialog')?.close();return;}
  if(a==='export'){window.briefreadStudioPreview?.openTab('code');return;}
  if(a==='settings'){go('settings');return;}
  if(a==='dashboard'||a==='saved'||a==='blueprint'){go(a);return;}
  if(a==='refresh'){if(window.briefreadStudioPreview){window.briefreadStudioPreview.paint();splitNotice('Preview refreshed.');}return;}
  if(a==='device'){if(window.briefreadStudioPreview){window.briefreadStudioPreview.state.mobileView=!window.briefreadStudioPreview.state.mobileView;window.briefreadStudioPreview.paint();}return;}
  if(a==='fullscreen'){try{if(document.fullscreenElement)await document.exitFullscreen();else await $('splitStage').requestFullscreen();}catch{splitNotice('Fullscreen is unavailable in this browser.');}}
  if(a==='attach')$('splitFile').click();
  if(a==='clear'){studioMessages.forEach(m=>{if(m._streamTimer)clearInterval(m._streamTimer);});studioMessages.length=0;tipAddedToInput.clear();try{const raw=JSON.parse(sessionStorage.getItem(STUDIO_CHAT_SESSION_KEY)||'{}');delete raw[currentChatSessionId()];sessionStorage.setItem(STUDIO_CHAT_SESSION_KEY,JSON.stringify(raw));}catch{}pushAssistantReply(buildStudioWelcome(state.brief),{meta:'BriefReady Studio · Fresh Chat',stream:false});paintStudioWait();}
});
document.addEventListener('submit',e=>{
  if(e.target.id==='splitForm'){
    e.preventDefault();const input=$('splitInput');const menu=$('splitSlashMenu');if(menu)menu.hidden=true;const text=input.value;
    if(text.trim().length>20000){
      splitNotice('Keep messages under 20,000 characters.');return;
    }
    stopSpeechInput();input.value='';input.refreshComposer?.();sendStudioMessage(text);
  }
});
document.addEventListener('keydown',e=>{
  if(e.target.id!=='splitInput')return;
  const menu=$('splitSlashMenu');
  if(menu&&!menu.hidden){
    const items=getFilteredSlashCommands(e.target.value);
    if(e.key==='ArrowDown'){e.preventDefault();slashActiveIndex=(slashActiveIndex+1)%items.length;renderSlashMenu();return;}
    if(e.key==='ArrowUp'){e.preventDefault();slashActiveIndex=(slashActiveIndex-1+items.length)%items.length;renderSlashMenu();return;}
    if(e.key==='Escape'){e.preventDefault();menu.hidden=true;return;}
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&items[slashActiveIndex]){
      e.preventDefault();
      const chosen=items[slashActiveIndex];
      e.target.value=chosen.insert;
      menu.hidden=true;
      e.target.refreshComposer?.();
      if(!chosen.insert.endsWith(' '))$('splitForm')?.requestSubmit();
      return;
    }
  }
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('splitForm').requestSubmit();}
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
  window.addEventListener('message',async e=>{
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
    if(action==='sample'&&(!state.brief||state.demo||(await (window.briefreadConfirm?.('Replace the active brief with the curated sample?',{title:'Load curated sample?',confirmLabel:'Load sample'})??Promise.resolve(true)))))preview();
  });
  document.addEventListener('input',()=>{if(previewReady)sendStudioSnapshot();});
}else{
  window.addEventListener('message',async e=>{
    if(e.origin!==location.origin||e.source!==$('splitFrame')?.contentWindow)return;
    if(e.data?.type==='briefread-studio-submit'){
      state.text=e.data.text||'';state.context=e.data.context||'';state.files=e.data.files||[];
      studioMessages.push({id:'m'+(++msgSeq),role:'user',text:state.text||'Review the attached files'});paintStudioMessages();startStudioAnalysis();return;
    }
    if(e.data?.type!=='briefread-studio-snapshot')return;
    state.brief=e.data.brief;state.text=e.data.text||'';state.context=e.data.context||'';state.files=e.data.files||[];state.demo=Boolean(e.data.demo);
  });
  let resizingAi=false;
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest?.('#splitResizer'))return;
    resizingAi=true;document.body.classList.add('resizing-ai');e.preventDefault();
  });
  document.addEventListener('pointermove',e=>{
    if(!resizingAi)return;
    const layout=$('splitLayout');if(!layout)return;
    const w=Math.max(300,Math.min(480,Math.round(e.clientX)));
    layout.style.setProperty('--ai-panel-width',w+'px');
  });
  document.addEventListener('pointerup',()=>{
    if(!resizingAi)return;
    resizingAi=false;document.body.classList.remove('resizing-ai');
    const layout=$('splitLayout');
    const w=layout?.style.getPropertyValue('--ai-panel-width');
    if(w)try{localStorage.setItem('briefread.ai_panel_width',String(parseInt(w,10)));}catch{}
  });
}
if(!embeddedPreview&&!location.hash){
  state.page='dashboard';history.replaceState({page:'dashboard'},'', '#dashboard');
}
applyWorkspacePreferences();
syncExperience(state.page);
