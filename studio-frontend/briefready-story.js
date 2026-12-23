/* BriefReady's public product story and geometric artwork. */
const briefStoryFeatures=[
  {label:'Evidence',title:'Trace every requirement to its source.',text:'Review the original wording alongside each requirement. Approve, reject or edit the interpretation before using it in your scope.',steps:['Client request','Verbatim quote','Human review'],page:'dashboard'},
  {label:'Decisions',title:'Keep open decisions visible.',text:'Identify missing details and prepare focused questions. Unstated budgets, dates and revision limits remain To be confirmed.',steps:['Missing detail','Client question','Your decision'],page:'dashboard'},
  {label:'Studio',title:'Work through the brief in one place.',text:'Use the split workspace to review the preview, discuss a line, and edit the handoff with the AI chat beside you.',steps:['Preview','Discuss','Edit'],page:'studio'},
  {label:'Chat',title:'Discuss a line with your assistant.',text:'Ask questions about the active brief and review suggested edits before applying them.',steps:['Select a line','Ask a question','Review reply'],page:'studio'},
  {label:'Library',title:'Return to your saved briefs.',text:'Find saved briefs in your library and open, rename, duplicate or export them.',steps:['Save a brief','Find in library','Open again'],page:'saved'},
  {label:'Handoff',title:'Prepare a handoff you can review.',text:'Open the prompt, questionnaire, AI README and code package from the Studio workspace. Review each artifact before exporting.',steps:['Reviewed scope','Handoff files','Export'],page:'dashboard'}
];
function storyArt(){
  const colors=['#c4ed35','#a7bea8','#afe0f3','#fa895f','#f3bb71','#eaeae8'];
  const shapes=['<path d="M1 1h98v98H1z"/>','<circle cx="50" cy="50" r="49"/>',
    '<path d="M1 99 99 1v98z"/>','<path d="M1 1h98v34a64 64 0 0 1-64 64H1z"/>',
    '<path d="m50 1 49 49-49 49L1 50z"/>','<path d="M1 99 65 1h34L35 99z"/>',''];
  const tiles=[
    [2,0],[5,6],[1,1],[0,0],[2,0],[1,0],[0,0],[3,4],[5,6],[0,0],[1,2],
    [1,0],[0,1],[3,5],[3,0],[2,0],[3,1],[2,0],[1,3],[4,2],[0,0],[0,0],
    [4,2],[0,0],[4,0],[1,0],[3,0],[1,3],[0,0],[2,0],[1,3],[5,6],[3,2]
  ];
  return `<svg class="story-art" viewBox="0 0 1100 300" aria-hidden="true">
    ${tiles.map(([color,shape],n)=>{
      const x=n%11,y=Math.floor(n/11);
      const dx=(5-x)*52,dy=(1-y)*45;
      return `<g transform="translate(${x*100} ${y*100})"><g class="story-tile" style="--tile:${n};--from-x:${dx}px;--from-y:${dy}px" fill="${colors[color]}">${shapes[shape]}</g></g>`;
    }).join('')}
    <g class="story-art-mark" transform="translate(500 100)"><circle cx="50" cy="50" r="49" fill="#fa895f"/><path d="M50 50c-9-14-16-21-26-21a21 21 0 0 0 0 42c10 0 17-7 26-21s16-21 26-21a21 21 0 0 1 0 42c-10 0-17-7-26-21" fill="none" stroke="#101110" stroke-width="6" stroke-linecap="round"/></g>
  </svg>`;
}
function storyFeaturePanel(i){
  const f=briefStoryFeatures[i]||briefStoryFeatures[0];
  const destination=f.page==='studio'&&!state.brief?'dashboard':f.page;
  return `<div class="story-feature-copy"><span class="story-index">0${i+1} / 0${briefStoryFeatures.length}</span><h3>${f.title}</h3><p>${f.text}</p><button class="story-button story-dark" data-xnav="${destination}">Open ${destination==='studio'?'Studio':destination==='saved'?'library':'New brief'} ${icon('arrow',16)}</button></div>
    <div class="story-feature-diagram" aria-label="Workflow steps">${f.steps.map((s,n)=>`<div><span>0${n+1}</span><strong>${s}</strong></div>`).join('')}</div>`;
}
function renderBriefReadyStory(){
  return `<div class="landing-page br-story">
    <div class="story-intro" aria-hidden="true"><div class="story-intro-grid">${Array.from({length:15},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div><span>BriefReady</span></div>
    <div class="story-progress" aria-hidden="true"></div>
    <header class="story-header">
      <button class="story-brand" data-story-scroll="storyTop" aria-label="BriefReady home"><svg viewBox="0 0 40 30" aria-hidden="true"><path d="M20 15c-3.4-5.2-6-8-10-8a8 8 0 0 0 0 16c4 0 6.6-2.8 10-8s6-8 10-8a8 8 0 0 1 0 16c-4 0-6.6-2.8-10-8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg><span>BriefReady</span></button>
      <nav class="story-nav" id="storyNav" aria-label="Product navigation">
        <button data-story-scroll="storyWhy">Why BriefReady</button><button data-story-scroll="storyFeatures">Features</button><button data-story-scroll="storyWorkflow">Workflow</button><button data-story-scroll="storyPricing">Pricing</button><button data-story-scroll="storyFaq">FAQ</button>
      </nav>
      <div class="story-header-actions"><button class="story-button story-outline" data-setup-action="signin-page">Log in</button><button class="story-button story-dark" data-setup-action="signup">Sign up ${icon('arrow',16)}</button><button class="story-menu" data-story-menu aria-label="Toggle navigation" aria-expanded="false">${icon('menu',20)}</button></div>
    </header>
    <main class="story-main" id="storyTop">
      <section class="story-hero">
        <div class="story-hero-head"><h1>One workspace for<br>your <span class="story-rotating-word" data-story-word>briefs.</span></h1><p>Turn client conversations into evidence-linked scope, clear decisions and a handoff you can review.</p></div>
        <div class="story-art-frame"><div class="story-art-labels"><span>Evidence</span><span>Decisions</span></div>${storyArt()}<div class="story-art-labels bottom"><span>Handoff</span><span>Review</span></div></div>
        <div class="story-hero-foot"><button class="story-button story-outline" data-xnav="dashboard">Explore workspace ${icon('arrow',16)}</button><button class="story-button story-dark" data-xnav="new">Start a brief ${icon('arrow',16)}</button></div>
      </section>
      <section class="story-section story-why" id="storyWhy">
        <span class="story-kicker">01 / Why BriefReady</span>
        <div class="story-why-grid"><h2>Less time piecing together a scope.</h2><div><p>Client requests arrive as messages, documents and conversations. Keep the source, requirements and open questions together as you review them.</p><div class="story-pills"><span>Source quotes</span><span>Open decisions</span><span>Review controls</span><span>Project handoff</span></div></div></div>
      </section>
      <section class="story-section" id="storyFeatures">
        <div class="story-feature-sticky">
        <span class="story-kicker">02 / Features</span><h2>Everything around the brief.</h2>
        <div class="story-feature-tabs" role="group" aria-label="Explore features">${briefStoryFeatures.map((f,i)=>`<button data-story-feature="${i}" aria-pressed="${i===0}">${f.label}</button>`).join('')}</div>
        <div class="story-feature-panel" id="storyFeaturePanel">${storyFeaturePanel(0)}</div>
        </div>
      </section>
      <section class="story-section story-workflow" id="storyWorkflow">
        <span class="story-kicker">03 / Workflow</span><h2>From request to review.</h2>
        <div class="story-steps">${[['Capture','Paste the client request or attach source material.'],['Review','Check the verbatim quotes and edit each interpretation.'],['Decide','Resolve open questions with the client.'],['Export','Prepare the reviewed brief and handoff files.']].map(([t,d],i)=>`<article><span>0${i+1}</span><h3>${t}</h3><p>${d}</p></article>`).join('')}</div>
      </section>
      <section class="story-section story-tour" id="storyTour">
        <span class="story-kicker">04 / Product tour</span><h2>See the workflow in action.</h2>
        <div class="story-tour-tabs"><button class="story-button story-outline" data-demo-vid="0">Overview tour</button><button class="story-button story-outline" data-demo-vid="1">Workflow tour</button></div>
        <video id="landingHeroVideo" controls playsinline preload="metadata" poster="media/briefread-overview.png" aria-label="BriefReady product tour">
          <source src="media/briefread-overview.mp4" type="video/mp4"><track kind="captions" src="media/briefread-overview.vtt" srclang="en" label="English">
        </video>
      </section>
      <section class="story-section story-examples" id="storyExamples">
        <span class="story-kicker">05 / Examples</span><h2>Explore a project brief.</h2>
        <div class="story-example-card"><div><span class="story-index" id="storyExampleIndex">01 / 04</span><h3 id="storyExampleTitle">E-commerce website</h3><p id="storyExampleText">Review a curated website request and see how source evidence becomes scope.</p></div>
        <div class="story-example-actions"><button class="story-button story-outline" data-story-example="-1" aria-label="Previous example">Previous</button><button class="story-button story-outline" data-story-example="1" aria-label="Next example">Next</button><button class="story-button story-dark" data-story-open-example>Open sample ${icon('arrow',16)}</button></div></div>
      </section>
      <section class="story-section story-pricing" id="storyPricing">
        <span class="story-kicker">06 / Pricing</span><h2>Plan details.</h2>
        <div class="story-plan"><div><h3>BriefReady Studio</h3><p>Pricing and subscription terms are To be confirmed.</p></div><button class="story-button story-dark" data-xnav="new">Start a brief ${icon('arrow',16)}</button></div>
      </section>
      <section class="story-section story-roadmap" id="storyRoadmap">
        <span class="story-kicker">07 / Product guide</span><h2>Explore the workspace.</h2>
        <div class="story-steps">${[['Capture','Start with a request or source file.','dashboard'],['Review','Inspect requirements and their source quotes.','dashboard'],['Workspace','Continue in the Studio when a brief is active.','studio'],['Library','Return to briefs saved in this browser.','saved']].map(([t,d,p],i)=>`<article><span>0${i+1}</span><h3>${t}</h3><p>${d}</p><button class="story-button story-outline" data-xnav="${p==='studio'&&!state.brief?'dashboard':p}">Explore</button></article>`).join('')}</div>
      </section>
      <section class="story-section story-faq" id="storyFaq"><span class="story-kicker">08 / FAQ</span><h2>Good questions.</h2>
        <details><summary>What happens when a detail is missing?</summary><p>Unstated details remain To be confirmed until you resolve them.</p></details>
        <details><summary>Can I review the source of a requirement?</summary><p>Yes. Confirmed requirements retain their verbatim source quote and can be approved, rejected or edited.</p></details>
        <details><summary>Can I export my brief?</summary><p>Use the Studio handoff tools to review and export the available artifacts.</p></details>
        <details><summary>How does voice input work?</summary><p>Use the microphone in a supported browser, review the transcription, then send it yourself.</p></details>
        <details><summary>Can I start without signing in?</summary><p>Yes. You can begin a brief in the workspace as a guest.</p></details>
      </section>
      <section class="story-cta"><span class="story-kicker">BriefReady Studio</span><h2>Ready to scope your next project?</h2><button class="story-button story-dark" data-xnav="new">Start a brief ${icon('arrow',16)}</button></section>
      <footer class="story-footer"><strong>BriefReady</strong><div><button data-story-scroll="storyPricing">Pricing</button><button data-story-scroll="storyRoadmap">Product guide</button><button data-policy-open="terms">Terms</button><button data-policy-open="privacy">Privacy</button><button data-story-scroll="storyTop">Back to top</button></div></footer>
      <dialog id="landingPolicyDialog" class="landing-policy-dialog"><div id="landingPolicyContent"></div><button data-close-landing-policy>Close</button></dialog>
    </main>
  </div>`;
}
document.addEventListener('click',event=>{
  const scroll=event.target.closest('[data-story-scroll]');
  if(scroll){
    document.getElementById(scroll.dataset.storyScroll)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    document.querySelector('.br-story')?.classList.remove('nav-open');
    document.querySelector('[data-story-menu]')?.setAttribute('aria-expanded','false');
  }
  const menu=event.target.closest('[data-story-menu]');
  if(menu)menu.setAttribute('aria-expanded',String(document.querySelector('.br-story').classList.toggle('nav-open')));
  const tab=event.target.closest('[data-story-feature]');
  if(tab){
    selectStoryFeature(Number(tab.dataset.storyFeature));
  }
});
function selectStoryFeature(index){
  const tabs=[...document.querySelectorAll('[data-story-feature]')];
  if(!tabs[index]||tabs[index].getAttribute('aria-pressed')==='true')return;
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)));
  document.getElementById('storyFeaturePanel').innerHTML=storyFeaturePanel(index);
}

