
export const PRODUCTION_EVIDENCE_POLICY =
  "ONOCRA-PRODUCTION-EVIDENCE-V1.0";

const PRODUCTION_ORIGIN = "https://onocra.com";
const PRODUCTION_BRANCH = "main";

const SHA40 = /^[a-f0-9]{40}$/;
const SHA64 = /^[a-f0-9]{64}$/;

function validTimestamp(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)
  ) {
    return false;
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return false;
  }

  const normalized = value.includes(".")
    ? value
    : value.replace("Z", ".000Z");

  return date.toISOString() === normalized;
}

function validDeploymentUrl(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".pages.dev") &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.search &&
      !url.hash &&
      url.pathname === "/"
    );
  } catch {
    return false;
  }
}

export function inspectProductionEvidence(
  evidence,
  expectedCommitSha
) {
  if (
    !evidence ||
    typeof evidence !== "object" ||
    Array.isArray(evidence)
  ) {
    throw new Error("Invalid production evidence");
  }

  if (
    typeof expectedCommitSha !== "string" ||
    !SHA40.test(expectedCommitSha)
  ) {
    throw new Error("Invalid expected commit SHA");
  }

  const rejected = [];
  const held = [];

  if (
    typeof evidence.deploymentId !== "string" ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(
      evidence.deploymentId
    )
  ) {
    rejected.push("INVALID_DEPLOYMENT_ID");
  }

  if (
    typeof evidence.commitSha !== "string" ||
    !SHA40.test(evidence.commitSha)
  ) {
    rejected.push("INVALID_COMMIT_SHA");
  } else if (
    evidence.commitSha !== expectedCommitSha
  ) {
    rejected.push("COMMIT_MISMATCH");
  }

  if (evidence.branch !== PRODUCTION_BRANCH) {
    rejected.push("NON_PRODUCTION_BRANCH");
  }

  if (evidence.environment !== "production") {
    rejected.push("NON_PRODUCTION_ENVIRONMENT");
  }

  if (evidence.productionOrigin !== PRODUCTION_ORIGIN) {
    rejected.push("UNAPPROVED_PRODUCTION_ORIGIN");
  }

  if (!validDeploymentUrl(evidence.deploymentUrl)) {
    rejected.push("INVALID_DEPLOYMENT_URL");
  }

  if (evidence.buildStatus === "failed") {
    rejected.push("BUILD_FAILED");
  } else if (evidence.buildStatus !== "success") {
    held.push("BUILD_SUCCESS_UNCONFIRMED");
  }

  if (evidence.deploymentStatus === "failed") {
    rejected.push("DEPLOYMENT_FAILED");
  } else if (
    evidence.deploymentStatus !== "success"
  ) {
    held.push("DEPLOYMENT_SUCCESS_UNCONFIRMED");
  }

  if (!validTimestamp(evidence.deployedAt)) {
    rejected.push("INVALID_DEPLOYMENT_TIMESTAMP");
  }

  if (!validTimestamp(evidence.observedAt)) {
    rejected.push("INVALID_OBSERVATION_TIMESTAMP");
  }

  if (
    validTimestamp(evidence.deployedAt) &&
    validTimestamp(evidence.observedAt) &&
    Date.parse(evidence.observedAt) <
      Date.parse(evidence.deployedAt)
  ) {
    rejected.push("INVALID_TIMESTAMP_ORDER");
  }

  if (
    typeof evidence.manifestSha256 !== "string" ||
    !SHA64.test(evidence.manifestSha256)
  ) {
    held.push("MANIFEST_EVIDENCE_MISSING");
  }

  // Supplied evidence is not independently authenticated.
  // No caller-provided verification flag can override this.

  held.push(
    "PROVIDER_AUTHENTICATION_REQUIRED",
    "ACTIVE_PRODUCTION_DEPLOYMENT_CHECK_REQUIRED",
    "PUBLIC_CONTENT_VERIFICATION_REQUIRED"
  );

  return {
    policyVersion: PRODUCTION_EVIDENCE_POLICY,

    deploymentId: evidence.deploymentId ?? null,
    commitSha: evidence.commitSha ?? null,
    expectedCommitSha,

    verificationStatus:
      rejected.length > 0 ? "rejected" : "held",

    evidenceContractValid:
      rejected.length === 0,

    evidenceComplete:
      rejected.length === 0 && held.length === 3,

    rejectionReasons: rejected,
    outstandingRequirements: held,

    providerAuthenticated: false,
    activeDeploymentVerified: false,
    productionVerified: false,
    contentVerified: false,

    baselineAcceptanceAllowed: false,
    publicationEventAllowed: false,
    distributionAllowed: false,
    databaseWritesAllowed: false,
  };
}
