import {grade} from './engine.mjs';
// Explicitly opted-in internal pilot; no public approval register mutation.
export function pilotInputs(dictionary,candidates,rows){
 const inputs={};
 for(const rule of dictionary.groups.flatMap(g=>g.items)){
 const c=candidates[rule.id]; if(!c?.source||!c.raw)continue;
 const matches=rows.filter(r=>r.id===c.id&&r.modelId===c.modelId&&r.market===c.market);
 if(matches.length!==1)continue;
 const r=matches[0];
 if((r.reviewStatus??r.reason)!=='evidence-review'||r.source!==c.source||r.raw!==c.raw||r.scope!==c.scope||!r.basis)continue;
 if(!['wifi','bluetooth'].includes(r.id)&&(r.value!==c.value||r.basis!==c.basis))continue;
 const input={value:r.value,basis:r.basis,source:r.regionalVerification?.source??r.source,approved:true};
 if(grade(rule,input)===r.draftGrade&&r.draftGrade!==null)inputs[r.id]=input;
 }
 return inputs;
}
