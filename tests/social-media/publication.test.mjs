
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  classifyArticleSource,
  buildArticleSourceInventory,
} from "../../functions/_lib/social-media-publication.js";

const register = JSON.parse(
  readFileSync(
    new URL(
      "../../functions/_lib/latest-article-register.json",
      import.meta.url
    ),
    "utf8"
  )
);

const published = {
  id: "LFA-001",
  title: "Example article",
  kind: "published-article",
  originalPublishedDate: "2026-10-16",
  hubOrArticlePath: "/phones/articles/example/",
  language: "EN full article; DE summary",
};

test("Published article becomes verification candidate", () => {
  const result = classifyArticleSource(published);
  assert.equal(result.sourceStatus, "verification-candidate");
});

test("Editorial preview remains excluded", () => {
  const result = classifyArticleSource({
    ...published,
    kind: "editorial-preview",
  });
  assert.equal(result.sourceStatus, "excluded");
});

test("Missing publication date remains held", () => {
  const result = classifyArticleSource({
    ...published,
    originalPublishedDate: null,
  });
  assert.equal(result.sourceStatus, "held");
});

test("Shared hub anchor remains held", () => {
  const result = classifyArticleSource({
    ...published,
    hubOrArticlePath: "/computers/#latest-computers",
  });
  assert.equal(result.sourceStatus, "held");
});

test("German summary does not qualify as German article", () => {
  const result = classifyArticleSource(published);
  assert.deepEqual(result.candidateLanguages, ["EN"]);
});

test("External destination remains held", () => {
  const result = classifyArticleSource({
    ...published,
    hubOrArticlePath: "https://example.com/article/",
  });
  assert.equal(result.sourceStatus, "held");
});

test("Duplicate source identifiers are rejected", () => {
  assert.throws(
    () =>
      buildArticleSourceInventory({
        version: "LFA-V1.0",
        records: [published, published],
      }),
    /Duplicate source ID/
  );
});

test("Invalid source identifiers are rejected", () => {
  assert.throws(
    () => classifyArticleSource({ id: "UNKNOWN" }),
    /Invalid article source identifier/
  );
});

test("Unsupported register versions are rejected", () => {
  assert.throws(
    () =>
      buildArticleSourceInventory({
        version: "UNKNOWN",
        records: [],
      }),
    /Unsupported article register/
  );
});

test("Current LFA register can be classified", () => {
  const result = buildArticleSourceInventory(register);

  assert.equal(result.total, register.records.length);

  assert.equal(
    result.candidates + result.held + result.excluded,
    result.total
  );
});

test("Production publication remains unverified", () => {
  const result = buildArticleSourceInventory(register);

  assert.ok(
    result.records.every(
      (r) => r.productionVerified === false
    )
  );
});

test("Publication and distribution remain blocked", () => {
  const result = buildArticleSourceInventory(register);

  assert.equal(result.publicationEventsAllowed, 0);
  assert.equal(result.distributionAllowed, 0);

  assert.ok(
    result.records.every(
      (r) =>
        r.publicationEventAllowed === false &&
        r.distributionAllowed === false &&
        r.distributionStatus === "held"
    )
  );
});
