import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { inspectSocialMedia, PLATFORMS } from "../../functions/_lib/social-media-readiness.js";
import { onRequest } from "../../functions/admin/social-media.js";
import { ADMIN_SECTIONS } from "../../functions/_lib/admin-navigation.js";
import { ORPMS_MODULES } from "../../functions/_lib/orpms-modules.js";

const sql = readFileSync(new URL("../../scripts/sql/social-media-v1.sql", import.meta.url), "utf8");
function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;");
  db.exec(sql);
  return db;
}
const readAdapter = db => ({
  prepare(statement) {
    assert.match(statement, /^(SELECT|PRAGMA table_info)/);
    return { all: async () => ({ results: db.prepare(statement).all() }) };
  },
});
const auth = {
  REVIEW_ADMIN_PASSWORD: "synthetic-test-password-123456789",
  REVIEW_DB: {
    prepare(statement) {
      assert.match(statement, /^SELECT csrf, expires_at FROM review_admin_sessions/);
      return { bind: () => ({ first: async () => ({ csrf: "a".repeat(64) }) }) };
    },
  },
};
function req(method = "GET", url = "https://onocra.com/admin/social-media", cookie = true) {
  return new Request(url, { method, headers: cookie ? { Cookie: "__Host-onocra-review-admin=" + "b".repeat(64) } : {} });
}

test("schema seed idempotent, exact four accounts and three held phases", () => {
  const db = fixture();
  db.exec(sql);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sm_account").get().n, 4);
  assert.deepEqual(db.prepare("SELECT platform FROM sm_account ORDER BY platform").all().map(r=>r.platform), [...PLATFORMS].sort());
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sm_phase WHERE state='held'").get().n, 3);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sm_control").get().n, 6);
  db.close();
});
test("schema disallows activation, expansion, capability claims and spend", () => {
  const db = fixture();
  for (const statement of [
    "UPDATE sm_account SET state='verified'",
    "UPDATE sm_account SET publish_mode='api'",
    "UPDATE sm_account SET capability_verified=1",
    "INSERT INTO sm_account(account_id,platform,phase) VALUES('SMD-AR-tiktok','tiktok',3)",
    "UPDATE sm_phase SET state='active'",
    "UPDATE sm_control SET value=1 WHERE key='paid_enabled'",
    "UPDATE sm_control SET value=0 WHERE key='suspended'",
  ]) assert.throws(()=>db.exec(statement));
  db.close();
});
test("valid dedicated schema remains held and passes readiness", async () => {
  const db = fixture();
  assert.equal((await inspectSocialMedia({SOCIAL_MEDIA_DB:readAdapter(db)})).ready,true);
  db.close();
});
test("absent/empty/wrong binding remains held", async () => {
  assert.equal((await inspectSocialMedia({})).binding,"missing");
  const db = new DatabaseSync(":memory:");
  assert.equal((await inspectSocialMedia({SOCIAL_MEDIA_DB:readAdapter(db)})).ready,false);
  db.close();
  const shared = fixture();
  shared.exec("CREATE TABLE review_admin_sessions(token_hash TEXT)");
  assert.equal((await inspectSocialMedia({SOCIAL_MEDIA_DB:readAdapter(shared)})).binding,"shared");
  shared.close();
});
test("missing account or controls fail readiness without repairs", async () => {
  const db = fixture();
  db.exec("DELETE FROM sm_account WHERE platform='youtube'");
  assert.equal((await inspectSocialMedia({SOCIAL_MEDIA_DB:readAdapter(db)})).accountsReady,false);
  db.exec("DELETE FROM sm_control WHERE key='paid_enabled'");
  const state = await inspectSocialMedia({SOCIAL_MEDIA_DB:readAdapter(db)});
  assert.equal(state.controlsHeld,false);
  assert.equal(state.ready,false);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sm_account").get().n,3);
  db.close();
});
test("unexpected env flags fail readiness even with correct database", async () => {
  const db = fixture();
  for (const flag of ["SMD_WRITES_ENABLED","SMD_INGEST_ENABLED","SMD_ORGANIC_ENABLED","SMD_PAID_ENABLED","SMD_METRICS_ENABLED"]) {
    assert.equal((await inspectSocialMedia({SOCIAL_MEDIA_DB:readAdapter(db),[flag]:"true"})).ready,false);
  }
  assert.equal((await inspectSocialMedia({SOCIAL_MEDIA_DB:readAdapter(db),SMD_SUSPENDED:"false"})).ready,false);
  db.close();
});
test("route authentication, origin and method boundaries", async () => {
  assert.equal((await onRequest({request:req("GET",undefined,false),env:auth})).status,303);
  assert.equal((await onRequest({request:req("GET","https://evil.example/admin/social-media"),env:auth})).status,404);
  const post = await onRequest({request:req("POST"),env:auth});
  assert.equal(post.status,405);
  assert.equal(post.headers.get("Allow"),"GET, HEAD");
});
test("private route setup pending and no-store/noindex", async () => {
  const r = await onRequest({request:req(),env:auth});
  assert.equal(r.status,503);
  assert.match(r.headers.get("Cache-Control"),/no-store/);
  assert.match(r.headers.get("X-Robots-Tag"),/noindex/);
  assert.match(await r.text(),/Dedicated database binding pending/);
});
test("authenticated ready route shows held state; HEAD empty", async () => {
  const db = fixture();
  const env = {...auth,SOCIAL_MEDIA_DB:readAdapter(db)};
  const r = await onRequest({request:req(),env});
  assert.equal(r.status,200);
  const body = await r.text();
  assert.match(body,/Foundation checks passed — activation remains held/);
  for (const label of ["Facebook Page","Instagram","YouTube","Pinterest"]) assert.ok(body.includes(label));
  const head = await onRequest({request:req("HEAD"),env});
  assert.equal(head.status,200);
  assert.equal(await head.text(),"");
  db.close();
});
test("database exception does not leak contents", async () => {
  const env = {...auth,SOCIAL_MEDIA_DB:{prepare(){throw new Error("private synthetic secret");}}};
  const r = await onRequest({request:req(),env});
  const body = await r.text();
  assert.equal(r.status,503);
  assert.ok(!body.includes("private synthetic secret"));
  assert.match(body,/Database inspection failed/);
});
test("Commercial module navigation resolves to private route without removing other modules", () => {
  const module = ORPMS_MODULES.find(m=>m.id==="commercial");
  assert.equal(module.state,"active");
  assert.ok(module.sections.includes("social-media"));
  assert.equal(ADMIN_SECTIONS.find(s=>s.id==="social-media").href,"/admin/social-media");
  for (const id of ["reviews","notifications","analytics","dg","articles","gallery-control","readiness"]) assert.ok(ADMIN_SECTIONS.some(s=>s.id===id));
});
