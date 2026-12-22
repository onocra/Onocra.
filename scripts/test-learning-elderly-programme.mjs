import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const load = (name) =>
  JSON.parse(
    readFileSync(
      new URL(`../src/data/diagnosticsguides/${name}.json`, import.meta.url),
      "utf8",
    ),
  );

const unitPlan = load("learningElderlyUnitPlan");
const gapPlan = load("learningElderlyContentGaps");
const articlePlan = load("learningElderlyArticlePlan");
const checkPlan = load("learningElderlyCheckPlan");
const inventory = load("learningAssessmentInventory");

const units = unitPlan.units;
const gaps = gapPlan.records;
const articles = articlePlan.records;
const unitChecks = checkPlan.unitChecks;
const sessions = checkPlan.sessionCandidates;

const unique = (items) => [...new Set(items)];
const unitIds = units.map((u) => u.unitId);

const videos = unique(
  units.flatMap((u) => [
    ...u.contentIds,
    ...(u.crossDomainResources?.contentIds ?? []),
  ]),
);

const lessons = unique(
  units.flatMap((u) => [
    ...u.lessonIds,
    ...(u.crossDomainResources?.lessonIds ?? []),
  ]),
);

test("01 - All programme registers preserve publication holds", () => {
  for (const register of [
    unitPlan,
    gapPlan,
    articlePlan,
    checkPlan,
  ]) {
    assert.equal(register.publication, "held");
  }
});

test("02 - Ten unique elderly learning units", () => {
  assert.equal(units.length, 10);
  assert.equal(unique(unitIds).length, 10);
});

test("03 - Twenty-four canonical topics", () => {
  const topics = unique(
    units.flatMap((u) => u.canonicalTopicKeys),
  );
  assert.equal(topics.length, 24);
});

test("04 - Twenty-seven distinct video candidates", () => {
  assert.equal(videos.length, 27);

  const known = new Set(
    inventory.records.map((r) => r.contentId),
  );

  for (const id of videos) {
    assert.ok(known.has(id), `Unknown video: ${id}`);
  }
});

test("05 - Twenty-six distinct BMS lessons", () => {
  assert.equal(lessons.length, 26);
});

test("06 - Cross-domain safeguards remain intact", () => {
  for (const unit of units) {
    const cross = unit.crossDomainResources;
    if (!cross) continue;

    assert.equal(cross.publication, "held");
    assert.equal(cross.publicationAllowed, false);
    assert.equal(cross.assessmentEligibilityGranted, false);
    assert.equal(cross.automaticLaunchCredit, false);
  }
});

test("07 - Twelve unique content gaps", () => {
  assert.equal(gaps.length, 12);
  assert.equal(
    unique(gaps.map((g) => g.gapId)).length,
    12,
  );

  for (const gap of gaps) {
    assert.equal(gap.publication, "held");
    assert.equal(gap.publicationAllowed, false);

    for (const id of gap.unitIds) {
      assert.ok(unitIds.includes(id));
    }
  }
});

test("08 - Eight mandatory and four supplementary gaps", () => {
  assert.equal(
    gaps.filter((g) => g.priority === "mandatory").length,
    8,
  );
  assert.equal(
    gaps.filter((g) => g.priority === "supplementary").length,
    4,
  );
});

test("09 - Five bilingual proposed articles", () => {
  assert.equal(articles.length, 5);

  for (const article of articles) {
    assert.ok(article.title.en);
    assert.ok(article.title.de);
    assert.equal(article.permanentArticleId, null);
    assert.equal(article.publication, "held");
    assert.equal(article.publicationAllowed, false);

    for (const id of article.unitIds) {
      assert.ok(unitIds.includes(id));
    }
  }
});

test("10 - Three mandatory and two supplementary articles", () => {
  assert.equal(
    articles.filter((a) => a.priority === "mandatory").length,
    3,
  );
  assert.equal(
    articles.filter((a) => a.priority === "supplementary").length,
    2,
  );
});

test("11 - Ten bilingual supplementary unit checks", () => {
  assert.equal(unitChecks.length, 10);
  assert.equal(
    unique(unitChecks.map((c) => c.unitId)).length,
    10,
  );

  for (const check of unitChecks) {
    assert.ok(unitIds.includes(check.unitId));
    assert.ok(check.objective.en);
    assert.ok(check.objective.de);
    assert.equal(check.questionFormat, "yes-no");
    assert.equal(check.unitCheckRole, "supplementary");
    assert.equal(check.assessmentId, null);
    assert.equal(check.publication, "held");
    assert.equal(check.publicationAllowed, false);
  }
});

test("12 - Sixty-three unique session-check candidates", () => {
  const expected = new Set();

  for (const unit of units) {
    for (const id of [
      ...unit.contentIds,
      ...(unit.crossDomainResources?.contentIds ?? []),
    ]) {
      expected.add(`video:${id}`);
    }

    for (const id of [
      ...unit.lessonIds,
      ...(unit.crossDomainResources?.lessonIds ?? []),
    ]) {
      expected.add(`lesson:${id}`);
    }

    for (const id of unit.articleIds) {
      expected.add(`article:${id}`);
    }
  }

  for (const article of articles) {
    expected.add(`planned-article:${article.planningId}`);
  }

  const actual = sessions.map(
    (s) => `${s.resourceType}:${s.resourceId}`,
  );

  assert.equal(sessions.length, 63);
  assert.equal(unique(actual).length, 63);
  assert.deepEqual(new Set(actual), expected);
});

