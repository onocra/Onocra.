export const EVIDENCE_POLICY = "LEI-V1.0";

const validRevision = value =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function evaluateEvidenceIntegrity(
  video,
  evidence,
  currentRevision,
  today
) {
  const blockers = [];

  if (!validRevision(currentRevision))
    blockers.push("current-revision-unavailable");
  if (!validDate(today)) blockers.push("evaluation-date-invalid");

  if (!evidence) {
    blockers.push("evidence-unavailable");
  } else {
    if (!video?.id || evidence.videoId !== video.id)
      blockers.push("resource-mismatch");

    if (
      !validRevision(evidence.sourceRevision) ||
      evidence.sourceRevision !== currentRevision
    ) {
      blockers.push("source-revision-mismatch");
    }

    if (evidence.status !== "active") blockers.push("evidence-not-active");

    if (!validDate(evidence.reviewedOn) || evidence.reviewedOn > today) {
      blockers.push("review-date-invalid");
    }

    if (
      !validDate(evidence.nextReviewOn) ||
      evidence.nextReviewOn <= today ||
      evidence.nextReviewOn <= evidence.reviewedOn
    ) {
      blockers.push("review-expired-or-invalid");
    }
  }

  return {
    policy: EVIDENCE_POLICY,
    valid: blockers.length === 0,
    blockers,
    publicationAuthorized: false,
  };
}
