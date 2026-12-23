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
  const stages=[
    ['overview','Overview'],['evidence','Evidence'],['decision','Decisions'],
    ['questions','Questions'],['research','Web research'],['tasks','Task plan'],
    ['dod','Definition of Done'],['changes','Change orders'],
    ['blueprint','IDE Blueprint'],['exports','Export center']
  ];
  if(!state.brief||!stages.some(([id])=>id===state.page)&&!['dod','changes','blueprint','research'].includes(state.page))return '';
  return `<nav class="ws-workflow-bar" aria-label="Active brief workflow">
    <button type="button" class="ws-workflow-title" data-nav="overview">${icon('file',16)}<span>${esc(generateSmartBriefTitle(state.brief))}</span></button>
    <div class="ws-workflow-links">${stages.map(([id,label])=>`<button type="button" data-nav="${id}" ${state.page===id?'aria-current="page"':''}>${label}</button>`).join('')}</div>
  </nav>`;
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
let wsAssistantOpen=false;
let wsAssistantBusy=false;
const wsAssistantMessages=[];
function paintWorkspaceAssistant(){
  const panel=document.getElementById('workspaceAssistantPanel');
  if(!panel)return;
  panel.hidden=!wsAssistantOpen;
  const launcher=document.getElementById('workspaceAssistantLaunch');
  launcher?.setAttribute('aria-expanded',String(wsAssistantOpen));
  const list=panel.querySelector('.ws-assistant-messages');
  list.replaceChildren();
  if(!wsAssistantMessages.length){
    const intro=document.createElement('p');intro.textContent='How can BriefReady help?';list.append(intro);
    ['Review my active brief','What decisions are open?','Help me start a brief'].forEach(text=>{
      const button=document.createElement('button');button.type='button';button.className='ws-suggestion';button.textContent=text;
      button.addEventListener('click',()=>{panel.querySelector('textarea').value=text;panel.querySelector('textarea').focus();});
      list.append(button);
    });
  }
  wsAssistantMessages.forEach(m=>{
    const wrap=document.createElement('div');
    wrap.className='ws-message '+m.role;
    if(m.role==='assistant'&&typeof window.briefreadRenderChatMarkdown==='function'){
      wrap.innerHTML=window.briefreadRenderChatMarkdown(m.text);
    }else{
      wrap.textContent=m.text;
    }
    list.append(wrap);
    if(m.role==='assistant'&&Array.isArray(m.followUps)&&m.followUps.length){
      const row=document.createElement('div');
      row.className='ws-assistant-followups';
      m.followUps.slice(0,3).forEach(q=>{
        const b=document.createElement('button');b.type='button';b.className='ws-suggestion';b.textContent=q;
        b.addEventListener('click',()=>{
          const ta=panel.querySelector('textarea');
          if(ta){ta.value=q;panel.querySelector('form')?.requestSubmit();}
        });
        row.append(b);
      });
      list.append(row);
    }
  });
  if(wsAssistantBusy){const p=document.createElement('p');p.textContent='Thinking…';list.append(p);}
  list.scrollTop=list.scrollHeight;
}
function mountWorkspaceShell(){
  if(!document.getElementById('workspaceQuickActions')){
    const quick=document.createElement('div');
    quick.id='workspaceQuickActions';
    quick.className='ws-floating-actions';
    quick.setAttribute('aria-label','Workspace quick actions');
    quick.innerHTML='<button type="button" data-ws-new aria-label="Start a new brief"><span aria-hidden="true">+</span> New brief</button>';
    document.body.append(quick);
  }
  if(!document.getElementById('workspaceAssistant')){
    const host=document.createElement('div');host.id='workspaceAssistant';
    host.innerHTML=`<button type="button" id="workspaceAssistantLaunch" aria-expanded="false" aria-controls="workspaceAssistantPanel">${icon('chat',19)} Ask BriefReady</button>
      <section id="workspaceAssistantPanel" class="ws-assistant-panel" aria-label="BriefReady assistant" hidden>
        <header><strong>BriefReady AI</strong><div class="ws-assistant-actions"><button type="button" data-ws-clear aria-label="Clear chat">Clear</button><button type="button" data-ws-close aria-label="Close assistant">×</button></div></header>
        <div class="ws-assistant-messages" role="log" aria-live="polite"></div>
        <form id="workspaceAssistantForm"><textarea aria-label="Message BriefReady" placeholder="Ask anything in any language…" rows="2" maxlength="20000" required></textarea><button type="submit">Send</button></form>
      </section>`;
    document.body.append(host);
    host.querySelector('#workspaceAssistantLaunch').onclick=()=>{wsAssistantOpen=!wsAssistantOpen;paintWorkspaceAssistant();if(wsAssistantOpen)host.querySelector('textarea').focus();};
    host.querySelector('[data-ws-close]').onclick=()=>{wsAssistantOpen=false;paintWorkspaceAssistant();host.querySelector('#workspaceAssistantLaunch').focus();};
    host.querySelector('[data-ws-clear]').onclick=()=>{wsAssistantMessages.length=0;paintWorkspaceAssistant();};
    const dockTa=host.querySelector('textarea');
    dockTa?.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();host.querySelector('form')?.requestSubmit();}
    });
    host.querySelector('form').onsubmit=async event=>{
      event.preventDefault();
      const input=host.querySelector('textarea'),text=input.value.trim();
      if(!text||wsAssistantBusy)return;
      const history=wsAssistantMessages.filter(m=>m.role!=='error').slice(-8).map(m=>({role:m.role,text:m.text.slice(0,2000)}));
      wsAssistantMessages.push({role:'user',text});input.value='';wsAssistantBusy=true;paintWorkspaceAssistant();
      try{
        const result=await post('/api/ai/chat',{message:text,history,...(state.brief?{brief_context:buildChatBriefContext(state.brief)}:{})});
        if(!result?.reply)throw Error('The assistant returned no reply.');
        wsAssistantMessages.push({role:'assistant',text:result.reply,followUps:Array.isArray(result.follow_ups)?result.follow_ups:[]});
      }catch(err){
        const local=typeof briefChatAnswer==='function'?briefChatAnswer(text,state.brief):null;
        if(local){
          wsAssistantMessages.push({role:'assistant',text:local});
        }else{
          wsAssistantMessages.push({role:'error',text:'Could not get a reply. Your message is still here. '+(err?.message||'Please try again.')});
          input.value=text;
        }
      }finally{wsAssistantBusy=false;paintWorkspaceAssistant();}
    };
    paintWorkspaceAssistant();
  }
  updateWorkspaceClock();
}
document.addEventListener('click',event=>{
  if(event.target.closest('[data-ws-timer]')){toggleWorkspaceClock();return;}
  if(event.target.closest('[data-ws-new]'))startFreshBrief();
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&wsAssistantOpen){wsAssistantOpen=false;paintWorkspaceAssistant();document.getElementById('workspaceAssistantLaunch')?.focus();}
});
setInterval(()=>{if(workspaceClock.started)updateWorkspaceClock();},1000);
document.addEventListener('DOMContentLoaded',()=>{if(typeof mountWorkspaceShell==='function')mountWorkspaceShell();});
function briefWorkspaceClients(){
  const c=clientTools(),editing=c.contacts.find(x=>x.id===c.editing);
  const channel=editing?.type||c.channel;
  return `<div class="ws-dashboard ws-directory">
    <div class="ws-section-heading"><div><h1>Clients</h1><p>Your saved client contacts.</p></div>
      <button class="primary" data-client-action="add">${icon('plus',16)} Add contact</button></div>
    ${c.formOpen?`<form id="contactForm" class="card panel stack"><h3>${editing?'Edit contact':'Add client contact'}</h3>
      <label class="field">Channel<select id="contactType" name="type">${Object.entries(channelTypes).map(([id,t])=>`<option value="${id}" ${channel===id?'selected':''}>${t.name}</option>`).join('')}</select></label>
      <label class="field">Client name<input name="name" required maxlength="80" value="${esc(editing?.name||'')}" placeholder="Client or company name"></label>
      <label class="field"><span id="contactHint">${channelTypes[channel].hint}</span><input name="address" required maxlength="150" value="${esc(editing?.address||'')}" placeholder="${esc(channelTypes[channel].example)}"></label>
      <p class="form-error" id="contactError" role="alert"></p><div class="row"><button class="primary" type="submit">Save contact</button><button type="button" class="secondary" data-client-action="cancel">Cancel</button></div></form>`:''}
    <section class="ws-recent"><div class="ws-section-heading"><h2>Contact directory</h2><span>${c.contacts.length} contacts</span></div>
    ${c.contacts.length?c.contacts.map(x=>`<article class="ws-contact-row">${channelIcon(x.type)}<div><strong>${esc(x.name)}</strong><p>${esc(channelTypes[x.type].name)} · ${esc(x.address)}</p></div>
      <button data-client-edit="${esc(x.id)}">Edit</button><button data-client-delete="${esc(x.id)}">Remove</button></article>`).join(''):
    '<div class="ws-recent-empty">No contacts yet. Add a contact to prepare a client message.</div>'}</section>
    <button class="secondary" data-nav="plugins">Open client messaging tools</button>
  </div>`;
}
function briefWorkspaceDocuments(){
  const b=state.brief;
  const docs=[['Project prompt','Copy the implementation prompt','copyPrompt','file'],['Questionnaire','Copy client questions','copyQuestionnaire','chat'],['AI README','Copy the project handoff','copyAgent','layers'],['Project ZIP','Download the document package','exportPack','download']];
  return `<div class="ws-dashboard ws-directory">
    <div class="ws-section-heading"><div><h1>Documents</h1><p>Documents from your active brief.</p></div><button data-nav="saved">Brief library</button></div>
    ${b?`<section class="ws-recent"><h2>${esc(generateSmartBriefTitle(b))}</h2><div class="ws-doc-grid">${docs.map(([name,desc,action,ic])=>`<article class="ws-doc-card">${icon(ic,24)}<h3>${name}</h3><p>${desc}</p><button data-action="${action}">${action==='exportPack'?'Download':'Copy'}</button></article>`).join('')}</div></section>`:
    '<section class="ws-recent"><div class="ws-recent-empty">Open a saved brief or start a new one to access its documents.</div><div class="row"><button class="primary" data-action="freshBrief">New brief</button><button data-nav="saved">Open library</button></div></section>'}
  </div>`;
}
