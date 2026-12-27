import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { inspectApprovalEvidence } from "../functions/_lib/ccr-approval-evidence.mjs";
import { GATES, POLICY } from "../functions/admin/diagnosticsguides-quality.js";
import { RELEASE_POLICY } from "../functions/admin/diagnosticsguides-release.js";

const revision = "a".repeat(64);
const key = "library:Resource:fixture";
const source = () => ({
  key, kind: "Resource", en: "Help", de: "Hilfe",
  record: { publicationAllowed: true, status: "approved-for-publication",
    releaseAccess: "free", releaseAudience: "general-guidance",
    releaseMarkets: ["US", "UK", "DE"], releaseLanguages: ["en", "de"] }
});
const migration = name => readFileSync(new URL("./sql/" + name, import.meta.url), "utf8");

function scenario(fn) {
  return async () => {
    const db = new DatabaseSync(":memory:");
    try {
      db.exec("PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON;");
      for (const name of ["dg-editorial-audit-v1.sql", "dg-editorial-quality-v1.sql",
        "dg-editorial-release-v1.sql", "ccr-master-v1.sql", "ccr-classification-v1.sql",
        "ccr-approval-evidence-v1.sql"]) db.exec(migration(name));
      db.prepare("INSERT INTO ccr_content(content_id,inventory_id,source_key,kind) VALUES(1,'I-1',?,'Resource')").run(key);
      const version = (n=1, rev=revision, en="Help", de="Hilfe") => db.prepare(
        "INSERT INTO ccr_content_versions(content_id,revision,title_en,title_de,source_revision,source_locator) VALUES(1,?,?,?,?, 'fixture.json')"
      ).run(n,en,de,rev);
      version();
      const adapter = {
        prepare(sql) {
          const stmt = db.prepare(sql);
          return {bind: (...args) => ({
            first: async () => stmt.get(...args) ?? null,
            all: async () => ({results: stmt.all(...args)}),
          })};
        }
      };
      let rows = [source()];
      let current = revision;
      const authority = {
        buildEditorialInventory: () => rows,
        editorialRevision: async () => current,
      };
      const inspect = (id=1) => inspectApprovalEvidence(adapter,id,authority);
      const review = (decision="review-completed", rev=revision, k=key) => Number(db.prepare(
        "INSERT INTO dg_editorial_events(record_key,source_revision,decision,note,actor,created_at) VALUES(?,?,?,'fixture','shared-onocra-admin',1)"
      ).run(k,rev,decision).lastInsertRowid);
      const quality = (gate, decision="pass", rev=revision, r=1, k=key) => Number(db.prepare(
        "INSERT INTO dg_editorial_quality_events(record_key,source_revision,policy_version,gate,decision,note,review_event_id,actor,created_at) VALUES(?,?,?,?,?,'fixture',?,'shared-onocra-admin',1)"
      ).run(k,rev,POLICY,gate,decision,r).lastInsertRowid);
      const accepted = () => {
        const r=review();
        for(const gate of Object.keys(GATES)) quality(gate,"pass",revision,r);
        return {r,q:quality("acceptance","pass",revision,r)};
      };
      const release = (decision,r,q,rev=revision,k=key) => db.prepare(
        "INSERT INTO dg_editorial_release_events(record_key,source_revision,policy_version,decision,review_event_id,quality_event_id,note,actor,created_at) VALUES(?,?,?,?,?,?,'fixture','shared-onocra-admin',1)"
      ).run(k,rev,RELEASE_POLICY,decision,r,q);
      await fn({db,adapter,authority,inspect,review,quality,accepted,release,version,
        setRows:value=>{rows=value;}, setRevision:value=>{current=value;}});
      assert.equal(db.prepare("SELECT count(*) AS n FROM ccr_approved_register").get().n,0);
      assert.equal(db.prepare("SELECT permanent_ccr_id FROM ccr_content WHERE content_id=1").get().permanent_ccr_id,null);
    } finally { db.close(); }
  };
}
function noAuthority(result) {
  assert.equal(result.admissionAllowed,false);
  assert.equal(result.publicationAuthorized,false);
  assert.equal(result.launchCredit,false);
}
test("no evidence is not approval",scenario(async({inspect})=>{
  const r=await inspect(); assert.equal(r.qualityAccepted,false);
  assert.equal(r.existingReleaseAuthorized,false); noAuthority(r);
}));
test("all eight gates and acceptance resolve source quality only",scenario(async({accepted,inspect})=>{
  accepted(); const r=await inspect(); assert.equal(r.qualityAccepted,true);
  assert.equal(r.existingReleaseAuthorized,false); noAuthority(r);
}));
test("separate current release is recognized but delivery held",scenario(async({accepted,release,inspect})=>{
  const {r,q}=accepted();release("authorize",r,q);
  const v=await inspect(); assert.equal(v.existingReleaseAuthorized,true); noAuthority(v);
}));
test("missing quality gate prevents acceptance",scenario(async({review,quality,inspect})=>{
  review(); for(const g of Object.keys(GATES).slice(1)) quality(g);
  quality("acceptance"); assert.equal((await inspect()).qualityAccepted,false);
}));
test("new failed quality check invalidates prior acceptance",scenario(async({accepted,quality,inspect})=>{
  accepted(); quality("accuracy","changes-required"); assert.equal((await inspect()).qualityAccepted,false);
}));
test("new editorial review invalidates acceptance pointer",scenario(async({accepted,review,inspect})=>{
  accepted();review();assert.equal((await inspect()).qualityAccepted,false);
}));
test("withdrawal supersedes old release",scenario(async({accepted,release,inspect})=>{
  const {r,q}=accepted(); release("authorize",r,q);release("withdraw",r,q);
  assert.equal((await inspect()).existingReleaseAuthorized,false);
}));
test("suspension supersedes old release",scenario(async({accepted,release,inspect})=>{
  const {r,q}=accepted(); release("authorize",r,q);release("suspend",r,q);
  assert.equal((await inspect()).existingReleaseAuthorized,false);
}));
test("incorrect release acceptance pointer rejected",scenario(async({accepted,release,inspect})=>{
  const {r,q}=accepted(); release("authorize",r,q-1);
  assert.equal((await inspect()).existingReleaseAuthorized,false);
}));
test("current authoritative revision change holds old source",scenario(async({accepted,setRevision,inspect})=>{
  accepted();setRevision("b".repeat(64)); assert.equal((await inspect()).reason,"source-revision-stale");
}));
test("new CCR revision with changed title held",scenario(async({accepted,version,inspect})=>{
  accepted();version(2,revision,"Changed"); assert.equal((await inspect()).reason,"source-title-mismatch");
}));
test("missing source identity held",scenario(async({setRows,inspect})=>{
  setRows([]);assert.equal((await inspect()).reason,"source-identity-unverified");
}));
test("duplicate source identity held",scenario(async({setRows,inspect})=>{
  setRows([source(),source()]);assert.equal((await inspect()).reason,"source-identity-unverified");
}));
test("unsupported content kind held",scenario(async({db,inspect})=>{
  db.exec("INSERT INTO ccr_content(content_id,inventory_id,source_key,kind) VALUES(2,'I-2','video:Video:1','Video')");
  db.prepare("INSERT INTO ccr_content_versions(content_id,revision,title_en,source_revision,source_locator) VALUES(2,1,'Video',?,'fixture')").run(revision);
  assert.equal((await inspect(2)).reason,"specialist-adapter-required");
}));
test("records are reference only",scenario(async({db,accepted,inspect})=>{
  accepted();db.exec("UPDATE ccr_content SET destination='records' WHERE content_id=1");
  assert.equal((await inspect()).reason,"reference-only");
}));
test("source status prevents release even with accepted checks",scenario(async({accepted,release,setRows,inspect})=>{
  const {r,q}=accepted();release("authorize",r,q);
  const row=source();row.record.publicationAllowed=false;setRows([row]);
  assert.equal((await inspect()).existingReleaseAuthorized,false);
}));
test("evidence from another key cannot satisfy this source",scenario(async({review,quality,inspect})=>{
  const other="library:Resource:other";
  const r=review("review-completed",revision,other);
  for(const g of [...Object.keys(GATES),"acceptance"]) quality(g,"pass",revision,r,other);
  assert.equal((await inspect()).qualityAccepted,false);
}));
test("concurrent evidence change fails closed",scenario(async({authority,accepted,inspect,quality})=>{
  accepted(); const original=authority.buildEditorialInventory;
  authority.buildEditorialInventory=(...args)=>{ quality("accuracy","changes-required");return original(...args); };
  assert.equal((await inspect()).reason,"evidence-changed");
}));
test("missing schema fails closed",scenario(async({db,inspect})=>{
  db.exec("DROP VIEW ccr_approval_evidence_heads");
  assert.equal((await inspect()).reason,"evidence-unavailable");
}));
test("unknown or invalid identity held",scenario(async({inspect})=>{
  assert.equal((await inspect(99)).reason,"unknown-content");
  assert.equal((await inspect("1")).reason,"invalid-content-id");
}));
test("even accepted source cannot admit or allocate directly",scenario(async({db,accepted,release,inspect})=>{
  const {r,q}=accepted();release("authorize",r,q);noAuthority(await inspect());
  assert.throws(()=>db.exec("UPDATE ccr_content SET destination='ccr', permanent_ccr_id='CCR-000001' WHERE content_id=1"));
  assert.throws(()=>db.exec("UPDATE ccr_content SET permanent_ccr_id='CCR-000001' WHERE content_id=1"));
}));
