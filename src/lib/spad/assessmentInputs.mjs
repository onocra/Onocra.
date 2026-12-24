import {grade} from './engine.mjs';
// Only explicit, exact-model/market approvals can promote a normalized candidate.
export function assessmentInputs(dictionary,candidates,approvals=[]){
 const inputs={},held=[];
 for(const group of dictionary.groups)for(const rule of group.items){
  const c=candidates[rule.id];
  const matches=c?approvals.filter(a=>a.modelId===c.modelId&&a.market===c.market&&a.id===rule.id):[];
  const a=matches.length===1?matches[0]:null;
  if(a?.approved===true&&c?.source&&a.source===c.source&&a.basis===c.basis&&a.value===c.value&&grade(rule,a)!==null){inputs[rule.id]={value:a.value,basis:a.basis,source:a.source,approved:true};}
  else held.push(rule.id);
 }
 return {inputs,held};
}
