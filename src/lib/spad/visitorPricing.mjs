// Internal pilot: URL context is not evidence. No model-level price authorises VM.
const currencies={US:'USD',UK:'GBP',DE:'EUR'};
const profiles={under13:'child',teen:'teen',young:'adult',adult:'adult',senior:'elder'};
const priorityAreas={battery:'battery',camera:'camera',display:'display',longevity:'software',storage:'performance',gaming:'performance'};
const allowedStatuses=new Set(['Feed reference','Research candidate','Archive reference','Historical fallback']);
const positive=x=>Number.isFinite(x)&&x>0;
const number=s=>typeof s==='string'&&/^\d+(?:\.\d{1,2})?$/.test(s)?Number(s):null;
export function visitorContext(query){
 const p=new URLSearchParams(query),purchase=p.get('purchase'),j=p.get('journey'),who=p.get('who');
 const buyer=j==='buy'||p.get('mode')==='match'||['new','upgrade'].includes(purchase);
 const journey=buyer?(purchase==='upgrade'?'upgrade':purchase==='new'?'buy':null):j==='explore'||['brands','generations','value'].includes(p.get('mode'))?'explore':null;
 const market=p.get('region')||'DE';
 const priorities=[...new Set((p.get('prio')||'').split(',').filter(Boolean))];
 const budget=number(p.get('budget')),resale=number(p.get('resale'));
 return {journey,market:Object.hasOwn(currencies,market)?market:null,currency:Object.hasOwn(currencies,market)?currencies[market]:null,profile:buyer?(Object.hasOwn(profiles,who)?profiles[who]:null):null,explorer:buyer?null:p.get('explorer'),priorities,areaPriorities:[...new Set(priorities.filter(k=>Object.hasOwn(priorityAreas,k)).map(k=>priorityAreas[k]))],unmappedPriorities:priorities.filter(k=>!Object.hasOwn(priorityAreas,k)),priorityDetails:(p.get('prioDetails')||'').split(',').filter(Boolean),budget:journey!=='explore'&&positive(budget)?budget:null,resale:journey==='upgrade'&&resale!==null&&resale>=0?resale:null,storageGB:positive(number(p.get('storageGB')))&&Number.isInteger(number(p.get('storageGB')))?number(p.get('storageGB')):null,lang:p.get('lang')==='de'?'de':'en'};
}
export function indicativePrice(records,device,market){
 const rows=records.filter(r=>r.modelId===device.id&&r.brand===device.brand&&r.region===market);
 if(rows.length!==1)return null;
 const r=rows[0];if(!Object.hasOwn(currencies,market)||r.currency!==currencies[market]||!allowedStatuses.has(r.status)||![r.low,r.median,r.high].every(positive)||r.low>r.median||r.median>r.high)return null;
 return {...r,basis:'model-level-indicative',scoreApproved:false};
}
export function pricingContext(records,existing,proposed,context){
 const a=indicativePrice(records,existing,context.market),b=indicativePrice(records,proposed,context.market);
 // Condition and selected configuration cannot be inferred from model-level rows.
 const difference=a&&b?b.median-a.median:null;
 const percent=difference!==null?100*difference/a.median:null;
 const cost=context.journey==='buy'&&b?b.median:context.journey==='upgrade'&&b&&context.resale!==null?b.median-context.resale:null;
 return {existing:a,proposed:b,difference,percent,cost,budgetStatus:cost===null||context.budget===null?'not-assessed':cost>context.budget?'above-indicative-budget':'within-indicative-budget',basis:'indicative-model-level-only',comparable:false,scoreApproved:false};
}
