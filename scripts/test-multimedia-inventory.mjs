import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildMultimediaInventory } from "../src/lib/diagnosticsguides/multimediaInventory.mjs";

const read = name =>
  JSON.parse(
    readFileSync(
      new URL(`../src/data/diagnosticsguides/${name}.json`, import.meta.url),
      "utf8"
    )
  );
const register = read("contentRegister");
const archives = [
  "Cybersecurity",
  "DigitalSkillsAI",
  "ITSupport",
  "NetworkingWiFi",
  "PeerCareers",
  "HouseholdSupplement",
  "Robotics",
].map(name => ({
  source: `video${name}`,
  videos: read(`video${name}`).videos,
}));

test("existing video archives align with master identifiers without release", () => {
  const rows = buildMultimediaInventory(register, archives);
  assert.equal(
    rows.length,
    archives.reduce((total, archive) => total + archive.videos.length, 0)
  );
  assert.ok(rows.every(row => row.unresolvedProgrammes.length === 0));
  assert.ok(rows.every(row => !row.publicationReady));
  assert.ok(
    rows.every(row => row.ownership === null || register.ownership.includes(row.ownership))
  );
});

test("legacy aliases map to master identifiers", () => {
  const [row] = buildMultimediaInventory(register, [
    {
      source: "test",
      videos: [
        {
          id: "example",
          learning: {
            programmes: ["elderly-digital-security", "seed-and-sapling"],
            ownership: "third-party",
          },
        },
      ],
    },
  ]);
  assert.deepEqual(row.programmes, ["elderly-digital-independence", "seed-sapling"]);
  assert.equal(row.ownership, "third-party-recommended");
});
