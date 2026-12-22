/* Browser-local welcome and workspace preferences. No online identity service. */
const setupPages=new Set(['onboarding','signin','signup','account']);
const setupRoles=['Freelancer','Agency','Product team','Student','Other'];
const setupServices=[['website','Websites'],['video','Video'],['software','Software'],['design','Design'],['other','Other projects']];
let setupDraft=null,setupStep='welcome';
let demoSetup=false;
let demoWorkspace=null;
function newLocalSetup(){return {name:'',niche:'',role:'Freelancer',services:['website'],destination:'new',reduceMotion:false};}
function localSetup(){
  const stored=readLocal('briefread.studio.setup',{});
  const name=readLocal('briefread.studio.profile','');
  return {name:typeof name==='string'?name:'',niche:typeof stored.niche==='string'?stored.niche:'',role:setupRoles.includes(stored.role)?stored.role:'Freelancer',
    services:Array.isArray(stored.services)?stored.services.filter(x=>setupServices.some(([id])=>id===x)):['website'],
    destination:stored.destination==='freelance'?'freelance':'new',reduceMotion:Boolean(stored.reduceMotion)};
}
function activeLocalProfileName(){
  const name=readLocal('briefread.studio.profile','');
  return typeof name==='string'&&readLocal('briefread.studio.profile.active',true)?name:'';
}
function applyWorkspacePreferences(){
  const prefs=localSetup();
  document.body.classList.toggle('reduce-motion',prefs.reduceMotion);
  if(prefs.services.length&&typeof freelanceState!=='undefined'&&!freelanceState.prompt)freelanceState.type=prefs.services[0];
}
function beginSetup(mode='onboarding'){
  if(mode==='onboarding'&&activeLocalProfileName()){enterWorkspace();return;}
  setupDraft=localSetup();
  if(mode==='signup')setupDraft=newLocalSetup();
  setupStep=mode==='onboarding'?'welcome':'profile';
  go(mode);
}
function setupExit(){go(embeddedPreview?'new':'welcome');}
function setupForm(account=false){
  const d=setupDraft||localSetup();
  const profile=`<label class="field">Display name<input name="name" data-setup-field="name" maxlength="48" required autocomplete="nickname" value="${esc(d.name)}" placeholder="Your name"></label>
    <label class="field">Your niche<input data-setup-field="niche" maxlength="80" value="${esc(d.niche||'')}" placeholder="e.g. Web design, video editing"></label>
    <label class="field">Your role<select data-setup-field="role">${setupRoles.map(role=>`<option ${role===d.role?'selected':''}>${role}</option>`).join('')}</select></label>`;
  const preferences=`<fieldset class="setup-fieldset"><legend>Project types</legend><p>Select the work you usually handle.</p>
    <div class="setup-options">${setupServices.map(([id,label])=>`<label><input type="checkbox" data-setup-service="${id}" ${d.services.includes(id)?'checked':''}> ${label}</label>`).join('')}</div></fieldset>
    <label class="field">Default workspace<select data-setup-field="destination"><option value="new" ${d.destination==='new'?'selected':''}>New brief</option><option value="freelance" ${d.destination==='freelance'?'selected':''}>Freelance workspace</option></select></label>
    <label class="setup-check"><input type="checkbox" data-setup-field="reduceMotion" ${d.reduceMotion?'checked':''}> Reduce interface motion</label>`;
  if(account)return profile+preferences;
  return setupStep==='profile'?profile:preferences;
}
function entryScreen(page){
  if(!setupDraft){
    setupDraft=page==='signup'?newLocalSetup():localSetup();
    if(page==='signup')setupStep='profile';
    if(page==='onboarding')setupStep='welcome';
  }
  if(page==='signup'&&setupStep==='welcome')setupStep='profile';
  const saved=localSetup(),active=activeLocalProfileName();
  let body='';
  if(page==='signin'||page==='signup'){
    body=`<span class="entry-eyebrow">BRIEFREAD WORKSPACE</span><h1>Welcome to BriefRead</h1>
      <p>Continue to your project workspace or explore the guided demo.</p>
      <button class="google-entry-button" data-setup-action="google-info"><span class="google-letter" aria-hidden="true">G</span> Continue with Google</button>
      <p class="entry-note" id="googleStatus" role="status" hidden>Google sign-in is unavailable in this demo.</p>
      <button class="entry-text-action" data-setup-action="demo">Log in with demo</button>
      <div class="entry-switch">New to BriefRead? <button data-setup-action="google-info">Sign up with Google</button></div>`;
  }else if(page==='account'){
    body=`<span class="entry-eyebrow">WORKSPACE SETUP</span><h1>Profile & preferences</h1><p>Update the settings stored in this browser.</p>
      <form id="setupForm" class="entry-form">${setupForm(true)}<button class="landing-primary entry-wide" type="submit">Save preferences</button></form>
      ${active?'<button class="entry-text-action" data-setup-action="signout">Sign out of local profile</button>':''}`;
  }else if(setupStep==='welcome'){
    body=`<span class="entry-eyebrow">WELCOME TO BRIEFREAD</span><h1>Set up your workspace</h1>
      <p>Choose a local profile and work preferences for your brief and freelance tools.</p>
      <div class="entry-benefits"><span>${icon('file',18)} Client briefs</span><span>${icon('code',18)} Agent prompts</span><span>${icon('check',18)} Delivery checks</span></div>
      <button class="landing-primary entry-wide" data-setup-action="next">Begin setup ${icon('arrow',17)}</button>
      <button class="entry-text-action" data-setup-action="guest">Continue as guest</button>
      <div class="entry-switch">Have a local profile? <button data-setup-action="signin-page">Sign in</button></div>`;
  }else{
    const step=setupStep==='profile'?1:2;
    body=`<span class="entry-eyebrow">SETUP · STEP ${step} OF 2</span><div class="entry-progress"><i style="width:${step*50}%"></i></div>
      <h1>${step===1?'Create your local profile':'Choose your workspace'}</h1>
      <p>${step===1?'Add a display name and role for this browser.':'Choose your project types and starting workspace.'}</p>
      ${step===1&&saved.name&&!demoSetup?'<div class="entry-note">This browser already has a local profile. Finishing setup will replace its profile preferences.</div>':''}
      <form id="setupForm" class="entry-form">${setupForm()}<button class="landing-primary entry-wide" type="submit">${step===1?'Continue':'Finish setup'}</button></form>
      <button class="entry-text-action" data-setup-action="back-step">Back</button>
      <div class="entry-switch">Have a local profile? <button data-setup-action="signin-page">Sign in</button></div>`;
  }
  return `<div class="entry-page"><header class="entry-header"><button class="entry-back" data-setup-action="exit">← Back</button>
    <div class="landing-brand"><span class="landing-mark"><img src="mark.svg" alt=""></span><span>BriefRead <b>Studio</b></span></div></header>
    <main class="entry-main"><aside class="entry-story"><div class="landing-badge"><i></i> Workspace setup</div>
      <h2>From client request to <span>reviewed handoff.</span></h2>
      <p>Prepare source-linked briefs, project prompts and delivery checks in one workspace.</p>
      <div class="entry-story-art" aria-hidden="true"><span>${icon('file',23)} Client request</span><span>${icon('scan',23)} Reviewed scope</span><span>${icon('layers',23)} Project handoff</span></div>
    </aside><section class="entry-card">${body}
      <p class="entry-disclosure">${page==='signin'||page==='signup'?'Google sign-in is unavailable. The demo opens a temporary workspace.':'Demo preferences apply to this session.'}</p>
    </section></main></div>`;
}
function saveSetup(){
  if(!setupDraft?.name.trim()){toast('Enter a display name.');return false;}
  if(demoSetup){document.body.classList.toggle('reduce-motion',setupDraft.reduceMotion);if(setupDraft.services.length)freelanceState.type=setupDraft.services[0];return true;}
  if(state.page!=='account'&&localSetup().name&&!confirm('Replace the existing local profile preferences in this browser?'))return false;
  const d={...setupDraft,name:setupDraft.name.trim()};
  try{
    writeLocal('briefread.studio.profile',d.name);writeLocal('briefread.studio.profile.active',true);
    writeLocal('briefread.studio.setup',{niche:d.niche,role:d.role,services:d.services,destination:d.destination,reduceMotion:d.reduceMotion});
  }catch{toast('Browser storage is unavailable.');return false;}
  applyWorkspacePreferences();return true;
}
function enterWorkspace(){const prefs=localSetup();setupDraft=null;go(prefs.destination);}
document.addEventListener('input',event=>{
  const el=event.target;if(!setupDraft)return;
  if(el.dataset.setupField)setupDraft[el.dataset.setupField]=el.type==='checkbox'?el.checked:el.value;
  if(el.dataset.setupService){
    const id=el.dataset.setupService;
    setupDraft.services=el.checked?[...new Set([...setupDraft.services,id])]:setupDraft.services.filter(x=>x!==id);
  }
});
document.addEventListener('submit',event=>{
  if(event.target.id!=='setupForm')return;
  event.preventDefault();
  if(state.page!=='account'&&setupStep==='profile'){
    if(!setupDraft.name.trim()){toast('Enter a display name.');return;}
    setupStep='preferences';render();return;
  }
  if(saveSetup()){
    if(demoSetup){const destination=setupDraft.destination;demoWorkspace={...setupDraft};demoSetup=false;setupDraft=null;go(destination);toast('Demo workspace ready.');return;}
    toast('Workspace preferences saved.');
    if(state.page==='account'){render();return;}
    enterWorkspace();
  }
});
document.addEventListener('click',event=>{
  const action=event.target.closest('[data-setup-action]')?.dataset.setupAction;if(!action)return;
  if(action==='google-info'){$('googleStatus').hidden=false;return;}
  if(action==='demo'){demoSetup=true;setupDraft=newLocalSetup();setupStep='welcome';go('onboarding');return;}
  if(action==='start'){beginSetup('onboarding');return;}
  if(action==='signup'){beginSetup('signup');return;}
  if(action==='signin-page'){setupDraft=null;go('signin');return;}
  if(action==='account'){setupDraft=localSetup();go('account');return;}
  if(action==='exit'){demoSetup=false;setupDraft=null;setupExit();return;}
  if(action==='guest'){setupDraft=null;go(embeddedPreview?'new':'new');return;}
  if(action==='next'){setupStep='profile';render();return;}
  if(action==='back-step'){setupStep=setupStep==='preferences'?'profile':'welcome';if(state.page==='signup'&&setupStep==='welcome')go('onboarding');else render();return;}
  if(action==='signin'){
    if(!localSetup().name)return;
    try{writeLocal('briefread.studio.profile.active',true);}catch{toast('Browser storage is unavailable.');return;}
    applyWorkspacePreferences();enterWorkspace();return;
  }
  if(action==='signout'){
    try{writeLocal('briefread.studio.profile.active',false);}catch{toast('Browser storage is unavailable.');return;}
    setupDraft=null;setupExit();toast('Local profile signed out.');return;
  }
});
