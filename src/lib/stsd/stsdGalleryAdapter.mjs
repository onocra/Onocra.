// Resolve only unambiguous primary specifications. No inference from missing features.
export function galleryInputs(reading, selection = {}) {
  const fields = new Map((reading?.sections ?? []).flatMap(s => s.groups.flatMap(g => g.fields)).map(f => [f.key, f]));
  const inputs = {}, issues = {};
  const primary = key => String(fields.get(key)?.primary?.value ?? '');
  function put(id, value) { if (Number.isFinite(value) && value > 0) inputs[id] = value; else issues[id] = 'Missing or ambiguous normalized specification'; }
  function unit(text, pattern) { const matches = [...text.matchAll(pattern)]; return matches.length === 1 ? Number(matches[0][1].replaceAll(',', '')) : null; }
  function tier(id, key, value) { if (value) inputs[id] = {tier:value, approved:true, reference:`STSD V1 boundary: ${key}: ${primary(key)}`}; else issues[id] = 'Explicit capability not established'; }
  put('01B.01', selection.ramGB ?? unit(primary('ram'), /^\s*(\d+)\s*GB\s*$/gi));
  put('01B.02', selection.storageGB ?? unit(primary('storage'), /^\s*(\d+)\s*GB\s*$/gi));
  put('03A.01', unit(primary('battery'), /\b([\d,]+)\s*mAh\b/gi));
  put('04A.02', unit(primary('display'), /\b(\d+)\s*ppi\b/gi));
  put('04A.03', unit(primary('refresh'), /\b(\d+)\s*Hz\b/gi));
  const c = primary('connectivity');
  const wifi = [...c.matchAll(/\bWi[- ]?Fi\s*(4|5|6E|6|7)\b/gi)].map(m=>({'4':1,'5':2,'6':3,'6E':4,'7':5}[m[1].toUpperCase()]));
  tier('06B.01','connectivity',Math.max(0,...wifi));
  const bt = unit(c,/\bBluetooth\s*(\d+(?:\.\d+)?)\b/gi);
  tier('06B.02','connectivity',bt===null?null:bt>=6?5:bt>=5.4?4:bt>=5.2?3:bt>=5?2:1);
  const ip = primary('ipRating');
  const ips = [...ip.matchAll(/\bIP(54|55|65|66|67|68)\b/gi)].map(m=>({'54':2,'55':2,'65':3,'66':3,'67':4,'68':5}[m[1]]));
  tier('06A.01','ipRating',Math.max(0,...ips));
  const hbm = unit(primary('brightness'), /\b(?:HBM|outdoor)\s*[:=]?\s*([\d,]+)\s*nits?\b/gi);
  put('04B.01',hbm);
  const charging=primary('charging');
  put('03B.02',unit(charging,/\b(?:wired(?: charging)?)\s*[:=]?\s*([\d,]+)\s*W\b/gi));
  put('03B.03',unit(charging,/\b(?:wireless(?: charging)?)\s*[:=]?\s*([\d,]+)\s*W\b/gi));
  // Only explicit data transfer rates, not USB connector shape or charging rate.
  const usb=unit(c,/\bUSB(?: [\d.]+)?\s*[:=]?\s*(5|10|20|40)\s*Gbps\b/gi);
  if(usb!==null) tier('06B.03','connectivity',usb>=20?5:usb>=10?4:3);
  else if(/\bUSB 2\.0\b/i.test(c)) tier('06B.03','connectivity',2);
  return {inputs, issues, fields: Object.fromEntries(fields)};
}
