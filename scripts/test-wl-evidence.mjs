
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEvidenceEnvelope,
  validateEvidenceEvent,
  readEvidenceSnapshot,
} from "../functions/_lib/wl-evidence.mjs";
import {
  CLEARANCE_REQUIREMENTS,
} from "../src/lib/diagnosticsguides/videoClearance.mjs";
import {
  ACCESSIBILITY_REQUIREMENTS,
} from "../src/lib/diagnosticsguides/learningAccessibility.mjs";

const today = "2026-12-18";
const revision = "a".repeat(64);

for (const [policy, requirements] of [
  ["VCC-V1.0", CLEARANCE_REQUIREMENTS],
  ["SLA-V1.0", ACCESSIBILITY_REQUIREMENTS],
]) {
  const rows = requirements.map(r => ({
    record_key: "video:test",
    source_revision: revision,
    policy_version: policy,
    requirement_id: r.id,
    decision: "pass",
    evidence: "Synthetic test evidence",
    reviewed_on: today,
    next_review_on: "2027-03-18",
    actor: "shared-onocra-admin",
  }));

  const build = records => buildEvidenceEnvelope({
    videoId: "test",
    recordKey: "video:test",
    policy,
    rows: records,
    currentRevision: revision,
    today,
  });

  test(`${policy}: complete evidence`, () => {
    assert.equal(build(rows).status, "active");
    assert.equal(build(rows).publicationAuthorized, false);
  });

  test(`${policy}: missing evidence`, () => {
    assert.equal(build(rows.slice(1)).status, "incomplete");
  });

  test(`${policy}: duplicate evidence`, () => {
    assert.equal(
      build([...rows, rows[0]]).status,
      "incomplete"
    );
  });

  for (const [name, change] of [
    ["withdrawal", { decision: "withdraw" }],
    ["failed review", { decision: "changes-required" }],
    ["outdated revision", { source_revision: "b".repeat(64) }],
    ["expired evidence", {
      reviewed_on: "2026-12-01",
      next_review_on: today,
    }],
    ["invalid calendar date", {
      reviewed_on: "2026-02-30",
    }],
    ["incorrect resource", {
      record_key: "video:other",
    }],
  ]) {
    test(`${policy}: rejects ${name}`, () => {
      assert.equal(
        build([{ ...rows[0], ...change }, ...rows.slice(1)]).status,
        "incomplete"
      );
    });
  }

  test(`${policy}: strict calendar validation`, () => {
    assert.equal(
      validateEvidenceEvent({
        ...rows[0],
        reviewed_on: "2026-02-30",
      }, today).valid,
      false
    );
  });

  test(`${policy}: earliest review expiry`, () => {
    const result = build([
      { ...rows[0], next_review_on: "2027-01-01" },
      ...rows.slice(1),
    ]);

    assert.equal(result.nextReviewOn, "2027-01-01");
  });
}

test("Retrieval: latest event and resource binding", async () => {
  const rows = [{
    event_id: 2,
    record_key: "video:test",
    decision: "withdraw",
  }];

  const db = {
    prepare(sql) {
      assert.match(sql, /MAX\(h.event_id\)/);
      assert.match(sql, /h.policy_version = e.policy_version/);
      assert.match(sql, /h.requirement_id = e.requirement_id/);

      return {
        bind(key) {
          assert.equal(key, "video:test");
          return {
            all: async () => ({
              success: true,
              results: rows,
            }),
          };
        },
      };
    },
  };

  assert.deepEqual(
    await readEvidenceSnapshot(db, "video:test"),
    rows
  );
});

test("Retrieval: rejects invalid context", async () => {
  await assert.rejects(
    () => readEvidenceSnapshot(null, "video:test")
  );

  await assert.rejects(
    () => readEvidenceSnapshot({}, "")
  );
});

test("Retrieval: fails safely on database error", async () => {
  const db = {
    prepare: () => ({
      bind: () => ({
        all: async () => ({ success: false }),
      }),
    }),
  };

  await assert.rejects(
    () => readEvidenceSnapshot(db, "video:test")
  );
});
