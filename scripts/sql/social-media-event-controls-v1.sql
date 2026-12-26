-- SMD-05DEF: draft register hardening. Apply only to an approved dedicated
-- SOCIAL_MEDIA_DB after SMD-05DE. No production migration or writer is enabled.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sm_event_control_schema (
  component TEXT PRIMARY KEY NOT NULL CHECK(component='SMD-05DEF'),
  version INTEGER NOT NULL CHECK(version=1)
);

-- One initial publication per identity; the same material fingerprint cannot
-- be promoted again after a redeployment, rollback or eligibility transition.
CREATE UNIQUE INDEX IF NOT EXISTS sm_event_one_initial
  ON sm_publication_event(source_system,source_id,language)
  WHERE kind='new-publication';
CREATE UNIQUE INDEX IF NOT EXISTS sm_event_one_fingerprint
  ON sm_publication_event(source_system,source_id,language,fingerprint);

-- Append-only source-wide holds: the language records the observation but
-- all locales of the same source are blocked. No release operation exists.
CREATE TABLE IF NOT EXISTS sm_event_hold (
  source_system TEXT NOT NULL,
  source_id TEXT NOT NULL CHECK(length(source_id) BETWEEN 1 AND 512),
  language TEXT NOT NULL,
  scan_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK(reason IN ('withdrawn','suspended')),
  observed_at TEXT NOT NULL CHECK(length(observed_at) BETWEEN 20 AND 35),
  PRIMARY KEY(source_system,source_id),
  CHECK((source_system='GALLERY' AND language='UND') OR
        (source_system IN ('LFA','DG','FLAGSHIP') AND language IN ('EN','DE'))),
  FOREIGN KEY(scan_id,source_system) REFERENCES sm_source_scan(scan_id,source_system)
);

CREATE TRIGGER IF NOT EXISTS sm_event_hold_no_update
BEFORE UPDATE ON sm_event_hold BEGIN
  SELECT RAISE(ABORT,'immutable event hold');
END;
CREATE TRIGGER IF NOT EXISTS sm_event_hold_no_delete
BEFORE DELETE ON sm_event_hold BEGIN
  SELECT RAISE(ABORT,'immutable event hold');
END;
CREATE TRIGGER IF NOT EXISTS sm_event_hold_no_replace
BEFORE INSERT ON sm_event_hold WHEN EXISTS(
  SELECT 1 FROM sm_event_hold h WHERE h.source_system=NEW.source_system
    AND h.source_id=NEW.source_id
) BEGIN
  SELECT RAISE(ABORT,'existing event hold');
END;

-- BEFORE INSERT guards also reject INSERT OR REPLACE, independently of
-- recursive_triggers. Existing draft event rows are never overwritten.
CREATE TRIGGER IF NOT EXISTS sm_event_control_insert
BEFORE INSERT ON sm_publication_event BEGIN
  SELECT CASE WHEN EXISTS(
    SELECT 1 FROM sm_event_hold h WHERE h.source_system=NEW.source_system
      AND h.source_id=NEW.source_id
  ) THEN RAISE(ABORT,'source blocked by event hold') END;
  SELECT CASE WHEN EXISTS(
    SELECT 1 FROM sm_publication_event e WHERE e.event_id=NEW.event_id OR
      (e.source_system=NEW.source_system AND e.source_id=NEW.source_id
       AND e.language=NEW.language AND
       (e.fingerprint=NEW.fingerprint OR
        (e.kind='new-publication' AND NEW.kind='new-publication')))
  ) THEN RAISE(ABORT,'duplicate event') END;
END;

CREATE VIEW IF NOT EXISTS sm_event_monitor AS
SELECT e.event_id,e.source_system,e.source_id,e.language,e.kind,
       CASE WHEN h.reason IS NULL THEN 'draft-held' ELSE 'blocked' END AS effective_state,
       h.reason AS hold_reason
FROM sm_publication_event e LEFT JOIN sm_event_hold h
  ON h.source_system=e.source_system AND h.source_id=e.source_id;

INSERT OR IGNORE INTO sm_event_control_schema VALUES('SMD-05DEF',1);
