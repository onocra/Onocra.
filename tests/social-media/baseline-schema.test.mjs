
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

const foundation = readFileSync(
  "scripts/sql/social-media-v1.sql",
  "utf8"
);

const planning = readFileSync(
  "scripts/sql/social-media-planning-v1.sql",
  "utf8"
);

const baseline = readFileSync(
  "scripts/sql/social-media-baseline-v1.sql",
  "utf8"
);

const digest = "a".repeat(64);
const timestamp = "2026-12-26T00:00:00Z";

function database(t) {
  const db = new DatabaseSync(":memory:");

  t.after(() => db.close());

  db.exec("PRAGMA foreign_keys = ON");
  db.exec(foundation);
  db.exec(planning);
  db.exec(baseline);

  return db;
}

function addScan(db) {
  db.prepare(`
    INSERT INTO sm_source_scan (
      scan_id, source_system, observed_at,
      inventory_sha256, record_count, complete
    ) VALUES (?, ?, ?, ?, ?, ?)
  `).run("SCAN-001", "LFA", timestamp, digest, 1, 1);
}

function addRevision(db) {
  db.prepare(`
    INSERT INTO sm_source_revision (
      revision_id, scan_id, source_system,
      source_id, language, metadata_sha256,
      source_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "REV-001",
    "SCAN-001",
    "LFA",
    "LFA-001",
    "EN",
    digest,
    "verification-candidate"
  );
}

function addBaseline(db) {
  db.prepare(`
    INSERT INTO sm_source_baseline (
      source_system, source_id, language,
      revision_id, proposed_at
    ) VALUES (?, ?, ?, ?, ?)
  `).run(
    "LFA", "LFA-001", "EN",
    "REV-001", timestamp
  );
}

test("Baseline migration is idempotent", t => {
  const db = database(t);

  db.exec(baseline);
  db.exec(baseline);

  assert.equal(
    db.prepare(`
      SELECT COUNT(*) AS total
      FROM sm_baseline_schema
    `).get().total,
    1
  );
});

test("All five baseline tables exist", t => {
  const db = database(t);

  const tables = [
    "sm_baseline_schema",
    "sm_source_scan",
    "sm_source_revision",
    "sm_source_baseline",
    "sm_source_exception",
  ];

  for (const table of tables) {
    assert.ok(
      db.prepare(`
        SELECT name FROM sqlite_master
        WHERE type = 'table' AND name = ?
      `).get(table)
    );
  }
});

test("Original activation controls remain unchanged", t => {
  const db = database(t);

  const rows = db.prepare(
    "SELECT key, value FROM sm_control"
  ).all();

  assert.equal(rows.length, 6);

  for (const row of rows) {
    assert.equal(
      row.value,
      row.key === "suspended" ? 1 : 0
    );
  }
});

test("Migration preserves original four accounts", t => {
  const db = database(t);

  assert.equal(
    db.prepare(`
      SELECT COUNT(*) AS total FROM sm_account
    `).get().total,
    4
  );
});

test("Valid scan revision and baseline remain held", t => {
  const db = database(t);

  addScan(db);
  addRevision(db);
  addBaseline(db);

  const row = db.prepare(`
    SELECT * FROM sm_source_baseline
  `).get();

  assert.equal(row.accepted, 0);
  assert.equal(row.state, "draft-held");
});

test("Scan cannot claim verified completeness", t => {
  const db = database(t);

  assert.throws(() => db.prepare(`
    INSERT INTO sm_source_scan (
      scan_id, source_system, observed_at,
      inventory_sha256, record_count,
      completeness_verified
    ) VALUES (?, ?, ?, ?, ?, 1)
  `).run("SCAN-X", "LFA", timestamp, digest, 1));
});

test("Invalid inventory digest is rejected", t => {
  const db = database(t);

  assert.throws(() => db.prepare(`
    INSERT INTO sm_source_scan (
      scan_id, source_system, observed_at,
      inventory_sha256, record_count
    ) VALUES (?, ?, ?, ?, ?)
  `).run("SCAN-X", "LFA", timestamp, "invalid", 1));
});

test("Revision requires an existing scan", t => {
  const db = database(t);

  assert.throws(() => addRevision(db));
});

test("Duplicate revision identity is rejected", t => {
  const db = database(t);

  addScan(db);
  addRevision(db);

  assert.throws(() => db.exec(`
    INSERT INTO sm_source_revision (
      revision_id, scan_id, source_system,
      source_id, language, metadata_sha256,
      source_status
    )
    SELECT
      'REV-002', scan_id, source_system,
      source_id, language, metadata_sha256,
      source_status
    FROM sm_source_revision
    WHERE revision_id = 'REV-001'
  `));
});

test("Baseline cannot reference another source", t => {
  const db = database(t);

  addScan(db);
  addRevision(db);

  assert.throws(() => db.prepare(`
    INSERT INTO sm_source_baseline (
      source_system, source_id, language,
      revision_id, proposed_at
    ) VALUES (?, ?, ?, ?, ?)
  `).run(
    "LFA", "LFA-999", "EN",
    "REV-001", timestamp
  ));
});

test("Draft baseline cannot be accepted", t => {
  const db = database(t);

  addScan(db);
  addRevision(db);

  assert.throws(() => db.prepare(`
    INSERT INTO sm_source_baseline (
      source_system, source_id, language,
      revision_id, proposed_at, accepted
    ) VALUES (?, ?, ?, ?, ?, 1)
  `).run(
    "LFA", "LFA-001", "EN",
    "REV-001", timestamp
  ));
});

test("Scan and revision histories are immutable", t => {
  const db = database(t);

  addScan(db);
  addRevision(db);

  assert.throws(() => db.exec(`
    UPDATE sm_source_scan SET record_count = 2
  `));

  assert.throws(() => db.exec(`
    DELETE FROM sm_source_scan
  `));

  assert.throws(() => db.exec(`
    UPDATE sm_source_revision
    SET source_status = 'held'
  `));

  assert.throws(() => db.exec(`
    DELETE FROM sm_source_revision
  `));
});

test("Draft baseline history is immutable", t => {
  const db = database(t);

  addScan(db);
  addRevision(db);
  addBaseline(db);

  assert.throws(() => db.exec(`
    UPDATE sm_source_baseline SET accepted = 1
  `));

  assert.throws(() => db.exec(`
    DELETE FROM sm_source_baseline
  `));
});

test("Missing source exception remains open and held", t => {
  const db = database(t);

  addScan(db);

  db.prepare(`
    INSERT INTO sm_source_exception (
      exception_id, scan_id, source_system,
      source_id, language, exception_type,
      observed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "EX-001", "SCAN-001", "LFA",
    "LFA-002", "EN",
    "missing-source", timestamp
  );

  assert.equal(
    db.prepare(`
      SELECT state FROM sm_source_exception
    `).get().state,
    "open-held"
  );

  assert.throws(() => db.exec(`
    DELETE FROM sm_source_exception
  `));
});

test("Revision cannot enable verification or publication", t => {
  const db = database(t);

  addScan(db);
  addRevision(db);

  const row = db.prepare(`
    SELECT * FROM sm_source_revision
  `).get();

  for (const field of [
    "material_verified",
    "production_verified",
    "publication_allowed",
    "distribution_allowed",
  ]) {
    assert.equal(row[field], 0);

    assert.throws(() => db.exec(`
      UPDATE sm_source_revision SET ${field} = 1
    `));

    assert.throws(() => db.exec(`
      INSERT INTO sm_source_revision (
        revision_id, scan_id, source_system,
        source_id, language, metadata_sha256,
        source_status, ${field}
      )
      SELECT
        'REV-X', scan_id, source_system,
        'LFA-999', language, metadata_sha256,
        source_status, 1
      FROM sm_source_revision
      WHERE revision_id = 'REV-001'
    `));
  }
});
