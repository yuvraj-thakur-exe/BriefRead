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
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
  plug:'<path d="M9 7V3m6 4V3M7 7h10v4a5 5 0 0 1-10 0V7Zm5 9v5"/>',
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
  if(/[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F]/.test(req)){const fc=req.split(/[।॥。？！\n]/)[0]?.trim()||'';if(fc)return fc.slice(0,48);}
  const tokens=req.replace(/[^\p{L}\p{M}\p{N}\s-]/gu,' ').split(/\s+/).filter(w=>w.length>=2&&!/^\d+$/.test(w)&&!stop.has(w.toLowerCase()));
  const unique=[...new Set(tokens.map(w=>/^[A-Za-z0-9-]+$/.test(w)?smartWordCase(w):w))].slice(0,5);
  return unique.length?unique.join(' ').slice(0,54):core;
}
const samples=[
  {name:'E-commerce website',sub:'Online store · Website',cat:'Websites',level:'Standard',tags:['Catalog','Mobile','Contact'],icon:'globe',text:'We need a modern e-commerce website for our clothing brand. It should look premium, load quickly, and work well on mobile. Customers should be able to browse products and contact us. We want it launched soon. We will provide product photos and the logo.'},
  {name:'Promotional video',sub:'Campaign · Video',cat:'Video',level:'Fast track',tags:['Social cuts','Logo','Footage'],icon:'layers',text:'Create an engaging promotional video for our new cafe. Make it cinematic and professional. We need a few versions for social media and want it urgently. We can share some phone footage and the cafe logo.'},
  {name:'Student hostel app',sub:'Product · Mobile',cat:'Mobile',level:'Complex',tags:['Discovery','Compare','Admin'],icon:'phone',text:'Build an app where students can discover nearby hostels, compare them, and contact hostel owners. It should be simple to use. We need an admin panel too. Payment can be considered later. We have some sample hostel data in a spreadsheet.'},
  {name:'SaaS brand identity',sub:'Visual system · Design',cat:'Design',level:'Standard',tags:['Logo','Typography','Palette'],icon:'layers',text:'We are launching a B2B invoicing SaaS and need a clean, trustworthy visual identity. Include logo variations, color palette, typography guidelines, and social media banner templates. Launch is next quarter.'},
  {name:'YouTube documentary edit',sub:'Long-form · Video',cat:'Video',level:'Standard',tags:['15 min cut','Captions','Thumbnail'],icon:'play',text:'Edit a 15-minute documentary video from 3 hours of raw interview and B-roll footage. Add subtle motion graphics, clean audio mixing, burned-in captions for shorts, and one thumbnail concept.'},
  {name:'B2B analytics dashboard',sub:'Web app · SaaS',cat:'SaaS',level:'Complex',tags:['Roles','CSV export','Charts'],icon:'grid',text:'Build an internal web dashboard where our sales team can view regional pipeline CSV imports, filter by quarter, assign lead owners, and export clean PDF summaries. Authentication is required.'},
  {name:'Restaurant landing page',sub:'Hospitality · Website',cat:'Websites',level:'Lean MVP',tags:['Menu','Hours','Booking link'],icon:'globe',text:'Design a warm one-page website for our neighborhood bakery featuring our daily menu, opening hours, photo gallery, map directions, and a WhatsApp pre-order button.'},
  {name:'AI support triage flow',sub:'Automation · AI',cat:'AI & Automation',level:'Standard',tags:['Routing','Draft replies','Privacy'],icon:'code',text:'Set up an automated support triage workflow that classifies incoming email tickets into billing, bug, or general questions and drafts replies for human agents to review before sending.'},
  {name:'Educational course portal',sub:'LMS · Websites',cat:'Websites',level:'Standard',tags:['Modules','Quizzes','Certificates'],icon:'globe',text:'We need a clean online learning portal for our design bootcamp with cohort lessons, downloadable worksheets, video embeds, and student progress tracking.'},
  {name:'Fitness coaching mobile app',sub:'Health · Mobile',cat:'Mobile',level:'Standard',tags:['Workouts','Progress','Reminders'],icon:'phone',text:'Design an iOS and Android workout companion app where clients view weekly training plans, log weights, and message their coach. Wearable sync is out of scope for phase one.'},
  {name:'Internal ops & inventory tool',sub:'Operations · AI & Automation',cat:'AI & Automation',level:'Standard',tags:['Barcodes','Alerts','Audit log'],icon:'code',text:'Build an internal warehouse inventory tool that tracks stock levels across two locations, flags low-stock thresholds, and generates weekly CSV replenishment sheets.'}
];
let sampleCategoryFilter='All';
let sampleSearchQuery='';
let savedSearchQuery='';
let savedTypeFilter='all';
let savedSortOrder='newest';
let savedScopeTab='all';
let savedViewMode='list';
const recentViewsKey='briefread.recentViews.v1';
function briefViewKey(entry){return 'local:'+String(entry.brief?.request_id||'')+':'+String(entry.savedAt||entry.title);}
function recordBriefView(key){
  const views=readLocal(recentViewsKey,{});
  views[key]=Date.now();
  try{writeLocal(recentViewsKey,views);}catch{}
}
let activeDocId='getting-started';
let activeDocCodeTab='prompt';
let docFeedbackState={};
const reviewNavItems=[['tasks','Tasks','list']];
const groups=[
  ['Workspace',[['dashboard','Home','grid'],['saved','Projects','file'],['tasks','Tasks','list'],['samples','Templates','layers'],['workspace-clients','Clients & messages','chat'],['workspace-documents','Documents','file']]],
  ['Tools',[['freelance','Freelance workspace','file'],['calendar','Calendar','calendar'],['mcp','Connect MCP','plug']]],
  ['General',[['settings','Settings','settings'],['policies','Policies & terms','file'],['help','Help & guide','help']]]
];
const pages=Object.fromEntries([...groups.flatMap(([,items])=>items.map(([id,name])=>[id,name])),...reviewNavItems.map(([id,name])=>[id,name])]);
pages.studio='Brief studio';
pages['workspace-clients']='Clients';
pages['workspace-documents']='Documents';
pages.plugins='Client tools';
pages.cms='Owner Vault';
pages.share='Shared brief';
let evidenceFilter='all';
Object.assign(pages,{onboarding:'Welcome setup',signin:'Sign in',signup:'Sign up',account:'Profile & preferences',intelligence:'Requirement Intelligence'});
const legacyComposerPages=new Set(['playground','images','video','audio','teacher','activity']);
const retiredComposerRoutes=new Set(['new','welcome',...legacyComposerPages]);
const retiredBriefRoutes=new Set(['overview','evidence','decision','questions','research','dod','changes','blueprint','exports']);
function resolvePage(page){if(!page||retiredComposerRoutes.has(page))return 'dashboard';if(page==='intelligence'){window.__brPendingStudioTab='intelligence';setTimeout(()=>window.briefreadStudioPreview?.openTab?.('intelligence'),60);return 'studio';}if(retiredBriefRoutes.has(page))return 'studio';if(page==='permissions'){window.__brSettingsTab='permissions';return 'settings';}return pages[page]?page:'dashboard';}
const independent=new Set(['samples','saved','tasks','calendar','mcp','settings','cms','help','dashboard','workspace-clients','plugins','freelance','workspace-documents','policies','intelligence']);
const storageKey='briefread.studio.projects.v1';
function readLocal(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function writeLocal(key,value){localStorage.setItem(key,JSON.stringify(value));}
const defaultApiOrigin='https://briefread-api.vercel.app';
const state={page:'dashboard',text:'',context:'',files:[],brief:null,demo:false,saved:readLocal(storageKey,[]),events:[],api:readLocal('briefread.studio.api',defaultApiOrigin),research:null,change:null,blueprint:null,health:null,gate:null,busy:false};
const taskStatuses=[['todo','To Do'],['in_progress','In Progress'],['in_review','In Review'],['done','Done'],['backlog','Backlog']];
const taskPriorities=[['low','Low'],['medium','Normal'],['high','High'],['urgent','Urgent']];
let taskOwnerKey='',workspaceTasks=[],taskFormOpen=false,taskFormStatus='todo',taskViewMode='board',taskProjectFilter='all',taskPriorityFilter='all';
let taskSyncStatus='device',taskSyncMessage='',taskLoadingOwner='',taskLoadedOwner='';
let mcpConnectionStatus='unknown',mcpConnectionMessage='';
let mcpProbeResult=null,mcpIssuedToken=null,mcpTokenBusy=false,mcpTokenLabel='Cursor / VS Code Client';
let mcpTokenList=[],mcpTokensLoading=false,mcpTokensLoaded=false,mcpTokenTtlDays=30;
let mcpSelectedScopes=new Set(['mcp:read','projects:read','tasks:read','clients:read','documents:read','briefs:read']);
const ALL_MCP_SCOPE_OPTIONS=[
  ['mcp:read','mcp:read — General read access (summary & workspaces)'],
  ['projects:read','projects:read — List, search & get projects'],
  ['tasks:read','tasks:read — List, search & get tasks'],
  ['clients:read','clients:read — List, search & get clients'],
  ['documents:read','documents:read — List, search & get documents'],
  ['briefs:read','briefs:read — Read briefs, decisions, snapshots & change orders'],
];
let calendarEvents=[],calendarEventsLoaded=false,calendarLoading=false,calendarError='',calendarLastLatencyMs=null,calendarLastCreated=null;
function readLocalCalendarDrafts(){const list=readLocal('briefread.calendar.drafts.v1',[]);return Array.isArray(list)?list:[];}
function saveLocalCalendarDraft(draft){
  const list=readLocalCalendarDrafts();
  const entry={id:'cal_'+Date.now().toString(36),title:draft.title,date:draft.date,time:draft.time,duration:draft.duration||30,agenda:draft.agenda||'',createdAt:new Date().toISOString()};
  const next=[entry,...list].slice(0,12);
  try{writeLocal('briefread.calendar.drafts.v1',next);}catch{}
  return entry;
}
function toolsAuthBanner(featureName,localNote=''){
  const gUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
  const isDemo=Boolean(gUser?.isDemo||gUser?.provider==='demo');
  if(gUser&&!isDemo)return '';
  const act=isDemo?'switch-account':'signin-page';
  const msg=isDemo
    ?`You are in Demo mode — log in with a Google account to use ${featureName}.${localNote?' '+localNote:''}`
    :`Log in with a Google account to use ${featureName}.${localNote?' '+localNote:''}`;
  return `<div class="notice ws-signin-notice row" role="status" style="margin:0 0 16px;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
    <div style="min-width:220px;flex:1"><strong>Google login needed for live sync</strong><p style="margin:2px 0 0;font-size:13px">${esc(msg)}</p></div>
    <button type="button" class="primary sp-sm-btn" data-setup-action="${act}">Log in with Google →</button>
  </div>`;
}
window.briefreadToolsAuthBanner=toolsAuthBanner;
function taskOwnerContext(){
  const user=typeof activeGoogleUser==='function'?activeGoogleUser():null;
  const isDemo=Boolean(user?.isDemo||user?.provider==='demo');
  const key=isDemo?'demo:'+(user?.uid||'demo-tester-01'):(user?.uid?'google:'+user.uid:'guest');
  if(key!==taskOwnerKey){const stored=readLocal('briefread.tasks.v1.'+key,[]);taskOwnerKey=key;workspaceTasks=Array.isArray(stored)?stored.map(normalizeWorkspaceTask):[];taskLoadedOwner='';taskLoadingOwner='';taskSyncMessage='';taskSyncStatus=user&&!isDemo?'checking':'device';}
  return {user,isDemo,key};
}
function normalizeWorkspaceTask(task){
  return {id:String(task?.id||('local_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7))),title:String(task?.title||''),description:String(task?.description||''),status:taskStatuses.some(([id])=>id===task?.status)?task.status:'todo',priority:taskPriorities.some(([id])=>id===task?.priority)?task.priority:'medium',project_id:task?.project_id||null,due_date:task?.due_date||null,updated_at:task?.updated_at||new Date().toISOString(),localOnly:Boolean(task?.localOnly||String(task?.id||'').startsWith('local_'))};
}
function saveWorkspaceTasks(){
  const {key}=taskOwnerContext();
  try{writeLocal('briefread.tasks.v1.'+key,workspaceTasks);}catch{}
}
function requestWorkspaceTasks(){
  const {user,isDemo,key}=taskOwnerContext();
  if(!user||isDemo||taskLoadedOwner===key||taskLoadingOwner===key)return;
  taskLoadingOwner=key;taskSyncStatus='checking';taskSyncMessage='';
  void api('/api/ops/tasks').then(result=>{
    if(taskOwnerKey!==key)return;
    const localOnly=workspaceTasks.filter(task=>task.localOnly);
    const remote=Array.isArray(result.data)?result.data.map(normalizeWorkspaceTask):[];
    workspaceTasks=[...remote,...localOnly.filter(task=>!remote.some(item=>item.id===task.id))];
    taskLoadedOwner=key;taskSyncStatus='connected';saveWorkspaceTasks();
  }).catch(()=>{
    if(taskOwnerKey!==key)return;
    taskLoadedOwner=key;taskSyncStatus='device';taskSyncMessage='Server tasks are unavailable; changes are saved on this device.';
  }).finally(()=>{
    if(taskLoadingOwner===key)taskLoadingOwner='';
    if(state.page==='tasks'&&taskOwnerKey===key)render();
  });
}
function taskProjectChoices(){
  const choices=new Map();
  if(state.brief?.request_id)choices.set(state.brief.request_id,generateSmartBriefTitle(state.brief));
  for(const saved of state.saved||[]){const id=saved.brief?.request_id;if(id&&!choices.has(id))choices.set(id,saved.title||'Saved project');}
  for(const task of workspaceTasks){if(task.project_id&&!choices.has(task.project_id))choices.set(task.project_id,'Project '+String(task.project_id).slice(0,8));}
  return [...choices.entries()];
}
function taskProjectLabel(id){return taskProjectChoices().find(([key])=>key===id)?.[1]||'No project';}
function taskCard(task){
  const statusOptions=taskStatuses.map(([id,label])=>`<option value="${id}" ${task.status===id?'selected':''}>${label}</option>`).join('');
  const priorityOptions=taskPriorities.map(([id,label])=>`<option value="${id}" ${task.priority===id?'selected':''}>${label}</option>`).join('');
  const statusLabel=taskStatuses.find(([id])=>id===task.status)?.[1]||'To Do';
  const statusMark=task.status==='in_progress'
    ?'<span class="task-status-spinner" aria-hidden="true"></span>'
    :task.status==='done'
      ?'<svg class="task-status-check" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.2 8.2 3.1 3.1 6.5-6.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      :'<span class="task-status-dot" aria-hidden="true"></span>';
  const statePill=`<span class="task-status-pill state-${esc(task.status)}" aria-label="Status: ${esc(statusLabel)}" title="${esc(statusLabel)}">${statusMark}<span>${esc(statusLabel)}</span></span>`;
  return `<article class="task-card"><div class="task-card-head"><div class="task-card-title-group"><strong>${esc(task.title)}</strong>${statePill}</div><select class="task-priority priority-${esc(task.priority)}" data-task-priority="${esc(task.id)}" aria-label="Change priority for ${esc(task.title)}">${priorityOptions}</select></div>${task.description?`<p>${esc(task.description)}</p>`:''}<div class="task-card-meta">${task.project_id?`<span>${esc(taskProjectLabel(task.project_id))}</span>`:''}${task.due_date?`<time datetime="${esc(task.due_date)}">Due ${esc(new Date(task.due_date+'T12:00:00').toLocaleDateString())}</time>`:''}${task.localOnly?'<span class="task-local-badge">On this device</span>':''}</div><div class="row" style="gap:6px;align-items:center"><label class="task-move grow"><span>Move to</span><select data-task-status="${esc(task.id)}" aria-label="Move ${esc(task.title)} to a status">${statusOptions}</select></label><button type="button" class="secondary" data-task-delete="${esc(task.id)}" aria-label="Delete ${esc(task.title)}">Delete</button></div></article>`;
}
function workspaceTasksView(){
  requestWorkspaceTasks();
  const projects=taskProjectChoices();
  const filtered=workspaceTasks.filter(task=>(taskProjectFilter==='all'||task.project_id===taskProjectFilter)&&(taskPriorityFilter==='all'||task.priority===taskPriorityFilter));
  const syncText=taskSyncStatus==='connected'?'Synced to workspace':taskSyncStatus==='checking'?'Checking workspace…':'Saved on this device';
  const createForm=taskFormOpen?`<form id="taskCreateForm" class="task-create-form card panel"><h2>New task</h2><label class="field"><span>Task name</span><input id="taskTitle" name="title" required maxlength="200" placeholder="What needs to get done?"></label><label class="field"><span>Notes</span><textarea name="description" rows="3" maxlength="2000" placeholder="Add useful details (optional)"></textarea></label><div class="task-form-row"><label class="field"><span>Project</span><select name="project_id"><option value="">No project</option>${projects.map(([id,name])=>`<option value="${esc(id)}" ${state.brief?.request_id===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label class="field"><span>Priority</span><select name="priority">${taskPriorities.map(([id,label])=>`<option value="${id}" ${id==='medium'?'selected':''}>${label}</option>`).join('')}</select></label><label class="field"><span>Due date</span><input name="due_date" type="date"></label></div><input type="hidden" name="status" value="${esc(taskFormStatus)}"><div class="row"><button class="primary" type="submit">Create task</button><button class="secondary" type="button" data-task-cancel>Cancel</button></div></form>`:'';
  const controls=`<div class="task-toolbar"><label><span>Project</span><select id="taskProjectFilter"><option value="all">All projects</option>${projects.map(([id,name])=>`<option value="${esc(id)}" ${taskProjectFilter===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label><span>Priority</span><select id="taskPriorityFilter"><option value="all">Any priority</option>${taskPriorities.map(([id,label])=>`<option value="${id}" ${taskPriorityFilter===id?'selected':''}>${label}</option>`).join('')}</select></label><span class="task-sync-state">${esc(syncText)}</span><div class="task-view-switch" role="group" aria-label="Task layout"><button type="button" data-task-view="board" aria-pressed="${taskViewMode==='board'}" class="${taskViewMode==='board'?'active':''}">Board</button><button type="button" data-task-view="list" aria-pressed="${taskViewMode==='list'}" class="${taskViewMode==='list'?'active':''}">List view</button></div></div>`;
  if(!filtered.length && !workspaceTasks.length){
    return `<section class="tasks-page"><div class="tasks-page-head"><div><span class="workspace-kicker">WORKSPACE</span><h1>Tasks</h1><p>Organize the next actions across your projects.</p></div><button type="button" class="primary" data-task-new-status="todo">${icon('plus',16)} New task</button></div>${taskSyncMessage?`<p class="task-sync-message" role="status">${esc(taskSyncMessage)}</p>`:''}${createForm}<section class="card panel ws-tasks-empty-hero"><div><span class="workspace-kicker">NO TASKS YET</span><h2>Add a workspace task — or explore a pre-scoped brief board</h2><p class="muted">Tasks stay linked to source requirements and open client decisions inside every brief, or tracked globally here.</p></div><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="primary" data-task-new-status="todo">${icon('plus',16)} Create first task</button><button type="button" class="secondary" data-open-sample-tasks="0">Explore E-Commerce Sample Tasks →</button><button type="button" class="secondary" data-open-sample-tasks="1">Explore Video Sample Tasks →</button></div></section></section>`;
  }
  const body=taskViewMode==='board'?`<div class="task-board">${taskStatuses.map(([status,label])=>{const items=filtered.filter(task=>task.status===status);return `<section class="task-column" aria-label="${label}"><div class="task-column-head"><div><h2>${label}</h2><span>${items.length}</span></div><button type="button" data-task-new-status="${status}" aria-label="Add task to ${label}">+ New task</button></div><div class="task-column-items">${items.map(taskCard).join('')||'<p class="task-empty">No tasks yet.</p>'}</div></section>`;}).join('')}</div>`:`<div class="task-list">${filtered.length?filtered.map(task=>`<div class="task-list-row">${taskCard(task)}</div>`).join(''):'<div class="card panel task-empty-state">No tasks match these filters. Add a task or change the filters.</div>'}</div>`;
  return `<section class="tasks-page"><div class="tasks-page-head"><div><span class="workspace-kicker">WORKSPACE</span><h1>Tasks</h1><p>Organize the next actions across your projects.</p></div><button type="button" class="primary" data-task-new-status="todo">${icon('plus',16)} New task</button></div>${controls}${taskSyncMessage?`<p class="task-sync-message" role="status">${esc(taskSyncMessage)}</p>`:''}${createForm}${body}</section>`;
}
function readCalendarDraft(){
  const form=$('workspaceCalendarForm');
  if(form){
    const data=new FormData(form);
    return {title:String(data.get('eventTitle')||'').trim(),date:String(data.get('eventDate')||''),time:String(data.get('eventTime')||''),duration:Number(data.get('eventDuration')||30),agenda:String(data.get('eventAgenda')||'').trim()};
  }
  return {title:$('calTitle')?.value.trim()||'',date:$('calDate')?.value||'',time:$('calTime')?.value||'',duration:30,agenda:$('calAgenda')?.value.trim()||''};
}
function createCalendarDraft(mode){
  const draft=readCalendarDraft();
  if(!draft.title||!draft.date||!draft.time){toast('Add an event title, date, and start time first.');return;}
  const start=new Date(`${draft.date}T${draft.time}:00`);
  if(!Number.isFinite(start.getTime())){toast('Choose a valid event date and time.');return;}
  const end=new Date(start.getTime()+Math.max(15,Math.min(240,draft.duration||30))*60*1000);
  const utcStamp=value=>value.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  const localStamp=value=>[value.getFullYear(),String(value.getMonth()+1).padStart(2,'0'),String(value.getDate()).padStart(2,'0')].join('')+'T'+[value.getHours(),value.getMinutes(),value.getSeconds()].map(part=>String(part).padStart(2,'0')).join('');
  if(mode==='google'){
    saveLocalCalendarDraft(draft);
    const url=new URL('https://calendar.google.com/calendar/render');
    url.searchParams.set('action','TEMPLATE');url.searchParams.set('text',draft.title);url.searchParams.set('dates',`${localStamp(start)}/${localStamp(end)}`);url.searchParams.set('details',draft.agenda);
    const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone;if(timezone)url.searchParams.set('ctz',timezone);
    window.open(url.toString(),'_blank','noopener,noreferrer');
    $('calendarPrepDialog')?.close();if(state.page==='calendar')render();toast('Saved to scheduled drafts and opened Google Calendar.');return;
  }
  saveLocalCalendarDraft(draft);
  const escapeIcs=value=>String(value||'').replace(/\\/g,'\\\\').replace(/,/g,'\\,').replace(/;/g,'\\;').replace(/\r?\n/g,'\\n');
  const file=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BriefReady//Calendar Draft//EN','BEGIN:VEVENT','UID:briefready-'+Date.now()+'@briefready.local','DTSTAMP:'+utcStamp(new Date()),'DTSTART:'+utcStamp(start),'DTEND:'+utcStamp(end),'SUMMARY:'+escapeIcs(draft.title),'DESCRIPTION:'+escapeIcs(draft.agenda),'END:VEVENT','END:VCALENDAR'].join('\r\n');
  download('briefready-calendar-event.ics',file,'text/calendar;charset=utf-8');$('calendarPrepDialog')?.close();if(state.page==='calendar')render();toast('Calendar invite downloaded and saved to drafts.');
}
async function refreshCalendarEvents(force=false){
  const gcalToken=window.briefreadAuth?.getGoogleCalendarToken?.();
  if(!gcalToken){
    calendarEvents=[];calendarEventsLoaded=false;calendarLoading=false;calendarError='';
    if(state.page==='calendar')render();
    return;
  }
  if(calendarLoading||(calendarEventsLoaded&&!force))return;
  calendarLoading=true;calendarError='';
  if(state.page==='calendar')render();
  try{
    const res=await api('/api/calendar/events',{headers:{'X-Google-Calendar-Token':gcalToken}});
    calendarEvents=Array.isArray(res?.events)?res.events:[];
    calendarEventsLoaded=true;
    calendarLastLatencyMs=Number.isFinite(res?.latency_ms)?res.latency_ms:null;
  }catch(error){
    if(error?.status===401){await window.briefreadAuth?.disconnectGoogleCalendar?.();}
    calendarEventsLoaded=false;
    calendarError=error?.message||'Could not load Google Calendar events.';
  }finally{
    calendarLoading=false;
    if(state.page==='calendar')render();
  }
}
async function createCalendarEventViaApi(){
  const form=$('workspaceCalendarForm');
  const draft=readCalendarDraft();
  const attendee=String(form?.querySelector('[name="attendeeEmail"]')?.value||'').trim();
  if(!draft.title||!draft.date||!draft.time){toast('Add an event title, date, and start time first.');return;}
  const gcalToken=window.briefreadAuth?.getGoogleCalendarToken?.()||'';
  const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  try{
    const res=await api('/api/calendar/events',{
      method:'POST',
      headers:{'Content-Type':'application/json',...(gcalToken?{'X-Google-Calendar-Token':gcalToken}:{})},
      body:JSON.stringify({title:draft.title,date:draft.date,time:draft.time,duration_minutes:Math.max(15,Math.min(240,draft.duration||30)),time_zone:timeZone,agenda:draft.agenda,attendee_email:attendee})
    });
    calendarLastLatencyMs=Number.isFinite(res?.latency_ms)?res.latency_ms:calendarLastLatencyMs;
    calendarLastCreated=res;
    if(res?.mode==='google_calendar_api'&&res?.created){
      log('Created Google Calendar event: '+(res.event?.summary||draft.title));
      toast('Event created in Google Calendar.');
      await refreshCalendarEvents(true);
    }else if(res?.template_url){
      window.open(res.template_url,'_blank','noopener,noreferrer');
      toast('Opened prefilled Google Calendar draft.');
      render();
    }
  }catch(error){
    if(error?.status===401){await window.briefreadAuth?.disconnectGoogleCalendar?.();}
    calendarError=error?.message||'Could not create Google Calendar event.';
    toast(calendarError);
    render();
  }
}
async function deleteCalendarEventViaApi(eventId){
  const gcalToken=window.briefreadAuth?.getGoogleCalendarToken?.()||'';
  if(!gcalToken||!eventId)return;
  if(!(await (window.briefreadConfirm?.('Delete this event from your Google Calendar?',{title:'Delete calendar event?',confirmLabel:'Delete'})??Promise.resolve(true))))return;
  try{
    const res=await api('/api/calendar/events/'+encodeURIComponent(eventId),{method:'DELETE',headers:{'X-Google-Calendar-Token':gcalToken}});
    calendarLastLatencyMs=Number.isFinite(res?.latency_ms)?res.latency_ms:calendarLastLatencyMs;
    calendarEvents=calendarEvents.filter(ev=>ev.id!==eventId);
    log('Deleted Google Calendar event');
    toast('Calendar event deleted.');
    render();
  }catch(error){
    if(error?.status===401){await window.briefreadAuth?.disconnectGoogleCalendar?.();}
    calendarError=error?.message||'Could not delete Google Calendar event.';
    toast(calendarError);
    render();
  }
}
function calendarPageView(){
  const now=new Date(),tomorrow=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  const dateValue=`${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,'0')}-${String(tomorrow.getDate()).padStart(2,'0')}`;
  const brief=state.brief;
  const titleValue=brief?`BriefReady · ${generateSmartBriefTitle(brief)}`:'BriefReady planning session';
  const openDecisions=brief?active(brief.missing_decisions).filter(item=>!(item.resolved_value||'').trim()).map(item=>`- ${item.field}`):[];
  const agenda=openDecisions.length?`Open decisions to confirm:\n${openDecisions.join('\n')}`:'Review project requirements and agree on next steps.';
  const gUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
  const isDemoOrGuest=!gUser||Boolean(gUser.isDemo||gUser.provider==='demo');
  const gcalStatus=window.briefreadAuth?.getGoogleCalendarStatus?.()||{connected:false};
  if(gcalStatus.connected&&!calendarEventsLoaded&&!calendarLoading&&!calendarError){
    setTimeout(()=>void refreshCalendarEvents(false),0);
  }
  const localDrafts=readLocalCalendarDrafts();
  const statusPill=gcalStatus.connected
    ?'<span class="integration-state is-ready">Google Calendar connected</span>'
    :(isDemoOrGuest?'<span class="integration-state is-manual">Drafts active · Google login for live sync</span>':'<span class="integration-state is-manual">OAuth ready · Draft mode</span>');
  const createdNotice=calendarLastCreated?.created&&calendarLastCreated?.event
    ?`<div class="notice" style="margin:0">Event created: <strong>${esc(calendarLastCreated.event.summary||titleValue)}</strong>${calendarLastCreated.event.html_link?` · <a href="${esc(calendarLastCreated.event.html_link)}" target="_blank" rel="noreferrer">Open in Google Calendar ${icon('up',12)}</a>`:''}</div>`
    :'';
  const localDraftsMarkup=localDrafts.length
    ?`<div class="stack" style="gap:8px;margin-top:8px">${localDrafts.map(ev=>`<div class="card panel" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
        <div style="min-width:0"><strong style="display:block;font-size:13px">${esc(ev.title)}</strong><span class="muted" style="font-size:12px">${esc(ev.date)} at ${esc(ev.time)} · ${esc(String(ev.duration||30))} min</span></div>
        <div class="row" style="gap:6px;flex-shrink:0"><button type="button" class="secondary sp-sm-btn" data-cal-draft-ics="${esc(ev.id)}">.ics</button><button type="button" class="secondary sp-sm-btn" data-cal-draft-del="${esc(ev.id)}">Remove</button></div>
      </div>`).join('')}</div>`
    :'<p class="muted">No scheduled session drafts yet. Save a review session or download an .ics invite on the left.</p>';
  const eventsMarkup=!gcalStatus.connected
    ?(isDemoOrGuest
      ?`<p class="muted">Saved session drafts work immediately in this browser. Log in with Google when you want two-way Google Calendar sync.</p><h3 style="font-size:13px;margin:10px 0 2px">Scheduled session drafts (${localDrafts.length})</h3>${localDraftsMarkup}`
      :`<p class="muted">Connect Google Calendar with OAuth to view your upcoming primary calendar events and create events directly from BriefReady.</p><h3 style="font-size:13px;margin:10px 0 2px">Scheduled session drafts (${localDrafts.length})</h3>${localDraftsMarkup}`)
    :calendarLoading
      ?'<p class="muted">Loading upcoming events from Google Calendar…</p>'
      :calendarError
        ?`<div class="notice error" style="margin:0">${esc(calendarError)}</div>`
        :calendarEvents.length
          ?`<div class="stack" style="gap:8px">${calendarEvents.slice(0,8).map(ev=>{
              const when=ev.start?new Date(ev.start).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):'';
              return `<div class="card panel" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
                <div style="min-width:0"><strong style="display:block;font-size:13px">${esc(ev.summary)}</strong>${when?`<span class="muted" style="font-size:12px">${esc(when)}</span>`:''}</div>
                <div class="row" style="gap:6px;flex-shrink:0">${ev.html_link?`<a class="secondary" style="padding:4px 8px;font-size:12px;text-decoration:none;border-radius:7px" href="${esc(ev.html_link)}" target="_blank" rel="noreferrer">Open</a>`:''}<button type="button" class="secondary" style="padding:4px 8px;font-size:12px" data-cal-delete="${esc(ev.id)}">Remove</button></div>
              </div>`;
            }).join('')}</div>`
          :'<p class="muted">No upcoming events found on your primary calendar.</p>';
  return heading('Calendar','Schedule project check-ins directly via Google Calendar API or save & export .ics invites.',
    statusPill+(calendarLastLatencyMs!==null?` <span class="tag">${esc(String(calendarLastLatencyMs))} ms</span>`:''))+
    toolsAuthBanner('live Google Calendar sync','Draft scheduling, prefilled Google Calendar templates, and .ics downloads work right here.')+`
    <div class="integration-layout">
      <form id="workspaceCalendarForm" class="card panel integration-form" novalidate>
        <div class="integration-card-heading"><div><span class="workspace-kicker">GOOGLE CALENDAR API</span><h2>Schedule a review session</h2><p>Uses timezone ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone||'Local')} with explicit human confirmation before writing.</p></div>${icon('calendar',24)}</div>
        ${createdNotice}
        <label class="field"><span>Event title</span><input name="eventTitle" required maxlength="160" value="${esc(titleValue)}"></label>
        <div class="calendar-field-grid"><label class="field"><span>Date</span><input name="eventDate" type="date" required value="${dateValue}"></label><label class="field"><span>Start time</span><input name="eventTime" type="time" required value="10:00"></label><label class="field"><span>Length</span><select name="eventDuration"><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">1 hour</option><option value="90">1.5 hours</option></select></label></div>
        <label class="field"><span>Attendee email (optional)</span><input name="attendeeEmail" type="email" maxlength="160" placeholder="client@company.com"></label>
        <label class="field"><span>Agenda and open questions</span><textarea name="eventAgenda" rows="5" maxlength="4000">${esc(agenda)}</textarea></label>
        <div class="integration-form-actions">
          ${gcalStatus.connected
            ?`<button type="button" class="primary" data-action="createCalendarEventApi">Create in Google Calendar</button><button type="button" class="secondary" data-action="openCalendarPageDraft">Open web draft ${icon('up',14)}</button>`
            :(isDemoOrGuest
              ?`<button type="button" class="primary" data-action="saveLocalCalSession">Save Session Draft</button><button type="button" class="secondary" data-action="openCalendarPageDraft">Open Google Calendar Draft ${icon('up',14)}</button>`
              :`<button type="button" class="primary" data-action="connectGoogleCalendar">Connect Google Calendar</button><button type="button" class="secondary" data-action="openCalendarPageDraft">Open draft ${icon('up',14)}</button>`)}
          <button type="button" class="secondary" data-action="downloadCalendarPageIcs">Download .ics</button>
        </div>
      </form>
      <aside class="card panel integration-side-card">
        <div class="row" style="justify-content:space-between;align-items:center">
          <span class="integration-side-icon">${icon('shield',21)}</span>
          ${gcalStatus.connected
            ?'<div class="row" style="gap:6px"><button type="button" class="secondary" data-action="refreshCalendarEvents">Refresh</button><button type="button" class="secondary" data-action="disconnectGoogleCalendar">Disconnect</button></div>'
            :(isDemoOrGuest
              ?`<button type="button" class="secondary" data-setup-action="${gUser?.isDemo?'switch-account':'signin-page'}">Log in with Google</button>`
              :'<button type="button" class="secondary" data-action="connectGoogleCalendar">Connect</button>')}
        </div>
        <h2>${gcalStatus.connected?'Upcoming events':'Calendar connection & drafts'}</h2>
        <div class="integration-status-row"><span class="integration-state ${gcalStatus.connected?'is-ready':'is-manual'}">${gcalStatus.connected?'OAuth linked':(isDemoOrGuest?'Draft mode active':'Not connected')}</span><span>${gcalStatus.connected?(gcalStatus.email||'Primary calendar'):'Local drafts & .ics ready'}</span></div>
        ${eventsMarkup}
        <a href="https://developers.google.com/workspace/calendar/api/auth" target="_blank" rel="noreferrer">Calendar API permissions ${icon('up',13)}</a>
      </aside>
    </div>`;
}
function mcpClientConfigJson(endpoint,token){
  return JSON.stringify({
    mcpServers:{
      briefready:{
        url:endpoint,
        headers:{
          Authorization:'Bearer '+(token||'<YOUR_SCOPED_MCP_TOKEN>')
        }
      }
    }
  },null,2);
}
function mcpPendingOAuthParams(){
  const p=new URLSearchParams(location.search);
  const clientId=p.get('oauth_client_id')||'';
  const redirectUri=p.get('oauth_redirect_uri')||'';
  const challenge=p.get('oauth_code_challenge')||'';
  if(!clientId||!redirectUri||!challenge)return null;
  return {client_id:clientId,redirect_uri:redirectUri,scope:p.get('oauth_scope')||'mcp:read projects:read tasks:read clients:read documents:read briefs:read',state:p.get('oauth_state')||'',code_challenge:challenge,code_challenge_method:p.get('oauth_code_challenge_method')||'S256'};
}
function mcpPageView(){
  const origin=(state.api||location.origin).replace(/\/+$/,'');
  const endpoint=origin+'/api/mcp';
  const protectedMeta=origin+'/.well-known/oauth-protected-resource';
  const authServerMeta=origin+'/.well-known/oauth-authorization-server';
  const oauthReq=mcpPendingOAuthParams();
  const gUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
  const isDemoOrGuest=!gUser||Boolean(gUser.isDemo||gUser.provider==='demo');
  const status=mcpConnectionStatus==='connected'
    ?'<span class="integration-state is-ready">MCP Live &amp; Verified</span>'
    :mcpConnectionStatus==='discovery_ok'
      ?'<span class="integration-state is-ready">OAuth Server Verified</span>'
      :mcpConnectionStatus==='checking'
        ?'<span class="integration-state is-manual">Checking MCP endpoints…</span>'
        :mcpConnectionStatus==='signin_required'
          ?'<span class="integration-state is-manual">Log in required for live tokens</span>'
          :mcpConnectionStatus==='error'
            ?'<span class="integration-state is-error">Probe failed</span>'
            :'<span class="integration-state is-manual">Ready to probe</span>';
  const latencyTag=mcpProbeResult?.latencyMs!=null?` <span class="tag">${esc(String(mcpProbeResult.latencyMs))} ms</span>`:'';
  const storageTag=mcpProbeResult?.storageMode?` <span class="tag">${esc(mcpProbeResult.storageMode==='durable_db'?'Durable DB':'Runtime Memory')}</span>`:'';
  const oauthBanner=oauthReq
    ?`<section class="card panel stack" style="margin-bottom:14px;border-color:color-mix(in srgb,var(--br-accent,#344c40) 45%,var(--br-border))">
        <div class="row" style="justify-content:space-between;align-items:center"><strong>External MCP Client Authorization Request</strong><span class="integration-state is-manual">PKCE S256</span></div>
        <p style="margin:0;font-size:13px">Client <code>${esc(oauthReq.client_id)}</code> requests access with scope <code>${esc(oauthReq.scope)}</code> and callback <code>${esc(oauthReq.redirect_uri)}</code>.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="primary" data-action="approveMcpOAuthConsent">Approve &amp; Authorize Client</button>
          <button type="button" class="secondary" data-action="denyMcpOAuthConsent">Decline</button>
        </div>
      </section>`
    :'';
  const toolsHtml=mcpProbeResult?.tools?.length
    ?`<div class="stack" style="gap:6px;margin-top:8px"><strong style="font-size:12px">Discovered MCP Tools (${mcpProbeResult.tools.length})</strong><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;max-height:240px;overflow:auto">${mcpProbeResult.tools.map(t=>`<div style="display:flex;flex-direction:column;gap:2px;padding:7px 9px;border:1px solid var(--br-border);border-radius:8px;font-size:12px"><code style="font-size:11px;word-break:break-all">${esc(t.name)}</code><span class="muted" style="font-size:11px">${esc((t.description||'').slice(0,72))}</span></div>`).join('')}</div></div>`
    :'';
  const tokenHtml=mcpIssuedToken?.access_token
    ?`<div class="stack" style="gap:8px;margin-top:10px;padding:10px 12px;border:1px solid var(--br-border);border-radius:10px;background:var(--br-inset)">
        <div class="row" style="justify-content:space-between;align-items:center"><strong style="font-size:12px">New Scoped Token (Shown Once)</strong><span class="muted" style="font-size:11px">Expires ${esc(new Date(mcpIssuedToken.token?.expires_at||mcpIssuedToken.expires_at||Date.now()+864e5*30).toLocaleString())}</span></div>
        <p class="muted" style="margin:0;font-size:11.5px">Copy this token now. BriefReady stores only its SHA-256 hash.</p>
        <code style="font-size:11px;word-break:break-all">${esc(mcpIssuedToken.access_token.slice(0,22))}…${esc(mcpIssuedToken.access_token.slice(-10))}</code>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button type="button" class="primary" data-action="copyMcpToken">Copy Bearer Token</button>
          <button type="button" class="secondary" data-action="copyMcpConfig">Copy mcp.json</button>
          <button type="button" class="secondary" data-action="revokeMcpToken">Revoke</button>
        </div>
      </div>`
    :'';
  const scopeGridHtml=`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px;margin-top:6px">${ALL_MCP_SCOPE_OPTIONS.map(([sc,lbl])=>`<label style="display:flex;align-items:center;gap:6px;font-size:12px;padding:6px 8px;border:1px solid var(--br-border);border-radius:8px;cursor:pointer"><input type="checkbox" data-mcp-scope="${esc(sc)}" ${mcpSelectedScopes.has(sc)?'checked':''}><span>${esc(lbl)}</span></label>`).join('')}</div>`;
  const tokenTableHtml=isDemoOrGuest
    ?`<div class="notice" style="margin:6px 0 0">Log in with Google to mint, rotate, or revoke live <code>brmcp_*</code> tokens for external coding agents.</div>`
    :mcpTokenList.length
      ?`<div class="stack" style="gap:6px;margin-top:8px">${mcpTokenList.map(tk=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--br-border);border-radius:8px;font-size:12px">
          <div style="min-width:180px"><strong>${esc(tk.label||'MCP Token')}</strong> <span class="tag">${esc(tk.status||'active')}</span><div class="muted" style="font-size:11px;margin-top:2px"><code>${esc(tk.jti)}</code> · ${esc(tk.scope||'')}</div><div class="muted" style="font-size:11px">Last used: ${tk.last_used_at?esc(new Date(tk.last_used_at).toLocaleString()):'Never'} · Expires: ${esc(new Date(tk.expires_at).toLocaleDateString())}</div></div>
          ${tk.status==='active'?`<div class="row" style="gap:6px"><button type="button" class="secondary" data-mcp-rotate="${esc(tk.jti)}">Rotate</button><button type="button" class="secondary" data-mcp-revoke="${esc(tk.jti)}">Revoke</button></div>`:''}
        </div>`).join('')}</div>`
      :`<p class="muted" style="font-size:12px;margin:6px 0 0">${mcpTokensLoading?'Loading tokens…':'No tokens issued in this view yet. Click Refresh Tokens or generate a scoped token above.'}</p>`;
  return heading('Connect MCP','Give Cursor, VS Code, or Claude Code scoped, confirmed access to BriefReady projects, briefs, decisions, tasks, clients, and documents.',status+latencyTag+storageTag)+
    toolsAuthBanner('live MCP tokens & workspace tool calls','You can verify public OAuth discovery metadata and copy mcp.json right here.')+
    oauthBanner+`
    <div class="integration-layout">
      <section class="card panel integration-form">
        <div class="integration-card-heading"><div><span class="workspace-kicker">OFFICIAL MCP SDK · STREAMABLE HTTP · OAUTH 2.1</span><h2>BriefReady MCP Server v2</h2><p>Stateless Streamable HTTP powered by <code>@modelcontextprotocol/sdk</code> with Resources, Prompts, strict issuer/audience checks, SHA-256 hashed tokens, and workspace isolation.</p></div>${icon('plug',24)}</div>
        <div class="mcp-endpoint-block"><label for="mcpEndpoint">MCP Streamable HTTP endpoint</label><div class="mcp-endpoint-line"><code id="mcpEndpoint">${esc(endpoint)}</code><button type="button" class="secondary" data-action="copyMcpEndpoint">Copy URL</button></div></div>
        <div class="mcp-endpoint-block"><label for="mcpMetadataUrl">RFC 9728 protected-resource metadata</label><div class="mcp-endpoint-line"><code id="mcpMetadataUrl">${esc(protectedMeta)}</code><button type="button" class="secondary" data-action="copyMcpMeta">Copy URL</button></div></div>
        <div class="mcp-endpoint-block"><label for="mcpAuthMetaUrl">RFC 8414 OAuth authorization server</label><div class="mcp-endpoint-line"><code id="mcpAuthMetaUrl">${esc(authServerMeta)}</code><button type="button" class="secondary" data-action="copyMcpAuthMeta">Copy URL</button></div></div>
        <div class="integration-status-row"><span>Live server status</span><strong>${mcpConnectionStatus==='connected'?`Connected (${mcpProbeResult?.tools?.length||0} tools · ${mcpProbeResult?.projectCount??0} projects · ${mcpProbeResult?.latencyMs??0} ms)`:mcpConnectionStatus==='discovery_ok'?`OAuth Discovery Live (${mcpProbeResult?.latencyMs??0} ms · Sign in to run tools)`:mcpConnectionStatus==='signin_required'?'Log in with Google for live tool probes':mcpConnectionStatus==='error'?'Needs attention':'Ready to check'}</strong></div>
        ${mcpConnectionMessage?`<div class="${mcpConnectionStatus==='error'?'notice error':'notice'}" role="status" style="margin:0">${esc(mcpConnectionMessage)}</div>`:''}
        <div class="integration-form-actions">
          <button type="button" class="primary" data-action="${isDemoOrGuest?'probeMcpDiscovery':'testMcpConnection'}">${isDemoOrGuest?'Check Server Discovery':'Run Live MCP Probe'}</button>
          <button type="button" class="secondary" data-action="copyMcpConfig">Copy mcp.json</button>
          <button type="button" class="secondary" data-action="refreshMcpTokens" ${mcpTokensLoading?'disabled':''}>Refresh Tokens</button>
        </div>
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--br-border)">
          <strong style="font-size:13px">Issue Scoped Access Token</strong>
          <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">
            <input id="mcpTokenLabelInput" type="text" maxlength="80" value="${esc(mcpTokenLabel)}" placeholder="Token label (e.g. Cursor Laptop)" style="flex:1;min-width:180px">
            <select id="mcpTokenTtlSelect" aria-label="Token expiry" style="min-width:130px">
              <option value="7" ${mcpTokenTtlDays===7?'selected':''}>7 days</option>
              <option value="30" ${mcpTokenTtlDays===30?'selected':''}>30 days</option>
              <option value="60" ${mcpTokenTtlDays===60?'selected':''}>60 days</option>
              <option value="90" ${mcpTokenTtlDays===90?'selected':''}>90 days</option>
            </select>
            <button type="button" class="primary" data-action="issueMcpToken" ${mcpTokenBusy?'disabled':''}>${mcpTokenBusy?'Generating…':'Generate Token'}</button>
          </div>
          ${scopeGridHtml}
        </div>
        ${tokenHtml}
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--br-border)">
          <strong style="font-size:13px">Issued Tokens (${mcpTokenList.length})</strong>
          ${tokenTableHtml}
        </div>
        ${toolsHtml}
      </section>
      <aside class="card panel integration-side-card"><span class="integration-side-icon">${icon('shield',21)}</span><h2>Capabilities &amp; safety boundary</h2><ul><li><strong>20 Read-Only Tools:</strong> projects, tasks, clients, documents, summary, workspaces, briefs, decisions, confirmed requirements, baselines &amp; change orders.</li><li><strong>Resources &amp; Prompts:</strong> <code>briefready://workspace/overview</code>, <code>briefready://workspace/scopes</code>, <code>scope_review_checklist</code> &amp; <code>client_clarification_draft</code>.</li><li><strong>Strict Read-Only Boundary:</strong> scoped <code>mcp_access</code> tokens only; Firebase/Supabase user tokens rejected (<code>401</code>).</li><li><strong>Tenant Lock:</strong> workspace ID is locked strictly to the verified token claim.</li><li><strong>Token Safety:</strong> SHA-256 hash stored only; query-param tokens rejected (<code>401</code>).</li></ul><pre class="code-box" style="margin:8px 0;font-size:11px;padding:10px;overflow:auto">${esc(mcpClientConfigJson(endpoint,mcpIssuedToken?.access_token))}</pre></aside>
    </div>`;
}
async function createWorkspaceTask(form){
  const data=new FormData(form);const {user,isDemo,key}=taskOwnerContext();
  const payload={title:String(data.get('title')||'').trim(),description:String(data.get('description')||'').trim(),status:String(data.get('status')||'todo'),priority:String(data.get('priority')||'medium'),project_id:String(data.get('project_id')||'')||null,due_date:String(data.get('due_date')||'')||null};
  if(!payload.title)return;
  const localTask=normalizeWorkspaceTask({...payload,id:'local_'+Date.now().toString(36),localOnly:true});
  workspaceTasks=[localTask,...workspaceTasks];saveWorkspaceTasks();taskFormOpen=false;render();
  if(!user||isDemo){toast(isDemo?'Task saved in Demo workspace (this browser).':'Task saved on this device. Sign in to sync it across devices.');return;}
  try{
    const result=await api('/api/ops/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    if(taskOwnerKey!==key)return;
    const remote=normalizeWorkspaceTask(result.data);workspaceTasks=workspaceTasks.filter(task=>task.id!==localTask.id);workspaceTasks.unshift(remote);taskSyncStatus='connected';taskSyncMessage='';saveWorkspaceTasks();render();toast('Task added to your workspace.');
  }catch{
    localTask.localOnly=true;saveWorkspaceTasks();taskSyncStatus='device';taskSyncMessage='Task saved on this device because workspace sync is unavailable.';render();toast('Task saved on this device.');
  }
}
window.briefreadWorkspaceTasks={
  list:()=>workspaceTasks.slice(),
  summaryByStatus:()=>{
    const grouped={backlog:[],todo:[],in_progress:[],in_review:[],done:[]};
    workspaceTasks.forEach(t=>{if(grouped[t.status])grouped[t.status].push(t);});
    return grouped;
  },
  create:async(titleText,opts={})=>{
    const {user,isDemo,key}=taskOwnerContext();
    const payload={
      title:String(titleText||'').trim().slice(0,140),
      description:String(opts.description||'').trim(),
      status:taskStatuses.some(([s])=>s===opts.status)?opts.status:'todo',
      priority:taskPriorities.some(([p])=>p===opts.priority)?opts.priority:'medium',
      project_id:opts.project_id||null,
      due_date:opts.due_date||null,
    };
    if(!payload.title)return null;
    const localTask=normalizeWorkspaceTask({...payload,id:'local_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,5),localOnly:true});
    workspaceTasks=[localTask,...workspaceTasks];saveWorkspaceTasks();
    if(state.page==='tasks')render();
    if(typeof window.briefreadRefreshTasksBadge==='function')window.briefreadRefreshTasksBadge();
    if(!user||isDemo)return localTask;
    try{
      const result=await api('/api/ops/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(taskOwnerKey===key&&result?.data){
        const remote=normalizeWorkspaceTask(result.data);
        workspaceTasks=workspaceTasks.filter(t=>t.id!==localTask.id);
        workspaceTasks.unshift(remote);saveWorkspaceTasks();
        if(state.page==='tasks')render();
        return remote;
      }
    }catch{localTask.localOnly=true;saveWorkspaceTasks();}
    return localTask;
  },
  move:async(idOrTitle,nextStatus)=>{
    if(!taskStatuses.some(([s])=>s===nextStatus))return null;
    const q=String(idOrTitle||'').trim().toLowerCase();
    const hit=workspaceTasks.find(t=>t.id.toLowerCase()===q)||workspaceTasks.find(t=>t.title.toLowerCase()===q)||workspaceTasks.find(t=>q&&t.title.toLowerCase().includes(q));
    if(!hit)return null;
    await updateWorkspaceTaskStatus(hit.id,nextStatus);
    if(typeof window.briefreadRefreshTasksBadge==='function')window.briefreadRefreshTasksBadge();
    return hit;
  },
  remove:async(idOrTitle)=>{
    const q=String(idOrTitle||'').trim().toLowerCase();
    const hit=workspaceTasks.find(t=>t.id.toLowerCase()===q)||workspaceTasks.find(t=>t.title.toLowerCase()===q)||workspaceTasks.find(t=>q&&t.title.toLowerCase().includes(q));
    if(!hit)return null;
    workspaceTasks=workspaceTasks.filter(t=>t.id!==hit.id);saveWorkspaceTasks();
    if(state.page==='tasks')render();
    if(typeof window.briefreadRefreshTasksBadge==='function')window.briefreadRefreshTasksBadge();
    const {user,isDemo}=taskOwnerContext();
    if(user&&!isDemo&&!hit.localOnly){try{await api('/api/ops/tasks/'+encodeURIComponent(hit.id),{method:'DELETE'});}catch{}}
    return hit;
  },
};
window.briefreadCalendarAgent={
  scheduleEvent:async(opts={})=>{
    const brief=state.brief;
    const tomorrow=new Date(Date.now()+86400000);
    const defaultDate=new Date(tomorrow.getTime()-tomorrow.getTimezoneOffset()*60000).toISOString().slice(0,10);
    const titleText=String(opts.title||'').trim()||(brief&&typeof generateSmartBriefTitle==='function'?`BriefReady · ${generateSmartBriefTitle(brief)}`:'Project Scope Review');
    const dateVal=/^\d{4}-\d{2}-\d{2}$/.test(String(opts.date||''))?String(opts.date):defaultDate;
    const timeVal=/^\d{1,2}:\d{2}$/.test(String(opts.time||''))?String(opts.time).padStart(5,'0'):'10:00';
    const agendaVal=String(opts.agenda||'').trim()||'Review scope, open decisions & next deliverables.';
    const durVal=Math.max(15,Math.min(240,Number(opts.duration||30)));
    const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
    const gcalToken=window.briefreadAuth?.getGoogleCalendarToken?.()||'';
    if(gcalToken){
      try{
        const res=await api('/api/calendar/events',{
          method:'POST',
          headers:{'Content-Type':'application/json','X-Google-Calendar-Token':gcalToken},
          body:JSON.stringify({title:titleText,date:dateVal,time:timeVal,duration_minutes:durVal,time_zone:timeZone,agenda:agendaVal})
        });
        if(res?.created){
          log('Added Google Calendar event via AI agent: '+(res.event?.summary||titleText));
          await refreshCalendarEvents(true);
          return {created:true,event:res.event||null,title:titleText,date:dateVal,time:timeVal};
        }
      }catch{}
    }
    if($('calTitle'))$('calTitle').value=titleText;
    if($('calDate'))$('calDate').value=dateVal;
    if($('calTime'))$('calTime').value=timeVal;
    if($('calAgenda'))$('calAgenda').value=agendaVal;
    $('calendarPrepDialog')?.showModal?.();
    return {created:false,openedDialog:true,title:titleText,date:dateVal,time:timeVal};
  }
};
async function updateWorkspaceTaskStatus(id,status){
  if(!taskStatuses.some(([value])=>value===status))return;
  const task=workspaceTasks.find(item=>item.id===id);if(!task)return;
  task.status=status;saveWorkspaceTasks();render();
  const {user,isDemo,key}=taskOwnerContext();if(!user||isDemo||task.localOnly)return;
  try{await api('/api/ops/tasks/'+encodeURIComponent(id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});if(taskOwnerKey===key){taskSyncStatus='connected';taskSyncMessage='';saveWorkspaceTasks();}}
  catch{if(taskOwnerKey===key){task.localOnly=true;taskSyncStatus='device';taskSyncMessage='Status saved on this device because workspace sync is unavailable.';saveWorkspaceTasks();toast('Status saved on this device.');}}
  if(state.page==='tasks')render();
}
async function updateWorkspaceTaskPriority(id,priority){
  if(!taskPriorities.some(([value])=>value===priority))return;
  const task=workspaceTasks.find(item=>item.id===id);if(!task)return;
  task.priority=priority;saveWorkspaceTasks();render();
  const {user,isDemo,key}=taskOwnerContext();if(!user||isDemo||task.localOnly)return;
  try{await api('/api/ops/tasks/'+encodeURIComponent(id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({priority})});if(taskOwnerKey===key){taskSyncStatus='connected';taskSyncMessage='';saveWorkspaceTasks();}}
  catch{if(taskOwnerKey===key){task.localOnly=true;taskSyncStatus='device';taskSyncMessage='Priority saved on this device because workspace sync is unavailable.';saveWorkspaceTasks();toast('Priority saved on this device.');}}
}
async function deleteWorkspaceTask(id){
  const task=workspaceTasks.find(item=>item.id===id);if(!task)return;
  if(!(await (window.briefreadConfirm?.(`Delete task "${task.title}"?`,{title:'Delete task?',confirmLabel:'Delete'})??Promise.resolve(true))))return;
  workspaceTasks=workspaceTasks.filter(item=>item.id!==id);saveWorkspaceTasks();render();
  const {user,isDemo,key}=taskOwnerContext();if(!user||isDemo||task.localOnly)return;
  try{await api('/api/ops/tasks/'+encodeURIComponent(id),{method:'DELETE'});if(taskOwnerKey===key){taskSyncStatus='connected';toast('Task deleted from workspace.');}}
  catch{if(taskOwnerKey===key){taskSyncStatus='device';toast('Task deleted locally; workspace API deletion unavailable.');}}
}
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
  return {page:'dashboard',filter:'all',tab:'preview'};
}
let lastNonStudioPage=readLastNonStudio().page;
let shareTokenRoute='';
function parseHashRoute(rawHash){
  const clean=String(rawHash||'').replace(/^#/,'');
  if(clean.startsWith('share/')){
    shareTokenRoute=clean.slice(6).replace(/[^a-zA-Z0-9_-]/g,'');
    return 'share';
  }
  if(clean.startsWith('brief/')){
    const briefRef=clean.slice(6).trim();
    shareTokenRoute='';
    if(briefRef && (!state.brief || state.brief.request_id!==briefRef)){
      const sMatch=briefRef.match(/^SAMPLE-(\d+)$/i);
      if(sMatch && window.briefreadSamples?.buildRichSampleBrief){
        const idx=Math.max(0,Number(sMatch[1])-1);
        state.brief=window.briefreadSamples.buildRichSampleBrief(idx);
        state.demo=true;
        state.text=state.brief.original_request||'';
        state.files=[];
        resetResults();
        if(typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(state.brief);
      }else{
        const savedHit=(state.saved||[]).find(x=>String(x.brief?.request_id||'')===briefRef);
        if(savedHit){
          state.demo=Boolean(savedHit.demo);
          state.brief=structuredClone(savedHit.brief);
          state.text=state.brief.original_request||'';
          resetResults();
          if(typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(state.brief);
        }
      }
    }
    return 'studio';
  }
  shareTokenRoute='';
  return resolvePage(clean);
}
function syncDocumentTitle(page){
  if(page==='studio' && state.brief){
    document.title=`${generateSmartBriefTitle(state.brief)} — BriefReady`;
    return;
  }
  const label=pages[page]||'Scoping Studio';
  document.title=`${label} — BriefReady`;
}
function go(page,opts={}){
  if(typeof page==='string'&&page.startsWith('share/')){
    shareTokenRoute=page.slice(6).replace(/[^a-zA-Z0-9_-]/g,'');
    page='share';
  }
  if(retiredComposerRoutes.has(page))page='dashboard';
  if(retiredBriefRoutes.has(page))page='studio';
  if(page==='permissions'){window.__brSettingsTab='permissions';page='settings';}
  if(!pages[page])return;
  const prev=state.page;
  if(prev!==page&&typeof stopSpeechInput==='function')stopSpeechInput();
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
  const hashStr=page==='share'&&shareTokenRoute
    ? '#share/'+shareTokenRoute
    : page==='studio'&&state.brief?.request_id
      ? '#brief/'+state.brief.request_id
      : '#'+page;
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
  const target=origin.page&&origin.page!=='studio'&&pages[origin.page]?origin.page:'dashboard';
  go(target);
}
function closeMenu(){$('sidebar').classList.remove('open');$('scrim').classList.remove('open');$('scrim').hidden=true;$('menuToggle').setAttribute('aria-expanded','false');}
function render(){
  if(typeof syncExperience==='function')syncExperience(state.page);
  if(state.page==='studio'){
    if(window.briefreadStudioPreview)window.briefreadStudioPreview.paint();
    return;
  }
  if(setupPages.has(state.page))return;
  renderNav();$('crumb').textContent=pages[state.page];
  const composerPage=state.page==='dashboard';
  document.querySelector('.app').classList.toggle('home-page',composerPage);
  document.querySelector('.app').classList.toggle('workspace-home',state.page==='dashboard');
  const topbar=document.querySelector('.app > .main > .topbar');
  if(topbar)topbar.hidden=composerPage;
  const breadcrumb=document.querySelector('.breadcrumbs');
  const backButton=breadcrumb?.querySelector('[data-home-back]');
  if(state.page==='dashboard')backButton?.remove();
  else if(breadcrumb&&!backButton)breadcrumb.insertAdjacentHTML('afterbegin','<button type="button" class="workspace-home-back" data-home-back data-nav="dashboard" aria-label="Back to Home" title="Back to Home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6M9 12h11"/></svg></button>');
  $('settingsTrigger').innerHTML=icon('settings',18);
  $('menuToggle').innerHTML=icon('menu',19);
  $('content').innerHTML=`<div class="br-view-enter">${typeof workspaceWorkflowBar==='function'?workspaceWorkflowBar():''}${composerPage?home():view()}</div>`;
  window.briefreadTheme?.initReveals?.($('content'));
  if(composerPage)bindComposer();
  if(typeof mountWorkspaceShell==='function')mountWorkspaceShell();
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
  if(window.briefreadSamples?.buildRichSampleBrief)return window.briefreadSamples.buildRichSampleBrief(0);
  return {schema_version:'1.0',request_id:'SAMPLE-001',original_request:samples[0].text,decision_gate:{project_type:'website',ambiguity_severity:3,has_clear_budget:false,has_hard_deadline:false,has_target_audience:false,has_deliverables:true,has_vague_adjectives:true,is_scope_creep_request:false},confirmed_items:[],unclear_items:[],missing_decisions:[],definition_of_done:[],client_questions:[],conflicts:[],risk_alerts:[],validation_warnings:[],provider_metadata:{provider:'fake',model:'Curated sample',schema_version:'1.0'}};
}
function openSampleBrief(sampleIdx,tab='preview'){
  const idx=Math.max(0,Math.min(samples.length-1,Number(sampleIdx)||0));
  const brief=window.briefreadSamples?.buildRichSampleBrief
    ? window.briefreadSamples.buildRichSampleBrief(idx)
    : demoBrief();
  state.brief=brief;
  state.demo=true;
  state.text=brief.original_request||'';
  state.context='';
  state.files=[];
  resetResults();
  if(typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(brief);
  if(window.briefreadStudioPreview)window.briefreadStudioPreview.resetForNewBrief();
  if(typeof studioMessages!=='undefined'){
    studioMessages.length=0;
    studioMessages.push({
      id:'m_sample_'+(idx+1),
      role:'assistant',
      meta:'Sample brief · Offline ready',
      text:`Opened sample **${brief.custom_title||samples[idx]?.name||'Project'}**. Click any requirement to highlight its exact client quote, test resolving open decisions, inspect the task board, or preview exports.`,
      streaming:false,
      feedback:null,
    });
  }
  log('Opened sample brief '+brief.request_id);
  go('studio');
  if(window.briefreadStudioPreview)window.briefreadStudioPreview.openTab(tab||'preview');
}
window.openSampleBrief=openSampleBrief;
async function duplicateActiveSampleToWorkspace(requireSignIn=false){
  if(!state.brief)return;
  if(requireSignIn && !(typeof activeGoogleUser==='function'&&activeGoogleUser())){
    try{sessionStorage.setItem('briefread.post_signin_hash',state.brief?.request_id?'#brief/'+state.brief.request_id:'#saved');}catch{}
    toast('Sign in with Google to save this sample to your personal workspace.');
    go('signin');
    return;
  }
  const cloned=structuredClone(state.brief);
  cloned.request_id='req_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6);
  cloned.savedAt=new Date().toISOString();
  const baseTitle=String(cloned.custom_title||generateSmartBriefTitle(cloned)).trim();
  cloned.custom_title=state.demo?`${baseTitle} (Copy)`:baseTitle;
  delete cloned.sample_index;
  const tasksSeed=Array.isArray(cloned.sample_tasks)?cloned.sample_tasks:[];
  state.brief=cloned;
  state.demo=false;
  if(typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(cloned);
  const entry={title:cloned.custom_title,savedAt:cloned.savedAt,brief:structuredClone(cloned),demo:false,storage:'browser'};
  state.saved=[entry,...state.saved.filter(x=>x.brief?.request_id!==cloned.request_id)].slice(0,60);
  saveProjects();
  if(tasksSeed.length && window.briefreadWorkspaceTasks?.create){
    for(const t of tasksSeed.slice(0,4)){
      await window.briefreadWorkspaceTasks.create(t.title,{status:t.status||'todo',priority:t.priority||'medium',project_id:cloned.request_id,description:t.ref?`Linked to ${t.ref}`:''});
    }
  }
  log('Duplicated sample as editable project '+cloned.request_id);
  go('studio');
  window.briefreadStudioPreview?.paint?.();
  toast('Saved to your workspace — edit freely.');
}
window.duplicateActiveSampleToWorkspace=duplicateActiveSampleToWorkspace;
async function api(path,options={}){
  const origin=state.api.replace(/\/+$/,'');
  const headers={...(options.headers||{})};
  const needsAuth=/^\/api\/(cms|briefs|workspaces|auth|ops|mcp|oauth|calendar)(\/|$|\?)/.test(path);
  if(needsAuth){
    try{
      if(!window.briefreadAuth?.isDemoSession?.() && window.briefreadAuth?.getIdToken && !headers.Authorization && !headers.authorization){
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
let openSavedMenuIndex=null;
function renderSavedMenu(i){
  const isOpen=openSavedMenuIndex===i;
  return `<div class="saved-menu-wrap">
    <button type="button" class="saved-dots-btn ${isOpen?'is-open':''}" data-saved-menu="${i}" aria-haspopup="menu" aria-expanded="${isOpen}" aria-label="Project actions" title="More actions">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
    </button>
    ${isOpen?`<div class="saved-menu-pop" role="menu">
      <button type="button" role="menuitem" data-rename-saved="${i}">Rename</button>
      <button type="button" role="menuitem" data-dup="${i}">Duplicate</button>
      <button type="button" role="menuitem" data-export-saved="${i}">Export JSON</button>
      <button type="button" role="menuitem" class="is-danger" data-delete="${i}">Delete</button>
    </div>`:''}
  </div>`;
}
function heading(name,description,action=''){return `<div class="view-head"><div><div class="eyebrow br-track-kicker">${independent.has(state.page)?'WORKSPACE':'BRIEF WORKSPACE'}</div><h1 data-br-text-reveal="words">${name}</h1><p>${description}</p></div>${action}</div>`;}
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
  if(state.page==='tasks')return workspaceTasksView();
  if(state.page==='calendar')return calendarPageView();
  if(state.page==='mcp')return mcpPageView();
  if(state.page==='workspace-clients')return typeof briefWorkspaceClients==='function'?briefWorkspaceClients():clientPluginsView();
  if(state.page==='workspace-documents')return briefWorkspaceDocuments();
  if(state.page==='policies')return policyView();
  if(state.page==='share')return window.briefreadStudioPreview?.renderSharedView?.(shareTokenRoute)||'<div class="card panel">Loading shared snapshot…</div>';
  if(state.page==='freelance')return freelanceView();
  if(state.page==='plugins')return clientPluginsView();
  if(state.page==='permissions')return window.briefreadChatAgent?window.briefreadChatAgent.permissionsView():'';
  if(state.page==='cms')return cmsView();
  if(state.page==='dashboard')return briefWorkspaceDashboard();
  if(state.page==='samples'){
    const cats=['All',...new Set(samples.map(s=>s.cat))];
    const q=sampleSearchQuery.trim().toLowerCase();
    const filtered=samples.map((s,i)=>({s,i})).filter(({s})=>(sampleCategoryFilter==='All'||s.cat===sampleCategoryFilter)&&(!q||s.name.toLowerCase().includes(q)||s.sub.toLowerCase().includes(q)||s.text.toLowerCase().includes(q)||(s.tags||[]).some(t=>t.toLowerCase().includes(q))));
    return `
      <section class="showcase-hero">
        <div class="showcase-hero-copy">
          <span class="br-track-kicker">SHOWCASE GALLERY</span>
          <h1 data-br-text-reveal="words">Explore what’s possible.</h1>
          <p class="muted">Explore structured project examples, reusable brief templates, and complete evidence-linked scoping workflows.</p>
        </div>
        <div class="showcase-hero-actions">
          <button type="button" class="primary" data-action="freshBrief">Or start from a prompt ${icon('arrow',15)}</button>
        </div>
      </section>
      <div class="showcase-toolbar">
        <div class="sample-filter-row" role="tablist" aria-label="Filter templates by discipline">
          ${cats.map(c=>`<button type="button" role="tab" aria-selected="${sampleCategoryFilter===c}" class="showcase-tab ${sampleCategoryFilter===c?'active':''}" data-sample-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <input type="search" id="sampleSearchInput" class="showcase-search" value="${esc(sampleSearchQuery)}" placeholder="Search templates…" aria-label="Search showcase templates">
      </div>
      ${filtered.length?`<div class="showcase-grid">
        ${filtered.map(({s,i})=>{
          const sb=window.briefreadSamples?.buildRichSampleBrief?window.briefreadSamples.buildRichSampleBrief(i):null;
          const rd=sb&&window.briefreadSamples?.computeBriefReadiness?window.briefreadSamples.computeBriefReadiness(sb):null;
          return `<article class="showcase-card br-reveal">
          ${typeof galleryArt==='function'?galleryArt(i,{cat:s.cat,level:s.level||'Standard'}):''}
          <div class="showcase-card-body">
            <div class="row" style="justify-content:space-between;align-items:center;gap:6px"><h3>${esc(s.name)}</h3>${rd?`<span class="br-readiness-mini ${rd.score>=80?'is-high':rd.score>=45?'is-mid':'is-low'}">${rd.score}% ready</span>`:''}</div>
            <p class="showcase-desc">${esc(s.text)}</p>
            <div class="sample-tags">${(s.tags||[]).map(t=>`<span>${esc(t)}</span>`).join('')}</div>
            <div class="row" style="gap:8px;margin-top:auto;padding-top:8px">
              <button type="button" class="primary grow sp-sm-btn" data-sample-open="${i}">Open sample ${icon('arrow',14)}</button>
              <button type="button" class="secondary sp-sm-btn" data-sample="${i}" title="Prefill prompt on Home">Prefill</button>
            </div>
          </div>
        </article>`;
        }).join('')}
      </div>`:`<div class="card panel empty" style="text-align:center;padding:40px 20px"><h3>No matching templates</h3><p class="muted">Clear your search or switch back to All categories.</p><button type="button" class="secondary" data-action="resetShowcase">Reset filters</button></div>`}`;
  }
  if(state.page==='saved'){
    const bp=window.briefreadPersistence;
    if(bp && bp.cloudStatus==='unknown'){void bp.probeAndSyncCloud().then(()=>{if(state.page==='saved')render();});}
    const views=readLocal(recentViewsKey,{});
    const cloudList=(bp?.cloudBriefs||[]).filter(cb=>savedScopeTab==='all'||(savedScopeTab==='recent'&&views['cloud:'+cb.brief_id]));
    const resumeBtn=state.brief?'<button type="button" class="primary" data-nav="overview">Resume active brief</button>':'';
    const filteredLocal=state.saved
      .map((s,i)=>({s,i}))
      .filter(({s})=>{
        const q=savedSearchQuery.trim().toLowerCase();
        const type=String(s.brief?.decision_gate?.project_type||'other');
        if(savedScopeTab==='recent'){
          if(!views[briefViewKey(s)])return false;
        }
        return (!q||s.title.toLowerCase().includes(q)||type.includes(q)) && (savedTypeFilter==='all'||type===savedTypeFilter);
      })
      .sort((a,bItem)=>{
        if(savedScopeTab==='recent')return (views[briefViewKey(bItem.s)]||0)-(views[briefViewKey(a.s)]||0);
        if(savedSortOrder==='oldest')return new Date(a.s.savedAt)-new Date(bItem.s.savedAt);
        if(savedSortOrder==='title')return a.s.title.localeCompare(bItem.s.title);
        return new Date(bItem.s.savedAt)-new Date(a.s.savedAt);
      });
    const localBody=filteredLocal.length?(savedViewMode==='grid'
      ? (window.briefreadSamples?.renderBriefCardHtml
          ? `<div class="showcase-grid">${filteredLocal.map(({s,i})=>{
              const readiness=window.briefreadSamples.computeBriefReadiness(s.brief);
              const pType=title(s.brief?.decision_gate?.project_type||'other');
              const isDraft=s.brief?.provider_metadata?.provider==='local';
              return window.briefreadSamples.renderBriefCardHtml({
                titleText:s.title,
                summaryText:(s.brief?.original_request||'').slice(0,115)+((s.brief?.original_request||'').length>115?'…':''),
                category:pType,
                level:isDraft?'Local Draft':'Reviewed',
                readiness:readiness.score,
                reqCount:readiness.reqTotal,
                openDecCount:readiness.openDecisions,
                updatedLabel:'Updated '+new Date(s.savedAt).toLocaleDateString(undefined,{month:'short',day:'numeric'}),
                actionAttr:`data-open="${i}"`,
                isSample:Boolean(s.demo),
                menuHtml:renderSavedMenu(i),
              });
            }).join('')}</div>`
          : `<div class="showcase-grid">${filteredLocal.map(({s,i})=>{
              const reqCount=active(s.brief?.confirmed_items).length;
              const pType=title(s.brief?.decision_gate?.project_type||'other');
              const isDraft=s.brief?.provider_metadata?.provider==='local';
              return `<article class="showcase-card">
                ${typeof galleryArt==='function'?galleryArt(i,{cat:pType,level:isDraft?'Draft':'Reviewed'}):''}
                <div class="showcase-card-body">
                  <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px">
                    <button type="button" class="saved-row-link" data-open="${i}"><h3>${esc(s.title)}</h3></button>
                    ${renderSavedMenu(i)}
                  </div>
                  <p class="muted" style="font-size:12.5px;margin:0">${reqCount} ${reqCount===1?'requirement':'requirements'} · ${esc(new Date(s.savedAt).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))}</p>
                </div>
              </article>`;
            }).join('')}</div>`)
      : `<div class="saved-list">${filteredLocal.map(({s,i})=>{
          const readiness=window.briefreadSamples?.computeBriefReadiness?window.briefreadSamples.computeBriefReadiness(s.brief):{score:0,reqTotal:active(s.brief?.confirmed_items).length,openDecisions:active(s.brief?.missing_decisions).filter(m=>!(m.resolved_value||'').trim()).length};
          const pType=title(s.brief?.decision_gate?.project_type||'other');
          const isDraft=s.brief?.provider_metadata?.provider==='local';
          return `<article class="saved-list-card" data-open-brief="${i}" tabindex="0" aria-label="Open saved brief: ${esc(s.title)}">
            <div class="saved-list-copy">
              <div class="saved-list-title"><button type="button" class="saved-row-link" data-open="${i}"><strong>${esc(s.title)}</strong></button>${tag(isDraft?'Draft':'Reviewed',isDraft)}<span class="tag">${esc(pType)}</span><span class="br-readiness-mini ${readiness.score>=80?'is-high':readiness.score>=45?'is-mid':'is-low'}">${readiness.score}% ready</span></div>
              <p class="muted">${readiness.reqTotal} ${readiness.reqTotal===1?'requirement':'requirements'} · ${readiness.openDecisions} open decision${readiness.openDecisions===1?'':'s'} · Updated ${esc(new Date(s.savedAt).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))}</p>
            </div>
            <div class="saved-list-actions">
              <button type="button" class="secondary sp-sm-btn" data-open="${i}">Open →</button>
              ${renderSavedMenu(i)}
            </div>
          </article>`;
        }).join('')}</div>`)
      : (state.saved.length
          ? '<div class="card panel empty">No saved briefs match your current filter.</div>'
          : `<section class="ws-empty-guide card panel">
              <div>
                <span class="workspace-kicker">GET STARTED IN SECONDS</span>
                <h2>No saved projects yet — start with an interactive sample</h2>
                <p class="muted">Open any sample brief immediately without signing in, inspect verbatim source quotes, test resolving open decisions, or paste your own client request.</p>
              </div>
              <div class="ws-samples-strip">
                ${[0,1,2].map(idx=>{
                  const sb=window.briefreadSamples?.buildRichSampleBrief?window.briefreadSamples.buildRichSampleBrief(idx):null;
                  const rd=sb&&window.briefreadSamples?.computeBriefReadiness?window.briefreadSamples.computeBriefReadiness(sb):{score:55,reqTotal:4,openDecisions:3};
                  return window.briefreadSamples?.renderBriefCardHtml?window.briefreadSamples.renderBriefCardHtml({
                    titleText:sb?.custom_title||samples[idx]?.name,
                    summaryText:samples[idx]?.sub||'',
                    category:samples[idx]?.cat||'Project',
                    level:samples[idx]?.level||'Standard',
                    readiness:rd.score,
                    reqCount:rd.reqTotal,
                    openDecCount:rd.openDecisions,
                    actionAttr:`data-sample-open="${idx}"`,
                    isSample:true,
                  }):'';
                }).join('')}
              </div>
              <div class="row" style="gap:8px;flex-wrap:wrap">
                <button type="button" class="primary" data-action="freshBrief">${icon('plus',15)} Or paste a client message</button>
                <button type="button" class="secondary" data-nav="samples">Browse all ${samples.length} templates</button>
              </div>
            </section>`);
    const cloudCards=cloudList.length?`<div class="stack" style="margin-bottom:18px"><h2 style="font-size:15px">Synced briefs</h2>${cloudList.map(cb=>`<article class="card panel row"><div class="grow"><h2>${esc(cb.title)}</h2><p class="muted">v${esc(cb.version||1)} · ${esc(cb.updated_at?new Date(cb.updated_at).toLocaleString():'')}</p></div><button class="secondary" data-open-cloud="${esc(cb.brief_id)}">Open</button><button class="icon-btn" data-delete-cloud="${esc(cb.brief_id)}" aria-label="Delete brief">${icon('close',16)}</button></article>`).join('')}</div>`:'';
    return heading('My briefs','Your project scoping workspace.',`<div class="row">${resumeBtn}<button type="button" class="secondary" data-nav="samples">Explore showcase</button><button type="button" class="primary" data-action="freshBrief">${icon('plus',15)} New brief</button></div>`)+
      `<div class="saved-header-bar">
        <div class="sp-seg" role="tablist" aria-label="Brief collection filter">
          ${[['all','All briefs'],['you','Created by you'],['recent','Recently viewed']].map(([id,lbl])=>`<button type="button" role="tab" aria-selected="${savedScopeTab===id}" class="${savedScopeTab===id?'active':''}" data-saved-scope="${id}">${lbl}</button>`).join('')}
        </div>
        <div class="sp-seg" role="group" aria-label="View mode">
          <button type="button" class="${savedViewMode==='list'?'active':''}" data-saved-view="list">List</button>
          <button type="button" class="${savedViewMode==='grid'?'active':''}" data-saved-view="grid">Grid</button>
        </div>
      </div>
      <div class="saved-toolbar">
        <input type="text" id="savedFilterInput" value="${esc(savedSearchQuery)}" placeholder="Filter the list of my briefs…" aria-label="Filter saved briefs">
        <select id="savedTypeSelect" aria-label="Filter by project type"><option value="all" ${savedTypeFilter==='all'?'selected':''}>All types</option><option value="website" ${savedTypeFilter==='website'?'selected':''}>Websites</option><option value="video_production" ${savedTypeFilter==='video_production'?'selected':''}>Video</option><option value="mobile_app" ${savedTypeFilter==='mobile_app'?'selected':''}>Mobile apps</option><option value="branding_design" ${savedTypeFilter==='branding_design'?'selected':''}>Design</option></select>
        <select id="savedSortSelect" aria-label="Sort saved briefs"><option value="newest" ${savedSortOrder==='newest'?'selected':''}>Updated ↓</option><option value="oldest" ${savedSortOrder==='oldest'?'selected':''}>Oldest first</option><option value="title" ${savedSortOrder==='title'?'selected':''}>Name A–Z</option></select>
      </div>`+cloudCards+localBody;
  }
  if(state.page==='intelligence')return window.briefreadReqIntel?.view?.()||'<section class="card panel"><p class="muted">Requirement Intelligence module loading…</p></section>';
  if(state.page==='settings'){
    const tab=window.__brSettingsTab||'appearance';
    const gUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
    const isDemo=Boolean(gUser?.isDemo||gUser?.provider==='demo');
    const isOwner=typeof isCmsOwnerLocal==='function'&&isCmsOwnerLocal();
    const prefs=typeof localSetup==='function'?localSetup():{reduceMotion:false,destination:'dashboard',workspaceName:'My Studio'};
    const statusOk=!state.health||state.health.status==='ok';
    const navItems=[['appearance','Appearance'],['profile','Profile'],['workspace','Workspace'],['integrations','Integrations'],['ai','AI Services'],['privacy','Privacy'],['security','Security'],['terms','Terms & Conditions'],['permissions','Permissions']];
    const consent=window.briefreadConsent?.get?.();
    let panel='';
    if(tab==='appearance'){
      panel=`<section class="card panel stack"><h2>Appearance & Themes</h2><p class="muted">Choose a workspace theme. Your current work stays saved.</p>${window.briefreadTheme?window.briefreadTheme.renderSwatches():''}<div class="settings-row"><div><strong>Interface motion</strong><small>${prefs.reduceMotion?'Reduced animations enabled':'Standard refined transitions'}</small></div><button type="button" class="secondary" data-setup-action="account">Edit motion</button></div></section>`;
    }else if(tab==='profile'){
      panel=`<section class="card panel stack"><h2>Personal Profile</h2><div class="settings-row"><div><strong>${gUser?esc(gUser.displayName):(prefs.name||'Guest session')}${isDemo?' <span class="demo-inline-pill">Demo</span>':''}</strong><small>${isDemo?'demo@briefready.app · Local demo sandbox (isolated browser storage)':(gUser?esc(gUser.email):'Sign in with Google or try Demo Login')}</small></div><div class="row" style="gap:6px;flex-wrap:wrap">${isDemo?'<button class="secondary" data-setup-action="reset-demo">Reset demo data</button><button class="primary" data-setup-action="switch-account">Sign in with Google</button><button class="secondary" data-setup-action="signout">Sign out</button>':(gUser?'<button class="secondary" data-setup-action="account">Edit profile</button><button class="secondary" data-setup-action="signout">Sign out</button>':'<button class="primary" data-setup-action="signin-page">Sign in / Demo login</button>')}</div></div><div class="settings-row"><div><strong>Workspace onboarding</strong><small>Re-run the 3-step studio setup wizard anytime</small></div><button type="button" class="secondary" data-setup-action="reset-onb">Run onboarding</button></div></section>`;
    }else if(tab==='workspace'){
      panel=`<section class="card panel stack"><h2>Workspace Preferences</h2><div class="settings-row"><div><strong>Workspace name</strong><small>${esc(prefs.workspaceName||'My Studio')}</small></div><button type="button" class="secondary" data-setup-action="reset-onb">Change</button></div><div class="settings-row"><div><strong>Default start page</strong><small>Where BriefReady opens when you sign in</small></div><span class="tag">${esc(title(prefs.destination||'dashboard'))}</span></div><div class="settings-row"><div><strong>Activity history</strong><small>Clear local browser audit log entries</small></div><button type="button" class="secondary" data-action="clearHistory">Clear history</button></div></section>`;
    }else if(tab==='integrations'){
      const mcpEndpoint=(state.api||location.origin).replace(/\/+$/,'')+'/api/mcp';
      panel=`<section class="card panel stack"><h2>Connect an AI assistant</h2><p class="muted">BriefReady exposes project and task tools through MCP. Connected assistants can read project details and stage a task only when the request includes your confirmation.</p><div class="settings-row"><div><strong>Protected MCP address</strong><small>Copy this into your assistant’s connection settings.</small><code id="mcpEndpoint" class="integration-endpoint">${esc(mcpEndpoint)}</code></div><button type="button" class="secondary" data-action="copyMcpEndpoint">Copy address</button></div><div class="notice">The endpoint requires a valid Bearer session token. Store credentials in your assistant’s secure settings. BriefReady does not show, copy, or save your sign-in token, and each assistant has its own connection setup.</div><p class="muted">External messages, Google Calendar events, and payouts are not part of this connection.</p></section>`;
    }else if(tab==='ai'){
      panel=`<section class="card panel stack"><h2>AI & Service Status</h2><div class="settings-row"><div><strong>Analysis service</strong><small>Status of the live scoping engine</small></div><div class="row"><span class="status-pill ${statusOk?'':'offline'}"><i></i>${statusOk?'Ready':'Check needed'}</span><button type="button" class="secondary" data-action="health">Test</button></div></div><div id="serviceMessage" role="status">${state.health?healthStatusCards(state.health):''}</div>${isOwner?`<details class="dev-details"><summary>Owner diagnostics</summary><form id="settingsForm" class="stack" style="margin-top:10px"><label class="field"><span>Service origin</span><input id="apiOrigin" type="url" value="${esc(state.api)}"></label><div class="row"><button class="primary" type="submit">Save</button>${btn('Deep check','deepHealth','shield')}</div></form></details>`:''}</section>`;
    }else if(tab==='privacy'){
      panel=`<section class="card panel stack"><h2>Privacy</h2><div class="settings-row"><div><strong>Policies & terms</strong><small>Data handling, acceptable use, and AI guidelines</small></div><button type="button" class="secondary" data-nav="policies">View documents</button></div><div class="settings-row"><div><strong>Transient drafts</strong><small>Raw client requests remain in browser memory unless saved or exported explicitly.</small></div>${tag('Active',false)}</div></section>`;
    }else if(tab==='security'){
      panel=`<section class="card panel stack"><h2>Security</h2><div class="settings-row"><div><strong>Server-only API keys</strong><small>Zero provider credentials ship to the browser or exported ZIP packs.</small></div>${tag('Enforced',false)}</div>${isOwner?'<div class="settings-row"><div><strong>Owner Vault</strong><small>Manage encrypted rotation key pools separately from user settings.</small></div><button type="button" class="primary" data-nav="cms">Open Vault</button></div>':''}</section>`;
    }else if(tab==='terms'){
      panel=`<section class="card panel stack"><h2>Terms & Conditions</h2><div class="settings-row"><div><strong>Consent status</strong><small>${consent?`Accepted on ${esc(new Date(consent.acceptedAt).toLocaleString())} (v${esc(consent.version)})`:'Not yet accepted on this browser'}</small></div>${tag(consent?'Accepted':'Pending',!consent)}</div><div class="settings-row"><div><strong>Full legal documents</strong><small>Terms of use, Privacy Policy, Data Storage, AI Output Policy, and Acceptable Use</small></div><button type="button" class="secondary" data-nav="policies">Read Policies</button></div>${consent?'<div class="settings-row"><div><strong>Withdraw acceptance</strong><small>Require re-checking Terms & Privacy on next sign-in</small></div><button type="button" class="secondary" data-action="revokeConsent">Withdraw</button></div>':''}</section>`;
    }else if(tab==='permissions'){
      panel=window.briefreadChatAgent?.permissionsView?.()||'<section class="card panel"><h2>Permissions & Consent</h2><p class="muted">Permission controls are currently unavailable.</p></section>';
    }else{
      panel=`<section class="card panel stack"><h2>Permissions & Consent</h2><p class="muted">Choose a settings section to manage your workspace.</p></section>`;
    }
    return heading('Settings','Organize your appearance, profile, workspace, AI services, privacy, security, and terms.')+`<div class="settings-shell"><nav class="settings-nav" aria-label="Settings sections">${navItems.map(([id,lbl])=>`<button type="button" class="${tab===id?'active':''}" data-settings-tab="${id}">${lbl}</button>`).join('')}</nav><div>${panel}</div></div>`;
  }
  if(state.page==='help'){
    const docsArticles=[
      {id:'getting-started',group:'Start',title:'Getting Started',desc:'Turn raw client messages, files, and voice notes into verified project briefs in 4 steps.',sections:[
        {id:'intake',h:'1. Submit source material',p:'Open New brief or pick any template from Showcase. Attach PDF, DOCX, TXT, images, or audio (up to 5 files, 20 MB total).'},
        {id:'verify',h:'2. Verify verbatim quotes',p:'Every Confirmed requirement links directly to an exact substring quote in the client request. Approve valid items or reject/edit before planning.'},
        {id:'handoff',h:'3. Export unified handoff',p:'Switch across Preview, Prompt, Questionnaire, AI README, and Code / ZIP. The 24-file ZIP archive matches the Code tree byte-for-byte.'}
      ],code:{
        prompt:`# BriefReady Scoping Contract\nOnly mark requirements Confirmed when supported by an exact verbatim client quote.\nLeave unstated budget, deadline, and revision terms marked "To be confirmed".`,
        json:`{\n  "id": "E1",\n  "category": "Deliverable",\n  "detail": "Logo variations and typography guidelines",\n  "source_quote": "Include logo variations, color palette, typography guidelines",\n  "human_approved": true\n}`,
        markdown:`## Confirmed Requirements\n- **[E1]** Logo variations and typography guidelines\n  > "Include logo variations, color palette, typography guidelines"`
      }},
      {id:'evidence',group:'Core Scoping',title:'Evidence & Verbatim Quotes',desc:'How BriefReady enforces zero-assumption scoping with deterministic substring verification.',sections:[
        {id:'quote-rule',h:'Deterministic matching',p:'Substring quote validation proves the cited phrase exists verbatim in the original client text. Human review remains mandatory for semantic accuracy.'},
        {id:'ask-ai',h:'Line-level Ask AI',p:'Click Ask AI on any requirement row in Studio Preview to quote that exact line into the assistant composer without altering the source text.'}
      ],code:{
        prompt:`Verify that every item in confirmed_items contains a verbatim substring of original_request.`,
        json:`{ "verified": true, "human_approved": false, "human_rejected": false }`,
        markdown:`> **Note:** Substring verification proves existence, not semantic entailment.`
      }},
      {id:'decision-gate',group:'Core Scoping',title:'Decision Gate & Missing Info',desc:'Flagging vague phrasing, missing budgets, and conflicts before committing scope.',sections:[
        {id:'signals',h:'Calibrated signals',p:'Decision Gate checks budget, hard deadline, target audience, deliverables, and prompt-injection risk without inventing answers.'},
        {id:'tbc',h:'To be confirmed fields',p:'Any missing parameter remains To be confirmed until resolved by you or answered via Client Questionnaire.'}
      ],code:{
        prompt:`POST /api/ai/decision { "original_request": "..." }`,
        json:`{ "has_clear_budget": false, "has_hard_deadline": false, "project_type": "saas" }`,
        markdown:`### Open Decisions\n- **Budget range:** To be confirmed`
      }},
      {id:'change-orders',group:'Delivery',title:'Change Orders & Baselines',desc:'Compare new client messages against your locked baseline without inventing prices.',sections:[
        {id:'baseline',h:'Immutable baseline',p:'Locking a baseline preserves the original approved requirements. Follow-up requests generate structured Added / Modified / Removed deltas.'},
        {id:'scripts',h:'3-tone pushback drafts',p:'Prepare Polite, Neutral, or Firm client responses in Client Plugins — nothing sends automatically.'}
      ],code:{
        prompt:`POST /api/change-order { "baseline": {...}, "followup_request": "..." }`,
        json:`{ "added": 2, "modified": 1, "removed": 0 }`,
        markdown:`- **Added:** Extra social media cutdowns`
      }},
      {id:'exports',group:'Delivery',title:'Code / ZIP & IDE Blueprint',desc:'Single-manifest 24-file developer handoff with automatic secret stripping.',sections:[
        {id:'manifest',h:'Unified manifest parity',p:'Files shown in the Studio Code / ZIP explorer match the downloaded fflate ZIP archive path-for-path.'},
        {id:'security',h:'Secret exclusion',p:'API keys, tokens, and private credentials never enter client bundles or exported archives.'}
      ],code:{
        prompt:`# Included in briefread-project-pack.zip\nREADME.md, PROMPT.md, QUESTIONNAIRE.md, MASTER_IDE_PROMPT.md, docs/*, data/*`,
        json:`{ "files": 24, "secretsStripped": true }`,
        markdown:`Click **Download ZIP** at the bottom of the Code / ZIP tab.`
      }},
      {id:'plugins-security',group:'Governance',title:'Client Plugins & Security',desc:'Draft client messages in 3 formats and control assistant permissions.',sections:[
        {id:'plugins',h:'Editable plugin templates',p:'Customize greeting, closing, signature, and priority tags with live Preview and version history.'},
        {id:'privacy',h:'Privacy by default',p:'Raw client requests stay transient in browser memory unless you explicitly save or export.'}
      ],code:{
        prompt:`Permissions: Require approval before applying AI edits or importing client replies.`,
        json:`{ "auto_send": false, "transient_by_default": true }`,
        markdown:`Manage permissions anytime under **Tools → Permissions**.`
      }}
    ];
    const curIdx=Math.max(0,docsArticles.findIndex(a=>a.id===activeDocId));
    const doc=docsArticles[curIdx];
    const prevDoc=docsArticles[curIdx-1]||null;
    const nextDoc=docsArticles[curIdx+1]||null;
    const activeCode=doc.code[activeDocCodeTab]||doc.code.prompt;
    const fb=docFeedbackState[doc.id]||null;
    return `<div class="docs-shell">
      <aside class="docs-nav" aria-label="Documentation topics">
        <div class="docs-nav-head"><strong>Documentation</strong><small class="muted">BriefReady v2.1</small></div>
        ${docsArticles.map(a=>`<button type="button" class="docs-nav-link ${a.id===doc.id?'active':''}" data-doc-id="${esc(a.id)}">${esc(a.title)}</button>`).join('')}
      </aside>
      <article class="docs-article">
        <div class="docs-breadcrumb"><span>Documentation</span><span>/</span><span>${esc(doc.group)}</span><span>/</span><strong>${esc(doc.title)}</strong></div>
        <div class="docs-title-row">
          <div><h1 data-br-text-reveal="words">${esc(doc.title)}</h1><p class="muted">${esc(doc.desc)}</p></div>
          <button type="button" class="secondary sp-sm-btn" data-action="copyDocPage">${icon('copy',14)} Copy page</button>
        </div>
        <div class="docs-callout"><strong>Zero-Assumption Guarantee</strong><span>Confirmed requirements always require a matching verbatim source quote. AI suggestions remain clearly separated until human approval.</span></div>
        ${doc.sections.map(sec=>`<section id="doc-${esc(sec.id)}" class="docs-sec"><h2>${esc(sec.h)}</h2><p>${esc(sec.p)}</p></section>`).join('')}
        <section class="docs-code-card">
          <div class="docs-code-head">
            <div class="sp-seg" role="tablist" aria-label="Code format">
              ${[['prompt','Prompt'],['json','JSON Schema'],['markdown','Markdown']].map(([k,lbl])=>`<button type="button" class="${activeDocCodeTab===k?'active':''}" data-doc-code="${k}">${lbl}</button>`).join('')}
            </div>
            <button type="button" class="secondary sp-sm-btn" data-action="copyDocCode">${icon('copy',14)} Copy</button>
          </div>
          <pre class="docs-pre">${esc(activeCode)}</pre>
        </section>
        <div class="docs-pager">
          ${prevDoc?`<button type="button" class="secondary" data-doc-id="${esc(prevDoc.id)}">← ${esc(prevDoc.title)}</button>`:'<span></span>'}
          ${nextDoc?`<button type="button" class="primary" data-doc-id="${esc(nextDoc.id)}">${esc(nextDoc.title)} →</button>`:'<button type="button" class="primary" data-action="freshBrief">Start New Brief →</button>'}
        </div>
      </article>
      <aside class="docs-toc" aria-label="On this page">
        <span class="docs-toc-label">ON THIS PAGE</span>
        ${doc.sections.map(sec=>`<button type="button" class="docs-toc-link" data-doc-scroll="doc-${esc(sec.id)}">${esc(sec.h)}</button>`).join('')}
        <div class="docs-toc-box">
          <small class="muted">Was this page helpful?</small>
          <div class="row" style="gap:6px;margin-top:6px">
            <button type="button" class="secondary sp-sm-btn ${fb==='yes'?'active':''}" data-doc-fb="yes">Yes</button>
            <button type="button" class="secondary sp-sm-btn ${fb==='no'?'active':''}" data-doc-fb="no">Needs work</button>
          </div>
        </div>
        <div class="docs-toc-links">
          <button type="button" class="sp-link-btn" data-nav="policies">Policies & Terms</button>
          <button type="button" class="sp-link-btn" data-nav="samples">Showcase Gallery</button>
        </div>
      </aside>
    </div>`;
  }
  if(!b)return heading(esc(pages[state.page]),'Open or analyze a brief to unlock this review page.')+'<div class="card panel stack"><h2>No active brief</h2><p class="muted">Paste a client message in the Home workspace, load a sample template, or open a saved project.</p><div class="row"><button class="primary" data-action="freshBrief">New brief</button><button class="secondary" data-nav="samples">Sample gallery</button><button class="secondary" data-nav="saved">My briefs</button></div></div>';
  return briefSubnav(b)+briefView(b);
}
function briefView(b){
  const confirmed=active(b.confirmed_items),unclear=active(b.unclear_items),missing=active(b.missing_decisions),questions=active(b.client_questions);
  switch(state.page){
    case 'overview':return heading('Brief overview','Live scope, source evidence, quick exports, and open decisions.',btn('Save project','save','folder'))+`
      <div class="view-stack">
      ${reviewFlowStrip(b)}
      <div class="card panel row" style="flex-wrap:wrap"><button type="button" class="primary" data-action="copyPrompt">${icon('copy',15)} Copy Prompt</button><button type="button" class="secondary" data-action="copyQuestionnaire">${icon('chat',15)} Copy Questionnaire</button><button type="button" class="secondary" data-action="copyAgent">${icon('file',15)} Copy AI README</button><button type="button" class="secondary" data-action="exportPack">${icon('download',15)} Download ZIP</button><button type="button" class="secondary" data-nav="workspace-clients">Clients &amp; messages</button><button type="button" class="secondary" data-nav="changes">Change Orders</button></div>
      <div class="grid">${[[confirmed.length,b.provider_metadata?.provider==='local'?'Candidate requirements':'Confirmed requirements','scan'],[unclear.length,'Unclear terms','chat'],[missing.filter(x=>!x.resolved_value).length,'Open decisions','gauge']].map(([n,l,ic])=>`<div class="card metric"><span class="metric-icon">${icon(ic,18)}</span><b>${n}</b><small>${l}</small></div>`).join('')}</div>
      <div class="card panel"><div class="row"><div class="grow"><h2>${esc(generateSmartBriefTitle(b))}</h2><p class="muted">${esc(title(b.decision_gate.project_type))} · ${esc(b.request_id)}</p></div>${state.routeDecision?tag(friendlyRouteLabel(state.routeDecision.route),false):''}${tag(b.provider_metadata?.provider==='local'?'Draft':'Verified',b.provider_metadata?.provider==='local')}</div><p style="margin-top:12px">${state.routeDecision?esc(state.routeDecision.reason)+' — ':'Start by checking verbatim source quotes and resolving open decisions before committing timeline or price.'}</p><div class="row" style="margin-top:12px"><button class="primary" data-nav="evidence">Review evidence ${icon('arrow',16)}</button><button class="secondary" data-nav="decision">Decision Gate</button><button class="secondary" data-nav="tasks">Option A / B Plan</button></div></div>
      <div class="card panel"><h2>Next questions</h2>${questions.length?questions.slice(0,3).map(q=>`<div class="quote">${esc(q.question)}</div>`).join(''):'<p class="muted">No questions recorded.</p>'}<div class="row"><button class="secondary" data-nav="questions">View client questions</button><button class="secondary" data-nav="workspace-clients">Open Clients &amp; messages</button></div></div>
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
    case 'questions':return heading('Client questions','Clarify the open points before sharing a commitment.','<div class="row"><button class="secondary" data-nav="decision">Decisions</button><button class="primary" data-client-action="questions">Open Clients &amp; messages</button>'+btn('Copy Questionnaire','copyQuestionnaire','copy')+'</div>')+`<div class="stack">${questions.map(q=>`<article class="card panel"><div class="row">${tag(title(q.priority),q.priority==='high')}<span class="muted">${esc(q.id)}</span></div><h2 style="margin-top:8px">${esc(q.question)}</h2><p class="muted">${esc(q.reason)}</p></article>`).join('')||'<div class="card empty">No open questions.</div>'}</div>`;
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
    const n=state.blueprint?.sections?.length||0;
    const lbl=state.blueprint?.package_profile?.discipline_label||'tailored';
    log(`Compiled ${n}-file ${lbl} pack`);
    toast(`${n} tailored file(s) ready (${lbl}).`);
    return;
  }
  if(action==='enhanceBlueprintAi'){
    if(!state.blueprint&&typeof buildInstantBlueprint==='function'){
      state.blueprint=buildInstantBlueprint(state.brief);
      if(target)target.innerHTML=enhancedBlueprintCards();
    }
    toast('Enhancing tailored pack with AI in background…');
    try{
      const enhanced=await post('/api/ai/generate-prompt',{brief:normalizeBriefForApi(state.brief),preset:'tailored',gate_mode:'allow_open_placeholders',stack:{},project_title:generateSmartBriefTitle(state.brief),prefer_ai:true});
      state.blueprint=enhanced;
      if(enhanced?.package_profile&&state.brief)state.brief.package_profile=enhanced.package_profile;
      log(`AI-enhanced ${enhanced?.sections?.length||0}-file tailored pack`);
      if(target)target.innerHTML=enhancedBlueprintCards();
      toast(`Tailored pack enhanced with AI (${enhanced?.sections?.length||0} files).`);
    }catch(e){toast(e?.message||'AI enhancement unavailable — keeping tailored pack.');}
  }
}
function saveProjects(){try{writeLocal(storageKey,state.saved);return true;}catch{toast('Browser storage is unavailable or full.');return false;}}
function openCommand(){
  const dlg=$('commandDialog'),inp=$('commandInput');
  if(!dlg||!inp)return;
  inp.value='';commandResults('');
  if(!dlg.open)dlg.showModal();
  setTimeout(()=>inp.focus(),20);
}
function commandResults(rawQ=''){
  const box=$('commandResults');if(!box)return;
  const q=String(rawQ||'').trim().toLowerCase();
  const items=[
    ...Object.entries(pages).map(([id,lbl])=>({kind:'Page',label:lbl,sub:'#'+id,act:'nav',val:id})),
    ...state.saved.map((s,i)=>({kind:'Saved Brief',label:s.title,sub:`${active(s.brief?.confirmed_items).length} req`,act:'open',val:String(i)})),
    ...samples.map((s,i)=>({kind:'Template',label:s.name,sub:s.cat,act:'sample',val:String(i)})),
    {kind:'Theme',label:'Switch to Obsidian (Dark)',sub:'Graphite & Emerald Mint',act:'theme',val:'obsidian'},
    {kind:'Theme',label:'Switch to Atelier (Light)',sub:'Warm Ivory & Pine',act:'theme',val:'atelier'},
    {kind:'Theme',label:'Switch to Midnight',sub:'Deep Navy & Teal',act:'theme',val:'midnight'},
  ].filter(it=>!q||it.label.toLowerCase().includes(q)||it.sub.toLowerCase().includes(q)||it.kind.toLowerCase().includes(q)).slice(0,14);
  box.innerHTML=items.length?items.map(it=>`<button type="button" class="command-result" data-cmd-act="${esc(it.act)}" data-cmd-val="${esc(it.val)}"><span><strong>${esc(it.label)}</strong><small>${esc(it.sub)}</small></span><span class="tag">${esc(it.kind)}</span></button>`).join(''):'<div class="empty" style="padding:20px;text-align:center">No matching briefs, templates, or pages.</div>';
}
function openSavedBrief(index){
  const saved=state.saved[+index];
  if(!saved)return false;
  recordBriefView(briefViewKey(saved));
  state.demo=!!saved.demo;
  state.brief=structuredClone(saved.brief);
  state.text=state.brief.original_request||'';
  resetResults();
  if(typeof buildInstantBlueprint==='function')state.blueprint=buildInstantBlueprint(state.brief);
  if(window.briefreadStudioPreview)window.briefreadStudioPreview.resetForNewBrief();
  go('studio');
  if(window.briefreadStudioPreview)window.briefreadStudioPreview.openTab('preview');
  return true;
}
async function startFreshBrief(){
  const hasComposerContent=Boolean(state.text.trim()||state.context.trim()||state.files.length);
  const savedCurrent=state.brief&&state.saved.some(saved=>saved.brief?.request_id===state.brief.request_id);
  const hasUnsavedBrief=Boolean(state.brief&&!state.demo&&!savedCurrent);
  if((hasComposerContent||hasUnsavedBrief)&&!(await (window.briefreadConfirm?.('Start a new brief? This clears the current unsaved request and attachments.',{title:'Start a new brief?',confirmLabel:'Start fresh'})??Promise.resolve(true))))return false;
  state.text='';state.context='';state.files=[];state.brief=null;state.demo=false;
  resetResults();
  go('dashboard');
  requestAnimationFrame(()=>document.getElementById('request')?.focus());
  toast('New brief ready. Add a client request or choose a template.');
  return true;
}
document.addEventListener('click',async event=>{
  if(openSavedMenuIndex!==null&&!event.target.closest('.saved-menu-wrap')){openSavedMenuIndex=null;if(state.page==='saved')render();}
  const card=event.target.closest('.saved-list-card[data-open-brief]');
  if(card&&!event.target.closest('button,a,input,select,textarea,[role="menu"]')){openSavedBrief(card.dataset.openBrief);return;}
  const el=event.target.closest('button');if(!el)return;
  const d=el.dataset;
  if(d.taskNewStatus!==undefined){
    taskFormOpen=true;
    taskFormStatus=taskStatuses.some(([status])=>status===d.taskNewStatus)?d.taskNewStatus:'todo';
    render();
    requestAnimationFrame(()=>$('taskTitle')?.focus());
    return;
  }
  if(d.taskCancel!==undefined){taskFormOpen=false;render();return;}
  if(d.taskView){taskViewMode=d.taskView==='list'?'list':'board';render();return;}
  if(d.savedMenu!==undefined){const idx=+d.savedMenu;openSavedMenuIndex=openSavedMenuIndex===idx?null:idx;render();return;}
  if(d.settingsTab){window.__brSettingsTab=d.settingsTab;render();return;}
  if(d.sampleCat){sampleCategoryFilter=d.sampleCat;render();return;}
  if(d.savedScope){savedScopeTab=d.savedScope;render();return;}
  if(d.savedView){savedViewMode=d.savedView;render();return;}
  if(d.docId){activeDocId=d.docId;render();return;}
  if(d.docCode){activeDocCodeTab=d.docCode;render();return;}
  if(d.docScroll){document.getElementById(d.docScroll)?.scrollIntoView({behavior:'smooth',block:'start'});return;}
  if(d.docFb){docFeedbackState[activeDocId]=d.docFb;render();toast('Thanks for the feedback.');return;}
  if(d.cmdAct){
    $('commandDialog')?.close();
    if(d.cmdAct==='nav')go(d.cmdVal);
    else if(d.cmdAct==='open'){const s=state.saved[+d.cmdVal];if(s){recordBriefView(briefViewKey(s));state.demo=!!s.demo;state.brief=structuredClone(s.brief);state.text=s.brief.original_request||'';resetResults();go('overview');}}
    else if(d.cmdAct==='sample'){state.text=samples[+d.cmdVal].text;state.files=[];go('dashboard');toast('Template loaded.');}
    else if(d.cmdAct==='theme'){window.briefreadTheme?.set(d.cmdVal,true);}
    return;
  }
  if(d.sampleOpen!==undefined){openSampleBrief(+d.sampleOpen);return;}
  if(d.openSampleTasks!==undefined){openSampleBrief(+d.openSampleTasks,'tasks');return;}
  if(d.sampleStudio!==undefined){openSampleBrief(+d.sampleStudio);return;}
  if(d.dup!==undefined){
    const src=state.saved[+d.dup];
    if(src){const copyEntry={...structuredClone(src),title:src.title+' (Copy)',savedAt:new Date().toISOString()};state.saved=[copyEntry,...state.saved].slice(0,60);saveProjects();render();toast('Brief duplicated.');}
    return;
  }
  if(d.renameSaved!==undefined){
    const index=Number(d.renameSaved),src=state.saved[index];
    openSavedMenuIndex=null;
    if(src){
      const next=prompt('Rename saved brief:',src.title);
      const clean=String(next||'').trim().replace(/\s+/g,' ').slice(0,80);
      if(clean&&clean!==src.title){
        const previous=src.title;src.title=clean;
        if(saveProjects()){
          if(src.opsProjectId&&typeof activeGoogleUser==='function'&&activeGoogleUser()&&!activeGoogleUser().isDemo&&typeof api==='function'){
            void api('/api/ops/projects/'+encodeURIComponent(src.opsProjectId),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:clean})}).catch(()=>{});
          }
          render();toast('Brief renamed.');
        }else{src.title=previous;render();}
      }else render();
    }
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
  if(d.sample!==undefined){state.text=samples[+d.sample].text;state.files=[];go('dashboard');toast('Sample request loaded.');return;}
  if(d.taskDelete){void deleteWorkspaceTask(d.taskDelete);return;}
  if(d.opsAction==='refreshClients'){void requestOpsClients?.(true);return;}
  if(d.opsAction==='refreshDocs'){void requestOpsDocuments?.(true);return;}
  if(d.opsAction==='saveDocSnapshot'){void saveActiveBriefDocumentSnapshot?.();return;}
  if(d.opsDocFilter){if(typeof opsDocsState!=='undefined'){opsDocsState.filter=d.opsDocFilter;render();}return;}
  if(d.opsDocView){if(typeof opsDocsState!=='undefined'){opsDocsState.previewId=opsDocsState.previewId===d.opsDocView?'':d.opsDocView;render();}return;}
  if(d.opsDocCopy){const allDocs=[...(opsDocsState?.docs||[]),...(Array.isArray(readLocal('briefread.demo.docs.v1',[]))?readLocal('briefread.demo.docs.v1',[]):[])];const doc=allDocs.find(x=>x.id===d.opsDocCopy);if(doc){await copy(doc.content||'');toast('Document Markdown copied.');}return;}
  if(d.opsDocDownload){const allDocs=[...(opsDocsState?.docs||[]),...(Array.isArray(readLocal('briefread.demo.docs.v1',[]))?readLocal('briefread.demo.docs.v1',[]):[])];const doc=allDocs.find(x=>x.id===d.opsDocDownload);if(doc){download(String(doc.title||'document').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.md',doc.content||'','text/markdown');}return;}
  if(d.remove!==undefined){state.files.splice(+d.remove,1);renderFiles();return;}
  if(d.openCloud){
    try{
      const doc=await window.briefreadPersistence.openCloudBrief(d.openCloud);
      if(doc?.brief){recordBriefView('cloud:'+d.openCloud);state.brief=doc.brief;state.text=doc.brief.original_request||'';resetResults();log('Opened cloud brief '+doc.title);go('overview');toast('Loaded cloud brief.');}
    }catch(e){toast(e?.message||'Could not load cloud brief.');}
    return;
  }
  if(d.deleteCloud){
    if(await (window.briefreadConfirm?.('Delete this cloud saved brief?',{title:'Delete cloud brief?',confirmLabel:'Delete'})??Promise.resolve(true))){
      try{await window.briefreadPersistence.deleteCloudBrief(d.deleteCloud);log('Deleted cloud brief');render();toast('Cloud brief deleted.');}
      catch(e){toast(e?.message||'Could not delete cloud brief.');}
    }
    return;
  }
  if(d.open!==undefined){openSavedBrief(d.open);return;}
  if(d.delete!==undefined){if(await (window.briefreadConfirm?.('Delete this project from this browser?',{title:'Delete saved project?',confirmLabel:'Delete'})??Promise.resolve(true))){const old=state.saved;state.saved=old.filter((_,i)=>i!==+d.delete);if(!saveProjects())state.saved=old;render();}return;}
  if(d.quote!==undefined){await copy(active(state.brief.confirmed_items)[+d.quote].source_quote);return;}
  if(d.approve!==undefined){const e=active(state.brief.confirmed_items)[+d.approve];if(!sourceMatches(state.brief,e))return;e.human_approved=!e.human_approved;log(e.human_approved?'Approved a requirement':'Removed requirement approval');render();return;}
  if(d.edit!==undefined){const e=active(state.brief.confirmed_items)[+d.edit];const text=await (window.briefreadPrompt?.('Edit the interpreted requirement. The source quote stays unchanged.',e.detail,{title:'Edit requirement',confirmLabel:'Save change'})??Promise.resolve(null));if(text?.trim()){e.detail=text.trim();e.human_edited=true;e.human_approved=false;log('Edited a requirement');render();}return;}
  if(d.dismiss!==undefined){const e=active(state.brief.confirmed_items)[+d.dismiss];e.dismissed=true;log('Dismissed a requirement');render();toast('Requirement dismissed.');return;}
  if(d.blueprintFile!==undefined){const f=state.blueprint.sections[+d.blueprintFile];download(f.filename||'section.md',f.content,'text/markdown');return;}
  if(d.calDelete){void deleteCalendarEventViaApi(d.calDelete);return;}
  if(d.calDraftDel){
    const next=readLocalCalendarDrafts().filter(x=>x.id!==d.calDraftDel);
    try{writeLocal('briefread.calendar.drafts.v1',next);}catch{}
    render();toast('Session draft removed.');return;
  }
  if(d.calDraftIcs){
    const ev=readLocalCalendarDrafts().find(x=>x.id===d.calDraftIcs);
    if(ev){
      const start=new Date(`${ev.date}T${ev.time}:00`);
      if(Number.isFinite(start.getTime())){
        const end=new Date(start.getTime()+Math.max(15,Math.min(240,ev.duration||30))*60*1000);
        const utcStamp=value=>value.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
        const escapeIcs=value=>String(value||'').replace(/\\/g,'\\\\').replace(/,/g,'\\,').replace(/;/g,'\\;').replace(/\r?\n/g,'\\n');
        const file=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BriefReady//Calendar Draft//EN','BEGIN:VEVENT','UID:briefready-'+Date.now()+'@briefready.local','DTSTAMP:'+utcStamp(new Date()),'DTSTART:'+utcStamp(start),'DTEND:'+utcStamp(end),'SUMMARY:'+escapeIcs(ev.title),'DESCRIPTION:'+escapeIcs(ev.agenda),'END:VEVENT','END:VCALENDAR'].join('\r\n');
        download('briefready-calendar-event.ics',file,'text/calendar;charset=utf-8');
        toast('Calendar invite downloaded.');
      }
    }
    return;
  }
  if(d.action){
    switch(d.action){
      case 'openCommand':openCommand();break;
      case 'freshBrief':await startFreshBrief();break;
      case 'saveLocalCalSession':{
        const draft=readCalendarDraft();
        if(!draft.title||!draft.date||!draft.time){toast('Add an event title, date, and start time first.');break;}
        saveLocalCalendarDraft(draft);
        render();
        toast('Review session saved to Calendar drafts.');
        break;
      }
      case 'connectGoogleCalendar':{
        const gUserNow=typeof activeGoogleUser==='function'?activeGoogleUser():null;
        if(!gUserNow||gUserNow.isDemo){
          calendarError='';
          toast('Log in with Google to link your live Google Calendar. Drafts & .ics work right here.');
          render();break;
        }
        try{
          if(!window.briefreadAuth?.connectGoogleCalendar)throw new Error('Google sign-in bridge is not ready.');
          await window.briefreadAuth.connectGoogleCalendar();
          calendarError='';
          log('Connected Google Calendar OAuth');
          toast('Google Calendar connected.');
          await refreshCalendarEvents(true);
        }catch(error){
          calendarError=error?.message||'Could not connect Google Calendar.';
          toast(calendarError);
          render();
        }
        break;
      }
      case 'disconnectGoogleCalendar':{
        await window.briefreadAuth?.disconnectGoogleCalendar?.();
        calendarEvents=[];calendarEventsLoaded=false;calendarError='';calendarLastCreated=null;
        log('Disconnected Google Calendar');
        toast('Google Calendar disconnected.');
        render();
        break;
      }
      case 'refreshCalendarEvents':{
        await refreshCalendarEvents(true);
        break;
      }
      case 'createCalendarEventApi':{
        await createCalendarEventViaApi();
        break;
      }
      case 'prepareCalendar':{
        const dialog=$('calendarPrepDialog');
        const brief=state.brief;
        const eventTitle=brief&&typeof generateSmartBriefTitle==='function'?`BriefReady · ${generateSmartBriefTitle(brief)}`:'BriefReady planning session';
        const decisions=brief?active(brief.missing_decisions).filter(item=>!(item.resolved_value||'').trim()).map(item=>'- '+item.field):[];
        const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
        if($('calTitle'))$('calTitle').value=eventTitle;
        if($('calDate'))$('calDate').value=new Date(tomorrow.getTime()-tomorrow.getTimezoneOffset()*60000).toISOString().slice(0,10);
        if($('calTime'))$('calTime').value='10:00';
        if($('calAgenda'))$('calAgenda').value=decisions.length?`Open decisions to confirm:\n${decisions.join('\n')}`:'Review project requirements and next steps.';
        dialog?.showModal();
        break;
      }
      case 'openGoogleCalTemplate':{
        if(window.briefreadAuth?.getGoogleCalendarToken?.()){
          const t=$('calTitle')?.value.trim(),dt=$('calDate')?.value,tm=$('calTime')?.value,ag=$('calAgenda')?.value||'';
          if(!t||!dt||!tm){toast('Add an event title, date, and start time first.');break;}
          try{
            const res=await api('/api/calendar/events',{
              method:'POST',
              headers:{'Content-Type':'application/json','X-Google-Calendar-Token':window.briefreadAuth.getGoogleCalendarToken()},
              body:JSON.stringify({title:t,date:dt,time:tm,duration_minutes:30,time_zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',agenda:ag})
            });
            $('calendarPrepDialog')?.close();
            if(res?.created){toast('Event created in Google Calendar.');await refreshCalendarEvents(true);break;}
          }catch(error){toast(error?.message||'Falling back to calendar template.');}
        }
        createCalendarDraft('google');
        break;
      }
      case 'downloadCalendarIcs':{
        createCalendarDraft('ics');
        break;
      }
      case 'openCalendarPageDraft':createCalendarDraft('google');break;
      case 'downloadCalendarPageIcs':createCalendarDraft('ics');break;
      case 'probeMcpDiscovery':{
        mcpConnectionStatus='checking';mcpConnectionMessage='Checking public OAuth & MCP discovery endpoints…';render();
        const startedAt=performance.now();
        try{
          const [resMeta,authMeta]=await Promise.all([
            api('/.well-known/oauth-protected-resource'),
            api('/.well-known/oauth-authorization-server'),
          ]);
          const ms=Math.round(performance.now()-startedAt);
          mcpProbeResult={tools:[],projectCount:0,storageMode:'discovery',latencyMs:ms,checkedAt:new Date().toISOString()};
          mcpConnectionStatus='discovery_ok';
          mcpConnectionMessage=`OAuth 2.1 Discovery Live (${ms} ms · ${resMeta?.resource||state.api}/api/mcp · ${authMeta?.code_challenge_methods_supported?.join(', ')||'S256'}). Log in with Google to mint brmcp_* tokens and run authenticated tool probes.`;
          toast('MCP OAuth server discovery verified.');
        }catch(error){
          mcpConnectionStatus='signin_required';
          mcpConnectionMessage='Log in with Google to mint scoped brmcp_* tokens and run live MCP probes.';
          toast('Log in with Google to run live MCP probes.');
        }
        render();break;
      }
      case 'testMcpConnection':{
        const curUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
        if(!curUser||curUser.isDemo){
          mcpConnectionStatus='signin_required';
          mcpConnectionMessage='You are currently in Demo/Guest mode. Log in with a Google account to mint scoped brmcp_* tokens and run authenticated MCP tool probes.';
          toast('Log in with Google to run the live MCP probe.');
          render();break;
        }
        mcpConnectionStatus='checking';mcpConnectionMessage='Running live MCP server/discover, tools/list, and project probe…';render();
        const startedAt=performance.now();
        try{
          let probeToken=mcpIssuedToken?.access_token||'';
          if(!probeToken){
            const issued=await api('/api/mcp/tokens',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({label:'Live Probe Token',scopes:['mcp:read','projects:read'],ttl_days:7})});
            if(issued?.access_token){
              probeToken=issued.access_token;
              mcpIssuedToken=issued;
              if(issued?.token)mcpTokenList=[issued.token,...mcpTokenList.filter(t=>t.jti!==issued.token.jti)];
            }
          }
          if(!probeToken)throw new Error('Generate or sign in for a scoped MCP token first.');
          const apiBase=(state.api||location.origin).replace(/\/+$/,'');
          const callMcpDirect=async(payload)=>{
            const res=await fetch(apiBase+'/api/mcp',{method:'POST',headers:{Authorization:'Bearer '+probeToken,'Content-Type':'application/json','Accept':'application/json, text/event-stream'},body:JSON.stringify(payload)});
            const text=await res.text();
            let data=null;
            try{data=JSON.parse(text);}catch{
              const line=text.split(/\r?\n/).find(l=>l.startsWith('data:'));
              if(line)data=JSON.parse(line.slice(5).trim());
            }
            if(!res.ok){const e=new Error(data?.error?.message||data?.error_description||'MCP request failed');e.status=res.status;throw e;}
            return data;
          };
          const initRes=await callMcpDirect({jsonrpc:'2.0',id:'probe-init',method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'briefready-workspace',version:'1.0.0'}}});
          if(initRes?.result?.serverInfo?.name!=='briefready-mcp')throw new Error('The endpoint responded but did not identify as BriefReady MCP.');
          const listRes=await callMcpDirect({jsonrpc:'2.0',id:'probe-tools',method:'tools/list',params:{}});
          const tools=Array.isArray(listRes?.result?.tools)?listRes.result.tools:[];
          const projRes=await callMcpDirect({jsonrpc:'2.0',id:'probe-projects',method:'tools/call',params:{name:'list_projects',arguments:{limit:25,offset:0}}});
          const totalMs=Math.round(performance.now()-startedAt);
          let payload={};
          try{payload=JSON.parse(projRes?.result?.content?.[0]?.text||'{}');}catch{}
          const projectCount=payload?.total??(Array.isArray(payload?.items)?payload.items.length:0);
          const storageMode=payload?.storage_mode||'runtime_memory';
          mcpProbeResult={tools,projectCount,storageMode,latencyMs:totalMs,clientLatencyMs:totalMs,checkedAt:new Date().toISOString()};
          mcpConnectionStatus='connected';
          mcpConnectionMessage=`Verified ${tools.length} read-only MCP tools and ${projectCount} workspace project(s) in ${totalMs} ms (${storageMode==='durable_db'?'Durable DB':'Runtime memory'}).`;
          toast('Live MCP probe passed.');
        }catch(error){
          mcpConnectionStatus='error';
          mcpConnectionMessage=error?.status===401?'Sign in with Google to mint a scoped brmcp_* token and run the live MCP probe.':error?.message||'Could not reach the MCP endpoint.';
          toast('MCP probe failed.');
        }
        render();break;
      }
      case 'refreshMcpTokens':{
        const curUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
        if(!curUser||curUser.isDemo){
          mcpConnectionStatus='signin_required';
          mcpConnectionMessage='Log in with a Google account to view and manage your live MCP tokens.';
          toast('Log in with Google to use MCP tokens.');
          render();break;
        }
        mcpTokensLoading=true;render();
        try{
          const data=await api('/api/mcp/tokens',{method:'GET'});
          mcpTokenList=Array.isArray(data?.tokens)?data.tokens:[];
          mcpTokensLoaded=true;
          toast(`Loaded ${mcpTokenList.length} token(s).`);
        }catch(error){
          toast(error?.status===401?'Log in with Google to manage MCP tokens.':(error?.message||'Failed to load tokens.'));
        }finally{
          mcpTokensLoading=false;render();
        }
        break;
      }
      case 'issueMcpToken':{
        const curUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
        if(!curUser||curUser.isDemo){
          mcpConnectionStatus='signin_required';
          mcpConnectionMessage='Log in with a Google account to generate scoped brmcp_* MCP access tokens.';
          toast('Log in with Google to issue MCP tokens.');
          render();break;
        }
        const lblInput=$('mcpTokenLabelInput')?.value?.trim();
        if(lblInput)mcpTokenLabel=lblInput;
        const ttlVal=Number($('mcpTokenTtlSelect')?.value||mcpTokenTtlDays||30);
        mcpTokenTtlDays=ttlVal;
        const scopes=Array.from(mcpSelectedScopes);
        if(!scopes.length)scopes.push('mcp:read');
        mcpTokenBusy=true;render();
        try{
          const issued=await api('/api/mcp/tokens',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({label:mcpTokenLabel,scopes,ttl_days:ttlVal})});
          mcpIssuedToken=issued;
          if(issued?.token)mcpTokenList=[issued.token,...mcpTokenList.filter(t=>t.jti!==issued.token.jti)];
          log('Issued scoped MCP access token');
          toast('Scoped MCP access token created. Copy it now.');
        }catch(error){
          toast(error?.status===401?'Sign in with Google first to issue a scoped MCP token.':(error?.message||'Could not generate MCP token.'));
        }finally{
          mcpTokenBusy=false;render();
        }
        break;
      }
      case 'revokeMcpToken':{
        const targetJti=mcpIssuedToken?.jti||mcpIssuedToken?.token?.jti;
        if(!targetJti&&!mcpIssuedToken?.access_token)return;
        try{
          if(targetJti){
            await api('/api/mcp/tokens/'+encodeURIComponent(targetJti),{method:'DELETE'});
            mcpTokenList=mcpTokenList.map(t=>t.jti===targetJti?{...t,status:'revoked'}:t);
          }else{
            await api('/api/oauth/revoke',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:mcpIssuedToken.access_token})});
          }
          mcpIssuedToken=null;
          log('Revoked scoped MCP access token');
          toast('Scoped MCP token revoked.');
          render();
        }catch(error){
          toast(error?.message||'Could not revoke MCP token.');
        }
        break;
      }
      case 'copyMcpToken':{
        if(mcpIssuedToken?.access_token){await copy(mcpIssuedToken.access_token);toast('Scoped MCP token copied.');}
        break;
      }
      case 'copyMcpConfig':{
        const endpoint=(state.api||location.origin).replace(/\/+$/,'')+'/api/mcp';
        await copy(mcpClientConfigJson(endpoint,mcpIssuedToken?.access_token));
        toast('MCP client mcp.json copied.');
        break;
      }
      case 'copyMcpEndpoint':{
        const endpoint=$('mcpEndpoint')?.textContent?.trim();
        if(endpoint){await copy(endpoint);toast('MCP endpoint copied.');}
        break;
      }
      case 'copyMcpMeta':{
        const metaUrl=$('mcpMetadataUrl')?.textContent?.trim();
        if(metaUrl){await copy(metaUrl);toast('MCP metadata URL copied.');}
        break;
      }
      case 'copyMcpAuthMeta':{
        const authUrl=$('mcpAuthMetaUrl')?.textContent?.trim();
        if(authUrl){await copy(authUrl);toast('OAuth server metadata URL copied.');}
        break;
      }
      case 'approveMcpOAuthConsent':{
        const curUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
        if(!curUser||curUser.isDemo){
          mcpConnectionStatus='signin_required';
          mcpConnectionMessage='Log in with a Google account before authorizing an external MCP client.';
          toast('Log in with Google before approving an external MCP client.');
          render();break;
        }
        const req=mcpPendingOAuthParams();
        if(!req)break;
        try{
          const res=await api('/api/oauth/authorize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...req,approved:true})});
          if(res?.redirect_to){location.assign(res.redirect_to);}
        }catch(error){
          toast(error?.status===401?'Sign in with Google before approving an external MCP client.':(error?.message||'Authorization failed.'));
        }
        break;
      }
      case 'denyMcpOAuthConsent':{
        const req=mcpPendingOAuthParams();
        history.replaceState(null,'',location.pathname+location.hash);
        if(req?.redirect_uri){
          try{const cb=new URL(req.redirect_uri);cb.searchParams.set('error','access_denied');if(req.state)cb.searchParams.set('state',req.state);location.assign(cb.toString());break;}catch{}
        }
        render();
        break;
      }
      case 'resetShowcase':sampleCategoryFilter='All';sampleSearchQuery='';render();break;
      case 'copyDocPage':{const pre=document.querySelector('.docs-article')?.innerText||'';await copy(pre);toast('Documentation page copied.');break;}
      case 'copyDocCode':{const pre=document.querySelector('.docs-pre')?.textContent||'';await copy(pre);toast('Code snippet copied.');break;}
      case 'openMobileMenu':$('menuToggle')?.click();break;
      case 'preview':openSampleBrief(0);break;
      case 'duplicateSample':void duplicateActiveSampleToWorkspace(false);break;
      case 'duplicateSampleSignedIn':void duplicateActiveSampleToWorkspace(true);break;
      case 'syncCloud':{
        toast('Checking cloud database…');
        const info=await window.briefreadPersistence?.probeAndSyncCloud?.();
        render();
        toast(info?.connected?'Cloud DB synced.':'Using persistent browser storage.');
        break;
      }
      case 'clearHistory':{
        if(await (window.briefreadConfirm?.('Clear saved browser history?',{title:'Clear history?',confirmLabel:'Clear history'})??Promise.resolve(true))){window.briefreadPersistence?.clearLocalHistory?.();state.events=[];render();toast('History cleared.');}
        break;
      }
      case 'revokeConsent':{
        if(await (window.briefreadConfirm?.('Withdraw Terms & Privacy acceptance on this browser?',{title:'Withdraw consent?',confirmLabel:'Withdraw'})??Promise.resolve(true))){window.briefreadConsent?.revoke?.();render();toast('Consent withdrawn.');}
        break;
      }
      case 'clearAllLocalData':{
        if(await (window.briefreadConfirm?.('Delete ALL saved briefs, contacts, templates, and preferences from this browser?',{title:'Delete local browser data?',confirmLabel:'Delete all'})??Promise.resolve(true))){
          try{Object.keys(localStorage).filter(k=>k.startsWith('briefread.')).forEach(k=>localStorage.removeItem(k));}catch{}
          state.saved=[];state.brief=null;state.events=[];render();toast('Local browser data cleared.');
        }
        break;
      }
      case 'save':{const smartName=generateSmartBriefTitle(state.brief);const name=await (window.briefreadPrompt?.('Enter a project name for this brief.',smartName,{title:'Save project',confirmLabel:'Save project'})??Promise.resolve(null));if(name===null)return;
        const cleanTitle=name.trim()||smartName;
        const cloudSaved=await window.briefreadPersistence?.saveBriefToCloud?.(state.brief,cleanTitle);
        let opsProjectId='';
        const activeUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
        const isDemo=Boolean(activeUser?.isDemo||activeUser?.provider==='demo');
        if(activeUser&&!isDemo&&typeof api==='function'){
          try{const pr=await api('/api/ops/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:cleanTitle,stage:'planning',brief_id:state.brief?.request_id||null})});opsProjectId=pr?.data?.id||'';}catch{}
        }
        const old=state.saved;state.saved=[{title:cleanTitle,savedAt:new Date().toISOString(),brief:structuredClone(state.brief),demo:state.demo||isDemo,opsProjectId,storage:cloudSaved||opsProjectId?'cloud':'browser'},...old].slice(0,60);
        if(!saveProjects()){state.saved=old;return;}log(cloudSaved||opsProjectId?'Saved project to workspace':(isDemo?'Saved project in Demo workspace':'Saved project locally'));renderNav();toast(cloudSaved||opsProjectId?'Saved to workspace & browser.':(isDemo?'Saved to Demo workspace (this browser).':'Saved in this browser (auto-sync ready once DB env is set).'));break;}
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
  if(el.id==='sampleSearchInput'){sampleSearchQuery=el.value;render();setTimeout(()=>{const n=$('sampleSearchInput');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}},0);return;}
  if(el.id==='commandInput'){commandResults(el.value);return;}
  if(el.id==='savedFilterInput'){savedSearchQuery=el.value;render();setTimeout(()=>{const n=$('savedFilterInput');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}},0);return;}
  if(el.id==='opsClientSearch'){if(typeof opsClientsState!=='undefined'){opsClientsState.search=el.value;render();setTimeout(()=>{const n=$('opsClientSearch');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}},0);}return;}
  if(el.id==='evidenceSearch'){const q=el.value.toLowerCase();document.querySelectorAll('.evidence-entry').forEach(card=>card.hidden=!card.dataset.search.includes(q));}
  if(el.dataset.decision){const item=state.brief.missing_decisions.find(x=>x.id===el.dataset.decision);if(item){item.resolved_value=el.value;item.human_edited=true;}}
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='savedTypeSelect'){savedTypeFilter=el.value;render();return;}
  if(el.id==='savedSortSelect'){savedSortOrder=el.value;render();return;}
  if(el.id==='taskProjectFilter'){taskProjectFilter=el.value;render();return;}
  if(el.id==='taskPriorityFilter'){taskPriorityFilter=el.value;render();return;}
  if(el.dataset.taskStatus){void updateWorkspaceTaskStatus(el.dataset.taskStatus,el.value);return;}
  if(el.dataset.taskPriority){void updateWorkspaceTaskPriority(el.dataset.taskPriority,el.value);return;}
  if(el.dataset.dod){const item=state.brief.definition_of_done.find(x=>x.id===el.dataset.dod);if(item)item.checked=el.checked;}
  if(el.dataset.mcpScope){
    if(el.checked)mcpSelectedScopes.add(el.dataset.mcpScope);
    else mcpSelectedScopes.delete(el.dataset.mcpScope);
  }
  if(el.id==='mcpTokenTtlSelect'){mcpTokenTtlDays=Number(el.value)||30;}
});
document.addEventListener('input',event=>{
  if(event.target?.id==='mcpTokenLabelInput')mcpTokenLabel=event.target.value;
});
document.addEventListener('click',async event=>{
  const btn=event.target.closest?.('button');
  if(!btn)return;
  if(btn.dataset.mcpRevoke){
    const jti=btn.dataset.mcpRevoke;
    try{
      await api('/api/mcp/tokens/'+encodeURIComponent(jti),{method:'DELETE'});
      mcpTokenList=mcpTokenList.map(t=>t.jti===jti?{...t,status:'revoked'}:t);
      if(mcpIssuedToken?.jti===jti||mcpIssuedToken?.token?.jti===jti)mcpIssuedToken=null;
      toast('Token revoked.');
      render();
    }catch(err){toast(err?.message||'Failed to revoke token.');}
    return;
  }
  if(btn.dataset.mcpRotate){
    const jti=btn.dataset.mcpRotate;
    try{
      const rotated=await api('/api/mcp/tokens/'+encodeURIComponent(jti),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'rotate'})});
      mcpIssuedToken=rotated;
      mcpTokenList=mcpTokenList.map(t=>t.jti===jti?{...t,status:'rotated'}:t);
      if(rotated?.token)mcpTokenList=[rotated.token,...mcpTokenList.filter(t=>t.jti!==rotated.token.jti)];
      toast('Token rotated. Copy the new token now.');
      render();
    }catch(err){toast(err?.message||'Failed to rotate token.');}
  }
});
document.addEventListener('submit',async event=>{
  const form=event.target;
  if(form.id==='taskCreateForm'){event.preventDefault();await createWorkspaceTask(form);return;}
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
$('commandClose')?.addEventListener('click',()=>$('commandDialog')?.close());
document.addEventListener('keydown',event=>{
  const savedCard=event.target.closest?.('.saved-list-card[data-open-brief]');
  if(savedCard&&event.target===savedCard&&(event.key==='Enter'||event.key===' ')){
    event.preventDefault();openSavedBrief(savedCard.dataset.openBrief);return;
  }
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openCommand();return;}
  if($('commandDialog')?.open&&['ArrowDown','ArrowUp'].includes(event.key)){
    const results=[...document.querySelectorAll('.command-result')];
    if(results.length){
      event.preventDefault();
      const current=results.indexOf(document.activeElement);
      const next=event.key==='ArrowDown'?(current+1)%results.length:(current<=0?results.length-1:current-1);
      results[next].focus();
    }
  }
  if(event.key==='Escape'){closeMenu();$('commandDialog')?.close();if(openSavedMenuIndex!==null){openSavedMenuIndex=null;if(state.page==='saved')render();}}
});
window.addEventListener('popstate',()=>{
  const raw=location.hash.slice(1);
  const resolved=parseHashRoute(raw);
  state.page=resolved;
  syncDocumentTitle(resolved);
  if(retiredComposerRoutes.has(raw))history.replaceState({page:'dashboard'},'', '#dashboard');
  else if(retiredBriefRoutes.has(raw))history.replaceState({page:'studio'},'', '#studio');
  closeMenu();render();window.scrollTo(0,0);$('content')?.scrollTo(0,0);
});
const initialPage=location.hash.slice(1);
state.page=parseHashRoute(initialPage);
if(retiredComposerRoutes.has(initialPage))history.replaceState({page:'dashboard'},'', '#dashboard');
else if(retiredBriefRoutes.has(initialPage))history.replaceState({page:'studio'},'', state.brief?.request_id?'#brief/'+state.brief.request_id:'#studio');
syncDocumentTitle(state.page);
render();
