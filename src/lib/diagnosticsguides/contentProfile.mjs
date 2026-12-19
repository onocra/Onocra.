import { selectIndexedResourceIds } from "./contentIndex.mjs";

// Candidate selection for administrative preview only; never a public feed.
export function previewProfileMatches(index, profile) {
  const empty = reason => ({
    resourceIds: [],
    reason,
    publicationAuthorized: false,
  });
  if (!index?.valid || !profile || typeof profile !== "object")
    return empty("invalid-context");
  const {
    programme,
    topic,
    route,
    audience,
    level,
    language,
    market,
    learningMode,
  } = profile;
  if (
    ![programme, topic, route].every(
      value => typeof value === "string" && value.trim()
    )
  )
    return empty("incomplete-context");
  if (
    ![
      "elderly",
      "households",
      "parents-guardians",
      "youth-16-plus",
      "general-adults",
    ].includes(audience)
  )
    return empty("audience-review-required");
  if (
    !["foundation", "intermediate", "advanced", "help-me-choose"].includes(
      level
    ) ||
    !["en", "de"].includes(language) ||
    !["US", "UK", "DE", "global"].includes(market) ||
    !["read", "watch", "both"].includes(learningMode)
  )
    return empty("invalid-preferences");
  if (programme === "seed-sapling" && audience !== "parents-guardians")
    return empty("parent-guidance-only");
  const candidates = selectIndexedResourceIds(index, {
    programme,
    topic,
    route,
    language,
  });
  const matches = candidates.filter(id => {
    const row = index.records.get(id);
    return (
      (row.targetAudiences.includes(audience) ||
        row.targetAudiences.includes("all")) &&
      (row.markets.includes(market) || row.markets.includes("global")) &&
      (level === "help-me-choose" || row.contentLevel === level)
    );
  });
  const score = id => {
    const row = index.records.get(id);
    const preferred =
      learningMode === "both" ? ["read", "watch"] : [learningMode];
    return preferred.filter(mode => row.learningModes.includes(mode)).length;
  };
  matches.sort((a, b) => score(b) - score(a));
  return {
    resourceIds: matches,
    reason: matches.length
      ? "administrative-candidates"
      : "no-matching-candidates",
    safeguardingReviewRequired: audience === "youth-16-plus",
    publicationAuthorized: false,
  };
}
