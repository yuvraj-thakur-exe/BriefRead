/* Final artwork and responsive controls for the landing page. */
// Original loop marks for each project stage feature.
const loopMarks=[
 'M29 17C12 12 6 27 12 38s21 12 29-1 2-26-12-20z M35 26c11-10 24-2 19 12s-19 19-27 8',
 'M15 42c-6-13 2-29 15-29 15 0 18 17 9 28S18 54 15 42z M30 27c7-13 22-14 25-1 3 12-5 23-17 25',
 'M12 35c0-13 10-22 23-22 14 0 21 12 16 23S30 52 20 43z M21 29l9 10 20-21',
 'M10 34c10-17 24-19 34-6s-4 27-17 20S19 24 31 17 M38 19c12-5 22 3 17 17',
 'M13 45V20q0-6 7-6h17q13 0 13 13T37 40H22 M28 49h18q10 0 10-10',
 'M11 29q0-14 15-14h10q15 0 15 14t-15 14H24l-9 8v-9q-4-4-4-13z M25 26h14',
 'M24 17q8-9 16 0v16q-8 10-16 0z M14 31q0 19 18 19t18-19 M32 50v8',
 'M32 9c-16 0-24 12-24 24s9 23 24 23 24-11 24-23S48 9 32 9z M32 18v16l12 7',
 'M10 18h22q10 0 10 8t-10 8H20 M19 33h26q9 0 9 8t-9 8H23',
 'M22 17q10-11 20 0v16q-10 12-20 0z M13 30q0 21 19 21t19-21 M25 58h14',
 'M12 31q0-18 18-18h8q17 0 17 18T38 49h-8q-18 0-18-18z M32 22v19 M22 31h20',
 'M16 13h31q8 0 8 9v20q0 8-8 8H16q-7 0-7-8V22q0-9 7-9z M20 25h24 M20 37h17',
 'M15 15h26q13 0 13 12T41 39H21 M22 25h18 M29 12v36 M16 49h29',
 'M11 24l10-10h21l12 10v24H11z M12 25h41 M24 36h17',
 'M13 17q0-6 7-6h24q7 0 7 6v29q0 7-7 7H20q-7 0-7-7z M14 24h36 M23 34h17',
 'M10 15h44L38 35v13l-12 6V35z M20 23h24',
 'M10 47l13-17 12 9 19-24 M43 15h11v12 M10 53h44',
 'M10 43q0-27 22-29t22 29z M32 42l11-17 M16 50h32'
];
document.querySelectorAll('.stage-card').forEach((card,i)=>{
 const svg=card.querySelector('svg');
 if(!svg || !loopMarks[i])return;
 svg.setAttribute('viewBox','0 0 64 64');
 svg.setAttribute('class','stage-glyph');
 svg.innerHTML='<path class="loop-mark" d="'+loopMarks[i]+'"/><circle class="loop-dot" cx="'+(i%2?53:11)+'" cy="'+(i%3?53:11)+'" r="3"/>';
 svg.style.setProperty('--glyph-index',i);
});
const costsHost=document.querySelector('#costGrid');
if(costsHost){
 const examples=[
  ['Documents','Notes & task lists',84,0,'#a9c0aa'],
  ['Recordings','Screen capture',156,3,'#a5d2e8'],
  ['Invoicing','Invoices & contracts',348,9,'#c8ee3f'],
  ['Time tracking','Hours & reports',108,12,'#ffa068'],
  ['Dictation','Voice input',144,16,'#a5d2e8'],
  ['Meeting notes','AI summaries',168,19,'#efbb70']
 ];
 costsHost.innerHTML=examples.map(([title,desc,price,cell,color])=>
  '<article class="cost" style="--col:'+(cell%8+1)+';--row:'+(Math.floor(cell/8)+1)+';--tone:'+color+'"><i class="cost-dot"></i><b>'+title+'</b><small>'+desc+'</small><strong>$'+price+'/yr</strong></article>'
 ).join('')+'<div class="cost-stat cost-sum"><strong>$1,008</strong><small>a year</small></div><div class="cost-stat cost-logins-new"><strong>6</strong><small>logins</small></div>';
 const caption=document.createElement('p');caption.className='cost-caption';
 caption.textContent='Illustrative workflow example. Costs are examples, not BriefReady prices.';
 costsHost.after(caption);
}
document.querySelectorAll('#roadCards .road-card').forEach((card,i)=>{
 const panel=card.querySelector('div');
 const art=document.createElementNS('http://www.w3.org/2000/svg','svg');
 art.setAttribute('viewBox','0 0 120 70');
 art.setAttribute('aria-hidden','true');
 art.classList.add('road-art');
 art.innerHTML=[
  '<path d="M16 15h62v40H32l-14 9V55h-2z"/><path d="M28 28h36m-36 9h25"/>',
  '<rect x="20" y="7" width="62" height="56" rx="5"/><path d="M32 23h37m-37 10h37m-37 10h22"/>',
  '<circle cx="52" cy="35" r="26"/><path d="m37 35 10 10 21-22"/>',
  '<path d="M15 19h36l8 9h30v29H15z"/><path d="M63 10h24v13M87 10 65 31"/>'
 ][i];
 panel.append(art);
 card.classList.add('road-detail-card');
 const descriptions=['Capture the original client request.','Check each requirement against its source.','Resolve open questions with human review.','Export the reviewed brief for handoff.'];
 const p=document.createElement('p');p.textContent=descriptions[i];card.append(p);
});
