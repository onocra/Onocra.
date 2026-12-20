// Server-side only. Candidate relationships do not authorize publication.
export function reconcileLearningAssessmentInventory(
  knowledgeIndex,
  inventory
) {
  if (!(knowledgeIndex instanceof Map) || !Array.isArray(inventory?.records)) {
    throw new Error("Invalid learning assessment reconciliation inputs");
  }
  const byVideo = new Map();
  for (const [topicKey, entry] of knowledgeIndex) {
    for (const videoId of entry.videoIds) {
      if (!byVideo.has(videoId)) byVideo.set(videoId, []);
      byVideo.get(videoId).push({
        topicKey,
        watchLearnEligible: entry.routes.has("watch-learn"),
      });
    }
  }
  const seen = new Set();
  return inventory.records.map(record => {
    if (!record.contentId || seen.has(record.contentId)) {
      throw new Error("Invalid or duplicate assessment content ID");
    }
    seen.add(record.contentId);
    const candidates = (byVideo.get(record.contentId) ?? [])
      .filter(candidate => candidate.watchLearnEligible)
      .map(candidate => candidate.topicKey)
      .sort();
    const reviewStatus = record.mappingReviewStatus ?? "pending";
    const confirmed = reviewStatus === "editorial-mapping-confirmed";
    const broaderReview = [
      "cross-domain-reviewed",
      "programme-led-reviewed",
    ].includes(reviewStatus);

    if (
      ![
        "pending",
        "editorial-mapping-confirmed",
        "cross-domain-reviewed",
        "programme-led-reviewed",
      ].includes(reviewStatus)
    ) {
      throw new Error(`Invalid mapping review status: ${record.contentId}`);
    }

    if (
      broaderReview &&
      (candidates.length < 2 ||
        typeof record.editorialReviewReason !== "string" ||
        !record.editorialReviewReason.trim())
    ) {
      throw new Error(`Invalid broader editorial review: ${record.contentId}`);
    }

    const selectedTopicId = record.selectedTopicId ?? null;

    if (
      confirmed
        ? typeof selectedTopicId !== "string" ||
          !candidates.includes(selectedTopicId) ||
          !Array.isArray(record.topicKeys) ||
          !record.topicKeys.includes(selectedTopicId)
        : selectedTopicId !== null
    ) {
      throw new Error(`Invalid reviewed topic mapping: ${record.contentId}`);
    }

    return {
      contentId: record.contentId,
      candidateTopicKeys: candidates,
      mappingStatus:
        selectedTopicId !== null
          ? "editorial-mapping-confirmed"
          : broaderReview
            ? reviewStatus
            : candidates.length === 0
              ? "unmapped"
              : candidates.length === 1
                ? "single-candidate-review-required"
                : "multiple-candidates-review-required",
      selectedTopicId,
      eligibility: "pending",
      publication: "held",
    };
  });
}
