import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildContentIndex, selectIndexedResourceIds } from "../src/lib/diagnosticsguides/contentIndex.mjs";
import { buildOperationalContentIndex } from "../functions/_lib/ccr-operational.mjs";

const register = JSON.parse(readFileSync(new URL("../src/data/diagnosticsguides/contentRegister.json", import.meta.url), "utf8"));
const source = { key: "library:Resource:test", id: "test", kind: "Resource", dataset: "library" };
const mapping = {
  resourceId: "test-resource",
  sourceRecordKey: source.key,
  programmeIds: ["catch-the-leap", "household-digital-empowerment"],
  topicIds: ["test-topic"],
  routeIds: ["read-learn", "watch-learn"],
  placements: [
    { programmeId: "catch-the-leap", topicId: "test-topic", routeId: "read-learn" },
    { programmeId: "household-digital-empowerment", topicId: "test-topic", routeId: "watch-learn" },
  ],
  ownership: "onocra-original",
  contentLevel: "foundation",
  targetAudiences: ["households"],
  learningModes: ["read", "watch"],
  priority: "launch-mandatory",
  languages: ["en"],
  markets: ["global"],
};
const fixture = { ...register, topics: [{ id: "test-topic" }], resourceMappings: [mapping] };

test("one resource is indexed across multiple programmes and routes", () => {
  const index = buildContentIndex(fixture, [source]);
  assert.equal(index.valid, true);
  assert.equal(index.records.size, 1);
  for (const programme of mapping.programmeIds) {
    for (const route of mapping.routeIds) {
      assert.deepEqual(selectIndexedResourceIds(index, { programme, route }), mapping.placements.some(p => p.programmeId === programme && p.routeId === route) ? [mapping.resourceId] : []);
    }
  }
});

test("filters intersect and never silently broaden", () => {
  const index = buildContentIndex(fixture, [source]);
  assert.deepEqual(selectIndexedResourceIds(index, { route: "read-learn", audience: "elderly" }), []);
  assert.deepEqual(selectIndexedResourceIds(index, { language: "de" }), []);
  assert.deepEqual(selectIndexedResourceIds(index, { unknown: "anything" }), []);
});

test("invalid inventory returns no indexed resources", () => {
  const index = buildContentIndex(fixture, []);
  assert.equal(index.valid, false);
  assert.deepEqual(selectIndexedResourceIds(index), []);
});

test("operational records cannot enter the content index", () => {
  const index = buildContentIndex(fixture, [{ ...source, kind: "Service control" }]);
  assert.equal(index.valid, false);
  assert.equal(index.records.size, 0);
});

test("missing geographical applicability blocks indexing", () => {
  const index = buildContentIndex({ ...fixture, resourceMappings: [{ ...mapping, markets: [] }] }, [source]);
  assert.equal(index.valid, false);
});

test("operational index never authorizes publication", () => {
  const index = buildOperationalContentIndex();
  assert.equal(index.valid, true);
  assert.equal(index.publicationAuthorized, false);
  assert.equal(index.records.size, register.resourceMappings.length);
});
