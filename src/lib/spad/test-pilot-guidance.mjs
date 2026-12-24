import assert from 'node:assert/strict';
import {pilotGuidance} from './pilotGuidance.mjs';
const rows=[{name:'memory',leap:25,coverage:50},{name:'endurance',leap:-25,coverage:25},{name:'screen',leap:0,coverage:15},{name:'actual',leap:null,coverage:0}];
const g=pilotGuidance({rows},['performance'],'creator');
assert.equal(g.gains[0].name,'memory');assert.equal(g.losses[0].name,'endurance');assert.equal(g.same[0].name,'screen');assert.match(g.tip[0],/editing/);assert.equal(pilotGuidance(null).gains.length,0);console.log('PASS: direction, parity, missing evidence and creator guidance');
