import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildQuickHelpInventory } from "../src/lib/diagnosticsguides/quickHelpInventory.mjs";

const read = path =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const library = read("../src/data/diagnosticsguides/library.json");
const household = read("../src/data/diagnosticsguides/householdGapPacks.json");

test("guidance inventory retains existing packs without releasing content", () => {
  const rows = buildQuickHelpInventory(library, household);
  assert.equal(rows.length, library.packs.length + household.packs.length);
  assert.ok(rows.every(row => !row.publicationReady));
  assert.ok(rows.every(row => row.unresolvedTopics.length === 0));
  const slowWifi = rows.find(row => row.id === "slow-wifi");
  assert.ok(slowWifi.quickHelpCandidates.length > 0);
  assert.ok(
    slowWifi.quickHelpCandidates.every(key => key.startsWith("home-wifi/"))
  );
  assert.ok(
    rows
      .filter(row => row.kind === "decision-checklist")
      .every(row => row.quickHelpCandidates.length === 0)
  );
});
