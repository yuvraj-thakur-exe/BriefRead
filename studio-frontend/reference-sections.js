/* Detailed treatments for the five reference sections. */
const refIcon=(i)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+[
 'M3 10 12 3l9 7v11H3z','M4 12h4l3-7 4 14 3-7h3','M4 6h4m3 0h9M4 12h4m3 0h9M4 18h4m3 0h9',
 'M3 7h7l2 3h9v10H3z','M16 20v-3a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v3m8-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0','M3 6h13v12H3zm13 4 5-3v10l-5-3z','M5 2h10l5 5v15H5zm10 0v6h5'
 ][i]+'"/></svg>';
const originalDemo=demo;
demo=function(page=0){
 $('#demoNav').innerHTML='<div class="demo-brand">'+mark+'</div>'+demoNames.map((n,i)=>'<button title="'+n+'" aria-label="'+n+'" data-demo="'+i+'" class="'+(i===page?'active':'')+'">'+refIcon(i)+'</button>').join('');
 const content=$('#demoContent');
 if(page!==0){
  const lists=[[],['Weekly activity','Time entries','Project timeline'],['To Do','In Progress','In Review','Done'],['Project overview','Planning','Working','Closure'],['Client directory','Linked projects'],['Recent recordings','Meeting notes'],['Project prompt','Questionnaire','AI README']];
  content.innerHTML='<div class="demo-page"><h3>'+demoNames[page]+'</h3>'+lists[page].map(n=>'<div class="demo-list-row">'+n+'</div>').join('')+'<a href="/app/'+['','activity','tasks','projects','clients','recordings','documents'][page]+'/">Open workspace ↗</a></div>';
  return;
 }
 content.innerHTML='<div class="demo-breadcrumb">Home</div><h3>Quiet hours, Maya</h3><div class="demo-grid">'+
 '<div class="mini demo-timer"><span>Time tracker</span><label>Project <select aria-label="Demo project"><option>Project</option><option>Northwind</option><option>Harbor & Vale</option></select></label><strong id="demoTime">'+demoTime()+'</strong><button id="demoToggle">'+(demoStart?'■ Stop':'▶ Start')+'</button></div>'+
 '<div class="mini"><span>Upcoming meetings</span><div class="meeting-row"><strong>24 <small>Thu</small></strong><div><p>Component workshop with Northwind</p><small>10:00–10:45</small><p>Weekly sync with Harbor & Vale</p><small>14:00–14:30</small></div></div></div>'+
 '<div class="mini"><span>Total this month</span><div class="activity-mini"><strong>93 <small>activities</small></strong><div class="heat">'+Array.from({length:35},(_,i)=>'<i title="Day '+(i+1)+'"></i>').join('')+'</div></div></div></div>'+
 '<h4>Recent recordings</h4><div class="recent-grid">'+['Design system kickoff with Northwind','Booking flow walkthrough','Weekly sync with Harbor & Vale','Logo options, round two'].map((n,i)=>'<div class="doc-mini"><div class="thumb thumb-'+i+'">'+(i%2?'<div class="thumb-ui"><i></i><i></i><i></i></div>':'<span>'+n+'</span><div class="sound-bars"></div>')+'</div><small>'+['Northwind design system','Harbor & Vale booking site','Harbor & Vale booking site','Pixelbrew brand refresh'][i]+'</small><p>'+n+'</p></div>').join('')+'</div>';
};
demo();
const showcase=$('.showcase');
showcase.querySelectorAll('.demo-toast').forEach(el=>el.remove());
showcase.insertAdjacentHTML('beforeend','<div class="showcase-toast"><strong>Recording notes ready</strong><small>Design system kickoff with Northwind</small><button data-demo="5">Review</button></div><div class="showcase-toast dark-toast"><strong>Your call notes are ready</strong><small>Review the extracted tasks and source notes.</small><button data-demo="6">Open notes</button></div>');
// The original click handler redraws the demo when a tab is selected.
document.addEventListener('click',e=>{const b=e.target.closest('.showcase-toast button');if(b){demo(Number(b.dataset.demo));showcase.querySelectorAll('.showcase-toast').forEach(t=>t.hidden=true);}});
const costGrid=$('#costGrid');
const tools=[
 ['ClickUp','Docs & task lists','$84/yr',0],['Tella','Screen recordings','$156/yr',3],
 ['HoneyBook','Invoices & contracts','$348/yr',9],['Harvest','Time tracking','$108/yr',12],
 ['Wispr Flow','Voice dictation','$144/yr',16],['Granola','AI meeting notes','$168/yr',19]
];
costGrid.innerHTML=tools.map(([n,d,p,cell],i)=>'<article class="cost ref-cost" style="--cell:'+cell+';--tone:'+palette[[3,1,0,2,1,2][i]]+'"><i></i><b>'+n+'</b><small>'+d+'</small><strong>'+p+'</strong></article>').join('')+
 '<div class="cost-total"><strong>$1,008<sup>+</sup></strong><b>a year</b></div><div class="cost-logins"><strong>6<sup>+</sup></strong><b>logins</b></div><div class="cost-sync">you keep<br>them<br>in sync</div>';
