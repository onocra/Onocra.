import {pilotInputs} from './pilotPolicy.mjs';
import {assessmentInputs} from './assessmentInputs.mjs';
import {observedComparison} from './observedComparison.mjs';
import {reconcileGallery} from './galleryAdapter.mjs';
import {normalizeCandidate} from './bulkNormalization.mjs';
import {computeVerdict} from './verdict.mjs';
import {visitorContext,pricingContext} from './visitorPricing.mjs';
export function livePilot(dictionary, readings, prices, existing, proposed, query, evidence={}){
 const context=visitorContext(query);
 if(!context.market || !existing || !proposed || existing.id===proposed.id)return null;
 const resolve=d=>{
  const reading=readings[d.id]?.[context.market];
  if(!reading)return null;
  const r=reconcileGallery(dictionary,reading,{modelId:d.id,market:context.market});
  // A single URL capacity is not proof of either phone's selected configuration.
  const candidates=Object.fromEntries(Object.entries(r.candidates).map(([id,c])=>[id,normalizeCandidate(c)]));
  const resolved=assessmentInputs(dictionary,candidates,evidence.approvals??[]);
  if(evidence.internalPilot===true)Object.assign(resolved.inputs,pilotInputs(dictionary,candidates,evidence.pilotRows??[]));
  return {...r,candidates,...resolved};
 };
 const a=resolve(existing),b=resolve(proposed);if(!a||!b)return null;
 const pricing=pricingContext(prices,existing,proposed,context);
 const verdict=computeVerdict(dictionary,a.inputs,b.inputs,{missingPolicy:evidence.internalPilot===true?'symmetric-preview':'hold',profile:context.profile??context.explorer??'adult',journey:context.journey,priorities:context.areaPriorities,budget:context.budget,resale:context.resale,lang:context.lang,prices:verifiedPair(evidence.verifiedPrices,existing,proposed,context),practical:evidence.practical,requirements:evidence.requirements});
 const rows=Object.keys(a.candidates).map(id=>({id,existing:a.candidates[id],proposed:b.candidates[id]}));
 return {context,pricing,verdict,rows,observations:observedComparison(rows)};
}

function verifiedPair(p,a,b,c){
 return p?.approved===true&&p.market===c.market&&p.currency===c.currency&&p.existingId===a.id&&p.proposedId===b.id&&p.comparable===true&&p.existingSource&&p.proposedSource?p:undefined;
}
