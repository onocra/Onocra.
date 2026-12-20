import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateContentRegister } from "../src/lib/diagnosticsguides/contentRegisterValidation.mjs";

const baseline = () => JSON.parse(readFileSync(new URL("../src/data/diagnosticsguides/contentRegister.json", import.meta.url), "utf8"));
function fixture() {
  const register = baseline();
  register.topics.push({ id: "test-topic" });
  register.resourceMappings.push({
    resourceId: "test-resource",
    sourceRecordKey: "test-source",
    programmeIds: ["household-digital-empowerment"],
    topicIds: ["test-topic"],
    routeIds: ["read-learn"],
    ownership: "onocra-original",
    contentLevel: "foundation",
    targetAudiences: ["households"],
    learningModes: ["read"],
    priority: "launch-mandatory",
    languages: ["en"],
    markets: ["global"],
  });
  return register;
}

test("baseline validates without granting publication", () => {
  const result = validateContentRegister(baseline());
  assert.equal(result.valid, true);
  assert.equal(result.publicationAuthorized, false);
});

test("valid mapping requires independent source reconciliation", () => {
  const result = validateContentRegister(fixture());
  assert.equal(result.valid, true);
  assert.equal(result.pending.length, 1);
  assert.equal(result.publicationAuthorized, false);
});

for (const [name, mutate] of [
  ["duplicate resource", r => r.resourceMappings.push({ ...r.resourceMappings[0] })],
  ["missing language", r => { delete r.resourceMappings[0].languages; }],
  ["missing market", r => { delete r.resourceMappings[0].markets; }],
  ["unknown topic", r => { r.resourceMappings[0].topicIds = ["missing"]; }],
  ["unknown ownership", r => { r.resourceMappings[0].ownership = "unknown"; }],
  ["mixed all audience", r => { r.resourceMappings[0].targetAudiences = ["all", "households"]; }],
  ["under-16 audience", r => { r.resourceMappings[0].targetAudiences = ["under-16"]; }],
  ["parent-facing programme", r => { r.resourceMappings[0].programmeIds = ["seed-sapling"]; }],
  ["invalid level", r => { r.resourceMappings[0].contentLevel = "basic"; }],
  ["invalid SEO grade", r => { r.resourceMappings[0].seo = { evidenceGrade: "D" }; }],
  ["invalid SEO date", r => { r.resourceMappings[0].seo = { evidenceDate: "2026-02-30" }; }],
  ["self reference", r => { r.resourceMappings[0].nextResourceIds = ["test-resource"]; }],
  ["publication override", r => { r.resourceMappings[0].publicationAllowed = true; }],
  ["unknown requirement", r => { r.resourceMappings[0].requirementIds = ["missing"]; }],
  ["unsafe activation", r => { r.deliveryPolicy.publicActivation = true; }],
]) {
  test(name, () => {
    const register = fixture();
    mutate(register);
    assert.equal(validateContentRegister(register).valid, false);
  });
}

test("unknown source is rejected when source index supplied", () => {
  assert.equal(validateContentRegister(fixture(), { sourceRecordKeys: new Set() }).valid, false);
});


// CCR V2.1 hierarchy regression
for (const [name, mutate] of [
  ["missing primary programme", r => {
    r.programmes = r.programmes.filter(
      p => p.id !== "technology-advancement"
    );
  }],
  ["unknown programme", r => {
    r.programmes.push({
      id: "unknown-programme",
      classification: "primary",
      launchGate: false,
    });
  }],
  ["incorrect household parent", r => {
    r.programmes.find(
      p => p.id === "household-digital-empowerment"
    ).parentProgrammeId = "seed-sapling";
  }],
  ["incorrect technology parent", r => {
    r.programmes.find(
      p => p.id === "latest-technology-highlights"
    ).parentProgrammeId = "catch-the-leap";
  }],
  ["primary programme with parent", r => {
    r.programmes.find(
      p => p.id === "catch-the-leap"
    ).parentProgrammeId = "technology-advancement";
  }],
  ["household launch obligation removed", r => {
    r.programmes.find(
      p => p.id === "household-digital-empowerment"
    ).launchGate = false;
  }],
  ["technology launch gate added without policy amendment", r => {
    r.programmes.find(
      p => p.id === "technology-advancement"
    ).launchGate = true;
  }],
  ["incorrect thematic classification", r => {
    r.programmes.find(
      p => p.id === "catch-the-leap"
    ).classification = "secondary";
  }],
  ["parenting audience restriction removed", r => {
    delete r.programmes.find(
      p => p.id === "seed-sapling"
    ).audienceScope;
  }],
  ["circular programme hierarchy", r => {
    r.programmes.find(
      p => p.id === "household-digital-empowerment"
    ).parentProgrammeId = "household-digital-empowerment";
  }],
]) {
  test("CCR V2.1: " + name, () => {
    const register = baseline();
    mutate(register);
    const result = validateContentRegister(register);
    assert.equal(result.valid, false);
    assert.equal(result.publicationAuthorized, false);
  });
}
