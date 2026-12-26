
import test from "node:test";
import assert from "node:assert/strict";

import {
  buildGallerySourceInventory,
  classifyFlagshipDiscussion,
} from "../../functions/_lib/social-media-gallery-source.js";

import currentSnapshot from
  "../../functions/_lib/gallery-control.generated.js";

const model = {
  id: "test-phone-001",
  name: "Synthetic test phone",
  brand: "Test brand",
  year: "2026",
  condition: "new",
  prices: { US: ["manufacturer-new"] },
};

function fixture() {
  return {
    version: 1,
    generatedAt: "2026-12-23T12:00:00Z",
    domains: {
      phones: {
        status: "audited",
        modelCount: 1,
        expectedModels: 1,
        records: [{ ...model }],
      },
      tablets: {
        status: "audited",
        modelCount: 1,
        records: [{
          ...model,
          id: "test-tablet-001",
        }],
      },
      computers: {
        status: "planned",
        modelCount: 0,
        records: [],
      },
    },
  };
}

const discussion = {
  id: "opening-2026-12-a1-s1",
  kind: "community-discussion",
  anchor: "discussion",
  title: {
    en: "Opening flagship discussion",
    de: "Erste Smartphone-Diskussion",
  },
  finalScoreDeclared: false,
  winnerDeclared: false,
};

test("Audited phone and tablet models become candidates", () => {
  const result = buildGallerySourceInventory(fixture());
  assert.equal(result.total, 2);
  assert.equal(result.candidates, 2);
});

test("Planned computer gallery remains held", () => {
  const result = buildGallerySourceInventory(fixture());
  assert.equal(
    result.domains.find(d => d.domain === "computers")
      .sourceStatus,
    "held"
  );
});

test("Missing snapshot timestamp holds all models", () => {
  const data = fixture();
  data.generatedAt = null;
  assert.equal(buildGallerySourceInventory(data).candidates, 0);
});

test("Unverified gallery domain remains held", () => {
  const data = fixture();
  data.domains.phones.status = "unverified";
  assert.equal(buildGallerySourceInventory(data).candidates, 1);
});

test("Phone catalogue count mismatch remains held", () => {
  const data = fixture();
  data.domains.phones.expectedModels = 2;
  assert.equal(buildGallerySourceInventory(data).candidates, 1);
});

test("Invalid model count remains held", () => {
  const data = fixture();
  data.domains.phones.modelCount = 2;
  assert.equal(buildGallerySourceInventory(data).candidates, 1);
});

test("Duplicate model IDs are rejected", () => {
  const data = fixture();
  data.domains.phones.records.push({ ...model });
  assert.throws(
    () => buildGallerySourceInventory(data),
    /Duplicate gallery model identifier/
  );
});

test("Invalid model IDs are rejected", () => {
  const data = fixture();
  data.domains.phones.records[0].id = "";
  assert.throws(
    () => buildGallerySourceInventory(data),
    /Invalid gallery model identifier/
  );
});

test("Incomplete model identity remains held", () => {
  const data = fixture();
  data.domains.phones.records[0].brand = "";
  assert.equal(buildGallerySourceInventory(data).candidates, 1);
});

test("Unsupported snapshot versions are rejected", () => {
  assert.throws(
    () => buildGallerySourceInventory({ version: 99 }),
    /Unsupported gallery snapshot/
  );
});

test("Price changes do not change source identity", () => {
  const data = fixture();
  const before = buildGallerySourceInventory(data);
  data.domains.phones.records[0].prices = {
    US: ["gallery-archived"],
  };
  const after = buildGallerySourceInventory(data);
  assert.deepEqual(before, after);
});

test("Gallery adapter excludes technical and price payloads", () => {
  const result = buildGallerySourceInventory(fixture());
  for (const row of result.records) {
    assert.equal("prices" in row, false);
    assert.equal("fields" in row, false);
    assert.equal("score" in row, false);
  }
});

test("Current generated snapshot can be classified", () => {
  const result = buildGallerySourceInventory(currentSnapshot);
  assert.equal(result.publicationEventsAllowed, 0);
  assert.equal(result.distributionAllowed, 0);
});

test("Opening flagship discussion is a candidate only", () => {
  const result = classifyFlagshipDiscussion(discussion);
  assert.equal(result.sourceStatus, "verification-candidate");
  assert.equal(result.originalPublishedDate, null);
  assert.equal(result.publicationDateVerified, false);
});

test("Completed review requires separate authorization", () => {
  assert.equal(
    classifyFlagshipDiscussion({
      ...discussion,
      kind: "completed-review",
    }).sourceStatus,
    "held"
  );
});

test("Award winner claim remains held", () => {
  assert.equal(
    classifyFlagshipDiscussion({
      ...discussion,
      winnerDeclared: true,
    }).sourceStatus,
    "held"
  );
});

test("Final editorial score claim remains held", () => {
  assert.equal(
    classifyFlagshipDiscussion({
      ...discussion,
      finalScoreDeclared: true,
    }).sourceStatus,
    "held"
  );
});

test("Missing German metadata remains held", () => {
  assert.equal(
    classifyFlagshipDiscussion({
      ...discussion,
      title: { en: "Opening discussion" },
    }).sourceStatus,
    "held"
  );
});

test("Unexpected discussion destination remains held", () => {
  assert.equal(
    classifyFlagshipDiscussion({
      ...discussion,
      anchor: "award",
    }).sourceStatus,
    "held"
  );
});

test("Invalid flagship identifier is rejected", () => {
  assert.throws(
    () => classifyFlagshipDiscussion({ id: "" }),
    /Invalid flagship discussion identifier/
  );
});

test("All candidates require baseline and production verification", () => {
  const result = buildGallerySourceInventory(fixture());

  const rows = [
    ...result.records,
    ...result.domains,
    classifyFlagshipDiscussion(discussion),
  ];

  for (const row of rows) {
    assert.equal(row.baselineRequired, true);
    assert.equal(row.productionVerified, false);
    assert.equal(row.publicationEventAllowed, false);
    assert.equal(row.distributionAllowed, false);
    assert.equal(row.distributionStatus, "held");
  }
});
