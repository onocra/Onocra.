import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectDestination, inspectInventory, assessProduction } from '../../functions/_lib/social-media-production-assessment.js';
const record = { sourceSystem: 'LFA', sourceId: 'LFA-001', sourceStatus: 'verification-candidate', sourcePath: '/phones/articles/example/', candidateLanguages: ['EN'] };
const url = 'https://onocra.com' + record.sourcePath;
const hash = 'a'.repeat(64);
const observation = { status: 200, finalUrl: url, redirected: false, canonicals: [url], htmlLanguage: 'en', nativeLanguage: true, indexable: true, buildContentSha256: hash, deliveredContentSha256: hash };
test('Consistent observations remain held', () => { const result = inspectDestination(record, 'EN', observation); assert.equal(result.observationConsistent, true); assert.equal(result.productionVerified, false); });
for (const [key,value] of Object.entries({ status: 404, finalUrl: 'https://example.com/', redirected: true, canonicals: [url,url], htmlLanguage: 'de', nativeLanguage: false, indexable: false, deliveredContentSha256: 'b'.repeat(64) })) {
  test('Rejects inconsistent observation: ' + key, () => assert.equal(inspectDestination(record, 'EN', {...observation,[key]:value}).observationConsistent,false));
}
for (const path of ['//example.com/', '/phones/../admin/', '/phones/?q=x', '/phones/#anchor']) test('Invalid destination ' + path, () => assert.equal(inspectDestination({...record,sourcePath:path},'EN',observation).url,null));
test('German summary remains held', () => assert.equal(inspectDestination(record,'DE',observation).observationConsistent,false));
for (const sourceSystem of ['DG','GALLERY','FLAGSHIP']) test(sourceSystem+' destination held', () => assert.equal(inspectDestination({...record,sourceSystem},'EN',observation).observationConsistent,false));
test('Inventory matching does not verify completeness', async () => { const result=await inspectInventory('LFA',[record],[record.sourceId]); assert.equal(result.suppliedInventoryMatches,true); assert.equal(result.inventoryCompletenessVerified,false); });
test('Inventory reports missing identities', async () => assert.deepEqual((await inspectInventory('LFA',[record],['LFA-002'])).missing,['LFA-002']));
test('Duplicate inventory rejected', async () => assert.rejects(inspectInventory('LFA',[record,record],[record.sourceId])));
test('Empty inventory cannot match', async () => assert.equal((await inspectInventory('LFA',[],[])).suppliedInventoryMatches,false));
test('Inventory digest stable', async () => { const second={...record,sourceId:'LFA-002'}; assert.equal((await inspectInventory('LFA',[record,second],[])).inventorySha256,(await inspectInventory('LFA',[second,record],[])).inventorySha256); });
test('Combined assessment cannot activate gates', async () => { const commit='a'.repeat(40); const result=await assessProduction({deployment:{deploymentId:'test',commitSha:commit,branch:'main',environment:'production',productionOrigin:'https://onocra.com',deploymentUrl:'https://test.other.pages.dev/',buildStatus:'success',deploymentStatus:'success',deployedAt:'2026-12-26T00:00:00Z',observedAt:'2026-12-26T01:00:00Z',manifestSha256:hash},expectedCommitSha:commit,expectedProject:'onocra',manifest:{commitSha:commit,manifestSha256:hash},record,language:'EN',observation,records:[record],expectedIds:[record.sourceId]}); assert.ok(result.reasons.includes('PROJECT_SCOPE_UNCONFIRMED')); for(const key of ['productionVerified','contentVerified','inventoryCompletenessVerified','baselineAcceptanceAllowed','publicationEventAllowed','distributionAllowed','databaseWritesAllowed']) assert.equal(result[key],false); });
