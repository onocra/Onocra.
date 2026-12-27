
import test from "node:test";
import assert from "node:assert/strict";

import {
  inspectProductionEvidence,
} from "../../functions/_lib/production-evidence.js";

const commit = "a".repeat(40);

const evidence = {
  deploymentId: "deployment-001",
  commitSha: commit,
  branch: "main",
  environment: "production",
  buildStatus: "success",
  deploymentStatus: "success",
  deploymentUrl: "https://example.onocra.pages.dev/",
  productionOrigin: "https://onocra.com",
  deployedAt: "2026-12-26T12:00:00Z",
  observedAt: "2026-12-26T12:05:00Z",
  manifestSha256: "b".repeat(64),
};

function inspect(changes = {}) {
  return inspectProductionEvidence(
    { ...evidence, ...changes },
    commit
  );
}

function rejects(changes, reason) {
  const result = inspect(changes);

  assert.equal(
    result.verificationStatus,
    "rejected"
  );

  assert.ok(
    result.rejectionReasons.includes(reason)
  );
}

test("Complete evidence contract remains held", () => {
  const result = inspect();

  assert.equal(result.evidenceContractValid, true);
  assert.equal(result.evidenceComplete, true);
  assert.equal(result.verificationStatus, "held");
  assert.equal(result.productionVerified, false);
});

test("Invalid deployment identifier is rejected", () => {
  rejects(
    { deploymentId: "" },
    "INVALID_DEPLOYMENT_ID"
  );
});

test("Invalid commit SHA is rejected", () => {
  rejects(
    { commitSha: "invalid" },
    "INVALID_COMMIT_SHA"
  );
});

test("Different deployed commit is rejected", () => {
  rejects(
    { commitSha: "c".repeat(40) },
    "COMMIT_MISMATCH"
  );
});

test("Non-production branch is rejected", () => {
  rejects(
    { branch: "feature/test" },
    "NON_PRODUCTION_BRANCH"
  );
});

test("Preview deployment is rejected", () => {
  rejects(
    { environment: "preview" },
    "NON_PRODUCTION_ENVIRONMENT"
  );
});

test("Unapproved production origin is rejected", () => {
  rejects(
    { productionOrigin: "https://example.com" },
    "UNAPPROVED_PRODUCTION_ORIGIN"
  );
});

test("External deployment URL is rejected", () => {
  rejects(
    { deploymentUrl: "https://example.com/" },
    "INVALID_DEPLOYMENT_URL"
  );
});

test("Deceptive Pages hostname is rejected", () => {
  rejects(
    {
      deploymentUrl:
        "https://onocra.pages.dev.example.com/",
    },
    "INVALID_DEPLOYMENT_URL"
  );
});

test("Insecure deployment URL is rejected", () => {
  rejects(
    {
      deploymentUrl:
        "http://example.onocra.pages.dev/",
    },
    "INVALID_DEPLOYMENT_URL"
  );
});

test("Failed build is rejected", () => {
  rejects(
    { buildStatus: "failed" },
    "BUILD_FAILED"
  );
});

test("Failed deployment is rejected", () => {
  rejects(
    { deploymentStatus: "failed" },
    "DEPLOYMENT_FAILED"
  );
});

test("Pending deployment remains held", () => {
  const result = inspect({
    deploymentStatus: "pending",
  });

  assert.equal(result.verificationStatus, "held");
  assert.equal(result.evidenceComplete, false);

  assert.ok(
    result.outstandingRequirements.includes(
      "DEPLOYMENT_SUCCESS_UNCONFIRMED"
    )
  );
});

test("Missing manifest evidence remains held", () => {
  const result = inspect({
    manifestSha256: null,
  });

  assert.equal(result.evidenceComplete, false);

  assert.ok(
    result.outstandingRequirements.includes(
      "MANIFEST_EVIDENCE_MISSING"
    )
  );
});

test("Invalid deployment date is rejected", () => {
  rejects(
    { deployedAt: "2026-02-30T12:00:00Z" },
    "INVALID_DEPLOYMENT_TIMESTAMP"
  );
});

test("Invalid observation date is rejected", () => {
  rejects(
    { observedAt: "invalid" },
    "INVALID_OBSERVATION_TIMESTAMP"
  );
});

test("Observation cannot precede deployment", () => {
  rejects(
    { observedAt: "2026-12-25T12:00:00Z" },
    "INVALID_TIMESTAMP_ORDER"
  );
});

test("Invalid expected commit is rejected", () => {
  assert.throws(() =>
    inspectProductionEvidence(evidence, "invalid")
  );
});

test("Caller verification claims cannot activate gates", () => {
  const result = inspect({
    providerAuthenticated: true,
    productionVerified: true,
    contentVerified: true,
    publicationEventAllowed: true,
    distributionAllowed: true,
  });

  for (const field of [
    "providerAuthenticated",
    "activeDeploymentVerified",
    "productionVerified",
    "contentVerified",
    "baselineAcceptanceAllowed",
    "publicationEventAllowed",
    "distributionAllowed",
    "databaseWritesAllowed",
  ]) {
    assert.equal(result[field], false);
  }
});

test("Provider and public content verification remain required", () => {
  const result = inspect();

  for (const requirement of [
    "PROVIDER_AUTHENTICATION_REQUIRED",
    "ACTIVE_PRODUCTION_DEPLOYMENT_CHECK_REQUIRED",
    "PUBLIC_CONTENT_VERIFICATION_REQUIRED",
  ]) {
    assert.ok(
      result.outstandingRequirements.includes(
        requirement
      )
    );
  }
});
