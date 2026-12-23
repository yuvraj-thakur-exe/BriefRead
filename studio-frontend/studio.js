/* BriefRead Scoping Studio */
const paths = {
  plus:'<path d="M12 5v14M5 12h14"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  scan:'<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M8 9h8M8 13h8M8 17h5"/>',
  file:'<path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v6h5M8 13h8M8 17h6"/>',
  gauge:'<path d="M4 18a9 9 0 1 1 16 0M12 14l5-6"/><circle cx="12" cy="15" r="1.5"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>',
  list:'<path d="m3 7 2 2 3-4M11 7h10M3 15l2 2 3-4M11 15h10"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  chat:'<path d="M4 5h16v12H9l-5 4zM8 9h8M8 13h5"/>',
  compare:'<path d="M4 7h15l-4-4m5 14H5l4 4M19 7l-4 4M5 17l4-4"/>',
  code:'<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  activity:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-.6 2.5-2 .9-2.2-1.2-2 3.5 1.9 1.7v2.4l-1.9 1.7 2 3.5 2.2-1.2 2 .9L9 21h4l.6-2.5 2-.9 2.2 1.2 2-3.5-1.9-1.7v-2.4l1.9-1.7-2-3.5-2.2 1.2-2-.9L13 3z"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3h.01"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  up:'<path d="M7 17 18 6M8 6h10v10"/>',
  play:'<path d="m8 5 12 7-12 7z"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m8 12 3 3 5-6"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>'
};
function icon(name,size=18){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.file}</svg>`;}
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const title=value=>String(value||'other').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const ACRONYM_MAP={b2b:'B2B',b2c:'B2C',saas:'SaaS',ai:'AI',ui:'UI',ux:'UX',api:'API',mvp:'MVP',crm:'CRM',erp:'ERP',seo:'SEO',pdf:'PDF',ios:'iOS',ecommerce:'E-Commerce',cms:'CMS',qa:'QA',sdk:'SDK',sql:'SQL',ci:'CI',cd:'CD'};
function smartWordCase(w){const low=String(w||'').toLowerCase();return ACRONYM_MAP[low]||(w?w[0].toUpperCase()+w.slice(1).toLowerCase():'');}
function generateSmartBriefTitle(brief){
  if(!brief)return 'New Session';
  if(brief.custom_title&&String(brief.custom_title).trim())return String(brief.custom_title).trim();
  const req=String(brief.original_request||'').trim();
  const lower=req.toLowerCase();
  const stop=new Set(['we','need','want','create','build','make','for','our','the','and','that','this','with','can','will','have','some','few','more','into','from','should','would','could','able','very','just','also','too','now','new','good','modern','engaging','professional','cinematic','simple','clean','fast','quick','quickly','urgent','urgently','premium','great','best','awesome','hello','hi','please','help','us','me','my','a','an','to','of','in','on','at','by','it','is','are','be','as','or','like','about','they','them','their','there','what','which','where','when','who','how']);
  const pt=String(brief.decision_gate?.project_type||'').replaceAll('_',' ').trim();
  const has=(rx)=>rx.test(lower);
  const pickSubject=()=>{
    const patterns=[
      /\bfor\s+(?:our|the|a|an|my)?\s*(?:new\s+)?([a-z0-9][a-z0-9\s-]{2,28}?)(?=[.,;!?]|\s+(?:with|that|where|and|to|it|we|so|which|in)\b|$)/i,
      /\bwhere\s+([a-z0-9]+\s+(?:can\s+)?[a-z0-9]+(?:\s+[a-z0-9]+){0,2})/i,
    ];
    for(const rx of patterns){
      const m=req.match(rx);
      if(m){
        const raw=(m[1]||'').trim();
        const cleaned=raw.split(/\s+/).filter(w=>w.length>1&&!stop.has(w.toLowerCase())).slice(0,3);
        if(cleaned.length)return cleaned.map(smartWordCase).join(' ');
      }
    }
    return '';
  };
  let core='Project Brief';
  if(has(/\be-?commerce|online store|shop\b/))core='E-Commerce Website';
  else if(has(/\blanding page\b/))core='Landing Page';
  else if(has(/\bportfolio\b/))core='Portfolio Website';
  else if(has(/\bwebsite|web app|site\b/))core='Website';
  else if(has(/\bpromotional video|promo video\b/))core='Promo Video';
  else if(has(/\breels?|shorts?\b/))core='Social Reels';
  else if(has(/\byoutube\b/)&&has(/\bvideo|edit\b/))core='YouTube Video';
  else if(has(/\bvideo|trailer|film\b/))core='Video Production';
  else if(has(/\bmobile app|ios|android|\bapp\b/))core='Mobile App';
  else if(has(/\blogo\b/))core='Logo Design';
  else if(has(/\bbrand(?:ing)?\b/))core='Brand Identity';
  else if(has(/\bthumbnail\b/))core='Thumbnail Pack';
  else if(has(/\bdashboard|admin panel\b/))core='Admin Dashboard';
  else if(pt&&pt!=='other')core=title(pt);
  const subject=pickSubject();
  if(subject&&!core.toLowerCase().includes(subject.toLowerCase())){
    return `${subject} ${core}`.replace(/\s+/g,' ').trim().slice(0,54);
  }
  const tokens=req.replace(/[^a-zA-Z0-9\s-]/g,' ').split(/\s+/).filter(w=>w.length>2&&!stop.has(w.toLowerCase()));
  const unique=[...new Set(tokens.map(smartWordCase))].slice(0,4);
  return unique.length?unique.join(' ').slice(0,54):core;
}
const samples=[
  {name:'E-commerce website',sub:'Online store · Website',cat:'Websites',level:'Standard',tags:['Catalog','Mobile','Contact'],icon:'globe',text:'We need a modern e-commerce website for our clothing brand. It should look premium, load quickly, and work well on mobile. Customers should be able to browse products and contact us. We want it launched soon. We will provide product photos and the logo.'},
  {name:'Promotional video',sub:'Campaign · Video',cat:'Video',level:'Fast track',tags:['Social cuts','Logo','Footage'],icon:'layers',text:'Create an engaging promotional video for our new cafe. Make it cinematic and professional. We need a few versions for social media and want it urgently. We can share some phone footage and the cafe logo.'},
  {name:'Student hostel app',sub:'Product · Mobile',cat:'Mobile',level:'Complex',tags:['Discovery','Compare','Admin'],icon:'phone',text:'Build an app where students can discover nearby hostels, compare them, and contact hostel owners. It should be simple to use. We need an admin panel too. Payment can be considered later. We have some sample hostel data in a spreadsheet.'},
  {name:'SaaS brand identity',sub:'Visual system · Design',cat:'Design',level:'Standard',tags:['Logo','Typography','Palette'],icon:'layers',text:'We are launching a B2B invoicing SaaS and need a clean, trustworthy visual identity. Include logo variations, color palette, typography guidelines, and social media banner templates. Launch is next quarter.'},
  {name:'YouTube documentary edit',sub:'Long-form · Video',cat:'Video',level:'Standard',tags:['15 min cut','Captions','Thumbnail'],icon:'play',text:'Edit a 15-minute documentary video from 3 hours of raw interview and B-roll footage. Add subtle motion graphics, clean audio mixing, burned-in captions for shorts, and one thumbnail concept.'},
  {name:'B2B analytics dashboard',sub:'Web app · SaaS',cat:'Websites',level:'Complex',tags:['Roles','CSV export','Charts'],icon:'grid',text:'Build an internal web dashboard where our sales team can view regional pipeline CSV imports, filter by quarter, assign lead owners, and export clean PDF summaries. Authentication is required.'},
  {name:'Restaurant landing page',sub:'Hospitality · Website',cat:'Websites',level:'Lean MVP',tags:['Menu','Hours','Booking link'],icon:'globe',text:'Design a warm one-page website for our neighborhood bakery featuring our daily menu, opening hours, photo gallery, map directions, and a WhatsApp pre-order button.'},
  {name:'AI support triage flow',sub:'Automation · AI',cat:'AI & Automation',level:'Standard',tags:['Routing','Draft replies','Privacy'],icon:'code',text:'Set up an automated support triage workflow that classifies incoming email tickets into billing, bug, or general questions and drafts replies for human agents to review before sending.'}
];
let sampleCategoryFilter='All';
let savedSearchQuery='';
let savedTypeFilter='all';
let savedSortOrder='newest';
const reviewNavItems=[
  ['overview','Brief overview','grid'],
  ['evidence','Evidence','scan'],
  ['decision','Decisions','gauge'],
  ['questions','Client questions','chat'],
  ['research','Web research','globe']
];
const groups=[
  ['Workspace',[['new','New brief','plus'],['saved','My briefs','folder'],['samples','Sample gallery','layers'],['dashboard','Dashboard','grid']]],
  ['Tools',[['plugins','Client plugins','chat'],['freelance','Freelance workspace','file']]],
  ['Delivery',[['tasks','Task plan','list'],['dod','Definition of Done','check'],['changes','Change orders','compare'],['blueprint','IDE Blueprint','code'],['exports','Export center','download']]],
  ['General',[['settings','Settings','settings'],['permissions','Permissions','shield'],['policies','Policies & terms','file'],['help','Help & guide','help']]]
];
const pages=Object.fromEntries([...groups.flatMap(([,items])=>items.map(([id,name])=>[id,name])),...reviewNavItems.map(([id,name])=>[id,name])]);
pages.studio='Brief studio';
pages.welcome='Start';
pages.cms='Owner Vault';
pages.share='Shared brief';
let evidenceFilter='all';
Object.assign(pages,{onboarding:'Welcome setup',signin:'Sign in',signup:'Sign up',account:'Profile & preferences'});
const legacyComposerPages=new Set(['playground','images','video','audio','teacher','activity']);
function resolvePage(page){if(page==='activity')return 'dashboard';return legacyComposerPages.has(page)?'new':pages[page]?page:'new';}
const studioComposerPages=new Set(['new']);
const independent=new Set([...studioComposerPages,'samples','saved','settings','permissions','cms','help','dashboard','plugins']);
const storageKey='briefread.studio.projects.v1';
function readLocal(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function writeLocal(key,value){localStorage.setItem(key,JSON.stringify(value));}
const defaultApiOrigin='https://briefread-api.vercel.app';
const state={page:'new',text:'',context:'',files:[],brief:null,demo:false,saved:readLocal(storageKey,[]),events:[],api:readLocal('briefread.studio.api',defaultApiOrigin),research:null,change:null,blueprint:null,health:null,gate:null,busy:false};
let toastTimer;
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);}
function log(message){
  const entry=window.briefreadPersistence?window.briefreadPersistence.recordHistory(message):{message,time:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})};
  state.events.unshift(entry);
}
function renderNav(){renderStudioNav();}
const NAV_STACK_KEY='briefread.nav.history.v1';
function readNavStack(){try{const s=JSON.parse(sessionStorage.getItem(NAV_STACK_KEY)||'[]');return Array.isArray(s)?s:[];}catch{return [];}}
function writeNavStack(stack){try{sessionStorage.setItem(NAV_STACK_KEY,JSON.stringify(stack.slice(-30)));}catch{}}
function readLastNonStudio(){
  const stack=readNavStack();
  for(let i=stack.length-1;i>=0;i--){
    if(stack[i]?.page&&stack[i].page!=='studio'&&stack[i].page!=='share'&&pages[stack[i].page])return stack[i];
  }
  return {page:'new',filter:'all',tab:'preview'};
}
let lastNonStudioPage=readLastNonStudio().page;
let shareTokenRoute='';
function parseHashRoute(rawHash){
  const clean=String(rawHash||'').replace(/^#/,'');
  if(clean.startsWith('share/')){
    shareTokenRoute=clean.slice(6).replace(/[^a-zA-Z0-9_-]/g,'');
    return 'share';
  }
  shareTokenRoute='';
  return resolvePage(clean);
}
function syncDocumentTitle(page){
  const label=pages[page]||'Scoping Studio';
  document.title=`${label} — BriefRead`;
}
function go(page,opts={}){
  if(typeof page==='string'&&page.startsWith('share/')){
    shareTokenRoute=page.slice(6).replace(/[^a-zA-Z0-9_-]/g,'');
    page='share';
  }
  if(legacyComposerPages.has(page))page='new';
  if(!pages[page])return;
  const prev=state.page;
  const stack=readNavStack();
  if(prev&&prev!==page){
    if(prev!=='studio'&&prev!=='share'){
      lastNonStudioPage=prev;
      const entry={page:prev,filter:evidenceFilter,galleryTab:typeof galleryTab==='string'?galleryTab:'samples',studioTab:window.briefreadStudioPreview?.state?.tab||'preview',briefId:state.brief?.request_id||''};
      const top=stack[stack.length-1];
      if(!top||top.page!==entry.page||top.filter!==entry.filter)stack.push(entry);
      writeNavStack(stack);
    }
  }
  const hashStr=page==='share'&&shareTokenRoute?'#share/'+shareTokenRoute:'#'+page;
  if(!opts.skipPush&&(prev!==page||location.hash!==hashStr)){
    history.pushState({page,shareToken:shareTokenRoute||''},'',hashStr);
  }
  state.page=page;
  syncDocumentTitle(page);
  closeMenu();
  render();
  window.scrollTo(0,0);
  $('content')?.scrollTo(0,0);
}
function goBackFromStudio(){
  const origin=readLastNonStudio();
  if(origin.filter)evidenceFilter=origin.filter;
  if(origin.galleryTab&&typeof galleryTab!=='undefined')galleryTab=origin.galleryTab;
  const target=origin.page&&origin.page!=='studio'&&pages[origin.page]?origin.page:'new';
  go(target);
}
function closeMenu(){$('sidebar').classList.remove('open');$('scrim').classList.remove('open');$('scrim').hidden=true;$('menuToggle').setAttribute('aria-expanded','false');}
function render(){
  if(typeof syncExperience==='function')syncExperience(state.page);
  if(state.page==='studio'){
    if(window.briefreadStudioPreview)window.briefreadStudioPreview.paint();
    return;
  }
  if(state.page==='welcome'||setupPages.has(state.page))return;
  renderNav();$('crumb').textContent=pages[state.page];
  document.querySelector('.app').classList.toggle('home-page',studioComposerPages.has(state.page));
  $('settingsTrigger').innerHTML=icon('settings',18);
  $('menuToggle').innerHTML=icon('menu',19);
  $('content').innerHTML=`<div class="br-view-enter">${studioComposerPages.has(state.page)?home():view()}</div>`;
  window.briefreadTheme?.initReveals?.($('content'));
  if(studioComposerPages.has(state.page))bindComposer();
}
function section(ic,name,sub){return `<div class="section-head"><span class="section-icon">${icon(ic,19)}</span><div><h2>${name}</h2><p>${sub}</p></div></div>`;}
function sampleCards(){return samples.map((s,i)=>`<button class="example" data-sample="${i}"><span class="example-icon i${i}">${icon(s.icon,20)}</span><span class="example-text"><strong>${s.name}</strong><small>${s.sub}</small></span>${icon('up',15)}</button>`).join('');}
function home(){return studioHome();}
function bindComposer(){bindStudioComposer();}
function updateAnalyse(){if($('analyse'))$('analyse').disabled=state.busy||(!state.text.trim()&&!state.files.length);}
function renderFiles(){if(!$('files'))return;$('files').innerHTML=state.files.map((f,i)=>`<div class="file-chip">${icon('file',15)}<span>${esc(f.name)} · ${Math.ceil(f.size/1024)} KB</span><button data-remove="${i}" aria-label="Remove file">${icon('close',15)}</button></div>`).join('');updateAnalyse();}
function addFiles(files){
  let error='';
  for(const f of files){
    if(state.files.some(x=>x.name===f.name&&x.size===f.size))continue;
    if(!/\.(pdf|docx|txt|md|csv|json|png|jpe?g|webp|mp3|wav|m4a|ogg|webm)$/i.test(f.name)||!f.size||f.size>10*1024*1024){error='Unsupported, empty, or oversized file. Maximum 10 MB per file.';continue;}
    if(state.files.length>=5||state.files.reduce((a,x)=>a+x.size,0)+f.size>20*1024*1024){error='Up to 5 files and 20 MB total are supported.';break;}
    state.files.push(f);
  }
  $('fileError').textContent=error;renderFiles();
}

function demoBrief(){
  return {
    schema_version:'1.0',request_id:'SAMPLE-001',original_request:samples[0].text,
    decision_gate:{project_type:'website',ambiguity_severity:3,has_clear_budget:false,has_hard_deadline:false,has_target_audience:false,has_deliverables:true,has_vague_adjectives:true,is_scope_creep_request:false},
    confirmed_items:[
      {id:'E1',category:'Deliverable',detail:'An e-commerce website for a clothing brand',source_quote:'We need a modern e-commerce website for our clothing brand.',verified:true},
      {id:'E2',category:'Functionality',detail:'Customers can browse products',source_quote:'Customers should be able to browse products and contact us.',verified:true},
      {id:'E3',category:'Functionality',detail:'Customers can contact the brand',source_quote:'Customers should be able to browse products and contact us.',verified:true},
      {id:'E4',category:'Platform',detail:'The website should work well on mobile',source_quote:'It should look premium, load quickly, and work well on mobile.',verified:true},
      {id:'E5',category:'Content',detail:'Client will provide product photos and logo',source_quote:'We will provide product photos and the logo.',verified:true}
    ],
    unclear_items:[
      {id:'U1',term:'look premium',reason:'Visual references and brand direction are needed.',source_quote:'It should look premium, load quickly, and work well on mobile.'},
      {id:'U2',term:'launched soon',reason:'No date or milestone has been specified.',source_quote:'We want it launched soon.'}
    ],
    missing_decisions:[
      {id:'M1',field:'Launch date',status:'To be confirmed',why_it_matters:'A date helps establish delivery milestones.'},
      {id:'M2',field:'Budget range',status:'To be confirmed',why_it_matters:'Budget guides the scope of the first release.'},
      {id:'M3',field:'Checkout requirements',status:'To be confirmed',why_it_matters:'Product browsing is specified, but purchasing is not.'}
    ],
    definition_of_done:[
      {id:'D1',text:'Visitors can browse the clothing product catalogue.',derived_from_item_ids:['E2']},
      {id:'D2',text:'Visitors can access a way to contact the brand.',derived_from_item_ids:['E3']},
      {id:'D3',text:'The website works on mobile devices.',derived_from_item_ids:['E4']}
    ],
    client_questions:[
      {id:'Q1',question:'What is the target launch date?',priority:'high',reason:'The request says “soon” without a date.',source_refs:['U2']},
      {id:'Q2',question:'Should customers be able to purchase products online?',priority:'high',reason:'Browsing is specified, while checkout is open.',source_refs:['E2','M3']},
      {id:'Q3',question:'Can you share visual references for the desired look?',priority:'medium',reason:'The word “premium” needs a shared definition.',source_refs:['U1']}
    ],
    risk_alerts:[{id:'R1',title:'Unconfirmed launch timeline',severity:'medium',reason:'Delivery estimates depend on a confirmed launch date.',source_quote:'We want it launched soon.'}],
    conflicts:[],validation_warnings:[],provider_metadata:{provider:'fake',model:'Curated sample',schema_version:'1.0'}
  };
}
async function api(path,options={}){
  const origin=state.api.replace(/\/+$/,'');
  const headers={...(options.headers||{})};
  const needsAuth=/^\/api\/(cms|briefs|workspaces|auth)(\/|$|\?)/.test(path);
  if(needsAuth){
    try{
      if(window.briefreadAuth?.getIdToken && !headers.Authorization && !headers.authorization){
        const token=await window.briefreadAuth.getIdToken();
        if(token)headers.Authorization='Bearer '+token;
      }
    }catch{}
  }
  let response;
  try{response=await fetch(origin+path,{cache:'no-store',signal:options.signal||AbortSignal.timeout(25000),...options,headers});}
  catch(fetchErr){
    const timedOut=fetchErr?.name==='TimeoutError'||fetchErr?.name==='AbortError';
    const e=new Error(timedOut?'Request timed out. Please try again.':'Cannot reach the analysis service. Check your connection.');
    e.status=timedOut?408:0;e.code=timedOut?'TIMEOUT':'NETWORK_ERROR';throw e;
  }
  const type=response.headers.get('content-type')||'';
  if(!type.includes('application/json')){
    const e=new Error('Unexpected response from service (HTTP '+response.status+').');e.status=response.status;throw e;
  }
  const data=await response.json();
  if(!response.ok){
    const e=new Error(data.error?.message||data.message||'The service returned HTTP '+response.status+'.');
    e.status=response.status;e.code=data.error?.code||'HTTP_'+response.status;throw e;
  }
  return data;
}
function post(path,body){return api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}
async function analyse(){
  if(state.busy||(!state.text.trim()&&!state.files.length))return;
  state.busy=true;updateAnalyse();$('analyse').textContent='…';
  const form=new FormData();form.set('original_request',state.text);
  if(state.context.trim())form.set('project_context',state.context.trim());
  state.files.forEach(file=>form.append('files',file,file.name));
  try{
    const [brief,gate]=await Promise.all([
      api('/api/extract',{method:'POST',body:form}),
      state.text.trim().length>=2?post('/api/ai/decision',{original_request:state.text}).catch(()=>null):Promise.resolve(null)
    ]);
    if(!brief.decision_gate||!Array.isArray(brief.confirmed_items))throw new Error('The service returned an unexpected brief format.');
    state.brief=brief;state.demo=false;state.files=[];resetResults();state.gate=gate;log('Analysed a brief');go('overview');toast('Analysis completed. Review the evidence.');
  }catch(error){
    if($('analysisError'))$('analysisError').innerHTML=`<div class="notice error" style="margin-top:12px">${esc(error.message)} Your input has been kept. <button class="attach" data-nav="settings">Open settings</button></div>`;
  }finally{
    state.busy=false;
    if($('analyse')){$('analyse').innerHTML=studioIcon('up',19);updateAnalyse();}
  }
}
function resetResults(){state.research=null;state.change=null;state.blueprint=null;state.gate=null;if(typeof deliveryState!=='undefined'){deliveryState.planKey='';deliveryState.planData=null;}}
function preview(){state.brief=demoBrief();state.demo=true;state.text=state.brief.original_request;state.context='';state.files=[];resetResults();log('Opened curated sample');go('overview');toast('Curated sample loaded.');}
function active(items){return (items||[]).filter(x=>!x.dismissed);}
function heading(name,description,action=''){return `<div class="view-head"><div><div class="eyebrow">${independent.has(state.page)?'WORKSPACE':'BRIEF WORKSPACE'}</div><h1>${name}</h1><p>${description}</p></div>${action}</div>`;}
function btn(label,action,ic='arrow',extra=''){return `<button type="button" class="secondary" data-action="${action}" ${extra}>${icon(ic,15)} ${label}</button>`;}
function tag(label,warn=false){return `<span class="tag ${warn?'warn':''}">${esc(label)}</span>`;}
function friendlyRouteLabel(route){
  if(route==='deterministic')return 'Local rules';
  if(route==='decision_only')return 'Quick triage';
  if(route==='llm_only')return 'Fast analysis';
  if(route==='decision_then_llm')return 'Deep check';
  return 'Smart routing';
}
function healthStatusCards(h){
  if(!h)return '';
  const isOk=String(h.status||'ok').toLowerCase()==='ok';
  const isOwner=typeof isCmsOwnerLocal==='function'&&isCmsOwnerLocal();
  const pools=(h.ai_key_pools||[]).map(p=>`<span class="tag ${p.healthy?'':'warn'}">${esc(p.pool)}: ${p.healthy?'healthy':'degraded'}</span>`).join(' ');
  const circuits=(h.circuits||[]).map(c=>`<span class="tag ${c.state==='CLOSED'?'':'warn'}">${esc(c.pool)}: ${esc(c.state)}</span>`).join(' ');
  return `<div class="view-stack" style="margin-top:12px">
    <div class="notice ${isOk?'':'error'}">${isOk?'All core scoping services are responding normally.':'One or more services need attention.'}</div>
    ${isOwner?`<div class="row" style="flex-wrap:wrap">${pools} ${circuits}</div><details class="dev-details"><summary>Diagnostics</summary><pre style="max-height:240px;overflow:auto;margin-top:8px">${esc(JSON.stringify(h,null,2))}</pre></details>`:''}
  </div>`;
}
function decisionSignalsPanel(b){
  const sig=b?.decision_2_signals||state.gate?.decision_2_signals;
  const gate=state.gate;
  if(!sig && !gate)return '';
  const pct=v=>Math.round(Math.max(0,Math.min(1,Number(v)||0))*100);
  const bars=sig?[
    ['Clear budget',sig.p_clear_budget,false],
    ['Hard deadline',sig.p_hard_deadline,false],
    ['Target audience',sig.p_target_audience,false],
    ['Deliverables stated',sig.p_deliverables,false],
    ['Vague phrasing risk',sig.p_vague_adjectives,true],
    ['Prompt injection risk',sig.p_prompt_injection,true]
  ]:[];
  return `<section class="card panel stack">
    <div class="row"><div class="grow"><h2>Scope confidence signals</h2><p class="muted">Automated intake clarity check & boundary verdict.</p></div>${gate?.verdict?tag('Status: '+title(gate.verdict),gate.verdict!=='allow'):''}</div>
    ${gate?.reason_codes?.length?`<div class="row" style="flex-wrap:wrap">${gate.reason_codes.map(c=>tag(c,true)).join('')}</div>`:''}
    ${bars.length?`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">${bars.map(([label,val,isRisk])=>{
      const p=pct(val);const color=isRisk?(p>=60?'#f28b82':'#8ce1cd'):(p>=52?'#8ce1cd':'#efd09b');
      return `<div class="quote" style="margin:0"><div class="row"><span class="grow" style="font-size:12px">${label}</span><strong style="font-size:12px">${p}%</strong></div><div style="height:6px;border-radius:99px;background:rgba(255,255,255,0.08);margin-top:6px;overflow:hidden"><div style="height:100%;width:${p}%;background:${color}"></div></div></div>`;
    }).join('')}</div>`:''}
  </section>`;
}
function briefSubnav(b){
  if(typeof embeddedPreview!=='undefined'&&embeddedPreview)return '';
  const openDec=active(b.missing_decisions).filter(x=>!(x.resolved_value||'').trim()).length;
  const counts={
    evidence:active(b.confirmed_items).length,
    decision:openDec,
    questions:active(b.client_questions).length
  };
  const deliveryShort=[
    ['tasks','Tasks','list'],
    ['dod','DoD','check'],
    ['changes','Changes','compare'],
    ['blueprint','Blueprint','code'],
    ['exports','Exports','download']
  ];
  const tabBtn=(id,label,ic,badge)=>`<button type="button" class="brief-tab ${state.page===id?'active':''}" data-nav="${id}" ${state.page===id?'aria-current="page"':''}>${icon(ic,14)}<span>${label}</span>${badge!==undefined&&badge!==null?`<b class="brief-tab-badge">${badge}</b>`:''}</button>`;
  return `<nav class="brief-subnav" aria-label="Active brief navigation">
    <div class="brief-subnav-group">${reviewNavItems.map(([id,name,ic])=>tabBtn(id,id==='overview'?'Overview':id==='questions'?'Questions':id==='research'?'Web research':name,ic,counts[id])).join('')}</div>
    <span class="brief-subnav-sep" aria-hidden="true"></span>
    <div class="brief-subnav-group secondary">${deliveryShort.map(([id,label,ic])=>tabBtn(id,label,ic)).join('')}</div>
  </nav>`;
}
function reviewFlowStrip(b){
  const confirmed=active(b.confirmed_items),approved=confirmed.filter(e=>e.human_approved).length;
  const openDec=active(b.missing_decisions).filter(x=>!(x.resolved_value||'').trim()).length;
  const qCount=active(b.client_questions).length;
  const stages=[
    ['overview','Brief overview','Scope summary',confirmed.length?`${approved}/${confirmed.length} approved`:'Ready','grid'],
    ['evidence','Evidence','Verbatim quotes',`${confirmed.length} item${confirmed.length===1?'':'s'}`,'scan'],
    ['decision','Decisions','Gaps & signals',openDec?`${openDec} open`:'Resolved','gauge'],
    ['questions','Client questions','Clarify scope',`${qCount} question${qCount===1?'':'s'}`,'chat'],
    ['research','Web research','External context',state.research?.results?.length?`${state.research.results.length} refs`:'Optional','globe']
  ];
  return `<div class="review-flow-grid" role="navigation" aria-label="Brief review stages">${stages.map(([id,label,sub,meta,ic],i)=>`<button type="button" class="review-flow-card ${state.page===id?'active':''}" data-nav="${id}"><div class="row"><span class="review-flow-num">0${i+1}</span>${icon(ic,15)}</div><strong>${label}</strong><small>${sub}</small><span class="review-flow-meta">${esc(meta)}</span></button>`).join('')}</div>`;
}
function suggestedResearchQueries(b){
  const pt=title(b.decision_gate?.project_type||'project').toLowerCase();
  const unclear=active(b.unclear_items).slice(0,2).map(u=>`${pt} ${u.term} benchmarks`);
  return [...new Set([`${pt} scope checklist deliverables`, `${pt} typical timeline milestones`, ...unclear])].slice(0,4);
}
function view(){
  const b=state.brief;
  if(state.page==='policies')return policyView();
  if(state.page==='share')return window.briefreadStudioPreview?.renderSharedView?.(shareTokenRoute)||'<div class="card panel">Loading shared snapshot…</div>';
  if(state.page==='freelance')return freelanceView();
  if(state.page==='plugins')return clientPluginsView();
  if(state.page==='permissions')return window.briefreadChatAgent?window.briefreadChatAgent.permissionsView():'';
  if(state.page==='cms')return cmsView();
  if(state.page==='dashboard'){
    const gUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
    const prefs=typeof localSetup==='function'?localSetup():{};
    const ws=readLocal('briefread.workspace.profile.v1',{name:'Personal Studio',kind:'personal'});
    const userName=gUser?.displayName?.split(' ')[0]||prefs.name||'Guest';
    const hr=new Date().getHours();
    const greeting=hr<12?'Good morning':hr<18?'Good afternoon':'Good evening';
    const dateLabel=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
    const isOwner=typeof isCmsOwnerLocal==='function'&&isCmsOwnerLocal();
    const activeCount=state.saved.length+(b&&!state.saved.some(s=>s.brief?.request_id===b.request_id)?1:0);
    const draftCount=state.saved.filter(s=>s.brief?.provider_metadata?.provider==='local').length+(b?.provider_metadata?.provider==='local'?1:0);
    const pendingDec=b?active(b.missing_decisions).filter(x=>!(x.resolved_value||'').trim()).length:0;
    const confItems=b?active(b.confirmed_items):[];
    const approvedReq=confItems.filter(x=>x.human_approved).length;
    const openQs=b?active(b.client_questions).length:0;
    const progressPct=confItems.length?Math.round((approvedReq/confItems.length)*100):0;
    const typeCounts={};
    state.saved.forEach(s=>{const t=title(s.brief?.decision_gate?.project_type||'other');typeCounts[t]=(typeCounts[t]||0)+1;});
    const recentRows=state.saved.slice(0,6).map((s,i)=>{
      const pType=title(s.brief?.decision_gate?.project_type||'project');
      const status=s.brief?.provider_metadata?.provider==='local'?'Draft':'Reviewed';
      return `<tr><td><strong>${esc(s.title)}</strong></td><td>${esc(pType)}</td><td>${tag(status,status==='Draft')}</td><td class="muted">${esc(new Date(s.savedAt).toLocaleDateString())}</td><td style="text-align:right"><div class="row" style="justify-content:flex-end;gap:6px"><button type="button" class="secondary sp-sm-btn" data-open="${i}">Open</button><button type="button" class="secondary sp-sm-btn" data-dup="${i}">Copy</button></div></td></tr>`;
    }).join('');
    return `<div class="dash-greet">
        <div>
          <span class="dash-meta">${esc(dateLabel)} · ${esc(ws.name||'Personal Studio')}</span>
          <h1>${greeting}, ${esc(userName)}.</h1>
          <p class="muted" style="margin:0">Keep client requirements evidence-linked, resolve open decisions, and hand off clean scope.</p>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="primary" data-nav="new">${icon('plus',15)} New brief</button>
          ${b?'<button type="button" class="secondary" data-nav="overview">Continue active brief</button>':'<button type="button" class="secondary" data-nav="samples">Sample gallery</button>'}
          <button type="button" class="secondary" data-nav="freelance">Freelance studio</button>
        </div>
      </div>
      <div class="dash-stats-strip">
        <div class="dash-stat"><b>${activeCount}</b><small>Saved & active briefs</small></div>
        <div class="dash-stat"><b>${draftCount}</b><small>Draft projects</small></div>
        <div class="dash-stat"><b>${pendingDec}</b><small>Pending decisions</small></div>
        <div class="dash-stat"><b>${approvedReq}</b><small>Approved requirements</small></div>
      </div>
      <div class="dash-grid">
        <section class="card panel stack" style="padding:18px">
          <div class="row" style="justify-content:space-between"><div><h2>Recent projects</h2><p class="muted" style="margin:0">Real briefs saved in this browser workspace.</p></div><button type="button" class="secondary sp-sm-btn" data-nav="saved">Manage all</button></div>
          ${recentRows
            ? `<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Project</th><th>Type</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>${recentRows}</tbody></table></div>`
            : `<div class="empty" style="padding:34px 20px;text-align:center"><h3 style="font-family:var(--br-font-display);font-weight:400;margin:0 0 6px">Your project ledger is ready</h3><p class="muted" style="margin:0 0 14px">Start from a client message or load one of 8 sample templates.</p><div class="row" style="justify-content:center;gap:8px"><button type="button" class="primary" data-nav="new">Start first brief</button><button type="button" class="secondary" data-nav="samples">Browse gallery</button></div></div>`}
        </section>
        <aside class="card panel stack" style="padding:18px">
          <h2>Workspace snapshot</h2>
          ${b ? `<div class="stack" style="gap:6px"><div class="row" style="justify-content:space-between"><strong style="font-size:13px">${esc(generateSmartBriefTitle(b))}</strong><small class="muted">${progressPct}% approved</small></div><div class="dash-progress"><i style="width:${progressPct}%"></i></div><small class="muted">${openQs} open client question(s) ready in Client plugins.</small><div class="row" style="gap:6px;margin-top:4px"><button type="button" class="secondary sp-sm-btn" data-nav="evidence">Review evidence</button><button type="button" class="secondary sp-sm-btn" data-nav="plugins">Message client</button></div></div>` : '<p class="muted" style="margin:0">No brief active right now. Start a brief to track approvals and open questions.</p>'}
          ${Object.keys(typeCounts).length ? `<div class="stack" style="gap:6px;padding-top:10px;border-top:1px solid var(--br-border)"><strong style="font-size:12px;color:var(--br-brass);text-transform:uppercase;letter-spacing:.08em">By Discipline</strong>${Object.entries(typeCounts).map(([k,v])=>`<div class="row" style="justify-content:space-between;font-size:13px"><span>${esc(k)}</span><strong>${v}</strong></div>`).join('')}</div>` : ''}
          <div class="stack" style="gap:6px;padding-top:10px;border-top:1px solid var(--br-border)"><strong style="font-size:12px;color:var(--br-brass);text-transform:uppercase;letter-spacing:.08em">Quick templates</strong>${samples.slice(0,3).map((s,i)=>`<button type="button" class="secondary sp-sm-btn" style="justify-content:space-between" data-sample="${i}"><span>${esc(s.name)}</span><small class="muted">${esc(s.cat)}</small></button>`).join('')}</div>
          ${isOwner?'<button type="button" class="secondary" style="margin-top:6px" data-nav="cms">Open Owner Vault</button>':''}
        </aside>
      </div>`;
  }
  if(state.page==='samples'){
    const cats=['All',...new Set(samples.map(s=>s.cat))];
    const filtered=samples.map((s,i)=>({s,i})).filter(({s})=>sampleCategoryFilter==='All'||s.cat===sampleCategoryFilter);
    return heading('Sample gallery','Explore 8 real-world project templates across websites, video, mobile, design, and AI automation.')+`
      <div class="sample-filter-row" role="group" aria-label="Filter templates by discipline">
        ${cats.map(c=>`<button type="button" class="filter-pill ${sampleCategoryFilter===c?'active':''}" data-sample-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <div class="sample-grid">
        ${filtered.map(({s,i})=>`<article class="sample-card">
          <div class="sample-card-meta"><span>${esc(s.cat)}</span><span>${esc(s.level||'Standard')}</span></div>
          <h3>${esc(s.name)}</h3>
          <blockquote class="sample-excerpt">${esc(s.text)}</blockquote>
          <div class="sample-tags">${(s.tags||[]).map(t=>`<span>${esc(t)}</span>`).join('')}</div>
          <div class="row" style="gap:8px;margin-top:4px">
            <button type="button" class="primary grow" data-sample="${i}">Use template ${icon('arrow',14)}</button>
            <button type="button" class="secondary" data-sample-studio="${i}">Preview</button>
          </div>
        </article>`).join('')}
      </div>`;
  }
  if(state.page==='saved'){
    const bp=window.briefreadPersistence;
    if(bp && bp.cloudStatus==='unknown'){void bp.probeAndSyncCloud().then(()=>{if(state.page==='saved')render();});}
    const cloudList=bp?.cloudBriefs||[];
    const resumeBtn=state.brief?'<button type="button" class="primary" data-nav="overview">Resume active brief</button>':'';
    const filteredLocal=state.saved
      .map((s,i)=>({s,i}))
      .filter(({s})=>{
        const q=savedSearchQuery.trim().toLowerCase();
        const type=String(s.brief?.decision_gate?.project_type||'other');
        return (!q||s.title.toLowerCase().includes(q)||type.includes(q)) && (savedTypeFilter==='all'||type===savedTypeFilter);
      })
      .sort((a,bItem)=>{
        if(savedSortOrder==='oldest')return new Date(a.s.savedAt)-new Date(bItem.s.savedAt);
        if(savedSortOrder==='title')return a.s.title.localeCompare(bItem.s.title);
        return new Date(bItem.s.savedAt)-new Date(a.s.savedAt);
      });
    const localCards=filteredLocal.length?`<div class="stack">${filteredLocal.map(({s,i})=>{
      const reqCount=active(s.brief?.confirmed_items).length;
      const pType=title(s.brief?.decision_gate?.project_type||'other');
      const isDraft=s.brief?.provider_metadata?.provider==='local';
      return `<article class="card panel row" style="align-items:center;gap:12px;flex-wrap:wrap">
        <div class="grow">
          <div class="row" style="gap:8px;margin-bottom:3px"><h2 style="margin:0;font-size:16px">${esc(s.title)}</h2>${tag(isDraft?'Draft':'Reviewed',isDraft)}<span class="tag">${esc(pType)}</span></div>
          <p class="muted" style="margin:0;font-size:12.5px">${reqCount} requirement(s) · Updated ${esc(new Date(s.savedAt).toLocaleString())}</p>
        </div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button type="button" class="primary sp-sm-btn" data-open="${i}">Open</button>
          <button type="button" class="secondary sp-sm-btn" data-rename-saved="${i}">Rename</button>
          <button type="button" class="secondary sp-sm-btn" data-dup="${i}">Duplicate</button>
          <button type="button" class="secondary sp-sm-btn" data-export-saved="${i}">JSON</button>
          <button type="button" class="secondary sp-sm-btn" data-delete="${i}" aria-label="Delete saved project">Delete</button>
        </div>
      </article>`;
    }).join('')}</div>`:`<div class="card panel empty">${state.saved.length?'No saved briefs match your current filter.':'No saved briefs yet. Analyzed briefs appear here automatically.'}</div>`;
    const cloudCards=cloudList.length?`<div class="stack" style="margin-bottom:18px"><h2 style="font-size:15px">Synced briefs</h2>${cloudList.map(cb=>`<article class="card panel row"><div class="grow"><h2>${esc(cb.title)}</h2><p class="muted">v${esc(cb.version||1)} · ${esc(cb.updated_at?new Date(cb.updated_at).toLocaleString():'')}</p></div><button class="secondary" data-open-cloud="${esc(cb.brief_id)}">Open</button><button class="icon-btn" data-delete-cloud="${esc(cb.brief_id)}" aria-label="Delete brief">${icon('close',16)}</button></article>`).join('')}</div>`:'';
    return heading('My briefs','Open, rename, duplicate, filter, or export your saved project briefs.',`<div class="row">${resumeBtn}<button type="button" class="secondary" data-nav="new">${icon('plus',15)} New brief</button></div>`)+
      `<div class="saved-toolbar">
        <input type="text" id="savedFilterInput" value="${esc(savedSearchQuery)}" placeholder="Filter saved briefs by title…" aria-label="Filter saved briefs">
        <select id="savedTypeSelect" aria-label="Filter by project type"><option value="all" ${savedTypeFilter==='all'?'selected':''}>All types</option><option value="website" ${savedTypeFilter==='website'?'selected':''}>Websites</option><option value="video_production" ${savedTypeFilter==='video_production'?'selected':''}>Video</option><option value="mobile_app" ${savedTypeFilter==='mobile_app'?'selected':''}>Mobile apps</option><option value="branding_design" ${savedTypeFilter==='branding_design'?'selected':''}>Design</option></select>
        <select id="savedSortSelect" aria-label="Sort saved briefs"><option value="newest" ${savedSortOrder==='newest'?'selected':''}>Newest first</option><option value="oldest" ${savedSortOrder==='oldest'?'selected':''}>Oldest first</option><option value="title" ${savedSortOrder==='title'?'selected':''}>Title A–Z</option></select>
      </div>`+cloudCards+localCards;
  }
  if(state.page==='settings'){
    const tab=window.__brSettingsTab||'appearance';
    const gUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
    const isOwner=typeof isCmsOwnerLocal==='function'&&isCmsOwnerLocal();
    const prefs=typeof localSetup==='function'?localSetup():{reduceMotion:false,destination:'dashboard',workspaceName:'My Studio'};
    const statusOk=!state.health||state.health.status==='ok';
    const navItems=[['appearance','Appearance'],['profile','Profile'],['workspace','Workspace'],['ai','AI Services'],['privacy','Privacy'],['security','Security'],['terms','Terms & Conditions'],['team','Permissions']];
    const consent=window.briefreadConsent?.get?.();
    let panel='';
    if(tab==='appearance'){
      panel=`<section class="card panel stack"><h2>Appearance & Themes</h2><p class="muted">Switch between four complete design themes without losing your current work.</p>${window.briefreadTheme?window.briefreadTheme.renderSwatches():''}<div class="settings-row"><div><strong>Interface motion</strong><small>${prefs.reduceMotion?'Reduced animations enabled':'Standard refined transitions'}</small></div><button type="button" class="secondary" data-setup-action="account">Edit motion</button></div></section>`;
    }else if(tab==='profile'){
      panel=`<section class="card panel stack"><h2>Personal Profile</h2><div class="settings-row"><div><strong>${gUser?esc(gUser.displayName):(prefs.name||'Guest session')}</strong><small>${gUser?esc(gUser.email):'Sign in with Google to sync profile details'}</small></div><div class="row">${gUser?'<button class="secondary" data-setup-action="account">Edit profile</button><button class="secondary" data-setup-action="signout">Sign out</button>':'<button class="primary" data-setup-action="signin-page">Sign in</button>'}</div></div><div class="settings-row"><div><strong>Workspace onboarding</strong><small>Re-run the 3-step studio setup wizard anytime</small></div><button type="button" class="secondary" data-setup-action="reset-onb">Run onboarding</button></div></section>`;
    }else if(tab==='workspace'){
      panel=`<section class="card panel stack"><h2>Workspace Preferences</h2><div class="settings-row"><div><strong>Workspace name</strong><small>${esc(prefs.workspaceName||'My Studio')}</small></div><button type="button" class="secondary" data-setup-action="reset-onb">Change</button></div><div class="settings-row"><div><strong>Default start page</strong><small>Where BriefRead opens when you sign in</small></div><span class="tag">${esc(title(prefs.destination||'dashboard'))}</span></div><div class="settings-row"><div><strong>Activity history</strong><small>Clear local browser audit log entries</small></div><button type="button" class="secondary" data-action="clearHistory">Clear history</button></div></section>`;
    }else if(tab==='ai'){
      panel=`<section class="card panel stack"><h2>AI & Service Status</h2><div class="settings-row"><div><strong>Analysis service</strong><small>Status of the live scoping engine</small></div><div class="row"><span class="status-pill ${statusOk?'':'offline'}"><i></i>${statusOk?'Ready':'Check needed'}</span><button type="button" class="secondary" data-action="health">Test</button></div></div><div id="serviceMessage" role="status">${state.health?healthStatusCards(state.health):''}</div>${isOwner?`<details class="dev-details"><summary>Owner diagnostics</summary><form id="settingsForm" class="stack" style="margin-top:10px"><label class="field"><span>Service origin</span><input id="apiOrigin" type="url" value="${esc(state.api)}"></label><div class="row"><button class="primary" type="submit">Save</button>${btn('Deep check','deepHealth','shield')}</div></form></details>`:''}</section>`;
    }else if(tab==='privacy'){
      panel=`<section class="card panel stack"><h2>Privacy</h2><div class="settings-row"><div><strong>Policies & terms</strong><small>Data handling, acceptable use, and AI guidelines</small></div><button type="button" class="secondary" data-nav="policies">View documents</button></div><div class="settings-row"><div><strong>Transient drafts</strong><small>Raw client requests remain in browser memory unless saved or exported explicitly.</small></div>${tag('Active',false)}</div></section>`;
    }else if(tab==='security'){
      panel=`<section class="card panel stack"><h2>Security</h2><div class="settings-row"><div><strong>Server-only API keys</strong><small>Zero provider credentials ship to the browser or exported ZIP packs.</small></div>${tag('Enforced',false)}</div>${isOwner?'<div class="settings-row"><div><strong>Owner Vault</strong><small>Manage encrypted rotation key pools separately from user settings.</small></div><button type="button" class="primary" data-nav="cms">Open Vault</button></div>':''}</section>`;
    }else if(tab==='terms'){
      panel=`<section class="card panel stack"><h2>Terms & Conditions</h2><div class="settings-row"><div><strong>Consent status</strong><small>${consent?`Accepted on ${esc(new Date(consent.acceptedAt).toLocaleString())} (v${esc(consent.version)})`:'Not yet accepted on this browser'}</small></div>${tag(consent?'Accepted':'Pending',!consent)}</div><div class="settings-row"><div><strong>Full legal documents</strong><small>Terms of use, Privacy Policy, Data Storage, AI Output Policy, and Acceptable Use</small></div><button type="button" class="secondary" data-nav="policies">Read Policies</button></div>${consent?'<div class="settings-row"><div><strong>Withdraw acceptance</strong><small>Require re-checking Terms & Privacy on next sign-in</small></div><button type="button" class="secondary" data-action="revokeConsent">Withdraw</button></div>':''}</section>`;
    }else{
      panel=`<section class="card panel stack"><h2>Permissions & Consent</h2><div class="settings-row"><div><strong>Assistant permissions</strong><small>Control edits, approvals, research, retention, and imported client inbox access</small></div><button type="button" class="secondary" data-nav="permissions">Manage permissions</button></div></section>`;
    }
    return heading('Settings','Organize your appearance, profile, workspace, AI services, privacy, security, and terms.')+`<div class="settings-shell"><nav class="settings-nav" aria-label="Settings sections">${navItems.map(([id,lbl])=>`<button type="button" class="${tab===id?'active':''}" data-settings-tab="${id}">${lbl}</button>`).join('')}</nav><div>${panel}</div></div>`;
  }
  if(state.page==='help')return heading('Help & Guide','Practical walkthroughs for turning client messages into clear, verified project briefs.')+`
    <div class="view-stack">
      <div class="card panel stack">
        <h2>Quick-Start Workflow (4 Steps)</h2>
        <div class="help-grid">
          <div class="help-card"><span class="tag">Step 1</span><h3>Paste or upload a request</h3><p>Open <strong>New brief</strong> or pick one of 8 templates from the <strong>Sample gallery</strong>. Attach PDF, DOCX, TXT, images, or audio if needed.</p></div>
          <div class="help-card"><span class="tag">Step 2</span><h3>Verify verbatim evidence</h3><p>Every confirmed item displays its exact source quote. Approve valid items and edit anything overly broad before planning.</p></div>
          <div class="help-card"><span class="tag">Step 3</span><h3>Clarify open decisions</h3><p>Missing budgets, dates, and revision caps stay marked <em>To be confirmed</em>. Prepare drafts in <strong>Client plugins</strong> — nothing sends automatically.</p></div>
          <div class="help-card"><span class="tag">Step 4</span><h3>Export unified handoff</h3><p>Preview, edit, sync changes, copy Prompt / Questionnaire / AI README, or download the 24-file nested ZIP manifest.</p></div>
        </div>
      </div>
      <div class="card panel stack">
        <h2>Feature Guides</h2>
        <div class="help-grid">
          <div class="help-card"><h3>Decision Gate & Change Orders</h3><p>Flag vague wording early and compare follow-up client requests against your locked baseline with 3-tone draft pushback scripts.</p></div>
          <div class="help-card"><h3>Freelance Studio</h3><p>Switch across Website, Video, Software, Design, or Custom workflows with tailored prompt specs, proposals, and delivery note checks.</p></div>
          <div class="help-card"><h3>Appearance & Themes</h3><p>Toggle instantaneously between <strong>Atelier</strong>, <strong>Obsidian</strong>, <strong>Midnight</strong>, and <strong>Forest</strong> from the top bar or Settings → Appearance.</p></div>
          <div class="help-card"><h3>Honest Limits</h3><p>Quote matching proves a phrase exists verbatim — not full semantic entailment. Always review outputs with your client before signing.</p></div>
        </div>
      </div>
      <div class="card panel row" style="justify-content:space-between;flex-wrap:wrap;gap:12px"><div><h3 style="margin:0">Need legal or privacy details?</h3><p class="muted" style="margin:2px 0 0">Review Terms & Conditions, Privacy Policy, and AI Output Policy anytime.</p></div><div class="row"><button type="button" class="secondary" data-nav="policies">Open Policies</button><button type="button" class="primary" data-nav="new">Start New Brief</button></div></div>
    </div>`;
  if(!b)return heading(esc(pages[state.page]),'Open or analyze a brief to unlock this review page.')+'<div class="card panel stack"><h2>No active brief</h2><p class="muted">Paste a client message in New brief, load a sample template, or open a saved project.</p><div class="row"><button class="primary" data-nav="new">New brief</button><button class="secondary" data-nav="samples">Sample gallery</button><button class="secondary" data-nav="saved">My briefs</button></div></div>';
  const banner=b.provider_metadata?.provider==='local'?'<div class="notice error" style="margin-bottom:16px"><strong>Offline fallback draft</strong> · Live backend could not be reached. '+esc((b.validation_warnings||[]).join(' '))+'</div>':'';
  return briefSubnav(b)+banner+briefView(b);
}
function briefView(b){
  const confirmed=active(b.confirmed_items),unclear=active(b.unclear_items),missing=active(b.missing_decisions),questions=active(b.client_questions);
  switch(state.page){
    case 'overview':return heading('Brief overview','Live scope, source evidence, quick exports, and open decisions.',btn('Save project','save','folder'))+`
      <div class="view-stack">
      ${reviewFlowStrip(b)}
      <div class="card panel row" style="flex-wrap:wrap"><button type="button" class="primary" data-action="copyPrompt">${icon('copy',15)} Copy Prompt</button><button type="button" class="secondary" data-action="copyQuestionnaire">${icon('chat',15)} Copy Questionnaire</button><button type="button" class="secondary" data-action="copyAgent">${icon('file',15)} Copy AI README</button><button type="button" class="secondary" data-action="exportPack">${icon('download',15)} Download ZIP</button><button type="button" class="secondary" data-nav="plugins">Client Plugins</button><button type="button" class="secondary" data-nav="changes">Change Orders</button></div>
      <div class="grid">${[[confirmed.length,b.provider_metadata?.provider==='local'?'Candidate requirements':'Confirmed requirements','scan'],[unclear.length,'Unclear terms','chat'],[missing.filter(x=>!x.resolved_value).length,'Open decisions','gauge']].map(([n,l,ic])=>`<div class="card metric"><span class="metric-icon">${icon(ic,18)}</span><b>${n}</b><small>${l}</small></div>`).join('')}</div>
      <div class="card panel"><div class="row"><div class="grow"><h2>${esc(generateSmartBriefTitle(b))}</h2><p class="muted">${esc(title(b.decision_gate.project_type))} · ${esc(b.request_id)}</p></div>${state.routeDecision?tag(friendlyRouteLabel(state.routeDecision.route),false):''}${tag(b.provider_metadata?.provider==='local'?'Draft':'Verified',b.provider_metadata?.provider==='local')}</div><p style="margin-top:12px">${state.routeDecision?esc(state.routeDecision.reason)+' — ':'Start by checking verbatim source quotes and resolving open decisions before committing timeline or price.'}</p><div class="row" style="margin-top:12px"><button class="primary" data-nav="evidence">Review evidence ${icon('arrow',16)}</button><button class="secondary" data-nav="decision">Decision Gate</button><button class="secondary" data-nav="tasks">Option A / B Plan</button></div></div>
      <div class="card panel"><h2>Next questions</h2>${questions.length?questions.slice(0,3).map(q=>`<div class="quote">${esc(q.question)}</div>`).join(''):'<p class="muted">No questions recorded.</p>'}<div class="row"><button class="secondary" data-nav="questions">View client questions</button><button class="secondary" data-nav="plugins">Send via Client Plugins</button></div></div>
      ${readinessPanel(b)}
      ${active(b.risk_alerts).map(r=>`<div class="card panel"><div class="row">${tag(r.severity,true)}<h3>${esc(r.title)}</h3></div><p class="muted">${esc(r.reason)}</p></div>`).join('')}</div>`;
    case 'evidence':{
      const approvedCount=confirmed.filter(e=>e.human_approved).length;
      const pendingCount=confirmed.length-approvedCount;
      const shown=confirmed.filter(e=>evidenceFilter==='approved'?e.human_approved:evidenceFilter==='pending'?!e.human_approved:true);
      return heading('Evidence','Compare interpreted requirements with their original source quotes.')+`<div class="toolbar" style="margin-bottom:12px"><input id="evidenceSearch" placeholder="Search evidence…" aria-label="Search evidence"><div class="filter-pills" role="group" aria-label="Filter evidence">${[['all',`All (${confirmed.length})`],['approved',`Approved (${approvedCount})`],['pending',`Pending (${pendingCount})`]].map(([id,label])=>`<button type="button" class="filter-pill ${evidenceFilter===id?'active':''}" data-ev-filter="${id}">${label}</button>`).join('')}</div></div><div id="evidenceList" class="stack">${shown.map(e=>evidenceCard(e,confirmed.indexOf(e))).join('')||'<div class="card empty">No requirements match this filter.</div>'}</div>`;
    }
    case 'decision':return heading('Decision Gate','Scope signals, unclear wording, and open decisions before committing.')+`<div class="view-stack">${decisionSignalsPanel(b)}<div class="card panel"><h2>Scope signals</h2><div class="stack">${[['Budget',b.decision_gate.has_clear_budget],['Hard deadline',b.decision_gate.has_hard_deadline],['Target audience',b.decision_gate.has_target_audience],['Deliverables',b.decision_gate.has_deliverables]].map(([l,v])=>`<div class="row"><span class="grow">${l}</span>${tag(v?'Specified':'To be confirmed',!v)}</div>`).join('')}</div></div>
      ${active(b.conflicts).length?`<div class="card panel stack"><h2>Detected conflicts (${active(b.conflicts).length})</h2>${active(b.conflicts).map(c=>`<div class="quote"><strong>${esc(c.summary)}</strong></div>`).join('')}</div>`:''}
      <div class="card panel"><h2>Unclear language</h2>${unclear.map(u=>`<div class="quote"><strong>${esc(u.term)}</strong><p>${esc(u.reason)}</p></div>`).join('')||'<p class="muted">No unclear terms recorded.</p>'}</div>
      <div class="card panel"><h2>Missing decisions</h2>${missing.map(m=>`<div class="field"><label for="decision-${esc(m.id)}">${esc(m.field)}</label><input id="decision-${esc(m.id)}" data-decision="${esc(m.id)}" value="${esc(m.resolved_value||'')}" placeholder="To be confirmed"><small class="muted">${esc(m.why_it_matters||'')}</small></div>`).join('')}</div></div>`;
    case 'tasks':return enhancedTaskPlanView(b);
    case 'dod':return enhancedDodView(b);
    case 'questions':return heading('Client questions','Clarify the open points before sharing a commitment.','<div class="row"><button class="secondary" data-nav="decision">Decisions</button><button class="primary" data-client-action="questions">Open Client Plugins</button>'+btn('Copy Questionnaire','copyQuestionnaire','copy')+'</div>')+`<div class="stack">${questions.map(q=>`<article class="card panel"><div class="row">${tag(title(q.priority),q.priority==='high')}<span class="muted">${esc(q.id)}</span></div><h2 style="margin-top:8px">${esc(q.question)}</h2><p class="muted">${esc(q.reason)}</p></article>`).join('')||'<div class="card empty">No open questions.</div>'}</div>`;
    case 'research':{
      const chips=suggestedResearchQueries(b);
      return heading('Web research','Search for external context. Research stays strictly separate from client evidence.','<button type="button" class="secondary" data-nav="decision">Back to Decisions</button>')+`<div class="card panel stack"><form id="researchForm" class="toolbar"><input id="researchQueryInput" name="query" required placeholder="Search a research topic" aria-label="Research query"><button class="primary">Search</button></form><div class="research-chips" aria-label="Suggested research queries"><small class="muted">Suggested from brief:</small>${chips.map(q=>`<button type="button" class="filter-pill" data-research-chip="${esc(q)}">${esc(q)}</button>`).join('')}</div></div><div id="researchOutput" class="stack" style="margin-top:12px">${researchCards()}</div>`;
    }
    case 'changes':return enhancedChangeOrderView(b);
    case 'blueprint':{
      if(!state.blueprint&&typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(b);
      return heading('IDE Blueprint','Instant 17-file implementation pack derived strictly from your reviewed brief — zero wait.')+`<div class="card panel row" style="flex-wrap:wrap;gap:10px"><p class="muted grow" style="margin:0">Includes PRD, TRD, Architecture, API, Database, Security, Testing, Change Control, and Master IDE Prompt docs.</p><button class="secondary" data-action="blueprint">${icon('code',16)} Rebuild instant pack</button><button class="primary" data-action="enhanceBlueprintAi">Enhance with AI</button></div><div id="blueprintOutput" class="stack" style="margin-top:12px">${state.blueprint?enhancedBlueprintCards():''}</div>`;
    }
    case 'exports':return enhancedExportView(b);
    default:return '';
  }
}
function evidenceCard(e,i){return `<article class="card panel evidence-entry" data-search="${esc((e.detail+' '+e.source_quote+' '+e.category).toLowerCase())}"><div class="row">${tag(e.category)} ${tag(e.human_approved?'Approved scope':'Pending review',!e.human_approved)} <span class="muted">${esc(e.id)}</span></div><h2 style="margin-top:8px">${esc(e.detail)}</h2><div class="quote">“${esc(e.source_quote)}”</div><div class="row"><button class="primary" data-approve="${i}" ${sourceMatches(state.brief,e)?'':'disabled'}>${e.human_approved?'Remove approval':'Approve requirement'}</button><button class="secondary" data-quote="${i}">${icon('copy',14)} Copy quote</button><button class="secondary" data-edit="${i}">Edit</button><button class="secondary" data-dismiss="${i}">Dismiss</button></div>${sourceMatches(state.brief,e)?'':'<p class="muted">Source quote must match the original request before approval.</p>'}</article>`;}
function jsonPanel(value){return `<div class="card panel"><h2>Service response</h2><pre>${esc(JSON.stringify(value,null,2))}</pre></div>`;}
function researchCards(){
  if(!state.research)return '<div class="card empty">Search to see results from the connected service.</div>';
  const results=state.research.results||[];
  return results.map(r=>{let url='';try{const u=new URL(r.url||r.link);if(['http:','https:'].includes(u.protocol))url=u.href;}catch{}return `<article class="card panel"><h2>${esc(r.title||'Research result')}</h2><p class="muted">${esc(r.snippet||r.description||'')}</p>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open source ↗</a>`:''}</article>`;}).join('')||'<div class="card empty">No results returned.</div>';
}
function blueprintCards(){return enhancedBlueprintCards();}

function markdown(includeSource=false){
  const b=state.brief;
  const lines=['# BriefRead Project Brief','', 'Project type: '+title(b.decision_gate.project_type),'',
    '> Review all requirements and open decisions before sharing.',''];
  if(includeSource)lines.push('## Original client request','',b.original_request||'','');
  lines.push('## Confirmed requirements','');
  active(b.confirmed_items).forEach(e=>lines.push('- ['+e.id+'] '+e.detail+' — '+(e.verified?'Verified quote':'Pending verification'),'  Source: “'+e.source_quote+'”'));
  lines.push('','## Unclear language','');
  active(b.unclear_items).forEach(e=>lines.push('- '+e.term+': '+e.reason));
  lines.push('','## Open decisions','');
  active(b.missing_decisions).forEach(e=>lines.push('- '+e.field+': '+(e.resolved_value||'To be confirmed')));
  lines.push('','## Definition of Done','');
  active(b.definition_of_done).forEach(e=>lines.push('- ['+(e.checked?'x':' ')+'] '+e.text));
  lines.push('','## Client questions','');
  active(b.client_questions).forEach(e=>lines.push('- '+e.question+' ('+e.priority+')'));
  return lines.join('\n')+'\n';
}
function download(name,content,type='text/plain'){
  const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
// Store-only ZIP preserving safe nested POSIX paths (zero traversal, zero secrets).
function zip(files){
  const encoder=new TextEncoder(),parts=[],central=[],seen=new Set();let offset=0,centralSize=0;
  const crc32=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
  const record=(size,values)=>{const bytes=new Uint8Array(size),v=new DataView(bytes.buffer);for(const [pos,n,width] of values)width===2?v.setUint16(pos,n,true):v.setUint32(pos,n,true);return bytes;};
  let count=0;
  for(const file of files){
    const rawPath=String(file.path||file.name||'file.txt');
    const safePath=window.briefreadArtifacts?.sanitizeArchivePath?window.briefreadArtifacts.sanitizeArchivePath(rawPath):rawPath.replace(/\\/g,'/').replace(/^\/+/,'').split('/').filter(s=>s&&s!=='.'&&s!=='..').join('/');
    if(!safePath||seen.has(safePath))continue;
    seen.add(safePath);
    const body=window.briefreadArtifacts?.stripSecrets?window.briefreadArtifacts.stripSecrets(file.content):String(file.content??'');
    const name=encoder.encode(safePath),data=encoder.encode(body),crc=crc32(data);
    const local=record(30,[[0,0x04034b50,4],[4,20,2],[6,0x800,2],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,name.length,2]]);
    parts.push(local,name,data);
    const entry=record(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x800,2],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,name.length,2],[42,offset,4]]);
    central.push(entry,name);centralSize+=46+name.length;offset+=30+name.length+data.length;count++;
  }
  const end=record(22,[[0,0x06054b50,4],[8,count,2],[10,count,2],[12,centralSize,4],[16,offset,4]]);
  return new Blob([...parts,...central,end],{type:'application/zip'});
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast('Copied to clipboard.');}
  catch{toast('Clipboard unavailable. Use the export download instead.');}
}
function exportBrief(format){
  const include=!!$('includeSource')?.checked,md=markdown(include);
  const data=structuredClone(state.brief);if(!include)delete data.original_request;
  if(format==='exportMd')download('briefread-brief.md',md,'text/markdown');
  if(format==='exportTxt')download('briefread-brief.txt',md);
  if(format==='exportJson')download('briefread-brief.json',JSON.stringify(data,null,2),'application/json');
  if(format==='exportZip')download('briefread-brief.zip',zip([{name:'brief.md',content:md},{name:'brief.json',content:JSON.stringify(data,null,2)}]));
  if(format==='exportAgent')download('README.md',agentReadme(state.brief),'text/markdown');
  if(format==='exportPack'){
    const entries=window.briefreadArtifacts?.buildUnifiedManifest
      ? window.briefreadArtifacts.buildUnifiedManifest(state.brief,{includeSource:include}).map(f=>({path:f.path,content:f.content}))
      : handoffFiles(state.brief,include);
    download('briefread-project-handoff.zip',zip(entries));
  }
  toast('Export prepared.');
}
function normalizeBriefForApi(brief){
  if(!brief)return brief;
  const catMap={Request:'Other'};
  const allowedCats=new Set(['Deliverable','Audience','Functionality','Content','Design','Platform','Constraint','Other']);
  const typeMap={'mobile application':'mobile_app',campaign:'video_production',project:'other'};
  const allowedTypes=new Set(['website','video_production','branding_design','mobile_app','other']);
  const allowedProviders=new Set(['gemini','groq','openrouter','fake']);
  const out=structuredClone(brief);
  const rawType=String(out.decision_gate?.project_type||'other');
  out.decision_gate={...out.decision_gate,project_type:allowedTypes.has(rawType)?rawType:(typeMap[rawType]||'other')};
  out.confirmed_items=(out.confirmed_items||[]).map(item=>{
    const mapped=catMap[item.category]||item.category;
    return {...item,category:allowedCats.has(mapped)?mapped:'Other',verified:Boolean(item.verified)};
  });
  const prov=out.provider_metadata?.provider;
  if(!allowedProviders.has(prov)){
    out.provider_metadata={...(out.provider_metadata||{}),provider:'fake',model:out.provider_metadata?.model||'Local draft',schema_version:'1.0'};
  }
  return out;
}
async function serviceAction(action){
  const isHealth=action==='health'||action==='deepHealth';
  const target=isHealth?$('serviceMessage'):$('blueprintOutput');
  if(isHealth){
    if(target)target.innerHTML='<div class="notice" style="margin-top:10px">Checking health…</div>';
    try{
      state.health=await api(action==='deepHealth'?'/api/health?deep=1':'/api/health');
      if(target)target.innerHTML=healthStatusCards(state.health);
      log(action==='deepHealth'?'Ran deep API health check':'Checked API health');
    }catch(e){if(target)target.innerHTML='<div class="notice error">'+esc(e.message)+'</div>';}
    return;
  }
  if(action==='blueprint'){
    state.blueprint=typeof buildInstantBlueprint==='function'?buildInstantBlueprint(state.brief):state.blueprint;
    if(target)target.innerHTML=enhancedBlueprintCards();
    log('Compiled instant 17-file IDE Blueprint');
    toast('17-file blueprint ready instantly.');
    return;
  }
  if(action==='enhanceBlueprintAi'){
    if(!state.blueprint&&typeof buildInstantBlueprint==='function'){
      state.blueprint=buildInstantBlueprint(state.brief);
      if(target)target.innerHTML=enhancedBlueprintCards();
    }
    toast('Enhancing blueprint with AI in background…');
    try{
      const enhanced=await post('/api/ai/generate-prompt',{brief:normalizeBriefForApi(state.brief),preset:'multi_file_zip',gate_mode:'allow_open_placeholders',stack:{},project_title:generateSmartBriefTitle(state.brief),prefer_ai:true});
      state.blueprint=enhanced;
      log('AI-enhanced IDE Blueprint');
      if(target)target.innerHTML=enhancedBlueprintCards();
      toast('Blueprint enhanced with AI.');
    }catch(e){toast(e?.message||'AI enhancement unavailable — keeping instant pack.');}
  }
}
function saveProjects(){try{writeLocal(storageKey,state.saved);return true;}catch{toast('Browser storage is unavailable or full.');return false;}}
function openCommand(){}
function commandResults(){}
document.addEventListener('click',async event=>{
  const el=event.target.closest('button');if(!el)return;
  const d=el.dataset;
  if(d.settingsTab){window.__brSettingsTab=d.settingsTab;render();return;}
  if(d.sampleCat){sampleCategoryFilter=d.sampleCat;render();return;}
  if(d.sampleStudio!==undefined){state.text=samples[+d.sampleStudio].text;state.files=[];if(typeof submitBriefToStudio==='function')submitBriefToStudio();return;}
  if(d.dup!==undefined){
    const src=state.saved[+d.dup];
    if(src){const copyEntry={...structuredClone(src),title:src.title+' (Copy)',savedAt:new Date().toISOString()};state.saved=[copyEntry,...state.saved].slice(0,60);saveProjects();render();toast('Brief duplicated.');}
    return;
  }
  if(d.renameSaved!==undefined){
    const src=state.saved[+d.renameSaved];
    if(src){const next=prompt('Rename saved brief:',src.title);if(next&&next.trim()){src.title=next.trim().slice(0,80);saveProjects();render();toast('Brief renamed.');}}
    return;
  }
  if(d.exportSaved!==undefined){
    const src=state.saved[+d.exportSaved];
    if(src){download('briefread-'+src.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,30)+'.json',JSON.stringify(src.brief,null,2),'application/json');toast('JSON exported.');}
    return;
  }
  if(d.evFilter){evidenceFilter=d.evFilter;render();return;}
  if(d.researchChip){const inp=$('researchQueryInput');if(inp){inp.value=d.researchChip;$('researchForm')?.requestSubmit();}return;}
  if(d.nav){go(d.nav);return;}
  if(d.sample!==undefined){state.text=samples[+d.sample].text;state.files=[];go('new');toast('Sample request loaded.');return;}
  if(d.remove!==undefined){state.files.splice(+d.remove,1);renderFiles();return;}
  if(d.openCloud){
    try{
      const doc=await window.briefreadPersistence.openCloudBrief(d.openCloud);
      if(doc?.brief){state.brief=doc.brief;state.text=doc.brief.original_request||'';resetResults();log('Opened cloud brief '+doc.title);go('overview');toast('Loaded cloud brief.');}
    }catch(e){toast(e?.message||'Could not load cloud brief.');}
    return;
  }
  if(d.deleteCloud){
    if(confirm('Delete this cloud saved brief?')){
      try{await window.briefreadPersistence.deleteCloudBrief(d.deleteCloud);log('Deleted cloud brief');render();toast('Cloud brief deleted.');}
      catch(e){toast(e?.message||'Could not delete cloud brief.');}
    }
    return;
  }
  if(d.open!==undefined){const s=state.saved[+d.open];state.brief=structuredClone(s.brief);state.demo=!!s.demo;state.text=state.brief.original_request||'';resetResults();go('overview');return;}
  if(d.delete!==undefined){if(confirm('Delete this browser-local project?')){const old=state.saved;state.saved=old.filter((_,i)=>i!==+d.delete);if(!saveProjects())state.saved=old;render();}return;}
  if(d.quote!==undefined){await copy(active(state.brief.confirmed_items)[+d.quote].source_quote);return;}
  if(d.approve!==undefined){const e=active(state.brief.confirmed_items)[+d.approve];if(!sourceMatches(state.brief,e))return;e.human_approved=!e.human_approved;log(e.human_approved?'Approved a requirement':'Removed requirement approval');render();return;}
  if(d.edit!==undefined){const e=active(state.brief.confirmed_items)[+d.edit];const text=prompt('Edit the interpreted requirement. The source quote stays unchanged.',e.detail);if(text?.trim()){e.detail=text.trim();e.human_edited=true;e.human_approved=false;log('Edited a requirement');render();}return;}
  if(d.dismiss!==undefined){const e=active(state.brief.confirmed_items)[+d.dismiss];e.dismissed=true;log('Dismissed a requirement');render();toast('Requirement dismissed.');return;}
  if(d.blueprintFile!==undefined){const f=state.blueprint.sections[+d.blueprintFile];download(f.filename||'section.md',f.content,'text/markdown');return;}
  if(d.action){
    switch(d.action){
      case 'preview':if(state.brief&&!state.demo&&!confirm('Replace the active brief with the curated sample?'))return;preview();break;
      case 'syncCloud':{
        toast('Checking cloud database…');
        const info=await window.briefreadPersistence?.probeAndSyncCloud?.();
        render();
        toast(info?.connected?'Cloud DB synced.':'Using persistent browser storage.');
        break;
      }
      case 'clearHistory':{
        if(confirm('Clear saved browser history?')){window.briefreadPersistence?.clearLocalHistory?.();state.events=[];render();toast('History cleared.');}
        break;
      }
      case 'revokeConsent':{
        if(confirm('Withdraw Terms & Privacy acceptance on this browser?')){window.briefreadConsent?.revoke?.();render();toast('Consent withdrawn.');}
        break;
      }
      case 'clearAllLocalData':{
        if(confirm('Delete ALL saved briefs, contacts, templates, and preferences from this browser?')){
          try{Object.keys(localStorage).filter(k=>k.startsWith('briefread.')).forEach(k=>localStorage.removeItem(k));}catch{}
          state.saved=[];state.brief=null;state.events=[];render();toast('Local browser data cleared.');
        }
        break;
      }
      case 'save':{const smartName=generateSmartBriefTitle(state.brief);const name=prompt('Project name',smartName);if(name===null)return;
        const cleanTitle=name.trim()||smartName;
        const cloudSaved=await window.briefreadPersistence?.saveBriefToCloud?.(state.brief,cleanTitle);
        const old=state.saved;state.saved=[{title:cleanTitle,savedAt:new Date().toISOString(),brief:structuredClone(state.brief),demo:state.demo,storage:cloudSaved?'cloud':'browser'},...old].slice(0,60);
        if(!saveProjects()){state.saved=old;return;}log(cloudSaved?'Saved project to cloud DB':'Saved project locally');renderNav();toast(cloudSaved?'Saved to cloud DB & browser.':'Saved in this browser (auto-sync ready once DB env is set).');break;}
      case 'copyQuestions':await copy(active(state.brief.client_questions).map((q,i)=>(i+1)+'. '+q.question).join('\n')||'No open questions.');break;
      case 'copyBrief':await copy(markdown(!!$('includeSource')?.checked));break;
      case 'copyAgent':await copy(agentReadme(state.brief));break;
      case 'print':window.print();break;
      case 'health':case 'deepHealth':case 'blueprint':case 'enhanceBlueprintAi':await serviceAction(d.action);break;
      case 'blueprintZip':download('briefread-blueprint.zip',zip(state.blueprint.sections.map(s=>({name:s.filename||s.title+'.md',content:s.content}))));toast('Blueprint pack prepared.');break;
      default:if(d.action.startsWith('export'))exportBrief(d.action);
    }
  }
});
document.addEventListener('input',event=>{
  const el=event.target;
  if(el.id==='savedFilterInput'){savedSearchQuery=el.value;render();setTimeout(()=>{const n=$('savedFilterInput');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}},0);return;}
  if(el.id==='evidenceSearch'){const q=el.value.toLowerCase();document.querySelectorAll('.evidence-entry').forEach(card=>card.hidden=!card.dataset.search.includes(q));}
  if(el.dataset.decision){const item=state.brief.missing_decisions.find(x=>x.id===el.dataset.decision);if(item){item.resolved_value=el.value;item.human_edited=true;}}
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='savedTypeSelect'){savedTypeFilter=el.value;render();return;}
  if(el.id==='savedSortSelect'){savedSortOrder=el.value;render();return;}
  if(el.dataset.dod){const item=state.brief.definition_of_done.find(x=>x.id===el.dataset.dod);if(item)item.checked=el.checked;}
});
document.addEventListener('submit',async event=>{
  const form=event.target;
  if(form.id==='settingsForm'){
    event.preventDefault();const raw=$('apiOrigin').value.trim().replace(/\/+$/,'');
    if(raw){try{const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.pathname!=='/'||u.search||u.hash||u.username||u.password)throw new Error();}catch{toast('Enter a valid HTTP or HTTPS origin.');return;}}
    try{writeLocal('briefread.studio.api',raw);state.api=raw;toast('Connection saved locally.');}catch{toast('Could not save the connection.');}
  }
  if(form.id==='researchForm'){
    event.preventDefault();const query=new FormData(form).get('query').trim();if(!query)return;
    const output=$('researchOutput');output.innerHTML='<div class="notice">Searching…</div>';
    try{state.research=await post('/api/research',{query,max_results:8});log('Completed web research');output.innerHTML=researchCards();}
    catch(e){output.innerHTML='<div class="notice error">'+esc(e.message)+'</div>';}
  }
  if(form.id==='changeForm'){
    event.preventDefault();const followup=$('followup').value.trim();if(!followup)return;
    const output=$('changeOutput');output.innerHTML='<div class="notice" style="margin-top:12px">Comparing against baseline…</div>';
    try{state.change=await post('/api/change-order',{baseline:normalizeBriefForApi(state.brief),followup_request:followup,persist:false});log('Compared a follow-up request');output.innerHTML=renderChangeOrderResult(state.change);}
    catch(e){output.innerHTML='<div class="notice error">'+esc(e.message)+'</div>';}
  }
});
$('menuToggle').onclick=()=>{navCollapsed=false;document.querySelector('.app').classList.remove('nav-collapsed');renderNav();$('sidebar').classList.add('open');$('scrim').hidden=false;$('scrim').classList.add('open');$('menuToggle').setAttribute('aria-expanded','true');};
$('scrim').onclick=closeMenu;
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeMenu();
});
window.addEventListener('popstate',()=>{
  const raw=location.hash.slice(1);
  const resolved=parseHashRoute(raw);
  state.page=resolved;
  syncDocumentTitle(resolved);
  if(legacyComposerPages.has(raw))history.replaceState({page:'new'},'', '#new');
  closeMenu();render();window.scrollTo(0,0);$('content')?.scrollTo(0,0);
});
const initialPage=location.hash.slice(1);
state.page=parseHashRoute(initialPage);
syncDocumentTitle(state.page);
if(legacyComposerPages.has(initialPage))history.replaceState({page:'new'},'', '#new');
render();
