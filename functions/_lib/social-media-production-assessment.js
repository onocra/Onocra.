import { inspectProductionEvidence } from './production-evidence.js';
import { sha256 } from './social-media-source-revision.js';

const origin = 'https://onocra.com';
const digest = /^[a-f0-9]{64}$/;
const systems = ['LFA', 'GALLERY', 'DG', 'FLAGSHIP'];
const gates = () => ({ productionVerified: false, contentVerified: false, inventoryCompletenessVerified: false, baselineAcceptanceAllowed: false, publicationEventAllowed: false, distributionAllowed: false, databaseWritesAllowed: false });

export function inspectDestination(record, language, observation = {}) {
  const reasons = [];
  const path = record.sourceSystem === 'LFA' ? record.sourcePath : record.sourceSystem === 'FLAGSHIP' ? record.sourcePaths?.[language] : null;
  const valid = typeof path === 'string' && /^\/(?!\/)[a-zA-Z0-9/_-]*\/$/.test(path) && !path.includes('//');
  const url = valid ? origin + path : null;
  if (!url) reasons.push('INDIVIDUAL_DESTINATION_UNCONFIRMED');
  if (record.sourceStatus !== 'verification-candidate') reasons.push('SOURCE_HELD');
  if (!['EN', 'DE'].includes(language) || !record.candidateLanguages?.includes(language)) reasons.push('LANGUAGE_NOT_AUTHORIZED');
  if (valid && (path.startsWith('/de/') !== (language === 'DE'))) reasons.push('ROUTE_LANGUAGE_MISMATCH');
  if (record.sourceSystem === 'FLAGSHIP') reasons.push('FLAGSHIP_EDITORIAL_HOLD');
  if (record.sourceSystem === 'GALLERY') reasons.push('MODEL_LEVEL_EVIDENCE_REQUIRED');
  if (record.sourceSystem === 'DG') reasons.push('DG_DESTINATION_REQUIRED');
  if (observation.status !== 200 || observation.finalUrl !== url || observation.redirected !== false) reasons.push('DIRECT_HTTP_SUCCESS_UNCONFIRMED');
  if (!url || !Array.isArray(observation.canonicals) || observation.canonicals.length !== 1 || observation.canonicals[0] !== url) reasons.push('CANONICAL_UNCONFIRMED');
  if (observation.htmlLanguage !== language?.toLowerCase() || observation.nativeLanguage !== true) reasons.push('LANGUAGE_CONTENT_UNCONFIRMED');
  if (observation.indexable !== true) reasons.push('INDEXABILITY_UNCONFIRMED');
  if (!digest.test(observation.buildContentSha256 ?? '') || observation.buildContentSha256 !== observation.deliveredContentSha256) reasons.push('CONTENT_DIGEST_UNCONFIRMED');
  return { url, language, observationConsistent: reasons.length === 0, reasons, verificationStatus: 'held', ...gates() };
}

export async function inspectInventory(sourceSystem, records, expectedIds) {
  if (!systems.includes(sourceSystem) || !Array.isArray(records) || !Array.isArray(expectedIds)) throw new Error('Invalid inventory scope');
  const ids = new Set();
  const expected = new Set(expectedIds);
  if (expected.size !== expectedIds.length || expectedIds.some(id => typeof id !== 'string' || !id.trim())) throw new Error('Invalid expected identities');
  const entries = records.map(record => {
    if (record?.sourceSystem !== sourceSystem || typeof record.sourceId !== 'string' || !record.sourceId.trim() || ids.has(record.sourceId)) throw new Error('Invalid or duplicate source identity');
    ids.add(record.sourceId);
    return { sourceId: record.sourceId, sourceStatus: record.sourceStatus ?? null, sourceKind: record.sourceKind ?? null, sourcePath: record.sourcePath ?? null, sourceFile: record.sourceFile ?? null, modelId: record.modelId ?? null, domain: record.domain ?? null, title: record.title ?? null, name: record.name ?? null, brand: record.brand ?? null };
  }).sort((a,b) => a.sourceId < b.sourceId ? -1 : a.sourceId > b.sourceId ? 1 : 0);
  const missing = [...expected].filter(id => !ids.has(id)).sort();
  const unexpected = [...ids].filter(id => !expected.has(id)).sort();
  return { sourceSystem, count: entries.length, inventorySha256: await sha256({ sourceSystem, entries }), missing, unexpected, suppliedInventoryMatches: expected.size > 0 && !missing.length && !unexpected.length, verificationStatus: 'held', ...gates() };
}

export async function assessProduction({ deployment, expectedCommitSha, expectedProject, manifest, record, language, observation, records, expectedIds }) {
  const provider = inspectProductionEvidence(deployment, expectedCommitSha);
  const reasons = [];
  const host = typeof expectedProject === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(expectedProject) ? expectedProject + '.pages.dev' : null;
  let actualHost = '';
  try { actualHost = new URL(deployment.deploymentUrl).hostname; } catch { /* held */ }
  if (!host || !(actualHost === host || actualHost.endsWith('.' + host))) reasons.push('PROJECT_SCOPE_UNCONFIRMED');
  if (manifest?.commitSha !== expectedCommitSha || manifest?.manifestSha256 !== deployment.manifestSha256 || !digest.test(manifest?.manifestSha256 ?? '')) reasons.push('MANIFEST_BINDING_UNCONFIRMED');
  const destination = inspectDestination(record, language, observation);
  const inventory = await inspectInventory(record.sourceSystem, records, expectedIds);
  return { policyVersion: 'SMD-05C-ASSESSMENT-V1.0', provider, destination, inventory, reasons, verificationStatus: provider.verificationStatus === 'rejected' ? 'rejected' : 'held', ...gates() };
}
