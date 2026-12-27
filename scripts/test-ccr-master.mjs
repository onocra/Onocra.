import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
const sql = readFileSync(new URL("./sql/ccr-master-v1.sql", import.meta.url), "utf8");
function fixture(fn) {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON;");
    db.exec(sql);
    db.exec("INSERT INTO ccr_content(inventory_id,source_key,kind) VALUES ('INV-1','fixture:1','Resource')");
    fn(db);
  } finally { db.close(); }
}
const version = (db, revision=1, id=1) => db.prepare("INSERT INTO ccr_content_versions(content_id,revision,title_en,source_revision,source_locator) VALUES (?,?,?,?,?)").run(id,revision,"Fixture","a".repeat(64),"fixture.json");
const cases = [
  ["default pipeline", db => assert.equal(db.prepare("SELECT count(*) AS n FROM ccr_pipeline_register").get().n,1)],
  ["records movement preserves identity", db => {db.exec("UPDATE ccr_content SET destination='records'"); assert.equal(db.prepare("SELECT content_id FROM ccr_records_register").get().content_id,1);}],
  ["duplicate inventory rejected", db => assert.throws(()=>db.exec("INSERT INTO ccr_content(inventory_id,source_key,kind) VALUES ('INV-1','other','Resource')"))],
  ["duplicate source rejected", db => assert.throws(()=>db.exec("INSERT INTO ccr_content(inventory_id,source_key,kind) VALUES ('INV-2','fixture:1','Resource')"))],
  ["admission by insert blocked", db => assert.throws(()=>db.exec("INSERT INTO ccr_content(inventory_id,source_key,kind,destination,permanent_ccr_id) VALUES ('INV-2','other','Resource','ccr','CCR-1')"))],
  ["admission by update blocked", db => assert.throws(()=>db.exec("UPDATE ccr_content SET destination='ccr', permanent_ccr_id='CCR-1'"))],
  ["premature numbering blocked", db => assert.throws(()=>db.exec("UPDATE ccr_content SET permanent_ccr_id='CCR-1'"))],
  ["identity immutable", db => assert.throws(()=>db.exec("UPDATE ccr_content SET source_key='other'"))],
  ["identity deletion blocked", db => assert.throws(()=>db.exec("DELETE FROM ccr_content"))],
  ["sequential versions retained", db => {version(db);version(db,2);assert.equal(db.prepare("SELECT count(*) AS n FROM ccr_content_versions").get().n,2);}],
  ["revision gap rejected", db => assert.throws(()=>version(db,2))],
  ["orphan revision rejected", db => assert.throws(()=>version(db,1,99))],
  ["revision update blocked", db => {version(db);assert.throws(()=>db.exec("UPDATE ccr_content_versions SET title_en='Changed'"));}],
  ["revision deletion blocked", db => {version(db);assert.throws(()=>db.exec("DELETE FROM ccr_content_versions"));}],
  ["approved register empty", db => assert.equal(db.prepare("SELECT count(*) AS n FROM ccr_approved_register").get().n,0)],
  ["invalid destination rejected", db => assert.throws(()=>db.exec("UPDATE ccr_content SET destination='published'"))],
];
for (const [name,fn] of cases) test(name,()=>fixture(fn));
