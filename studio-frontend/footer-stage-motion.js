/* Project-stage symbols and footer choreography. */
document.querySelectorAll('.stage-card').forEach((card,i)=>{
 const svg=card.querySelector('svg');card.classList.add('stage-motion-'+i);
 if(!svg)return;
 card.addEventListener('pointermove',e=>{
  const r=card.getBoundingClientRect();
  card.style.setProperty('--look-x',((e.clientX-r.left)/r.width-.5)*8+'px');
  card.style.setProperty('--look-y',((e.clientY-r.top)/r.height-.5)*6+'px');
 });
 card.addEventListener('pointerleave',()=>{card.style.removeProperty('--look-x');card.style.removeProperty('--look-y')});
});
if(!matchMedia('(prefers-reduced-motion: reduce)').matches && window.gsap){
 const motion=gsap.context(()=>{
  gsap.from('.footer-words',{y:35,opacity:.6,scrollTrigger:{trigger:'.pixel-footer',start:'top 95%',end:'top 45%',scrub:1}});
  gsap.from('.footer-card',{y:65,opacity:0,duration:.8,ease:'power3.out',scrollTrigger:{trigger:'.pixel-footer',start:'top 75%',once:true}});
 });
 window.addEventListener('pagehide',()=>motion.revert(),{once:true});
}
