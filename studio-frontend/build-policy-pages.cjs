/* Generate standalone reading pages from the workspace policy text. */
/* eslint-disable @typescript-eslint/no-require-imports */
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'policies.js'),'utf8');
const prefix=source.slice(0,source.indexOf('let selectedPolicy'));
const documents=JSON.parse(vm.runInNewContext(prefix+'; JSON.stringify(policyDocuments)'));
const filenames={terms:'terms.html',privacy:'privacy.html',consent:'consent.html',storage:'storage.html',ai:'ai-policy.html',acceptable:'acceptable-use.html'};
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('BriefRead','BriefReady');
const links=id=>Object.entries(documents).map(([key,doc])=>'<a href="'+filenames[key]+'" '+(key===id?'aria-current="page"':'')+'>'+escape(doc.title)+'</a>').join('');
function page(title,body,id){
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(title)+' — BriefReady</title><link rel="icon" href="mark.svg"><link rel="stylesheet" href="policy-pages.css"><script defer src="policy-pages.js"></script></head><body><header><button class="policy-back" id="policyBack" type="button">← <span>Back</span></button><a class="brand" href="index.html"><img src="mark.svg" alt="">BriefReady</a><a href="index.html">Product site</a></header><main><nav aria-label="Policy documents"><a href="policies.html" '+(!id?'aria-current="page"':'')+'>All policies</a>'+links(id)+'</nav><article>'+body+'</article></main><footer>© BriefReady</footer></body></html>';
}
for(const [id,doc] of Object.entries(documents)){
  const body='<p class="kicker">BriefReady policies</p><h1>'+escape(doc.title)+'</h1><p class="summary">'+escape(doc.summary)+'</p>'+
    doc.sections.map(([title,text],i)=>'<section id="section-'+(i+1)+'"><h2>'+escape(title)+'</h2><p>'+escape(text)+'</p></section>').join('');
  fs.writeFileSync(path.join(__dirname,filenames[id]),page(doc.title,body,id));
}
fs.writeFileSync(path.join(__dirname,'policies.html'),page('Policies','<p class="kicker">BriefReady</p><h1>Policies &amp; terms</h1><p class="summary">Read the policies that apply to your workspace.</p><div class="policy-list">'+Object.entries(documents).map(([id,doc])=>'<a href="'+filenames[id]+'"><strong>'+escape(doc.title)+'</strong><span>'+escape(doc.summary)+'</span></a>').join('')+'</div>'));
