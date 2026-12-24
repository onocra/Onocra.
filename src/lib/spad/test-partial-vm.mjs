import assert from 'node:assert/strict';import fs from 'node:fs';import {computeVerdict} from './verdict.mjs';
const d=JSON.parse(fs.readFileSync(new URL('./dictionary.json',import.meta.url)));
const input=value=>({value,approved:true,basis:'fixture',source:'fixture'});
const a={ram:input(8)},b={ram:input(12)},prices={existing:500,proposed:750,comparable:true};
const r=computeVerdict(d,a,b,{missingPolicy:'symmetric-preview',prices});assert.equal(r.vm.parts[0],40);assert.equal(r.vm.parts[1],null);assert.equal(r.vm.total,null);assert.equal(r.index,null);assert.equal(computeVerdict(d,a,b,{prices}).vm,null);assert.equal(computeVerdict(d,a,b,{missingPolicy:'symmetric-preview',prices:{...prices,comparable:false}}).vm,null);console.log('PASS: partial price component, missing group isolation, strict mode, no total');
