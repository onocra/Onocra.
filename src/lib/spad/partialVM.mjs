// Internal pilot only: retain missing groups and original coverage; never issue a total.
export function partialVM(gl, prices, featureWeights, batteryWeights){
 if(!prices?.comparable || ![prices.existing,prices.proposed].every(x=>Number.isFinite(x)&&x>0))return null;
 const group=r=>{const f=r.features.filter(x=>x.comparable&&x.weight>0);const w=f.reduce((s,x)=>s+x.weight,0);return w?{grades:['existing','proposed'].map(k=>f.reduce((s,x)=>s+x[k]*x.weight,0)/w),coverage:w/100}:null;};
 const combine=rows=>{const used=rows.filter(x=>x.result&&x.weight>0);const w=used.reduce((s,x)=>s+x.weight,0);const all=rows.reduce((s,x)=>s+x.weight,0);return w&&all?{grades:[0,1].map(i=>used.reduce((s,x)=>s+x.result.grades[i]*x.weight,0)/w),coverage:used.reduce((s,x)=>s+x.result.coverage*x.weight,0)/all}:null;};
 const area=k=>strictCombine(gl.rows.filter(r=>r.area===k).map(r=>({weight:r.weight,result:group(r)})));
 // Do not redistribute between wholly missing areas or groups in VM.
 const strictCombine=rows=>rows.every(x=>x.result)?combine(rows):null;
 const perf=area("performance");
 const features=strictCombine(['camera','display','software','connectivity'].map((k,i)=>({weight:featureWeights[i],result:area(k)})));
 const battery=strictCombine(['endurance','charging'].map((k,i)=>({weight:batteryWeights[i],result:gl.rows.find(r=>r.name===k)?group(gl.rows.find(r=>r.name===k)):null})));
 const {existing:a,proposed:b}=prices;
 const parts=[100*a/(a+b),...[perf,features,battery].map(r=>r?100*(r.grades[1]/b)/(r.grades[0]/a+r.grades[1]/b):null)];
 return {parts,coverage:[1,perf?.coverage??0,features?.coverage??0,battery?.coverage??0],total:null,partial:true};
}
