/* Procedural pixel artwork shared by the public footer and account screens. */
window.mountBriefPixels=function(canvas){
 if(!canvas||canvas.dataset.mounted)return;
 canvas.dataset.mounted='1';
 const ctx=canvas.getContext('2d'),small=document.createElement('canvas'),s=small.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let x=-1000,y=-1000,visible=true,frameId=0;
 const pointerSurface=canvas.closest('.pixel-footer,.account-entry')||canvas;
 pointerSurface.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();x=e.clientX-r.left;y=e.clientY-r.top});
 pointerSurface.addEventListener('pointerleave',()=>{x=y=-1000});
 const observer=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible&&!frameId)frameId=requestAnimationFrame(draw)});
 observer.observe(canvas);
 function person(cx,cy,scale,flip,t){
  s.save();s.translate(cx,cy);s.scale(scale*flip,scale);
  const rect=(color,a,b,w,h)=>{s.fillStyle=color;s.fillRect(a,b,w,h)};
  const poly=(color,points)=>{s.fillStyle=color;s.beginPath();points.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));s.closePath();s.fill()};
  s.rotate(Math.sin(t/1800)*.025);
  const dark='#527b8f',cloth='#d4dcd4',skin='#ffa068';
  rect(dark,-24,-73,7,45);rect(dark,-29,-78,18,6);rect(dark,-24,-29,48,6);
  rect(dark,-3,-24,6,21);rect(dark,-23,-4,45,5);
  for(const a of [-22,0,20])rect(dark,a,0,6,5);
  poly(cloth,[[-17,-79],[2,-84],[14,-68],[12,-41],[28,-33],[22,-24],[-14,-30],[-20,-53]]);
  poly(dark,[[-12,-34],[20,-34],[30,-24],[24,-4],[15,-4],[16,-22],[-11,-22]]);
  rect(dark,14,-5,20,5);
  rect(skin,-6,-104,19,20);rect(skin,8,-96,8,9);
  poly(dark,[[-10,-105],[-3,-111],[12,-109],[16,-102],[9,-100],[2,-104],[-6,-96],[-10,-96]]);
  s.save();s.translate(0,-73);s.rotate(Math.sin(t/950)*.07);
  poly(cloth,[[0,0],[8,0],[17,14],[30,15],[30,21],[12,21],[1,10]]);
  rect(skin,28,14,10,7);s.restore();
  s.restore();
 }
 function draw(t){
  frameId=0;
  if(visible){
   const w=canvas.clientWidth,h=canvas.clientHeight,cell=8;
   if(w&&h){
    const d=Math.min(devicePixelRatio||1,2),cw=Math.round(w*d),ch=Math.round(h*d);
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
    small.width=Math.ceil(w/cell);small.height=Math.ceil(h/cell);
    s.imageSmoothingEnabled=false;
    s.fillStyle='#a5d2e8';s.fillRect(0,0,small.width,small.height);
    for(let i=0;i<small.width;i++)for(let j=0;j<small.height;j++){
     s.fillStyle=(i+j)%3===0?'#8dbbd1':'#98c6dc';s.fillRect(i,j,.52,.52);
    }
    const sc=Math.min(small.width/85,small.height/32);
    const side=canvas.closest('.pixel-footer') ? Math.min(.18,Math.max(.07,(w-700)/(2*w)-.045)) : .15;
    person(small.width*side,small.height*.86,sc*.27,1,reduced?0:t);
    person(small.width*(1-side),small.height*.86,sc*.27,-1,reduced?0:t+700);
    ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#a5d2e8';ctx.fillRect(0,0,w,h);
    for(let i=0;i<small.width;i++)for(let j=0;j<small.height;j++){
     const b=Math.max(0,1-Math.hypot(i*cell-x,j*cell-y)/120);
     ctx.globalAlpha=1;ctx.drawImage(small,i,j,1,1,i*cell,j*cell,cell,cell);
     if(b>.05){ctx.fillStyle=b>.5?'#c8ee3f':'#ffa068';ctx.globalAlpha=b*.65;ctx.fillRect(i*cell,j*cell,cell*b,cell*b)}
    }
    ctx.globalAlpha=1;
   }
  }
  if(!reduced&&visible)frameId=requestAnimationFrame(draw);
 }
 frameId=requestAnimationFrame(draw);
 return ()=>{observer.disconnect();cancelAnimationFrame(frameId)};
};
