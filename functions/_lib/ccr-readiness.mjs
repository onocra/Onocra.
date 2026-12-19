import contentRegister from "../../src/data/diagnosticsguides/contentRegister.json";
import { buildContentReconciliation } from "./ccr-operational.mjs";
import { buildEditorialInventory, editorialRevision } from "../admin/diagnosticsguides.js";
import { snapshot } from "../admin/diagnosticsguides-quality.js";
import { releaseState, sourceEligible } from "../admin/diagnosticsguides-release.js";
import { calculateContentLaunchReadiness } from "../../src/lib/diagnosticsguides/contentLaunchReadiness.mjs";

// Administrative estimate only; never a public delivery decision.
export async function buildOperationalLaunchReadiness(db = null) {
  const reconciliation = buildContentReconciliation();
  const inventory = reconciliation.valid ? reconciliation.rows : null;
  let approved = null;
  if (db && reconciliation.valid) {
    try {
      const revision = await editorialRevision();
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
      approved = candidateIds;
    } catch {
      approved = null;
    }
  }
  return calculateContentLaunchReadiness(contentRegister, inventory, approved);
}
