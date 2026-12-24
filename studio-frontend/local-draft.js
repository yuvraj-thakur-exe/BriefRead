/* Conservative, multi-language & any-request source-linked first pass for the local studio. */
function countDraftTokens(text){
  const t=String(text||'').trim();
  if(!t)return 0;
  if(/[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F]/.test(t)){
    if(typeof Intl!=='undefined'&&typeof Intl.Segmenter==='function'){
      try{
        const seg=new Intl.Segmenter(undefined,{granularity:'word'});
        let n=0;for(const p of seg.segment(t)){if(p.isWordLike)n++;}
        if(n>0)return n;
      }catch{}
    }
    const m=t.match(/[\p{L}\p{N}_]+/gu);
    if(m)return m.length;
  }
  return t.split(/\s+/).filter(Boolean).length;
}
function buildLocalDraft(source){
  const text=String(source||'').trim();
  const sentences=text.split(/(?<=[.!?।॥。？！؟])\s+|\n+|(?<=[。？！])\s*/u).map(s=>s.trim()).filter(Boolean);
  const statements=sentences.filter(s=>s.length>=3);
  const classify=s=>/(?:logo|photo|footage|content|asset|फोटो|लोगो|सामग्री|चित्र|imagen|foto|contenido|画像|写真|صورة)/iu.test(s)?'Content':
    /(?:mobile|responsive|desktop|platform|ios|android|मोबाइल|प्लेटफॉर्म|móvil|téléphone|جوال|モバイル|スマホ)/iu.test(s)?'Platform':
    /(?:must|should|can |able to|feature|contact|book|payment|चाहिए|करना|सुविधा|बुकिंग|भुगतान|necesita|función|reserva|pago|يجب|حجز|دفع|必要|機能|予約)/iu.test(s)?'Functionality':'Request';
  const evidence=statements.map((s,i)=>({id:'E'+(i+1),category:classify(s),detail:s,source_quote:s,verified:false}));
  const flags={
    has_clear_budget:/(?:₹|\$|€|£|¥|元|円|INR\s*|USD\s*|बजट|रुपये|लाख|presupuesto|ميزانية|予算)\s*[\d\u0966-\u096F\u0660-\u0669]?/iu.test(text)&&/[\d\u0966-\u096F\u0660-\u0669]/.test(text),
    has_hard_deadline:/(?:\b(?:by|before|on)\s+(?:\d|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)|\d+\s*(?:दिन|हफ्ते|सप्ताह|महीने|días|semanas|meses|jours|semaines|日|週間|ヶ月)|कल|अगले\s*(?:हफ्ते|महीने)|mañana|来週|غدا)/iu.test(text),
    has_target_audience:/(?:\bfor\s+(?:students|customers|patients|teachers|employees|users|parents|businesses|staff|members)|ग्राहक|मरीज़|छात्र|यूज़र|clientes|usuarios|estudiantes|pacientes|顧客|ユーザー|العملاء)/iu.test(text),
    has_deliverables:/(?:website|app|application|video|campaign|platform|dashboard|site|report|design|note|draft|वेबसाइट|ऐप|वीडियो|डिज़ाइन|बैनर|sitio\s+web|aplicación|diseño|موقع|تطبيق|サイト|アプリ|動画|网站|应用)/iu.test(text)
  };
  const gaps=[
    ['Budget range','A budget helps define the scope of the first release.','What budget range should the team plan around?','has_clear_budget'],
    ['Target date','A confirmed date helps establish milestones.','What is the target delivery date?','has_hard_deadline'],
    ['Target audience','Knowing the audience helps guide scope decisions.','Who is the primary audience?','has_target_audience'],
    ['Deliverables','The expected outputs should be explicitly agreed.','What deliverables should be included?','has_deliverables']
  ].filter(([, , ,flag])=>!flags[flag]);
  const vague=sentences.flatMap(s=>{
    const match=s.match(/(?:soon|urgent(?:ly)?|premium|modern|easy|simple|fast|professional|engaging|जल्दी|फटाफट|तुरंत|बढ़िया|अच्छा|मस्त|मॉडर्न|सिंपल|प्रीमियम|jaldi|badhiya|moderno|rápido|urgente|rapide|moderne|سريع|عاجل|モダン|シンプル|すぐ)/iu);
    return match?[{term:match[0],source_quote:s,reason:'Clarify what this means for the project.'}]:[];
  }).map((x,i)=>({...x,id:'U'+(i+1)}));
  const project_type=/(?:website|web\s*site|e-?commerce|webshop|वेबसाइट|sitio\s+web|موقع|サイト|网站)/iu.test(text)?'website':
    /(?:mobile\s+app|application|app|ऐप|एप्प|aplicación|تطبيق|アプリ|应用)/iu.test(text)?'mobile application':
    /(?:video|campaign|वीडियो|रील|فيديو|動画|视频)/iu.test(text)?'campaign':'project';
  const tokenCount=countDraftTokens(text);
  return {
    schema_version:'1.0',request_id:'LOCAL-'+Date.now().toString(36).toUpperCase(),original_request:text,
    decision_gate:{project_type,ambiguity_severity:Math.min(5,Math.max(1,(tokenCount<6?3:1)+gaps.length)),...flags,has_vague_adjectives:vague.length>0,is_scope_creep_request:false},
    confirmed_items:evidence,unclear_items:vague,
    missing_decisions:gaps.map(([field,why_it_matters],i)=>({id:'M'+(i+1),field,why_it_matters,status:'To be confirmed'})),
    client_questions:gaps.map(([,reason,question],i)=>({id:'Q'+(i+1),question,reason,priority:'medium',source_refs:['M'+(i+1)]})),
    risk_alerts:vague.map((x,i)=>({id:'R'+(i+1),title:'Clarify “'+x.term+'”',severity:'medium',reason:x.reason,source_quote:x.source_quote})),
    definition_of_done:evidence.map((x,i)=>({id:'D'+(i+1),text:'Confirm acceptance criteria for '+x.id+': '+x.detail,derived_from_item_ids:[x.id]})),
    conflicts:[],validation_warnings:['Local first pass. Review all candidate requirements and decisions.'],
    provider_metadata:{provider:'local',model:'Rule-based draft',schema_version:'1.0'}
  };
}
