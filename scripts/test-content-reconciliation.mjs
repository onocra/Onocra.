import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reconcileContentInventory } from "../src/lib/diagnosticsguides/contentReconciliation.mjs";
import { buildContentReconciliation } from "../functions/_lib/ccr-operational.mjs";
import { buildEditorialInventory } from "../functions/admin/diagnosticsguides.js";

const baseline = JSON.parse(readFileSync(new URL("../src/data/diagnosticsguides/contentRegister.json", import.meta.url), "utf8"));
const source = { key: "library:Resource:r1", id: "r1", kind: "Resource", dataset: "library" };

test("unmapped records are pending, not published", () => {
  const result = reconcileContentInventory(baseline, [source]);
  assert.equal(result.valid, true);
  assert.equal(result.summary.pending, 1);
  assert.equal(result.publicationAuthorized, false);
});

test("duplicate source keys hold reconciliation", () => {
  const result = reconcileContentInventory(baseline, [source, source]);
  assert.equal(result.valid, false);
  assert.equal(result.summary.held, 1);
});

test("unavailable inventory fails closed", () => {
  assert.equal(reconcileContentInventory(baseline, null).valid, false);
});

test("invalid source identity fails closed", () => {
  assert.equal(reconcileContentInventory(baseline, [{ ...source, id: "" }]).valid, false);
});

test("authoritative editorial inventory is reconciled without losing records", () => {
  const result = buildContentReconciliation();
  const inventory = buildEditorialInventory();
  assert.equal(result.valid, true);
  assert.ok(inventory.length > 0);
  assert.deepEqual(result.rows.map(row => row.key), inventory.map(row => row.key));
  assert.equal(result.summary.sourceRecords, inventory.length);
  assert.equal(result.summary.mapped + result.summary.pending, inventory.length);
  assert.equal(result.publicationAuthorized, false);
});
