/* BriefReady editorial experience. All artwork is drawn locally. */
const $=s=>document.querySelector(s);
const mark="<svg aria-hidden=\"true\" viewBox=\"0 0 84 132\" fill=\"currentColor\"> <path fill-rule=\"evenodd\" d=\"M0 0h42c23 0 42 19 42 42 0 9-3 18-8 25 5 7 8 16 8 25 0 22-19 40-42 40H0V70h24v-8H0V0Zm14 14v34h10V24h18c12 0 20 9 20 19 0 4-1 7-3 11l7 4c3-5 4-10 4-16 0-15-13-28-28-28H14Zm24 24v10h5c8 0 8-10 0-10h-5ZM14 83v35h28c16 0 28-12 28-27 0-16-14-29-32-29v7c14 0 24 10 24 22 0 10-9 17-20 17H24V83H14Zm24 0v11h5c8 0 8-11 0-11h-5Z\"/> </svg>";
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
const words=['invoices','time tracking','client calls','proposals','QA rounds','recordings','contracts','follow-ups','clients','deliverables','projects'];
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
 gsap.from(tiles,{scale:.4,opacity:0,duration:.7,stagger:{amount:.6,from:'center'},ease:'power2.out',delay:1.4});
 setInterval(cycle,2400);
 gsap.to('.tile:not(:nth-child(17))',{y:18,scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}});
}else{$('#loader').hidden=true}
if(!reduced){
 const counter={n:0};gsap.to(counter,{n:100,duration:1.4,ease:'power2.inOut',onUpdate(){ $('#percent').textContent=Math.round(counter.n)+' %'},onComplete(){gsap.to('#loader',{yPercent:-100,duration:.75,ease:'power4.inOut',onComplete(){$('#loader').hidden=true}})}});
}
const orbitColors=[0,2,1,3,0,2,1];
$('#orbit').innerHTML='<div class="orbit-core">'+mark+'</div><div class="orbit-ring">'+orbitColors.map((c,i)=>{
 const a=i*Math.PI*2/7;return '<span class="orbit-node" style="left:'+(50+47*Math.cos(a))+'%;top:'+(50+47*Math.sin(a))+'%;background:'+palette[c]+'">'+['▤','◆','◉','◷','▥','■','◌'][i]+'</span>';
}).join('')+'</div>';
if(!reduced)gsap.to('.orbit-ring',{rotation:360,duration:28,repeat:-1,ease:'none'});
$('#pills').innerHTML=["Forgot to start the timer","Where’s that file?","How long was that call?","Did I send that invoice?","What changed last round?","Following up. Again.","Is this profitable?","Just one more change","Where’s that client task?","Chasing feedback","Did I log those hours?"].map(x=>'<span>'+x+'</span>').join('');
if(!reduced){
 gsap.to('#pills span',{y:i=>i%2?12:-12,rotation:i=>i%2?2:-2,stagger:.025,scrollTrigger:{trigger:'.problem',start:'top bottom',end:'bottom top',scrub:1}});
 document.querySelectorAll('.reveal-words').forEach(el=>{el.innerHTML=el.textContent.split(' ').map(w=>'<span>'+w+' </span>').join('');gsap.from(el.children,{opacity:.2,stagger:.05,scrollTrigger:{trigger:el,start:'top 85%',end:'bottom 45%',scrub:true}})});
}
const demoNames=['Home','Activity','Tasks','Projects','Clients','Recordings','Documents'];
let demoTimer=0,demoStart=0,demoInterval;
function demoTime(){return new Date((demoTimer+(demoStart?Date.now()-demoStart:0))).toISOString().slice(11,19)}
function demo(page=0){
 $('#demoNav').innerHTML=demoNames.map((n,i)=>'<button class="'+(i===page?'active':'')+'" data-demo="'+i+'">'+n+'</button>').join('');
 $('#demoContent').innerHTML=page===0?'<h3>Quiet hours, Maya</h3><div class="demo-grid"><div class="mini">Time tracker<strong id="demoTime">'+demoTime()+'</strong><button id="demoToggle">'+(demoStart?'Stop':'Start')+'</button></div><div class="mini">Upcoming meetings<strong>24 Thu</strong><p>Component workshop</p><p>Weekly sync</p></div><div class="mini">Total this month<strong>93 activities</strong><div class="heat">'+'<i></i>'.repeat(35)+'</div></div></div><h4>Recent recordings</h4><div class="recent-grid">'+['Design system kickoff','Booking flow walkthrough','Logo review','Feedback board refresh'].map(n=>'<div class="doc-mini"><div class="thumb"></div><p>'+n+'</p></div>').join('')+'</div>':
 '<h3>'+demoNames[page]+'</h3><div class="mini"><strong>'+['','Weekly activity','Task board','Project workspace','Client directory','Recent recordings','Project documents'][page]+'</strong><p>Explore your connected workspace.</p></div>';
}
demo();
document.addEventListener('click',e=>{
 const d=e.target.closest('[data-demo]');if(d)demo(Number(d.dataset.demo));
 if(e.target.closest('#demoToggle')){
  if(demoStart){demoTimer+=Date.now()-demoStart;demoStart=0;clearInterval(demoInterval)}
  else{demoStart=Date.now();demoInterval=setInterval(()=>{if($('#demoTime'))$('#demoTime').textContent=demoTime()},250)}
  demo(0);
 }
});
const costs=[['Notion','Docs & task lists','$120/yr'],['Loom','Screen recordings','$180/yr'],['Bonsai','Invoices & contracts','$228/yr'],['Toggl Track','Time tracking','$108/yr'],['Granola','AI meeting notes','$168/yr'],['Wispr Flow','Voice dictation','$144/yr']];
$('#costGrid').innerHTML=costs.map(([n,d,p],i)=>'<article class="cost"><small>'+d+'</small><b>'+n+'</b>'+p+'<span class="note">'+['copy the scope into the contract','pick the client & project again','log the call time by hand','re-type the hours on the invoice','',''][i]+'</span></article>').join('');
const features=[
 ['Know where your money stands',"See what’s paid, invoiced, and still unbilled.",['Paid & outstanding income','Income goals','Project profitability','Unbilled work']],
 ['Keep clients in the loop','Give clients one place to follow progress and share feedback.',['Project progress','Deliverables & files','Feedback & approvals','Shared updates']],
 ['Know when you can take on more','See projects and availability together.',['Project schedules','Workload & availability','Timeline overlaps','Future capacity']],
 ['Make sure extra work gets counted','Capture change requests as they happen.',['Change requests','Included vs billable work','Scope history','Extra work tracking']],
 ['Put your AI to work','Review answers alongside your project context.',['Meetings & transcripts','Tasks, time & clients','Workspace context','Review suggestions']],
 ['Talk instead of typing','Dictate a draft and review the transcription.',['Voice input','Editable text','Clear drafts','Review before sending']]
];
function widget(i){
 const bodies=[
 '<svg viewBox="0 0 240 120"><path d="M20 105 A100 100 0 0 1 220 105" fill="none" stroke="#ddd" stroke-width="20"/><path class="gauge" d="M20 105 A100 100 0 0 1 220 105" fill="none" stroke="#c8ee3f" stroke-width="20" stroke-dasharray="230 320"/><text x="120" y="96" text-anchor="middle" font-size="28">$8,450</text></svg>',
 '<div class="demo-grid">'+['To do','In progress','Approval'].map((n,j)=>'<div class="mini">'+n+'<p>'+['Brief','Design','Review'][j]+'</p></div>').join('')+'</div>',
 '<div class="gantt">'+['Rebrand','Landing','App icons','Brand book'].map((n,j)=>'<p style="--j:'+j+'">'+n+'</p>').join('')+'</div>',
 ['Can the logo be a bit bigger?','One more pass on the homepage?','Can we add a pricing page?','Also add a dark theme'].map(n=>'<p>'+n+'</p>').join(''),
 '<p>What did we agree about the pricing page?</p><p>Search project → Review source</p><p>Anna signed off on three tiers.</p>',
 '<div class="wave">'+('<i></i>'.repeat(14))+'</div><p>Hi Anna, the pricing page is ready for review.</p>'
 ];return bodies[i];
}
$('#featureDeck').innerHTML=features.map(([t,d,bul],i)=>'<article class="feature-card" style="--idx:'+i+'"><div><small>0'+(i+1)+' / 06</small><h3>'+t+'</h3><p>'+d+'</p><ul>'+bul.map(x=>'<li>'+x+'</li>').join('')+'</ul></div><div class="widget" style="background:'+palette[[1,0,2,3,2,1][i]]+'"><div class="widget-inner">'+widget(i)+'</div></div></article>').join('');
$('#folderStack').className='folder-stack';
$('#folderStack').innerHTML=Array.from({length:14},(_,i)=>'<div class="folder" style="top:'+(i*27)+'px;left:'+(10+(i%3)*5)+'%;background:'+palette[[0,1,3][i%3]]+'">Project</div>').join('');

