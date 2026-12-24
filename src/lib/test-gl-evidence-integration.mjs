import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const require = createRequire(import.meta.url);
const {inspectGlEvidence} = require(resolve(process.argv[2], 'lib/glEvidenceIntegration.js'));
const ctx = {primaryId:'synthetic-a',alternativeId:'synthetic-b',primaryVariant:'a',alternativeVariant:'b',region:'US',today:'2026-12-24',track:'new'};
for (const [register,mode] of [[null,'internal-pilot'],[{},'internal-pilot'],[{},'public']]) {
 const result = inspectGlEvidence(ctx,register,mode);
 assert.equal(result.slots.length,24);
 assert.equal(new Set(result.slots.map(s=>s.criterion)).size,24);
 assert.ok(result.slots.every(s=>s.evidenceStatus==='held' && s.earned===null && s.signed===null));
 assert.equal(result.overall,null);
 assert.equal(result.publicRelease,false);
 assert.equal(result.scoringAuthorized,false);
}
console.log('PASS: missing and invalid registers held; public mode held; 24 unique slots; no overall score');
