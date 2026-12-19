import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateContentLaunchReadiness } from "../src/lib/diagnosticsguides/contentLaunchReadiness.mjs";
import { buildOperationalLaunchReadiness } from "../functions/_lib/ccr-readiness.mjs";

const baseline = JSON.parse(readFileSync(new URL("../src/data/diagnosticsguides/contentRegister.json", import.meta.url), "utf8"));
function fixture() {
  const register = { ...baseline, topics: [{ id: "topic" }], requirements: [], resourceMappings: [] };
  const inventory = [];
  const approved = new Set();
  for (const programme of register.programmes.filter(row => row.launchGate)) {
    for (const ownership of register.ownership) {
      for (let i = 0; i < 5; i++) {
        const id = programme.id + ":" + ownership + ":" + i;
        register.requirements.push({ id, programmeId: programme.id, ownership, topicId: "topic", routeId: "read-learn" });
        const key = "library:Resource:" + id;
        inventory.push({ key, id, kind: "Resource", dataset: "library" });
        register.resourceMappings.push({
          resourceId: id, sourceRecordKey: key, programmeIds: [programme.id],
          topicIds: ["topic"], routeIds: ["read-learn"], ownership,
          contentLevel: "foundation", targetAudiences: ["parents-guardians"],
          learningModes: ["read"], priority: "launch-mandatory",
          languages: ["en"], markets: ["global"], requirementIds: [id],
        });
        if (i < 2) approved.add(id);
      }
    }
  }
  return { register, inventory, approved };
}
test("eight independent gates meet exactly forty percent", () => {
  const { register, inventory, approved } = fixture();
  const result = calculateContentLaunchReadiness(register, inventory, approved);
  assert.equal(result.valid, true);
  assert.equal(result.gates.length, 8);
  assert.ok(result.gates.every(gate => gate.percent === 40));
  assert.equal(result.launchReady, true);
  assert.equal(result.publicationAuthorized, false);
});
test("one deficient gate blocks launch readiness", () => {
  const { register, inventory, approved } = fixture();
  approved.delete([...approved][0]);
  assert.equal(calculateContentLaunchReadiness(register, inventory, approved).launchReady, false);
});
test("missing evidence is not assessed", () => {
  const { register, inventory } = fixture();
  const result = calculateContentLaunchReadiness(register, inventory, null);
  assert.ok(result.gates.every(gate => gate.status === "not-assessed"));
  assert.equal(result.launchReady, false);
});
test("empty requirements are not assessed", () => {
  const result = calculateContentLaunchReadiness(baseline, [], new Set());
  assert.ok(result.gates.every(gate => gate.percent === null));
  assert.equal(result.launchReady, false);
});
test("supplementary mappings do not count", () => {
  const { register, inventory, approved } = fixture();
  register.resourceMappings[0].priority = "supplementary";
  assert.equal(calculateContentLaunchReadiness(register, inventory, approved).launchReady, false);
});
test("operational readiness without database fails closed", async () => {
  const result = await buildOperationalLaunchReadiness();
  assert.equal(result.launchReady, false);
  assert.equal(result.publicationAuthorized, false);
});
