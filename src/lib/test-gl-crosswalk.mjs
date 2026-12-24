import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const structure = read('./glStructureV1.json');
const cross = read('./glCriterionCrosswalkV1.json');
const spad = read('./spad/dictionary.json');
const stsd = read('./stsd/stsdV1.json');
assert.equal(cross.release, 'internal-pilot');
assert.equal(cross.rows.length, 33);
assert.equal(new Set(cross.rows.map(r=>r.feature)).size, 33);
assert.deepEqual(cross.rows.map(r=>r.feature).sort(), stsd.features.map(f=>f.id).sort());
for(const a of structure.areas){
 const rows=cross.rows.filter(r=>r.area===a.key);
 assert.deepEqual([...new Set(rows.flatMap(r=>r.b52))].sort(), [...a.criteria].sort());
 for(const g of a.groups){
  const group=spad.groups.find(x=>x.area===a.spadArea && x.name===g.spadGroup);
  assert.ok(group);
  const rr=rows.filter(r=>r.group===g.spadGroup);
  assert.deepEqual(rr.map(r=>r.feature).sort(), [...g.features].sort());
  assert.deepEqual([...new Set(rr.flatMap(r=>r.spad))].sort(),group.items.map(i=>i.id).sort());
 }
}
for(const r of cross.rows){assert.equal(r.scoringAuthorized,false);assert.equal(r.status,'review-required');assert.ok(r.basis);}
assert.deepEqual(cross.rows.filter(r=>!r.b52.length).map(r=>r.feature),['01C.03']);
console.log('PASS: 24 B52 criteria, 14 SPAD groups, 33 STSD features; sustained-performance gap explicit; scoring held');
