
import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  appendEvidenceEvent,
  readEvidenceSnapshot,
} from "../functions/_lib/wl-evidence.mjs";

test("Multimedia evidence recording and history", async () => {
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
              all: async () => ({
                success: true,
                results: sqlite.prepare(sql).all(...args),
              }),
            };
          },
        };
      },
    };

    const today = "2026-12-18";
    const revision = "a".repeat(64);

    const row = {
      record_key: "video:test",
      source_revision: revision,
      policy_version: "VCC-V1.0",
      requirement_id: "VC-01",
      decision: "pass",
      evidence: "Synthetic evidence",
      reviewed_on: today,
      next_review_on: "2027-03-18",
      actor: "shared-onocra-admin",
    };

    const save = (record, head) =>
      appendEvidenceEvent(
        db, record, revision, today, head
      );

    assert.equal((await save(row, 0)).saved, true);

    assert.equal(
      (await save(row, 0)).reason,
      "concurrent-review-change"
    );

    assert.equal(
      (await save({
        ...row,
        source_revision: "b".repeat(64),
      }, 1)).reason,
      "revision-changed"
    );

    assert.equal(
      (await save({ ...row, evidence: "" }, 1)).saved,
      false
    );

    assert.equal(
      (await save({
        ...row,
        reviewed_on: "2026-12-01",
        next_review_on: today,
      }, 1)).reason,
      "review-expired"
    );

    const result = await save({
      ...row,
      decision: "withdraw",
    }, 1);

    assert.equal(result.saved, true);
    assert.equal(result.publicationAuthorized, false);

    const snapshot = await readEvidenceSnapshot(
      db, row.record_key
    );

    assert.equal(snapshot.length, 1);
    assert.equal(snapshot[0].decision, "withdraw");

    assert.equal(
      sqlite.prepare(
        "SELECT COUNT(*) AS total FROM dg_multimedia_evidence_events"
      ).get().total,
      2
    );

    assert.throws(() => sqlite.exec(
      "UPDATE dg_multimedia_evidence_events SET created_at=2"
    ));

    assert.throws(() => sqlite.exec(
      "DELETE FROM dg_multimedia_evidence_events"
    ));
  } finally {
    sqlite.close();
  }
});
