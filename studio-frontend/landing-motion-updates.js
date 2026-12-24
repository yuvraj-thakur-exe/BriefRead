{
  const convergence=document.querySelector('.converge');
  const connections=[
    ['Brief','Capture the original request.'],
    ['Evidence','Review requirements against source quotes.'],
    ['Decisions','Resolve open scope decisions.'],
    ['Questions','Prepare questions for client review.'],
    ['Tasks','Review the delivery plan.'],
    ['Exports','Prepare the reviewed handoff.']
  ];
  if(convergence){
    convergence.innerHTML='<h3>Your whole stack,<br> in one app.</h3><div class="connection"><div class="connection-ring"><span class="connection-mark">'+mark+'</span>'+
      connections.map(([name],i)=>'<button type="button" class="connection-chip" data-connection="'+i+'" style="--a:'+i*60+'deg" aria-pressed="'+(i===0)+'">'+name+'</button>').join('')+
      '</div><div class="connection-stem"></div><div class="connection-card"><strong id="connectionTitle">Brief</strong><small id="connectionText">Capture the original request.</small><a id="connectionLink" href="sign-up.html">Sign up to continue ↗</a></div></div><h3>Everything on it,<br> connected.</h3>';
    convergence.addEventListener('click',event=>{
      const button=event.target.closest('[data-connection]');
      if(!button)return;
      const [name,description]=connections[Number(button.dataset.connection)];
      convergence.querySelectorAll('[data-connection]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      document.querySelector('#connectionTitle').textContent=name;
      document.querySelector('#connectionText').textContent=description;
      const link=document.querySelector('#connectionLink');
      link.href='sign-up.html';link.textContent='Sign up to continue ↗';
    });
  }

  const numberNodes=document.querySelectorAll('#costGrid strong');
  numberNodes.forEach(node=>{
    const original=node.textContent;
    const match=original.match(/[\d,]+/);
    if(!match)return;
    const target=Number(match[0].replaceAll(',',''));
    const value=document.createElement('span');
    value.setAttribute('aria-hidden','true');
    value.textContent=match[0];
    const accessible=document.createElement('span');
    accessible.className='landing-sr-only';accessible.textContent=original;
    const prefix=original.slice(0,match.index),suffix=original.slice(match.index+match[0].length);
    node.replaceChildren(document.createTextNode(prefix),value,document.createTextNode(suffix),accessible);
    if(reduced||!window.ScrollTrigger)return;
    const counter={value:0};
    value.textContent='0';
    gsap.to(counter,{value:target,duration:1.1,ease:'power2.out',scrollTrigger:{trigger:node,start:'top 95%',once:true},
      onUpdate(){value.textContent=Math.round(counter.value).toLocaleString('en-US');},
      onComplete(){value.textContent=match[0];}});
  });

  const panel=document.querySelector('.clock-panel');
  if(panel){
    panel.innerHTML='<h3>Workspace clock</h3><svg id="clock" viewBox="0 0 200 200" role="img" aria-label="Current local time shown on an analog clock"></svg>';
    const clock=panel.querySelector('#clock');
    clock.innerHTML='<circle cx="100" cy="100" r="97" fill="#fafaf8"/>'+
      Array.from({length:60},(_,i)=>'<path d="M100 8v'+(i%5===0?9:3)+'" transform="rotate('+i*6+' 100 100)" stroke="#151515" stroke-width="'+(i%5===0?2.6:1)+'"/>').join('')+
      '<g id="hourHand"><path d="M100 105V55" stroke="#151515" stroke-width="5" stroke-linecap="round"/></g>'+
      '<g id="minuteHand"><path d="M100 106V33" stroke="#151515" stroke-width="3.5" stroke-linecap="round"/></g>'+
      '<g id="secondHand"><path d="M100 111V22" stroke="#e4673c" stroke-width="2" stroke-linecap="round"/></g><circle cx="100" cy="100" r="4.5" fill="#151515"/>';
    function update(){
      const now=new Date(),seconds=now.getSeconds()+now.getMilliseconds()/1000;
      const minutes=now.getMinutes()+seconds/60,hours=now.getHours()%12+minutes/60;
      [['hourHand',hours*30],['minuteHand',minutes*6],['secondHand',seconds*6]].forEach(([id,angle])=>clock.querySelector('#'+id).setAttribute('transform','rotate('+angle+' 100 100)'));
    }
    update();setInterval(update,1000);
  }
}
