
import {
  buildEvidenceEnvelope,
} from "./wl-evidence.mjs";

import {
  CLEARANCE_POLICY,
} from "../../src/lib/diagnosticsguides/videoClearance.mjs";

import {
  ACCESSIBILITY_POLICY,
} from "../../src/lib/diagnosticsguides/learningAccessibility.mjs";

export async function readDashboardEvidence(db) {
  if (!db) {
    return {
      available: false,
      records: new Map(),
    };
  }

  try {
    const result = await db.prepare(`
      SELECT e.*
      FROM dg_multimedia_evidence_events e
      INNER JOIN (
        SELECT
          record_key,
          policy_version,
          requirement_id,
          MAX(event_id) AS latest_event_id
        FROM dg_multimedia_evidence_events
        GROUP BY
          record_key,
          policy_version,
          requirement_id
      ) latest
      ON e.event_id = latest.latest_event_id
      ORDER BY
        e.record_key,
        e.policy_version,
        e.requirement_id
    `).all();

    if (
      !result.success ||
      !Array.isArray(result.results)
    ) {
      throw new Error("Evidence retrieval failed");
    }

    const records = new Map();

    for (const row of result.results) {
      if (!records.has(row.record_key)) {
        records.set(row.record_key, []);
      }

      records.get(row.record_key).push(row);
    }

    return {
      available: true,
      records,
    };
  } catch {
    return {
      available: false,
      records: new Map(),
    };
  }
}

export function buildDashboardEvidence({
  videoId,
  recordKey,
  snapshot,
  currentRevision,
  today,
}) {
  const rows = snapshot.records.get(recordKey) ?? [];

  const context = {
    videoId,
    recordKey,
    rows,
    currentRevision,
    today,
  };

  const clearanceEvidence = buildEvidenceEnvelope({
    ...context,
    policy: CLEARANCE_POLICY,
  });

  const accessibilityEvidence = buildEvidenceEnvelope({
    ...context,
    policy: ACCESSIBILITY_POLICY,
  });

  const clearancePassed =
    clearanceEvidence.checks.filter(
      item => item.status === "pass"
    ).length;

  const accessibilityPassed =
    accessibilityEvidence.checks.filter(
      item => item.status === "pass"
    ).length;

  const reviewDates = rows
    .filter(row =>
      row.source_revision === currentRevision &&
      row.decision === "pass"
    )
    .map(row => row.next_review_on)
    .filter(date =>
      typeof date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(date)
    )
    .sort();

  return {
    available: snapshot.available,
    recordedRequirements: rows.length,
    withdrawnRequirements: rows.filter(
      row => row.decision === "withdraw"
    ).length,
    outdatedRequirements: rows.filter(
      row => row.source_revision !== currentRevision
    ).length,
    expiredRequirements: rows.filter(
      row => row.decision === "pass" &&
        row.next_review_on <= today
    ).length,

    clearancePassed,
    accessibilityPassed,
    clearanceEvidence,
    accessibilityEvidence,
    nextEvidenceReviewOn: reviewDates[0] ?? null,
    publicationAuthorized: false,
  };
}
