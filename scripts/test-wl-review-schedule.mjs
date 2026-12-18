
import assert from "node:assert/strict";
import test from "node:test";

import {
  buildReviewSchedule,
} from "../functions/_lib/wl-review-schedule.mjs";

const today = "2026-12-18";

function video(overrides = {}) {
  return {
    key: "test-video",
    en: "Synthetic test video",
    classification: "educational",
    nextReviewOn: "2027-03-18",
    evidence: {
      clearancePassed: 10,
      accessibilityPassed: 10,
      withdrawnRequirements: 0,
      outdatedRequirements: 0,
      expiredRequirements: 0,
      nextEvidenceReviewOn: null,
    },
    ...overrides,
  };
}

const dateCases = [
  ["2026-12-17", "review-overdue", "critical"],
  ["2026-12-18", "review-today", "high"],
  ["2026-12-25", "review-within-seven-days", "high"],
  ["2026-12-26", "review-within-thirty-days", "planning"],
  ["2027-01-17", "review-within-thirty-days", "planning"],
  [null, "review-unscheduled", "planning"],
  ["2026-02-30", "review-unscheduled", "planning"],
];

for (const [date, code, priority] of dateCases) {
  test(`Review schedule: ${code} (${date})`, () => {
    const result = buildReviewSchedule(
      [video({ nextReviewOn: date })],
      today,
      true
    );

    assert.ok(
      result.alerts.some(
        a => a.code === code && a.priority === priority
      )
    );

    assert.equal(result.publicationAuthorized, false);
  });
}

test("No alert for review beyond thirty days", () => {
  const result = buildReviewSchedule(
    [video()], today, true
  );

  assert.equal(result.summary.total, 0);
});

test("Earliest evidence review takes precedence", () => {
  const item = video();

  item.evidence.nextEvidenceReviewOn = "2026-12-20";

  const result = buildReviewSchedule(
    [item], today, true
  );

  assert.ok(result.alerts.some(
    a => a.code === "review-within-seven-days"
  ));
});

test("Database failure generates critical alert", () => {
  const result = buildReviewSchedule(
    [video()], today, false
  );

  assert.ok(result.alerts.some(
    a => a.code === "database-unavailable"
  ));

  assert.equal(result.summary.critical, 1);
  assert.equal(result.summary.workQueue, 0);
});

test("Withdrawn, outdated and expired evidence", () => {
  const item = video();

  item.evidence.withdrawnRequirements = 1;
  item.evidence.outdatedRequirements = 2;
  item.evidence.expiredRequirements = 3;
  item.evidence.clearancePassed = 4;

  const result = buildReviewSchedule(
    [item], today, true
  );

  const codes = result.alerts.map(a => a.code);

  assert.ok(codes.includes("evidence-withdrawn"));
  assert.ok(codes.includes("evidence-outdated"));
  assert.ok(codes.includes("evidence-expired"));
  assert.ok(codes.includes("evidence-incomplete"));

  assert.equal(result.summary.critical, 3);
  assert.equal(result.summary.workQueue, 1);
  assert.equal(result.alerts[0].priority, "critical");
});

test("Unclassified learning profile creates planning task", () => {
  const result = buildReviewSchedule(
    [video({ classification: null })],
    today,
    true
  );

  assert.ok(result.alerts.some(
    a => a.code === "classification-pending"
  ));
});
