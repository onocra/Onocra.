import {partialVM} from './partialVM.mjs';
import { assess } from './engine.mjs';
import { guidance } from './guidance.mjs';
const areas=['performance','camera','battery','display','software','connectivity'];
const profiles={adult:[25,20,15,15,10,15],elder:[10,10,20,20,25,15],child:[15,10,20,15,25,15],teen:[25,20,15,15,15,10]};
const featureWeights={adult:[20/60,15/60,10/60,15/60],elder:[.1,.3,.35,.25],child:[.15,.25,.35,.25],teen:[.3,.25,.25,.2],photo:[.6,.15,.1,.15],creator:[.45,.25,.15,.15],security:[.1,.15,.55,.2],travel:[.25,.15,.2,.4]};
const batteryWeights={adult:[.6,.4],elder:[.8,.2],child:[.7,.3],teen:[.6,.4],gaming:[.6,.4],travel:[.75,.25],creator:[.65,.35]};
const journeys={explore:[.4,.2,.4],buy:[.2,.35,.45],upgrade:[.35,.3,.35]};
const weighted=(v,w)=>v.reduce((s,x,i)=>s+x*w[i],0);
const positive=x=>Number.isFinite(x)&&x>0;
const validGrade=x=>Number.isFinite(x)&&x>=1&&x<=5;
export function relativeValue(a,b,pa,pb){return validGrade(a)&&validGrade(b)&&positive(pa)&&positive(pb)?100*(b/pb)/(a/pa+b/pb):null;}
export function areaGrades(gl){
 if(!gl.complete||gl.total===null)return null;
 const groups=gl.rows.map(r=>({name:r.name,area:r.area,weight:r.weight,a:weighted(r.features.map(f=>f.existing),r.features.map(f=>f.weight/100)),b:weighted(r.features.map(f=>f.proposed),r.features.map(f=>f.weight/100))}));
 if(groups.some(g=>!validGrade(g.a)||!validGrade(g.b)))return null;
 const result={};for(const area of areas){const rows=groups.filter(g=>g.area===area),sum=rows.reduce((s,g)=>s+g.weight,0);result[area]=['a','b'].map(k=>rows.reduce((s,g)=>s+g[k]*g.weight,0)/sum);}
 result.batteryGroups=['endurance','charging'].map(n=>{const g=groups.find(g=>g.name===n);return [g.a,g.b];});return result;
}
export function computeVM(g,prices,profile='adult'){
 if(!g||!prices||!positive(prices.existing)||!positive(prices.proposed)||prices.comparable!==true)return null;
 const {existing:a,proposed:b}=prices;const fw=featureWeights[profile]??featureWeights.adult,bw=batteryWeights[profile]??batteryWeights.adult;
 const f=[0,1].map(i=>weighted(['camera','display','software','connectivity'].map(k=>g[k][i]),fw));
 const bat=[0,1].map(i=>weighted(g.batteryGroups.map(x=>x[i]),bw));
 const parts=[100*a/(a+b),relativeValue(...g.performance,a,b),relativeValue(...f,a,b),relativeValue(...bat,a,b)];
 return parts.some(x=>x===null)?null:{parts,total:weighted(parts,[.4,.25,.25,.1])};
}
// Draft ISR conversion: grade 1 = 0, grade 5 = 100. Practical scores must be independently verified.
export function computeISR(g,{profile='adult',priorities,practical}={}){
 if(!g||!Array.isArray(priorities)||!priorities.length||priorities.some(k=>!areas.includes(k))||!Array.isArray(practical)||practical.length!==2||practical.some(x=>x?.verified!==true||!Number.isFinite(x.score)||x.score<0||x.score>100))return null;
 const pw=profiles[profile];if(!pw)return null;
 const keys=[...new Set(priorities)];const score=x=>(x-1)*25;
 return [0,1].map(i=>.5*keys.reduce((s,k)=>s+score(g[k][i]),0)/keys.length+.3*weighted(areas.map(k=>score(g[k][i])),pw.map(x=>x/100))+.2*practical[i].score);
}
export function verdictIndex(gl,vm,isr,journey){const w=journeys[journey];if(!w||!Number.isFinite(gl)||Math.abs(gl)>100||!Number.isFinite(vm)||vm<0||vm>100||!Array.isArray(isr)||isr.length!==2||isr.some(x=>!Number.isFinite(x)||x<0||x>100))return null;return weighted([gl,2*(vm-50),isr[1]-isr[0]],w);}
export function band(v){return v===null?'held':v>=40?'strong-proposed':v>=20?'meaningful-proposed':v>=5?'modest-proposed':v>-5?'comparable':v>-20?'modest-existing':v>-40?'meaningful-existing':'strong-existing';}
export function computeVerdict(dictionary,existing,proposed,options={}){
 const {profile='adult',journey='explore',prices,priorities,practical,requirements,budget,resale,lang='en'}=options;
 const gl=assess(dictionary,existing,proposed,{profile,missingPolicy:options.missingPolicy??'hold'}),g=areaGrades(gl),vm=computeVM(g,prices,profile)??(options.missingPolicy==='symmetric-preview'?partialVM(gl,prices,featureWeights[profile]??featureWeights.adult,batteryWeights[profile]??batteryWeights.adult):null),isr=computeISR(g,{profile,priorities,practical}),notes=guidance(gl,existing,proposed,profile,lang);
 const index=verdictIndex(gl.total,vm?.total,isr,journey),warnings=[];
 const checks=['security','network','essential'];
 for(const k of checks){if(requirements?.[k]==='fail')warnings.push(k+'-failed');else if(requirements?.[k]!=='pass')warnings.push(k+'-unverified');}
 if(notes.warnings.length)warnings.push('security-warning');
 let cost=null;if(journey==='buy'&&positive(prices?.proposed))cost=prices.proposed;
 if(journey==='upgrade'&&positive(prices?.proposed)&&Number.isFinite(resale)&&resale>=0)cost=prices.proposed-resale;
 const budgetStatus=journey==='explore'||!positive(budget)||cost===null?'not-assessed':cost>budget?'above-budget':'within-budget';
 if(budgetStatus==='above-budget')warnings.push('over-budget');
 const status=warnings.some(x=>['network-failed','essential-failed'].includes(x))?'unsuitable':index===null||warnings.some(x=>x.endsWith('-unverified'))?'held':warnings.length?'conditional':'assessed';
 return {release:'internal-pilot',status,index:status==='held'?null:index,interpretation:status==='assessed'?band(index):status,gl,vm,isr,notes,warnings,cost,budgetStatus};
}
