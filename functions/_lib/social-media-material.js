
import {
  sha256,
  materialFingerprint,
} from "./social-media-source-revision.js";

export const MATERIAL_POLICY = "SMD-05B-MATERIAL-V1.0";

const SYSTEMS = ["LFA", "DG", "GALLERY", "FLAGSHIP"];

const validText = value =>
  typeof value === "string" && value.trim().length > 0;

const validDigest = value =>
  typeof value === "string" &&
  /^[a-f0-9]{64}$/.test(value);

function metadataFor(record) {
  switch (record.sourceSystem) {
    case "GALLERY":
      return {
        domain: record.domain ?? null,
        modelId: record.modelId ?? null,
        name: record.name ?? null,
        brand: record.brand ?? null,
      };

    case "LFA":
      return {
        title: record.title ?? null,
        category: record.category ?? null,
        sourcePath: record.sourcePath ?? null,
        sourceKind: record.sourceKind ?? null,
      };

    case "FLAGSHIP":
      return {
        titles: record.titles ?? null,
        sourcePaths: record.sourcePaths ?? null,
        sourceKind: record.sourceKind ?? null,
      };

    case "DG":
      return {
        titles: record.titles ?? null,
        sourceKind: record.sourceKind ?? null,
      };
  }
}

export async function inspectMaterial(
  record,
  language = null,
  evidence = null
) {
  if (
    !record ||
    !SYSTEMS.includes(record.sourceSystem) ||
    !validText(record.sourceId)
  ) {
    throw new Error("Invalid material source");
  }

  const reasons = [];

  const metadataFingerprint = await sha256({
    policy: MATERIAL_POLICY,
    sourceSystem: record.sourceSystem,
    sourceId: record.sourceId,
    metadata: metadataFor(record),
  });

  const result = {
    policyVersion: MATERIAL_POLICY,
    sourceSystem: record.sourceSystem,
    sourceId: record.sourceId,
    language,
    metadataFingerprint,
    materialFingerprint: null,
    editorialRevision: record.sourceRevision ?? null,
    materialStatus: "held",
    reasons,
    productionVerified: false,
    publicationEventAllowed: false,
    distributionAllowed: false,
  };

  if (record.sourceStatus !== "verification-candidate") {
    reasons.push("SOURCE_NOT_ELIGIBLE");
    return result;
  }

  if (record.sourceSystem === "GALLERY") {
    if (
      !validText(record.modelId) ||
      !validText(record.name) ||
      !validText(record.brand) ||
      !["phones", "tablets"].includes(record.domain)
    ) {
      reasons.push("GALLERY_IDENTITY_INCOMPLETE");
      return result;
    }

    result.materialStatus = "identity-only";
    reasons.push("GALLERY_LOCALE_UNCONFIRMED");

    return result;
  }

  if (
    !["EN", "DE"].includes(language) ||
    !Array.isArray(record.candidateLanguages) ||
    !record.candidateLanguages.includes(language)
  ) {
    reasons.push("LANGUAGE_NOT_AUTHORIZED");
    return result;
  }

  if (record.sourceSystem === "DG") {
    if (
      record.editorialAuthorized !== true ||
      record.deliveryGateOpen !== true ||
      !validDigest(record.sourceRevision)
    ) {
      reasons.push("DG_AUTHORIZATION_UNCONFIRMED");
      return result;
    }
  }

  if (
    record.sourceSystem === "FLAGSHIP" &&
    (
      record.sourceKind !== "community-discussion" ||
      record.finalScoreDeclared !== false ||
      record.winnerDeclared !== false
    )
  ) {
    reasons.push("FLAGSHIP_MILESTONE_NOT_AUTHORIZED");
    return result;
  }

  if (
    !evidence ||
    evidence.sourceSystem !== record.sourceSystem ||
    evidence.sourceId !== record.sourceId ||
    evidence.language !== language ||
    !validDigest(evidence.contentDigest)
  ) {
    reasons.push("MATERIAL_EVIDENCE_UNCONFIRMED");
    return result;
  }

  result.materialFingerprint = await materialFingerprint(
    {
      sourceSystem: record.sourceSystem,
      sourceId: record.sourceId,
      language,
    },
    {
      contentDigest: evidence.contentDigest,
    }
  );

  result.materialStatus = "digest-candidate";
  reasons.push("MATERIAL_EVIDENCE_VALIDATION_REQUIRED");

  return result;
}
