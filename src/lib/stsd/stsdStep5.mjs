import { galleryInputs } from './stsdGalleryAdapter.mjs';
import { compare, grade } from './stsdEngine.mjs';
// Internal pilot only. Direction: proposed minus reference.
export function assessStep5(register, proposed, reference) {
  const a=galleryInputs(proposed.reading,proposed.selection);
  const b=galleryInputs(reference.reading,reference.selection);
  const result=compare(register,a.inputs,b.inputs);
  const areas=new Map();
  for(const row of result.rows){
    const area=areas.get(row.area)??{name:row.area,weight:0,points:0,complete:true};
    area.weight+=row.weight;
    if(row.contribution===null) area.complete=false; else area.points+=row.contribution;
    areas.set(row.area,area);
  }
  const summary=[...areas.values()].map(a=>({...a,index:a.complete?a.points/a.weight:null,points:a.complete?a.points:null}));
  return {...result,areas:summary,highlights:summary.filter(a=>a.index!==null&&a.index>=60),features:register.features.map(f=>{const x=grade(f.id,a.inputs[f.id]),y=grade(f.id,b.inputs[f.id]);return {id:f.id,proposed:x,reference:y,comment:x===null?null:f.tiers.find(t=>t.score===x)?.comment??null};}),status:result.total===null?'incomplete':'internal-pilot'};
}
