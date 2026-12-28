/* Workspace layout, local session timer and assistant panel. */
let workspaceClock=(()=>{
  try{return JSON.parse(localStorage.getItem('briefready.session-clock.v1'))||{elapsed:0,started:0};}
  catch{return {elapsed:0,started:0};}
})();
function workspaceElapsed(){
  return Math.max(0,Number(workspaceClock.elapsed)||0)+(workspaceClock.started?Math.max(0,Date.now()-workspaceClock.started):0);
}
function workspaceClockLabel(){
  const seconds=Math.floor(workspaceElapsed()/1000);
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function updateWorkspaceClock(){
  document.querySelectorAll('[data-ws-clock]').forEach(el=>el.textContent=workspaceClockLabel());
  document.querySelectorAll('[data-ws-timer]').forEach(el=>{
    el.textContent=workspaceClock.started?'Pause timer':'Start timer';
    el.setAttribute('aria-pressed',String(Boolean(workspaceClock.started)));
  });
  document.querySelectorAll('[data-ws-clock-card]').forEach(el=>el.classList.toggle('running',Boolean(workspaceClock.started)));
}
function toggleWorkspaceClock(){
  if(workspaceClock.started){workspaceClock.elapsed=workspaceElapsed();workspaceClock.started=0;}
  else workspaceClock.started=Date.now();
  try{localStorage.setItem('briefready.session-clock.v1',JSON.stringify(workspaceClock));}catch{}
  updateWorkspaceClock();
}
function workspaceWorkflowBar(){
  return '';
}
function workspaceNextAction(){
  const brief=state.brief;
  if(!brief)return ['Start a brief','Add a client request to begin a reviewable project scope.','dashboard'];
  const pending=active(brief.confirmed_items).filter(x=>!x.human_approved).length;
  const open=active(brief.missing_decisions).filter(x=>!(x.resolved_value||'').trim()).length;
  if(pending)return ['Review source evidence',pending+' requirement(s) await human review.','evidence'];
  if(open)return ['Resolve decisions',open+' decision(s) still need an answer.','decision'];
  return ['Review handoff','Review the active brief and available exports.','exports'];
}
function briefWorkspaceDashboard(){
  const user=typeof activeGoogleUser==='function'?activeGoogleUser():null;
  const prefs=typeof localSetup==='function'?localSetup():{};
  const name=user?.displayName?.split(' ')[0]||prefs.name||'there';
  const hour=new Date().getHours();
  const greeting=hour>=22||hour<5?'Quiet hours':hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
  const b=state.brief;
  const next=workspaceNextAction();
  const approved=b?active(b.confirmed_items).filter(x=>x.human_approved).length:0;
  const open=b?active(b.missing_decisions).filter(x=>!(x.resolved_value||'').trim()).length:0;
  const steps=[
    ['Start a brief','Capture a client request','dashboard','file'],
    ['Review evidence',b?'Review source quotes':'Open a brief to review',b?'evidence':'samples','scan'],
    ['Browse library','Find saved briefs','saved','folder'],
    ['Explore templates','Browse sample requests','samples','layers']
  ];
  return `<div class="ws-dashboard">
    <h1 class="ws-greeting">${greeting}, ${esc(name)}</h1>
    <section class="ws-next-action"><div><small>Next action</small><h2>${next[0]}</h2><p>${next[1]}</p></div><div class="ws-next-actions"><button type="button" data-nav="${next[2]}">Continue ${icon('arrow',16)}</button><button type="button" class="secondary" data-action="prepareCalendar">Add calendar event</button></div></section>
    <section class="ws-welcome">
      <div class="ws-welcome-title"><h2>Welcome to<br>BriefReady</h2><a href="index.html">Explore BriefReady ↗</a></div>
      ${steps.map(([label,description,page,ic])=>`<article class="ws-start-card">
        <h3>${label}</h3><p>${description}</p><div>${icon(ic,25)}<button data-nav="${page}">Open</button></div>
      </article>`).join('')}
    </section>
    <div class="ws-metrics">
      <section class="ws-metric ws-clock-card" data-ws-clock-card><span>Focus session</span>
        <strong data-ws-clock>${workspaceClockLabel()}</strong><button data-ws-timer aria-pressed="${Boolean(workspaceClock.started)}">${workspaceClock.started?'Pause timer':'Start timer'}</button>
      </section>
      <section class="ws-metric"><span>Active brief</span>
        ${b?`<strong>${esc(generateSmartBriefTitle(b))}</strong><p>${approved} approved requirements · ${open} open decisions</p><button data-nav="overview">Open brief</button>`:
        '<div class="ws-metric-empty">No active brief yet</div><button data-action="freshBrief">Start a brief</button>'}
      </section>
      <section class="ws-metric"><span>Saved briefs</span><strong class="ws-count">${state.saved.length}</strong><p>In this workspace</p></section>
    </div>
    <section class="ws-recent"><div class="ws-section-heading"><h2>Recent briefs</h2><button data-nav="saved">View all</button></div>
      ${state.saved.length?state.saved.slice(0,6).map((s,i)=>`<button class="ws-recent-row" data-open="${i}">${icon('file',18)}<strong>${esc(s.title)}</strong><span>${esc(new Date(s.savedAt).toLocaleDateString())}</span></button>`).join(''):
      '<div class="ws-recent-empty">No recent briefs. Your saved work will appear here.</div>'}
    </section>
  </div>`;
}
function briefWorkspaceActivity(){
  const entries=window.briefreadPersistence?.loadLocalHistory?.()||state.events;
  return `<div class="ws-dashboard ws-activity">
    <div class="ws-section-heading"><div><h1>Activity</h1><p>Recent activity in this browser workspace.</p></div></div>
    <section class="ws-recent">${entries.length?entries.map(entry=>`<article class="ws-activity-row">
      ${icon('activity',18)}<strong>${esc(entry.message)}</strong><span>${esc(entry.iso?new Date(entry.iso).toLocaleString():entry.time||'')}</span>
    </article>`).join(''):'<div class="ws-recent-empty">No workspace activity yet.</div>'}</section>
  </div>`;
}
function mountWorkspaceShell(){
  document.getElementById('workspaceQuickActions')?.remove();
  const topActions=document.querySelector('.top-actions');
  if(topActions&&!topActions.querySelector('[data-ws-new]')){
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='topbar-new-brief secondary';
    btn.setAttribute('data-ws-new','');
    btn.setAttribute('aria-label','Start a new brief');
    btn.innerHTML='<span aria-hidden="true">+</span> New brief';
    topActions.prepend(btn);
  }
  document.getElementById('workspaceAssistant')?.remove();
  updateWorkspaceClock();
}
document.addEventListener('click',event=>{
  if(event.target.closest('[data-ws-timer]')){toggleWorkspaceClock();return;}
  if(event.target.closest('[data-ws-new]'))void startFreshBrief();
});
setInterval(()=>{if(workspaceClock.started)updateWorkspaceClock();},1000);
document.addEventListener('DOMContentLoaded',()=>{if(typeof mountWorkspaceShell==='function')mountWorkspaceShell();});
let opsClientsState={ownerKey:'',loading:false,loaded:false,sync:'device',error:'',search:''};
let opsDocsState={ownerKey:'',loading:false,loaded:false,sync:'device',error:'',docs:[],filter:'all',search:'',previewId:''};
function currentOpsOwnerKey(){
  const user=typeof activeGoogleUser==='function'?activeGoogleUser():null;
  if(user?.isDemo)return {user,isDemo:true,key:'demo:'+(user.uid||'demo-tester-01')};
  return {user,isDemo:false,key:user?.uid?'google:'+user.uid:'guest'};
}
async function requestOpsClients(force=false){
  const {user,isDemo,key}=currentOpsOwnerKey();
  if(opsClientsState.ownerKey!==key){
    opsClientsState={ownerKey:key,loading:false,loaded:false,sync:user&&!isDemo?'checking':'device',error:'',search:opsClientsState.search};
  }
  if(!user||isDemo||opsClientsState.loading||(opsClientsState.loaded&&!force))return;
  opsClientsState.loading=true;opsClientsState.sync='checking';opsClientsState.error='';
  try{
    const res=await api('/api/ops/clients');
    if(currentOpsOwnerKey().key!==key)return;
    const remote=Array.isArray(res?.data)?res.data:[];
    const c=clientTools();
    const byOpsId=new Map(c.contacts.filter(x=>x.opsId).map(x=>[x.opsId,x]));
    const localOnly=c.contacts.filter(x=>!x.opsId);
    const mergedRemote=remote.map(r=>{
      const existing=byOpsId.get(r.id);
      let channelType=existing?.type||'email';
      let address=r.email||existing?.address||'';
      const chMatch=String(r.notes||'').match(/^Channel:\s*(WhatsApp|Instagram|Telegram|Email)\s*·\s*(.+)$/i);
      if(chMatch){
        const rawT=chMatch[1].toLowerCase();
        if(channelTypes[rawT])channelType=rawT;
        address=chMatch[2].trim();
      }
      return {id:existing?.id||r.id,opsId:r.id,type:channelType,name:r.name,address:address||r.company||r.name,company:r.company||'',notes:r.notes||''};
    });
    c.contacts=[...mergedRemote,...localOnly];
    persistClient('briefread.client.contacts.v1',c.contacts);
    opsClientsState.sync='connected';opsClientsState.loaded=true;
  }catch(e){
    if(currentOpsOwnerKey().key!==key)return;
    opsClientsState.sync='device';opsClientsState.loaded=true;
    opsClientsState.error=e?.status===401?'Sign in with Google to sync workspace clients.':'Workspace client sync unavailable; changes stay saved on this device.';
  }finally{
    opsClientsState.loading=false;
    if(state.page==='workspace-clients'&&currentOpsOwnerKey().key===key)render();
  }
}
async function requestOpsDocuments(force=false){
  const {user,isDemo,key}=currentOpsOwnerKey();
  if(opsDocsState.ownerKey!==key){
    opsDocsState={ownerKey:key,loading:false,loaded:false,sync:user&&!isDemo?'checking':'device',error:'',docs:[],filter:'all',search:opsDocsState.search,previewId:''};
  }
  if(!user||isDemo||opsDocsState.loading||(opsDocsState.loaded&&!force))return;
  opsDocsState.loading=true;opsDocsState.sync='checking';opsDocsState.error='';
  try{
    const res=await api('/api/ops/documents');
    if(currentOpsOwnerKey().key!==key)return;
    opsDocsState.docs=Array.isArray(res?.data)?res.data:[];
    opsDocsState.sync='connected';opsDocsState.loaded=true;
  }catch(e){
    if(currentOpsOwnerKey().key!==key)return;
    opsDocsState.sync='device';opsDocsState.loaded=true;
    opsDocsState.error=e?.status===401?'Sign in with Google to load saved server documents.':'Server document storage unavailable; quick brief exports remain active.';
  }finally{
    opsDocsState.loading=false;
    if(state.page==='workspace-documents'&&currentOpsOwnerKey().key===key)render();
  }
}
async function saveActiveBriefDocumentSnapshot(){
  const b=state.brief;if(!b){toast('Open or analyze a brief first.');return;}
  const {user,isDemo}=currentOpsOwnerKey();
  if(!user||isDemo){toast('Sign in with Google to save snapshots to workspace Documents. Quick downloads remain active.');return;}
  const title=typeof generateSmartBriefTitle==='function'?generateSmartBriefTitle(b):'Project Brief';
  const content=typeof markdown==='function'?markdown(true):(b.original_request||'');
  try{
    const res=await api('/api/ops/documents',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project_id:b.request_id||null,doc_type:'brief',title,status:'draft',content})});
    if(res?.data){opsDocsState.docs=[res.data,...opsDocsState.docs];opsDocsState.sync='connected';opsDocsState.error='';}
    toast('Brief snapshot saved to workspace Documents.');
    render();
  }catch(e){
    toast(e?.message||'Could not save snapshot to workspace Documents.');
  }
}
function briefWorkspaceClients(){
  void requestOpsClients();
  const c=clientTools(),editing=c.contacts.find(x=>x.id===c.editing);
  const channel=editing?.type||c.channel;
  const q=opsClientsState.search.trim().toLowerCase();
  const visible=c.contacts.filter(x=>!q||`${x.name} ${x.address} ${x.company||''}`.toLowerCase().includes(q));
  const syncBadge=opsClientsState.sync==='connected'?'Synced to workspace':opsClientsState.sync==='checking'?'Checking workspace…':'Saved on this device';
  return `<div class="ws-dashboard ws-directory">
    <div class="ws-section-heading"><div><h1>Clients</h1><p>Keep client records linked to your workspace and projects.</p></div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><span class="task-sync-state">${esc(syncBadge)}</span><button type="button" class="secondary" data-ops-action="refreshClients">Refresh</button><button class="secondary" data-nav="plugins">Open Client tools →</button><button class="primary" data-client-action="add">${icon('plus',16)} Add contact</button></div></div>
    ${typeof window.briefreadToolsAuthBanner==='function'?window.briefreadToolsAuthBanner('cloud client directory sync','Contacts & edits save directly in this browser.'):''}
    ${opsClientsState.error?`<p class="task-sync-message" role="status">${esc(opsClientsState.error)}</p>`:''}
    ${c.formOpen?`<form id="contactForm" class="card panel stack"><h3>${editing?'Edit contact':'Add client contact'}</h3>
      <label class="field">Channel<select id="contactType" name="type">${Object.entries(channelTypes).map(([id,t])=>`<option value="${id}" ${channel===id?'selected':''}>${t.name}</option>`).join('')}</select></label>
      <label class="field">Client name<input name="name" required maxlength="80" value="${esc(editing?.name||'')}" placeholder="Client or company name"></label>
      <label class="field"><span id="contactHint">${channelTypes[channel].hint}</span><input name="address" required maxlength="150" value="${esc(editing?.address||'')}" placeholder="${esc(channelTypes[channel].example)}"></label>
      <p class="form-error" id="contactError" role="alert"></p><div class="row"><button class="primary" type="submit">Save contact</button><button type="button" class="secondary" data-client-action="cancel">Cancel</button></div></form>`:''}
    <section class="ws-recent"><div class="ws-section-heading"><h2>Contact directory</h2><input id="opsClientSearch" type="search" value="${esc(opsClientsState.search)}" placeholder="Search clients…" aria-label="Search clients" style="max-width:220px"><span>${visible.length} contacts</span></div>
    ${visible.length?visible.map(x=>`<article class="ws-contact-row">${channelIcon(x.type)}<div><strong>${esc(x.name)}</strong><p>${esc(channelTypes[x.type]?.name||'Client')} · ${esc(x.address)}${x.opsId?' · Synced':' · On device'}</p></div>
      <button type="button" data-nav="plugins">Message</button><button type="button" data-client-edit="${esc(x.id)}">Edit</button><button type="button" data-client-delete="${esc(x.id)}">Remove</button></article>`).join(''):
    '<div class="ws-recent-empty">No matching contacts yet. Add a contact to prepare a client message.</div>'}</section>
    <button type="button" class="secondary" data-nav="plugins">Open Client tools (Templates, Composer &amp; Reply Matcher) →</button>
  </div>`;
}
function briefWorkspaceDocuments(){
  void requestOpsDocuments();
  const b=state.brief;
  const {user,isDemo}=currentOpsOwnerKey();
  const docs=[['Project prompt','Copy the implementation prompt','copyPrompt','file'],['Questionnaire','Copy client questions','copyQuestionnaire','chat'],['AI README','Copy the project handoff','copyAgent','layers'],['Project ZIP','Download the document package','exportPack','download']];
  const types=[['all','All'],['brief','Brief'],['proposal','Proposal'],['agreement','Agreement'],['invoice','Invoice'],['deliverables','Deliverables']];
  const q=opsDocsState.search.trim().toLowerCase();
  const filteredRemote=opsDocsState.docs.filter(d=>(opsDocsState.filter==='all'||d.doc_type===opsDocsState.filter)&&(!q||`${d.title} ${d.doc_type}`.toLowerCase().includes(q)));
  const localDemoDocs=readLocal('briefread.demo.docs.v1',[]);
  const visibleLocalDemoDocs=(Array.isArray(localDemoDocs)?localDemoDocs:[]).filter(d=>opsDocsState.filter==='all'||d.doc_type===opsDocsState.filter);
  const previewDoc=opsDocsState.previewId?(opsDocsState.docs.find(d=>d.id===opsDocsState.previewId)||visibleLocalDemoDocs.find(d=>d.id===opsDocsState.previewId)):null;
  const syncLabel=opsDocsState.sync==='connected'?'Synced to workspace':opsDocsState.sync==='checking'?'Checking documents…':(user&&!isDemo)?'Device mode':'Local browser drafts';
  return `<div class="ws-dashboard ws-directory">
    <div class="ws-section-heading"><div><h1>Documents</h1><p>Active brief exports and workspace documents.</p></div><div class="row" style="gap:8px;flex-wrap:wrap"><span class="task-sync-state">${esc(syncLabel)}</span>${b&&user&&!isDemo?'<button type="button" class="primary" data-ops-action="saveDocSnapshot">Save brief snapshot</button>':''}<button class="secondary" data-nav="saved">Brief library</button></div></div>
    ${typeof window.briefreadToolsAuthBanner==='function'?window.briefreadToolsAuthBanner('cloud workspace documents','Quick exports and local drafts work right here.'):''}
    ${opsDocsState.error?`<p class="task-sync-message" role="status">${esc(opsDocsState.error)}</p>`:''}
    ${b?`<section class="ws-recent"><h2>${esc(generateSmartBriefTitle(b))}</h2><div class="ws-doc-grid">${docs.map(([name,desc,action,ic])=>`<article class="ws-doc-card">${icon(ic,24)}<h3>${name}</h3><p>${desc}</p><button data-action="${action}">${action==='exportPack'?'Download':'Copy'}</button></article>`).join('')}</div></section>`:
    '<section class="ws-recent"><div class="ws-recent-empty">Open a saved brief or start a new one to access its quick exports.</div><div class="row"><button class="primary" data-action="freshBrief">New brief</button><button data-nav="saved">Open library</button></div></section>'}
    <section class="ws-recent" style="margin-top:16px">
      <div class="ws-section-heading"><h2>Saved workspace documents</h2><div class="row" style="gap:6px;flex-wrap:wrap">${types.map(([id,lbl])=>`<button type="button" class="${opsDocsState.filter===id?'primary':'secondary'}" data-ops-doc-filter="${id}">${lbl}</button>`).join('')}<button type="button" class="secondary" data-ops-action="refreshDocs">Refresh</button></div></div>
      ${user&&!isDemo?(filteredRemote.length?filteredRemote.map(d=>`<article class="ws-recent-row" style="cursor:default">${icon('file',18)}<div class="grow"><strong>${esc(d.title)}</strong><small style="display:block;opacity:.75">${esc(d.doc_type)} · ${esc(d.status)}${d.updated_at?' · '+esc(new Date(d.updated_at).toLocaleDateString()):''}</small></div><div class="row" style="gap:6px"><button type="button" class="secondary" data-ops-doc-view="${esc(d.id)}">${opsDocsState.previewId===d.id?'Hide':'Preview'}</button><button type="button" class="secondary" data-ops-doc-download="${esc(d.id)}">Download</button></div></article>`).join(''):'<div class="ws-recent-empty">No saved workspace documents yet. Click "Save brief snapshot" to store one.</div>'):(visibleLocalDemoDocs.length?visibleLocalDemoDocs.map(d=>`<article class="ws-recent-row" style="cursor:default">${icon('file',18)}<div class="grow"><strong>${esc(d.title)}</strong><small style="display:block;opacity:.75">${esc(d.doc_type)} · Saved in browser</small></div><div class="row" style="gap:6px"><button type="button" class="secondary" data-ops-doc-view="${esc(d.id)}">${opsDocsState.previewId===d.id?'Hide':'Preview'}</button><button type="button" class="secondary" data-ops-doc-download="${esc(d.id)}">Download</button></div></article>`).join(''):'<div class="ws-recent-empty">Log in with Google to store and sync server workspace documents. Quick exports & Client Tools drafts work locally.</div>')}
      ${previewDoc?`<div class="card panel stack" style="margin-top:10px"><div class="row" style="justify-content:space-between"><strong>${esc(previewDoc.title)}</strong><button type="button" class="secondary" data-ops-doc-copy="${esc(previewDoc.id)}">Copy Markdown</button></div><pre style="white-space:pre-wrap;font-size:12px;max-height:280px;overflow:auto">${esc(previewDoc.content||'')}</pre></div>`:''}
    </section>
  </div>`;
}
