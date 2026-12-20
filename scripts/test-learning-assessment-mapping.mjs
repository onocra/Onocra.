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

const confirmedRecord = {
  contentId: "V2",
  topicKeys: ["area/category/a", "area/category/b"],
  mappingReviewStatus: "editorial-mapping-confirmed",
  selectedTopicId: "area/category/a",
};

const confirmedRows = reconcileLearningAssessmentInventory(index, {
  records: [confirmedRecord],
});

assert.equal(
  confirmedRows[0].mappingStatus,
  "editorial-mapping-confirmed"
);
assert.equal(confirmedRows[0].selectedTopicId, "area/category/a");
assert.equal(confirmedRows[0].publication, "held");
assert.equal(confirmedRows[0].eligibility, "pending");

const historicalRows = reconcileLearningAssessmentInventory(index, {
  records: [{
    contentId: "V2",
    topicKeys: ["area/category/a", "area/category/b"],
    mappingReviewStatus: "pending",
    selectedTopicId: null,
  }],
});

assert.equal(
  historicalRows[0].mappingStatus,
  "multiple-candidates-review-required"
);
assert.equal(historicalRows[0].selectedTopicId, null);

for (const record of [
  { ...confirmedRecord, selectedTopicId: "invalid/topic" },
  { ...confirmedRecord, selectedTopicId: null },
  { ...confirmedRecord, topicKeys: [] },
  { ...confirmedRecord, mappingReviewStatus: "pending" },
  {
    ...confirmedRecord,
    contentId: "V3",
    topicKeys: ["area/category/c"],
    selectedTopicId: "area/category/c",
  },
]) {
  assert.throws(() =>
    reconcileLearningAssessmentInventory(index, {
      records: [record],
    })
  );
}

process.stdout.write(
  "PASS: Editorial selections, historical associations and publication safeguards\n"
);

for (const status of [
  "cross-domain-reviewed",
  "programme-led-reviewed",
]) {
  const record = {
    contentId: "V2",
    topicKeys: ["area/category/a"],
    mappingReviewStatus: status,
    selectedTopicId: null,
    editorialReviewReason: "Broader educational coverage",
  };

  const [row] = reconcileLearningAssessmentInventory(index, {
    records: [record],
  });

  assert.equal(row.mappingStatus, status);
  assert.equal(row.selectedTopicId, null);
  assert.equal(row.eligibility, "pending");
  assert.equal(row.publication, "held");
  assert.equal(row.candidateTopicKeys.length, 2);

  for (const invalid of [
    { ...record, selectedTopicId: "area/category/a" },
    { ...record, editorialReviewReason: "" },
    { ...record, contentId: "V1" },
    { ...record, contentId: "V4" },
    { ...record, mappingReviewStatus: "invalid-status" },
  ]) {
    assert.throws(() =>
      reconcileLearningAssessmentInventory(index, {
        records: [invalid],
      })
    );
  }
}

process.stdout.write(
  "PASS: Broader editorial reconciliation and publication safeguards\n"
);
