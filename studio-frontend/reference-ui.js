/* AI Studio-inspired layout for the BriefRead workspace. */
let galleryTab='samples';
let contextOpen=false;
let navCollapsed=false;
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
function renderStudioNav(){
  const gUser=typeof activeGoogleUser==='function'?activeGoogleUser():null;
  const profile=gUser?.displayName||activeLocalProfileName();
  const accountSub=gUser?esc(gUser.email):'Guest session · Sign in';
  const startPage='dashboard';
  const lookup=Object.fromEntries([...groups.flatMap(([,items])=>items),...reviewNavItems,['workspace-clients','Clients','chat'],['workspace-documents','Documents','file']].map(item=>[item[0],item]));
  const names={dashboard:'Home',saved:'Projects',samples:'Templates',plugins:'Client tools',exports:'Export center',calendar:'Calendar',mcp:'Connect MCP'};
  const item=id=>{const [,label,ic]=lookup[id],name=names[id]||label;return `<button class="nav-item ${state.page===id?'active':''}" data-nav="${id}" title="${name}" aria-label="${name}" ${state.page===id?'aria-current="page"':''}>${icon(ic,17)}<span>${name}</span></button>`;};
  const isOwner=typeof isCmsOwnerLocal==='function'&&isCmsOwnerLocal();
  const themeIcon='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>';
  $('sidebar').innerHTML=`<div class="studio-brand"><button class="brand-home" data-nav="${startPage}" aria-label="BriefReady Studio home"><img src="mark.svg" alt=""><strong>BriefReady</strong></button><button class="collapse-nav" id="collapseNav" aria-label="${navCollapsed?'Expand':'Collapse'} navigation" title="${navCollapsed?'Expand':'Collapse'} navigation">${icon('menu',16)}</button></div>
  <button type="button" class="ws-sidebar-search" data-action="openCommand" aria-label="Search workspace">${icon('search',17)}<span>Search</span><kbd>⌘ K</kbd></button>
  <nav class="nav-scroll" aria-label="Workspace navigation">
    <div class="nav-group"><div class="nav-label">Workspace</div>${['dashboard','saved','tasks','samples','workspace-clients','workspace-documents'].map(item).join('')}</div>
    <div class="nav-group"><div class="nav-label">Tools</div>${['plugins','freelance','calendar','mcp'].map(item).join('')}</div>
    <div class="nav-group"><div class="nav-label">Explore</div>
      <a class="nav-item" href="index.html" title="Product site">${icon('globe',17)}<span>Product site</span></a>
    </div>
  </nav>
  <div class="studio-sidebar-foot"><div class="utility-row">
    <button type="button" data-action="cycleTheme" title="Switch theme" aria-label="Switch theme">${themeIcon}</button>
    <button data-nav="settings" title="Settings" aria-label="Settings">${icon('settings',17)}</button>
    <button data-nav="help" title="Help" aria-label="Help">${icon('help',17)}</button>
    <a href="policies.html" title="Policies & terms" aria-label="Policies & terms">${icon('file',17)}</a>
    ${isOwner?`<button data-nav="cms" title="Owner Vault" aria-label="Owner Vault">${icon('shield',17)}</button>`:''}
  </div><div class="studio-account-wrap"><button type="button" class="studio-account account-button" data-account-toggle aria-expanded="false" aria-controls="workspaceAccountMenu"><span class="account-avatar">${esc(profile?profile[0].toUpperCase():'G')}</span><span><strong>${esc(profile||'Sign in with Google')}</strong><small>${accountSub}</small></span><span class="account-menu-chevron" aria-hidden="true">⌄</span></button><div class="studio-account-menu" id="workspaceAccountMenu" role="menu" hidden>${gUser?'<button type="button" role="menuitem" data-setup-action="account">Profile &amp; preferences</button><button type="button" role="menuitem" data-setup-action="switch-account">Switch Google account</button><button type="button" role="menuitem" class="is-danger" data-setup-action="signout">Sign out</button>':'<button type="button" role="menuitem" data-setup-action="signin-page">Sign in with Google</button><button type="button" role="menuitem" data-setup-action="signup">Create account</button><button type="button" role="menuitem" data-nav="help">Help &amp; guide</button>'}</div></div></div>`;
  $('collapseNav').onclick=()=>{navCollapsed=!navCollapsed;document.querySelector('.app').classList.toggle('nav-collapsed',navCollapsed);renderStudioNav();};
}
const suggestions=[
  ['globe','Website brief',0],['layers','Video campaign',1],['phone','Mobile app',2],
  ['chat','Client plugins','plugins'],['file','Freelance toolkit','freelance'],['folder','My briefs','saved'],['grid','Dashboard','dashboard']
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
    if(!state.saved.length)return '<div class="gallery-empty">No saved briefs yet. Save a project from its overview to see it here.</div>';
    return `<div class="studio-gallery-grid">${state.saved.slice(0,6).map((s,i)=>`<button type="button" class="gallery-card" data-open="${i}">${galleryArt(i,{cat:title(s.brief?.decision_gate?.project_type||'Project'),level:'Saved'})}<span class="gallery-card-copy"><strong>${esc(s.title)}</strong><small>Saved in this browser</small></span></button>`).join('')}</div>`;
  }
  if(galleryTab==='workflow')return `<div class="studio-gallery-grid">${[['Review a brief','studio','Source evidence and open questions'],['Plan next actions','tasks','Organize work by status'],['Browse examples','samples','Start from a reusable template']].map(([name,page,step],i)=>`<button type="button" class="gallery-card" data-nav="${page}">${galleryArt(i,{cat:'Workspace',level:'Start here'})}<span class="gallery-card-copy"><strong>${name}</strong><small>${step}</small></span></button>`).join('')}</div>`;
  return `<div class="studio-gallery-grid">${samples.map((s,i)=>`<button type="button" class="gallery-card" ${i===0?'data-action="preview"':`data-sample="${i}"`}>${galleryArt(i,{cat:s.cat||'Template',level:s.level||'Standard'})}<span class="gallery-card-copy"><strong>${esc(s.name)}</strong><small>${i===0?'Curated brief · Preview':esc(s.sub)}</small></span></button>`).join('')}</div>`;
}
function studioHome(){
  const isHome=state.page==='dashboard';
  const headingText=isHome?'Build your brief with BriefReady':'Turn client requests into clear project scope.';
  const homeSuggestions=[
    ['globe','Website brief',0],['layers','Video campaign',1],['phone','Mobile app',2],
    ['chat','Client tools','plugins'],['folder','My briefs','saved']
  ];
  return `<div class="studio-home">
    <button type="button" class="ws-home-mobile-menu" data-action="openMobileMenu" aria-label="Open navigation">${icon('menu',17)}</button>
    <section class="studio-center">
      <div class="workspace-kicker"><button class="emblem-button" id="animateEmblem" aria-label="Animate BriefReady logo"><img class="home-brand-mark" src="mark.svg" alt=""></button>${isHome?'':'<span class="br-track-kicker">BRIEFREADY STUDIO</span>'}</div>
      <h1 data-br-text-reveal="words">${headingText}</h1>
      ${isHome?'':'<p class="composer-intro">Bring conversations, documents, and ideas together. Build evidence-backed briefs and reliable project handoffs.</p>'}
      <div class="studio-prompt">
        <label class="composer-label" for="request"><span>New client request</span><small>Enter to send · Shift + Enter for a new line</small></label>
        <textarea id="request" maxlength="20000" aria-label="Original client request" placeholder="${isHome?'What would you like to scope today?':'What client request would you like to scope?'}">${esc(state.text)}</textarea>
        <div id="contextWrap" class="prompt-context" ${contextOpen?'':'hidden'}><label for="context">Project context</label><input id="context" maxlength="1000" value="${esc(state.context)}" placeholder="Add optional background or constraints"></div>
        <div class="files" id="files"></div><div id="fileError" class="form-error" role="alert"></div>
        <div class="prompt-tools">
          <div class="attach-wrap" id="drop"><button class="prompt-circle" id="attach" aria-label="Add attachment or context" title="Add attachment or context" aria-expanded="false">${icon('plus',18)}</button>
            <div class="attach-menu" id="attachMenu" hidden><button id="uploadFile">${studioIcon('attach',16)} Attach files</button><small>Documents, images, audio or WebM</small><button id="addContext">${icon('file',16)} Project context</button></div>
            <input id="fileInput" type="file" multiple hidden accept=".pdf,.docx,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp,.mp3,.wav,.m4a,.ogg,.webm">
          </div>
          <div class="prompt-actions">
            <button class="surprise" id="surprise">${studioIcon('spark',16)} <span>Surprise me</span></button>
            <button class="prompt-circle" id="voice" title="Voice input" aria-label="Voice input" aria-pressed="false">${studioIcon('mic',17)}</button>
            <button class="prompt-circle send" id="analyse" aria-label="Send brief" title="Send brief">${studioIcon('up',19)}</button>
          </div>
        </div>
      </div>
      <div id="analysisError" class="prompt-error" role="alert"></div>
      <div class="suggestion-strip"><div class="suggestion-scroll" id="suggestionScroll">${(isHome?homeSuggestions:suggestions).map(([ic,label,target])=>`<button type="button" class="suggestion" data-suggestion="${target}">${icon(ic,15)} ${label}</button>`).join('')}</div></div>
    </section>
    ${isHome?'':`<section class="workspace-shortcuts" aria-label="Workspace shortcuts">
      <button data-nav="${state.brief?'overview':'samples'}"><span>${icon('scan',20)}</span><div><strong>${state.brief?'Open active brief':'Sample gallery'}</strong><small>${state.brief?active(state.brief.confirmed_items).length+' requirement(s) ready':'Load real project templates'}</small></div>${icon('arrow',16)}</button>
      <button data-nav="plugins"><span>${icon('chat',20)}</span><div><strong>Client plugins</strong><small>3-format drafts & reply matcher</small></div>${icon('arrow',16)}</button>
      <button data-nav="freelance"><span>${icon('file',20)}</span><div><strong>Freelance toolkit</strong><small>Prompts, proposals & checks</small></div>${icon('arrow',16)}</button>
    </section>`}
    <section class="studio-gallery">
      <div class="gallery-heading"><div><span>LIBRARY</span><h2>${isHome?'Your briefs & templates':'Explore your workspace'}</h2></div></div>
      <div class="gallery-toolbar"><div class="gallery-tabs" aria-label="Brief gallery">${[['samples','Sample briefs'],['saved','My briefs'],['workflow','Workflow']].map(([id,label])=>`<button class="${galleryTab===id?'selected':''}" data-gallery="${id}" aria-pressed="${galleryTab===id}">${label}</button>`).join('')}</div>
      <button class="browse-all" data-action="browseGallery">Browse all ${icon('arrow',16)}</button></div>
      <div id="galleryBody">${galleryBody()}</div>
    </section>
  </div>`;
}
function bindStudioComposer(){
  $('animateEmblem').onclick=()=>{const el=$('animateEmblem');el.classList.remove('animate');void el.offsetWidth;el.classList.add('animate');};
  $('animateEmblem').onanimationend=()=>$('animateEmblem').classList.remove('animate');
  const fitPrompt=()=>{const el=$('request');if(!el)return;el.style.height='auto';el.style.height=Math.min(320,Math.max(104,el.scrollHeight))+'px';};
  $('request').oninput=e=>{state.text=e.target.value;fitPrompt();updateAnalyse();};
  $('request').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!($('analyse').disabled))submitBriefToStudio();}};
  $('request').addEventListener('briefread:resize',fitPrompt);
  fitPrompt();
  $('context').oninput=e=>state.context=e.target.value;
  $('attach').onclick=()=>{const menu=$('attachMenu');menu.hidden=!menu.hidden;$('attach').setAttribute('aria-expanded',String(!menu.hidden));};
  const closeAttach=()=>{$('attachMenu').hidden=true;$('attach').setAttribute('aria-expanded','false');};
  $('uploadFile').onclick=()=>{closeAttach();$('fileInput').click();};
  $('addContext').onclick=()=>{contextOpen=true;$('contextWrap').hidden=false;closeAttach();$('context').focus();};
  $('fileInput').onchange=e=>{addFiles(e.target.files);e.target.value='';};
  $('drop').ondragover=e=>e.preventDefault();
  $('drop').ondrop=e=>{e.preventDefault();addFiles(e.dataTransfer.files);};
  $('analyse').onclick=()=>submitBriefToStudio();
  $('surprise').onclick=()=>{const sample=samples[Math.floor(Math.random()*samples.length)];if(state.text.trim()&&!confirm('Replace the current request with an example?'))return;state.text=sample.text;$('request').value=state.text;fitPrompt();updateAnalyse();$('request').focus();};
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
      recognition.lang=(input.dataset.speechLang||(typeof navigator!=='undefined'&&navigator.language)||document.documentElement.lang||'en-IN');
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
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(button?.dataset.gallery){galleryTab=button.dataset.gallery;document.querySelectorAll('[data-gallery]').forEach(b=>{b.classList.toggle('selected',b.dataset.gallery===galleryTab);b.setAttribute('aria-pressed',String(b.dataset.gallery===galleryTab));});$('galleryBody').innerHTML=galleryBody();}
  if(button?.dataset.suggestion!==undefined){
    const target=button.dataset.suggestion;
    if(/^\d+$/.test(target)){if(state.text.trim()&&!confirm('Replace the current request with an example?'))return;state.text=samples[+target].text;$('request').value=state.text;$('request').dispatchEvent(new Event('briefread:resize'));updateAnalyse();$('request').focus();}
    else go(target);
  }
  if(button?.dataset.action==='browseGallery')go(galleryTab==='saved'?'saved':galleryTab==='workflow'?'help':'samples');
  if($('attachMenu')&&!event.target.closest('.attach-wrap')){$('attachMenu').hidden=true;$('attach').setAttribute('aria-expanded','false');}
});
