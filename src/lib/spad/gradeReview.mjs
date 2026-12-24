import {grade} from './engine.mjs';
// Offline arithmetic review only: never returns approved engine inputs.
export function reviewGrades(dictionary, candidates){
 const rules=new Map(dictionary.groups.flatMap(g=>g.items.map(r=>[r.id,r])));
 return candidates.map(c=>{
  const r=rules.get(c.id);
  const scope=c.scope?.toLowerCase();
  const compatible=scope===c.market.toLowerCase()||['common','global','international'].includes(scope)||(c.market==='DE'&&['eu','uk/eu'].includes(scope))||(c.market==='UK'&&['uk/eu','uk and au'].includes(scope));
  const draftGrade=r?grade(r,{...c,approved:true}):null;
  return {...c,approved:false,draftGrade,reviewStatus:!compatible?'regional-scope-review':draftGrade===null?'invalid-grade': ['ram','storage'].includes(c.id)?'configuration-review':'evidence-review'};
 });
}
export function compareDraft(a,b){
 if(!a||!b||a.market!==b.market||a.id!==b.id||a.basis!==b.basis||a.reviewStatus!=='evidence-review'||b.reviewStatus!=='evidence-review'||a.draftGrade===null||b.draftGrade===null)return null;
 return {id:a.id,leap:(b.draftGrade-a.draftGrade)*25,approved:false};
}
