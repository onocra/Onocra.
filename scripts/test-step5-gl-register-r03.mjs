// Synthetic fixtures only. The shipped register remains unapproved and empty.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { resolve } from "node:path";
const read=p=>readFileSync(resolve(import.meta.dirname,"..",p),"utf8");
const url=s=>"data:text/javascript;base64,"+Buffer.from(s).toString("base64");
const data=JSON.parse(read("src/data/phones/step5GlCalibrationRegisterR03.json"));
const b52url=url(stripTypeScriptTypes(read("src/lib/scoreAssessmentB52.ts")));
const engineurl=url(stripTypeScriptTypes(read("src/lib/step5AssessmentEngine.ts")).replace('"./scoreAssessmentB52"',JSON.stringify(b52url)));
const moduleSource=read("src/lib/step5GlCalibration.ts")
  .replace(/import registerJson from "[^"]+";/,"const registerJson="+JSON.stringify(data)+";")
  .replace('"./scoreAssessmentB52"',JSON.stringify(b52url))
  .replace('"./step5AssessmentEngine"',JSON.stringify(engineurl));
const { prepareRegisteredStep5GL, compileRegisteredGl, prepareRegisteredGlCoverage, GL_R03_VERSION }=await import(url(stripTypeScriptTypes(moduleSource)));
const { b52Total,b52CategoryScore,B52_GL_SCHEMA }=await import(b52url);
const ctx={primaryId:"fixture-a",alternativeId:"fixture-b",primaryVariant:"fixture-a-DE",
  alternativeVariant:"fixture-b-DE",region:"DE",today:"2026-12-20",storageGB:256,track:"new"};
assert.equal(prepareRegisteredStep5GL(ctx),null);
assert.equal(data.status,"draft");
assert.equal(data.reviewedObservations.length,0);
assert.equal(data.pairApprovals.length,0);
const candidates=JSON.parse(read("src/data/phones/step5GlResearchCandidatesR03.json"));
assert.equal(candidates.observations.length,4);
assert.ok(candidates.observations.every(o=>o.scoreApproved===false && o.publicationApproved===false));
assert.equal(Object.keys(data.rules).length,24);
for(const area of B52_GL_SCHEMA)
  assert.equal(area.keys.reduce((s,k)=>s+data.rules[k].weight,0),area.weight);

const approval={approved:true,reviewer:"Synthetic QA",approvedOn:"2026-12-20"};
const register=structuredClone(data);
register.status="approved";register.approval={...approval,rubricSource:"https://example.invalid/rubric"};
const pair={...approval,rubricVersion:GL_R03_VERSION,primaryId:ctx.primaryId,
  alternativeId:ctx.alternativeId,primaryVariant:ctx.primaryVariant,
  alternativeVariant:ctx.alternativeVariant,market:ctx.region,track:ctx.track,
  storageGB:ctx.storageGB,validThrough:"2026-12-31",rows:{}};
register.pairApprovals.push(pair);
for(const [field,rule] of Object.entries(register.rules)){
  Object.assign(rule,{approved:true,methodId:"fixture-"+field,unit:"fixture-unit",
    protocol:"fixture-protocol",bandPolicy:"Fixture band; not a production calibration"});
  const ids=[];
  for (const [i,modelId] of [ctx.primaryId,ctx.alternativeId].entries()){
    const id=modelId+"-"+field;ids.push(id);
    register.reviewedObservations.push({...approval,id,modelId,field,
      variantId:i?ctx.alternativeVariant:ctx.primaryVariant,market:"DE",
      verified:true,variantVerified:true,publicationApproved:true,researchOnly:false,conditional:false,
      sourceUrl:"https://example.invalid/"+id,observation:"Synthetic fixture observation",
      observedOn:"2026-12-19",checkedOn:"2026-12-20",methodId:rule.methodId,unit:rule.unit,
      protocol:rule.protocol,testedConfiguration:"Exact synthetic configuration",
      kind:rule.basis==="matched-test"?"independent":"manufacturer",testCondition:"new",
      conflictStatus:"none",measuredValue:field==="cpuTest"&&!i?150:100,
      supportUntil:"2031-12-20",commitmentType:"guaranteed-minimum-security-support"});
  }
  pair.rows[field]={...approval,observationIds:ids,rubricVersion:GL_R03_VERSION,
    equivalenceApproved:true,equivalenceRationale:"Synthetic equivalence",
    rationale:"Synthetic reviewed judgment",impact:"Synthetic impact",
    ...(rule.mode==="ordinal"?{relativeIndex:50}:{})};
}
const total=(r,c=ctx)=>b52Total(prepareRegisteredStep5GL(c,r),c,"gl");
const category=(r,key,c=ctx)=>b52CategoryScore(prepareRegisteredStep5GL(c,r),c,"gl",key);
assert.equal(total(register),54);
assert.equal(category(register,"performance").earned,16.5);
const reversed=structuredClone(register);
const reversePair={...structuredClone(pair),primaryId:ctx.alternativeId,alternativeId:ctx.primaryId,
  primaryVariant:ctx.alternativeVariant,alternativeVariant:ctx.primaryVariant};
