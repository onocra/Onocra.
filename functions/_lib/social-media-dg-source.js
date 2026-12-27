
import {
  buildEditorialInventory,
  editorialRevision,
} from "../admin/diagnosticsguides.js";

import {
  snapshot,
} from "../admin/diagnosticsguides-quality.js";

import {
  sourceEligible,
  releaseState,
  RELEASE_POLICY,
} from "../admin/diagnosticsguides-release.js";

export const DG_SOURCE_POLICY = "SMD-05A-DG-V1.0";

export function classifyDgSource(
  row,
  quality,
  event,
  revision,
  env = {}
) {
  if (
    !row ||
    typeof row.key !== "string" ||
    !row.key.trim()
  ) {
    throw new Error("Invalid D&G source identifier");
  }

  const reasons = [];

  const validRevision =
    typeof revision === "string" &&
    /^[a-f0-9]{64}$/.test(revision);

  const matchingEvent =
    event?.record_key === row.key;

  const trustedEvent = matchingEvent
    ? event
    : null;

  const state = releaseState(
    row,
    quality,
    trustedEvent,
    revision,
    env
  );

  if (!sourceEligible(row)) {
    reasons.push("DG_SOURCE_NOT_ELIGIBLE");
  }

  if (!validRevision) {
    reasons.push("DG_REVISION_UNCONFIRMED");
  }

  if (quality?.accepted !== true) {
    reasons.push("DG_QUALITY_NOT_ACCEPTED");
  }

  if (!event) {
    reasons.push("DG_RELEASE_MISSING");
  } else if (!matchingEvent) {
    reasons.push("DG_RELEASE_RECORD_MISMATCH");
  }

  if (trustedEvent?.decision === "withdraw") {
    reasons.push("DG_RELEASE_WITHDRAWN");
  }

  if (trustedEvent?.decision === "suspend") {
    reasons.push("DG_RELEASE_SUSPENDED");
  }

  if (!state.authorized) {
    reasons.push("DG_AUTHORIZATION_NOT_CURRENT");
  }

  if (state.globalHold) {
    reasons.push("DG_GLOBAL_DELIVERY_HELD");
  }

  const candidate =
    validRevision &&
    matchingEvent &&
    state.mayDeliver &&
    reasons.length === 0;

  return {
    policyVersion: DG_SOURCE_POLICY,
    releasePolicy: RELEASE_POLICY,

    sourceSystem: "DG",
    sourceId: row.key,
    sourceKind: row.kind ?? null,

    titles: {
      EN: row.en ?? null,
      DE: row.de ?? null,
    },

    sourceRevision: validRevision
      ? revision
      : null,

    releaseEventId:
      trustedEvent?.event_id ?? null,

    reviewEventId:
      quality?.review?.event_id ?? null,

    qualityEventId:
      quality?.head ?? null,

    sourceEligible: sourceEligible(row),

    editorialAuthorized:
      validRevision &&
      matchingEvent &&
      state.authorized,

    deliveryGateOpen: !state.globalHold,

    candidateLanguages: candidate
      ? ["EN", "DE"]
      : [],

    sourceStatus:
      trustedEvent?.decision === "withdraw"
        ? "excluded"
        : candidate
          ? "verification-candidate"
          : "held",

    reasons,

    canonicalUrl: null,
    productionVerified: false,
    publicationEventAllowed: false,
    distributionAllowed: false,
    distributionStatus: "held",
  };
}

export async function inspectDgSource(
  sourceId,
  env = {}
) {
  if (
    typeof sourceId !== "string" ||
    !sourceId.trim()
  ) {
    throw new Error("Invalid D&G source identifier");
  }

  const row = buildEditorialInventory(true).find(
    (record) => record.key === sourceId
  );

  if (!row) {
    throw new Error("Unknown D&G source");
  }

  const db = env.REVIEW_DB;

  if (!db || typeof db.prepare !== "function") {
    throw new Error("D&G database unavailable");
  }

  const revision = await editorialRevision();

  const quality = await snapshot(
    db,
    sourceId,
    revision
  );

  const event = await db
    .prepare(
      `SELECT *
       FROM dg_editorial_release_events
       WHERE record_key = ?
       ORDER BY event_id DESC
       LIMIT 1`
    )
    .bind(sourceId)
    .first();

  return classifyDgSource(
    row,
    quality,
    event,
    revision,
    env
  );
}
