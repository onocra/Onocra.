// Offline draft coverage only. No approval or public scoring authority.
export function coverageReview(rows){
 const markets=new Map();
 for(const r of rows){
  if((r.reviewStatus??r.reason)!=='evidence-review'||!r.source||!r.basis||!Number.isInteger(r.draftGrade)||r.draftGrade<1||r.draftGrade>5)continue;
  if(!markets.has(r.market))markets.set(r.market,new Map());
  const models=markets.get(r.market);if(!models.has(r.modelId))models.set(r.modelId,new Map());
  const fields=models.get(r.modelId),key=JSON.stringify([r.id,r.basis]);
  if(fields.has(key))throw Error('Duplicate draft evidence: '+r.modelId+key);
  fields.set(key,r.draftGrade);
 }
 return Object.fromEntries([...markets].map(([market,models])=>{
  const list=[...models.values()],histogram={};let comparable=0;
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
   const n=[...list[i].keys()].filter(k=>list[j].has(k)).length;
   histogram[n]=(histogram[n]??0)+1;if(n)comparable++;
  }
  return [market,{models:list.length,records:list.reduce((s,v)=>s+v.size,0),pairs:list.length*(list.length-1)/2,comparable,histogram,approved:false}];
 }));
}
