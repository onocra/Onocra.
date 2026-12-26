
import test from "node:test";
import assert from "node:assert/strict";

import {
  inspectMaterial,
} from "../../functions/_lib/social-media-material.js";

const article = {
  sourceSystem: "LFA",
  sourceId: "LFA-001",
  sourceKind: "published-article",
  sourceStatus: "verification-candidate",
  candidateLanguages: ["EN"],
  title: "Digital Security",
  sourcePath: "/articles/security/",
};

const evidence = {
  sourceSystem: "LFA",
  sourceId: "LFA-001",
  language: "EN",
  contentDigest: "a".repeat(64),
};

const gallery = {
  sourceSystem: "GALLERY",
  sourceId: "gallery:phones:model-001",
  sourceStatus: "verification-candidate",
  candidateLanguages: [],
  modelId: "model-001",
  domain: "phones",
  brand: "Example",
  name: "Example Phone",
};

const dg = {
  sourceSystem: "DG",
  sourceId: "DG-001",
  sourceStatus: "verification-candidate",
  sourceRevision: "b".repeat(64),
  editorialAuthorized: true,
  deliveryGateOpen: true,
  candidateLanguages: ["EN", "DE"],
  titles: { EN: "Security", DE: "Sicherheit" },
};

const dgEvidence = {
  ...evidence,
  sourceSystem: "DG",
  sourceId: "DG-001",
};

test("Invalid source systems are rejected", async () => {
  await assert.rejects(
    inspectMaterial({ sourceSystem: "UNKNOWN" })
  );
});

test("Article without material evidence remains held", async () => {
  const result = await inspectMaterial(article, "EN");

  assert.equal(result.materialStatus, "held");
  assert.equal(result.materialFingerprint, null);
});

test("Article digest becomes candidate only", async () => {
  const result = await inspectMaterial(
    article, "EN", evidence
  );

  assert.equal(result.materialStatus, "digest-candidate");
  assert.match(result.materialFingerprint, /^[a-f0-9]{64}$/);
  assert.equal(result.distributionAllowed, false);
});

test("German article summary remains held", async () => {
  const result = await inspectMaterial(
    article, "DE", { ...evidence, language: "DE" }
  );

  assert.equal(result.materialStatus, "held");
});

test("Held source cannot produce material candidate", async () => {
  const result = await inspectMaterial(
    { ...article, sourceStatus: "held" },
    "EN",
    evidence
  );

  assert.equal(result.materialFingerprint, null);
});

test("Evidence from another source is rejected", async () => {
  const result = await inspectMaterial(
    article,
    "EN",
    { ...evidence, sourceId: "LFA-002" }
  );

  assert.equal(result.materialStatus, "held");
});

test("Invalid content digest remains held", async () => {
  const result = await inspectMaterial(
    article,
    "EN",
    { ...evidence, contentDigest: "invalid" }
  );

  assert.equal(result.materialStatus, "held");
});

test("Changed content digest changes fingerprint", async () => {
  const a = await inspectMaterial(article, "EN", evidence);

  const b = await inspectMaterial(
    article,
    "EN",
    { ...evidence, contentDigest: "c".repeat(64) }
  );

  assert.notEqual(a.materialFingerprint, b.materialFingerprint);
});

test("Gallery remains identity-only", async () => {
  const result = await inspectMaterial(gallery);

  assert.equal(result.materialStatus, "identity-only");
  assert.equal(result.materialFingerprint, null);
});

test("Gallery prices do not affect metadata fingerprint", async () => {
  const a = await inspectMaterial({ ...gallery, price: 500 });
  const b = await inspectMaterial({ ...gallery, price: 400 });

  assert.equal(a.metadataFingerprint, b.metadataFingerprint);
});

test("Gallery timestamps do not affect metadata fingerprint", async () => {
  const a = await inspectMaterial({
    ...gallery,
    snapshotGeneratedAt: "2026-12-25",
  });

  const b = await inspectMaterial({
    ...gallery,
    snapshotGeneratedAt: "2026-12-26",
  });

  assert.equal(a.metadataFingerprint, b.metadataFingerprint);
});

test("D&G editorial revision alone does not change material fingerprint", async () => {
  const a = await inspectMaterial(dg, "EN", dgEvidence);

  const b = await inspectMaterial(
    { ...dg, sourceRevision: "c".repeat(64) },
    "EN",
    dgEvidence
  );

  assert.equal(a.materialFingerprint, b.materialFingerprint);
});

test("D&G without authorization remains held", async () => {
  const result = await inspectMaterial(
    { ...dg, editorialAuthorized: false },
    "EN",
    dgEvidence
  );

  assert.equal(result.materialStatus, "held");
});

test("Flagship winner declaration remains held", async () => {
  const result = await inspectMaterial({
    sourceSystem: "FLAGSHIP",
    sourceId: "flagship:phones:test",
    sourceStatus: "verification-candidate",
    sourceKind: "community-discussion",
    candidateLanguages: ["EN", "DE"],
    finalScoreDeclared: false,
    winnerDeclared: true,
  }, "EN");

  assert.equal(result.materialStatus, "held");
});

test("All publication and distribution controls remain blocked", async () => {
  const result = await inspectMaterial(
    article, "EN", evidence
  );

  assert.equal(result.productionVerified, false);
  assert.equal(result.publicationEventAllowed, false);
  assert.equal(result.distributionAllowed, false);
});
