import {grade} from './engine.mjs';
// Explicit review decisions only. Draft arithmetic is not evidence approval.
export function applyEvidenceDecisions(dictionary, rows, decisions, previous=[]){
 const key=r=>JSON.stringify([r.modelId,r.market,r.id]);
 const rules=new Map(dictionary.groups.flatMap(g=>g.items.map(r=>[r.id,r])));
 const index=new Map(), output=new Map();
 for(const r of rows){const k=key(r);if(index.has(k))throw Error('Ambiguous candidate '+k);index.set(k,r);}
 for(const r of previous){const k=key(r);if(output.has(k))throw Error('Duplicate approval '+k);output.set(k,r);}
 const seen=new Set();
 for(const d of decisions){const k=key(d);if(seen.has(k))throw Error('Duplicate decision '+k);seen.add(k);
  if(!d.reviewer?.trim()||!d.reason?.trim()||!d.reviewedAt||!Number.isFinite(Date.parse(d.reviewedAt)))throw Error('Missing review metadata '+k);
  if(d.decision==='revoke'){output.delete(k);continue;}
  const r=index.get(k),rule=rules.get(d.id);
  if(d.decision!=='approve'||!r||!rule||(r.reviewStatus??r.reason)!=='evidence-review'||!r.source||!r.basis||r.value===undefined||r.value!==d.value||r.source!==d.source||r.basis!==d.basis||grade(rule,{...r,approved:true})!==r.draftGrade||r.draftGrade==null)throw Error('Ineligible or changed evidence '+k);
  output.set(k,{modelId:r.modelId,market:r.market,id:r.id,value:r.value,basis:r.basis,source:r.source,approved:true,reviewer:d.reviewer,reason:d.reason,reviewedAt:d.reviewedAt});
 }
 return [...output.values()];
}
