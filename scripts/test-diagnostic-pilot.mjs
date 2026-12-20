import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveDiagnosticTopic } from "../src/lib/diagnosticsguides/knowledgeEngine.mjs";
import { buildDiagnosticMatrixIndex, publicDiagnosticMatrixStatus } from "../src/lib/diagnosticsguides/diagnosticMatrices.mjs";
import { evaluateDiagnosticAnswers, resolveDraftActions } from "../src/lib/diagnosticsguides/diagnosticDecisions.mjs";

const load = name => JSON.parse(readFileSync(new URL("../src/data/diagnosticsguides/" + name + ".json", import.meta.url), "utf8"));
const library = load("library");
const matrices = load("diagnosticPilot");
const questions = load("diagnosticQuestionsPilot");
const actions = load("diagnosticActionsPilot");
const index = new Map(library.topicRecords.map(record => [record.key, { routes: new Set(record.routes) }]));
const matrixIndex = buildDiagnosticMatrixIndex(index, matrices);
assert.equal(matrixIndex.size, 3);
assert.equal(resolveDiagnosticTopic(index, { zone: "quick-help", area: "invalid", category: "invalid", issue: "invalid" }), null);
assert.throws(() => buildDiagnosticMatrixIndex(index, [...matrices, matrices[0]]));
assert.throws(() => buildDiagnosticMatrixIndex(index, [{ ...matrices[0], de: [] }]));
const status = publicDiagnosticMatrixStatus(matrixIndex);
assert.deepEqual(Object.values(status), Array(3).fill("review-pending"));
assert.equal(questions.records.length, 3);
for (const record of questions.records) {
  assert.ok(matrixIndex.has(record.topicKey));
  const unknown = evaluateDiagnosticAnswers(questions, record.topicKey);
  assert.equal(unknown.complete, false);
  assert.equal(unknown.publication, "held");
  const answers = Object.fromEntries(record.questions.map(q => [q.id, "yes"]));
  const result = evaluateDiagnosticAnswers(questions, record.topicKey, answers);
  assert.equal(result.complete, true);
  assert.equal(new Set(result.actions).size, result.actions.length);
  assert.deepEqual(result.actions, unknown.actions);
  for (const language of ["en", "de"])
    assert.equal(resolveDraftActions(result, actions, language).length, result.actions.length);
  assert.throws(() => evaluateDiagnosticAnswers(questions, record.topicKey, { invalid: "yes" }));
  assert.throws(() => resolveDraftActions({ ...result, publication: "released" }, actions, "en"));
}
process.stdout.write("PASS: diagnostic pilot resolver, bilingual matrices, status projection and decision controls");
