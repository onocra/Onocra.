-- CCR-02B.2C.2: permanent numbering mechanics, with verified admission disabled.
-- Apply after CCR master, classification and approval evidence schemas.
-- No production migration or external route is authorized by this file.
-- This empty view is a deliberate fail-closed boundary. A later reviewed
-- migration must provide authoritative, current, revision-specific admissions.
CREATE VIEW ccr_number_admission_candidates AS
SELECT content_id, revision FROM ccr_approval_evidence_heads WHERE 0;

-- A durable, append-only ledger. The sequence is INTEGER PRIMARY KEY, so SQLite
-- assigns MAX(sequence)+1 under its writer lock when the sequence is omitted.
-- No deletion or replacement is allowed; rolled-back allocations were never issued.
CREATE TABLE ccr_number_assignments (
  sequence INTEGER PRIMARY KEY CHECK(sequence BETWEEN 1 AND 9007199254740991),
  content_id INTEGER NOT NULL UNIQUE REFERENCES ccr_content(content_id) ON DELETE RESTRICT,
  admitted_revision INTEGER NOT NULL,
  permanent_ccr_id TEXT GENERATED ALWAYS AS (printf('CCR-%06d',sequence)) STORED UNIQUE,
  issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(content_id,admitted_revision)
    REFERENCES ccr_content_versions(content_id,revision) ON DELETE RESTRICT
);

-- Protect the original identity even against INSERT OR REPLACE, which can
-- silently remove a conflicting row when recursive triggers are disabled.
CREATE TRIGGER ccr_content_no_replace BEFORE INSERT ON ccr_content
WHEN EXISTS (
  SELECT 1 FROM ccr_content
  WHERE content_id=NEW.content_id OR inventory_id=NEW.inventory_id OR source_key=NEW.source_key
    OR (NEW.permanent_ccr_id IS NOT NULL AND permanent_ccr_id=NEW.permanent_ccr_id)
)
BEGIN SELECT RAISE(ABORT,'Existing CCR identity cannot be replaced'); END;

CREATE TRIGGER ccr_number_insert_guard BEFORE INSERT ON ccr_number_assignments
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM ccr_number_assignments
    WHERE content_id=NEW.content_id OR sequence=NEW.sequence
  ) THEN RAISE(ABORT,'CCR number assignment already exists') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM ccr_content c
    JOIN ccr_content_versions v ON v.content_id=c.content_id
    JOIN ccr_number_admission_candidates a ON a.content_id=c.content_id AND a.revision=v.revision
    WHERE c.content_id=NEW.content_id AND v.revision=NEW.admitted_revision
      AND c.destination='pipeline' AND c.permanent_ccr_id IS NULL
      AND v.revision=(SELECT MAX(x.revision) FROM ccr_content_versions x WHERE x.content_id=c.content_id)
  ) THEN RAISE(ABORT,'Verified current CCR admission required') END;
END;

-- Independent protection: when a permanent ID exists it cannot be replaced
-- or cleared. New master numbers must be backed by this exact ledger.
CREATE TRIGGER ccr_content_number_link_guard
BEFORE UPDATE OF permanent_ccr_id,destination ON ccr_content
BEGIN
  SELECT CASE WHEN OLD.permanent_ccr_id IS NOT NULL
    AND NEW.permanent_ccr_id IS NOT OLD.permanent_ccr_id
    THEN RAISE(ABORT,'Permanent CCR number is immutable') END;
  SELECT CASE WHEN NEW.permanent_ccr_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM ccr_number_assignments n
    WHERE n.content_id=NEW.content_id AND n.permanent_ccr_id=NEW.permanent_ccr_id
  ) THEN RAISE(ABORT,'Permanent CCR number requires ledger assignment') END;
END;

-- Allocation and the first admission are atomic: if the existing admission
-- lock rejects the master update, the entire INSERT rolls back. No gaps or
-- numbers consumed by a rejected admission. No public release is performed.
CREATE TRIGGER ccr_number_assign_and_admit AFTER INSERT ON ccr_number_assignments
BEGIN
  SELECT CASE WHEN NEW.sequence <> COALESCE((
    SELECT MAX(sequence) FROM ccr_number_assignments WHERE sequence<>NEW.sequence
  ),0)+1 THEN RAISE(ABORT,'CCR numbers must follow the ledger sequence') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM ccr_content WHERE permanent_ccr_id=NEW.permanent_ccr_id
  ) THEN RAISE(ABORT,'CCR number already linked') END;
  UPDATE ccr_content SET permanent_ccr_id=NEW.permanent_ccr_id,destination='ccr'
  WHERE content_id=NEW.content_id AND destination='pipeline' AND permanent_ccr_id IS NULL;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM ccr_content
    WHERE content_id=NEW.content_id AND permanent_ccr_id=NEW.permanent_ccr_id AND destination='ccr'
  ) THEN RAISE(ABORT,'CCR admission did not complete') END;
END;

CREATE TRIGGER ccr_number_no_update BEFORE UPDATE ON ccr_number_assignments
BEGIN SELECT RAISE(ABORT,'Permanent CCR assignment is immutable'); END;
CREATE TRIGGER ccr_number_no_delete BEFORE DELETE ON ccr_number_assignments
BEGIN SELECT RAISE(ABORT,'Permanent CCR assignment cannot be deleted'); END;
