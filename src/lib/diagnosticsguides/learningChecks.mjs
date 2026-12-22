const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;
const statuses = ["draft", "in-review", "approved", "revision-required"];
const nonempty = value => typeof value === "string" && value.trim().length > 0;
const bilingual = value => value && nonempty(value.en) && nonempty(value.de);

export function validateLearningChecks(records, contentTopics) {
  if (!Array.isArray(records) || !(contentTopics instanceof Map)) {
    throw new Error(
      "Learning questions and authoritative content map required"
    );
  }
  const ids = new Set();
  const sessions = new Map();
  for (const q of records) {
    if (
      !q ||
      ![q.questionId, q.contentId, q.topicId].every(
        value => typeof value === "string" && idPattern.test(value)
      )
    ) {
      throw new Error("Invalid learning question identifiers");
    }
    if (ids.has(q.questionId))
      throw new Error("Duplicate learning question ID");
    ids.add(q.questionId);
    if (contentTopics.get(q.contentId) !== q.topicId) {
      throw new Error("Invalid learning content/topic association");
    }
    if (
      q.difficulty !== "beginner" ||
      !bilingual(q.objective) ||
      !bilingual(q.prompt) ||
      !["yes", "no"].includes(q.correctAnswer) ||
      !bilingual(q.feedback?.yes) ||
      !bilingual(q.feedback?.no) ||
      !Array.isArray(q.evidence) ||
      !q.evidence.length ||
      !q.evidence.every(nonempty) ||
      !statuses.includes(q.editorialStatus) ||
      !Number.isInteger(q.revision) ||
      q.revision < 1 ||
      typeof q.reviewDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(q.reviewDate) ||
      !Number.isFinite(Date.parse(q.reviewDate)) ||
      new Date(q.reviewDate).toISOString().slice(0, 10) !== q.reviewDate ||
      !["held", "released"].includes(q.publication) ||
      (q.publication === "released" && q.editorialStatus !== "approved")
    ) {
      throw new Error("Invalid learning question: " + q.questionId);
    }
    const session = sessions.get(q.contentId) ?? [];
    session.push(q);
    sessions.set(q.contentId, session);
  }
  return Array.from(contentTopics.keys(), contentId => {
    const questions = sessions.get(contentId) ?? [];
    const complete = questions.length >= 3 && questions.length <= 5;
    return {
      contentId,
      questionCount: questions.length,
      complete,
      editoriallyApproved:
        complete && questions.every(q => q.editorialStatus === "approved"),
      publication: "held",
    };
  });
}
