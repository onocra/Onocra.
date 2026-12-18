import {
  evaluateVideoLearning,
  FLAGSHIP_PROGRAMMES,
  SECONDARY_PROGRAMMES,
} from "./videoLearning.mjs";

export const CLEARANCE_POLICY = "VCC-V1.0";
export const DEFAULT_REVIEW_INTERVAL_DAYS = 90;

export const CLEARANCE_REQUIREMENTS = Object.freeze([
  { id: "VC-01", name: "Source authenticity" },
  { id: "VC-02", name: "Distribution rights" },
  { id: "VC-03", name: "Content accuracy" },
  { id: "VC-04", name: "Learning relevance" },
  { id: "VC-05", name: "Regional suitability" },
  { id: "VC-06", name: "Accessibility" },
  { id: "VC-07", name: "Safety and safeguarding" },
  { id: "VC-08", name: "Playback and captions" },
  { id: "VC-09", name: "Learning assessment" },
  { id: "VC-10", name: "Periodic review readiness" },
]);

const hasText = value => typeof value === "string" && value.trim().length > 0;

function validDate(value) {
  if (typeof value !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(value);

  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

const programmes = new Set([...FLAGSHIP_PROGRAMMES, ...SECONDARY_PROGRAMMES]);

export function evaluateVideoClearance(video, today, evidence = null) {
  if (!validDate(today)) {
    throw new Error("Valid evaluation date required");
  }

  const blockers = [];
  const failed = [];
  const learning = video?.learning;
  const learningResult = evaluateVideoLearning(video, today);

  if (!learningResult.ready) {
    blockers.push(...learningResult.missing.map(item => `learning:${item}`));
  }

  if (
    !Array.isArray(learning?.programmes) ||
    !learning.programmes.length ||
    !learning.programmes.every(item => programmes.has(item))
  ) {
    blockers.push("programme-mapping");
  }

  if (!hasText(video?.id) || !hasText(video?.publisher)) {
    blockers.push("source-identity");
  }

  try {
    const url = new URL(video?.url);

    if (url.protocol !== "https:" || url.username || url.password) {
      blockers.push("source-url");
    }
  } catch {
    blockers.push("source-url");
  }

  if (
    video?.rights?.mode !== "external-link-only" ||
    video.rights.embeddingAllowed !== false ||
    video.rights.rehostingAllowed !== false
  ) {
    blockers.push("distribution-rights");
  }

  if (learning?.ownership !== "third-party") {
    blockers.push("third-party-clearance-scope");
  }

  if (video?.review?.fullViewingCompleted !== true) {
    blockers.push("full-viewing");
  }

  if (video?.review?.regionalPlaybackChecked !== true) {
    blockers.push("regional-playback");
  }

  if (video?.review?.captionCheckCompleted !== true) {
    blockers.push("caption-review");
  }

  if (video?.review?.contentApproved !== true) {
    blockers.push("content-review");
  }

  if (
    learning?.classification === "promotional" ||
    video?.purpose === "provider-progression-only"
  ) {
    blockers.push("not-independent-instruction");
  }

  if (
    Array.isArray(learning?.programmes) &&
    learning.programmes.includes("elderly-digital-independence") &&
    learning.seniorSuitability === "not-suitable"
  ) {
    blockers.push("senior-suitability");
  }

  const evidenceValid =
    evidence?.policy === CLEARANCE_POLICY &&
    evidence?.videoId === video?.id &&
    Array.isArray(evidence?.checks);

  if (!evidenceValid) {
    blockers.push("clearance-evidence");
  }

  for (const requirement of CLEARANCE_REQUIREMENTS) {
    const matches = evidenceValid
      ? evidence.checks.filter(item => item?.id === requirement.id)
      : [];

    if (matches.length !== 1) {
      blockers.push(requirement.id);
      continue;
    }

    const check = matches[0];

    if (check.status === "fail") {
      failed.push(requirement.id);
      continue;
    }

    if (
      check.status !== "pass" ||
      !hasText(check.evidence) ||
      !hasText(check.reviewer) ||
      !validDate(check.reviewedOn) ||
      check.reviewedOn > today
    ) {
      blockers.push(requirement.id);
    }
  }

  const reviewDue =
    validDate(learning?.nextReviewOn) && learning.nextReviewOn <= today;

  const ready = blockers.length === 0 && failed.length === 0 && !reviewDue;

  let status = "incomplete";

  if (failed.length) {
    status = "failed";
  } else if (reviewDue) {
    status = "review-due";
  } else if (ready) {
    status = "clearance-ready";
  } else if (!evidence) {
    status = "candidate";
  }

  return {
    policy: CLEARANCE_POLICY,
    videoId: video?.id ?? null,
    status,
    ready,
    blockers: [...new Set(blockers)],
    failed,
    publicationAuthorized: false,
  };
}
