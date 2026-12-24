/* Layout and interaction details derived from the supplied reference frames. */
const price=document.querySelector('.price-card');
price.innerHTML='<div><em>Workspace access</em><h3>Plans and pricing have not been announced.</h3><p class="price-value">Stay tuned</p></div><div><h3>Start with a clear brief</h3><ul><li>Preserve the original client request</li><li>Review evidence beside each requirement</li><li>Resolve open decisions and questions</li><li>Organize tasks and prepare a handoff</li></ul></div><a class="price-link" href="sign-up.html">Create an account <b>↗</b></a>';
price.insertAdjacentHTML('beforebegin','<p class="price-note">Subscription terms and plan availability will be published here when confirmed.</p>');
document.querySelectorAll('.folder').forEach((el,i)=>{
 el.style.setProperty('--tab',[12,45,72][i%3]+'%');
 el.style.top=(i*34+12)+'px';el.style.height='52px';
});
document.querySelectorAll('.feature-card').forEach((card,i)=>{
 const inner=card.querySelector('.widget-inner');
 const headings=['Source evidence','Open decisions','Task board','Handoff outputs','Client message drafts','Voice and calendar'];
 inner.insertAdjacentHTML('afterbegin','<div class="widget-heading">'+headings[i]+'</div>');
 if(i===1)inner.innerHTML='<div class="widget-heading">Open decisions</div><div class="decision-sample"><b>Still to confirm</b><p>Launch date</p><p>Budget range</p><p>Primary audience</p></div>';
 if(i===2)inner.innerHTML='<div class="widget-heading">Task board</div><div class="kanban-mini">'+['To Do','In Progress','In Review','Done'].map(n=>'<div><b>'+n+'</b><i></i></div>').join('')+'</div><small>Backlog is also available.</small>';
 if(i===3)inner.querySelectorAll('.handoff-sample p').forEach((p,j)=>p.insertAdjacentHTML('beforeend',' <small>'+['Review','Review','Review','Review'][j]+'</small>'));
});
const icons=[
 '<circle cx="12" cy="40" r="10"/><circle cx="26" cy="40" r="10"/><circle cx="40" cy="40" r="10"/><circle cx="54" cy="40" r="10"/><circle cx="68" cy="40" r="10"/>',
 '<path d="M40 5v70M10 22l60 36M10 58l60-36" fill="none" stroke="currentColor" stroke-width="10"/>',
 '<path d="M5 65a35 35 0 0 1 70 0H60a20 20 0 0 0-40 0z"/>',
 '<circle cx="24" cy="40" r="19"/><circle cx="56" cy="40" r="19"/><circle cx="24" cy="40" r="8" fill="#a5d2e8"/><circle cx="56" cy="40" r="8" fill="#a5d2e8"/>',
 '<rect x="4" y="36" width="72" height="8" rx="4"/><circle cx="48" cy="40" r="13"/>',
 '<rect x="3" y="19" width="74" height="42" rx="21"/><circle cx="25" cy="40" r="10" fill="#a5d2e8"/><circle cx="55" cy="40" r="10" fill="#a5d2e8"/>',
 '<circle cx="40" cy="22" r="15"/><path d="M8 74c0-38 64-38 64 0z"/>',
 '<circle cx="40" cy="40" r="34"/><path d="M40 12v28l21 13" fill="none" stroke="#a5d2e8" stroke-width="5"/>',
 Array.from({length:10},(_,i)=>'<rect x="'+(i*8+1)+'" y="'+(18+(i%3)*8)+'" width="5" height="45"/>').join(''),
 Array.from({length:7},(_,i)=>'<rect x="'+(i*11+4)+'" y="'+(40-(7-Math.abs(i-3)*1.6)*4)+'" width="6" height="'+((7-Math.abs(i-3)*1.6)*8)+'" rx="3"/>').join(''),
 '<path d="M4 61a22 22 0 0 1 36-18 22 22 0 0 1 36 18H60a10 10 0 0 0-20 0 10 10 0 0 0-20 0z"/>',
 '<path d="M5 70V50h17v20zm25 0V33h17v37zm25 0V9h17v61z"/>',
 Array.from({length:7},(_,i)=>'<path d="M40 40 31 5Q58 3 40 40" transform="rotate('+i*360/7+' 40 40)"/>').join(''),
 '<path d="M40 40C18 0-5 16 5 43s26 30 35-3C62 0 85 16 75 43S49 73 40 40" fill="none" stroke="currentColor" stroke-width="9"/>',
 Array.from({length:10},(_,i)=>'<path d="M40 40 34 4 46 4z" transform="rotate('+i*36+' 40 40)"/>').join(''),
 '<path d="M4 30V4h26l-9 9 13 13-8 8-13-13zm72 20v26H50l9-9-13-13 8-8 13 13z"/>',
 '<path d="M4 10l36 24 36-24v60L40 46 4 70z"/>',
 '<path d="M3 70V41a12 12 0 0 1 24 0v29h-8V41a4 4 0 0 0-8 0v29zm25 0V31a12 12 0 0 1 24 0v39h-8V31a4 4 0 0 0-8 0v39zm25 0V41a12 12 0 0 1 24 0v29h-8V41a4 4 0 0 0-8 0v29z"/>'
];
document.querySelectorAll('.stage-card').forEach((el,i)=>{
 const svg=el.querySelector('svg');svg.innerHTML=icons[i];svg.style.setProperty('--n',i);
 const descriptions=['Paste or upload a client request.','Keep the original wording available.','Start a project brief from the request.','Review the intake before analysis.','Link requirements to source quotes.','Track what is confirmed or pending.','Keep unresolved scope decisions visible.','Draft questions about missing details.','Organize work on a project task board.','Move work through five task statuses.','Filter tasks by project and priority.','Review the next actionable step.','Prepare a prompt from reviewed scope.','Create a client questionnaire.','Generate an AI README for handoff.','Export reviewed project files as ZIP.'];
 el.querySelector('h4').insertAdjacentHTML('afterend','<p>'+descriptions[i]+'</p>');
});
const quotes=document.querySelector('#quotes');
let quoteIndex=0;
const highlights=[['Evidence stays close to the brief','Review each requirement beside its original source.'],['Decisions remain visible','Keep open questions alongside the scope.'],['Review before handoff','Approve edits before preparing the handoff.'],['Keep client context together','Organize the request and its decisions.'],['One workspace for your scope','Return to saved briefs when you need them.']];
quotes.insertAdjacentHTML('afterend','<div class="carousel-controls"><button id="quotePrev" aria-label="Previous highlight">←</button><span id="quoteCount">01 / 05</span><button id="quoteNext" aria-label="Next highlight">→</button></div>');
function selectQuote(n){quoteIndex=(n+5)%5;quotes.querySelectorAll('.quote').forEach((el,i)=>el.classList.toggle('selected',i===quoteIndex));document.querySelector('#quoteCount').textContent=String(quoteIndex+1).padStart(2,'0')+' / 05';}
quotes.innerHTML=highlights.map(([t,d])=>'<article class="quote"><div><small>Workflow highlight</small><h3>'+t+'</h3><p>'+d+'</p></div><span>BriefReady</span></article>').join('');
document.querySelector('#quotePrev').onclick=()=>selectQuote(quoteIndex-1);
document.querySelector('#quoteNext').onclick=()=>selectQuote(quoteIndex+1);selectQuote(0);
document.querySelector('.showcase').insertAdjacentHTML('beforeend','<div class="demo-toast">Illustrative workspace view<br><small>Example content · review your own project details</small></div>');
document.querySelector('.demo-cta').insertAdjacentHTML('beforeend',' <a class="pill" href="workspace.html#dashboard">Open workspace ↗</a>');
if(!reduced){
 gsap.utils.toArray('.feature-card').forEach((card,i)=>{
  if(i<5)gsap.to(card,{scale:.97,transformOrigin:'top center',scrollTrigger:{trigger:card.nextElementSibling,start:'top 90px',end:'top 20px',scrub:true}});
 });
 gsap.utils.toArray('.stage-card svg').forEach(el=>gsap.fromTo(el,{scale:.8,rotation:-8},{scale:1,rotation:0,duration:.8,scrollTrigger:{trigger:el,start:'top 95%'}}));
}

