import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildProgressionInventory } from "../src/lib/diagnosticsguides/progressionInventory.mjs";

const read = name =>
  JSON.parse(
    readFileSync(
      new URL(`../src/data/diagnosticsguides/${name}.json`, import.meta.url),
      "utf8"
    )
  );
const peer = read("peerCareerPaths");
const curricula = [
  "bmsDigitalSkillsAI",
  "bmsITSupport",
  "bmsNetworkingWiFi",
  "bmsCybersecurity",
  "bmsRobotics",
].map(source => ({ source, ...read(source) }));

test("progression inventory preserves identities and release holds", () => {
  const rows = buildProgressionInventory(peer, curricula);
  assert.equal(
    rows.length,
    peer.pathways.length +
      peer.credentials.length +
      curricula.reduce((total, row) => total + row.lessons.length, 0)
  );
  assert.ok(rows.every(row => !row.publicationReady));
  assert.ok(
    rows
      .filter(row => row.kind === "lesson")
      .every(row => row.routeCandidate === "build-skills")
  );
  const lessonIds = new Set(
    rows.filter(row => row.kind === "lesson").map(row => row.id)
  );
  for (const curriculum of curricula) {
    assert.ok(curriculum.mappings.every(row => lessonIds.has(row.lessonId)));
  }
});
