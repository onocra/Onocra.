import assert from "node:assert/strict";
import { validateLearningChecks } from "../src/lib/diagnosticsguides/learningChecks.mjs";

const bilingual = { en: "Synthetic test text", de: "Synthetischer Testtext" };
const content = new Map([
  ["fixture-lesson", "fixture-topic"],
  ["empty-lesson", "fixture-topic"],
]);
const records = Array.from({ length: 3 }, (_, i) => ({
  questionId: "fixture-q" + (i + 1),
  contentId: "fixture-lesson",
  topicId: "fixture-topic",
  objective: bilingual,
  difficulty: "beginner",
  prompt: bilingual,
  correctAnswer: "yes",
  feedback: { yes: bilingual, no: bilingual },
  evidence: ["synthetic fixture"],
  editorialStatus: "draft",
  revision: 1,
  reviewDate: "2027-01-01",
  publication: "held",
}));

const validate = rows => validateLearningChecks(rows, content);
const result = validate(records);
assert.equal(result[0].complete, true);
assert.equal(result[0].editoriallyApproved, false);
assert.equal(result[0].publication, "held");
assert.equal(result[1].questionCount, 0);
assert.equal(result[1].complete, false);
assert.equal(validate(records.slice(0, 2))[0].complete, false);
assert.equal(
  validate([...records, ...records.map(q => ({ ...q, questionId: q.questionId + "-extra" }))])[0].complete,
  false
);
assert.equal(
  validate(records.map(q => ({ ...q, editorialStatus: "approved", publication: "released" })))[0].publication,
  "held"
);
assert.throws(() => validate([...records, records[0]]));
for (const patch of [
  { topicId: "wrong-topic" },
  { contentId: "unknown-content" },
  { prompt: { en: "Missing German" } },
  { correctAnswer: "unknown" },
  { feedback: { yes: bilingual } },
  { evidence: [] },
  { publication: "released" },
  { reviewDate: "2027-02-30" },
  { revision: 0 },
]) {
  assert.throws(() => validate([{ ...records[0], ...patch }, ...records.slice(1)]));
}
process.stdout.write("PASS: learning check completeness, bilingual validation, associations and publication holds\n");
