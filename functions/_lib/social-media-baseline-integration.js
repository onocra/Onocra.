
import { inspectMaterial } from "./social-media-material.js";
import { reconcileBaseline } from "./social-media-baseline.js";

export const INTEGRATION_POLICY = "SMD-05B-INTEGRATION-V1.0";

const SYSTEMS = ["LFA", "DG", "GALLERY", "FLAGSHIP"];

function trackedLanguages(record) {
  switch (record.sourceSystem) {
    case "GALLERY":
      return [null];

    case "LFA":
      return ["EN"];

    case "DG":
    case "FLAGSHIP":
      return ["EN", "DE"];

    default:
      throw new Error("Unsupported source system");
  }
}

function evidenceKey(record) {
  return JSON.stringify([
    record.sourceSystem,
    record.sourceId,
    record.language ?? null,
  ]);
}

export async function prepareBaselineInventory({
  sourceSystem,
  records,
  evidence = [],
} = {}) {
  if (
    !SYSTEMS.includes(sourceSystem) ||
    !Array.isArray(records) ||
    !Array.isArray(evidence)
  ) {
    throw new Error("Invalid integration inventory");
  }

  const evidenceIndex = new Map();
  const seen = new Set();
  const usedEvidence = new Set();
  const prepared = [];

  for (const item of evidence) {
    if (
      !item ||
      item.sourceSystem !== sourceSystem ||
      typeof item.sourceId !== "string" ||
      !["EN", "DE"].includes(item.language)
    ) {
      throw new Error("Invalid evidence scope");
    }

    const key = evidenceKey(item);

    if (evidenceIndex.has(key)) {
      throw new Error("Duplicate material evidence");
    }

    evidenceIndex.set(key, item);
  }

  for (const record of records) {
    if (
      !record ||
      record.sourceSystem !== sourceSystem ||
      typeof record.sourceId !== "string" ||
      !record.sourceId.trim() ||
      !["verification-candidate", "held", "excluded"]
        .includes(record.sourceStatus)
    ) {
      throw new Error("Invalid integration source");
    }

    for (const language of trackedLanguages(record)) {
      const key = evidenceKey({
        ...record,
        language,
      });

      if (seen.has(key)) {
        throw new Error("Duplicate integration identity");
      }

      seen.add(key);

      const materialEvidence =
        evidenceIndex.get(key) ?? null;

      if (materialEvidence) {
        usedEvidence.add(key);
      }

      const material = await inspectMaterial(
        record,
        language,
        materialEvidence
      );

      const languageEligible =
        sourceSystem === "GALLERY" ||
        (
          Array.isArray(record.candidateLanguages) &&
          record.candidateLanguages.includes(language)
        );

      const sourceStatus =
        record.sourceStatus === "excluded"
          ? "excluded"
          : record.sourceStatus === "verification-candidate" &&
              languageEligible
            ? "verification-candidate"
            : "held";

      prepared.push({
        ...material,
        sourceStatus,
        releaseEventId: record.releaseEventId ?? null,
        reviewEventId: record.reviewEventId ?? null,
        qualityEventId: record.qualityEventId ?? null,

        reasons: [
          ...new Set([
            ...(record.reasons ?? []),
            ...material.reasons,
          ]),
        ],

        productionVerified: false,
        publicationEventAllowed: false,
        distributionAllowed: false,
      });
    }
  }

  if (usedEvidence.size !== evidenceIndex.size) {
    throw new Error("Unmatched material evidence");
  }

  return {
    policyVersion: INTEGRATION_POLICY,
    sourceSystem,
    records: prepared,
    sourceCount: records.length,
    identityCount: prepared.length,
    completenessVerified: false,
    databaseWritesAllowed: false,
    publicationEventsAllowed: 0,
    distributionAllowed: 0,
  };
}

export async function inspectBaselineScan({
  sourceSystem,
  records,
  evidence = [],
  previous = [],
  baselineEstablished = false,
} = {}) {
  const inventory = await prepareBaselineInventory({
    sourceSystem,
    records,
    evidence,
  });

  const reconciliation = reconcileBaseline({
    sourceSystem,
    previous,
    current: inventory.records,
    baselineEstablished,

    // Completeness cannot yet be independently verified.
    complete: false,
  });

  return {
    policyVersion: INTEGRATION_POLICY,
    inventory,
    reconciliation,
    completenessVerified: false,
    baselineAcceptanceAllowed: false,
    databaseWritesAllowed: false,
    publicationEventsAllowed: 0,
    distributionAllowed: 0,
  };
}
