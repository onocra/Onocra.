import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";
import { test } from "node:test";

const migrations = [
  "dg-editorial-audit-v1.sql", "dg-editorial-quality-v1.sql",
  "dg-editorial-release-v1.sql", "ccr-master-v1.sql",
  "ccr-classification-v1.sql", "ccr-approval-evidence-v1.sql",
  "ccr-numbering-v1.sql",
];
const revision = "a".repeat(64);
const load = name => readFileSync(new URL("./sql/" + name, import.meta.url), "utf8");
function init(db) {
  db.exec("PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON;");
  for (const migration of migrations) db.exec(load(migration));
}
function addVersion(db,id,n=1) {
  db.prepare("INSERT INTO ccr_content_versions(content_id,revision,title_en,source_revision,source_locator) VALUES(?,?, 'Fixture',?,'fixture.json')").run(id,n,revision);
}
function addContent(db,id,destination="pipeline") {
  db.prepare("INSERT INTO ccr_content(content_id,inventory_id,source_key,kind,destination) VALUES(?,?,?,'Resource',?)").run(id,"INV-"+id,"fixture:"+id,destination);
  addVersion(db,id);
}
const claim=(db,id,rev=1)=>db.prepare("INSERT INTO ccr_number_assignments(content_id,admitted_revision) VALUES(?,?) RETURNING sequence,permanent_ccr_id").get(id,rev);
const count=db=>db.prepare("SELECT COUNT(*) AS n FROM ccr_number_assignments").get().n;
const content=(db,id)=>db.prepare("SELECT destination,permanent_ccr_id FROM ccr_content WHERE content_id=?").get(id);

