export const ACCESSIBILITY_POLICY = "SLA-V1.0";

export const ACCESSIBILITY_REQUIREMENTS = [
  { id: "SLA-01", name: "Readable presentation" },
  { id: "SLA-02", name: "Narration and learning pace" },
  { id: "SLA-03", name: "Accurate captions" },
  { id: "SLA-04", name: "Accessible transcripts" },
  { id: "SLA-05", name: "Graphical learning assistance" },
  { id: "SLA-06", name: "Audio-assisted assessment" },
  { id: "SLA-07", name: "Accessible playback controls" },
  { id: "SLA-08", name: "Bilingual learning assistance" },
  { id: "SLA-09", name: "Untimed assessment and retries" },
  { id: "SLA-10", name: "Senior suitability review" },
];

const hasText = value => typeof value === "string" && value.trim().length > 0;

export function evaluateLearningAccessibility(video, evidence = null) {
  const blockers = [];
  const learning = video?.learning;

  if (!hasText(video?.id)) blockers.push("video-id");

  if (
    !["suitable", "assistance-required"].includes(learning?.seniorSuitability)
  ) {
    blockers.push("senior-suitability");
  }

  if (
    !evidence ||
    evidence.policy !== ACCESSIBILITY_POLICY ||
    evidence.videoId !== video?.id ||
    !Array.isArray(evidence.checks)
  ) {
    blockers.push("accessibility-evidence");
  }

  const checks = Array.isArray(evidence?.checks) ? evidence.checks : [];

  for (const requirement of ACCESSIBILITY_REQUIREMENTS) {
    const matches = checks.filter(check => check?.id === requirement.id);

    if (matches.length !== 1) {
      blockers.push(requirement.id);
      continue;
    }

    const check = matches[0];

    if (
      check.status !== "pass" ||
      !hasText(check.evidence) ||
      !hasText(check.reviewer)
    ) {
      blockers.push(requirement.id);
    }
  }

  if (learning?.seniorSuitability === "assistance-required") {
    if (
      !Array.isArray(learning.graphicalAssistance) ||
      !learning.graphicalAssistance.length
    ) {
      blockers.push("graphical-assistance");
    }

    if (
      !hasText(learning.audioAssistance?.en) ||
      !hasText(learning.audioAssistance?.de)
    ) {
      blockers.push("bilingual-audio-assistance");
    }
  }

  return {
    policy: ACCESSIBILITY_POLICY,
    videoId: video?.id ?? null,
    status: blockers.length ? "review-required" : "evidence-complete",
    evidenceComplete: blockers.length === 0,
    blockers: [...new Set(blockers)],
    publicationAuthorized: false,
  };
}
