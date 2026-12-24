import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {inspectGlWeightedAssessment: inspect}=require(resolve(process.argv[2],'lib/glWeightedAssessment.js'));
const ctx={primaryId:'synthetic-a',alternativeId:'synthetic-b',primaryVariant:'a',alternativeVariant:'b',region:'US',today:'2026-12-24',track:'new'};
const draft=JSON.parse(readFileSync(new URL('../data/phones/step5GlCalibrationRegisterR03.json',import.meta.url)));
const reg=structuredClone(draft);
const approval={approved:true,reviewer:'synthetic test only',approvedOn:'2026-12-20'};
reg.status='approved'; reg.approval={...approval,rubricSource:'https://example.invalid/rubric'};
reg.reviewedObservations=[];
const pair={...approval,...ctx,market:ctx.region,storageGB:null,rubricVersion:reg.rubricVersion,validThrough:'2027-01-01',rows:{}};
reg.pairApprovals=[pair];
for(const [field,rule] of Object.entries(reg.rules)){
 Object.assign(rule,{approved:true,methodId:'synthetic-'+field,unit:'test-unit',protocol:'synthetic-protocol',bandPolicy:'synthetic only'});
 const row={...approval,rubricVersion:reg.rubricVersion,equivalenceApproved:true,equivalenceRationale:'synthetic',rationale:'synthetic',impact:'synthetic',observationIds:[]};
 if(rule.mode==='ordinal') row.relativeIndex=75;
 for(const [i,modelId] of [ctx.primaryId,ctx.alternativeId].entries()){
 const id=field+i; row.observationIds.push(id);
 reg.reviewedObservations.push({...approval,id,field,modelId,variantId:i?'b':'a',market:'US',verified:true,variantVerified:true,publicationApproved:true,researchOnly:false,conditional:false,sourceUrl:'https://example.invalid/'+id,observation:'synthetic',testedConfiguration:'synthetic',methodId:rule.methodId,observedOn:'2026-12-18',checkedOn:'2026-12-19',conflictStatus:'none',kind:rule.basis==='matched-test'?'independent':'manufacturer',unit:rule.unit,protocol:rule.protocol,measuredValue:100,testCondition:'new',supportUntil:'2030-01-01',commitmentType:'guaranteed-minimum-security-support'});
 } pair.rows[field]=row;
}
const full=inspect(ctx,reg,'internal-pilot');
assert.equal(full.coverage,100); assert.equal(full.diagnosticRelative,67.75); assert.equal(full.diagnosticSigned,35.5);
assert.equal(full.overall,null); assert.equal(full.publicRelease,false); assert.equal(full.scoringAuthorized,false);
for(const [r,c,m] of [[draft,ctx,'internal-pilot'],[reg,ctx,'public'],[reg,{...ctx,region:'DE'},'internal-pilot']]) assert.equal(inspect(c,r,m).diagnosticRelative,null);
const partial=structuredClone(reg); delete partial.pairApprovals[0].rows.cpuTest;
const p=inspect(ctx,partial,'internal-pilot'); assert.equal(p.coverage,92); assert.equal(p.diagnosticRelative,null); assert.equal(p.areas.find(a=>a.area==='performance').relative,null);
console.log('PASS: full synthetic weighted assessment, partial evidence held, draft/public/wrong-market held');
