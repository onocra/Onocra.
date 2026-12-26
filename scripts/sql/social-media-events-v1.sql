-- Draft schema only. Dedicated SOCIAL_MEDIA_DB; separate migration approval required.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS sm_event_schema (
 component TEXT PRIMARY KEY NOT NULL CHECK(component='SMD-05DE'),
 version INTEGER NOT NULL CHECK(version=1)
);
CREATE TABLE IF NOT EXISTS sm_publication_event (
 event_id TEXT PRIMARY KEY NOT NULL CHECK(length(event_id)=64 AND event_id NOT GLOB '*[^0-9a-f]*'),
 revision_id TEXT NOT NULL,
 source_system TEXT NOT NULL,
 source_id TEXT NOT NULL,
 language TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('new-publication','material-revision')),
 fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64 AND fingerprint NOT GLOB '*[^0-9a-f]*'),
 state TEXT NOT NULL DEFAULT 'draft-held' CHECK(state='draft-held'),
 publication_allowed INTEGER NOT NULL DEFAULT 0 CHECK(publication_allowed=0),
 distribution_allowed INTEGER NOT NULL DEFAULT 0 CHECK(distribution_allowed=0),
 CHECK(source_system <> 'GALLERY' OR kind='new-publication'),
 UNIQUE(source_system,source_id,language,kind,fingerprint),
 FOREIGN KEY(revision_id,source_system,source_id,language) REFERENCES sm_source_revision(revision_id,source_system,source_id,language)
);
CREATE TRIGGER IF NOT EXISTS sm_event_validate BEFORE INSERT ON sm_publication_event BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM sm_source_revision r WHERE r.revision_id=NEW.revision_id AND r.source_system=NEW.source_system AND r.source_id=NEW.source_id AND r.language=NEW.language AND r.source_status='verification-candidate' AND NEW.fingerprint=CASE WHEN NEW.source_system='GALLERY' THEN r.metadata_sha256 ELSE r.material_sha256 END) THEN RAISE(ABORT,'event evidence mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS sm_event_no_update BEFORE UPDATE ON sm_publication_event BEGIN SELECT RAISE(ABORT,'immutable draft event'); END;
CREATE TRIGGER IF NOT EXISTS sm_event_no_delete BEFORE DELETE ON sm_publication_event BEGIN SELECT RAISE(ABORT,'immutable draft event'); END;
INSERT OR IGNORE INTO sm_event_schema VALUES('SMD-05DE',1);
