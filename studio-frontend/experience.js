/* Split studio shown after submitting a brief. */
const embeddedPreview=new URLSearchParams(location.search).has('preview');
let studioMounted=false,waitingForReview=true,studioProcessing=false,studioResultReady=false,processingRun=0,processingIndex=0;
let landingObserver=null,landingScrollHandler=null;
let tipIndex=0,tipTimer=null,tipPaused=false,msgSeq=0;
const tipAddedToInput=new Set();
const studioMessages=[];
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
    tone:'violet',
    svg:'<svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><defs><linearGradient id="tipG1" x1="8" y1="8" x2="48" y2="48"><stop stop-color="#60a5fa"/><stop offset="52%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#34d399"/></linearGradient></defs><path d="M28 6c2.6 12.2 7.8 17.4 20 20-12.2 2.6-17.4 7.8-20 20-2.6-12.2-7.8-17.4-20-20 12.2-2.6 17.4-7.8 20-20Z" fill="url(#tipG1)" opacity=".92"/><circle cx="42" cy="14" r="3" fill="#facc15" opacity=".9"/></svg>'
  },
  {
    id:'router',
    title:'Adaptive Smart Router',
    desc:'Edits run locally with zero AI calls, triage uses the Decision Model only, and complex briefs run dual-model.',
    tone:'emerald',
    svg:'<svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><defs><linearGradient id="tipG2" x1="6" y1="10" x2="50" y2="46"><stop stop-color="#34d399"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#818cf8"/></linearGradient></defs><path d="M10 28h12l6-14 8 28 6-14h4" stroke="url(#tipG2)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="28" r="3.5" fill="#34d399"/><circle cx="46" cy="28" r="3.5" fill="#818cf8"/></svg>'
  },
  {
    id:'decision',
    title:'Decision Gate v2.0',
    desc:'Probability signals flag vague wording, unstated budgets, missing deadlines, and prompt-injection risks early.',
    tone:'amber',
    svg:'<svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><defs><linearGradient id="tipG3" x1="10" y1="42" x2="46" y2="12"><stop stop-color="#f59e0b"/><stop offset="55%" stop-color="#34d399"/><stop offset="100%" stop-color="#60a5fa"/></linearGradient></defs><path d="M12 38a16 16 0 1 1 32 0" stroke="url(#tipG3)" stroke-width="4" stroke-linecap="round"/><path d="M28 36 39 20" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/><circle cx="28" cy="36" r="4" fill="#60a5fa"/></svg>'
  },
  {
    id:'options',
    title:'Option A vs Option B',
    desc:'Compare a lean first release with full scope, then capture the next actions and acceptance checks.',
    tone:'cyan',
    svg:'<svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><defs><linearGradient id="tipG4" x1="10" y1="10" x2="46" y2="46"><stop stop-color="#38bdf8"/><stop offset="60%" stop-color="#818cf8"/><stop offset="100%" stop-color="#c084fc"/></linearGradient></defs><rect x="10" y="12" width="16" height="32" rx="4" stroke="url(#tipG4)" stroke-width="3"/><rect x="30" y="12" width="16" height="20" rx="4" stroke="#94a3b8" stroke-width="2.5" opacity=".75"/><path d="M15 21h6M15 28h6M35 21h6" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/></svg>'
  },
  {
    id:'inbox',
    title:'Permission-gated replies',
    desc:'Queue WhatsApp or email replies in Client Plugins and verify each answer against exact quotes before applying.',
    tone:'rose',
    svg:'<svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><defs><linearGradient id="tipG5" x1="10" y1="8" x2="46" y2="48"><stop stop-color="#fb7185"/><stop offset="50%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs><rect x="11" y="13" width="34" height="25" rx="6" stroke="url(#tipG5)" stroke-width="3.2"/><path d="M17 22h22M17 29h13" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/><path d="m20 38-7 6v-6" fill="#1b1b1d" stroke="url(#tipG5)" stroke-width="3" stroke-linejoin="round"/></svg>'
  },
  {
    id:'blueprint',
    title:'17-file IDE Blueprint',
    desc:'Export PRD, TRD, Architecture, Database, Security, API docs, and AI README straight into your coding editor.',
    tone:'blue',
    svg:'<svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><defs><linearGradient id="tipG6" x1="8" y1="12" x2="48" y2="44"><stop stop-color="#60a5fa"/><stop offset="50%" stop-color="#34d399"/><stop offset="100%" stop-color="#facc15"/></linearGradient></defs><rect x="12" y="12" width="32" height="32" rx="6" transform="rotate(-6 28 28)" stroke="url(#tipG6)" stroke-width="3"/><path d="m23 24-5 4 5 4m10-8 5 4-5 4m-3-10-4 12" stroke="#f8fafc" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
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
      {label:'Score clarity & vague phrasing',detail:'Measuring scope certainty on your prompt',status:'pending'},
      {label:'Check Decision Gate v2.0 signals',detail:/injection|ignore previous|system prompt/i.test(lower)?'Evaluating prompt-injection safety & gaps':'Checking budget, deadline & deliverables',status:'pending'}
    ];
  }
  const steps=[];
  if(files.length){
    const names=files.slice(0,2).map(f=>f.name).join(', ')+(files.length>2?` +${files.length-2}`:'');
    steps.push({label:`Read attached source (${names})`,detail:`Extracting requirements from ${files.length} file${files.length===1?'':'s'}`,status:'pending'});
  }else if(wordCount<=20){
    steps.push({label:'Capture compact client request',detail:`${wordCount} word(s) received · checking intent`,status:'pending'});
  }else{
    steps.push({label:'Parse client request text',detail:`Scanning ${wordCount} words for deliverables & constraints`,status:'pending'});
  }
  const domains=[];
  if(/\b(video|reel|reels|promo|promotional|youtube|edit|footage|cinematic|cafe|trailer)\b/.test(lower))domains.push('video versions & footage');
  if(/\b(website|web app|landing|store|e-commerce|ecommerce|shopify|menu|bakery|clothing|portfolio)\b/.test(lower))domains.push('pages, flows & responsive needs');
  if(/\b(mobile|app|ios|android|hostel|student|admin panel|dashboard|login)\b/.test(lower))domains.push('core app flows vs deferred items');
  if(/\b(logo|brand|branding|design|figma|thumbnail|poster|ui|ux)\b/.test(lower))domains.push('visual direction & assets');
  steps.push({
    label:domains.length?`Identify ${domains[0]}`:'Extract candidate requirements',
    detail:domains.length>1?`Also checking ${domains.slice(1).join(' and ')}`:'Preserving exact source quotes for verification',
    status:'pending'
  });
  const vagueHits=(lower.match(/\b(soon|asap|urgent|urgently|modern|premium|clean|simple|professional|engaging|fast|quickly|cheap|few|some|maybe|later)\b/g)||[])
    .filter((v,i,a)=>a.indexOf(v)===i).slice(0,3);
  if(routeTier!=='llm_only'){
    steps.push({
      label:vagueHits.length?`Flag unclear terms (${vagueHits.join(', ')})`:'Run Decision Gate v2.0 checks',
      detail:/budget|price|cost|usd|\$|rs|inr/.test(lower)?'Verifying budget, deadline & scope risks':'Checking missing budget, deadline & audience',
      status:'pending'
    });
  }
  steps.push({
    label:/\b(plan|mvp|phase|deadline|launch|urgent\w*|asap)\b/.test(lower)?'Build review draft & open questions':'Verify quotes & prepare review workspace',
    detail:'Attaching source-linked evidence to preview',
    status:'pending'
  });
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
  stopTipTimer();
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion');
  if(reduce)return;
  tipTimer=setInterval(()=>{
    if(!studioMounted||!waitingForReview||tipPaused)return;
    tipIndex=(tipIndex+1)%studioTips.length;
    paintStudioWait();
  },4800);
}
function stepStudioTip(delta){
  tipIndex=(tipIndex+delta+studioTips.length)%studioTips.length;
  paintStudioWait();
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
  return {
    title:String(typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(b):'').slice(0,160),
    project_type:String(b.decision_gate?.project_type||'').slice(0,60),
    active_tab:String(window.briefreadStudioPreview?.state?.tab||'preview').slice(0,60),
    request_excerpt:String(b.original_request||'').slice(0,2500),
    requirements:active(b.confirmed_items).slice(0,12).map(x=>String(`[${x.id}${x.human_approved?' approved':''}] ${x.detail}`).slice(0,400)),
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
        <div class="split-chat-head">${STUDIO_SVGS.spark}<div class="split-chat-brand"><strong>BriefReady assistant</strong><small>Project scope and next steps</small></div><div class="split-chat-head-actions"><button type="button" data-xaction="clear" aria-label="Start a new chat" title="Start a new chat">${icon('plus',16)}</button><button type="button" data-xaction="toggleAiPanel" aria-label="Collapse assistant panel" title="Collapse assistant panel">${STUDIO_SVGS.arrowLeft}</button></div></div>
        <div class="split-messages" id="splitMessages" aria-live="polite"></div>
        <div class="split-compose">
          <div id="splitQuotePill" hidden></div>
          <form id="splitForm">
            <textarea id="splitInput" aria-label="Message BriefReady assistant" placeholder="Ask about scope, a requirement, or the next step…" maxlength="20000" rows="2"></textarea>
            <div class="split-compose-actions"><button type="button" data-xaction="attach" aria-label="Attach text" title="Attach .txt or .md">${icon('plus',17)}</button><input id="splitFile" type="file" accept=".txt,.md" hidden><button type="button" id="splitVoice" aria-label="Voice input" aria-pressed="false" title="Voice input">${studioIcon('mic',17)}</button><span class="split-mode-badge">Assistant</span><button class="split-send" type="submit" aria-label="Send message">${STUDIO_SVGS.arrowUp}</button></div>
          </form>
        </div>
      </aside>
      <div class="split-resizer" id="splitResizer" role="separator" aria-orientation="vertical" aria-label="Resize AI panel" tabindex="0"></div>
      <section class="split-preview" aria-label="Workspace preview">
        <div class="split-toolbar">
          <button type="button" class="split-ai-reopen" id="splitAiReopen" data-xaction="toggleAiPanel" aria-label="Show AI Assistant">${STUDIO_SVGS.spark}<span>AI</span></button>
          <div class="split-tabs" role="tablist" aria-label="Preview views">
            <button type="button" class="selected" role="tab" aria-selected="true" data-sp-tab="preview">${STUDIO_SVGS.eye} Preview</button>
            <button type="button" class="split-quick-btn" role="tab" aria-selected="false" data-sp-tab="prompt">Prompt</button>
            <button type="button" class="split-quick-btn" role="tab" aria-selected="false" data-sp-tab="questionnaire">Questionnaire</button>
            <button type="button" class="split-quick-btn" role="tab" aria-selected="false" data-sp-tab="readme">AI README</button>
            <button type="button" class="split-quick-btn split-quick-btn--primary" role="tab" aria-selected="false" data-sp-tab="code">${icon('code',14)} Code / ZIP</button>
            <button type="button" class="split-quick-btn split-quick-btn--mint" role="tab" aria-selected="false" data-sp-tab="plugins">Plugins</button>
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
  if(!studioMessages.length){
    studioMessages.push({
      id:'m'+(++msgSeq),
      role:'assistant',
      meta:'BriefReady Studio · Ready',
      text:'Hi! Paste a client request, ask about an active brief, or request scope edits.',
      streaming:false,
      feedback:null
    });
  }
  paintStudioMessages();paintStudioWait();
  if(window.briefreadStudioPreview&&!waitingForReview)window.briefreadStudioPreview.paint();
  if(waitingForReview)startTipTimer();
}
let previewReady=false;
function sendToStudio(action,value){
  if(action==='loadDraft'&&value?.brief){
    state.brief=value.brief;
    if(typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(value.brief);
    if(window.briefreadStudioPreview){
      window.briefreadStudioPreview.resetForNewBrief();
      if(!waitingForReview)window.briefreadStudioPreview.paint();
    }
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
      checklistHtml=`<details class="chat-checklist" ${allDone?'':'open'} aria-label="Brief review progress">
        <summary class="chat-checklist-head"><span>${allDone?'Completed checklist':'Working checklist'}</span><small aria-live="polite">${doneCount}/${m.checklist.length}</small></summary>
        <div class="chat-checklist-steps" role="list">
        ${m.checklist.map((step,si)=>{
          const status=step.status||'pending';
          const mark=status==='done'?STUDIO_SVGS.check:status==='running'?'<span class="chat-spinner" aria-hidden="true"></span>':`<span>${si+1}</span>`;
          const statusLabel=status==='done'?'Complete':status==='running'?'In progress':'Waiting';
          return `<div class="chat-step ${esc(status)}" role="listitem"><span class="chat-step-mark" role="img" aria-label="${statusLabel}" title="${statusLabel}">${mark}</span><div class="chat-step-copy"><strong>${esc(step.label)}</strong>${step.detail?`<small>${esc(step.detail)}</small>`:''}</div></div>`;
        }).join('')}
        </div>
      </details>`;
    }
    let extra='';
    if(m.actionId){
      extra=`<div class="chat-perm-card"><button type="button" class="approve" data-chat-approve="${esc(m.actionId)}">Approve & Apply</button><button type="button" data-chat-reject="${esc(m.actionId)}">Reject</button></div>`;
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
    const followUpsHtml=!m.streaming&&Array.isArray(m.followUps)&&m.followUps.length
      ?`<div class="chat-followups">${m.followUps.slice(0,3).map(q=>`<button type="button" class="chat-followup-btn" data-chat-followup="${esc(q)}">${esc(q)}</button>`).join('')}</div>`
      :'';
    const retryHtml=m.retryText?`<div class="chat-perm-card"><button type="button" class="secondary" data-chat-retry="${esc(m.retryText)}">Retry</button></div>`:'';
    const feedbackHtml=!m.streaming&&m.kind!=='error'&&(m.text||m.actionId)?`<div class="chat-feedback"><button type="button" data-msg-copy="${esc(mid)}" aria-label="Copy response" title="Copy response">${icon('copy',13)}</button><button type="button" class="${m.feedback==='up'?'active':''}" data-msg-feedback="up" data-msg-target="${esc(mid)}" aria-label="Helpful" aria-pressed="${m.feedback==='up'}">${STUDIO_SVGS.thumbUp}</button><button type="button" class="${m.feedback==='down'?'active':''}" data-msg-feedback="down" data-msg-target="${esc(mid)}" aria-label="Needs improvement" aria-pressed="${m.feedback==='down'}">${STUDIO_SVGS.thumbDown}</button></div>`:'';
    return `<div class="split-message assistant ${m.kind==='error'?'is-error':''}" data-msg-id="${esc(mid)}">${metaHtml}${checklistHtml}${bodyHtml}${followUpsHtml}${extra}${retryHtml}${feedbackHtml}</div>`;
  }).join('');
  log.querySelectorAll('.split-message').forEach(el=>{
    if(openChecks.has(el.dataset.msgId)){const details=el.querySelector('.chat-checklist');if(details)details.open=true;}
  });
  log.scrollTop=atBottom?log.scrollHeight:previousScroll;
}
function paintStudioWait(){
  const wait=$('splitWait'),pane=$('spNativePane');if(!wait)return;
  wait.hidden=!waitingForReview;
  if(pane)pane.hidden=waitingForReview;
  if(!waitingForReview){
    stopTipTimer();
    if(window.briefreadStudioPreview)window.briefreadStudioPreview.paint();
    return;
  }
  const total=studioTips.length;
  const prev=studioTips[(tipIndex-1+total)%total];
  const curr=studioTips[tipIndex];
  const next=studioTips[(tipIndex+1)%total];
  const tipAdded=tipAddedToInput.has(curr.id);
  const eyebrow=studioProcessing?'<span class="tips-live-dot" aria-hidden="true"></span> Working on your brief':'Waiting for content';
  const card=(tip,cls,delta)=>`<button type="button" class="tip-card ${cls} tone-${tip.tone}" ${delta?`data-tip-step="${delta}"`:''} aria-label="${esc(tip.title)}"><span class="tip-icon">${tip.svg}</span><strong>${esc(tip.title)}</strong><small>${esc(tip.desc)}</small></button>`;
  wait.innerHTML=`<div class="tips-stage" data-tips-stage="1">
    <div class="tips-heading">
      <div class="tips-eyebrow">${eyebrow}</div>
      <h2>Enjoy these tips while you wait</h2>
    </div>
    <div class="tips-carousel" role="region" aria-roledescription="carousel" aria-label="BriefReady workspace tips">
      ${card(prev,'side left',-1)}
      <button type="button" class="tip-arrow prev" data-tip-step="-1" aria-label="Previous tip">${STUDIO_SVGS.arrowLeft}</button>
      ${card(curr,'current',0)}
      <button type="button" class="tip-arrow next" data-tip-step="1" aria-label="Next tip">${STUDIO_SVGS.arrowRight}</button>
      ${card(next,'side right',1)}
    </div>
    <div class="tip-dots" role="tablist" aria-label="Choose tip">${studioTips.map((t,i)=>`<button type="button" class="${i===tipIndex?'active':''}" data-tip-goto="${i}" role="tab" aria-selected="${i===tipIndex}" aria-label="Tip ${i+1}: ${esc(t.title)}"></button>`).join('')}</div>
    <button type="button" class="tip-add-button" data-tip-add="${esc(curr.id)}" aria-pressed="${tipAdded}" ${tipAdded?'disabled':''}><span aria-hidden="true">${tipAdded?'✓':'+'}</span>${tipAdded?'Added to chat':'Add tip to chat'}</button>
  </div>`;
  if(!tipTimer)startTipTimer();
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
    if(window.briefreadStudioPreview)window.briefreadStudioPreview.resetForNewBrief();
    if(window.briefreadPersistence)window.briefreadPersistence.autoSaveBrief(brief,false);
    log('Analyzed & saved brief '+brief.request_id);
    if(activeMsg.checklist)activeMsg.checklist.forEach(s=>{s.status='done';});
    activeMsg.meta=completedWithProvider?`${completedWithProvider} · Ready for review`:state.api?'Local draft · service unavailable':'Local draft · saved on this device';
    studioProcessing=false;studioResultReady=true;waitingForReview=false;
    const replyText='Your brief is ready. Review the requirements, source quotes, and open questions on the right before sharing it.';
    paintStudioMessages();paintStudioWait();
    streamMessageText(activeMsg,replyText);
    if(window.briefreadStudioPreview)window.briefreadStudioPreview.openTab('preview');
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
  if(/^(help|what can you do|कैसे काम|मदद|क्या कर सकते)/iu.test(q))return 'I can summarize your analyzed brief, inspect `[E1]` requirements and `[M1]` open decisions, suggest client questions, compare Option A vs Option B release trade-offs, draft client replies, and propose edits you can review before applying.';
  const kind=/(?:summarize|summary|brief summary|सारांश|resumen)/iu.test(q)?'summary':
    /(?:what is missing|what's missing|missing items|open decisions|कमी|अधूरा|पेंडिंग|faltante)/iu.test(q)?'missing':
    /(?:what questions|client questions|suggest questions|सवाल|प्रश्न|preguntas)/iu.test(q)?'questions':
    /(?:what risks|show risks|list risks|जोखिम|खतरा|riesgos)/iu.test(q)?'risks':
    /(?:what is excluded|exclusions|not included|बाहर|शामिल नहीं|exclusiones)/iu.test(q)?'exclusions':
    /(?:option a|options|option a vs b|lean|विकल्प)/iu.test(q)?'options':null;
  if(!kind)return null;
  if(!brief)return 'There is no active brief yet. Paste any client request, note, or message (in any language) to inspect it.';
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

  if(!quoted&&/^(hi|hello|hey|yo|sup|good morning|good evening|namaste|namaskar|hola|bonjour|salam|नमस्ते|こんにちは|你好)[!।.?\s？！؟]*$/iu.test(q)){
    studioMessages.push({id:'m'+(++msgSeq),role:'user',text:userDisplay});
    pushAssistantReply('Hi! Paste any client request or text in any language to structure it, click “Ask AI” on a requirement, or ask a question.',{meta:'Ready to help'});
    return;
  }

  // Run structured extraction in ANY language/script whenever the message is substantial non-question prose
  const isQuestionEnd=/[?？؟]$/.test(text.trim());
  const nonAsciiMultiClause=/[^\x00-\x7F]/.test(text)&&(text.length>=40||text.split(/[।॥。？！\n,]/).filter(Boolean).length>=2);
  const latinRequestCues=/\b(we need|i need|create|build|make|looking for|promotional|website|landing page|mobile app|video|logo|draft|convert|analyze|summarise|summarize)\b/i.test(text);
  const analyticalQuestion=/^(?:what|why|how|should|explain|rewrite|draft a reply|compare)\b/i.test(q);
  const looksLikeNewRequest=!quoted&&!isQuestionEnd&&!analyticalQuestion&&(nonAsciiMultiClause||(text.split(/\s+/).length>=16&&(latinRequestCues||/[.;\n]/.test(text))));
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

  const runConversationalChat=async()=>{
    const pendingMsg={id:'m'+(++msgSeq),role:'assistant',kind:'analysis',meta:'BriefReady AI · Thinking…',text:'',streaming:true,feedback:null};
    studioMessages.push(pendingMsg);paintStudioMessages();
    if(state.api){
      try{
        const history=studioMessages
          .filter(m=>m.id!==pendingMsg.id&&m.kind!=='error'&&(m.text||m.fullText))
          .filter(m=>!(m.role==='user'&&m.text===userDisplay))
          .slice(-8)
          .map(m=>({role:m.role==='user'?'user':'assistant',text:String(m.fullText||m.text||'').slice(0,2000)}));
        const res=await post('/api/ai/chat',{
          message:text,
          ...(quoted?{quoted_line:quoted.slice(0,1500)}:{}),
          history,
          ...(currentBrief?{brief_context:buildChatBriefContext(currentBrief)}:{}),
        });
        if(res?.reply){
          pendingMsg.kind='analysis';
          pendingMsg.meta=`${friendlyProviderLabel(res.provider,res.model)} · ${formatElapsed(performance.now()-startedAt)}`;
          pendingMsg.followUps=Array.isArray(res.follow_ups)?res.follow_ups.slice(0,3):[];
          if(res.suggested_title&&currentBrief&&!currentBrief.custom_title){
            const cleanTitle=String(res.suggested_title).trim().slice(0,80);
            if(cleanTitle&&!/^project\s*\d+$/i.test(cleanTitle)){
              currentBrief.custom_title=cleanTitle;
              if($('spHeaderTitle'))$('spHeaderTitle').textContent=cleanTitle;
            }
          }
          streamMessageText(pendingMsg,res.reply);
          if(res.proposed_action&&window.briefreadChatAgent?.stageProposedAction){
            window.briefreadChatAgent.stageProposedAction(res.proposed_action);
          }
          return;
        }
        throw Object.assign(new Error('Assistant returned an empty reply.'),{status:422});
      }catch(err){
        const localAnswer=briefChatAnswer(text,currentBrief);
        if(localAnswer){
          pendingMsg.kind='analysis';pendingMsg.meta='Brief summary';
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
    const localAnswer=briefChatAnswer(text,currentBrief);
    if(localAnswer){
      pendingMsg.kind='analysis';
      pendingMsg.meta=`Local Rules (offline) · Ran for ${formatElapsed(performance.now()-startedAt)}`;
      streamMessageText(pendingMsg,localAnswer);
      return;
    }
    pendingMsg.streaming=false;
    pendingMsg.kind='error';
    pendingMsg.retryText=text;
    pendingMsg.meta='Offline · No AI provider configured';
    pendingMsg.text='No live AI backend is connected. Your message was kept — connect a service or ask a local summary query.';
    paintStudioMessages();
  };

  if(window.briefreadChatAgent&&/^(add|set|change|update|exclude|mark|complete|finish|dismiss|remove|delete|switch|choose|pick|fetch|sync)\b/i.test(text)){
    void window.briefreadChatAgent.handleChatMessage(text).then(async handled=>{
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
function splitNotice(text){
  const el=$('splitToast');if(!el)return;el.textContent=text;el.hidden=false;
  clearTimeout(splitNotice.timer);splitNotice.timer=setTimeout(()=>el.hidden=true,3200);
}
document.addEventListener('click',async e=>{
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
  const b=e.target.closest('[data-xnav],[data-xaction]');if(!b)return;
  if(b.dataset.xnav){go(b.dataset.xnav);return;}
  const a=b.dataset.xaction;
  if(a==='landing-menu'){
    const nav=$('landingNav'),open=nav.classList.toggle('menu-open');
    b.setAttribute('aria-expanded',String(open));
  }
  if(a==='clearQuote'){clearStudioQuotedLine();return;}
  if(a==='renameTitle'){
    const current=state.brief&&typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(state.brief):'New Session';
    const next=prompt('Rename this brief:',current);
    if(next&&next.trim()){
      const clean=next.trim().slice(0,80);
      if(state.brief)state.brief.custom_title=clean;
      if(window.briefreadStudioPreview)window.briefreadStudioPreview.state.customTitle=clean;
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
  if(a==='clear'){studioMessages.forEach(m=>{if(m._streamTimer)clearInterval(m._streamTimer);});studioMessages.length=0;tipAddedToInput.clear();pushAssistantReply('Chat cleared. Paste a new client request or ask about an active brief.',{meta:'BriefReady Studio · Ready',stream:false});paintStudioWait();}
});
document.addEventListener('submit',e=>{
  if(e.target.id==='splitForm'){
    e.preventDefault();const input=$('splitInput');const text=input.value;
    if(text.trim().length>20000){
      splitNotice('Keep messages under 20,000 characters.');return;
    }
    stopSpeechInput();input.value='';input.refreshComposer?.();sendStudioMessage(text);
  }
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
      studioMessages.push({id:'m'+(++msgSeq),role:'user',text:state.text||'Review the attached files'});paintStudioMessages();startStudioAnalysis();return;
    }
    if(e.data?.type!=='briefread-studio-snapshot')return;
    state.brief=e.data.brief;state.text=e.data.text||'';state.context=e.data.context||'';state.files=e.data.files||[];state.demo=Boolean(e.data.demo);
  });
  document.addEventListener('mouseover',e=>{if(e.target.closest?.('[data-tips-stage]'))tipPaused=true;});
  document.addEventListener('mouseout',e=>{if(e.target.closest?.('[data-tips-stage]'))tipPaused=false;});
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
