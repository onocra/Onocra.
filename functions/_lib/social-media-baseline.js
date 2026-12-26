
export const BASELINE_POLICY = "SMD-05B-BASELINE-V1.0";

const SYSTEMS = ["LFA", "DG", "GALLERY", "FLAGSHIP"];

const validDigest = value =>
  typeof value === "string" &&
  /^[a-f0-9]{64}$/.test(value);

function identity(record) {
  if (
    !record ||
    !SYSTEMS.includes(record.sourceSystem) ||
    typeof record.sourceId !== "string" ||
    !record.sourceId.trim() ||
    record.sourceId !== record.sourceId.trim()
  ) {
    throw new Error("Invalid baseline source");
  }

  const language = record.language ?? null;

  if (
    record.sourceSystem === "GALLERY"
      ? language !== null
      : !["EN", "DE"].includes(language)
  ) {
    throw new Error("Invalid baseline language");
  }

  return JSON.stringify([
    record.sourceSystem,
    record.sourceId,
    language,
  ]);
}

function indexRecords(records, sourceSystem) {
  if (!Array.isArray(records)) {
    throw new Error("Invalid baseline inventory");
  }

  const indexed = new Map();

  for (const record of records) {
    const key = identity(record);

    if (record.sourceSystem !== sourceSystem) {
      throw new Error("Inventory scope mismatch");
    }

    if (indexed.has(key)) {
      throw new Error("Duplicate baseline identity");
    }

    if (!validDigest(record.metadataFingerprint)) {
      throw new Error("Invalid metadata fingerprint");
    }

    if (
      record.materialFingerprint != null &&
      !validDigest(record.materialFingerprint)
    ) {
      throw new Error("Invalid material fingerprint");
    }

    if (
      !["verification-candidate", "held", "excluded"]
        .includes(record.sourceStatus)
    ) {
      throw new Error("Invalid baseline source status");
    }

    indexed.set(key, record);
  }

  return indexed;
}

function eligible(record) {
  return record.sourceStatus === "verification-candidate";
}

function classify(previous, current, initial, complete) {
  if (!current) {
    return complete
      ? "missing-source"
      : "absence-unconfirmed";
  }

  if (
    current.reasons?.includes("DG_RELEASE_WITHDRAWN")
  ) {
    return "withdrawn";
  }

  if (current.sourceStatus === "excluded") {
    return "excluded";
  }

  if (!eligible(current)) {
    return "source-held";
  }

  if (!complete) {
    return "scan-incomplete";
  }

  if (initial) {
    return "initial-baseline";
  }

  if (!previous) {
    return "new-source-candidate";
  }

  if (!eligible(previous)) {
    return "eligibility-change";
  }

  if (
    previous.editorialRevision !== current.editorialRevision ||
    previous.releaseEventId !== current.releaseEventId ||
    previous.reviewEventId !== current.reviewEventId ||
    previous.qualityEventId !== current.qualityEventId
  ) {
    return "authorization-recheck";
  }

  if (
    previous.materialFingerprint &&
    !current.materialFingerprint
  ) {
    return "material-evidence-missing";
  }

  if (
    !previous.materialFingerprint &&
    current.materialFingerprint
  ) {
    return "material-evidence-added";
  }

  if (
    previous.materialFingerprint &&
    current.materialFingerprint &&
    previous.materialFingerprint !==
      current.materialFingerprint
  ) {
    return "revision-candidate";
  }

  if (
    previous.metadataFingerprint !==
      current.metadataFingerprint
  ) {
    return "metadata-change";
  }

  return "unchanged";
}

export function reconcileBaseline({
  sourceSystem,
  previous = [],
  current = [],
  baselineEstablished = false,
  complete = false,
} = {}) {
  if (!SYSTEMS.includes(sourceSystem)) {
    throw new Error("Invalid inventory scope");
  }

  if (
    typeof baselineEstablished !== "boolean" ||
    typeof complete !== "boolean"
  ) {
    throw new Error("Invalid scan controls");
  }

  if (!baselineEstablished && previous.length > 0) {
    throw new Error("Baseline state inconsistent");
  }

  const oldIndex = indexRecords(previous, sourceSystem);
  const newIndex = indexRecords(current, sourceSystem);

  const keys = [
    ...new Set([
      ...oldIndex.keys(),
      ...newIndex.keys(),
    ]),
  ].sort();

  const records = keys.map(key => {
    const oldRecord = oldIndex.get(key) ?? null;
    const newRecord = newIndex.get(key) ?? null;

    const record = newRecord ?? oldRecord;

    const classification = classify(
      oldRecord,
      newRecord,
      !baselineEstablished,
      complete
    );

    return {
      identity: key,
      sourceSystem: record.sourceSystem,
      sourceId: record.sourceId,
      language: record.language ?? null,
      classification,
      previousMetadataFingerprint:
        oldRecord?.metadataFingerprint ?? null,
      currentMetadataFingerprint:
        newRecord?.metadataFingerprint ?? null,
      previousMaterialFingerprint:
        oldRecord?.materialFingerprint ?? null,
      currentMaterialFingerprint:
        newRecord?.materialFingerprint ?? null,
      requiresVerification: true,
      productionVerified: false,
      publicationEventAllowed: false,
      distributionAllowed: false,
      distributionStatus: "held",
    };
  });

  const counts = {};

  for (const record of records) {
    counts[record.classification] =
      (counts[record.classification] ?? 0) + 1;
  }

  return {
    policyVersion: BASELINE_POLICY,
    sourceSystem,
    baselineEstablished,
    complete,
    baselineEstablishmentCandidate:
      complete &&
      !baselineEstablished &&
      current.length > 0,
    total: records.length,
    counts,
    records,
    databaseWritesAllowed: false,
    publicationEventsAllowed: 0,
    distributionAllowed: 0,
  };
}
