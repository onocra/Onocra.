import { sha256 } from './social-media-source-revision.js';
import { reconcileBaseline } from './social-media-baseline.js';

export const EVENT_POLICY = 'SMD-05DE-V1.0';
const held = () => ({ state: 'draft-held', productionVerified: false, publicationEventAllowed: false, distributionAllowed: false, databaseWritesAllowed: false });
const digest = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);

// Scenario planning only: caller-supplied completeness is not trusted.
export async function planEvents({ sourceSystem, previous = [], current = [], baselineEstablished = false, complete = false, existingEventIds = [] } = {}) {
  if (!Array.isArray(existingEventIds) || existingEventIds.some(id => !digest(id))) throw new Error('Invalid event history');
  const reconciliation = reconcileBaseline({ sourceSystem, previous, current, baselineEstablished, complete });
  const seen = new Set(existingEventIds);
  const candidates = [];
  const blocks = [];
  let duplicates = 0;
  for (const row of reconciliation.records) {
    if (row.sourceId.length > 512 || /[\u0000-\u001f\u007f]/.test(row.sourceId)) throw new Error('Invalid event source identity');
    if (['withdrawn', 'excluded', 'source-held', 'missing-source', 'absence-unconfirmed', 'authorization-recheck', 'material-evidence-missing', 'scan-incomplete'].includes(row.classification)) {
      blocks.push({ identity: row.identity, reason: row.classification, ...held() });
      continue;
    }
    if (!baselineEstablished || !complete || !['new-source-candidate', 'revision-candidate', 'eligibility-change'].includes(row.classification)) continue;
    // Gallery revisions may be routine specification corrections, not promotions.
    if (sourceSystem === 'GALLERY' && row.classification !== 'new-source-candidate') continue;
    if (sourceSystem !== 'GALLERY' && !digest(row.currentMaterialFingerprint)) continue;
    const kind = row.classification === 'revision-candidate' ? 'material-revision' : 'new-publication';
    const fingerprint = sourceSystem === 'GALLERY' ? row.currentMetadataFingerprint : row.currentMaterialFingerprint;
    const eventId = await sha256({ policy: EVENT_POLICY, identity: row.identity, kind, fingerprint });
    if (seen.has(eventId)) { duplicates++; continue; }
    seen.add(eventId);
    candidates.push({ eventId, sourceSystem, sourceId: row.sourceId, language: row.language ?? 'UND', kind, fingerprint, classification: row.classification, ...held() });
  }
  return { policyVersion: EVENT_POLICY, reconciliation, candidates, blocks, duplicates, completenessVerified: false, baselineAcceptanceAllowed: false, ...held() };
}
