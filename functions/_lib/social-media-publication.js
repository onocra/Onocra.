
/**
 * SMD-05A — Publication source adapters V1.0
 *
 * Read-only source classification.
 * No database writes, network requests or publishing.
 */

export const PUBLICATION_POLICY_VERSION = "SMD-05A-V1.0";

export function classifyArticleSource(record) {
  if (
    !record ||
    typeof record.id !== "string" ||
    !/^LFA-\d{3}$/.test(record.id)
  ) {
    throw new Error("Invalid article source identifier");
  }

  const reasons = [];
  const language = String(record.language ?? "");

  const publishedArticle =
    record.kind === "published-article";

  const publicationDate =
    record.originalPublishedDate ?? null;

  const path = String(record.hubOrArticlePath ?? "");

  const validPath =
    /^\/(?!\/)[a-zA-Z0-9/_-]+\/?$/.test(path);

  if (!publishedArticle) {
    reasons.push("ARTICLE_KIND_NOT_CONFIRMED_PUBLISHED");
  }

  if (
    typeof publicationDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(publicationDate) ||
    Number.isNaN(Date.parse(publicationDate)) ||
    new Date(publicationDate)
      .toISOString()
      .slice(0, 10) !== publicationDate
  ) {
    reasons.push("PUBLICATION_DATE_UNCONFIRMED");
  }

  if (!validPath) {
    reasons.push("INDIVIDUAL_ARTICLE_PATH_UNCONFIRMED");
  }

  if (language !== "EN full article; DE summary") {
    reasons.push("EN_FULL_ARTICLE_UNCONFIRMED");
  }

  if (
    typeof record.title !== "string" ||
    !record.title.trim()
  ) {
    reasons.push("ARTICLE_TITLE_MISSING");
  }

  const candidate =
    publishedArticle && reasons.length === 0;

  return {
    policyVersion: PUBLICATION_POLICY_VERSION,
    sourceSystem: "LFA",
    sourceId: record.id,
    title: record.title ?? null,
    category: record.hub ?? null,
    sourceFile: record.sourceFile ?? null,
    sourcePath: path,
    sourceKind: record.kind ?? null,
    originalPublishedDate: publicationDate,
    languageEvidence: language,

    candidateLanguages: candidate ? ["EN"] : [],

    sourceStatus:
      record.kind === "editorial-preview"
        ? "excluded"
        : candidate
          ? "verification-candidate"
          : "held",

    reasons,

    sourceRevision: null,
    productionVerified: false,
    publicationEventAllowed: false,
    distributionAllowed: false,
    distributionStatus: "held",
  };
}

export function buildArticleSourceInventory(register) {
  if (
    register?.version !== "LFA-V1.0" ||
    !Array.isArray(register.records)
  ) {
    throw new Error("Unsupported article register");
  }

  const seen = new Set();

  const records = register.records.map((record) => {
    const result = classifyArticleSource(record);

    if (seen.has(result.sourceId)) {
      throw new Error(
        `Duplicate source ID: ${result.sourceId}`
      );
    }

    seen.add(result.sourceId);
    return result;
  });

  return {
    policyVersion: PUBLICATION_POLICY_VERSION,
    sourceRegisterVersion: register.version,
    total: records.length,

    candidates: records.filter(
      (r) => r.sourceStatus === "verification-candidate"
    ).length,

    held: records.filter(
      (r) => r.sourceStatus === "held"
    ).length,

    excluded: records.filter(
      (r) => r.sourceStatus === "excluded"
    ).length,

    publicationEventsAllowed: 0,
    distributionAllowed: 0,
    records,
  };
}
