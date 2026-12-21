// All approved records and scores in this test are synthetic fixtures only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { resolve } from "node:path";

const read = p =>
  readFileSync(resolve(import.meta.dirname, "..", p), "utf8");
const load = p =>
  import(
    "data:text/javascript;base64," +
      Buffer.from(stripTypeScriptTypes(read(p))).toString("base64")
  );
const { resolveStep5GlTechnicalBaseline } = await load(
  "src/lib/step5GlTechnicalBaseline.ts"
);
const { renderStep5GlPreview } = await load(
  "src/lib/step5GlPreviewPresentation.ts"
);
const shipped = JSON.parse(
  read("src/data/phones/step5GlTechnicalBaselinesR05B11.json")
);
assert.deepEqual(shipped.records, []);
const ctx = Object.freeze({
  primaryId: "fixture-a",
  alternativeId: "fixture-b",
  region: "US",
  today: "2026-12-21",
  storageGB: 128,
  track: null,
  budget: 450,
  purchaseScenario: "new-purchase",
});
const item = {
  primaryId: ctx.primaryId,
  alternativeId: ctx.alternativeId,
  market: ctx.region,
  storageGB: ctx.storageGB,
  condition: "new",
  primaryVariant: "fixture-us-a",
  alternativeVariant: "fixture-us-b",
  evidenceApproved: true,
  publicationApproved: true,
  reviewer: "Synthetic QA",
  approvedOn: "2026-12-20",
  validThrough: "2026-12-31",
  primaryVariantSource: "https://example.invalid/a",
  alternativeVariantSource: "https://example.invalid/b",
  conditionRationale: "Synthetic factory-new test reference",
};
const reg = { ...shipped, records: [item] };
assert.equal(resolveStep5GlTechnicalBaseline(ctx, shipped), null);
const baseline = resolveStep5GlTechnicalBaseline(ctx, reg);
assert.equal(baseline.track, "new");
assert.equal(baseline.primaryVariant, item.primaryVariant);
assert.equal(baseline.storageGB, ctx.storageGB);
assert.equal(ctx.track, null);
assert.equal(ctx.primaryVariant, undefined);
assert.equal(baseline.budget, ctx.budget);
const rejects = [
  { publicationApproved: false },
  { evidenceApproved: false },
  { condition: "refurbished" },
  { primaryVariant: "model-wide" },
  { primaryVariantSource: "http://example.invalid" },
  { validThrough: "2026-12-20" },
  { validThrough: "2027-12-31" },
  { approvedOn: "2026-12-22" },
  { approvedOn: "2026-12-00" },
  { conditionRationale: "" },
  { reviewer: "" },
  { storageGB: 256 },
  { market: "DE" },
  { primaryId: ctx.alternativeId },
];
for (const patch of rejects)
  assert.equal(
    resolveStep5GlTechnicalBaseline(ctx, {
      ...reg,
      records: [{ ...item, ...patch }],
    }),
    null
  );
assert.equal(
  resolveStep5GlTechnicalBaseline(ctx, { ...reg, records: [item, item] }),
  null
);
assert.equal(
  resolveStep5GlTechnicalBaseline({ ...ctx, primaryVariant: "other-us" }, reg),
  null
);
assert.equal(
  resolveStep5GlTechnicalBaseline({ ...ctx, storageGB: null }, reg),
  null
);

const omissions = ["cameraTest", "videoTest", "fullChargeTest"];
const partial = {
  status: "partial",
  coverage: 87,
  missingCore: [],
  missingSupplementary: omissions,
  score: 56,
};
const full = {
  status: "full",
  coverage: 100,
  missingCore: [],
  missingSupplementary: [],
  score: 54,
};
const en = (a, _b) => a;
const de = (_a, b) => b;
const render = (preview, context = baseline) =>
  renderStep5GlPreview(preview, context, en, true);
const numeric = /data-s5-gl-(?:partial|baseline)-score/;
assert.match(render(partial), numeric);
assert.match(render(partial), /87\/100/);
assert.match(render(partial), /Factory-new model reference only/);
assert.match(render(partial), /Photo quality test/);
assert.match(render(partial), /Video quality test/);
assert.match(render(partial), /Full charging test/);
assert.match(renderStep5GlPreview(partial, baseline, de, true), /Neugeräte-Modellreferenz/);
assert.doesNotMatch(render(partial, ctx), numeric);
assert.doesNotMatch(render({ ...partial, missingCore: ["cpuTest"] }), numeric);
assert.doesNotMatch(render({ ...partial, coverage: 88 }), numeric);
assert.doesNotMatch(render({ ...partial, score: NaN }), numeric);
assert.doesNotMatch(render({ ...partial, missingSupplementary: ["unknown"] }), numeric);
assert.doesNotMatch(render({ ...partial, missingSupplementary: ["cameraTest", "cameraTest"] }), numeric);
assert.match(render(full), /data-s5-gl-baseline-score/);
assert.doesNotMatch(renderStep5GlPreview(full, baseline, en), numeric);
assert.doesNotMatch(render({
  status: "held",
  coverage: 0,
  missingCore: Array(21).fill("fixture"),
  missingSupplementary: omissions,
  score: null,
}, ctx), numeric);
const page = read("src/pages/phones/reviews/verdict/index.astro");
assert.equal(page.split("${s5CoveragePreview(primary, other)}").length - 1, 2);
const vm = page.slice(page.indexOf("const s5VmReport"), page.indexOf("const s5VmReport") + 1200);
assert.doesNotMatch(vm, /s5CoveragePreview/);
process.stdout.write("PASS: GL-only baseline identity, market/storage/condition, distinct VM context, date and approval gates, coverage preview, bilingual labels (synthetic fixtures only).\n");