const stages=[
 ['NEGOTIATION','Turn a conversation into a project',['Clients & projects','Proposal builder','Agreements','Client portal']],
 ['WORKING','Keep every project moving',['Screen recordings','Ask BriefReady','AI Meeting Assistant','Time tracking','Gantt timeline & milestones','Dictation','Change requests']],
 ['CLOSURE','Wrap up, deliver, and get paid',['Time reports','Invoices','Deliverables page']],
 ['PLANNING','Know what’s coming next',['Pre-meeting briefs','Pipeline','Income goals','Capacity check']]
];
function symbol(i){
 const s=['<circle cx="16" cy="40" r="10"/><circle cx="40" cy="40" r="10"/><circle cx="64" cy="40" r="10"/>','<path d="M40 5v70M10 22l60 36M10 58l60-36" stroke="currentColor" stroke-width="10"/>','<path d="M5 65a35 35 0 0 1 70 0z"/>','<rect x="5" y="20" width="70" height="40" rx="20"/>','<path d="M5 40h70" stroke="currentColor" stroke-width="8"/><circle cx="42" cy="40" r="12"/>'][i%5];
 return '<svg viewBox="0 0 80 80" fill="currentColor" aria-hidden="true">'+s+'</svg>';
}
let si=0;
$('#stages').innerHTML=stages.map(([tag,t,items])=>'<div class="stage"><div class="stage-title"><small>'+tag+'</small><h3>'+t+'</h3></div><div class="stage-grid">'+items.map(n=>{const i=si++;return '<article class="stage-card" style="background:'+palette[[1,0,2,3][i%4]]+'"><h4>'+n+'</h4>'+symbol(i)+'</article>'}).join('')+'</div></div>').join('');
$('#quotes').innerHTML=['Evidence stays close to the brief','Decisions remain visible','Review before handoff','Keep client context together','One workspace for your scope'].map(n=>'<article class="quote"><small>Workflow highlight</small><h3>'+n+'</h3></article>').join('');
$('#roadCards').innerHTML=['Capture','Review','Decide','Handoff'].map((n,i)=>'<article class="road-card"><div style="background:'+palette[[1,2,3,0][i]]+';padding:16px;border-radius:12px"><h3>LOOP 0'+(i+1)+'</h3></div><h3>'+n+'</h3></article>').join('');
const faq=[['How does BriefReady use source quotes?','Requirements retain verbatim source quotes for human review.'],['Can I use it on mobile?','The workspace adapts to modern mobile browsers.'],['How much does it cost?','Pricing is To be confirmed.'],['What happens to my brief?','Review the available save and export controls in your workspace.'],['Can I use AI tools with BriefReady?','Review and export a handoff from the workspace.'],['Can I dictate instead of typing?','Use the microphone in a supported browser and review the result.'],['Can my studio use BriefReady?','The workspace supports project brief review and handoff.']];
$('#faq').innerHTML=faq.map(([q,a],i)=>'<details '+(i===0?'open':'')+'><summary>'+q+'</summary><p>'+a+'</p></details>').join('');
window.mountBriefPixels(document.getElementById('pixels'));
$('#cookie').hidden=localStorage.getItem('briefready.cookie-ok')==='1';
$('#cookieOk').onclick=()=>{$('#cookie').hidden=true;localStorage.setItem('briefready.cookie-ok','1')};
$('#mobileMenu').onclick=()=>{const b=$('#mobileMenu'),open=$('.loop-nav').classList.toggle('open');b.setAttribute('aria-expanded',String(open))};
document.querySelectorAll('.loop-nav nav a').forEach(a=>a.onclick=()=>{$('.loop-nav').classList.remove('open');$('#mobileMenu').setAttribute('aria-expanded','false')});




