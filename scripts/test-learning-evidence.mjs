import test from "node:test";
import assert from "node:assert/strict";
import { evaluateEvidenceIntegrity } from "../src/lib/diagnosticsguides/learningEvidence.mjs";

const revision = "a".repeat(64);
const today = "2026-12-18";
const video = { id: "TEST-VIDEO-001" };
const evidence = {
  videoId: video.id,
  sourceRevision: revision,
  status: "active",
  reviewedOn: "2026-12-17",
  nextReviewOn: "2027-03-17",
};

test("current active evidence passes integrity validation", () => {
  assert.equal(evaluateEvidenceIntegrity(video, evidence, revision, today).valid, true);
});

const cases = [
  ["missing evidence", null, revision, today, "evidence-unavailable"],
  ["wrong resource", {...evidence, videoId: "OTHER"}, revision, today, "resource-mismatch"],
  ["stale revision", {...evidence, sourceRevision: "b".repeat(64)}, revision, today, "source-revision-mismatch"],
  ["missing current revision", evidence, null, today, "current-revision-unavailable"],
  ["suspended evidence", {...evidence, status: "suspended"}, revision, today, "evidence-not-active"],
  ["withdrawn evidence", {...evidence, status: "withdrawn"}, revision, today, "evidence-not-active"],
  ["future review", {...evidence, reviewedOn: "2026-12-19"}, revision, today, "review-date-invalid"],
  ["expired review", {...evidence, nextReviewOn: today}, revision, today, "review-expired-or-invalid"],
  ["invalid review date", {...evidence, reviewedOn: "2026-02-30"}, revision, today, "review-date-invalid"],
  ["invalid evaluation date", evidence, revision, "invalid", "evaluation-date-invalid"],
];

for (const [name, record, currentRevision, date, blocker] of cases) {
  test(name + " blocks integrity", () => {
    const result = evaluateEvidenceIntegrity(video, record, currentRevision, date);
    assert.equal(result.valid, false);
    assert.ok(result.blockers.includes(blocker));
  });
}

test("valid evidence never independently authorises publication", () => {
  assert.equal(evaluateEvidenceIntegrity(video, evidence, revision, today).publicationAuthorized, false);
});
