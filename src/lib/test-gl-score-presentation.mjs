import assert from 'node:assert/strict';
import { glScorePresentation as view } from './glScorePresentation.mjs';
for (const [input, expected] of [[0,-100],[25,-50],[50,0],[75,50],[100,100]]) {
  const result = view('b52-relative', input);
  assert.equal(result.signed, expected);
  assert.equal(result.original, input);
  assert.equal(result.scoringAuthorized, false);
  assert.equal(result.release, 'internal-pilot');
  assert.equal(result.signed, -view('b52-relative',100-input).signed || 0);
}
for (const method of ['spad-grade-difference','stsd-grade-difference']) {
  for (const value of [-100,-25,0,25,100]) assert.equal(view(method,value).signed,value);
  for (const value of [-101,101,null,NaN,Infinity,'0']) assert.equal(view(method,value),null);
}
for (const value of [-1,101,null,undefined,NaN,Infinity,'50']) assert.equal(view('b52-relative',value),null);
for (const method of ['b52-manual','vm','unknown',null]) assert.equal(view(method,50),null);
console.log('PASS: relative presentation, signed grade preservation, invalid and missing inputs held; no scoring authorization');
