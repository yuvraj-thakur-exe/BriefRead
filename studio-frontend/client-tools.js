/* Local client communication tools. */
const channelTypes={
  whatsapp:{name:'WhatsApp',hint:'International phone number',example:'+1 555 123 4567',color:'#30b779'},
  instagram:{name:'Instagram',hint:'Instagram username',example:'clientstudio',color:'#dc70a5'},
  telegram:{name:'Telegram',hint:'Telegram username',example:'clientstudio',color:'#56a9df'},
  email:{name:'Email',hint:'Email address',example:'client@example.com',color:'#8baaf0'}
};
let clientToolState=null;
function clientTools(){
  if(!clientToolState)clientToolState={
    contacts:readLocal('briefread.client.contacts.v1',[]),replies:readLocal('briefread.client.replies.v1',{}),
    editing:null,formOpen:false,channel:'whatsapp',contactId:'',draft:'',selected:[],briefId:'',
    replyQuestion:'',replyText:'',replyOpen:false
  };
  const c=clientToolState,id=state.brief?.request_id||'';
  if(c.briefId!==id){c.briefId=id;c.selected=active(state.brief?.client_questions).map(q=>q.id);c.replyQuestion=c.selected[0]||'';}
  return c;
}
function channelIcon(type){
  const shapes={
    whatsapp:'<path d="M20 11.5a8 8 0 0 1-12 7l-5 1.5 1.5-4.7A8 8 0 1 1 20 11.5Z"/><path d="M9 8c0 3 3 6 6 7l1-2-2-1-1 1-2-2 1-1-1-2z"/>',
    instagram:'<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.5"/><circle cx="17" cy="7" r=".8" fill="currentColor"/>',
    telegram:'<path d="m3 11 18-7-4 16-6-5-4 3 1-6 10-6-12 7z"/>',
    email:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'
  };
  return `<span class="channel-icon ${type}"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[type]}</svg></span>`;
}
function normalizeContact(type,value){
  const v=value.trim();
  if(type==='whatsapp'){
    const digits=v.replace(/[\s()+-]/g,'');
    return /^[1-9]\d{7,14}$/.test(digits)?digits:null;
  }
  if(type==='email')return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)?v:null;
  const handle=v.replace(/^@/,'');
  const pattern=type==='telegram'?/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/:/^[a-zA-Z0-9._]{1,30}$/;
  return pattern.test(handle)?handle:null;
}
function contactLink(type,address,message){
  const encoded=encodeURIComponent(message);
  if(type==='whatsapp')return 'https://wa.me/'+address+'?text='+encoded;
  if(type==='instagram')return 'https://ig.me/m/'+address;
  if(type==='telegram')return 'https://t.me/'+address;
  if(type==='email')return 'mailto:'+encodeURIComponent(address).replace('%40','@')+'?subject='+encodeURIComponent('Project questions')+'&body='+encoded;
  return '';
}
function buildClientDraft(){
  const c=clientTools(),qs=active(state.brief?.client_questions).filter(q=>c.selected.includes(q.id));
  if(!qs.length){toast('Select at least one client question.');return false;}
  c.draft='Hello! I reviewed your project request. Could you help clarify these points?\n\n'+qs.map((q,i)=>(i+1)+'. '+q.question).join('\n')+'\n\nThank you!';
  return true;
}
function openClientQuestions(){
  const c=clientTools();
  if(c.draft.trim()&&!confirm('Replace your existing message draft with these questions?'))return;
  go('plugins');c.selected=active(state.brief?.client_questions).map(q=>q.id);
  if(buildClientDraft())render();
}
function clientPluginsView(){
  const c=clientTools(),contacts=c.contacts,qs=active(state.brief?.client_questions);
  const current=contacts.find(x=>x.id===c.contactId);
  const type=current?.type||c.channel;
  const editing=contacts.find(x=>x.id===c.editing);
  return heading('Client plugins','Save client contact routes and prepare a message for review.')+`
    <div class="notice" style="margin-bottom:16px">Contact links open the destination app. Account inboxes and replies do not sync automatically.</div>
    <div class="client-tools-layout">
      <section class="tools-section"><div class="row"><div class="grow"><h2>Contact channels</h2><p class="muted">Contact details stay in this browser.</p></div><button class="secondary" data-client-action="add">${icon('plus',16)} Add contact</button></div>
      <div class="channel-grid">${Object.entries(channelTypes).map(([id,t])=>{
        const count=contacts.filter(x=>x.type===id).length;
        return `<article class="card channel-card"><div class="row">${channelIcon(id)}<div class="grow"><strong>${t.name}</strong><small class="muted">${count?count+' saved contact'+(count===1?'':'s'):'No saved contacts'}</small></div></div><button class="secondary" data-client-type="${id}">Add ${t.name} contact</button></article>`;
      }).join('')}</div>
      ${c.formOpen?`<form id="contactForm" class="card panel stack"><h3>${editing?'Edit contact':'Add client contact'}</h3>
        <label class="field">Channel<select id="contactType" name="type">${Object.entries(channelTypes).map(([id,t])=>`<option value="${id}" ${(editing?.type||c.channel)===id?'selected':''}>${t.name}</option>`).join('')}</select></label>
        <label class="field">Client name<input name="name" required maxlength="80" value="${esc(editing?.name||'')}" placeholder="Client or company name"></label>
        <label class="field"><span id="contactHint">${channelTypes[editing?.type||c.channel].hint}</span><input name="address" required maxlength="150" value="${esc(editing?.address||'')}" placeholder="${esc(channelTypes[editing?.type||c.channel].example)}"></label>
        <p class="form-error" id="contactError" role="alert"></p><div class="row"><button class="primary" type="submit">Save contact</button><button type="button" class="secondary" data-client-action="cancel">Cancel</button></div></form>`:''}
      ${contacts.length?`<div class="stack">${contacts.map(x=>`<div class="card panel row">${channelIcon(x.type)}<div class="grow"><strong>${esc(x.name)}</strong><p class="muted">${esc(channelTypes[x.type].name)} · ${esc(x.address)}</p></div><button class="secondary" data-client-edit="${esc(x.id)}">Edit</button><button class="secondary" data-client-delete="${esc(x.id)}">Remove</button></div>`).join('')}</div>`:''}
      </section>
      <section class="card panel tools-section"><h2>Message composer</h2><p class="muted">Build a draft from the brief or write your own message.</p>
      <label class="field">Recipient<select id="clientRecipient"><option value="">Choose a saved contact</option>${contacts.map(x=>`<option value="${esc(x.id)}" ${c.contactId===x.id?'selected':''}>${esc(x.name)} · ${channelTypes[x.type].name}</option>`).join('')}</select></label>
      ${qs.length?`<div class="question-picker"><strong>Questions from this brief</strong>${qs.map(q=>`<label class="check-line"><input type="checkbox" data-pick-question="${esc(q.id)}" ${c.selected.includes(q.id)?'checked':''}><span>${esc(q.question)}</span></label>`).join('')}<button class="secondary" data-client-action="build">Build draft</button></div>`:'<p class="notice">Open a brief to select its client questions.</p>'}
      <label class="field">Message draft<textarea id="clientDraft" maxlength="2500" placeholder="Write or build your message here…">${esc(c.draft)}</textarea></label>
      <div class="row"><button class="secondary" data-client-action="copy">${icon('copy',15)} Copy draft</button><button class="primary" data-client-action="open" ${!current||!c.draft.trim()?'disabled':''}>${current?'Open '+channelTypes[type].name:'Open channel'} ${icon('up',15)}</button></div>
      <p class="muted" id="channelNote">${channelNote(type)}</p><div id="channelLinkArea"></div>
      </section>
    </div>
    ${replyTracker(c,qs)}`;
}
function channelNote(type){
  return type==='whatsapp'||type==='email'
    ?'Opening the channel passes this draft to the selected service. Review and send it there.'
    :'Copy the draft, open the chat, and paste it there. Sending happens in the other app.';
}
function replyTracker(c,qs){
  if(!state.brief||!qs.length)return '';
  const replies=c.replies[c.briefId]||{};
  return `<section class="card panel reply-tracker"><div class="row"><div class="grow"><h2>Client reply tracker</h2><p class="muted">Record answers manually for this brief. Review them before updating decisions.</p></div><button class="secondary" data-client-action="replyToggle">${c.replyOpen?'Close':'Record reply'}</button></div>
    ${c.replyOpen?`<form id="replyForm" class="stack"><label class="field">Question<select id="replyQuestion">${qs.map(q=>`<option value="${esc(q.id)}" ${c.replyQuestion===q.id?'selected':''}>${esc(q.question)}</option>`).join('')}</select></label><label class="field">Client’s reply<textarea id="replyText" required maxlength="3000" placeholder="Paste the client’s response…">${esc(c.replyText)}</textarea></label><button class="primary" type="submit">Save reply locally</button></form>`:''}
    ${qs.filter(q=>replies[q.id]).map(q=>`<div class="quote"><strong>${esc(q.question)}</strong><p>${esc(replies[q.id].text)}</p><small class="muted">Recorded ${esc(new Date(replies[q.id].date).toLocaleDateString())}</small></div>`).join('')}
    <button class="secondary" data-nav="decision">Review decisions</button></section>`;
}
function updateClientTools(){if(state.page==='plugins')render();}
function readinessPanel(b){
  const evidence=active(b.confirmed_items),missing=active(b.missing_decisions),qs=active(b.client_questions);
  const replies=clientTools().replies[b.request_id]||{};
  const pending=missing.filter(m=>!m.resolved_value?.trim()).length;
  const unverified=evidence.filter(e=>!e.verified).length;
  const recorded=qs.filter(q=>replies[q.id]).length;
  const rows=[
    ['Evidence quotes',evidence.length?unverified?unverified+' awaiting verification':'All quotes marked verified':'No requirements recorded','evidence',evidence.length>0&&unverified===0],
    ['Scope decisions',pending?pending+' open':'No open decisions recorded','decision',pending===0&&missing.length>0],
    ['Client replies',qs.length?recorded+' of '+qs.length+' recorded':'No questions recorded','plugins',qs.length>0&&recorded===qs.length]
  ];
  return `<section class="card panel stack"><div><h2>Review checklist</h2><p class="muted">A snapshot of the recorded evidence and decisions. Review the brief before committing.</p></div>
    ${rows.map(([label,status,page,done])=>`<div class="readiness-row"><span class="readiness-dot ${done?'done':''}"></span><div class="grow"><strong>${label}</strong><small class="muted">${status}</small></div><button class="secondary" data-nav="${page}">Review</button></div>`).join('')}
    <button class="secondary" data-nav="questions">${icon('chat',15)} Review client questions</button></section>`;
}
function persistClient(key,value){
  try{writeLocal(key,value);return true;}catch{toast('Browser storage is unavailable or full.');return false;}
}
document.addEventListener('click',async event=>{
  const el=event.target.closest('button');if(!el)return;
  const d=el.dataset;
  if(d.clientType){const c=clientTools();c.channel=d.clientType;c.editing=null;c.formOpen=true;render();return;}
  if(d.clientEdit){const c=clientTools();c.editing=d.clientEdit;c.formOpen=true;render();return;}
  if(d.clientDelete){
    const c=clientTools();if(!confirm('Remove this saved contact from this browser?'))return;
    const next=c.contacts.filter(x=>x.id!==d.clientDelete);
    if(persistClient('briefread.client.contacts.v1',next)){c.contacts=next;if(c.contactId===d.clientDelete)c.contactId='';render();}return;
  }
  if(!d.clientAction)return;
  const c=clientTools();
  switch(d.clientAction){
    case 'add':c.editing=null;c.formOpen=true;render();break;
    case 'cancel':c.formOpen=false;c.editing=null;render();break;
    case 'build':if(c.draft.trim()&&!confirm('Replace the current draft with the selected questions?'))return;if(buildClientDraft())render();break;
    case 'copy':if(!c.draft.trim()){toast('Write a draft first.');return;}await copy(c.draft);break;
    case 'open':{
      const contact=c.contacts.find(x=>x.id===c.contactId);
      if(!contact||!c.draft.trim())return;
      const url=contactLink(contact.type,contact.address,c.draft);
      if(!url)return;
      const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';
      document.body.append(link);link.click();link.remove();
      log('Opened '+channelTypes[contact.type].name+' contact route');
      toast('Channel opened. Review and send in the destination app.');break;
    }
    case 'replyToggle':c.replyOpen=!c.replyOpen;render();break;
    case 'questions':openClientQuestions();break;
  }
});
document.addEventListener('input',event=>{
  const el=event.target;
  if(el.id==='clientDraft'){
    const c=clientTools();c.draft=el.value;
    const button=document.querySelector('[data-client-action="open"]');
    if(button)button.disabled=!c.contactId||!c.draft.trim();
  }
  if(el.id==='replyText')clientTools().replyText=el.value;
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='clientRecipient'){const c=clientTools();c.contactId=el.value;render();}
  if(el.dataset.pickQuestion){
    const c=clientTools(),id=el.dataset.pickQuestion;
    c.selected=el.checked?[...new Set([...c.selected,id])]:c.selected.filter(x=>x!==id);
  }
  if(el.id==='replyQuestion')clientTools().replyQuestion=el.value;
  if(el.id==='contactType'){
    const t=channelTypes[el.value],form=$('contactForm');
    $('contactHint').textContent=t.hint;form.elements.address.placeholder=t.example;
  }
});
document.addEventListener('submit',event=>{
  const form=event.target;
  if(form.id==='contactForm'){
    event.preventDefault();const c=clientTools(),data=new FormData(form),type=data.get('type'),name=data.get('name').trim();
    const address=normalizeContact(type,data.get('address'));
    if(!name||!address){$('contactError').textContent='Enter a valid '+channelTypes[type].hint.toLowerCase()+'.';return;}
    const contact={id:c.editing||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),type,name,address};
    const next=[...c.contacts.filter(x=>x.id!==contact.id),contact];
    if(!persistClient('briefread.client.contacts.v1',next))return;
    c.contacts=next;c.contactId=contact.id;c.formOpen=false;c.editing=null;render();toast('Contact saved in this browser.');
  }
  if(form.id==='replyForm'){
    event.preventDefault();const c=clientTools(),text=$('replyText').value.trim(),id=$('replyQuestion').value;
    if(!text||!id||!c.briefId)return;
    const next={...c.replies,[c.briefId]:{...(c.replies[c.briefId]||{}),[id]:{text,date:new Date().toISOString()}}};
    if(!persistClient('briefread.client.replies.v1',next))return;
    c.replies=next;c.replyText='';c.replyOpen=false;render();toast('Client reply recorded locally.');
  }
});
