import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { previewContentMappings } from "../src/lib/diagnosticsguides/contentMapping.mjs";

const register = JSON.parse(readFileSync(new URL("../src/data/diagnosticsguides/contentRegister.json", import.meta.url), "utf8"));
register.topics = [{ id: "test-topic" }];
const source = { key: "library:Resource:test", id: "test", kind: "Resource", dataset: "library" };
const mapping = {
  resourceId: "test-resource",
  sourceRecordKey: source.key,
  programmeIds: ["catch-the-leap"],
  topicIds: ["test-topic"],
  routeIds: ["read-learn"],
  ownership: "onocra-original",
  contentLevel: "foundation",
  targetAudiences: ["elderly", "households", "parents-guardians", "youth-16-plus"],
  learningModes: ["read"],
  priority: "launch-mandatory",
  languages: ["en"],
  markets: ["global"],
};

test("Catch the Leap accepts cross-generational audiences without publication", () => {
  const result = previewContentMappings(register, [source], [mapping]);
  assert.equal(result.valid, true);
  assert.equal(result.publicationAuthorized, false);
  assert.equal(register.resourceMappings.length, 0);
});

for (const [name, change] of [
  ["under-16 audience", { targetAudiences: ["under-16"] }],
  ["Seed and Sapling non-parent audience", { programmeIds: ["seed-sapling"] }],
  ["missing languages", { languages: [] }],
  ["missing markets", { markets: [] }],
  ["unknown requirement", { requirementIds: ["missing"] }],
]) {
  test(name + " rejected", () => {
    assert.equal(previewContentMappings(register, [source], [{ ...mapping, ...change }]).valid, false);
  });
}

test("supporting references cannot become content candidates", () => {
  assert.equal(previewContentMappings(register, [{ ...source, kind: "Source" }], [mapping]).valid, false);
});

test("duplicate proposals rejected", () => {
  assert.equal(previewContentMappings(register, [source], [mapping, mapping]).valid, false);
});

test("existing mappings cannot be overwritten", () => {
  const existing = { ...register, resourceMappings: [mapping] };
  assert.equal(previewContentMappings(existing, [source], [mapping]).valid, false);
});

test("requirement dimensions must match", () => {
  const withRequirement = { ...register, requirements: [{
    id: "req", programmeId: "catch-the-leap", topicId: "test-topic",
    routeId: "watch-learn", ownership: "onocra-original",
  }] };
  assert.equal(previewContentMappings(withRequirement, [source], [{ ...mapping, requirementIds: ["req"] }]).valid, false);
});