for(const r of Object.values(reversePair.rows)){
  r.observationIds.reverse();
  if(r.relativeIndex!==undefined)r.relativeIndex=100-r.relativeIndex;
}
reversed.pairApprovals.push(reversePair);
const reverseCtx={...ctx,primaryId:ctx.alternativeId,alternativeId:ctx.primaryId,
  primaryVariant:ctx.alternativeVariant,alternativeVariant:ctx.primaryVariant};
assert.equal(total(reversed,reverseCtx),46);
assert.equal(reversed.reviewedObservations.length,48);
assert.equal(total(register,reverseCtx),null);
const alter=(f)=>{const r=structuredClone(register);f(r);return r;};
const pending=(f,area)=>{const r=alter(f);assert.equal(total(r),null);if(area)assert.equal(category(r,area),null);};
const obs=(r,field)=>r.reviewedObservations.find(o=>o.field===field);
pending(r=>r.status="draft");
pending(r=>r.approval.approved=false);
pending(r=>r.rules.cpuTest.weight=7,"performance");
pending(r=>r.rules.cpuTest.ratio.saturationRatio=1.3,"performance");
pending(r=>r.rules.cameraTest.bandPolicy=null,"camera");
pending(r=>delete r.pairApprovals[0].rows.gpuTest,"performance");
pending(r=>r.pairApprovals[0].rows.cpuTest.relativeIndex=100,"performance");
pending(r=>r.pairApprovals[0].rows.cpuTest.earned=8,"performance");
pending(r=>r.pairApprovals[0].rows.cpuTest.equivalenceApproved=false,"performance");
pending(r=>obs(r,"cpuTest").protocol="wrong","performance");
pending(r=>obs(r,"cpuTest").measuredValue=0,"performance");
pending(r=>obs(r,"cpuTest").variantId="wrong","performance");
pending(r=>obs(r,"cpuTest").researchOnly=true,"performance");
pending(r=>obs(r,"cpuTest").publicationApproved=false,"performance");
pending(r=>obs(r,"cpuTest").approvedOn="2026-12-21","performance");
pending(r=>obs(r,"cpuTest").conflictStatus="unresolved","performance");
pending(r=>obs(r,"cpuTest").conflictStatus="resolved","performance");
pending(r=>r.reviewedObservations.push(r.reviewedObservations[0]));
pending(r=>r.pairApprovals.push(r.pairApprovals[0]));
pending(r=>r.pairApprovals[0].validThrough="2026-12-19");
pending(r=>r.pairApprovals[0].rows.extra={});
assert.equal(total(register,{...ctx,primaryVariant:undefined}),null);
assert.equal(total(register,{...ctx,primaryVariant:"model-wide"}),null);
assert.equal(total(register,{...ctx,region:"UK"}),null);
assert.equal(total(register,{...ctx,storageGB:512}),null);
const refurb=alter(r=>r.pairApprovals[0].track="refurbished");
assert.equal(category(refurb,"battery",{...ctx,track:"refurbished"}),null);
assert.equal(total(refurb,{...ctx,track:"refurbished"}),null);
const support=alter(r=>obs(r,"support").supportUntil="2032-12-20");
assert.equal(category(support,"software").earned,6.3);
assert.ok(Math.abs(total(support)-55.25)<0.051);
pending(r=>obs(r,"support").commitmentType="os-upgrades","software");
const partial=alter(r=>delete r.pairApprovals[0].rows.cpuTest);
assert.ok(category(partial,"camera"));
assert.equal(category(partial,"performance"),null);
assert.equal(total(partial),null);
assert.equal(compileRegisteredGl(ctx,{...data,reviewedObservations:candidates.observations}),null);
process.stdout.write(String("PASS: R03 registry draft hold, 24 weights, exact pair/reversal, ratio and support scoring, independent area holds, evidence/protocol/approval/conflict/condition gates (synthetic fixtures only).") + "\n");

assert.equal(prepareRegisteredGlCoverage(ctx).status,"held");
assert.equal(prepareRegisteredGlCoverage(ctx,register).score,54);
const partialPreview=alter(r=>{for(const f of ["cameraTest","videoTest","fullChargeTest"])delete r.pairApprovals[0].rows[f];});
assert.equal(prepareRegisteredGlCoverage(ctx,partialPreview).coverage,87);
assert.equal(prepareRegisteredGlCoverage(ctx,partialPreview).status,"partial");
assert.equal(prepareRegisteredGlCoverage(ctx,partialPreview).score,54.6);
assert.equal(total(partialPreview),null);
assert.equal(prepareRegisteredGlCoverage(ctx,alter(r=>delete r.pairApprovals[0].rows.ram)).score,null);
assert.equal(prepareRegisteredGlCoverage(ctx,alter(r=>obs(r,"cpuTest").protocol="wrong")).status,"held");
process.stdout.write(String("PASS: R05B preview coverage and core holds (synthetic only)") + "\n");
