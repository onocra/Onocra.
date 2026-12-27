import { buildEditorialInventory, editorialRevision } from "../admin/diagnosticsguides.js";
import { snapshot } from "../admin/diagnosticsguides-quality.js";
import { releaseState } from "../admin/diagnosticsguides-release.js";

// Private administrative inspector only. It cannot grant admission, numbers,
// publication, mapping approvals or launch credit. Never expose to visitors.
const supported = new Set(["Resource", "Diagnostic pack", "Lesson"]);
const readHead = (db, id) =>
  db.prepare("SELECT * FROM ccr_approval_evidence_heads WHERE content_id=?").bind(id).first();
const held = reason => ({
  reason, evidenceAvailable: false, qualityAccepted: false,
  existingReleaseAuthorized: false, admissionAllowed: false,
  publicationAuthorized: false, launchCredit: false,
});

export async function inspectApprovalEvidence(
  db, contentId,
  // Only server-owned functions; never accept overrides from a request.
  authority = { buildEditorialInventory, editorialRevision }
) {
  if (!Number.isSafeInteger(contentId) || contentId <= 0)
    return held("invalid-content-id");
  try {
    const head = await readHead(db, contentId);
    if (!head) return held("unknown-content");
    if (!Number.isSafeInteger(head.revision) || head.revision <= 0)
      return held("missing-content-version");
    if (head.destination === "records") return held("reference-only");
    if (!supported.has(head.kind)) return held("specialist-adapter-required");
    const revision = await authority.editorialRevision();
    if (typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision))
      return held("invalid-authoritative-revision");
    if (head.source_revision !== revision) return held("source-revision-stale");
    const records = authority.buildEditorialInventory(true).filter(row => row.key === head.source_key);
    if (records.length !== 1 || records[0].kind !== head.kind)
      return held("source-identity-unverified");
    const row = records[0];
    // Match known source titles, but do not mistake a match for a verified
    // document body, translation, asset, or mapping fingerprint.
    if (head.title_en !== row.en || head.title_de !== row.de)
      return held("source-title-mismatch");
    const quality = await snapshot(db, head.source_key, revision);
    const latestRelease = await db.prepare(
      "SELECT * FROM dg_editorial_release_events WHERE record_key=? ORDER BY event_id DESC LIMIT 1"
    ).bind(head.source_key).first();
    const existing = releaseState(row, quality, latestRelease, revision, {});
    if (JSON.stringify(head) !== JSON.stringify(await readHead(db, contentId)) ||
        revision !== await authority.editorialRevision() ||
        (quality.review?.event_id ?? null) !== head.review_head ||
        (quality.head || null) !== head.quality_head ||
        (latestRelease?.event_id ?? null) !== head.release_head)
      return held("evidence-changed");
    return {
      ...held(quality.accepted ? "source-quality-accepted" : "source-quality-not-accepted"),
      evidenceAvailable: true,
      qualityAccepted: quality.accepted === true,
      existingReleaseAuthorized: existing.authorized === true,
      sourceEligibleForRelease: existing.eligible === true,
      contentId, contentRevision: head.revision, sourceRevision: revision,
      reviewEventId: head.review_head, qualityEventId: head.quality_head,
      releaseEventId: head.release_head, releaseLabel: existing.label,
    };
  } catch {
    return held("evidence-unavailable");
  }
}