// Tests only: simulate a future independently verified admission authority.
// This fixture is never part of a deployed migration. It replaces the empty
// view, and optionally the original master update hold in a disposable DB.
function simulateAdmissionAuthority(db,allowMasterUpdate=true) {
  db.exec(`
    CREATE TABLE test_number_authorisations(content_id INTEGER, revision INTEGER, PRIMARY KEY(content_id,revision));
    DROP VIEW ccr_number_admission_candidates;
    CREATE VIEW ccr_number_admission_candidates AS SELECT content_id,revision FROM test_number_authorisations;
  `);
  if (allowMasterUpdate) db.exec(`
    DROP TRIGGER ccr_content_update_hold;
    CREATE TRIGGER test_master_admission BEFORE UPDATE ON ccr_content
    WHEN NEW.content_id<>OLD.content_id OR NEW.inventory_id<>OLD.inventory_id
      OR NEW.source_key<>OLD.source_key OR NEW.existing_id IS NOT OLD.existing_id
      OR NEW.kind<>OLD.kind OR NEW.created_at<>OLD.created_at
      OR (NEW.destination='ccr' AND NOT EXISTS (
          SELECT 1 FROM ccr_number_assignments n
          JOIN test_number_authorisations a ON a.content_id=n.content_id AND a.revision=n.admitted_revision
          WHERE n.content_id=NEW.content_id AND n.permanent_ccr_id=NEW.permanent_ccr_id
          AND n.admitted_revision=(SELECT MAX(revision) FROM ccr_content_versions WHERE content_id=NEW.content_id)
      ))
    BEGIN SELECT RAISE(ABORT,'Synthetic admission authority rejected change'); END;
  `);
}
function authorise(db,id,rev=1) {
  db.prepare("INSERT INTO test_number_authorisations VALUES(?,?)").run(id,rev);
}
function scenario(fn) {
  return () => {
    const db=new DatabaseSync(":memory:");
    try { init(db); addContent(db,1); addContent(db,2); fn(db); }
    finally { db.close(); }
  };
}
test("actual migration starts with empty authority and no allocated numbers",scenario(db=>{
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM ccr_number_admission_candidates").get().n,0);
  assert.equal(count(db),0);
}));
test("actual migration blocks automatic and explicit allocation",scenario(db=>{
  assert.throws(()=>claim(db,1),/Verified current CCR admission required/);
  assert.throws(()=>db.exec("INSERT INTO ccr_number_assignments(sequence,content_id,admitted_revision) VALUES(1,1,1)"),/Verified current CCR admission required/);
  assert.equal(count(db),0);
}));
test("actual migration still blocks direct master admission and numbering",scenario(db=>{
  assert.throws(()=>db.exec("UPDATE ccr_content SET destination='ccr',permanent_ccr_id='CCR-000001' WHERE content_id=1"));
  assert.throws(()=>db.exec("UPDATE ccr_content SET permanent_ccr_id='CCR-000001' WHERE content_id=1"));
  assert.equal(content(db,1).permanent_ccr_id,null);
}));
test("actual migration blocks destructive inventory replacement even without recursive triggers",scenario(db=>{
  db.exec("PRAGMA recursive_triggers=OFF;");
  assert.throws(()=>db.exec("INSERT OR REPLACE INTO ccr_content(content_id,inventory_id,source_key,kind) VALUES(1,'OTHER','other','Resource')"),/cannot be replaced/);
  assert.throws(()=>db.exec("INSERT OR REPLACE INTO ccr_content(inventory_id,source_key,kind) VALUES('INV-1','other','Resource')"),/cannot be replaced/);
  assert.equal(db.prepare("SELECT inventory_id FROM ccr_content WHERE content_id=1").get().inventory_id,"INV-1");
}));
test("synthetic authority alone cannot bypass original master lock; allocation rolls back",scenario(db=>{
  simulateAdmissionAuthority(db,false); authorise(db,1);
  assert.throws(()=>claim(db,1),/admission disabled/);
  assert.equal(count(db),0); assert.equal(content(db,1).destination,"pipeline");
}));
test("synthetic verified admissions allocate in admission order, not inventory order",scenario(db=>{
  simulateAdmissionAuthority(db); authorise(db,1); authorise(db,2);
  assert.equal(claim(db,2).permanent_ccr_id,"CCR-000001");
  assert.equal(claim(db,1).permanent_ccr_id,"CCR-000002");
  assert.equal(content(db,1).destination,"ccr");
  assert.equal(content(db,1).permanent_ccr_id,"CCR-000002");
}));
test("synthetic unverified and unknown content held",scenario(db=>{
  simulateAdmissionAuthority(db); authorise(db,1);
  assert.throws(()=>claim(db,2),/Verified current CCR admission required/);
  assert.throws(()=>claim(db,99),/Verified current CCR admission required/);
  assert.equal(claim(db,1).sequence,1);
}));
test("synthetic archived/reference content cannot receive a new number",scenario(db=>{
  simulateAdmissionAuthority(db); addContent(db,3,"records"); authorise(db,3);
  assert.throws(()=>claim(db,3),/Verified current CCR admission required/);
}));
test("synthetic superseded or nonexistent revision fails",scenario(db=>{
  simulateAdmissionAuthority(db); authorise(db,1); addVersion(db,1,2);
  assert.throws(()=>claim(db,1,1),/Verified current CCR admission required/);
  assert.throws(()=>claim(db,1,3),/Verified current CCR admission required/);
  authorise(db,1,2); assert.equal(claim(db,1,2).sequence,1);
}));
test("synthetic duplicate request preserves assigned identity",scenario(db=>{
  simulateAdmissionAuthority(db); authorise(db,1); claim(db,1);
  assert.throws(()=>claim(db,1),/assignment already exists/);
  assert.equal(count(db),1);
}));
test("synthetic manual sequence gap is rejected and does not consume a number",scenario(db=>{
  simulateAdmissionAuthority(db); authorise(db,1);
  assert.throws(()=>db.exec("INSERT INTO ccr_number_assignments(sequence,content_id,admitted_revision) VALUES(100,1,1)"),/follow the ledger sequence/);
  assert.equal(claim(db,1).sequence,1);
}));
test("synthetic sequence collision and REPLACE cannot overwrite an issued number",scenario(db=>{
  simulateAdmissionAuthority(db); authorise(db,1); authorise(db,2); claim(db,1);
  db.exec("PRAGMA recursive_triggers=OFF;");
  assert.throws(()=>db.exec("INSERT OR REPLACE INTO ccr_number_assignments(sequence,content_id,admitted_revision) VALUES(1,2,1)"),/assignment already exists/);
  assert.throws(()=>db.exec("INSERT OR REPLACE INTO ccr_number_assignments(content_id,admitted_revision) VALUES(1,1)"),/assignment already exists/);
  assert.equal(claim(db,2).sequence,2);
}));
test("synthetic OR IGNORE cannot silently reserve an unauthorized number",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);
  assert.throws(()=>db.exec("INSERT OR IGNORE INTO ccr_number_assignments(content_id,admitted_revision) VALUES(2,1)"),/Verified current CCR admission required/);
  assert.equal(claim(db,1).sequence,1);
}));
test("synthetic ledger update and deletion blocked",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);claim(db,1);
  assert.throws(()=>db.exec("UPDATE ccr_number_assignments SET sequence=99"),/immutable/);
  assert.throws(()=>db.exec("DELETE FROM ccr_number_assignments"),/cannot be deleted/);
  assert.equal(count(db),1);
}));
test("synthetic generated code cannot be manually supplied",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);
  assert.throws(()=>db.exec("INSERT INTO ccr_number_assignments(content_id,admitted_revision,permanent_ccr_id) VALUES(1,1,'ANY')"));
  assert.equal(claim(db,1).permanent_ccr_id,"CCR-000001");
}));
test("synthetic master cannot be manually linked to an unallocated number",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);
  assert.throws(()=>db.exec("UPDATE ccr_content SET permanent_ccr_id='CCR-000001' WHERE content_id=1"),/requires ledger assignment/);
}));
test("synthetic assigned master number cannot be cleared or changed",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);claim(db,1);
  db.exec("UPDATE ccr_content SET destination='pipeline' WHERE content_id=1");
  assert.throws(()=>db.exec("UPDATE ccr_content SET permanent_ccr_id=NULL WHERE content_id=1"),/immutable/);
  assert.throws(()=>db.exec("UPDATE ccr_content SET permanent_ccr_id='CCR-000099' WHERE content_id=1"),/immutable/);
}));
test("synthetic archive and subsequent revision preserve number without renumbering",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);authorise(db,2);claim(db,1);
  db.exec("UPDATE ccr_content SET destination='records' WHERE content_id=1");
  addVersion(db,1,2);
  assert.equal(content(db,1).permanent_ccr_id,"CCR-000001");
  assert.equal(claim(db,2).sequence,2);
}));
test("synthetic rollback cancels both assignment and master admission",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);
  db.exec("BEGIN");claim(db,1);db.exec("ROLLBACK");
  assert.equal(content(db,1).destination,"pipeline");assert.equal(count(db),0);
  assert.equal(claim(db,1).sequence,1);
}));
test("synthetic multiple successful allocations grow beyond 999",scenario(db=>{
  simulateAdmissionAuthority(db);
  db.exec("BEGIN");
  for(let i=1;i<=1001;i++){
    if(i>2)addContent(db,i);
    authorise(db,i);assert.equal(claim(db,i).sequence,i);
  }
  db.exec("COMMIT");
  assert.equal(content(db,1001).permanent_ccr_id,"CCR-001001");
}));
test("number rendering retains all digits beyond one million",scenario(db=>{
  for(const [n,code] of [[1,"CCR-000001"],[999999,"CCR-999999"],[1000000,"CCR-1000000"],[1000001,"CCR-1000001"],[9007199254740991,"CCR-9007199254740991"]]){
    assert.equal(db.prepare("SELECT printf('CCR-%06d',?) AS code").get(n).code,code);
  }
}));

