import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  ACCESSIBILITY_POLICY,
  ACCESSIBILITY_REQUIREMENTS,
  evaluateLearningAccessibility,
} from "../src/lib/diagnosticsguides/learningAccessibility.mjs";

const dir = new URL("../src/data/diagnosticsguides/", import.meta.url);
const videos = fs.readdirSync(dir)
  .filter(n => n.startsWith("video") && n.endsWith(".json"))
  .flatMap(n => JSON.parse(fs.readFileSync(new URL(n, dir), "utf8")).videos ?? []);

const fixture = () => ({
  id: "TEST-SLA-001",
  learning: {
    seniorSuitability: "suitable",
    graphicalAssistance: [],
    audioAssistance: { en: null, de: null },
  },
});

const evidence = () => ({
  policy: ACCESSIBILITY_POLICY,
  videoId: "TEST-SLA-001",
  checks: ACCESSIBILITY_REQUIREMENTS.map(r => ({
    id: r.id,
    status: "pass",
    evidence: "Synthetic test evidence",
    reviewer: "Test reviewer",
  })),
});

test("ten unique accessibility controls", () => {
  assert.equal(ACCESSIBILITY_REQUIREMENTS.length, 10);
  assert.equal(new Set(ACCESSIBILITY_REQUIREMENTS.map(r => r.id)).size, 10);
});

test("all 107 current videos require accessibility review", () => {
  assert.equal(videos.length, 107);
  for (const video of videos) {
    assert.equal(evaluateLearningAccessibility(video).evidenceComplete, false);
  }
});

test("complete synthetic evidence passes preliminary validation", () => {
  assert.equal(evaluateLearningAccessibility(fixture(), evidence()).evidenceComplete, true);
});

test("missing accessibility evidence blocks readiness", () => {
  assert.equal(evaluateLearningAccessibility(fixture()).evidenceComplete, false);
});

test("each missing control blocks readiness", () => {
  for (const requirement of ACCESSIBILITY_REQUIREMENTS) {
    const e = evidence();
    e.checks = e.checks.filter(c => c.id !== requirement.id);
    assert.equal(evaluateLearningAccessibility(fixture(), e).evidenceComplete, false);
  }
});

test("failed accessibility control blocks readiness", () => {
  const e = evidence();
  e.checks[0].status = "fail";
  assert.equal(evaluateLearningAccessibility(fixture(), e).evidenceComplete, false);
});

test("duplicate accessibility evidence is rejected", () => {
  const e = evidence();
  e.checks.push(e.checks[0]);
  assert.equal(evaluateLearningAccessibility(fixture(), e).evidenceComplete, false);
});

test("incorrect video evidence is rejected", () => {
  const e = evidence();
  e.videoId = "OTHER-VIDEO";
  assert.equal(evaluateLearningAccessibility(fixture(), e).evidenceComplete, false);
});

test("senior-unsuitable content remains held", () => {
  const video = fixture();
  video.learning.seniorSuitability = "not-suitable";
  assert.equal(evaluateLearningAccessibility(video, evidence()).evidenceComplete, false);
});

test("required graphical and audio assistance cannot be omitted", () => {
  const video = fixture();
  video.learning.seniorSuitability = "assistance-required";
  const result = evaluateLearningAccessibility(video, evidence());
  assert.ok(result.blockers.includes("graphical-assistance"));
  assert.ok(result.blockers.includes("bilingual-audio-assistance"));
});

test("missing reviewer blocks evidence acceptance", () => {
  const e = evidence();
  e.checks[0].reviewer = "";
  assert.equal(evaluateLearningAccessibility(fixture(), e).evidenceComplete, false);
});

test("accessibility evidence never authorises publication", () => {
  assert.equal(evaluateLearningAccessibility(fixture(), evidence()).publicationAuthorized, false);
});
