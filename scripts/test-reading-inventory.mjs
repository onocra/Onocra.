import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildReadingInventory } from "../src/lib/diagnosticsguides/readingInventory.mjs";

const read = path =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const library = read("../src/data/diagnosticsguides/library.json");
const articles = read("../functions/_lib/latest-article-register.json");

test("reading inventory preserves source identities and release holds", () => {
  const rows = buildReadingInventory(library, articles);
  assert.equal(rows.length, library.resources.length + articles.records.length);
  assert.deepEqual(
    rows.map(row => row.id),
    [
      ...library.resources.map(row => row.resourceId),
      ...articles.records.map(row => row.id),
    ]
  );
  assert.ok(rows.every(row => !row.publicationReady));
  assert.ok(rows.every(row => row.routeCandidate === "read-learn"));
});

test("duplicate identities fail closed", () => {
  assert.throws(
    () =>
      buildReadingInventory(
        { resources: [{ resourceId: "same" }] },
        { records: [{ id: "same" }] }
      ),
    /duplicate/
  );
});
