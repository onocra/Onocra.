
import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

import {
  buildWatchLearnInventory,
} from "../functions/_lib/wl-operational.mjs";

import {
  appendEvidenceEvent,
} from "../functions/_lib/wl-evidence.mjs";

test("Dashboard fails safely without evidence database", async () => {
  const data = await buildWatchLearnInventory();

  assert.ok(data.videos.length > 0);
  assert.equal(data.summary.evidenceAvailable, false);
  assert.equal(data.summary.evidenceStarted, null);
  assert.equal(data.summary.publicationAuthorized, null);

  assert.ok(
    data.videos.every(v => !v.evidence.available)
  );

  assert.ok(
    data.videos.every(v => !v.readiness.clearanceReady)
  );
});

test("Dashboard handles evidence database failure", async () => {
  const db = {
    prepare() {
      throw new Error("Synthetic database failure");
    },
  };

  const data = await buildWatchLearnInventory(db);

  assert.equal(data.summary.evidenceAvailable, false);
  assert.equal(data.summary.evidenceStarted, null);
  assert.equal(data.summary.publicationAuthorized, null);
});

test("Dashboard retrieves current evidence and withdrawals", async () => {
  const sqlite = new DatabaseSync(":memory:");

  try {
    sqlite.exec(
      readFileSync(
        new URL(
          "./sql/dg-multimedia-evidence-v1.sql",
          import.meta.url
        ),
        "utf8"
      )
    );

    const db = {
      prepare(sql) {
        return {
          all: async () => ({
            success: true,
            results: sqlite.prepare(sql).all(),
          }),

          bind(...args) {
            return {
              run: async () => ({
                success: true,
                meta: {
                  changes: Number(
                    sqlite.prepare(sql).run(...args).changes
                  ),
                },
              }),
            };
          },
        };
      },
    };

    const before = await buildWatchLearnInventory(db);

    assert.equal(before.summary.evidenceAvailable, true);
    assert.equal(before.summary.evidenceStarted, 0);

    const video = before.videos[0];
    const revision = before.currentRevision;
    const today = before.today;

    const next = new Date(`${today}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 30);

    const nextReview = next.toISOString().slice(0, 10);

    const row = {
      record_key: video.key,
      source_revision: revision,
      policy_version: "VCC-V1.0",
      requirement_id: "VC-01",
      decision: "pass",
      evidence: "Synthetic dashboard test",
      reviewed_on: today,
      next_review_on: nextReview,
      actor: "shared-onocra-admin",
    };

    const saved = await appendEvidenceEvent(
      db, row, revision, today, 0
    );

    assert.equal(saved.saved, true);

    const after = await buildWatchLearnInventory(db);

    const reviewed = after.videos.find(
      v => v.key === video.key
    );

    assert.equal(after.summary.evidenceStarted, 1);
    assert.equal(reviewed.evidence.clearancePassed, 1);
    assert.equal(reviewed.evidence.accessibilityPassed, 0);
    assert.equal(reviewed.evidence.nextEvidenceReviewOn, nextReview);
    assert.equal(reviewed.readiness.clearanceReady, false);
    assert.equal(after.summary.publicationAuthorized, null);

    assert.ok(
      after.videos
        .filter(v => v.key !== video.key)
        .every(v => v.evidence.recordedRequirements === 0)
    );

    const withdrawn = await appendEvidenceEvent(
      db,
      {
        ...row,
        decision: "withdraw",
        evidence: "Synthetic withdrawal",
      },
      revision,
      today,
      1
    );

    assert.equal(withdrawn.saved, true);

    const latest = await buildWatchLearnInventory(db);

    const current = latest.videos.find(
      v => v.key === video.key
    );

    assert.equal(current.evidence.clearancePassed, 0);
    assert.equal(current.evidence.nextEvidenceReviewOn, null);
    assert.equal(current.readiness.clearanceReady, false);
    assert.equal(latest.summary.publicationAuthorized, null);

  } finally {
    sqlite.close();
  }
});