test("existing editorial and release evidence alone cannot unlock actual migration",scenario(db=>{
  const k="fixture:1";
  const r=db.prepare("INSERT INTO dg_editorial_events(record_key,source_revision,decision,note,actor,created_at) VALUES(?,?,'review-completed','test','shared-onocra-admin',1)").run(k,revision).lastInsertRowid;
  const q=db.prepare("INSERT INTO dg_editorial_quality_events(record_key,source_revision,policy_version,gate,decision,note,review_event_id,actor,created_at) VALUES(?,?,'DG-OR03E-03-v1',?,'pass','test',?,'shared-onocra-admin',1)");
  let acceptance;
  for(const g of ["accuracy","english","german","sources","safety","rights","accessibility","regions","acceptance"]) acceptance=q.run(k,revision,g,r).lastInsertRowid;
  db.prepare("INSERT INTO dg_editorial_release_events(record_key,source_revision,policy_version,decision,review_event_id,quality_event_id,note,actor,created_at) VALUES(?,?,'DG-OR03E-05-v1','authorize',?,?,'test','shared-onocra-admin',1)").run(k,revision,r,acceptance);
  assert.throws(()=>claim(db,1),/Verified current CCR admission required/);
  assert.equal(count(db),0);
}));
test("synthetic classification changes retain the original number and pending status",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);claim(db,1);
  db.exec("INSERT INTO ccr_tags(code,title_en) VALUES('help','Help'); INSERT INTO ccr_tag_links(content_id,revision,tag_code) VALUES(1,1,'help')");
  assert.throws(()=>db.exec("UPDATE ccr_tag_links SET review_state='approved'"),/CHECK constraint failed/);
  assert.equal(content(db,1).permanent_ccr_id,"CCR-000001");
  assert.equal(db.prepare("SELECT review_state FROM ccr_tag_links").get().review_state,"pending");
}));
test("synthetic multi-row admission failure rolls back the entire statement",scenario(db=>{
  simulateAdmissionAuthority(db);authorise(db,1);
  assert.throws(()=>db.exec("INSERT INTO ccr_number_assignments(content_id,admitted_revision) VALUES(1,1),(2,1)"),/Verified current CCR admission required/);
  assert.equal(content(db,1).destination,"pipeline");assert.equal(count(db),0);
  assert.equal(claim(db,1).sequence,1);
}));

