import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  buildAssessmentRegistry,
  resolveAssessment,
  validateAssessment,
} from "../src/lib/diagnosticsguides/assessmentRegistry.mjs";

const dir = new URL("../src/data/diagnosticsguides/", import.meta.url);
const curricula = fs.readdirSync(dir)
  .filter(name => name.startsWith("bms") && name.endsWith(".json"))
  .map(name => JSON.parse(fs.readFileSync(new URL(name, dir), "utf8")));

const registry = buildAssessmentRegistry(curricula);

test("all five curriculum families are registered", () => {
  assert.equal(curricula.length, 5);
});

test("all 62 assessment IDs are unique", () => {
  assert.equal(registry.size, 62);
});

test("all existing assessments are structurally valid", () => {
  for (const record of registry.values()) {
    assert.equal(record.validation.valid, true, record.id);
  }
});

test("all existing assessment references resolve", () => {
  for (const id of registry.keys()) {
    const result = resolveAssessment(registry, id);
    assert.equal(result.found, true);
    assert.equal(result.valid, true);
  }
});

test("unknown assessment reference is rejected", () => {
  const result = resolveAssessment(registry, "UNKNOWN");
  assert.equal(result.found, false);
  assert.equal(result.valid, false);
});

test("duplicate assessment IDs are rejected", () => {
  assert.throws(() =>
    buildAssessmentRegistry([curricula[0], curricula[0]])
  );
});

test("missing translation blocks validation", () => {
  const assessment = structuredClone(curricula[0].lessons[0].assessment);
  assessment.question.de = "";
  assert.equal(validateAssessment(assessment).valid, false);
});

test("invalid correct answer blocks validation", () => {
  const assessment = structuredClone(curricula[0].lessons[0].assessment);
  assessment.correctOptionId = "INVALID";
  assert.equal(validateAssessment(assessment).valid, false);
});

test("duplicate answer options block validation", () => {
  const assessment = structuredClone(curricula[0].lessons[0].assessment);
  assessment.options.push(assessment.options[0]);
  assert.equal(validateAssessment(assessment).valid, false);
});

test("structural validity never authorises publication", () => {
  for (const id of registry.keys()) {
    assert.equal(resolveAssessment(registry, id).publicationAuthorized, false);
  }
});
