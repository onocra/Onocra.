// Internal reconciliation only. Extracted candidates never authorize scores.
export const fieldMap={chipset:'chipset',ram:'ram',storage:'storage',cpu:'cpuTest',gpu:'gpuTest',sustained:'sustained',main:'cameras',ultrawide:'cameras',telephoto:'zoom',ois:'cameras',front:'cameras',everyday:'cameraTest',holiday:'cameraTest',video:'videoTest',selfie:'cameraTest',capacity:'battery',activeHours:'enduranceTest',recharge:'fullChargeTest',wired:'charging',wireless:'charging',panel:'display',ppi:'display',refresh:'refresh',hbm:'brightness',os:'software',osYears:'support',securityYears:'support',hardwareSecurity:'security',authentication:'security',systemProtection:'security',userProtection:'security',ip:'ipRating',structure:'dimensions',wifi:'connectivity',bluetooth:'connectivity',usb:'connectivity',additional:'connectivity',network:'network',sim:'sim'};
export function reconcileGallery(dictionary,reading,{modelId,market,selection={}}={}){
 if(!modelId||!market||!Array.isArray(reading?.sections))throw Error('Explicit model, market and CTS reading required');
 const fields=new Map();for(const s of reading.sections)for(const g of s.groups)for(const f of g.fields){if(fields.has(f.key))throw Error('Duplicate CTS field: '+f.key);fields.set(f.key,f);}
 const candidates={},missing=[],inputs={};
 for(const group of dictionary.groups)for(const rule of group.items){
  const id=rule.id,key=fieldMap[id],f=fields.get(key),p=f?.primary,raw=String(p?.value??'');let value=null,basis=null;
  const one=re=>{const m=[...raw.matchAll(re)];return m.length===1?Number(m[0][1].replaceAll(',','')):null;};
  if(id==='ram'||id==='storage'){
   const matches=[...raw.matchAll(/\b(\d+)\s*(GB|TB)\b/gi)].map(m=>Number(m[1])*(m[2].toUpperCase()==='TB'?1024:1));
   const selected=selection[id+'GB'];if(Number.isFinite(selected)&&matches.includes(selected))value=selected;else if(selected===undefined&&/^\s*\d+\s*(GB|TB)\s*$/i.test(raw))value=matches[0];basis='nominal-GB';
  }else if(id==='capacity'){value=one(/^\s*([\d,]+)\s*mAh\s*$/gi);basis='rated-mAh';}
  else if(id==='ppi'){value=one(/\b(\d+)\s*ppi\b/gi);basis='ppi';}
  else if(id==='refresh'){value=one(/^\s*(\d+)\s*Hz\s*$/gi);basis='display-Hz';}
  else if(id==='hbm'){value=one(/\b(?:HBM|outdoor)\s*[:=]?\s*([\d,]+)\s*nits?\b/gi);basis='outdoor-HBM-nits';}
  if(!Number.isFinite(value)||value<=0)value=null;
  const reason=!f?'field-absent':!raw?'primary-absent':value===null?'normalization-or-reference-required':!p.source?'source-missing':'approval-required';
  candidates[id]={id,key,modelId,market,raw,value,basis,source:p?.source??null,scope:p?.scope??null,approved:false,measurements:f?.measurements??[],references:f?.references??[],reason};
  missing.push({id,group:group.name,modelId,market,reason});
 }
 return {release:'internal-pilot',inputs,candidates,missing};
}
