import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_PROFILE,
  PROFILE_OPTIONS,
  PROFILE_STORAGE_KEY,
  validateVisitorProfile,
  visitorProfileContext,
  readVisitorProfile,
  persistVisitorProfile,
  clearVisitorProfile,
} from "../src/lib/diagnosticsguides/visitorProfile.mjs";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

test("all permitted preference combinations validate", () => {
  for (const audience of PROFILE_OPTIONS.audience) {
    for (const level of PROFILE_OPTIONS.level) {
      for (const learningMode of PROFILE_OPTIONS.learningMode) {
        const profile = { audience, level, learningMode };
        assert.deepEqual(validateVisitorProfile(profile), profile);
      }
    }
  }
});

test("invalid and personal fields are rejected", () => {
  for (const profile of [
    null,
    [],
    {},
    { ...DEFAULT_PROFILE, audience: "under-16" },
    { ...DEFAULT_PROFILE, level: "unknown" },
    { ...DEFAULT_PROFILE, learningMode: "unknown" },
    { ...DEFAULT_PROFILE, email: "example@example.invalid" },
    { ...DEFAULT_PROFILE, publicationAuthorized: true },
  ]) {
    assert.equal(validateVisitorProfile(profile), null);
  }
});

test("youth preference requires safeguarding and never grants publication", () => {
  const context = visitorProfileContext({ ...DEFAULT_PROFILE, audience: "youth-16-plus" });
  assert.equal(context.youthSafeguardingRequired, true);
  assert.equal(context.publicationAuthorized, false);
  assert.equal(visitorProfileContext(DEFAULT_PROFILE).audienceResolved, false);
});

test("preferences persist, restore and reset", () => {
  const storage = memoryStorage();
  const profile = { audience: "elderly", level: "foundation", learningMode: "watch" };
  assert.deepEqual(readVisitorProfile(storage), DEFAULT_PROFILE);
  assert.equal(persistVisitorProfile(storage, profile), true);
  assert.deepEqual(readVisitorProfile(storage), profile);
  assert.equal(persistVisitorProfile(storage, {}), false);
  assert.deepEqual(readVisitorProfile(storage), profile);
  assert.equal(clearVisitorProfile(storage), true);
  assert.deepEqual(readVisitorProfile(storage), DEFAULT_PROFILE);
});

test("malformed or unavailable storage fails safely", () => {
  const storage = memoryStorage();
  storage.setItem(PROFILE_STORAGE_KEY, "{");
  assert.deepEqual(readVisitorProfile(storage), DEFAULT_PROFILE);
  storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ ...DEFAULT_PROFILE, audience: "under-16" }));
  assert.deepEqual(readVisitorProfile(storage), DEFAULT_PROFILE);
  const blocked = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); },
    removeItem() { throw new Error("blocked"); },
  };
  assert.deepEqual(readVisitorProfile(blocked), DEFAULT_PROFILE);
  assert.equal(persistVisitorProfile(blocked, DEFAULT_PROFILE), false);
  assert.equal(clearVisitorProfile(blocked), false);
  assert.deepEqual(readVisitorProfile(undefined), DEFAULT_PROFILE);
});
