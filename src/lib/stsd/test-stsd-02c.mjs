import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {grade,compare} from './stsdEngine.mjs';
const r=JSON.parse(readFileSync(new URL('./stsdV1.json',import.meta.url)));
assert.equal(grade('01C.01',90),5);
assert.equal(grade('03A.02',15),4);
assert.equal(grade('05A.02',0),1);
assert.equal(grade('01A.01',{tier:5,approved:false,reference:'test'}),null);
assert.equal(grade('01A.01',{tier:5,approved:true,reference:'synthetic fixture'}),5);
const a={},b={};
const vals={'01B.01':[16,4],'01B.02':[2000,128],'01C.01':[90,10],'01C.02':[90,10],'01C.03':[90,10],'02B.01':[90,10],'02B.02':[90,10],'03A.01':[6000,3000],'03A.02':[18,5],'03B.01':[30,120],'03B.02':[100,10],'03B.03':[50,5],'04A.02':[450,200],'04A.03':[144,30],'04B.01':[2000,300],'05A.02':[5,0],'05A.03':[5,0]};
for(const f of r.features){const v=vals[f.id];a[f.id]=v?v[0]:{tier:5,approved:true,reference:'synthetic fixture'};b[f.id]=v?v[1]:{tier:1,approved:true,reference:'synthetic fixture'};}
assert.ok(Math.abs(compare(r,a,b).total-100)<1e-9);
assert.ok(Math.abs(compare(r,b,a).total+100)<1e-9);
assert.equal(compare(r,a,a).total,0);
delete a['01A.01'];assert.equal(compare(r,a,b).total,null);
console.log('PASS: all 33 scoring paths, +100/-100/parity, missing hold (synthetic only)');
