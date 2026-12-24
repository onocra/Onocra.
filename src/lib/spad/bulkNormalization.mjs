// Candidate extraction only; never grants approval or assumes selected configuration.
export function normalizeCandidate(c, selectedGB) {
 const raw=String(c.raw??'').trim(); let value=null,basis=null,options=[];
 const exact=(re)=>{const m=raw.match(re);return m?Number(m[1].replaceAll(',','')):null};
 const unique=(re)=>{const m=[...raw.matchAll(re)];return m.length===1?Number(m[0][1].replaceAll(',','')):null};
 switch(c.id){
 case 'ram': case 'storage': {
 const s=raw.replace(/;\s*microSD.*$/i,'');
 if(/^\d+\s*(?:GB|TB)?(?:\s*\/\s*\d+\s*(?:GB|TB)?)*\s*(?:GB|TB)$/i.test(s)){
 const parts=s.split('/').map(x=>x.trim()); const units=parts.map(x=>x.match(/(GB|TB)$/i)?.[1].toUpperCase());
 if(units.every(Boolean)||new Set(units.filter(Boolean)).size===1){options=parts.map((x,i)=>parseInt(x)*( (units[i]??units.at(-1))==='TB'?1024:1));}
 }
 value=selectedGB===undefined?(options.length===1?options[0]:null):options.includes(selectedGB)?selectedGB:null;basis='nominal-GB';break;}
 case 'capacity':value=exact(/^([\d,]+)\s*mAh(?:\s+typical)?$/i);basis=/typical/i.test(raw)?'typical-mAh':'stated-mAh';break;
 case 'refresh':value=exact(/^(?:up to\s+)?(?:\d+\s*[-–—/]\s*)?(\d+)\s*Hz(?:\s+adaptive)?(?:\s*\(ProMotion\))?$/i);basis='display-Hz';break;
 case 'ppi':value=unique(/\b(\d+)\s*ppi\b/gi);basis='ppi';break;
 case 'hbm':value=unique(/\b([\d,]+)\s*nits?\s+(?:HBM|outdoor(?: peak)?)\b/gi);basis='outdoor-HBM-nits';break;
 case 'wired':case 'wireless': {const re=new RegExp('(?:^|[;])\\s*(\\d+)\\s*W\\s+'+c.id+'\\b','gi');value=unique(re);basis='supported-'+c.id+'-W';break;}
 case 'ip': {const m=raw.match(/^IP(68|67|66|65|55|54)(?:\s*\(manufacturer laboratory rating\))?$/i);value=m?({68:5,67:4,66:3,65:3,55:2,54:2})[m[1]]:null;basis='SPAD-ingress-tier';break;}
 }
 if(!Number.isFinite(value)||value<=0)value=null;
 return {...c,value,basis,options,approved:false,reason:value!==null?'approval-required':options.length>1?'selected-configuration-required':'normalization-or-reference-required'};
}
