import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planGlContributions} from './glContributionControls.mjs';
const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const s = read('./glStructureV1.json'), c = read('./glCriterionCrosswalkV1.json');
const result = planGlContributions(s,c);
assert.equal(result.slots.length,24);
assert.equal(new Set(result.slots.map(x=>x.criterion)).size,24);
assert.equal(result.overall,null);
assert.equal(result.scoringAuthorized,false);
assert.ok(result.slots.every(x=>x.score===null && !x.scoringAuthorized));
assert.equal(result.slots.find(x=>x.criterion==='support').features.length,2);
assert.ok(result.descriptiveOnly.includes('01C.03'));
for (const mutate of [x=>x.rows.push(x.rows[0]), x=>x.rows.pop(), x=>x.rows[0].b52.push(x.rows[0].b52[0]), x=>x.rows[0].b52=['support'], x=>x.rows[0].scoringAuthorized=true, x=>x.release='public']) {
 const copy=structuredClone(c); mutate(copy); assert.throws(()=>planGlContributions(s,copy));
}
console.log('PASS: 24 unique contribution slots; shared support; descriptive-only gap; invalid mappings rejected; all scores held');
