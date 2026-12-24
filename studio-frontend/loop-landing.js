/* BriefReady editorial experience. All artwork is drawn locally. */
const $=s=>document.querySelector(s);
const mark='<svg aria-hidden="true" viewBox="0 0 362 568" fill="currentColor"><path fill-rule="evenodd" d="M0 0H181A181 181 0 0 1 329 284A181 181 0 0 1 181 568H0V300H102V267H0ZM58 58V209H102V102H185A83 82 0 0 1 256 227A181 181 0 0 1 284 242A123 123 0 0 0 181 58ZM160 161V209H184A24 24 0 0 0 184 161ZM160 267V300H186A82 82 0 0 1 186 464H102V359H58V509H181A123 123 0 0 0 280 315C255 283 216 267 160 267ZM160 359V406H184A24 24 0 0 0 184 359Z"/></svg>';
document.querySelectorAll('[data-mark]').forEach(el=>el.innerHTML=mark);
$('#loaderMark').innerHTML=mark;
const palette=['#c8ee3f','#a5d2e8','#ffa068','#d4dcd4','#fff'];
const shapes=[
 '<circle cx="50" cy="50" r="50"/>',
 '<path d="M0 0h100v100z"/>',
 '<path d="M0 0h100a100 100 0 0 1-100 100z"/>',
 '<path d="M50 0l50 50-50 50L0 50z"/>',
 '<path d="M0 50a50 50 0 0 1 100 0v50H0z"/>',
 '<rect width="100" height="100"/>'
];
const tiles=[];
for(let i=0;i<33;i++){
 const el=document.createElement('div');el.className='tile';
 const color=palette[(i*7+Math.floor(i/11)*3)%5];
 el.innerHTML=i===16?'<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#ffa068"/><g transform="translate(36 24) scale(.4)"><g class="tile-mark">'+mark.replace(/<svg[^>]*>/,'').replace('</svg>','')+'</g></g></svg>':
 '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="'+palette[(i+2)%5]+'"/><g fill="'+color+'">'+shapes[(i*3+Math.floor(i/4))%shapes.length]+'</g></svg>';
 $('#mosaic').append(el);tiles.push(el);
 el.addEventListener('pointerenter',()=>{if(i===16)return;gsap.fromTo(el.querySelector('svg g'),{rotation:0,scale:.93},{rotation:90,scale:1,duration:.5,transformOrigin:'50% 50%',ease:'back.out(1.5)',overwrite:true});});
}
const words=['briefs','client requests','project scope','decisions','handoffs','projects'];
let wi=0;
function wordMarkup(w){return '<span class="word">'+[...w].map(c=>'<i>'+ (c===' '?'&nbsp;':c) +'</i>').join('')+'</span>'}
$('#cycleWord').innerHTML=wordMarkup(words[0]);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function cycle(){
 const old=$('#cycleWord .word i');
 gsap.to(document.querySelectorAll('#cycleWord .word i'),{yPercent:-115,opacity:0,filter:'blur(4px)',duration:.35,stagger:.012,onComplete(){
  wi=(wi+1)%words.length;$('#cycleWord').innerHTML=wordMarkup(words[wi]);
  gsap.fromTo('#cycleWord .word i',{yPercent:115,opacity:0,filter:'blur(4px)'},{yPercent:0,opacity:1,filter:'blur(0px)',duration:.48,stagger:.018,ease:'power3.out'});
  gsap.to(tiles.filter((_,i)=>i!==16&&(i+wi)%4===0).map(e=>e.querySelector('svg g')),{rotation:90*(wi%2?1:-1),transformOrigin:'50% 50%',duration:.65,ease:'power2.inOut',overwrite:true});
 }});
}
gsap.registerPlugin(ScrollTrigger);
if(!reduced){
 const lenis=new Lenis({lerp:.09,anchors:true});
 lenis.on('scroll',ScrollTrigger.update);
 gsap.ticker.add(t=>lenis.raf(t*1000));gsap.ticker.lagSmoothing(0);
 gsap.from(tiles,{scale:.4,opacity:0,duration:.6,stagger:{amount:.45,from:'center'},ease:'power2.out',delay:.45});
 setInterval(cycle,2400);
 gsap.to('.tile:not(:nth-child(17))',{y:18,scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}});
}else{$('#loader').hidden=true}
if(!reduced){
 const counter={n:0};gsap.to(counter,{n:100,duration:.45,ease:'power2.out',onUpdate(){ $('#percent').textContent=Math.round(counter.n)+' %'},onComplete(){gsap.to('#loader',{yPercent:-100,duration:.35,ease:'power4.inOut',onComplete(){$('#loader').hidden=true}})}});
}
const orbitColors=[0,2,1,3,0,2,1];
$('#orbit').innerHTML='<div class="orbit-core">'+mark+'</div><div class="orbit-ring">'+orbitColors.map((c,i)=>{
 const a=i*Math.PI*2/7;return '<span class="orbit-node" style="left:'+(50+47*Math.cos(a))+'%;top:'+(50+47*Math.sin(a))+'%;background:'+palette[c]+'">'+['▤','◆','◉','◷','▥','■','◌'][i]+'</span>';
}).join('')+'</div>';
if(!reduced)gsap.to('.orbit-ring',{rotation:360,duration:28,repeat:-1,ease:'none'});
$('#pills').innerHTML=["What did the client request?","Which requirements need a source check?","What remains unclear?","What must the client confirm?","Which tasks come next?","What belongs in the handoff?"].map(x=>'<span>'+x+'</span>').join('');
if(!reduced){
 gsap.from('#pills span',{opacity:0,scale:.96,duration:.35,stagger:.04,ease:'power1.out',scrollTrigger:{trigger:'.problem',start:'top 88%',once:true}});
 document.querySelectorAll('.reveal-words').forEach(el=>{el.innerHTML=el.textContent.split(' ').map(w=>'<span>'+w+' </span>').join('');gsap.from(el.children,{opacity:.2,stagger:.05,scrollTrigger:{trigger:el,start:'top 85%',end:'bottom 45%',scrub:true}})});
}
const demoNames=['Home','Brief Studio','Tasks','Projects','Clients','Documents'];
function demo(page=0){
 $('#demoNav').innerHTML=demoNames.map((n,i)=>'<button class="'+(i===page?'active':'')+'" data-demo="'+i+'">'+n+'</button>').join('');
 const panels=[
  ['Example workspace',[['Active brief','Client request ready for review'],['Open decisions','Review unresolved scope details'],['Next step','Check the source evidence']]],
  ['Brief Studio',[['Source evidence','Requirements linked to client wording'],['Decisions','Open scope questions for review'],['Handoff','Prepare outputs after approval']]],
  ['Tasks',[['To Do','Clarify launch date'],['In Progress','Review requirements'],['In Review','Confirm deliverables']]],
  ['Projects',[['Project brief','Draft · sample workspace'],['Review status','Needs human review'],['Updated','Example data']]],
  ['Clients',[['Client record','Linked to a project brief'],['Questions','Keep follow-ups with the scope'],['Sharing','Review before sending']]],
  ['Documents',[['Source request','Original wording stays available'],['Handoff files','Review exports before sharing'],['Storage','Depends on account setup']]]
 ];
 const [title,cards]=panels[page]||panels[0];
 $('#demoContent').innerHTML='<h3>'+title+'</h3><p class="demo-caption">Illustrative workspace view · sample content</p><div class="demo-grid">'+cards.map(([name,body])=>'<div class="mini"><strong>'+name+'</strong><p>'+body+'</p></div>').join('')+'</div>';
}
demo();
document.addEventListener('click',e=>{
 const d=e.target.closest('[data-demo]');if(d)demo(Number(d.dataset.demo));
});
const features=[
 ['Keep every requirement traceable','Review extracted scope beside the client’s original wording.',['Verbatim source quotes','Requirement review','Clear approval state','Human confirmation']],
 ['Surface decisions and questions','See what is still unclear before work moves ahead.',['Open scope decisions','Client questions','Missing details','Review before sharing']],
 ['Turn scope into a task plan','Organize work through the project’s delivery stages.',['To Do','In Progress','In Review','Done and Backlog']],
 ['Prepare a clear project handoff','Collect the reviewed details in useful export formats.',['Prompt','Questionnaire','AI README','Code / ZIP']],
 ['Draft client communications','Prepare messages that a person can review and send.',['Email draft','WhatsApp format','Instagram format','Telegram format']],
 ['Capture notes and schedule work','Use available browser tools and review each draft yourself.',['Voice input in supported browsers','Calendar event draft','Downloadable ICS file','Manual review before use']]
];
function widget(i){
 const bodies=[
 '<div class="evidence-sample"><b>Source quote</b><p>“The first release should work well on mobile.”</p><small>Requirement · Pending review</small></div><div class="evidence-sample"><b>Source quote</b><p>“The client will provide product photos.”</p><small>Dependency · Pending review</small></div>',
 '<div class="decision-sample"><b>Still to confirm</b><p>Launch date</p><p>Budget range</p><p>Primary audience</p></div>',
 '<div class="kanban-mini">'+['To Do','In Progress','In Review','Done'].map((n,j)=>'<div><b>'+n+'</b><i></i></div>').join('')+'</div><p class="widget-footnote">Backlog is available as a fifth status.</p>',
 '<div class="handoff-sample">'+['Prompt','Questionnaire','AI README','Code / ZIP'].map(n=>'<p><span>↗</span>'+n+'</p>').join('')+'</div>',
 '<div class="message-sample"><small>Draft · review before sending</small><p>Hello, here are the scope questions we still need to confirm.</p><span>Email · WhatsApp · Instagram · Telegram</span></div>',
 '<div class="calendar-sample"><b>Calendar draft</b><p>Review the date and time before adding it to your calendar.</p><span>Google Calendar · ICS download</span></div>'
 ];return bodies[i];
}
$('#featureDeck').innerHTML=features.map(([t,d,bul],i)=>'<article class="feature-card" style="--idx:'+i+'"><div><small>0'+(i+1)+' / 06</small><h3>'+t+'</h3><p>'+d+'</p><ul>'+bul.map(x=>'<li>'+x+'</li>').join('')+'</ul></div><div class="widget" style="background:'+palette[[1,0,2,3,2,1][i]]+'"><div class="widget-inner">'+widget(i)+'</div></div></article>').join('');
$('#folderStack').className='folder-stack';
$('#folderStack').innerHTML=Array.from({length:14},(_,i)=>'<div class="folder" style="top:'+(i*27)+'px;left:'+(10+(i%3)*5)+'%;background:'+palette[[0,1,3][i%3]]+'">Project</div>').join('');

