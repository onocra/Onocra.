// Internal pilot. References must be independently reviewed before approval.
const positive=x=>Number.isFinite(x)&&x>0;
const text=x=>typeof x==='string'&&x.trim().length>0;
const approved=x=>x?.approved===true&&text(x.source);
const input=(value,basis,source)=>({value,basis,source,approved:true});
export function benchmarkInput(m,r){
 if(!approved(m)||!approved(r)||m.contextVerified!==true||!positive(m.value)||!positive(r.value))return null;
 const keys=['test','version','metric','unit','protocol'];
 if(!keys.every(k=>text(m[k])&&m[k]===r[k])||!text(r.id)||!text(m.modelId)||!text(m.market))return null;
 if(!['single','multi','gpu','sustained'].includes(m.metric))return null;
 return input(100*m.value/r.value,JSON.stringify([r.id,...keys.map(k=>r[k])]),m.source+'; '+r.source);
}
export function cpuComposite(single,multi,singleWeight){
 if(!approved(single)||!approved(multi)||!Number.isFinite(singleWeight)||singleWeight<0||singleWeight>1||!Number.isFinite(single.value)||!Number.isFinite(multi.value))return null;
 const grade=x=>1+[40,60,75,90].filter(t=>x>=t).length;
 // Fractional grade: do not feed into the current attainment-based CPU rule.
 return {grade:grade(single.value)*singleWeight+grade(multi.value)*(1-singleWeight),basis:JSON.stringify([single.basis,multi.basis,singleWeight]),source:single.source+'; '+multi.source,approved:false,reason:'composite-grade-engine-adapter-required'};
}
export function osInput(m,r){
 if(!approved(m)||!approved(r)||!text(r.id)||!text(m.ecosystem)||m.ecosystem!==r.ecosystem||!Array.isArray(r.generations)||new Set(r.generations).size!==r.generations.length)return null;
 const i=r.generations.indexOf(m.generation);
 return i<0?null:input(Math.max(1,5-i),'os-currency:'+r.id,m.source+'; '+r.source);
}
function date(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s?d:null;}
export function supportInput(m,asOf){
 if(!approved(m)||!['osYears','securityYears'].includes(m.metric)||!text(m.modelId)||!text(m.market))return null;
 const end=date(m.endDate),now=date(asOf);if(!end||!now)return null;
 // Completed calendar years remaining; expired support is zero, unknown is null.
 let years=end.getUTCFullYear()-now.getUTCFullYear();
 if(end.getUTCMonth()<now.getUTCMonth()||(end.getUTCMonth()===now.getUTCMonth()&&end.getUTCDate()<now.getUTCDate()))years--;
 return {...input(Math.max(0,years),m.metric+':calendar-years:'+asOf,m.source),expired:+end<=+now};
}
