-- SMD-04B draft storage foundation. Separate approval and correct database identity required.
-- Apply only after SMD-03 on a dedicated SOCIAL_MEDIA_DB. No runtime writer exists.
CREATE TABLE IF NOT EXISTS sm_import_batch (
  batch_id TEXT PRIMARY KEY,
  contract_version TEXT NOT NULL CHECK (contract_version='SMD-04B-V1.0'),
  start_date TEXT NOT NULL CHECK (length(start_date)=10),
  snapshot_sha256 TEXT NOT NULL CHECK (length(snapshot_sha256)=64 AND snapshot_sha256 NOT GLOB '*[^0-9a-f]*'),
  workbook_sha256 TEXT NOT NULL CHECK (length(workbook_sha256)=64 AND workbook_sha256 NOT GLOB '*[^0-9a-f]*'),
  created_at TEXT NOT NULL,
  actor_id TEXT NOT NULL CHECK (length(actor_id) BETWEEN 1 AND 128),
  state TEXT NOT NULL DEFAULT 'draft-held' CHECK (state='draft-held'),
  UNIQUE(start_date,snapshot_sha256,workbook_sha256)
);
CREATE TABLE IF NOT EXISTS sm_import_row (
  batch_id TEXT NOT NULL REFERENCES sm_import_batch(batch_id),
  slot_id TEXT NOT NULL CHECK (length(slot_id)=19 AND substr(slot_id,1,9)='SMD-SLOT-'),
  source_system TEXT NOT NULL CHECK (source_system IN ('LFA','DG')),
  source_id TEXT NOT NULL CHECK (length(source_id) BETWEEN 1 AND 80),
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version=1),
  state TEXT NOT NULL DEFAULT 'draft-held' CHECK (state='draft-held'),
  source_release_verified INTEGER NOT NULL DEFAULT 0 CHECK (source_release_verified=0),
  PRIMARY KEY(batch_id,slot_id)
);
CREATE TRIGGER IF NOT EXISTS sm_import_batch_no_update BEFORE UPDATE ON sm_import_batch BEGIN SELECT RAISE(ABORT,'immutable draft batch'); END;
CREATE TRIGGER IF NOT EXISTS sm_import_batch_no_delete BEFORE DELETE ON sm_import_batch BEGIN SELECT RAISE(ABORT,'immutable draft batch'); END;
CREATE TRIGGER IF NOT EXISTS sm_import_row_no_update BEFORE UPDATE ON sm_import_row BEGIN SELECT RAISE(ABORT,'immutable draft row'); END;
CREATE TRIGGER IF NOT EXISTS sm_import_row_no_delete BEFORE DELETE ON sm_import_row BEGIN SELECT RAISE(ABORT,'immutable draft row'); END;
