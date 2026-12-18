export const ASSESSMENT_POLICY = "AR-V1.0";

const hasText = value => typeof value === "string" && value.trim().length > 0;

const bilingual = value => hasText(value?.en) && hasText(value?.de);

export function validateAssessment(assessment) {
  const missing = [];
  if (!hasText(assessment?.id)) missing.push("id");
  if (assessment?.kind !== "single-choice-formative") missing.push("kind");
  if (!bilingual(assessment?.question)) missing.push("question");
  if (!bilingual(assessment?.explanation)) missing.push("explanation");

  const options = assessment?.options;
  if (!Array.isArray(options) || options.length < 2) {
    missing.push("options");
  } else {
    if (!options.every(o => hasText(o?.id) && bilingual(o?.label)))
      missing.push("option-content");
    if (new Set(options.map(o => o?.id)).size !== options.length)
      missing.push("duplicate-options");
    if (
      !hasText(assessment.correctOptionId) ||
      !options.some(o => o?.id === assessment.correctOptionId)
    )
      missing.push("correct-answer");
  }

  return { valid: missing.length === 0, missing };
}

export function buildAssessmentRegistry(curricula) {
  if (!Array.isArray(curricula)) throw new Error("Curricula array required");

  const registry = new Map();

  for (const curriculum of curricula) {
    if (!Array.isArray(curriculum?.lessons))
      throw new Error("Invalid curriculum lessons");

    for (const lesson of curriculum.lessons) {
      const assessment = lesson?.assessment;
      if (!hasText(assessment?.id)) throw new Error("Missing assessment ID");

      if (registry.has(assessment.id))
        throw new Error("Duplicate assessment ID: " + assessment.id);

      registry.set(assessment.id, {
        id: assessment.id,
        lessonId: lesson.id,
        family: curriculum.family,
        sourceStatus: curriculum.status,
        validation: validateAssessment(assessment),
        publicationAuthorized: false,
      });
    }
  }

  return registry;
}

export function resolveAssessment(registry, assessmentId) {
  const record = registry.get(assessmentId);
  if (!record) {
    return {
      found: false,
      valid: false,
      publicationAuthorized: false,
      reason: "assessment-not-found",
    };
  }

  return {
    found: true,
    valid: record.validation.valid,
    record,
    publicationAuthorized: false,
  };
}
