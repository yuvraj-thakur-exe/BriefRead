const paths=['','activity','tasks','projects','clients','recordings','documents'];
const labels=['Home','Activity','Tasks','Projects','Clients','Recordings','Documents'];
const glyphs=['M3 10 12 3l9 7v11H3z','M3 12h5l3-7 4 14 3-7h3','M4 6h3m3 0h10M4 12h3m3 0h10M4 18h3m3 0h10','M3 7h7l2 3h9v10H3z','M16 21v-3a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v3M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8 3a4 4 0 0 1 4 4v3','M3 6h14v12H3z m14 4 5-3v10l-5-3','M5 2h10l5 5v15H5z m10 0v6h5'];
const ico=i=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[i]+'" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const logo=' <img src="/mark.svg" alt="" class="app-mark">';
const key='briefready.workspace.v2';
const fresh=()=>({clients:[],projects:[],tasks:[],documents:[],recordings:[],blocks:[],timer:null,theme:'dark',steps:[]});
let data;try{data={...fresh(),...JSON.parse(localStorage.getItem(key)||'{}')}}catch{data=fresh()}
let route=paths.indexOf(location.pathname.replace(/^\/app\/?/,'').replace(/\/$/,''));if(route<0)route=0;
let weekOffset=0,collapsed=false,menu=false,drawer=false,themeMenu=false,filter='',projectFilter='',priorityFilter='',list=false,mobileNav=false;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const save=()=>localStorage.setItem(key,JSON.stringify(data));
const uid=()=>crypto.randomUUID();
const app=document.querySelector('#app'),modal=document.querySelector('#modal');
const url=i=>'/app/'+(paths[i]?paths[i]+'/':'');
const statuses=['To Do','In Progress','In Review','Done','Backlog'],colors=['#e5e5e5','#3b82f6','#f59e0b','#22c55e','#71717a'];
const duration=ms=>{const s=Math.max(0,Math.floor(ms/1000));return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')};
const elapsed=()=>data.timer?Date.now()-data.timer.start:0;
const first=()=>localStorage.getItem('briefready.display-name')||'there';
const proj=id=>data.projects.find(p=>p.id===id)?.name||'No project';
const btn=(label,action,extra='')=>'<button data-act="'+action+'" '+extra+'>'+label+'</button>';
const create=(label,type)=>'<button class="primary" data-create="'+type+'">+ '+label+'</button>';
function empty(title,desc,type,label){return '<section class="panel empty"><div style="font-size:38px">'+ico(Math.max(0,paths.indexOf(type+'s')))+'</div><h2>'+title+'</h2><p class="muted">'+desc+'</p>'+create(label,type)+'</section>'}
function render(){
 document.body.classList.toggle('light',data.theme==='light');
 const hour=new Date().getHours(),greet=hour>=22||hour<5?'Quiet hours':hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
 document.body.classList.toggle('mobile-nav',mobileNav);
 app.innerHTML='<div class="layout '+(collapsed?'collapsed':'')+'"><aside class="side" aria-label="Project board navigation"><a href="/index.html" class="brand">'+logo+'<span>BriefReady</span></a>'+btn('Search <span>⌘ K</span>','search','class="search"')+
 '<nav>'+labels.map((n,i)=>'<a href="'+url(i)+'" title="'+n+'" class="'+(i===route?'active':'')+'" '+(i===route?'aria-current="page"':'')+'>'+ico(i)+'<span class="label">'+n+'</span></a>').join('')+'</nav><div class="foot"><a href="/workspace.html#dashboard" class="muted">Brief Studio</a>'+btn('Theme: '+data.theme,'theme')+btn('Collapse sidebar','collapse')+'<a href="/index.html">Product site</a></div></aside><main><header class="top">'+btn('☰','mobileNav','class="mobile-nav-toggle" aria-label="Toggle project navigation" aria-expanded="'+mobileNav+'"')+'<strong>'+labels[route]+'</strong><div class="actions">'+btn(data.timer?'■ <span data-clock>'+duration(elapsed())+'</span>':'▶ Start Timer','timer','class="primary"')+
 '<div class="menu-wrap">'+btn('+ New','menu')+(menu?'<div class="menu">'+['document','project','client','task'].map(x=>'<button data-create="'+x+'">New '+x+'</button>').join('')+btn('Import video','import')+'</div>':'')+'</div>'+btn('Ask BriefReady','drawer')+'</div></header><div class="content">'+content(greet)+'</div></main></div>'+
 (drawer?'<aside class="drawer"><div class="toolbar"><h2>Ask BriefReady</h2>'+btn('×','drawer')+'</div><p class="muted">Discuss your brief in Brief Studio.</p><a class="primary" href="/workspace.html">Open Brief Studio</a></aside>':'');
}
function content(greet){
 if(route===0){
 const steps=[['Create a client','client'],['Create a project','project'],['Add a task','task'],['Create a document','document']];
 return '<h1 style="text-align:center">'+greet+', '+esc(first())+'</h1><section class="panel"><div class="toolbar"><h2>Welcome to BriefReady</h2><span class="muted">Let’s get started '+steps.filter((_,i)=>[data.clients,data.projects,data.tasks,data.documents][i].length).length+'/4</span></div><div class="welcome">'+steps.map(([n,t])=>'<article class="card"><h3>'+n+'</h3>'+create('Create',t)+'</article>').join('')+'</div></section>'+
 '<div class="grid"><section class="card"><h3>Time tracker</h3>'+projectSelect()+'<p data-clock>'+duration(elapsed())+'</p>'+btn(data.timer?'Stop':'Start','timer','class="primary"')+'</section><section class="card"><h3>Upcoming meetings</h3><p>'+new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})+'</p><p class="muted">No calendar connected.</p></section><section class="card"><h3>Total this month</h3><strong>'+data.blocks.filter(b=>new Date(b.start).getMonth()===new Date().getMonth()).length+' activities</strong><div class="heatmap">'+Array.from({length:35},(_,i)=>'<i title="Day '+(i+1)+'"></i>').join('')+'</div></section></div><section class="panel"><h2>Recent recordings</h2><p class="muted">'+(data.recordings.length?data.recordings.map(r=>esc(r.name)).join(' · '):'No recent recordings')+'</p><a href="'+url(5)+'">Open recordings →</a></section>';
 }
 if(route===1){
 const now=new Date(),start=new Date(now);start.setHours(0,0,0,0);start.setDate(start.getDate()-(start.getDay()+6)%7+weekOffset*7);
 const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return d});
 const blocks=data.blocks.filter(b=>b.start>=+start&&b.start<+start+7*86400000);
 return '<div class="toolbar"><h1>Activity</h1><div class="row">'+btn('‹','prev')+btn('This week','today')+btn('›','next')+'</div></div><p class="muted">Week total '+duration(blocks.reduce((a,b)=>a+b.end-b.start,0))+'</p><div class="week">'+days.map(d=>'<section class="day"><strong>'+d.toLocaleDateString(undefined,{weekday:'short',day:'numeric'})+'</strong>'+blocks.filter(b=>new Date(b.start).toDateString()===d.toDateString()).map(b=>'<div class="block">'+esc(proj(b.project))+'<br>'+duration(b.end-b.start)+'</div>').join('')+'<button data-day="'+(+d)+'">+ Time block</button></section>').join('')+'</div>';
 }
 if(route===2){
 const tasks=data.tasks.filter(t=>t.name.toLowerCase().includes(filter.toLowerCase())&&(!projectFilter||t.project===projectFilter)&&(!priorityFilter||t.priority===priorityFilter));
 return '<div class="toolbar"><h1>Tasks</h1>'+create('New task','task')+'</div><div class="row"><input id="taskSearch" placeholder="Search tasks" value="'+esc(filter)+'">'+projectSelect(projectFilter,'filterProject')+'<select id="filterPriority"><option value="">Any priority</option>'+['Low','Normal','High','Urgent'].map(p=>'<option '+(p===priorityFilter?'selected':'')+'>'+p+'</option>').join('')+'</select>'+btn(list?'Kanban':'List view','list')+'</div><div class="'+(list?'panel':'board')+'">'+statuses.map((s,i)=>'<section class="column" data-status="'+s+'"><strong><i class="dot" style="background:'+colors[i]+'"></i>'+s+'</strong>'+tasks.filter(t=>t.status===s).map(t=>'<article class="task" draggable="true" data-task="'+t.id+'">'+esc(t.name)+'<p class="muted">'+esc(t.priority)+'</p><select data-move="'+t.id+'">'+statuses.map(st=>'<option '+(st===s?'selected':'')+'>'+st+'</option>').join('')+'</select></article>').join('')+'<button data-task-new="'+s+'">+ New task</button></section>').join('')+'</div>';
 }
 if(route===3||route===4||route===6){
 const type=route===3?'project':route===4?'client':'document',arr=data[type+'s'];
 const desc=route===3?'Create a project to organize everything you’re working on.':route===4?'Create a client to organize everything you’re working on with them.':'Estimates, proposals, agreements, docs and invoices appear here.';
 return '<div class="toolbar"><h1>'+labels[route]+'</h1>'+create('Create',type)+'</div>'+(arr.length?'<div class="grid">'+arr.map(x=>'<article class="card"><h3>'+esc(x.name)+'</h3><p class="muted">'+esc(x.email||x.stage||x.kind||'')+'</p><p>'+esc(x.client?data.clients.find(c=>c.id===x.client)?.name:'')+'</p>'+(x.body?'<p>'+esc(x.body)+'</p>':'')+'</article>').join('')+'</div>':empty('No '+type+'s yet',desc,type,'Create'));
 }
 if(route===5)return '<h1>Recordings</h1><section class="panel"><h2>Record, share, and stay in sync</h2><p class="muted">Import video files to organize them in this browser workspace.</p>'+btn('Import videos','import','class="primary"')+'</section><div class="grid">'+data.recordings.map(r=>'<article class="card"><h3>'+esc(r.name)+'</h3><p class="muted">'+esc(r.date)+'</p>'+btn('Play','play','data-id="'+r.id+'"')+'</article>').join('')+'</div>';
}
function projectSelect(value='',id='timerProject'){return '<select id="'+id+'"><option value="">'+(id==='filterProject'?'All projects':'Project')+'</option>'+data.projects.map(p=>'<option value="'+p.id+'" '+(value===p.id?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select>'}
function field(label,name,type='text',required=true){return '<label>'+label+'<input name="'+name+'" type="'+type+'" '+(required?'required':'')+'></label>'}
function selectField(label,name,opts){return '<label>'+label+'<select name="'+name+'">'+opts+'</select></label>'}
function options(a){return a.map(x=>'<option>'+esc(x)+'</option>').join('')}
function openCreate(type,status='',day=0){
 let fields=field(type[0].toUpperCase()+type.slice(1)+' name','name');
 if(type==='client')fields+=field('Email','email','email');
 if(type==='project')fields+=selectField('Client','client','<option value="">No client</option>'+data.clients.map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join(''))+field('Estimated budget','budget','number',false)+field('Hourly rate','rate','number',false)+selectField('Stage','stage',options(['Negotiation','Planning','Working','Closure']))+field('Start date','start','date',false)+field('Due date','due','date',false);
 if(type==='task')fields+=selectField('Project','project','<option value="">No project</option>'+data.projects.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join(''))+selectField('Status','status',statuses.map(s=>'<option '+(s===status?'selected':'')+'>'+s+'</option>').join(''))+selectField('Priority','priority',options(['Normal','Low','High','Urgent']));
 if(type==='document')fields+=selectField('Type','kind',options(['Document','Invoice','Proposal','Agreement']))+'<label>Content<textarea name="body" rows="5"></textarea></label>';
 if(type==='block')fields=selectField('Project','project','<option value="">No project</option>'+data.projects.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('') )+'<label>Start<input name="start" type="datetime-local" required value="'+localDate(day||Date.now())+'"></label><label>End<input name="end" type="datetime-local" required value="'+localDate((day||Date.now())+3600000)+'"></label>';
 modal.innerHTML='<form><h2>New '+(type==='block'?'time block':type)+'</h2>'+fields+'<div class="row"><button type="button" data-act="close">Cancel</button><button class="primary">Create</button></div></form>';
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();const obj=Object.fromEntries(new FormData(e.target));obj.id=uid();if(type==='block'){obj.start=+new Date(obj.start);obj.end=+new Date(obj.end);if(obj.end<=obj.start){alert('End must be after start.');return}data.blocks.push(obj)}else data[type+'s'].push(obj);save();modal.close();render()};
 modal.showModal();
}
function localDate(t){const d=new Date(t);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function timer(){
 if(data.timer){data.blocks.push({...data.timer,end:Date.now()});data.timer=null}
 else data.timer={id:uid(),start:Date.now(),project:document.querySelector('#timerProject')?.value||''};
 save();render();
}
function videoDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('briefready-videos',1);r.onupgradeneeded=()=>r.result.createObjectStore('videos');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function importVideo(){
 const input=document.createElement('input');input.type='file';input.accept='video/*';input.multiple=true;input.onchange=async()=>{
  try{const db=await videoDB();for(const f of input.files){const id=uid();await new Promise((res,rej)=>{const tx=db.transaction('videos','readwrite');tx.objectStore('videos').put(f,id);tx.oncomplete=res;tx.onerror=rej});data.recordings.push({id,name:f.name,date:new Date().toLocaleDateString()})}db.close();save();render()}catch{alert('Could not store the video in this browser.')}
 };input.click();
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.create){openCreate(b.dataset.create);return}
 if(b.dataset.taskNew){openCreate('task',b.dataset.taskNew);return}
 if(b.dataset.day){openCreate('block','',Number(b.dataset.day));return}
 const a=b.dataset.act;if(!a)return;
 if(a==='close'){modal.close();return}
 if(a==='timer'){timer();return}
 if(a==='import'){importVideo();return}
 if(a==='play'){const db=await videoDB(),r=db.transaction('videos').objectStore('videos').get(b.dataset.id);r.onsuccess=()=>{if(!r.result)return;const src=URL.createObjectURL(r.result);modal.innerHTML='<video controls style="width:100%" src="'+src+'"></video>'+btn('Close','close');modal.addEventListener('close',()=>URL.revokeObjectURL(src),{once:true});modal.showModal();db.close()};return}
 if(a==='menu')menu=!menu;
 if(a==='mobileNav')mobileNav=!mobileNav;
 if(a==='drawer')drawer=!drawer;
 if(a==='theme'){data.theme=data.theme==='dark'?'light':'dark';save()}
 if(a==='collapse'){collapsed=!collapsed;document.body.classList.toggle('collapsed',collapsed)}
 if(a==='prev')weekOffset--;if(a==='next')weekOffset++;if(a==='today')weekOffset=0;if(a==='list')list=!list;
 if(a==='search'){modal.innerHTML='<form><h2>Search workspace</h2><input id="searchPages" placeholder="Search pages" autofocus><div id="results"></div>'+btn('Cancel','close')+'</form>';const fill=()=>{const q=modal.querySelector('input').value.toLowerCase();modal.querySelector('#results').innerHTML=labels.map((n,i)=>n.toLowerCase().includes(q)?'<a style="display:block;padding:8px" href="'+url(i)+'">'+n+'</a>':'').join('')};modal.querySelector('input').oninput=fill;fill();modal.querySelector('#results').onclick=()=>modal.close();modal.showModal();return}
 render();
});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.move){const x=data.tasks.find(x=>x.id===t.dataset.move);if(x)x.status=t.value;save();render()}if(t.id==='filterProject'){projectFilter=t.value;render()}if(t.id==='filterPriority'){priorityFilter=t.value;render()}});
document.addEventListener('input',e=>{if(e.target.id==='taskSearch'){const pos=e.target.selectionStart;filter=e.target.value;render();const t=document.querySelector('#taskSearch');t.focus();t.setSelectionRange(pos,pos)}});
document.addEventListener('dragstart',e=>{if(e.target.dataset.task)e.dataTransfer.setData('text/plain',e.target.dataset.task)});
document.addEventListener('dragover',e=>{if(e.target.closest('[data-status]'))e.preventDefault()});
document.addEventListener('drop',e=>{const col=e.target.closest('[data-status]');if(!col)return;e.preventDefault();const t=data.tasks.find(x=>x.id===e.dataTransfer.getData('text/plain'));if(t){t.status=col.dataset.status;save();render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mobileNav){mobileNav=false;render()}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();document.querySelector('[data-act="search"]').click()}});
setInterval(()=>document.querySelectorAll('[data-clock]').forEach(el=>el.textContent=duration(elapsed())),1000);
render();