// Independent SQLite connections contend for the same file-backed database.
// Only the synthetic test fixture removes the real admission holds.
function workerClaim(path,id) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker(`
      const { workerData, parentPort }=require("node:worker_threads");
      const { DatabaseSync }=require("node:sqlite");
      const db=new DatabaseSync(workerData.path);
      try {
        db.exec("PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON; PRAGMA busy_timeout=5000;");
        const row=db.prepare("INSERT INTO ccr_number_assignments(content_id,admitted_revision) VALUES(?,1) RETURNING sequence").get(workerData.id);
        parentPort.postMessage({ok:true,sequence:row.sequence});
      } catch(e) { parentPort.postMessage({ok:false,error:e.message}); }
      finally { db.close(); }
    `,{eval:true,workerData:{path,id}});
    let result;
    worker.on("message",value=>{result=value;});
    worker.on("error",reject);
    worker.on("exit",code=>code===0&&result?resolve(result):reject(new Error("Worker failed: "+code)));
  });
}
test("synthetic concurrent requests on independent SQLite connections allocate uniquely",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"ccr-numbering-"));
  const path=join(dir,"fixture.sqlite");
  try {
    const db=new DatabaseSync(path);
    try {
      init(db); simulateAdmissionAuthority(db);
      for(let i=1;i<=3;i++){addContent(db,i);authorise(db,i);}
    } finally {db.close();}
    const a=await Promise.all([workerClaim(path,1),workerClaim(path,2)]);
    assert.equal(a.filter(r=>r.ok).length,2,JSON.stringify(a));
    assert.deepEqual(a.map(r=>r.sequence).sort((x,y)=>x-y),[1,2]);
    const b=await Promise.all([workerClaim(path,3),workerClaim(path,3)]);
    assert.equal(b.filter(r=>r.ok).length,1,JSON.stringify(b));
    assert.match(b.find(r=>!r.ok).error,/assignment already exists/);
    const final=new DatabaseSync(path);
    try{
      assert.equal(count(final),3);
      assert.equal(content(final,3).permanent_ccr_id,"CCR-000003");
    } finally {final.close();}
  } finally {rmSync(dir,{recursive:true,force:true});}
});