// Feature cards expose their descriptions on click and animate on pointer entry.
document.querySelectorAll('.stage-card').forEach((card,i)=>{
 const title=card.querySelector('h4').textContent,svg=card.querySelector('svg');
 const button=document.createElement('button');
 button.type='button';button.className='stage-toggle';button.textContent='Explore';
 button.setAttribute('aria-label','Explore '+title);button.setAttribute('aria-expanded','false');
 const detail=document.createElement('p');detail.className='stage-detail';detail.hidden=true;
 detail.textContent=card.querySelector('p').textContent+' Open Brief Studio to review related scope and handoff details.';
 button.onclick=()=>{const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));detail.hidden=!open;button.textContent=open?'Close':'Explore';};
 card.append(detail,button);
 if(!reduced && i>=4){
  card.addEventListener('pointerenter',()=>gsap.to(svg,{rotation:i%2?35:-35,scale:1.12,duration:.4,ease:'back.out(1.6)',overwrite:true}));
  card.addEventListener('pointerleave',()=>gsap.to(svg,{rotation:0,scale:1,duration:.45,ease:'power2.out',overwrite:true}));
 }
});
const originalSelectQuote=selectQuote;
selectQuote=function(n){
 originalSelectQuote(n);
 const selected=quotes.querySelector('.selected');
 if(selected)quotes.scrollTo({left:selected.offsetLeft-quotes.offsetLeft-(quotes.clientWidth-selected.clientWidth)/2,behavior:reduced?'auto':'smooth'});
};
if(!reduced){
 const ctx=gsap.context(()=>{
  gsap.from('.hero-copy h1,.hero-copy p',{y:24,opacity:0,duration:.7,stagger:.12,delay:1.4,ease:'power3.out'});
  gsap.utils.toArray('.center-title,.folder-layout>div:first-child,.clock-split').forEach(el=>{
   gsap.from(el,{y:30,opacity:0,duration:.7,scrollTrigger:{trigger:el,start:'top 92%',once:true}});
  });
  gsap.to('.converge-ring svg',{rotation:180,scale:.7,scrollTrigger:{trigger:'.converge',start:'top 80%',end:'bottom 20%',scrub:1}});

 });
 window.addEventListener('pagehide',()=>ctx.revert(),{once:true});
}
const featureDetails=[
 ['Original request text','Evidence-linked requirements','Human review before confirmation'],
 ['Open decisions','Client questions','Review missing scope details'],
 ['Project task board','Five task statuses','Project and priority filters'],
 ['Prompt and questionnaire','AI README','Code / ZIP handoff']
];
document.querySelectorAll('.stage-card').forEach((card,i)=>{
 const summary=card.querySelector('p');
 if(summary){
  const words=summary.textContent.split(' ');
  summary.replaceChildren(...words.map((word,j)=>{
   const span=document.createElement('span');span.className='word-step';
   span.style.setProperty('--step',j);span.textContent=word+(j<words.length-1?' ':'');return span;
  }));
 }
 const detail=card.querySelector('.stage-detail');
 if(detail&&i<4){
  detail.textContent=featureDetails[i].join(' · ');
 }
});

