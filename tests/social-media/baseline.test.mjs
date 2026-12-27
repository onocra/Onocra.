
import test from "node:test";
import assert from "node:assert/strict";

import {
  reconcileBaseline,
} from "../../functions/_lib/social-media-baseline.js";

const source = {
  sourceSystem: "LFA",
  sourceId: "LFA-001",
  language: "EN",
  sourceStatus: "verification-candidate",
  metadataFingerprint: "a".repeat(64),
  materialFingerprint: "b".repeat(64),
  editorialRevision: null,
};

function scan(previous, current, options = {}) {
  return reconcileBaseline({
    sourceSystem: "LFA",
    previous,
    current,
    baselineEstablished: true,
    complete: true,
    ...options,
  });
}

function classification(previous, current, options) {
  return scan(previous, current, options)
    .records[0].classification;
}

test("First complete scan establishes baseline candidate", () => {
  const result = scan([], [source], {
    baselineEstablished: false,
  });

  assert.equal(
    result.records[0].classification,
    "initial-baseline"
  );

  assert.equal(
    result.baselineEstablishmentCandidate,
    true
  );
});

test("Identical source remains unchanged", () => {
  assert.equal(
    classification([source], [source]),
    "unchanged"
  );
});

test("New source becomes held candidate", () => {
  assert.equal(
    classification([], [source]),
    "new-source-candidate"
  );
});

test("Changed metadata is not a material revision", () => {
  assert.equal(
    classification([source], [{
      ...source,
      metadataFingerprint: "c".repeat(64),
    }]),
    "metadata-change"
  );
});

test("Changed material digest becomes revision candidate", () => {
  assert.equal(
    classification([source], [{
      ...source,
      materialFingerprint: "c".repeat(64),
    }]),
    "revision-candidate"
  );
});

test("New evidence is not a material revision", () => {
  assert.equal(
    classification(
      [{ ...source, materialFingerprint: null }],
      [source]
    ),
    "material-evidence-added"
  );
});

test("Lost material evidence remains held", () => {
  assert.equal(
    classification([source], [{
      ...source,
      materialFingerprint: null,
    }]),
    "material-evidence-missing"
  );
});

test("Editorial revision requires authorization recheck", () => {
  assert.equal(
    classification([source], [{
      ...source,
      editorialRevision: "d".repeat(64),
    }]),
    "authorization-recheck"
  );
});

test("Changed authorization event requires recheck", () => {
  assert.equal(
    classification([source], [{
      ...source,
      releaseEventId: 2,
    }]),
    "authorization-recheck"
  );
});

test("Newly eligible existing source requires recheck", () => {
  assert.equal(
    classification(
      [{ ...source, sourceStatus: "held" }],
      [source]
    ),
    "eligibility-change"
  );
});

test("Held source cannot become publication candidate", () => {
  assert.equal(
    classification([source], [{
      ...source,
      sourceStatus: "held",
    }]),
    "source-held"
  );
});

test("Excluded source remains excluded", () => {
  assert.equal(
    classification([source], [{
      ...source,
      sourceStatus: "excluded",
    }]),
    "excluded"
  );
});

test("Explicit withdrawal takes precedence", () => {
  assert.equal(
    classification([source], [{
      ...source,
      sourceStatus: "excluded",
      reasons: ["DG_RELEASE_WITHDRAWN"],
    }]),
    "withdrawn"
  );
});

test("Complete scan detects missing source", () => {
  assert.equal(
    classification([source], []),
    "missing-source"
  );
});

test("Incomplete scan cannot confirm missing source", () => {
  assert.equal(
    classification([source], [], { complete: false }),
    "absence-unconfirmed"
  );
});

test("Incomplete scan cannot establish initial baseline", () => {
  const result = scan([], [source], {
    complete: false,
    baselineEstablished: false,
  });

  assert.equal(
    result.baselineEstablishmentCandidate,
    false
  );

  assert.equal(
    result.records[0].classification,
    "scan-incomplete"
  );
});

test("Duplicate identities reject scan", () => {
  assert.throws(() => scan([], [source, source]));
});

test("Mixed source scopes reject scan", () => {
  assert.throws(() => scan([], [{
    ...source,
    sourceSystem: "DG",
  }]));
});

test("Gallery supports language-neutral identity", () => {
  const gallery = {
    ...source,
    sourceSystem: "GALLERY",
    sourceId: "gallery:phones:test",
    language: null,
    materialFingerprint: null,
  };

  const result = reconcileBaseline({
    sourceSystem: "GALLERY",
    current: [gallery],
    complete: true,
  });

  assert.equal(
    result.records[0].classification,
    "initial-baseline"
  );
});

test("All database and publication controls remain blocked", () => {
  const result = scan([], [source]);

  assert.equal(result.databaseWritesAllowed, false);
  assert.equal(result.publicationEventsAllowed, 0);
  assert.equal(result.distributionAllowed, 0);

  for (const row of result.records) {
    assert.equal(row.productionVerified, false);
    assert.equal(row.publicationEventAllowed, false);
    assert.equal(row.distributionAllowed, false);
  }
});