const stages=[
 ['CAPTURE','Start from the client request',['Paste or upload a request','Keep original wording','Create a project brief','Review the intake']],
 ['REVIEW','Check scope against its source',['Linked evidence','Requirement status','Open decisions','Client questions']],
 ['PLAN','Make the next work visible',['Task board','Five task statuses','Project priorities','Review the next step']],
 ['HANDOFF','Prepare reviewed project outputs',['Prompt','Questionnaire','AI README','Code / ZIP']]
];
function symbol(i){
 const s=['<circle cx="16" cy="40" r="10"/><circle cx="40" cy="40" r="10"/><circle cx="64" cy="40" r="10"/>','<path d="M40 5v70M10 22l60 36M10 58l60-36" stroke="currentColor" stroke-width="10"/>','<path d="M5 65a35 35 0 0 1 70 0z"/>','<rect x="5" y="20" width="70" height="40" rx="20"/>','<path d="M5 40h70" stroke="currentColor" stroke-width="8"/><circle cx="42" cy="40" r="12"/>'][i%5];
 return '<svg viewBox="0 0 80 80" fill="currentColor" aria-hidden="true">'+s+'</svg>';
}
let si=0;
$('#stages').innerHTML=stages.map(([tag,t,items])=>'<div class="stage"><div class="stage-title"><small>'+tag+'</small><h3>'+t+'</h3></div><div class="stage-grid">'+items.map(n=>{const i=si++;return '<article class="stage-card" style="background:'+palette[[1,0,2,3][i%4]]+'"><h4>'+n+'</h4>'+symbol(i)+'</article>'}).join('')+'</div></div>').join('');
$('#quotes').innerHTML=['Evidence stays close to the brief','Decisions remain visible','Review before handoff','Keep client context together','One workspace for your scope'].map(n=>'<article class="quote"><small>Workflow highlight</small><h3>'+n+'</h3></article>').join('');
$('#roadCards').innerHTML=['Capture','Review','Decide','Handoff'].map((n,i)=>'<article class="road-card"><div style="background:'+palette[[1,2,3,0][i]]+';padding:16px;border-radius:12px"><h3>LOOP 0'+(i+1)+'</h3></div><h3>'+n+'</h3></article>').join('');
const faq=[
 ['How does BriefReady use source quotes?','Extracted requirements stay linked to verbatim wording from the request so you can review the evidence before confirming scope.'],
 ['Does BriefReady approve scope automatically?','No. AI suggestions are drafts. Review the source, resolve open questions and confirm changes yourself.'],
 ['Can I use BriefReady on mobile?','The workspace is designed to adapt to modern mobile browsers. Some browser features, including voice input, depend on browser support.'],
 ['What does BriefReady cost?','Public pricing and subscription terms have not been announced yet.'],
 ['Where are my briefs saved?','Guest work is stored in this browser. Cross-device storage depends on the account and cloud services configured for the workspace.'],
 ['Does BriefReady send client messages or calendar events?','It can prepare message drafts and calendar files for review. You choose whether and where to send or add them.'],
 ['What can I export?','The Studio includes Prompt, Questionnaire, AI README and Code / ZIP handoff views. Review the output before sharing it.']
];
$('#faq').innerHTML=faq.map(([q,a],i)=>'<details '+(i===0?'open':'')+'><summary>'+q+'</summary><p>'+a+'</p></details>').join('');
window.mountBriefPixels(document.getElementById('pixels'));
$('#cookie').hidden=localStorage.getItem('briefready.cookie-ok')==='1';
$('#cookieOk').onclick=()=>{$('#cookie').hidden=true;localStorage.setItem('briefready.cookie-ok','1')};
$('#mobileMenu').onclick=()=>{const b=$('#mobileMenu'),open=$('.loop-nav').classList.toggle('open');b.setAttribute('aria-expanded',String(open))};
document.querySelectorAll('.loop-nav nav a').forEach(a=>a.onclick=()=>{$('.loop-nav').classList.remove('open');$('#mobileMenu').setAttribute('aria-expanded','false')});




