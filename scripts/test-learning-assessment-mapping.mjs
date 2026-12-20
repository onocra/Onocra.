import assert from "node:assert/strict";
import { reconcileLearningAssessmentInventory } from "../src/lib/diagnosticsguides/learningAssessmentMapping.mjs";

const entry = (ids, routes = ["watch-learn"]) => ({
  videoIds: new Set(ids),
  routes: new Set(routes),
});
const index = new Map([
  ["area/category/b", entry(["V1", "V2"])],
  ["area/category/a", entry(["V2"])],
  ["area/category/c", entry(["V3"], ["quick-help"])],
]);
const inventory = { records: ["V1", "V2", "V3", "V4"].map(contentId => ({ contentId })) };
const rows = reconcileLearningAssessmentInventory(index, inventory);
assert.equal(rows.length, 4);
assert.equal(rows[0].mappingStatus, "single-candidate-review-required");
assert.deepEqual(rows[1].candidateTopicKeys, ["area/category/a", "area/category/b"]);
assert.equal(rows[1].mappingStatus, "multiple-candidates-review-required");
assert.equal(rows[2].mappingStatus, "unmapped");
assert.equal(rows[3].mappingStatus, "unmapped");
assert.ok(rows.every(row => row.publication === "held" && row.selectedTopicId === null && row.eligibility === "pending"));
assert.throws(() => reconcileLearningAssessmentInventory(index, { records: [{ contentId: "V1" }, { contentId: "V1" }] }));
assert.throws(() => reconcileLearningAssessmentInventory(index, { records: [{}] }));
assert.throws(() => reconcileLearningAssessmentInventory(null, inventory));
assert.throws(() => reconcileLearningAssessmentInventory(index, {}));
process.stdout.write("PASS: canonical assessment mapping, route filtering, duplicate rejection and publication holds\n");
