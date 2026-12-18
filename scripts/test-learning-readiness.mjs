import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildAssessmentRegistry } from "../src/lib/diagnosticsguides/assessmentRegistry.mjs";
import { evaluateLearningReadiness } from "../src/lib/diagnosticsguides/learningReadiness.mjs";

const dir = new URL("../src/data/diagnosticsguides/", import.meta.url);
const files = fs.readdirSync(dir);
const read = name => JSON.parse(fs.readFileSync(new URL(name, dir), "utf8"));

const assessmentRegistry = buildAssessmentRegistry(
  files.filter(n => n.startsWith("bms") && n.endsWith(".json")).map(read)
);
const contentRegister = read("contentRegister.json");
const videos = files.filter(n => n.startsWith("video") && n.endsWith(".json"))
  .flatMap(n => read(n).videos ?? []);
const context = { assessmentRegistry, contentRegister };
const today = "2026-12-18";
const evaluate = video => evaluateLearningReadiness(video, today, context);

test("all 107 video records can be evaluated", () => {
  assert.equal(videos.map(evaluate).length, 107);
});

test("all current video records remain held", () => {
  for (const video of videos) {
    const result = evaluate(video);
    assert.equal(result.ready, false);
    assert.equal(result.publicationAuthorized, false);
  }
});

test("unclassified ownership is not treated as original content", () => {
  const video = structuredClone(videos[0]);
  video.learning.ownership = null;
  const result = evaluate(video);
  assert.ok(result.blockers.includes("ownership-unclassified"));
  assert.ok(!result.blockers.includes("original-content-clearance-pending"));
});

test("unknown programme blocks readiness", () => {
  const video = structuredClone(videos[0]);
  video.learning.programmes = ["UNKNOWN"];
  assert.ok(evaluate(video).blockers.includes("programme-mapping"));
});

test("unknown assessment reference blocks readiness", () => {
  const video = structuredClone(videos[0]);
  video.learning.classification = "educational";
  video.learning.assessmentId = "UNKNOWN";
  assert.ok(evaluate(video).blockers.includes("assessment-not-found"));
});

test("existing draft assessment resolves but remains held", () => {
  const video = structuredClone(videos[0]);
  video.learning.classification = "educational";
  video.learning.assessmentId = assessmentRegistry.keys().next().value;
  const result = evaluate(video);
  assert.equal(result.assessmentFound, true);
  assert.equal(result.assessmentValid, true);
  assert.ok(result.blockers.includes("assessment-approval-pending"));
});

test("missing assessment registry blocks instructional readiness", () => {
  const video = structuredClone(videos[0]);
  video.learning.classification = "educational";
  const result = evaluateLearningReadiness(video, today, { contentRegister });
  assert.ok(result.blockers.includes("assessment-registry-unavailable"));
});

test("original content requires separate clearance", () => {
  const video = structuredClone(videos[0]);
  video.learning.ownership = "onocra";
  assert.ok(evaluate(video).blockers.includes("original-content-clearance-pending"));
});


test("all current videos require accessibility evidence", () => {
  for (const video of videos) {
    const result = evaluate(video);
    assert.equal(result.accessibilityReady, false);
    assert.ok(result.blockers.includes("accessibility-not-ready"));
  }
});

test("missing accessibility evidence cannot authorise publication", () => {
  const result = evaluate(videos[0]);
  assert.ok(result.blockers.includes("accessibility:accessibility-evidence"));
  assert.equal(result.ready, false);
  assert.equal(result.publicationAuthorized, false);
});


test("all current videos require revision-bound evidence", () => {
  for (const video of videos) {
    const result = evaluate(video);
    assert.equal(result.accessibilityEvidenceValid, false);
    assert.equal(result.clearanceEvidenceValid, false);
  }
});

test("missing authoritative revision blocks accessibility integrity", () => {
  const result = evaluate(videos[0]);
  assert.ok(result.blockers.includes("accessibility-integrity:current-revision-unavailable"));
});

test("missing evidence blocks accessibility readiness", () => {
  const result = evaluate(videos[0]);
  assert.ok(result.blockers.includes("accessibility-integrity:evidence-unavailable"));
  assert.equal(result.accessibilityReady, false);
});

test("revision integrity integration preserves publication hold", () => {
  for (const video of videos) {
    const result = evaluate(video);
    assert.equal(result.ready, false);
    assert.equal(result.publicationAuthorized, false);
  }
});
