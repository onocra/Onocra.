
import test from "node:test";
import assert from "node:assert/strict";

import {
  canonicalize,
  sha256,
  sourceIdentity,
  materialFingerprint,
} from "../../functions/_lib/social-media-source-revision.js";

const identity = {
  sourceSystem: "LFA",
  sourceId: "LFA-001",
  language: "EN",
};

test("Canonicalization sorts object keys", () => {
  assert.equal(
    JSON.stringify(canonicalize({ b: 2, a: 1 })),
    '{"a":1,"b":2}'
  );
});

test("Identical material produces identical fingerprints", async () => {
  assert.equal(
    await sha256({ title: "ONOCRA", version: 1 }),
    await sha256({ version: 1, title: "ONOCRA" })
  );
});

test("Material changes produce different fingerprints", async () => {
  assert.notEqual(
    await sha256({ title: "Original" }),
    await sha256({ title: "Updated" })
  );
});

test("Fingerprint is valid SHA-256", async () => {
  assert.match(
    await sha256({ title: "ONOCRA" }),
    /^[a-f0-9]{64}$/
  );
});

test("Nested object ordering remains deterministic", async () => {
  assert.equal(
    await sha256({ content: { b: 2, a: 1 } }),
    await sha256({ content: { a: 1, b: 2 } })
  );
});

test("Array ordering remains significant", async () => {
  assert.notEqual(
    await sha256(["a", "b"]),
    await sha256(["b", "a"])
  );
});

test("Invalid numeric values are rejected", () => {
  assert.throws(() => canonicalize(NaN));
  assert.throws(() => canonicalize(Infinity));
});

test("Unsupported values are rejected", () => {
  assert.throws(() => canonicalize(undefined));
  assert.throws(() => canonicalize(new Date()));
  assert.throws(() => canonicalize(() => {}));
});

test("Source identity remains stable", () => {
  assert.equal(
    sourceIdentity(identity),
    sourceIdentity({
      language: "EN",
      sourceId: "LFA-001",
      sourceSystem: "LFA",
    })
  );
});

test("Source namespaces remain separate", () => {
  assert.notEqual(
    sourceIdentity(identity),
    sourceIdentity({
      ...identity,
      sourceSystem: "DG",
    })
  );
});

test("English and German identities remain separate", () => {
  assert.notEqual(
    sourceIdentity(identity),
    sourceIdentity({
      ...identity,
      language: "DE",
    })
  );
});

test("Invalid source identities are rejected", () => {
  assert.throws(() =>
    sourceIdentity({ ...identity, sourceId: "" })
  );

  assert.throws(() =>
    sourceIdentity({ ...identity, sourceSystem: "" })
  );

  assert.throws(() =>
    sourceIdentity({ ...identity, language: "FR" })
  );
});

test("Material fingerprint is bound to source identity", async () => {
  const material = { title: "ONOCRA" };

  assert.notEqual(
    await materialFingerprint(identity, material),
    await materialFingerprint(
      { ...identity, sourceId: "LFA-002" },
      material
    )
  );
});

test("Missing material evidence is rejected", async () => {
  await assert.rejects(
    materialFingerprint(identity, {})
  );

  await assert.rejects(
    materialFingerprint(identity, null)
  );
});

test("Locale-specific fingerprints remain separate", async () => {
  const material = { title: "ONOCRA" };

  assert.notEqual(
    await materialFingerprint(identity, material),
    await materialFingerprint(
      { ...identity, language: "DE" },
      material
    )
  );
});
