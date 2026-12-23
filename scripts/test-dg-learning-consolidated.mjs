import test from "node:test";
import assert from "node:assert/strict";
import { inspectConsolidated } from "../functions/_lib/dg-learning-consolidated.mjs";
import r from "../src/data/diagnosticsguides/learningConsolidatedReadiness.json" with { type: "json" };
import c from "../src/data/diagnosticsguides/learningConsolidatedCheckPlan.json" with { type: "json" };
test("inventory reconciliation",()=>{const x=inspectConsolidated();assert.equal(x.units,43);assert.equal(x.sessions,232);assert.equal(x.gates.length,8);});
for(const [name,mutate] of [
["publication", (r,c)=>{r.publicationAllowed=true;}],
["launch", (r,c)=>{r.launchGates[0].launchAuthorized=true;}],
["coverage", (r,c)=>{r.launchGates[0].approvedCoveragePercent=40;}],
["expansion", (r,c)=>{r.policy.newCurriculumExpansion=true;}],
["editorial credit", (r,c)=>{r.additionalEditorialPriorities[0].automaticLaunchCredit=true;}],
["association", (r,c)=>{c.sessionCandidates[0].associations[0].unitId="missing";}],
["duplicate session", (r,c)=>{c.sessionCandidates[1]=c.sessionCandidates[0];}]
]) test("reject "+name,()=>{const a=structuredClone(r),b=structuredClone(c);mutate(a,b);assert.throws(()=>inspectConsolidated(a,b));});
