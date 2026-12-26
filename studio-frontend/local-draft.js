/* Conservative, source-linked first pass for the local studio. */
function buildLocalDraft(source){
  const text=String(source||'').trim();
  const sentences=text.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean);
  const statements=sentences.filter(s=>s.length>=3);
  const classify=s=>/logo|photo|footage|content|asset/i.test(s)?'Content':
    /mobile|responsive|desktop|platform/i.test(s)?'Platform':
    /must|should|can |able to|feature|contact|browse|book|payment/i.test(s)?'Functionality':'Request';
  const evidence=statements.map((s,i)=>({id:'E'+(i+1),category:classify(s),detail:s,source_quote:s,verified:false}));
  const flags={
    has_clear_budget:/(?:₹|\$|€|£|INR\s*|USD\s*)\s*\d/i.test(text),
    has_hard_deadline:/\b(?:by|before|on)\s+(?:\d|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)/i.test(text),
    has_target_audience:/\bfor (?:students|customers|patients|teachers|employees|users|parents|businesses|staff|members)\b/i.test(text),
    has_deliverables:/\b(?:website|app|application|video|campaign|platform|dashboard|site|report|design)\b/i.test(text)
  };
  const gaps=[
    ['Budget range','A budget helps define the scope of the first release.','What budget range should the team plan around?','has_clear_budget'],
    ['Target date','A confirmed date helps establish milestones.','What is the target delivery date?','has_hard_deadline'],
    ['Target audience','Knowing the audience helps guide scope decisions.','Who is the primary audience?','has_target_audience'],
    ['Deliverables','The expected outputs should be explicitly agreed.','What deliverables should be included?','has_deliverables']
  ].filter(([, , ,flag])=>!flags[flag]);
  const vague=sentences.flatMap(s=>{
    const match=s.match(/\b(soon|urgent(?:ly)?|premium|modern|easy|simple|fast|professional|engaging)\b/i);
    return match?[{term:match[0],source_quote:s,reason:'Clarify what this means for the project.'}]:[];
  }).map((x,i)=>({...x,id:'U'+(i+1)}));
  const project_type=/\bwebsite|web site|e-commerce|webshop\b/i.test(text)?'website':
    /\bmobile app|application|app\b/i.test(text)?'mobile application':
    /\bvideo|campaign\b/i.test(text)?'campaign':'project';
  return {
    schema_version:'1.0',request_id:'LOCAL-'+Date.now().toString(36).toUpperCase(),original_request:text,
    decision_gate:{project_type,ambiguity_severity:Math.min(5,1+gaps.length),...flags,has_vague_adjectives:vague.length>0,is_scope_creep_request:false},
    confirmed_items:evidence,unclear_items:vague,
    missing_decisions:gaps.map(([field,why_it_matters],i)=>({id:'M'+(i+1),field,why_it_matters,status:'To be confirmed'})),
    client_questions:gaps.map(([,reason,question],i)=>({id:'Q'+(i+1),question,reason,priority:'medium',source_refs:['M'+(i+1)]})),
    risk_alerts:vague.map((x,i)=>({id:'R'+(i+1),title:'Clarify “'+x.term+'”',severity:'medium',reason:x.reason,source_quote:x.source_quote})),
    definition_of_done:evidence.map((x,i)=>({id:'D'+(i+1),text:'Confirm acceptance criteria for '+x.id+': '+x.detail,derived_from_item_ids:[x.id]})),
    conflicts:[],validation_warnings:['Local first pass. Review all candidate requirements and decisions.'],
    provider_metadata:{provider:'local',model:'Rule-based draft',schema_version:'1.0'}
  };
}
