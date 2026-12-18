
import {
  CLEARANCE_POLICY,
  CLEARANCE_REQUIREMENTS,
} from "../../src/lib/diagnosticsguides/videoClearance.mjs";

import {
  ACCESSIBILITY_POLICY,
  ACCESSIBILITY_REQUIREMENTS,
} from "../../src/lib/diagnosticsguides/learningAccessibility.mjs";

const policies = new Map([
  [CLEARANCE_POLICY, CLEARANCE_REQUIREMENTS],
  [ACCESSIBILITY_POLICY, ACCESSIBILITY_REQUIREMENTS],
]);

function validDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) return false;

  const date = new Date(value);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validRevision(value) {
  return typeof value === "string" &&
    /^[a-f0-9]{64}$/.test(value);
}

function hasText(value) {
  return typeof value === "string" &&
    value.trim().length > 0;
}

export function validateEvidenceEvent(row, today) {
  const blockers = [];
  const requirements = policies.get(row?.policy_version);

  if (!validDate(today))
    blockers.push("invalid-evaluation-date");

  if (!hasText(row?.record_key) || row.record_key.length > 512)
    blockers.push("invalid-record-key");

  if (!validRevision(row?.source_revision))
    blockers.push("invalid-revision");

  if (!requirements?.some(item => item.id === row?.requirement_id))
    blockers.push("invalid-requirement");

  if (!["pass", "changes-required", "withdraw"].includes(row?.decision))
    blockers.push("invalid-decision");

  if (!hasText(row?.evidence) || row.evidence.length > 4000)
    blockers.push("invalid-evidence");

  if (!validDate(row?.reviewed_on) || row.reviewed_on > today)
    blockers.push("invalid-review-date");

  if (
    !validDate(row?.next_review_on) ||
    row.next_review_on <= row.reviewed_on
  ) blockers.push("invalid-next-review");

  if (row?.actor !== "shared-onocra-admin")
    blockers.push("invalid-actor");

  return { valid: blockers.length === 0, blockers };
}

export async function readEvidenceSnapshot(db, recordKey) {
  if (!db || !hasText(recordKey) || recordKey.length > 512)
    throw new Error("Invalid evidence lookup");

  const result = await db.prepare(`
    SELECT e.*
    FROM dg_multimedia_evidence_events e
    WHERE e.record_key = ?
      AND e.event_id = (
        SELECT MAX(h.event_id)
        FROM dg_multimedia_evidence_events h
        WHERE h.record_key = e.record_key
          AND h.policy_version = e.policy_version
          AND h.requirement_id = e.requirement_id
      )
    ORDER BY e.policy_version, e.requirement_id
  `).bind(recordKey).all();

  if (!result.success || !Array.isArray(result.results))
    throw new Error("Evidence retrieval failed");

  return result.results;
}

export function buildEvidenceEnvelope({
  videoId,
  recordKey,
  policy,
  rows,
  currentRevision,
  today,
}) {
  const requirements = policies.get(policy);

  if (
    !requirements ||
    !hasText(videoId) ||
    !hasText(recordKey) ||
    !validRevision(currentRevision) ||
    !validDate(today) ||
    !Array.isArray(rows)
  ) throw new Error("Invalid evidence context");

  const checks = [];
  const blockers = [];
  const reviewDates = [];
  const expiryDates = [];

  for (const requirement of requirements) {
    const matches = rows.filter(row =>
      row?.record_key === recordKey &&
      row.policy_version === policy &&
      row.requirement_id === requirement.id
    );

    if (matches.length !== 1) {
      blockers.push(`${requirement.id}:missing-or-duplicate`);
      continue;
    }

    const row = matches[0];
    const validation = validateEvidenceEvent(row, today);

    const reasons = [...validation.blockers];

    if (row.source_revision !== currentRevision)
      reasons.push("outdated-revision");

    if (row.next_review_on <= today)
      reasons.push("expired");

    if (row.decision !== "pass")
      reasons.push(row.decision);

    const passed = reasons.length === 0;

    for (const reason of reasons)
      blockers.push(`${requirement.id}:${reason}`);

    checks.push({
      id: requirement.id,
      status: passed ? "pass" : "fail",
      evidence: row.evidence,
      reviewer: row.actor,
      reviewedOn: row.reviewed_on,
    });

    if (passed) {
      reviewDates.push(row.reviewed_on);
      expiryDates.push(row.next_review_on);
    }
  }

  const reviewedOn = reviewDates.sort().at(-1) ?? null;
  const nextReviewOn = expiryDates.sort()[0] ?? null;

  if (
    !reviewedOn ||
    !nextReviewOn ||
    nextReviewOn <= reviewedOn
  ) blockers.push("invalid-envelope-review-period");

  const complete =
    blockers.length === 0 &&
    checks.length === requirements.length;

  return {
    policy,
    videoId,
    sourceRevision: currentRevision,
    status: complete ? "active" : "incomplete",
    reviewedOn,
    nextReviewOn,
    checks,
    blockers,
    publicationAuthorized: false,
  };
}

export function evaluateEvidenceStatus(envelope) {
  return {
    complete: envelope?.status === "active",
    blockers: envelope?.blockers ?? ["evidence-unavailable"],
    nextReviewOn: envelope?.nextReviewOn ?? null,
    publicationAuthorized: false,
  };
}

export async function appendEvidenceEvent(
  db,
  row,
  currentRevision,
  today,
  expectedHead
) {
  const validation = validateEvidenceEvent(row, today);

  if (!validation.valid) {
    return {
      saved: false,
      reason: "invalid-evidence",
      blockers: validation.blockers,
    };
  }

  if (
    !validRevision(currentRevision) ||
    row.source_revision !== currentRevision
  ) {
    return {
      saved: false,
      reason: "revision-changed",
    };
  }

  if (
    !Number.isSafeInteger(expectedHead) ||
    expectedHead < 0
  ) {
    return {
      saved: false,
      reason: "invalid-expected-head",
    };
  }

  if (
    row.decision === "pass" &&
    row.next_review_on <= today
  ) {
    return {
      saved: false,
      reason: "review-expired",
    };
  }

  const result = await db.prepare(`
    INSERT INTO dg_multimedia_evidence_events (
      record_key,
      source_revision,
      policy_version,
      requirement_id,
      decision,
      evidence,
      reviewed_on,
      next_review_on,
      actor,
      created_at
    )
    SELECT ?,?,?,?,?,?,?,?,
      'shared-onocra-admin',?
    WHERE COALESCE((
      SELECT MAX(event_id)
      FROM dg_multimedia_evidence_events
      WHERE record_key = ?
    ),0) = ?
  `).bind(
    row.record_key,
    currentRevision,
    row.policy_version,
    row.requirement_id,
    row.decision,
    row.evidence.trim(),
    row.reviewed_on,
    row.next_review_on,
    Math.floor(Date.now() / 1000),
    row.record_key,
    expectedHead
  ).run();

  if (!result.success) {
    throw new Error("Evidence recording failed");
  }

  if (result.meta?.changes !== 1) {
    return {
      saved: false,
      reason: "concurrent-review-change",
    };
  }

  return {
    saved: true,
    publicationAuthorized: false,
  };
}
