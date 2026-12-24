import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const {areas,release} = read('./glStructureV1.json');
const {groups} = read('./spad/dictionary.json');
const {features} = read('./stsd/stsdV1.json');
assert.equal(release,'internal-pilot');
assert.equal(areas.length,6);
assert.equal(new Set(areas.map(a=>a.key)).size,6);
assert.equal(areas.reduce((s,a)=>s+a.weight,0),100);
const criteria=areas.flatMap(a=>a.criteria);
assert.equal(criteria.length,24);
assert.equal(new Set(criteria).size,24);
const seenGroups=new Set(), seenFeatures=new Set();
for(const a of areas){
  assert.equal(a.groups.reduce((s,g)=>s+g.weight,0),a.weight);
  for(const g of a.groups){
    const key=`${a.spadArea}/${g.spadGroup}`;
    assert(!seenGroups.has(key)); seenGroups.add(key);
    const spad=groups.find(x=>x.area===a.spadArea&&x.name===g.spadGroup);
    assert(spad); assert.equal(spad.weight,g.weight);
    const stsd=features.filter(f=>f.area===a.stsdArea&&f.subparameter===g.stsdSubparameter);
    assert.deepEqual(g.features,[...stsd.map(f=>f.id)]);
    assert(Math.abs(stsd.reduce((s,f)=>s+f.internalWeight,0)-1)<1e-9);
    for(const f of stsd){
      assert(!seenFeatures.has(f.id)); seenFeatures.add(f.id);
      assert(Math.abs(f.weight*100-g.weight)<1e-9);
      assert.deepEqual(f.tiers.map(t=>t.score),[1,2,3,4,5]);
    }
  }
}
assert.equal(seenGroups.size,groups.length); assert.equal(seenGroups.size,14);
assert.equal(seenFeatures.size,features.length); assert.equal(seenFeatures.size,33);
console.log('PASS: 6 areas, 100% weights, 24 criteria, 14 groups, 33 features, 165 tiers; internal pilot held');