const storyExamples=[
  ['E-commerce website','Review a curated online store request and its source evidence.'],
  ['Promotional video','Explore a sample campaign video request.'],
  ['Student hostel app','Review a sample mobile application request.'],
  ['SaaS brand identity','Explore a sample visual identity request.']
];
let storyExampleIndex=0;
let stopStoryEffects=()=>{};
function startStoryEffects(root,page){
  stopStoryEffects();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion');
  const controller=new AbortController();
  const signal=controller.signal;
  const word=page.querySelector('[data-story-word]');
  const words=['briefs.','decisions.','handoffs.','scope.','requests.','reviews.'];
  let index=0,wordTimer=0,swapTimer=0,frame=0;
  const tiles=[...page.querySelectorAll('.story-tile')];
  const paintWord=text=>word.replaceChildren(...Array.from(text,(char,i)=>{
    const span=document.createElement('span');span.textContent=char;
    span.style.setProperty('--char',String(i));return span;
  }));
  paintWord(words[0]);
  if(!reduce){
    wordTimer=setInterval(()=>{
      if(document.hidden||root.scrollTop>root.clientHeight)return;
      word.classList.add('word-out');
      tiles.forEach((tile,i)=>{
        if((i+index)%3===0)tile.animate(
          [{transform:'rotate(0) scale(1)'},{transform:'rotate(95deg) scale(.94)'},{transform:'rotate(90deg) scale(1)'}],
          {duration:650,easing:'ease-in-out'});
      });
      swapTimer=setTimeout(()=>{
        index=(index+1)%words.length;paintWord(words[index]);word.classList.remove('word-out');
      },260);
    },2400);
    tiles.forEach(tile=>tile.addEventListener('pointerenter',()=>{
      tile.animate([{transform:'rotate(0)'},{transform:'rotate(95deg)'},{transform:'rotate(90deg)'}],{duration:480,easing:'ease-out'});
    },{signal}));
  }
  const intro=page.querySelector('.story-intro');
  if(reduce||window.__briefreadyIntroSeen)intro?.remove();
  else window.__briefreadyIntroSeen=true;
  const sections=[...page.querySelectorAll('.story-section,.story-cta')];
  let observer;
  if(!reduce&&'IntersectionObserver' in window){
    observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          entry.target.classList.add('story-visible');
          observer.unobserve(entry.target);
        }
      });
    },{root,threshold:.1});
    sections.forEach(section=>{section.classList.add('story-reveal');observer.observe(section);});
  }
  const update=()=>{
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const range=root.scrollHeight-root.clientHeight;
      page.style.setProperty('--story-progress',range>0?String(root.scrollTop/range):'0');
      if(!reduce)page.style.setProperty('--story-drift',Math.min(root.scrollTop,600)*.12+'px');
      const feature=page.querySelector('#storyFeatures');
      if(!reduce&&matchMedia('(min-width: 801px)').matches&&feature){
        const bounds=feature.getBoundingClientRect(),top=root.getBoundingClientRect().top;
        const distance=bounds.height-root.clientHeight;
        if(distance>0&&bounds.top<=top+90&&bounds.bottom>top+root.clientHeight){
          const progress=Math.max(0,Math.min(.999,(top+90-bounds.top)/(distance+90)));
          selectStoryFeature(Math.floor(progress*briefStoryFeatures.length));
        }
      }
    });
  };
  root.addEventListener('scroll',update,{passive:true,signal});
  update();
  stopStoryEffects=()=>{
    controller.abort();observer?.disconnect();clearInterval(wordTimer);clearTimeout(swapTimer);
    cancelAnimationFrame(frame);stopStoryEffects=()=>{};
  };
}
document.addEventListener('click',event=>{
  const move=event.target.closest('[data-story-example]');
  if(move){
    storyExampleIndex=(storyExampleIndex+Number(move.dataset.storyExample)+storyExamples.length)%storyExamples.length;
    const [title,description]=storyExamples[storyExampleIndex];
    document.getElementById('storyExampleTitle').textContent=title;
    document.getElementById('storyExampleText').textContent=description;
    document.getElementById('storyExampleIndex').textContent='0'+(storyExampleIndex+1)+' / 0'+storyExamples.length;
  }
  if(event.target.closest('[data-story-open-example]')){
    if((state.text.trim()||state.files.length)&&!confirm('Replace the current request and attachments with this sample?'))return;
    state.text=samples[storyExampleIndex]?.text||'';
    state.files=[];
    state.context='';
    go('dashboard');
  }
});
