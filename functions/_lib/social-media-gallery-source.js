
export const GALLERY_SOURCE_POLICY = "SMD-05A-GR-V1.0";

const DOMAINS = ["phones", "tablets", "computers"];

const validText = value =>
  typeof value === "string" && value.trim().length > 0;

const validId = value =>
  typeof value === "string" &&
  /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/.test(value);

function heldControls() {
  return {
    sourceRevision: null,
    productionVerified: false,
    publicationEventAllowed: false,
    distributionAllowed: false,
    distributionStatus: "held",
    baselineRequired: true,
  };
}

export function buildGallerySourceInventory(snapshot) {
  if (
    snapshot?.version !== 1 ||
    !snapshot.domains ||
    typeof snapshot.domains !== "object"
  ) {
    throw new Error("Unsupported gallery snapshot");
  }

  const generatedAt = snapshot.generatedAt;

  const validTimestamp =
    typeof generatedAt === "string" &&
    Number.isFinite(Date.parse(generatedAt));

  const records = [];
  const domains = [];

  for (const domain of DOMAINS) {
    const data = snapshot.domains[domain];
    const reasons = [];

    if (!validTimestamp) {
      reasons.push("GALLERY_SNAPSHOT_UNVERIFIED");
    }

    if (data?.status !== "audited") {
      reasons.push("GALLERY_DOMAIN_NOT_AUDITED");
    }

    if (
      !Array.isArray(data?.records) ||
      !Number.isSafeInteger(data.modelCount) ||
      data.modelCount < 1 ||
      data.records.length !== data.modelCount
    ) {
      reasons.push("GALLERY_INVENTORY_UNCONFIRMED");
    }

    if (
      domain === "phones" &&
      data?.expectedModels !== data?.modelCount
    ) {
      reasons.push("GALLERY_SOURCE_COUNT_MISMATCH");
    }

    if (domain === "computers") {
      reasons.push("COMPUTER_MODEL_CONTRACT_PENDING");
    }

    const sourceRecords = Array.isArray(data?.records)
      ? data.records
      : [];

    const seen = new Set();

    for (const row of sourceRecords) {
      if (!validId(row?.id)) {
        throw new Error("Invalid gallery model identifier");
      }

      if (seen.has(row.id)) {
        throw new Error("Duplicate gallery model identifier");
      }

      seen.add(row.id);
    }

    const domainCandidate = reasons.length === 0;

    domains.push({
      domain,
      sourceStatus: domainCandidate
        ? "verification-candidate"
        : "held",
      modelCount: sourceRecords.length,
      reasons,
      ...heldControls(),
    });

    for (const row of sourceRecords) {
      const rowReasons = [...reasons];

      if (!validText(row.name) || !validText(row.brand)) {
        rowReasons.push("GALLERY_MODEL_IDENTITY_INCOMPLETE");
      }

      const candidate = rowReasons.length === 0;

      records.push({
        policyVersion: GALLERY_SOURCE_POLICY,
        sourceSystem: "GALLERY",
        sourceId: `gallery:${domain}:${row.id}`,
        modelId: row.id,
        domain,
        sourceKind: "gallery-model",
        name: row.name ?? null,
        brand: row.brand ?? null,
        year: row.year ?? null,
        condition: row.condition ?? null,
        sourcePath: `/${domain}/gallery/`,
        sourceStatus: candidate
          ? "verification-candidate"
          : "held",
        candidateLanguages: [],
        snapshotGeneratedAt: validTimestamp
          ? generatedAt
          : null,
        reasons: rowReasons,
        ...heldControls(),
      });
    }
  }

  return {
    policyVersion: GALLERY_SOURCE_POLICY,
    total: records.length,
    candidates: records.filter(
      r => r.sourceStatus === "verification-candidate"
    ).length,
    held: records.filter(
      r => r.sourceStatus === "held"
    ).length,
    publicationEventsAllowed: 0,
    distributionAllowed: 0,
    domains,
    records,
  };
}

export function classifyFlagshipDiscussion(record) {
  if (!validId(record?.id)) {
    throw new Error("Invalid flagship discussion identifier");
  }

  const reasons = [];

  if (record.kind !== "community-discussion") {
    reasons.push("REVIEW_KIND_NOT_SUPPORTED");
  }

  if (record.anchor !== "discussion") {
    reasons.push("REVIEW_DESTINATION_UNCONFIRMED");
  }

  if (
    !validText(record.title?.en) ||
    !validText(record.title?.de)
  ) {
    reasons.push("REVIEW_BILINGUAL_METADATA_INCOMPLETE");
  }

  if (
    record.finalScoreDeclared !== false ||
    record.winnerDeclared !== false
  ) {
    reasons.push("REVIEW_RESULT_AUTHORIZATION_REQUIRED");
  }

  const candidate = reasons.length === 0;

  return {
    policyVersion: GALLERY_SOURCE_POLICY,
    sourceSystem: "FLAGSHIP",
    sourceId: `flagship:phones:${record.id}`,
    sourceKind: record.kind ?? null,
    titles: {
      EN: record.title?.en ?? null,
      DE: record.title?.de ?? null,
    },
    sourcePaths: {
      EN: "/phones/flagship-reviews/#discussion",
      DE: "/de/phones/flagship-reviews/#discussion",
    },
    originalPublishedDate: null,
    publicationDateVerified: false,
    sourceStatus: candidate
      ? "verification-candidate"
      : "held",
    candidateLanguages: candidate ? ["EN", "DE"] : [],
    finalScoreDeclared: record.finalScoreDeclared ?? null,
    winnerDeclared: record.winnerDeclared ?? null,
    reasons,
    ...heldControls(),
  };
}
