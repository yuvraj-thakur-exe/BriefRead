/* AI Studio-inspired layout for the BriefRead workspace. */
let galleryTab='samples';
let contextOpen=false;
let navCollapsed=false;
let sidebarMoreOpen=false;
function studioIcon(name,size=18){
  const shapes={
    up:'<path d="M12 19V5m-6 6 6-6 6 6"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    spark:'<path d="M12 2c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8z"/>',
    mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/>',
    next:'<path d="m9 6 6 6-6 6"/>',
    attach:'<path d="m8 12 6-6a4 4 0 0 1 6 6l-8 8a6 6 0 0 1-8-8l9-9m-5 12 8-8"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name]||''}</svg>`;
}
/* Themed replacements for native confirm()/alert(): same wording, BriefReady styling.
 * briefreadConfirm(message, {title, confirmLabel, cancelLabel}) -> Promise<boolean>
 * briefreadAlert({title, message, confirmLabel}) -> Promise<true> (single dismiss button) */
function ensureBriefreadDialog(){
  let dlg=document.getElementById('briefreadAlertDialog');
  if(dlg)return dlg;
  dlg=document.createElement('dialog');
  dlg.id='briefreadAlertDialog';
  dlg.className='command-dialog briefread-alert-dialog';
  dlg.setAttribute('aria-labelledby','briefreadAlertTitle');
  dlg.setAttribute('aria-describedby','briefreadAlertMessage');
  dlg.innerHTML='<div class="stack" style="padding:6px"><strong id="briefreadAlertTitle">Please confirm</strong><p class="muted" id="briefreadAlertMessage"></p><input id="briefreadPromptInput" type="text" maxlength="200" hidden style="width:100%"><div class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap"><button type="button" class="secondary" id="briefreadAlertCancel">Cancel</button><button type="button" class="primary" id="briefreadAlertConfirm">OK</button></div></div>';
  document.body.appendChild(dlg);
  return dlg;
}
function briefreadAlert({title='Please confirm',message='',confirmLabel='OK',cancelLabel=null}={}){
  const dlg=ensureBriefreadDialog();
  if(!dlg||typeof dlg.showModal!=='function'){
    if(cancelLabel)return Promise.resolve(window.confirm(message));
    window.alert(message);return Promise.resolve(true);
  }
  return new Promise(resolve=>{
    const titleEl=document.getElementById('briefreadAlertTitle');
    const messageEl=document.getElementById('briefreadAlertMessage');
    const inputEl=document.getElementById('briefreadPromptInput');
    const confirmBtn=document.getElementById('briefreadAlertConfirm');
    const cancelBtn=document.getElementById('briefreadAlertCancel');
    titleEl.textContent=title;messageEl.textContent=message;
    if(inputEl){inputEl.hidden=true;inputEl.value='';}
    confirmBtn.textContent=confirmLabel;
    cancelBtn.hidden=!cancelLabel;if(cancelLabel)cancelBtn.textContent=cancelLabel;
    let settled=false;
    const settle=value=>{
      if(settled)return;settled=true;
      confirmBtn.onclick=null;cancelBtn.onclick=null;dlg.oncancel=null;
      if(dlg.open)dlg.close();
      resolve(value);
    };
    confirmBtn.onclick=()=>settle(true);
    cancelBtn.onclick=()=>settle(false);
    dlg.oncancel=e=>{e.preventDefault();settle(!cancelLabel);};
    if(dlg.open)dlg.close();
    dlg.showModal();
    (cancelLabel?cancelBtn:confirmBtn).focus();
  });
}
function briefreadConfirm(message,options={}){
  return briefreadAlert({title:options.title||'Please confirm',message,confirmLabel:options.confirmLabel||'Confirm',cancelLabel:options.cancelLabel||'Cancel'});
}
function briefreadPrompt(message,defaultValue='',options={}){
  const dlg=ensureBriefreadDialog();
  if(!dlg||typeof dlg.showModal!=='function'){
    return Promise.resolve(window.prompt(message,defaultValue));
  }
  return new Promise(resolve=>{
    const titleEl=document.getElementById('briefreadAlertTitle');
    const messageEl=document.getElementById('briefreadAlertMessage');
    let inputEl=document.getElementById('briefreadPromptInput');
    if(!inputEl){
      inputEl=document.createElement('input');
      inputEl.id='briefreadPromptInput';inputEl.type='text';inputEl.maxLength=200;inputEl.style.width='100%';
      messageEl?.after(inputEl);
    }
    const confirmBtn=document.getElementById('briefreadAlertConfirm');
    const cancelBtn=document.getElementById('briefreadAlertCancel');
    titleEl.textContent=options.title||'Enter a value';
    messageEl.textContent=message;
    inputEl.hidden=false;
    inputEl.value=String(defaultValue||'');
    confirmBtn.textContent=options.confirmLabel||'Save';
    cancelBtn.hidden=false;
    cancelBtn.textContent=options.cancelLabel||'Cancel';
    let settled=false;
    const settle=value=>{
      if(settled)return;settled=true;
      confirmBtn.onclick=null;cancelBtn.onclick=null;inputEl.onkeydown=null;dlg.oncancel=null;
      inputEl.hidden=true;
      if(dlg.open)dlg.close();
      resolve(value);
    };
    confirmBtn.onclick=()=>settle(inputEl.value);
    cancelBtn.onclick=()=>settle(null);
    inputEl.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();settle(inputEl.value);}};
    dlg.oncancel=e=>{e.preventDefault();settle(null);};
    if(dlg.open)dlg.close();
    dlg.showModal();
    inputEl.focus();
    inputEl.select();
  });
}
window.briefreadAlert=briefreadAlert;
window.briefreadConfirm=briefreadConfirm;
window.briefreadPrompt=briefreadPrompt;
function renderStudioNav(){
  const gUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
  const isDemo=Boolean(gUser?.isDemo||gUser?.provider==='demo');
  const profile=gUser?.displayName||activeLocalProfileName();
  const accountSub=isDemo?'Demo · Local session':(gUser?esc(gUser.email):'Guest session · Sign in');
  const startPage='dashboard';
  const lookup=Object.fromEntries([...groups.flatMap(([,items])=>items),...reviewNavItems,['plugins','Client tools','chat'],['workspace-clients','Clients','chat'],['workspace-documents','Documents','file']].map(item=>[item[0],item]));
  const names={dashboard:'Home',saved:'Projects',tasks:'Tasks',samples:'Templates','workspace-clients':'Clients','workspace-documents':'Documents',plugins:'Client tools',freelance:'Freelance workspace',calendar:'Calendar',mcp:'Connect MCP'};
  const item=id=>{
    const entry=lookup[id];
    if(!entry)return '';
    const [,label,ic]=entry,name=names[id]||label;
    return `<button class="nav-item ${state.page===id?'active':''}" data-nav="${id}" title="${name}" aria-label="${name}" ${state.page===id?'aria-current="page"':''}>${icon(ic,17)}<span>${name}</span></button>`;
  };
  const isOwner=typeof isCmsOwnerLocal==='function'&&isCmsOwnerLocal();
  const themeIcon='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>';
  $('sidebar').innerHTML=`<div class="studio-brand"><button class="brand-home" data-nav="${startPage}" aria-label="BriefReady Studio home"><img src="mark.svg" alt=""><strong>BriefReady</strong></button><button class="collapse-nav" id="collapseNav" aria-label="${navCollapsed?'Expand':'Collapse'} navigation" title="${navCollapsed?'Expand':'Collapse'} navigation">${icon('menu',16)}</button></div>
  <nav class="nav-scroll" aria-label="Workspace navigation">
    <div class="nav-group"><div class="nav-label">Workspace</div>${['dashboard','saved','tasks','samples','workspace-clients','workspace-documents'].map(item).join('')}</div>
    <div class="nav-group"><div class="nav-label">Tools</div>${['plugins','freelance','calendar','mcp'].map(item).join('')}</div>
    <div class="nav-group"><div class="nav-label">Explore</div>
      <a class="nav-item" href="index.html" title="Product site">${icon('globe',17)}<span>Product site</span></a>
    </div>
  </nav>
  <div class="studio-sidebar-foot"><div class="utility-row">
    <button type="button" data-action="cycleTheme" title="Switch theme" aria-label="Switch theme">${themeIcon}</button>
    <button data-nav="settings" title="Settings" aria-label="Settings" class="${state.page==='settings'?'active':''}">${icon('settings',17)}</button>
    <button data-nav="help" title="Help &amp; docs" aria-label="Help &amp; docs" class="${state.page==='help'?'active':''}">${icon('help',17)}</button>
    <a href="policies.html" title="Policies &amp; terms" aria-label="Policies &amp; terms">${icon('file',17)}</a>
    ${isOwner?`<button data-nav="cms" title="Owner Vault" aria-label="Owner Vault" class="${state.page==='cms'?'active':''}">${icon('shield',17)}</button>`:''}
  </div><div class="studio-account-wrap"><button type="button" class="studio-account account-button" data-account-toggle aria-expanded="false" aria-controls="workspaceAccountMenu"><span class="account-avatar ${isDemo?'is-demo':''}">${esc(profile?profile[0].toUpperCase():'G')}</span><span><strong>${esc(profile||'Sign in with Google')}${isDemo?' <span class="demo-inline-pill">Demo</span>':''}</strong><small>${accountSub}</small></span><span class="account-menu-chevron" aria-hidden="true">⌄</span></button><div class="studio-account-menu" id="workspaceAccountMenu" role="menu" hidden>${isDemo?'<button type="button" role="menuitem" data-setup-action="account">Profile &amp; preferences</button><button type="button" role="menuitem" data-setup-action="reset-demo">Reset demo data</button><button type="button" role="menuitem" data-setup-action="switch-account">Sign in with Google</button><button type="button" role="menuitem" class="is-danger" data-setup-action="signout">Sign out</button>':(gUser?'<button type="button" role="menuitem" data-setup-action="account">Profile &amp; preferences</button><button type="button" role="menuitem" data-setup-action="switch-account">Switch Google account</button><button type="button" role="menuitem" class="is-danger" data-setup-action="signout">Sign out</button>':'<button type="button" role="menuitem" data-setup-action="signin-page">Sign in / Demo login</button><button type="button" role="menuitem" data-setup-action="signup">Create account</button><button type="button" role="menuitem" data-nav="help">Help &amp; guide</button>')}</div></div></div>`;
  $('collapseNav').onclick=()=>{navCollapsed=!navCollapsed;document.querySelector('.app').classList.toggle('nav-collapsed',navCollapsed);renderStudioNav();};
}
const suggestions=[
  ['globe','Open Website sample','open:0'],['layers','Open Video sample','open:1'],['phone','Prefill Mobile brief',2],
  ['chat','Clients & messages','workspace-clients'],['folder','My briefs','saved']
];
document.addEventListener('click',event=>{
  const toggle=event.target.closest?.('[data-account-toggle]');
  const menu=document.getElementById('workspaceAccountMenu');
  if(toggle&&menu){
    const opening=menu.hidden;
    menu.hidden=!opening;
    toggle.setAttribute('aria-expanded',String(opening));
    if(opening)menu.querySelector('[role="menuitem"]')?.focus();
    return;
  }
  if(!event.target.closest?.('.studio-account-wrap')){
    if(menu)menu.hidden=true;
    document.querySelector('[data-account-toggle]')?.setAttribute('aria-expanded','false');
  }
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const menu=document.getElementById('workspaceAccountMenu');
  if(menu&&!menu.hidden){menu.hidden=true;document.querySelector('[data-account-toggle]')?.focus();document.querySelector('[data-account-toggle]')?.setAttribute('aria-expanded','false');}
});
function galleryArt(index, meta={}){
  const label=meta.cat||'Brief';
  const level=meta.level||'Template';
  const layouts=[
    `<div class="mini-window"><div class="mini-top"><i></i><i></i><i></i><span>${esc(label)}</span></div><div class="mini-body"><div class="mini-sidebar"><b></b><b></b><b></b></div><div class="mini-content"><em>Project overview</em><div class="mini-stats"><b>05</b><b>02</b><b>03</b></div><div class="mini-lines"><i></i><i></i></div></div></div></div>`,
    `<div class="mini-window"><div class="mini-top"><i></i><i></i><i></i><span>${esc(label)}</span></div><div class="mini-body"><div class="mini-content"><em>Source evidence</em><div class="mini-quote"></div><div class="mini-quote short"></div><div class="mini-lines"><i></i><i></i></div></div></div></div>`,
    `<div class="mini-window"><div class="mini-top"><i></i><i></i><i></i><span>${esc(label)}</span></div><div class="mini-body"><div class="mini-sidebar"><b></b><b></b><b></b></div><div class="mini-content"><em>Delivery plan</em><div class="mini-checks"><b>${icon('check',11)}</b><b>${icon('check',11)}</b><b></b></div><div class="mini-lines"><i></i><i></i></div></div></div></div>`
  ];
  return `<div class="gallery-art art-${index%3}" aria-hidden="true"><span class="ga-pill">${esc(level)}</span>${layouts[index%3]}</div>`;
}
function galleryBody(){
  if(galleryTab==='saved'){
    if(!state.saved.length){
      return `<div class="gallery-empty">
        <p style="margin:0 0 10px">No saved projects yet. Open any interactive sample above or scope your first client message.</p>
        <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
          <button type="button" class="primary sp-sm-btn" data-sample-open="0">Open E-commerce sample →</button>
          <button type="button" class="secondary sp-sm-btn" data-sample-open="1">Open Video sample →</button>
        </div>
      </div>`;
    }
    if(window.briefreadSamples?.renderBriefCardHtml){
      return `<div class="studio-gallery-grid">${state.saved.slice(0,6).map((s,i)=>{
        const rd=window.briefreadSamples.computeBriefReadiness(s.brief);
        return window.briefreadSamples.renderBriefCardHtml({
          titleText:s.title,
          summaryText:(s.brief?.original_request||'').slice(0,95)+((s.brief?.original_request||'').length>95?'…':''),
          category:title(s.brief?.decision_gate?.project_type||'Project'),
          level:s.brief?.provider_metadata?.provider==='local'?'Draft':'Reviewed',
          readiness:rd.score,
          reqCount:rd.reqTotal,
          openDecCount:rd.openDecisions,
          updatedLabel:new Date(s.savedAt).toLocaleDateString(undefined,{month:'short',day:'numeric'}),
          actionAttr:`data-open="${i}"`,
          isSample:Boolean(s.demo),
        });
      }).join('')}</div>`;
    }
    return `<div class="studio-gallery-grid">${state.saved.slice(0,6).map((s,i)=>`<button type="button" class="gallery-card" data-open="${i}">${galleryArt(i,{cat:title(s.brief?.decision_gate?.project_type||'Project'),level:'Saved'})}<span class="gallery-card-copy"><strong>${esc(s.title)}</strong><small>Saved in this browser</small></span></button>`).join('')}</div>`;
  }
  if(galleryTab==='workflow')return `<div class="studio-gallery-grid">${[['Review source quotes','sample-open:0','Click any requirement to highlight its quote'],['Resolve open decisions','sample-open:1','Mark missing answers & generate follow-up questions'],['Preview prompt & ZIP','sample-open:2','Inspect AI instructions, Questionnaire & files']].map(([name,act,step],i)=>`<button type="button" class="gallery-card" data-sample-open="${i}">${galleryArt(i,{cat:'Workflow',level:'Interactive'})}<span class="gallery-card-copy"><strong>${name}</strong><small>${step}</small></span></button>`).join('')}</div>`;
  if(window.briefreadSamples?.renderBriefCardHtml){
    return `<div class="studio-gallery-grid">${samples.slice(0,6).map((s,i)=>{
      const sb=window.briefreadSamples.buildRichSampleBrief(i);
      const rd=window.briefreadSamples.computeBriefReadiness(sb);
      return window.briefreadSamples.renderBriefCardHtml({
        titleText:sb?.custom_title||s.name,
        summaryText:s.text.slice(0,95)+'…',
        category:s.cat||'Template',
        level:s.level||'Standard',
        readiness:rd.score,
        reqCount:rd.reqTotal,
        openDecCount:rd.openDecisions,
        actionAttr:`data-sample-open="${i}"`,
        isSample:true,
      });
    }).join('')}</div>`;
  }
  return `<div class="studio-gallery-grid">${samples.slice(0,6).map((s,i)=>`<button type="button" class="gallery-card" data-sample-open="${i}">${galleryArt(i,{cat:s.cat||'Template',level:s.level||'Standard'})}<span class="gallery-card-copy"><strong>${esc(s.name)}</strong><small>Interactive brief · Open →</small></span></button>`).join('')}</div>`;
}
function studioHome(){
  const homePills=[
    ['globe','Website brief',0],['layers','Video campaign',1],['phone','Mobile app',2],
    ['file','Brand identity',3],['grid','SaaS dashboard',5]
  ];
  return `<div class="studio-home is-classic-home">
    <button type="button" class="ws-home-mobile-menu" data-action="openMobileMenu" aria-label="Open navigation">${icon('menu',17)}</button>
    <section class="studio-center studio-home-centered">
      <div class="home-emblem-wrap" style="text-align:center;margin-bottom:14px">
        <button type="button" id="animateEmblem" class="home-emblem-btn" aria-label="BriefReady" style="background:transparent;border:0;cursor:pointer;padding:4px"><img src="mark.svg" alt="BriefReady" style="width:42px;height:42px"></button>
        <h1 data-br-text-reveal="words" style="margin:10px 0 0;font-size:clamp(30px,4vw,50px);font-weight:500;letter-spacing:-0.03em">Build your brief with BriefReady</h1>
      </div>
      <div class="studio-prompt">
        <textarea id="request" maxlength="20000" aria-label="Original client request" placeholder="What would you like to scope today? (Type or speak in any language)">${esc(state.text)}</textarea>
        <div id="contextWrap" class="prompt-context" ${contextOpen?'':'hidden'}><label for="context">Project context</label><input id="context" maxlength="1000" value="${esc(state.context)}" placeholder="Add optional background or constraints"></div>
        <div class="files" id="files"></div><div id="fileError" class="form-error" role="alert"></div>
        <div class="prompt-tools">
          <div class="attach-wrap" id="drop"><button class="prompt-circle" id="attach" aria-label="Add attachment or context" title="Add attachment or context" aria-expanded="false">${icon('plus',18)}</button>
            <div class="attach-menu" id="attachMenu" hidden><button id="uploadFile">${studioIcon('attach',16)} Attach files</button><small>Documents, images, audio or WebM</small><button id="addContext">${icon('file',16)} Project context</button></div>
            <input id="fileInput" type="file" multiple hidden accept=".pdf,.docx,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp,.mp3,.wav,.m4a,.ogg,.webm">
          </div>
          <div class="prompt-actions">
            <button class="surprise" id="surprise" aria-label="Surprise me" title="Prefill an example request">${studioIcon('spark',16)} <span>Surprise me</span></button>
            <button class="prompt-circle" id="voice" title="Voice input (auto-detects language)" aria-label="Voice input" aria-pressed="false">${studioIcon('mic',17)}</button>
            <button class="prompt-circle send" id="analyse" aria-label="Generate structured brief" title="Generate structured brief">${studioIcon('up',19)}</button>
          </div>
        </div>
      </div>
      <div id="analysisError" class="prompt-error" role="alert"></div>
      <div class="suggestion-strip" style="justify-content:center;margin-top:16px"><div class="suggestion-scroll" id="suggestionScroll" style="justify-content:center">${homePills.map(([ic,label,target])=>`<button type="button" class="suggestion" data-suggestion="${target}">${icon(ic,15)} ${label}</button>`).join('')}</div></div>
    </section>
    <section class="studio-gallery" style="margin-top:42px">
      <div class="gallery-heading"><div><span>LIBRARY</span><h2>Your briefs &amp; templates</h2></div></div>
      <div class="gallery-toolbar"><div class="gallery-tabs" aria-label="Brief gallery">${[['samples','Sample briefs'],['saved','My briefs'],['workflow','Workflow']].map(([id,label])=>`<button class="${galleryTab===id?'selected':''}" data-gallery="${id}" aria-pressed="${galleryTab===id}">${label}</button>`).join('')}</div>
      <button class="browse-all" data-action="browseGallery">Browse all ${icon('arrow',16)}</button></div>
      <div id="galleryBody">${galleryBody()}</div>
    </section>
    <button type="button" class="floating-new-brief primary" data-action="freshBrief" style="position:fixed;right:24px;bottom:22px;z-index:25;border-radius:99px;padding:10px 18px;box-shadow:0 8px 24px rgba(0,0,0,.2);display:inline-flex;align-items:center;gap:6px">${icon('plus',15)} New brief</button>
  </div>`;
}
function bindStudioComposer(){
  const emblem=$('animateEmblem');
  if(emblem){
    emblem.onclick=()=>{emblem.classList.remove('animate');void emblem.offsetWidth;emblem.classList.add('animate');};
    emblem.onanimationend=()=>emblem.classList.remove('animate');
  }
  const reqEl=$('request');
  if(!reqEl)return;
  const fitPrompt=()=>{reqEl.style.height='auto';reqEl.style.height=Math.min(320,Math.max(104,reqEl.scrollHeight))+'px';};
  reqEl.oninput=e=>{state.text=e.target.value;fitPrompt();updateAnalyse();};
  reqEl.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!($('analyse')?.disabled))submitBriefToStudio();}};
  reqEl.addEventListener('briefread:resize',fitPrompt);
  fitPrompt();
  if($('context'))$('context').oninput=e=>state.context=e.target.value;
  if($('attach'))$('attach').onclick=()=>{const menu=$('attachMenu');if(!menu)return;menu.hidden=!menu.hidden;$('attach').setAttribute('aria-expanded',String(!menu.hidden));};
  const closeAttach=()=>{if($('attachMenu'))$('attachMenu').hidden=true;$('attach')?.setAttribute('aria-expanded','false');};
  if($('uploadFile'))$('uploadFile').onclick=()=>{closeAttach();$('fileInput')?.click();};
  if($('addContext'))$('addContext').onclick=()=>{contextOpen=true;if($('contextWrap'))$('contextWrap').hidden=false;closeAttach();$('context')?.focus();};
  if($('fileInput'))$('fileInput').onchange=e=>{addFiles(e.target.files);e.target.value='';};
  if($('drop')){$('drop').ondragover=e=>e.preventDefault();$('drop').ondrop=e=>{e.preventDefault();addFiles(e.dataTransfer.files);};}
  if($('analyse'))$('analyse').onclick=()=>submitBriefToStudio();
  if($('surprise'))$('surprise').onclick=()=>{const sample=samples[Math.floor(Math.random()*samples.length)];state.text=sample.text;reqEl.value=state.text;fitPrompt();updateAnalyse();reqEl.focus();};
  bindVoice();renderFiles();updateAnalyse();
}
function bindVoice(){
  bindSpeechInput($('voice'),$('request'),message=>toast(message));
}
let activeSpeechSession=null;
function isSpeechInputActive(){
  return Boolean(activeSpeechSession);
}
function stopSpeechInput(){
  if(activeSpeechSession){activeSpeechSession.stop();activeSpeechSession=null;}
}
function bindSpeechInput(button,input,notify){
  if(!button||!input)return;
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  let session=null, running=false, restartTimer=null, writing=false, startRetries=0, netFailures=0, hadTransientError=false;
  const nextSibling=button.nextElementSibling;
  const status=(nextSibling&&nextSibling.classList?.contains('voice-status'))?nextSibling:document.createElement('span');
  status.className='voice-status';status.hidden=true;status.setAttribute('role','status');
  status.innerHTML='<i aria-hidden="true"></i><span>Listening</span>';
  if(!status.isConnected)button.insertAdjacentElement('afterend',status);
  const micMarkup=button.dataset.micMarkup||button.innerHTML;
  button.dataset.micMarkup=micMarkup;
  const controller={stop(){
    running=false;clearTimeout(restartTimer);restartTimer=null;
    const old=session;session=null;
    if(old){old.onend=null;old.onresult=null;old.onerror=null;try{old.stop();}catch{}}
    if(activeSpeechSession===controller)activeSpeechSession=null;
    button.classList.remove('listening');button.innerHTML=micMarkup;
    button.setAttribute('aria-pressed','false');button.title='Voice input';
    button.setAttribute('aria-label','Voice input');status.hidden=true;
    input.removeEventListener('input',onManualInput);
  }};
  function onManualInput(e){if(!writing&&e&&e.isTrusted)controller.stop();}
  button.onclick=()=>{
    if(running){controller.stop();return;}
    if(!Recognition||!window.isSecureContext){notify('Voice input requires a supported browser on HTTPS or localhost.');return;}
    stopSpeechInput();
    running=true;startRetries=0;netFailures=0;hadTransientError=false;activeSpeechSession=controller;
    button.classList.add('listening');button.setAttribute('aria-pressed','true');
    button.title='Stop voice input';button.setAttribute('aria-label','Stop voice input');
    button.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';
    status.hidden=false;input.addEventListener('input',onManualInput);input.focus();
    const start=input.selectionStart??input.value.length;
    const end=input.selectionEnd??start;
    let before=input.value.slice(0,start),after=input.value.slice(end);
    function listen(){
      if(!running||!input.isConnected){controller.stop();return;}
      const recognition=new Recognition();session=recognition;hadTransientError=false;
      const browserLang=(typeof navigator!=='undefined'&&(navigator.languages?.[0]||navigator.language))||document.documentElement.lang||'en-IN';
      recognition.lang=browserLang;
      recognition.continuous=true;recognition.interimResults=true;
      let finalText='',currentText='';
      function writeTranscript(spoken,commitAnchor){
        const prefix=before&&!/\s$/.test(before)&&spoken?' ':'';
        const suffix=after&&!/^\s/.test(after)&&spoken?' ':'';
        const committedPart=before+prefix+spoken;
        const value=committedPart+suffix+after;
        const max=input.maxLength>0?input.maxLength:Infinity;
        if(value.length>max){controller.stop();notify('Text limit reached.');return false;}
        writing=true;
        try{
          input.value=value;
          const cursor=committedPart.length;
          if(document.activeElement===input&&typeof input.setSelectionRange==='function'){
            input.setSelectionRange(cursor,cursor);
          }
          input.dispatchEvent(new Event('input',{bubbles:true}));
        }finally{writing=false;}
        if(commitAnchor&&spoken){before=committedPart;}
        return true;
      }
      recognition.onresult=e=>{
        if(!running||session!==recognition)return;
        startRetries=0;netFailures=0;hadTransientError=false;
        finalText='';currentText='';
        for(let i=0;i<e.results.length;i++){
          const part=e.results[i][0]?.transcript?.trim()||'';
          if(!part)continue;
          if(e.results[i].isFinal)finalText+=(finalText?' ':'')+part;
          else currentText+=(currentText?' ':'')+part;
        }
        const spoken=[finalText,currentText].filter(Boolean).join(' ');
        writeTranscript(spoken,false);
      };
      recognition.onerror=e=>{
        if(!running||session!==recognition)return;
        if(e.error==='not-allowed'||e.error==='service-not-allowed'){
          controller.stop();
          notify('Allow microphone access in your browser to use voice input.');
          return;
        }
        if(e.error==='network'||e.error==='audio-capture'){
          netFailures++;hadTransientError=true;
          if(netFailures>=6){
            controller.stop();
            notify(e.error==='audio-capture'?'Microphone was disconnected. Check mic settings and try again.':'Voice input network unavailable. Check connection and try again.');
          }
          return;
        }
        // Keep listening across no-speech pauses and browser session aborts
        if(e.error==='no-speech'||e.error==='aborted'){hadTransientError=true;return;}
        hadTransientError=true;
      };
      recognition.onend=()=>{
        if(!running||session!==recognition)return;
        session=null;
        if(!writeTranscript(finalText,true))return;
        // Chrome ends Web Speech sessions after silence (~8-15s) even when continuous=true.
        // Auto-restart cleanly until the user clicks Stop or edits manually.
        clearTimeout(restartTimer);
        restartTimer=setTimeout(listen,hadTransientError?600:220);
      };
      try{
        recognition.start();
        startRetries=0;
      }catch{
        session=null;startRetries++;
        if(startRetries>=5){controller.stop();notify('Voice input is unavailable.');return;}
        clearTimeout(restartTimer);
        restartTimer=setTimeout(listen,450);
      }
    }
    listen();
  };
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('button');
  if(button?.dataset.gallery){galleryTab=button.dataset.gallery;document.querySelectorAll('[data-gallery]').forEach(b=>{b.classList.toggle('selected',b.dataset.gallery===galleryTab);b.setAttribute('aria-pressed',String(b.dataset.gallery===galleryTab));});$('galleryBody').innerHTML=galleryBody();}
  if(button?.dataset.suggestion!==undefined){
    const target=button.dataset.suggestion;
    if(target.startsWith('open:')){openSampleBrief(Number(target.slice(5)));return;}
    if(/^\d+$/.test(target)){state.text=samples[+target].text;$('request').value=state.text;$('request').dispatchEvent(new Event('briefread:resize'));updateAnalyse();$('request').focus();}
    else go(target);
  }
  if(button?.dataset.action==='browseGallery')go(galleryTab==='saved'?'saved':galleryTab==='workflow'?'help':'samples');
  if($('attachMenu')&&!event.target.closest('.attach-wrap')){$('attachMenu').hidden=true;$('attach').setAttribute('aria-expanded','false');}
});
