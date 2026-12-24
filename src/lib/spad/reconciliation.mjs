// Internal review only. Missing or unapproved inputs never become scores.
export function reviewCoverage(dictionary, existing, proposed, grade) {
 const groups=dictionary.groups.map(g=>{
  const items=g.items.map(r=>{
   const a=existing[r.id],b=proposed[r.id];
   const comparable=grade(r,a)!==null&&grade(r,b)!==null&&a.basis===b.basis;
   return {id:r.id,comparable,weight:r.weight};
  });
  return {name:g.name,weight:g.weight,items,coverage:items.filter(x=>x.comparable).reduce((a,x)=>a+x.weight,0)};
 });
 return {groups,weightedCoverage:groups.reduce((a,g)=>a+g.weight*g.coverage/100,0),complete:groups.every(g=>g.coverage===100),publicationApproved:false};
}
