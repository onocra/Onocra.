// Normalized, evidence-approved inputs only. No raw-string guessing.
export function grade(rule, input) {
 if (!input || input.approved !== true || !input.basis || !input.source) return null;
 const x=input.value;
 if (!Number.isFinite(x)) return null;
 if(rule.rule==='technology') return Number.isInteger(x)&&x>=1&&x<=5?x:null;
 if(x<0 || (x===0 && !['wireless','osYears','securityYears','cpu','gpu','sustained'].includes(rule.id))) return null;
 if(rule.rule==='lower') return 5-rule.bands.filter(n=>x>n).length;
 return 1+rule.bands.filter(n=>x>=n).length;
}
export function assess(dictionary, existing, proposed, {profile='adult',priority,missingPolicy='hold'}={}) {
 if(!['hold','symmetric-preview'].includes(missingPolicy)) throw Error('Unknown missing policy');
 const missing=[],rows=[];
 for(const group of dictionary.groups){
  const w=group.profiles[priority]??group.profiles[profile]??group.items.map(i=>i.weight);
  if(w.length!==group.items.length||Math.abs(w.reduce((a,b)=>a+b,0)-100)>1e-8)throw Error('Invalid weights');
  let a=0,b=0,used=0;
  const features=group.items.map((r,i)=>{
   const x=existing[r.id],y=proposed[r.id];
   const ga=grade(r,x),gb=grade(r,y);
   const comparable=ga!==null&&gb!==null&&x.basis===y.basis;
   if(comparable){a+=ga*w[i];b+=gb*w[i];used+=w[i];}
   else missing.push({id:r.id,group:group.name,reason:ga===null||gb===null?'missing-or-unapproved':'incompatible-basis'});
   return {id:r.id,existing:ga,proposed:gb,comparable,weight:w[i]};
  });
  const leap=used>0&&(used===100||missingPolicy==='symmetric-preview')?(b-a)/used/4*100:null;
  rows.push({area:group.area,name:group.name,weight:group.weight,coverage:used,features,leap,contribution:leap===null?null:leap*group.weight/100});
 }
 const complete=rows.every(r=>r.coverage===100);
 return {release:'internal-pilot',complete,rows,missing,total:complete?rows.reduce((s,r)=>s+r.contribution,0):null,previewTotal:rows.every(r=>r.contribution!==null)?rows.reduce((s,r)=>s+r.contribution,0):null};
}
