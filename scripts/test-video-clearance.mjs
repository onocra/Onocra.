
import test from "node:test";
import assert from "node:assert/strict";

import {
  CLEARANCE_POLICY,
  CLEARANCE_REQUIREMENTS,
  evaluateVideoClearance,
} from "../src/lib/diagnosticsguides/videoClearance.mjs";

const today = "2026-12-18";

function fixture() {
  return {
    id: "TEST-VIDEO-001",
    publisher: "Test publisher",
    url: "https://example.com/video",
    rights: {
      mode: "external-link-only",
      embeddingAllowed: false,
      rehostingAllowed: false,
    },
    review: {
      fullViewingCompleted: true,
      regionalPlaybackChecked: true,
      captionCheckCompleted: true,
      contentApproved: true,
    },
    learning: {
      schemaVersion: 1,
      programmes: ["elderly-digital-independence"],
      ownership: "third-party",
      classification: "educational",
      audiences: ["older-adults"],
      objective: {
        en: "Recognise suspicious calls",
        de: "Verdächtige Anrufe erkennen",
      },
      knowledgeOutcome: {
        en: "Identify warning signs",
        de: "Warnzeichen erkennen",
      },
      practicalOutcome: {
        en: "Verify suspicious requests",
        de: "Verdächtige Anfragen überprüfen",
      },
      assessmentId: "TEST-ASSESSMENT-001",
      seniorSuitability: "suitable",
      nextReviewOn: "2027-03-18",
      learningApproved: true,
    },
  };
}

function evidence() {
  return {
    policy: CLEARANCE_POLICY,
    videoId: "TEST-VIDEO-001",
    checks: CLEARANCE_REQUIREMENTS.map(requirement => ({
      id: requirement.id,
      status: "pass",
      evidence: "Synthetic test evidence",
      reviewer: "Test reviewer",
      reviewedOn: today,
    })),
  };
}

test("ten unique clearance requirements", () => {
  assert.equal(CLEARANCE_REQUIREMENTS.length, 10);
  assert.equal(
    new Set(CLEARANCE_REQUIREMENTS.map(item => item.id)).size,
    10
  );
});

test("candidate without evidence remains held", () => {
  const result = evaluateVideoClearance(fixture(), today);
  assert.equal(result.ready, false);
  assert.equal(result.status, "candidate");
});

test("complete synthetic evidence passes preliminary clearance", () => {
  const result = evaluateVideoClearance(
    fixture(),
    today,
    evidence()
  );

  assert.equal(result.ready, true);
  assert.equal(result.status, "clearance-ready");
  assert.equal(result.publicationAuthorized, false);
});

test("each missing requirement blocks clearance", () => {
  for (const requirement of CLEARANCE_REQUIREMENTS) {
    const record = evidence();

    record.checks = record.checks.filter(
      item => item.id !== requirement.id
    );

    const result = evaluateVideoClearance(
      fixture(),
      today,
      record
    );

    assert.equal(result.ready, false);
    assert.ok(result.blockers.includes(requirement.id));
  }
});

test("failed evidence blocks clearance", () => {
  const record = evidence();
  record.checks[1].status = "fail";

  const result = evaluateVideoClearance(
    fixture(),
    today,
    record
  );

  assert.equal(result.status, "failed");
  assert.equal(result.ready, false);
});

test("duplicate evidence is rejected", () => {
  const record = evidence();
  record.checks.push(record.checks[0]);

  assert.equal(
    evaluateVideoClearance(fixture(), today, record).ready,
    false
  );
});

test("incorrect video evidence is rejected", () => {
  const record = evidence();
  record.videoId = "OTHER-VIDEO";

  assert.equal(
    evaluateVideoClearance(fixture(), today, record).ready,
    false
  );
});

test("future-dated evidence is rejected", () => {
  const record = evidence();
  record.checks[0].reviewedOn = "2026-12-19";

  assert.equal(
    evaluateVideoClearance(fixture(), today, record).ready,
    false
  );
});

test("embedding and rehosting remain restricted", () => {
  const video = fixture();
  video.rights.embeddingAllowed = true;

  assert.equal(
    evaluateVideoClearance(video, today, evidence()).ready,
    false
  );
});

test("incomplete viewing blocks clearance", () => {
  const video = fixture();
  video.review.fullViewingCompleted = false;

  assert.equal(
    evaluateVideoClearance(video, today, evidence()).ready,
    false
  );
});

test("promotional videos cannot pass instructional clearance", () => {
  const video = fixture();
  video.learning.classification = "promotional";

  assert.equal(
    evaluateVideoClearance(video, today, evidence()).ready,
    false
  );
});

test("unknown programme is rejected", () => {
  const video = fixture();
  video.learning.programmes = ["unknown-programme"];

  assert.equal(
    evaluateVideoClearance(video, today, evidence()).ready,
    false
  );
});

test("senior-unsuitable video is held", () => {
  const video = fixture();
  video.learning.seniorSuitability = "not-suitable";

  assert.equal(
    evaluateVideoClearance(video, today, evidence()).ready,
    false
  );
});

test("overdue review blocks clearance", () => {
  const video = fixture();
  video.learning.nextReviewOn = today;

  const result = evaluateVideoClearance(
    video,
    today,
    evidence()
  );

  assert.equal(result.status, "review-due");
  assert.equal(result.ready, false);
});

test("missing assessment reference blocks education clearance", () => {
  const video = fixture();
  video.learning.assessmentId = null;

  assert.equal(
    evaluateVideoClearance(video, today, evidence()).ready,
    false
  );
});

test("missing learning approval blocks clearance", () => {
  const video = fixture();
  video.learning.learningApproved = false;

  assert.equal(
    evaluateVideoClearance(video, today, evidence()).ready,
    false
  );
});

test("invalid evaluation date is rejected", () => {
  assert.throws(() =>
    evaluateVideoClearance(fixture(), "invalid", evidence())
  );
});
