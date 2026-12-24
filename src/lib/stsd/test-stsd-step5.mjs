import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assessStep5} from './stsdStep5.mjs';
const r=JSON.parse(readFileSync(new URL('./stsdV1.json',import.meta.url)));
const reading={sections:[]};
const a={reading,selection:{ramGB:12,storageGB:512}},b={reading,selection:{ramGB:6,storageGB:128}};
const x=assessStep5(r,a,b);
assert.equal(x.areas.length,6);assert.equal(x.rows.length,14);assert.equal(x.total,null);assert.equal(x.highlights.length,0);assert.equal(x.rows.find(r=>r.name==='Memory & Storage').index,50);assert.equal(x.features.find(f=>f.id==='01B.01').proposed,4);assert.equal(assessStep5(r,b,a).rows.find(r=>r.name==='Memory & Storage').index,-50);
console.log('PASS: Step 5 assessment contract, direction, comments and incomplete area hold');
