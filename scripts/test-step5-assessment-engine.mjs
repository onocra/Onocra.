// Synthetic regression fixtures only. No production evidence or rubric approval.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const read = path => readFileSync(resolve(root, path), "utf8");
const url = source =>
  "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const b52Url = url(stripTypeScriptTypes(read("src/lib/scoreAssessmentB52.ts")));
const b52 = await import(b52Url);
const engine = await import(url(stripTypeScriptTypes(
  read("src/lib/step5AssessmentEngine.ts")
).replace('"./scoreAssessmentB52"', JSON.stringify(b52Url))));
const { relativeScore, prepareStep5Assessment, step5VerifiedCheckout, step5GalleryRange } = engine;
const { B52_GL_SCHEMA, B52_VM_SCHEMA, b52Total, b52CategoryScore } = b52;
const ctx = {
  primaryId: "fixture-primary", alternativeId: "fixture-alternative",
  primaryVariant: "fixture-primary-DE", alternativeVariant: "fixture-alternative-DE",
  region: "DE", today: "2026-12-20", storageGB: 256, track: "new",
  purchaseScenario: "new-purchase", journey: "buy", priorities: ["price"], budget: 1000,
};
const rule = (field, better = "higher") => ({
  approved: true, method: "symmetric-log-ratio-v1", rubricVersion: "fixture-v1",
  field, better, neutralRatio: 1, saturationRatio: 1.25,
});
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-7, `${a} != ${b}`);
near(relativeScore(125,100,rule("cpuTest")),100);
near(relativeScore(100,125,rule("cpuTest")),0);
near(relativeScore(100,100,rule("cpuTest")),50);
near(relativeScore(101,100,{...rule("cpuTest"),neutralRatio:1.02}),50);
near(relativeScore(800,1000,rule("offers","lower")),100);
assert.equal(relativeScore(0,100,rule("cpuTest")),null);
assert.equal(relativeScore(100,100,{...rule("cpuTest"),approved:false}),null);
assert.equal(relativeScore(100,100,{...rule("cpuTest"),saturationRatio:1}),null);
const tests = new Set(["cpuTest","gpuTest","cameraTest","videoTest","enduranceTest","fullChargeTest","cpu","gpu","sustained","endurance","fullCharge"]);
const fixture = kind => {
  const schema = kind === "gl" ? B52_GL_SCHEMA : B52_VM_SCHEMA;
  const record = {
    schema: "ONOCRA-B52", kind, validated: true,
    primaryId: ctx.primaryId, alternativeId: ctx.alternativeId,
    primaryVariant: ctx.primaryVariant, alternativeVariant: ctx.alternativeVariant,
    region: ctx.region, storageGB: 256, track: "new", purchaseScenario: "new-purchase",
    approval: {
      approved: true, reviewer: "Synthetic fixture", rubricVersion: "fixture-v1",
      rubricSource: "https://example.test/rubric", approvedOn: "2026-12-19",
    },
    priceEvidenceValidated: true, categories: {},
  };
  for(const cat of schema) {
    const rows = {};
    for(const key of cat.keys) {
      const price = kind==="vm" && cat.key==="price";
      const weight = cat.weight/(price?3:cat.keys.length);
      const basis = price?"local-checkout":tests.has(key)?"matched-test":"documented-spec";
      const calculated = price || key==="cpuTest";
      const shared = {
        validated:true, rubricVersion:"fixture-v1", rubricItem:key,
        rationale:"Synthetic regression test only", impact:"Synthetic test only",
      };
      if(price && key==="netCost") {
        rows[key]={...shared,notApplicable:true,weight:0,earned:0};
        continue;
      }
      rows[key]={
        ...shared,basis,weight,earned:calculated?null:weight/2,
        ...(calculated?{calculation:rule(key,price?"lower":"higher")}:{}),
        evidence:[true,false].map(p=>({
          modelId:p?ctx.primaryId:ctx.alternativeId,
          variantId:p?ctx.primaryVariant:ctx.alternativeVariant,
          market:"DE",verified:true,publicationApproved:true,variantVerified:true,
          researchOnly:false,conditional:false,
          kind:price?"checkout":basis==="matched-test"?"independent":"manufacturer",
          sourceUrl:"https://example.test/"+(p?"primary":"alternative")+"/"+(price?"checkout":key),
          observation:"Synthetic test only",methodId:price?"fixture-checkout":key,
          observedOn:"2026-12-17",checkedOn:"2026-12-18",
          unit:price?"EUR":"fixture-units",protocol:"fixture protocol",
          measuredValue:price?(p?800:1000):(p?125:100),
          ...(price?{localCheckoutVerified:true,sourceMarket:"DE",currency:"EUR",
            storageGB:256,track:"new",validThrough:"2026-12-22"}:{}),
        })),
      };
    }
    record.categories[cat.key]={validated:true,rows};
  }
  return record;
};
const gl = fixture("gl");
const preparedGl = prepareStep5Assessment(gl,ctx,"gl");
assert.equal(gl.categories.performance.rows.cpuTest.earned,null);
near(preparedGl.categories.performance.rows.cpuTest.earned,5);
assert.equal(b52CategoryScore(preparedGl,ctx,"gl","performance").earned,15);
assert.equal(b52Total(preparedGl,ctx,"gl"),52.5);
const heldGl = edit => {
  const r=structuredClone(gl); edit(r.categories.performance.rows.cpuTest,r);
  const p=prepareStep5Assessment(r,ctx,"gl");
  assert.equal(b52CategoryScore(p,ctx,"gl","performance"),null);
  assert.equal(b52Total(p,ctx,"gl"),null);
};
heldGl(row => row.calculation.approved=false);
heldGl(row => row.calculation.field="gpuTest");
heldGl(row => row.evidence[0].protocol="different protocol");
heldGl(row => row.evidence[0].market="US");
heldGl(row => row.evidence[0].variantId="different variant");
heldGl(row => row.evidence[0].researchOnly=true);
heldGl(row => row.evidence[0].measuredValue=0);
heldGl(row => row.earned=0);
heldGl((row,r) => r.approval.approved=false);
const vm=fixture("vm");
const preparedVm=prepareStep5Assessment(vm,ctx,"vm");
const checkout=step5VerifiedCheckout(preparedVm,ctx);
assert.ok(checkout);
assert.equal(checkout.difference,-200);
assert.equal(checkout.score,40);
assert.equal(b52Total(preparedVm,ctx,"vm",!!checkout),70);
assert.equal(b52Total(preparedVm,ctx,"vm",false),null);
const heldVm = edit => {
  const r=structuredClone(vm); edit(r);
  const p=prepareStep5Assessment(r,ctx,"vm");
  assert.equal(step5VerifiedCheckout(p,ctx),null);
};
heldVm(r=>r.priceEvidenceValidated=false);
heldVm(r=>r.categories.price.rows.offers.evidence[0].validThrough="2026-12-19");
heldVm(r=>r.categories.price.rows.offers.evidence[0].storageGB=128);
heldVm(r=>r.categories.price.rows.offers.evidence[0].localCheckoutVerified=false);
heldVm(r=>r.categories.price.rows.offers.evidence[0].currency="USD");
heldVm(r=>r.categories.price.rows.offers.evidence[0].measuredValue=850);
heldVm(r=>r.categories.price.rows.offers.evidence[0].conditional=true);
assert.equal(step5VerifiedCheckout(preparedVm,{...ctx, purchaseScenario:"unspecified"}),null);
assert.equal(step5VerifiedCheckout(preparedVm,{...ctx, region:"UK"}),null);
assert.equal(step5VerifiedCheckout({conditional:true},ctx),null);
const range={modelId:ctx.primaryId,brand:"Fixture",region:"DE",currency:"EUR",status:"Feed reference",low:700,median:800,high:900};
assert.equal(step5GalleryRange(range,ctx.primaryId,"Fixture","DE","EUR").median,800);
for (const wrong of [{status:"Research hold"},{low:810},{currency:"USD"},{region:"US"},{modelId:"other"},{median:0}])
  assert.equal(step5GalleryRange({...range,...wrong},ctx.primaryId,"Fixture","DE","EUR"),null);
process.stdout.write(String("PASS: approved calculations, GL category/total, VM checkout/category/total, evidence holds, Gallery range isolation (synthetic fixtures).") + "\n");
