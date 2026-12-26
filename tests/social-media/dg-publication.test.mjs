
import test from "node:test";
import assert from "node:assert/strict";

import {
  classifyDgSource,
  inspectDgSource,
} from "../../functions/_lib/social-media-dg-source.js";

import {
  RELEASE_POLICY,
} from "../../functions/admin/diagnosticsguides-release.js";

const revision = "a".repeat(64);

const row = {
  key: "DG-TEST-001",
  kind: "Resource",
  en: "Synthetic test resource",
  de: "Synthetische Testressource",
  record: {
    publicationAllowed: true,
    status: "approved-for-publication",
    releaseAccess: "free",
    releaseAudience: "general-guidance",
    releaseMarkets: ["US", "UK", "DE"],
    releaseLanguages: ["en", "de"],
  },
};

const quality = {
  accepted: true,
  review: { event_id: 12 },
  head: 34,
};

const event = {
  event_id: 56,
  record_key: row.key,
  decision: "authorize",
  source_revision: revision,
  policy_version: RELEASE_POLICY,
  review_event_id: 12,
  quality_event_id: 34,
};

const enabled = {
  DG_PUBLICATION_ENABLED: "true",
  DG_PUBLICATION_SUSPENDED: "false",
};

function classify(
  r = row,
  q = quality,
  e = event,
  rev = revision,
  env = enabled
) {
  return classifyDgSource(r, q, e, rev, env);
}

test("Authorized D&G source becomes candidate only", () => {
  const result = classify();

  assert.equal(
    result.sourceStatus,
    "verification-candidate"
  );

  assert.equal(result.editorialAuthorized, true);
  assert.deepEqual(result.candidateLanguages, ["EN", "DE"]);
  assert.equal(result.productionVerified, false);
  assert.equal(result.distributionAllowed, false);
});

test("Missing release authorization remains held", () => {
  assert.equal(
    classify(row, quality, null).sourceStatus,
    "held"
  );
});

test("Withdrawal excludes source", () => {
  assert.equal(
    classify(row, quality, {
      ...event,
      decision: "withdraw",
    }).sourceStatus,
    "excluded"
  );
});

test("Suspension holds source", () => {
  assert.equal(
    classify(row, quality, {
      ...event,
      decision: "suspend",
    }).sourceStatus,
    "held"
  );
});

test("Stale source revision remains held", () => {
  assert.equal(
    classify(row, quality, event, "b".repeat(64))
      .sourceStatus,
    "held"
  );
});

test("Invalid revision remains held", () => {
  assert.equal(
    classify(row, quality, event, "invalid")
      .sourceStatus,
    "held"
  );
});

test("Stale editorial review remains held", () => {
  assert.equal(
    classify(row, {
      ...quality,
      review: { event_id: 13 },
    }).sourceStatus,
    "held"
  );
});

test("Stale quality event remains held", () => {
  assert.equal(
    classify(row, {
      ...quality,
      head: 35,
    }).sourceStatus,
    "held"
  );
});

test("Unaccepted quality remains held", () => {
  assert.equal(
    classify(row, {
      ...quality,
      accepted: false,
    }).sourceStatus,
    "held"
  );
});

test("Outdated release policy remains held", () => {
  assert.equal(
    classify(row, quality, {
      ...event,
      policy_version: "old",
    }).sourceStatus,
    "held"
  );
});

test("Release belonging to another source is rejected", () => {
  assert.equal(
    classify(row, quality, {
      ...event,
      record_key: "OTHER",
    }).sourceStatus,
    "held"
  );
});

test("Unapproved source remains held", () => {
  assert.equal(
    classify({
      ...row,
      record: {
        ...row.record,
        publicationAllowed: false,
      },
    }).sourceStatus,
    "held"
  );
});

test("Provider progression remains held", () => {
  assert.equal(
    classify({
      ...row,
      record: {
        ...row.record,
        purpose: "provider-progression-only",
      },
    }).sourceStatus,
    "held"
  );
});

test("Unverified bilingual release remains held", () => {
  assert.equal(
    classify({
      ...row,
      record: {
        ...row.record,
        releaseLanguages: ["en"],
      },
    }).sourceStatus,
    "held"
  );
});

test("External training references remain held", () => {
  assert.equal(
    classify({
      ...row,
      kind: "External training reference",
    }).sourceStatus,
    "held"
  );
});

test("Unreviewed video remains held", () => {
  assert.equal(
    classify({
      ...row,
      kind: "Video",
    }).sourceStatus,
    "held"
  );
});

test("Default global delivery configuration is held", () => {
  assert.equal(
    classify(row, quality, event, revision, {})
      .sourceStatus,
    "held"
  );
});

test("Global suspension overrides authorization", () => {
  assert.equal(
    classify(row, quality, event, revision, {
      ...enabled,
      DG_PUBLICATION_SUSPENDED: "true",
    }).sourceStatus,
    "held"
  );
});

test("Invalid source identifier is rejected", () => {
  assert.throws(
    () => classifyDgSource({}, quality, event, revision),
    /Invalid D&G source identifier/
  );
});

test("Unknown inventory source is rejected", async () => {
  await assert.rejects(
    () => inspectDgSource("__UNKNOWN_SMD_TEST_SOURCE__"),
    /Unknown D&G source/
  );
});

test("Publication and distribution remain blocked", () => {
  const result = classify();

  assert.equal(result.canonicalUrl, null);
  assert.equal(result.productionVerified, false);
  assert.equal(result.publicationEventAllowed, false);
  assert.equal(result.distributionAllowed, false);
  assert.equal(result.distributionStatus, "held");
});

