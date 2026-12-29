-- CCR-02B.2A: staging foundation. No publication or admission authority.
CREATE TABLE ccr_content (
  content_id INTEGER PRIMARY KEY,
  inventory_id TEXT NOT NULL UNIQUE CHECK(length(trim(inventory_id)) > 0 AND inventory_id = trim(inventory_id)),
  source_key TEXT NOT NULL UNIQUE CHECK(length(trim(source_key)) > 0 AND source_key = trim(source_key)),
  existing_id TEXT,
  kind TEXT NOT NULL CHECK(length(trim(kind)) > 0),
  destination TEXT NOT NULL DEFAULT 'pipeline' CHECK(destination IN ('pipeline','records','ccr')),
  permanent_ccr_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK(destination <> 'ccr' OR permanent_ccr_id IS NOT NULL)
);
CREATE TABLE ccr_content_versions (
  content_id INTEGER NOT NULL REFERENCES ccr_content(content_id),
  revision INTEGER NOT NULL CHECK(revision > 0),
  title_en TEXT NOT NULL DEFAULT '',
  title_de TEXT NOT NULL DEFAULT '',
  source_revision TEXT NOT NULL CHECK(length(source_revision)=64 AND source_revision NOT GLOB '*[^0-9a-f]*'),
  source_locator TEXT NOT NULL CHECK(length(trim(source_locator)) > 0),
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json) AND json_type(metadata_json)='object'),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(content_id, revision),
  CHECK(length(trim(title_en)) > 0 OR length(trim(title_de)) > 0)
);
CREATE TRIGGER ccr_content_insert_hold BEFORE INSERT ON ccr_content
WHEN NEW.destination='ccr' OR NEW.permanent_ccr_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'CCR admission disabled'); END;
CREATE TRIGGER ccr_content_update_hold BEFORE UPDATE ON ccr_content
WHEN NEW.destination='ccr' OR NEW.permanent_ccr_id IS NOT NULL OR NEW.content_id<>OLD.content_id OR NEW.inventory_id<>OLD.inventory_id OR NEW.source_key<>OLD.source_key OR NEW.existing_id IS NOT OLD.existing_id OR NEW.kind<>OLD.kind OR NEW.created_at<>OLD.created_at
BEGIN SELECT RAISE(ABORT,'CCR admission disabled or identity immutable'); END;
CREATE TRIGGER ccr_content_no_delete BEFORE DELETE ON ccr_content
BEGIN SELECT RAISE(ABORT,'Content identity cannot be deleted'); END;
CREATE TRIGGER ccr_version_sequence BEFORE INSERT ON ccr_content_versions
WHEN NEW.revision <> COALESCE((SELECT MAX(revision) FROM ccr_content_versions WHERE content_id=NEW.content_id),0)+1
BEGIN SELECT RAISE(ABORT,'Revision must be sequential'); END;
CREATE TRIGGER ccr_version_no_update BEFORE UPDATE ON ccr_content_versions
BEGIN SELECT RAISE(ABORT,'Revision immutable'); END;
CREATE TRIGGER ccr_version_no_delete BEFORE DELETE ON ccr_content_versions
BEGIN SELECT RAISE(ABORT,'Revision immutable'); END;
CREATE VIEW ccr_pipeline_register AS SELECT * FROM ccr_content WHERE destination='pipeline';
CREATE VIEW ccr_records_register AS SELECT * FROM ccr_content WHERE destination='records';
CREATE VIEW ccr_approved_register AS SELECT * FROM ccr_content WHERE destination='ccr';
