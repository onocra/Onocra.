// Draft-only resolution; never produces approved scoring inputs.
export function resolveExtended(r){
 const base={modelId:r.modelId,market:r.market,id:r.id,raw:r.raw,source:r.source,scope:r.scope,approved:false,draftGrade:null,basis:null};
 if(r.status!=='candidate')return {...base,reason:r.status};
 const v=String(r.candidate);
 const maps={wifi:{'7':5,'6E':4,'6':3,'5':2,'4':1},bluetooth:{'6':5,'6.0':5,'5.4':4,'5.3':3,'5.2':3,'5.1':2,'5.0':2}};
 if(r.id==='cpu'||r.id==='gpu')return {...base,measurements:r.measurements,reason:'verified-test-context-and-reference-required'};
 if(r.id==='os')return {...base,reason:'current-generation-reference-required'};
 if(r.id==='chipset')return {...base,provisionalTier:r.candidate,reason:'processor-classification-approval-required'};
 const g=maps[r.id]?.[v];
 const scope=String(r.scope).toLowerCase();
 const compatible=scope===r.market.toLowerCase()||['common','global','international'].includes(scope)||(r.market==='DE'&&['eu','uk/eu'].includes(scope))||(r.market==='UK'&&['uk/eu','uk and au'].includes(scope));
 return {...base,value:g??null,normalizedStandard:g?v:null,draftGrade:g??null,basis:g?`SPAD-${r.id}-tier`:null,reason:!g?'unmapped-standard':!r.source?'source-required':!compatible?'regional-scope-review':'evidence-review'};
}
