import {
  evaluateVideoLearning,
  CONTENT_OWNERSHIP_MAP,
} from "./videoLearning.mjs";
import { evaluateVideoClearance } from "./videoClearance.mjs";
import { resolveAssessment } from "./assessmentRegistry.mjs";
import { evaluateLearningAccessibility } from "./learningAccessibility.mjs";

export const READINESS_POLICY = "LR-V1.0";

const assessmentRequired = new Set([
  "educational",
  "quick-help",
  "training",
  "assessment",
]);

export function evaluateLearningReadiness(video, today, context = {}) {
  const blockers = [];
  const learning = video?.learning;
  const learningResult = evaluateVideoLearning(video, today);

  blockers.push(...learningResult.missing.map(item => "learning:" + item));

  const register = context.contentRegister;
  const programmeIds = new Set(
    (register?.programmes ?? []).map(item => item.id)
  );

  if (
    !Array.isArray(learning?.programmes) ||
    !learning.programmes.length ||
    !learning.programmes.every(id => programmeIds.has(id))
  ) {
    blockers.push("programme-mapping");
  }

  const ownership = CONTENT_OWNERSHIP_MAP[learning?.ownership];

  if (!ownership || !register?.ownership?.includes(ownership)) {
    blockers.push("ownership-mapping");
  }

  let assessment = null;

  if (
    assessmentRequired.has(learning?.classification) ||
    learning?.assessmentId
  ) {
    if (!(context.assessmentRegistry instanceof Map)) {
      blockers.push("assessment-registry-unavailable");
    } else {
      assessment = resolveAssessment(
        context.assessmentRegistry,
        learning?.assessmentId
      );

      if (!assessment.found) {
        blockers.push("assessment-not-found");
      } else if (!assessment.valid) {
        blockers.push("assessment-invalid");
      } else if (!assessment.publicationAuthorized) {
        blockers.push("assessment-approval-pending");
      }
    }
  }

  let clearance = null;

  if (learning?.ownership === "third-party") {
    clearance = evaluateVideoClearance(video, today, context.clearanceEvidence);

    blockers.push(
      ...clearance.blockers.map(item => "clearance:" + item),
      ...clearance.failed.map(item => "clearance-failed:" + item)
    );

    if (!clearance.ready) {
      blockers.push("clearance-not-ready");
    }
  } else if (learning?.ownership === "onocra") {
    blockers.push("original-content-clearance-pending");
  } else {
    blockers.push("ownership-unclassified");
  }

  const accessibility = evaluateLearningAccessibility(
    video,
    context.accessibilityEvidence
  );
  blockers.push(...accessibility.blockers.map(item => "accessibility:" + item));
  if (!accessibility.evidenceComplete) blockers.push("accessibility-not-ready");

  return {
    policy: READINESS_POLICY,
    videoId: video?.id ?? null,
    ownership: ownership ?? null,
    learningReady: learningResult.ready,
    assessmentFound: assessment?.found ?? false,
    assessmentValid: assessment?.valid ?? false,
    clearanceReady: clearance?.ready ?? false,
    accessibilityReady: accessibility.evidenceComplete,
    blockers: [...new Set(blockers)],
    ready: false,
    publicationAuthorized: false,
  };
}
