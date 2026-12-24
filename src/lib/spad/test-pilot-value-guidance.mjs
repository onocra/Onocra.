import assert from 'node:assert/strict';
import {pilotValueGuidance} from './pilotValueGuidance.mjs';
assert.deepEqual(pilotValueGuidance(null),[]);
const rows=pilotValueGuidance({partial:true,parts:[45,60,null,50],coverage:[1,.5,0,.25]});
assert.deepEqual(rows.map(r=>r.direction),['existing','proposed','comparable']);
assert.equal(rows[1].coverage,.5);
assert.deepEqual(pilotValueGuidance({partial:true,parts:[50,80,101,-1],coverage:[0,0,1,1]}),[]);
assert.equal(pilotValueGuidance({parts:[55,45,50,50]})[0].coverage,1);
console.log('PASS: VM direction, parity, coverage, missing and invalid values');