test("13 - Session checks remain unapproved and held", () => {
  for (const session of sessions) {
    assert.equal(session.assessmentId, null);
    assert.equal(session.eligibility, "review-required");
    assert.equal(session.publication, "held");
    assert.equal(session.publicationAllowed, false);
    assert.equal(session.questionTarget.min, 3);
    assert.equal(session.questionTarget.max, 5);

    for (const id of session.unitIds) {
      assert.ok(unitIds.includes(id));
    }
  }
});

test("14 - Caring learning policy and inventory safeguards", () => {
  assert.equal(checkPlan.policy.formativeOnly, true);
  assert.equal(checkPlan.policy.yesNoPreferredForElderly, true);
  assert.equal(checkPlan.policy.immediateSupportiveFeedback, true);
  assert.equal(checkPlan.policy.unlimitedRetries, true);
  assert.equal(checkPlan.policy.passFailGrading, false);
  assert.equal(checkPlan.policy.certification, false);
  assert.equal(checkPlan.policy.personalDataCollection, false);
  assert.equal(checkPlan.policy.publicationAuthorized, false);

  assert.equal(inventory.records.length, 107);

  for (const record of inventory.records) {
    assert.equal(record.publication, "held");
  }
});

const masterLibrary = load("library");
const masterHousehold = load("householdKnowledgeMappings");
const masterPacks = load("householdGapPacks");
const masterContent = load("contentRegister");

const masterLessons = [
  "bmsCybersecurity",
  "bmsDigitalSkillsAI",
  "bmsITSupport",
  "bmsNetworkingWiFi",
].flatMap((name) => load(name).lessons);

const masterArticles = JSON.parse(
  readFileSync(
    new URL(
      "../functions/_lib/latest-article-register.json",
      import.meta.url
    ),
    "utf8"
  )
).records;

test("15 - Canonical topics resolve to master library", () => {
  const keys = new Set(masterLibrary.topicRecords.map((r) => r.key));

  for (const unit of units) {
    for (const key of unit.canonicalTopicKeys) {
      assert.ok(keys.has(key), `${unit.unitId}: Missing topic ${key}`);
    }
  }
});

test("16 - Canonical topics resolve to household mappings", () => {
  const keys = new Set(masterHousehold.records.map((r) => r.topicKey));

  for (const unit of units) {
    for (const key of unit.canonicalTopicKeys) {
      assert.ok(keys.has(key), `${unit.unitId}: Missing mapping ${key}`);
    }
  }
});

test("17 - Guidance packs resolve to authoritative register", () => {
  const packs = new Map(masterPacks.packs.map((r) => [r.id, r]));

  for (const unit of units) {
    for (const id of unit.guidancePackIds) {
      assert.ok(packs.has(id), `${unit.unitId}: Missing pack ${id}`);

      assert.ok(
        packs.get(id).topicKeys.some((key) =>
          unit.canonicalTopicKeys.includes(key)
        ),
        `${unit.unitId}: Pack ${id} has no matching topic`
      );
    }
  }
});

test("18 - Core and cross-domain BMS lessons resolve", () => {
  const ids = new Set(masterLessons.map((r) => r.id));

  for (const unit of units) {
    const references = [
      ...unit.lessonIds,
      ...(unit.crossDomainResources?.lessonIds ?? []),
    ];

    for (const id of references) {
      assert.ok(ids.has(id), `${unit.unitId}: Missing lesson ${id}`);
    }
  }
});

test("19 - Existing articles resolve to editorial register", () => {
  const ids = new Set(masterArticles.map((r) => r.id));

  for (const unit of units) {
    for (const id of unit.articleIds) {
      assert.ok(ids.has(id), `${unit.unitId}: Missing article ${id}`);
    }
  }
});

test("20 - All five delivery routes match master register", () => {
  for (const unit of units) {
    assert.deepEqual(
      Object.keys(unit.deliveryRoutes).sort(),
      [...masterContent.routes].sort(),
      `${unit.unitId}: Route mismatch`
    );
  }
});

test("21 - Proposed articles and content gaps reconcile", () => {
  const gapMap = new Map(gaps.map((r) => [r.gapId, r]));
  const articleMap = new Map(
    articles.map((r) => [r.planningId, r])
  );

  for (const gap of gaps) {
    for (const id of gap.proposedArticleIds) {
      assert.ok(articleMap.has(id), `Missing article ${id}`);
      assert.ok(articleMap.get(id).gapIds.includes(gap.gapId));
    }
  }

  for (const article of articles) {
    for (const id of article.gapIds) {
      assert.ok(gapMap.has(id), `Missing gap ${id}`);
      assert.ok(
        gapMap.get(id).proposedArticleIds.includes(article.planningId)
      );
    }
  }
});
