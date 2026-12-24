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
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const run=(r,c=ctx)=>inspect(c,r,'internal-pilot');
const obs=(r,f,i)=>r.reviewedObservations.find(o=>o.id===f+i);
let checks=0;
for(const [field,neutral,saturation,lower] of [['cpuTest',1.03,1.5,false],['gpuTest',1.05,1.75,false],['enduranceTest',1.05,1.5,false],['fullChargeTest',1.05,1.75,true]]){
 const w=reg.rules[field].weight;
 for(const [ratio,expected] of [[1,50],[neutral,50],[saturation,100],[saturation*2,100],[1/saturation,0]]){
  const r=structuredClone(reg); obs(r,field,0).measuredValue=100*(lower?1/ratio:ratio);
  near(run(r).diagnosticRelative,67.75+w*(expected-50)/100); checks++;
 }
}
for(const [months,expected] of [[0,50],[5,50],[6,75],[23,75],[24,100],[-6,25],[-24,0]]){
 const r=structuredClone(reg); const d=new Date('2030-01-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth()+months); obs(r,'support',0).supportUntil=d.toISOString().slice(0,10);
 near(run(r).diagnosticRelative,67.75+5*(expected-50)/100); checks++;
}
for(const [field,rule] of Object.entries(reg.rules)){
 const r=structuredClone(reg); delete r.pairApprovals[0].rows[field]; const result=run(r); assert.equal(result.diagnosticRelative,null); near(result.coverage,100-rule.weight); checks++;
}
for(const mutate of [r=>r.pairApprovals.push(structuredClone(r.pairApprovals[0])),r=>obs(r,'cpuTest',0).protocol='wrong',r=>obs(r,'cpuTest',0).market='DE',r=>r.pairApprovals[0].rows.cpuTest.observationIds=['cpuTest0','cpuTest0'],r=>r.pairApprovals[0].rows.cpuTest.relativeIndex=100,r=>r.pairApprovals[0].validThrough='2026-12-23']){
 const r=structuredClone(reg); mutate(r); assert.equal(run(r).diagnosticRelative,null); checks++;
}
const reverse=structuredClone(reg); const rc={...ctx,primaryId:ctx.alternativeId,alternativeId:ctx.primaryId,primaryVariant:'b',alternativeVariant:'a'};
Object.assign(reverse.pairApprovals[0],rc); for(const row of Object.values(reverse.pairApprovals[0].rows)){row.observationIds.reverse(); if(row.relativeIndex!==undefined)row.relativeIndex=100-row.relativeIndex;}
near(run(reverse,rc).diagnosticRelative,100-full.diagnosticRelative); checks++;
const used=structuredClone(reg); used.pairApprovals[0].track='refurbished'; assert.equal(run(used,{...ctx,track:'refurbished'}).diagnosticRelative,null); checks++;
near(full.areas.reduce((s,a)=>s+a.contribution,0),full.diagnosticRelative); near(full.diagnosticSigned,2*(full.diagnosticRelative-50)); checks+=2;
console.log(`PASS: ${checks} extended synthetic regression cases`);
