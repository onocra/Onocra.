import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const origin = 'https://onocra.com';
const hash = value => createHash('sha256').update(value).digest('hex');
const sha = /^[a-f0-9]{64}$/;
export function validateManifest(m) {
  if (m?.policyVersion !== 'ONOCRA-BUILD-EVIDENCE-V1.0' || !/^[a-f0-9]{40}$/.test(m.commitSha) || typeof m.workingTreeClean !== 'boolean' || !Array.isArray(m.pages) || !m.pages.length || m.pageCount !== m.pages.length) throw new Error('Invalid manifest');
  const routes = new Set();
  for (const p of m.pages) {
    if (!/^\/(?!\/)[a-zA-Z0-9/_-]*\/$/.test(p.route) && p.route !== '/' && !/^\/[a-zA-Z0-9/_-]+\.html$/.test(p.route)) throw new Error('Invalid manifest route');
    if (p.route.includes('//') || routes.has(p.route) || !sha.test(p.contentSha256) || !Number.isSafeInteger(p.byteLength) || p.byteLength < 0 || p.routeLanguage !== (p.route.startsWith('/de/') ? 'DE' : 'EN')) throw new Error('Invalid manifest page');
    routes.add(p.route);
  }
  const counts = { EN: m.pages.filter(p => p.routeLanguage === 'EN').length, DE: m.pages.filter(p => p.routeLanguage === 'DE').length };
  if (m.languageCounts?.EN !== counts.EN || m.languageCounts?.DE !== counts.DE) throw new Error('Invalid language counts');
  const payload = { policyVersion: m.policyVersion, commitSha: m.commitSha, workingTreeClean: m.workingTreeClean, pageCount: m.pageCount, languageCounts: m.languageCounts, pages: m.pages };
  if (hash(JSON.stringify(payload)) !== m.manifestSha256) throw new Error('Manifest digest mismatch');
  return true;
}
export async function collectProvider({ account, token, fetcher = fetch }) {
  if (!/^[a-f0-9]{32}$/i.test(account ?? '') || !token) throw new Error('Cloudflare credentials unavailable');
  const response = await fetcher(`https://api.cloudflare.com/client/v4/accounts/${account}/pages/projects/onocra`, { headers: { Authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Cloudflare HTTP ${response.status}`);
  const data = await response.json();
  const project = data.result;
  if (data.success !== true || project?.name !== 'onocra' || project.production_branch !== 'main' || !project.domains?.includes('onocra.com')) throw new Error('Cloudflare project mismatch');
  const d = project.canonical_deployment;
  if (!d || d.environment !== 'production' || d.deployment_trigger?.metadata?.branch !== 'main') throw new Error('Canonical production deployment unavailable');
  return { deploymentId: d.id ?? null, commitSha: d.deployment_trigger.metadata.commit_hash ?? null, branch: 'main', environment: d.environment, deploymentUrl: d.url ?? null, deploymentStatus: d.latest_stage?.status ?? null, observedAt: new Date().toISOString(), providerResponseReceived: true, activeDeploymentVerified: false };
}
export async function collectPage(manifest, route, fetcher = fetch) {
  validateManifest(manifest);
  const page = manifest.pages.find(p => p.route === route);
  if (!page || !/^\/phones\/articles\/[a-zA-Z0-9_-]+\/$/.test(route)) throw new Error('Route outside initial article collection scope');
  const url = origin + route;
  const r = await fetcher(url, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
  const type = r.headers.get('content-type') ?? '';
  const bytes = r.status === 200 && /^text\/html\b/i.test(type) ? Buffer.from(await r.arrayBuffer()) : null;
  const delivered = bytes ? hash(bytes) : null;
  return { url, status: r.status, finalUrl: r.url || null, redirected: r.redirected, contentType: type, buildContentSha256: page.contentSha256, deliveredContentSha256: delivered, byteMatch: delivered === page.contentSha256, robotsHeader: r.headers.get('x-robots-tag'), nativeLanguage: false, indexable: false, observedAt: new Date().toISOString() };
}
export async function collect({ manifest, route, account, token, fetcher = fetch }) {
  validateManifest(manifest);
  const provider = await collectProvider({ account, token, fetcher });
  const page = await collectPage(manifest, route, fetcher);
  return { policyVersion: 'SMD-05C-COLLECTION-V1.0', manifestSha256: manifest.manifestSha256, provider, page, commitMatches: provider.commitSha === manifest.commitSha, verificationStatus: 'held', productionVerified: false, contentVerified: false, inventoryCompletenessVerified: false, baselineAcceptanceAllowed: false, publicationEventAllowed: false, distributionAllowed: false, databaseWritesAllowed: false };
}
async function main() {
  const [manifestPath, route, output] = process.argv.slice(2);
  if (!manifestPath || !route || !output) throw new Error('Usage: node script manifest route output');
  // Explicitly restrict output to the operating system temporary directory.
  const { tmpdir } = await import('node:os');
  const { dirname } = await import('node:path');
  const { realpath } = await import('node:fs/promises');
  if (await realpath(dirname(resolve(output))) !== await realpath(tmpdir())) throw new Error('Output must be in temporary directory');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const result = await collect({ manifest, route, account: process.env.ONOCRA_CF_ACCOUNT_ID, token: process.env.ONOCRA_CF_READ_TOKEN });
  await writeFile(output, JSON.stringify(result, null, 2), { flag: 'wx' });
  process.stdout.write('Evidence collected: HELD\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch(() => { process.stderr.write('Evidence collection failed; verify configuration and inputs.\n'); process.exitCode = 1; });
