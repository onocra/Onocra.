
import test from "node:test";
import assert from "node:assert/strict";

import {
  prepareBaselineInventory,
  inspectBaselineScan,
} from "../../functions/_lib/social-media-baseline-integration.js";

import {
  classifyArticleSource,
} from "../../functions/_lib/social-media-publication.js";

import {
  classifyFlagshipDiscussion,
} from "../../functions/_lib/social-media-gallery-source.js";

const article = classifyArticleSource({
  id: "LFA-001",
  kind: "published-article",
  title: "Digital Security",
  hub: "digital-security",
  language: "EN full article; DE summary",
  originalPublishedDate: "2026-12-26",
  hubOrArticlePath: "/articles/security/",
});

const evidence = {
  sourceSystem: "LFA",
  sourceId: "LFA-001",
  language: "EN",
  contentDigest: "a".repeat(64),
};

const gallery = {
  sourceSystem: "GALLERY",
  sourceId: "gallery:phones:test",
  sourceStatus: "verification-candidate",
  sourceKind: "gallery-model",
  domain: "phones",
  modelId: "test",
  name: "Example Phone",
  brand: "Example",
  candidateLanguages: [],
};

const dg = {
  sourceSystem: "DG",
  sourceId: "DG-001",
  sourceStatus: "verification-candidate",
  sourceRevision: "b".repeat(64),
  editorialAuthorized: true,
  deliveryGateOpen: true,
  candidateLanguages: ["EN", "DE"],
  titles: {
    EN: "Security",
    DE: "Sicherheit",
  },
  releaseEventId: 10,
  reviewEventId: 20,
  qualityEventId: 30,
};

test("Article adapter connects to material inventory", async () => {
  const result = await prepareBaselineInventory({
    sourceSystem: "LFA",
    records: [article],
    evidence: [evidence],
  });

  assert.equal(result.identityCount, 1);
  assert.equal(result.records[0].language, "EN");
  assert.equal(
    result.records[0].materialStatus,
    "digest-candidate"
  );
});

test("German article summary is not promoted to full article", async () => {
  const result = await prepareBaselineInventory({
    sourceSystem: "LFA",
    records: [article],
  });

  assert.deepEqual(
    result.records.map(row => row.language),
    ["EN"]
  );
});

test("Gallery identity remains language-neutral", async () => {
  const result = await prepareBaselineInventory({
    sourceSystem: "GALLERY",
    records: [gallery],
  });

  assert.equal(result.records[0].language, null);
  assert.equal(
    result.records[0].materialStatus,
    "identity-only"
  );
});

test("Flagship discussion preserves both locale identities", async () => {
  const discussion = classifyFlagshipDiscussion({
    id: "discussion-001",
    kind: "community-discussion",
    anchor: "discussion",
    title: {
      en: "Opening discussion",
      de: "Diskussion",
    },
    finalScoreDeclared: false,
    winnerDeclared: false,
  });

  const result = await prepareBaselineInventory({
    sourceSystem: "FLAGSHIP",
    records: [discussion],
  });

  assert.deepEqual(
    result.records.map(row => row.language),
    ["EN", "DE"]
  );
});

test("D&G authorization event references are preserved", async () => {
  const result = await prepareBaselineInventory({
    sourceSystem: "DG",
    records: [dg],
  });

  for (const row of result.records) {
    assert.equal(row.releaseEventId, 10);
    assert.equal(row.reviewEventId, 20);
    assert.equal(row.qualityEventId, 30);
  }
});

test("Held D&G sources retain their tracked identities", async () => {
  const result = await prepareBaselineInventory({
    sourceSystem: "DG",
    records: [{
      ...dg,
      sourceStatus: "held",
      candidateLanguages: [],
    }],
  });

  assert.equal(result.identityCount, 2);

  for (const row of result.records) {
    assert.equal(row.sourceStatus, "held");
  }
});

test("Withdrawn D&G source is explicitly blocked", async () => {
  const result = await inspectBaselineScan({
    sourceSystem: "DG",
    records: [{
      ...dg,
      sourceStatus: "excluded",
      candidateLanguages: [],
      reasons: ["DG_RELEASE_WITHDRAWN"],
    }],
  });

  assert.equal(
    result.reconciliation.counts.withdrawn,
    2
  );
});

test("Duplicate source identities reject integration", async () => {
  await assert.rejects(
    prepareBaselineInventory({
      sourceSystem: "LFA",
      records: [article, article],
    })
  );
});

test("Duplicate evidence rejects integration", async () => {
  await assert.rejects(
    prepareBaselineInventory({
      sourceSystem: "LFA",
      records: [article],
      evidence: [evidence, evidence],
    })
  );
});

test("Unmatched evidence rejects integration", async () => {
  await assert.rejects(
    prepareBaselineInventory({
      sourceSystem: "LFA",
      records: [article],
      evidence: [{
        ...evidence,
        sourceId: "LFA-999",
      }],
    })
  );
});

test("Mixed source inventories reject integration", async () => {
  await assert.rejects(
    prepareBaselineInventory({
      sourceSystem: "LFA",
      records: [article, gallery],
    })
  );
});

test("Unverified scan cannot establish baseline", async () => {
  const result = await inspectBaselineScan({
    sourceSystem: "LFA",
    records: [article],
    evidence: [evidence],
    complete: true,
  });

  assert.equal(result.completenessVerified, false);
  assert.equal(
    result.reconciliation.baselineEstablishmentCandidate,
    false
  );

  assert.equal(
    result.reconciliation.records[0].classification,
    "scan-incomplete"
  );
});

test("Missing source remains unconfirmed", async () => {
  const initial = await prepareBaselineInventory({
    sourceSystem: "LFA",
    records: [article],
  });

  const result = await inspectBaselineScan({
    sourceSystem: "LFA",
    records: [],
    previous: initial.records,
    baselineEstablished: true,
  });

  assert.equal(
    result.reconciliation.records[0].classification,
    "absence-unconfirmed"
  );
});

test("Unauthorized locale remains held", async () => {
  const result = await prepareBaselineInventory({
    sourceSystem: "DG",
    records: [{
      ...dg,
      candidateLanguages: ["EN"],
    }],
  });

  const german = result.records.find(
    row => row.language === "DE"
  );

  assert.equal(german.sourceStatus, "held");
});

test("Integrated pipeline cannot activate publication", async () => {
  const result = await inspectBaselineScan({
    sourceSystem: "LFA",
    records: [article],
    evidence: [evidence],
  });

  assert.equal(result.baselineAcceptanceAllowed, false);
  assert.equal(result.databaseWritesAllowed, false);
  assert.equal(result.publicationEventsAllowed, 0);
  assert.equal(result.distributionAllowed, 0);
});
