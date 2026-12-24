// Inputs are normalized, exact-configuration Gallery values, not raw marketing strings.
const thresholds = {
  '01B.01':[6,8,12,16], '01B.02':[256,512,1000,2000],
  '01C.01':[40,60,75,90], '01C.02':[40,60,75,90], '01C.03':[40,60,75,90],
  '02B.01':[40,60,75,90], '02B.02':[40,60,75,90],
  '03A.02':[9,12,15,18], '05A.02':[1,3,4,5], '05A.03':[1,3,4,5],
  '03A.01':[4000,4500,5000,6000], '03B.02':[25,45,65,100],
  '03B.03':[10,20,30,50], '04A.02':[250,300,350,450],
  '04A.03':[60,90,120,144], '04B.01':[600,1000,1500,2000]
};
export function grade(id, value) {
  if (value && typeof value === 'object') {
    const categorical = ['01A.01','02A.01','02A.02','02A.03','02A.04','04A.01','05A.01','05B.01','06A.01','06A.02','06B.01','06B.02','06B.03','06B.04','06C.01','06C.02'];
    return categorical.includes(id) && value.approved === true && typeof value.reference === 'string' && value.reference.trim() && Number.isInteger(value.tier) && value.tier >= 1 && value.tier <= 5 ? value.tier : null;
  }
  if (!Number.isFinite(value) || value < 0) return null;
  if (value === 0 && !['01C.01','01C.02','01C.03','02B.01','02B.02','05A.02','05A.03'].includes(id)) return null;
  if (id === '03B.01') return value <= 30 ? 5 : value <= 45 ? 4 : value <= 60 ? 3 : value <= 90 ? 2 : 1;
  const limits = thresholds[id];
  return limits ? 1 + limits.filter(n => value >= n).length : null;
}
export function compare(register, a, b) {
  const groups = new Map();
  for (const f of register.features) {
    const g = groups.get(f.subparameter) ?? {area:f.area, weight:f.weight, a:0,b:0, missing:[]};
    const x = grade(f.id,a[f.id]), y = grade(f.id,b[f.id]);
    if (x === null || y === null) g.missing.push(f.id);
    else {g.a += x*f.internalWeight; g.b += y*f.internalWeight;}
    groups.set(f.subparameter,g);
  }
  const rows = [...groups].map(([name,g])=>({...g,name,index:g.missing.length?null:(g.a-g.b)/4*100, contribution:g.missing.length?null:(g.a-g.b)/4*100*g.weight}));
  return {rows,total:rows.some(r=>r.contribution===null)?null:rows.reduce((s,r)=>s+r.contribution,0)};
}
