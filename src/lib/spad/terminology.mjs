// Exact register lookup; no candidate grants scoring approval.
export function resolveTerminology(candidate, register) {
 const raw=String(candidate.raw??'');
 const terms=register.terms.filter(r=>r.raw===raw);
 const processor=candidate.id==='chipset'?register.processors.filter(r=>r.raw===raw):[];
 let value=candidate.value??null,basis=candidate.basis??null;
 if(candidate.id==='refresh') {
  const m=raw.match(/^\s*(\d+)\s*[–—-]\s*(\d+)\s*Hz(?:\s+adaptive)?\s*$/i);
  if(m&&+m[1]>0&&+m[2]>=+m[1]) {value=+m[2];basis='display-Hz';}
 }
 if(candidate.id==='ip') {
  const m=raw.match(/^\s*IP(68|67|66|65|55|54)\s*$/i);
  if(m){value=({68:5,67:4,66:3,65:3,55:2,54:2})[m[1]];basis='SPAD-ingress-tier';}
 }
 return {...candidate,value,basis,approved:false,registerMatches:terms,processorCandidates:processor,reason:value===null?'normalization-or-reference-required':'approval-required'};
}
export function reconcileTerminology(result,register){
 const candidates=Object.fromEntries(Object.entries(result.candidates).map(([id,c])=>[id,resolveTerminology(c,register)]));
 return {...result,candidates,inputs:{},missing:result.missing.map(m=>({...m,reason:candidates[m.id]?.reason??m.reason}))};
}
