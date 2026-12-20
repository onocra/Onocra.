import contentRegister from "../../src/data/diagnosticsguides/contentRegister.json" with { type: "json" };
import { buildContentReconciliation } from "./ccr-operational.mjs";
import { buildEditorialInventory, editorialRevision } from "../admin/diagnosticsguides.js";
import { snapshot } from "../admin/diagnosticsguides-quality.js";
import { releaseState, sourceEligible } from "../admin/diagnosticsguides-release.js";
import { calculateContentLaunchReadiness } from "../../src/lib/diagnosticsguides/contentLaunchReadiness.mjs";

import { buildWatchLearnInventory } from "./wl-operational.mjs";

async function evidenceHeads(db) {
  const result = await db.prepare(
    "SELECT (SELECT COALESCE(MAX(event_id),0) FROM dg_editorial_events) AS review_head, (SELECT COALESCE(MAX(event_id),0) FROM dg_editorial_quality_events) AS quality_head, (SELECT COALESCE(MAX(event_id),0) FROM dg_editorial_release_events) AS release_head, (SELECT COALESCE(MAX(event_id),0) FROM dg_multimedia_evidence_events) AS multimedia_head"
  ).first();
  if (!result || Object.values(result).length !== 4 ||
      !Object.values(result).every(value => Number.isSafeInteger(value) && value >= 0)) {
    throw new Error("Evidence heads unavailable");
  }
  return JSON.stringify(result);
}

// Administrative estimate only; never a public delivery decision.
export async function buildOperationalLaunchReadiness(db = null) {
  const reconciliation = buildContentReconciliation();
  const inventory = reconciliation.valid ? reconciliation.rows : null;
  let approved = null;
  let multimedia = null;
  if (db && reconciliation.valid) {
    try {
      const before = await evidenceHeads(db);
      const revision = await editorialRevision();
      const videoInventory = await buildWatchLearnInventory(db);
      if (videoInventory.currentRevision !== revision || !videoInventory.summary.evidenceAvailable) throw new Error("Multimedia evidence unavailable");
      const sources = new Map(buildEditorialInventory(true).map(row => [row.key, row]));
      const candidateIds = new Set();
      for (const mapping of contentRegister.resourceMappings) {
        const row = sources.get(mapping.sourceRecordKey);
        // Multimedia needs additional current clearance evidence. Articles and
        // other unsupported kinds need their own authoritative approval adapter.
        if (!row || row.kind === "Video" || !sourceEligible(row)) continue;
        const quality = await snapshot(db, row.key, revision);
        const event = await db.prepare("SELECT * FROM dg_editorial_release_events WHERE record_key=? ORDER BY event_id DESC LIMIT 1").bind(row.key).first();
        if (releaseState(row, quality, event, revision).authorized) candidateIds.add(mapping.resourceId);
      }
      if (before !== await evidenceHeads(db) || revision !== await editorialRevision()) {
        throw new Error("Evidence changed during calculation");
      }
      approved = candidateIds;
      multimedia = {
        total: videoInventory.summary.total,
        clearanceReady: videoInventory.summary.clearanceReady,
        accessibilityReady: videoInventory.summary.accessibilityReady,
        launchCreditHeld: true,
      };
    } catch {
      approved = null;
      multimedia = null;
    }
  }
  return { ...calculateContentLaunchReadiness(contentRegister, inventory, approved), multimedia };
}
