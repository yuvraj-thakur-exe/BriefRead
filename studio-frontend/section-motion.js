/* Scroll choreography for the folder stack, roadmap and carousel. */
const folderStack=document.querySelector('#folderStack');
const track=document.createElement('div');track.className='folder-track';
while(folderStack.firstChild)track.append(folderStack.firstChild);
const drift=document.createElement('div');drift.className='folder-drift';
 drift.append(track);folderStack.append(drift);
const original=[...track.children];
 for(let i=original.length;i<24;i++)track.append(original[i%3].cloneNode(true));
 track.querySelectorAll('.folder').forEach((folder,i)=>{
 folder.style.top=(i*38)+'px';folder.style.left='0';folder.style.height='55px';
 folder.style.setProperty('--tab',[12,45,72][i%3]+'%');
});
if(!reduced){
 gsap.to(track,{y:-114,duration:9.6,repeat:-1,ease:'none'});
 gsap.fromTo(drift,{y:18},{y:-18,ease:'none',scrollTrigger:{trigger:'.folders',start:'top bottom',end:'bottom top',scrub:1}});
}
const road=document.querySelector('#roadCards'),roadItems=[...road.children];
road.classList.add('road-wheel');
const roadSection=road.closest('.roadmap');
const roadWrap=roadSection.querySelector('.wrap');
roadItems.forEach((el,i)=>{el.querySelector('div').insertAdjacentHTML('beforeend','<em>'+['Live','Live','Up next','Later'][i]+'</em>')});
function positionRoad(progress){
 const center=progress*(roadItems.length-1);
 roadItems.forEach((el,i)=>{
  const n=i-center;
  el.style.setProperty('--road-x',n*108+'%');
  el.style.setProperty('--road-y',Math.abs(n)*35+'px');
  el.style.setProperty('--road-tilt',n*13+'deg');
  el.style.opacity=String(Math.max(0,1-Math.max(0,Math.abs(n)-1)*.5));
 });
}
if(!reduced && matchMedia('(min-width:801px)').matches){
 positionRoad(0);
 ScrollTrigger.create({trigger:roadSection,start:'top top',end:'+=1400',pin:roadWrap,scrub:1,onUpdate:self=>positionRoad(self.progress),invalidateOnRefresh:true});
}else{
 road.classList.add('road-static');
 const controls=document.createElement('div');
 controls.className='road-controls';
 controls.innerHTML='<button aria-label="Previous workflow step">←</button><span aria-live="polite"></span><button aria-label="Next workflow step">→</button>';
 road.after(controls);
 let step=0;
 const showStep=()=>{
  roadItems.forEach((el,i)=>el.classList.toggle('is-current',i===step));
  controls.querySelector('span').textContent=String(step+1).padStart(2,'0')+' / '+String(roadItems.length).padStart(2,'0');
 };
 const buttons=controls.querySelectorAll('button');
 buttons[0].onclick=()=>{step=(step+roadItems.length-1)%roadItems.length;showStep()};
 buttons[1].onclick=()=>{step=(step+1)%roadItems.length;showStep()};
 showStep();
}
const host=document.querySelector('#quotes');
host.classList.remove('quote-strip');host.classList.add('quote-wheel');
const examples=[
 ['Yuvraj Thakur','Team lead · Backend and API developer','Server routes, provider adapters, failover, caching and server-side security.'],
 ['Tushar Pawar','AI and validation engineer','Analysis prompts, schemas, evidence verification, question quality, diagnosis and evaluation corpus.'],
 ['Devesh Dhamale','Frontend developer','Dual-pane workspace, questionnaire UI, task planner, decision register, audit trail and exports.'],
 ['Tanvi Neelam','Templates, QA and documentation','Three starter shells, studio integration, responsive checks, test execution and documentation.']
];
function avatar(i){
 return '<img src="team-portraits/portrait-'+i+'.svg" alt="" width="320" height="320" decoding="async">';
}
host.setAttribute('aria-label','BriefReady team profiles');
host.innerHTML=examples.map(([name,role,body],i)=>'<article class="quote-panel"><div class="quote-panel-top"><div class="quote-portrait">'+avatar(i)+'</div><div><h3>'+role+'</h3><p>'+body+'</p></div></div><div class="quote-panel-sign"><em>'+name+'</em></div><small class="quote-source">BriefReady team · SVG portrait</small></article>').join('');
let current=0;
function showQuote(n){
 current=(n+examples.length)%examples.length;
 [...host.children].forEach((el,i)=>{
  let slot=(i-current+examples.length)%examples.length;if(slot>Math.floor(examples.length/2))slot-=examples.length;
  el.style.setProperty('--slot',slot);el.classList.toggle('is-current',slot===0);
  el.setAttribute('aria-hidden',String(slot!==0));
 });
 document.querySelector('#quoteCount').textContent=String(current+1).padStart(2,'0')+' / '+String(examples.length).padStart(2,'0');
}
document.querySelector('#quotePrev').onclick=()=>showQuote(current-1);
document.querySelector('#quoteNext').onclick=()=>showQuote(current+1);
let touchX=null;
host.addEventListener('pointerdown',e=>{touchX=e.clientX});
host.addEventListener('pointerup',e=>{if(touchX!==null&&Math.abs(e.clientX-touchX)>45)showQuote(current+(e.clientX<touchX?1:-1));touchX=null});
document.querySelector('#quotePrev').setAttribute('aria-label','Previous team profile');
document.querySelector('#quoteNext').setAttribute('aria-label','Next team profile');
showQuote(current);
