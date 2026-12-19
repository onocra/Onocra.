import test from "node:test";
import assert from "node:assert/strict";
import { previewProfileMatches } from "../src/lib/diagnosticsguides/contentProfile.mjs";
import { previewOperationalProfile } from "../functions/_lib/ccr-operational.mjs";

const profile = { programme: "catch-the-leap", topic: "topic", route: "read-learn", audience: "elderly", level: "foundation", language: "en", market: "UK", learningMode: "watch" };
const base = { programmeIds: [profile.programme], topicIds: [profile.topic], routeIds: [profile.route], targetAudiences: ["elderly"], markets: ["global"], contentLevel: "foundation", learningModes: ["read"] };
function index() {
  const records = new Map([
    ["read", base],
    ["watch", { ...base, learningModes: ["watch"] }],
    ["regional", { ...base, markets: ["US"] }],
    ["advanced", { ...base, contentLevel: "advanced" }],
    ["other-audience", { ...base, targetAudiences: ["parents-guardians"] }],
    ["all", { ...base, targetAudiences: ["all"] }],
  ]);
  const indexes = new Map(Object.entries({ programme: profile.programme, topic: profile.topic, route: profile.route, language: profile.language }).map(([key, value]) => [key, new Map([[value, new Set(records.keys())]])]));
  return { valid: true, records, indexes };
}

test("preferred learning mode ranks without excluding other modes", () => {
  assert.deepEqual(previewProfileMatches(index(), profile).resourceIds, ["watch", "read", "all"]);
});

test("under-16 targeting rejected", () => {
  assert.deepEqual(previewProfileMatches(index(), { ...profile, audience: "under-16" }).resourceIds, []);
});

test("Seed and Sapling requires parent audience", () => {
  assert.equal(previewProfileMatches(index(), { ...profile, programme: "seed-sapling" }).reason, "parent-guidance-only");
});

test("youth candidates require separate safeguarding review", () => {
  const result = previewProfileMatches(index(), { ...profile, audience: "youth-16-plus" });
  assert.equal(result.safeguardingReviewRequired, true);
  assert.equal(result.publicationAuthorized, false);
});

test("help me choose includes appropriate advanced candidates", () => {
  assert.ok(previewProfileMatches(index(), { ...profile, level: "help-me-choose" }).resourceIds.includes("advanced"));
});

test("language and topic do not silently fall back", () => {
  assert.deepEqual(previewProfileMatches(index(), { ...profile, language: "de" }).resourceIds, []);
  assert.deepEqual(previewProfileMatches(index(), { ...profile, topic: "unknown" }).resourceIds, []);
});

test("invalid context fails closed", () => {
  assert.deepEqual(previewProfileMatches(null, profile).resourceIds, []);
  assert.deepEqual(previewProfileMatches(index(), { ...profile, market: "unknown" }).resourceIds, []);
});

test("operational profile never authorizes publication", () => {
  assert.equal(previewOperationalProfile(profile).publicationAuthorized, false);
});
