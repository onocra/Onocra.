import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { makeEventMonitorHandler, readEventMonitor } from "../../functions/_lib/social-media-event-monitor.js";

const sqlNames=["social-media-v1","social-media-planning-v1","social-media-baseline-v1","social-media-events-v1","social-media-event-controls-v1"];
const schemas=sqlNames.map(name=>readFileSync(new URL("../../scripts/sql/"+name+".sql",import.meta.url),"utf8"));
const timestamp="2026-12-26T00:00:00Z";
const digest=c=>c.repeat(64);
function setup(t) {
  const db=new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec("PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=OFF;");
  for(const sql of schemas) db.exec(sql);
  return db;
}
function revision(db,id="R1",fingerprint=digest("a"),source="LFA-001",status="verification-candidate",language="EN") {
  const scan="S-"+id;
  db.prepare("INSERT INTO sm_source_scan(scan_id,source_system,observed_at,inventory_sha256,record_count) VALUES(?,?,?,?,1)").run(scan,"LFA",timestamp,digest("f"));
  db.prepare("INSERT INTO sm_source_revision(revision_id,scan_id,source_system,source_id,language,metadata_sha256,material_sha256,source_status) VALUES(?,?,?,?,?,?,?,?)").run(id,scan,"LFA",source,language,digest("e"),fingerprint,status);
}
function event(db,{id=digest("1"),rev="R1",fingerprint=digest("a"),source="LFA-001",kind="new-publication",language="EN",replace=false,publication=0}={}) {
  db.prepare("INSERT "+(replace?"OR REPLACE ":"")+"INTO sm_publication_event(event_id,revision_id,source_system,source_id,language,kind,fingerprint,publication_allowed) VALUES(?,?,?,?,?,?,?,?)").run(id,rev,"LFA",source,language,kind,fingerprint,publication);
}
function hold(db,reason="withdrawn",replace=false) {
  db.prepare("INSERT "+(replace?"OR REPLACE ":"")+"INTO sm_event_hold(source_system,source_id,language,scan_id,reason,observed_at) VALUES(?,?,?,?,?,?)").run("LFA","LFA-001","EN","S-R1",reason,timestamp);
}
function adapter(db) {
  return {prepare(sql){assert.match(sql,/^SELECT /);const stmt=db.prepare(sql);return {first:async()=>stmt.get(),all:async()=>({results:stmt.all()})};}};
}
test("Control migration can be applied twice without activating controls",t=>{const db=setup(t);db.exec(schemas.at(-1));const controls=db.prepare("SELECT key,value FROM sm_control").all();assert.equal(controls.length,6);for(const row of controls)assert.equal(row.value,row.key==="suspended"?1:0);});
test("Valid event remains draft-held",t=>{const db=setup(t);revision(db);event(db);assert.equal(db.prepare("SELECT effective_state FROM sm_event_monitor").get().effective_state,"draft-held");});
test("Event cannot use a mismatched revision",t=>{const db=setup(t);revision(db);assert.throws(()=>event(db,{source:"LFA-999"}));});
test("Event cannot use a held revision",t=>{const db=setup(t);revision(db,"R1",digest("a"),"LFA-001","held");assert.throws(()=>event(db));});
test("Event cannot claim publication activation",t=>{const db=setup(t);revision(db);assert.throws(()=>event(db,{publication:1}));});
test("Initial event cannot be repeated using a changed digest",t=>{const db=setup(t);revision(db);event(db);revision(db,"R2",digest("b"));assert.throws(()=>event(db,{id:digest("2"),rev:"R2",fingerprint:digest("b")}),/duplicate event/);});
test("Changed material revision can be recorded as held",t=>{const db=setup(t);revision(db);event(db);revision(db,"R2",digest("b"));event(db,{id:digest("2"),rev:"R2",fingerprint:digest("b"),kind:"material-revision"});assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sm_publication_event").get().n,2);});
test("Repeated material fingerprint across event types is prevented",t=>{const db=setup(t);revision(db);event(db);assert.throws(()=>event(db,{id:digest("2"),kind:"material-revision"}),/duplicate event/);});
test("INSERT OR REPLACE cannot overwrite an event",t=>{const db=setup(t);revision(db);event(db);assert.throws(()=>event(db,{replace:true}),/duplicate event/);});
test("Event history cannot be edited or deleted",t=>{const db=setup(t);revision(db);event(db);assert.throws(()=>db.exec("UPDATE sm_publication_event SET state='draft-held'"));assert.throws(()=>db.exec("DELETE FROM sm_publication_event"));});
test("Withdrawal blocks prior event without changing its history",t=>{const db=setup(t);revision(db);event(db);hold(db);assert.equal(db.prepare("SELECT effective_state FROM sm_event_monitor").get().effective_state,"blocked");assert.equal(db.prepare("SELECT state FROM sm_publication_event").get().state,"draft-held");});
test("Suspension blocks future event insertion",t=>{const db=setup(t);revision(db);hold(db,"suspended");assert.throws(()=>event(db),/source blocked/);});
test("Hold cannot be overwritten or deleted",t=>{const db=setup(t);revision(db);hold(db);assert.throws(()=>hold(db,"suspended",true),/existing event hold/);assert.throws(()=>db.exec("UPDATE sm_event_hold SET reason='suspended'"));assert.throws(()=>db.exec("DELETE FROM sm_event_hold"));});
test("Hold requires a valid source scan",t=>{const db=setup(t);assert.throws(()=>hold(db));});
test("Monitor counts all draft events and recorded holds",async t=>{const db=setup(t);revision(db);event(db);hold(db);const report=await readEventMonitor(adapter(db));assert.equal(report.total,1);assert.equal(report.held,0);assert.equal(report.blocked,1);assert.equal(report.holds,1);});
const url="https://onocra.com/admin/social-media-events";
const auth=async()=>({csrf:digest("a")});
const ready=async()=>({ready:true,binding:"present"});
function handler(overrides={}) {return makeEventMonitorHandler({origin:"https://onocra.com",sessionFor:auth,inspectReadiness:ready,...overrides});}
function req(method="GET",target=url){return new Request(target,{method});}
test("Unauthenticated request is redirected before DB inspection",async()=>{const h=handler({sessionFor:async()=>null,inspectReadiness:async()=>{assert.fail("must not inspect");}});const r=await h({request:req(),env:{}});assert.equal(r.status,303);});
test("Wrong origin and mutation methods are rejected",async()=>{const h=handler();assert.equal((await h({request:req("GET","https://other.example/admin/social-media-events"),env:{}})).status,404);assert.equal((await h({request:req("POST"),env:{}})).status,405);});
test("Missing or shared database displays unavailable without accessing it",async()=>{for(const binding of ["missing","shared"]){const h=handler({inspectReadiness:async()=>({ready:false,binding})});const r=await h({request:req(),env:{SOCIAL_MEDIA_DB:{prepare(){assert.fail("must not query");}}}});assert.equal(r.status,503);assert.match(await r.text(),/No register counts are assumed/);}});
test("Authenticated monitor is private and HEAD carries no body",async t=>{const db=setup(t);const h=handler();const env={SOCIAL_MEDIA_DB:adapter(db)};const r=await h({request:req(),env});assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/no-store/);assert.match(r.headers.get("x-robots-tag"),/noindex/);assert.match(await r.text(),/No draft events recorded/);const head=await h({request:req("HEAD"),env});assert.equal(await head.text(),"");});
test("Database errors do not leak details",async()=>{const r=await handler()({request:req(),env:{SOCIAL_MEDIA_DB:{prepare(){throw Error("secret content");}}}});assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/secret content/);});
test("Source text is HTML escaped",async t=>{const db=setup(t);revision(db,"R1",digest("a"),"<script>bad</script>");event(db,{source:"<script>bad</script>"});const r=await handler()({request:req(),env:{SOCIAL_MEDIA_DB:adapter(db)}});const html=await r.text();assert.doesNotMatch(html,/<script>bad/);assert.match(html,/&lt;script&gt;bad/);});
test("English and German event identities remain separate",t=>{const db=setup(t);revision(db);event(db);revision(db,"R2",digest("a"),"LFA-001","verification-candidate","DE");event(db,{id:digest("2"),rev:"R2",language:"DE"});assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sm_publication_event").get().n,2);});
test("Source-wide hold blocks German events after an English withdrawal",t=>{const db=setup(t);revision(db);hold(db);revision(db,"R2",digest("a"),"LFA-001","verification-candidate","DE");assert.throws(()=>event(db,{id:digest("2"),rev:"R2",language:"DE"}),/source blocked/);});
test("Missing event control schema is not reported as an empty register",async t=>{const db=new DatabaseSync(":memory:");t.after(()=>db.close());for(const sql of schemas.slice(0,-1))db.exec(sql);const r=await handler()({request:req(),env:{SOCIAL_MEDIA_DB:adapter(db)}});assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/No draft events recorded/);});