const converge=$('.converge');
converge.innerHTML='<h3>Your whole stack,<br> in one app.</h3><div class="connection"><div class="connection-ring"><span class="connection-mark">'+mark+'</span>'+['Invoice','Recording','Call','Notes','Tasks','Hours'].map((n,i)=>'<span class="connection-chip" style="--a:'+i*60+'deg"><i>'+n+'</i></span>').join('')+'</div><div class="connection-stem"></div><div class="connection-card"><strong>BriefReady</strong><small>All of the above</small><b>One workspace</b></div></div><h3>Everything on it,<br> connected.</h3>';
const quoteHost=$('#quotes');
const quoteData=[
 ['Organized and on track.','Keeping everything organized makes managing the day-to-day so much easier.','Isabel Moranta','Design director'],
 ['For the money I’m paying… it’s a steal.','I send clients a Loopsii recording instead of another call, and they leave comments right on it.','Marina Matijaca','Creative director'],
 ['This one stays.','My hours turn into invoices, and my tasks sit next to the work I do in Cursor.','Andres Vlaeminck','AI developer'],
 ['No more 2-hour calls.','Screen recordings help so much with communication.','Nika Korobchuk','Product designer'],
 ['One tab instead of twenty.','My favorite part is the meeting assistant. The notes are super accurate.','Anna Sakharnatska','Product manager']
];
function portrait(i){
 const colors=['#a5b5b1','#b2b0bf','#a3b6c2','#c1a8a1','#adb3c3'];
 return '<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="'+colors[i]+'"/><path d="M22 100c0-26 11-39 28-39s29 13 29 39" fill="#292c30"/><path d="M32 48c-7-30 3-39 19-39 18 0 26 15 20 42l-6 21H33z" fill="#393437"/><path d="M36 30q14-19 29 0v17q-2 18-15 20-13-5-14-20z" fill="#d1b3a3"/><path d="M34 31q6-25 28-15l8 18q-12-4-21-14-5 10-15 11" fill="#393437"/><path d="M41 40h5m10 0h5m-15 13q5 4 10 0" fill="none" stroke="#6c514a" stroke-width="1.5"/></svg>';
}
let refQuote=1;
function renderQuotes(){
 quoteHost.innerHTML=[-1,0,1].map(offset=>{
  const i=(refQuote+offset+5)%5,[title,body,name,role]=quoteData[i];
  return '<article class="ref-quote '+(offset===0?'current':'neighbor')+'"><div class="quote-top"><div class="portrait">'+portrait(i)+'</div><div><h3>'+title+'</h3><p>'+body+'</p></div></div><div class="quote-sign"><em>'+name+'</em><small>'+role+'</small></div></article>';
 }).join('');
 $('#quoteCount').textContent=String(refQuote+1).padStart(2,'0')+' / 05';
}
$('#quotePrev').onclick=()=>{refQuote=(refQuote+4)%5;renderQuotes()};
$('#quoteNext').onclick=()=>{refQuote=(refQuote+1)%5;renderQuotes()};
renderQuotes();
quoteHost.setAttribute('aria-label','Lo​​opsii reference testimonials');
