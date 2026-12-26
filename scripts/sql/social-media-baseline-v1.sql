
-- SMD-05B baseline storage foundation V1.0.
-- Dedicated SOCIAL_MEDIA_DB only.
-- Requires separate migration and runtime activation approval.
-- No external publication, network jobs or expenditure.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sm_baseline_schema (
  component TEXT PRIMARY KEY
    CHECK (component = 'SMD-05B'),
  version INTEGER NOT NULL CHECK (version = 1)
);

CREATE TABLE IF NOT EXISTS sm_source_scan (
  scan_id TEXT PRIMARY KEY,
  source_system TEXT NOT NULL
    CHECK (source_system IN (
      'LFA','DG','GALLERY','FLAGSHIP'
    )),
  observed_at TEXT NOT NULL,
  inventory_sha256 TEXT NOT NULL
    CHECK (
      length(inventory_sha256) = 64
      AND inventory_sha256 NOT GLOB '*[^0-9a-f]*'
    ),
  record_count INTEGER NOT NULL
    CHECK (record_count >= 0),
  complete INTEGER NOT NULL DEFAULT 0
    CHECK (complete IN (0,1)),
  completeness_verified INTEGER NOT NULL DEFAULT 0
    CHECK (completeness_verified = 0),
  state TEXT NOT NULL DEFAULT 'draft-held'
    CHECK (state = 'draft-held'),
  UNIQUE (scan_id, source_system)
);

CREATE TABLE IF NOT EXISTS sm_source_revision (
  revision_id TEXT PRIMARY KEY,
  scan_id TEXT NOT NULL,
  source_system TEXT NOT NULL,
  source_id TEXT NOT NULL
    CHECK (length(source_id) BETWEEN 1 AND 512),
  language TEXT NOT NULL,
  metadata_sha256 TEXT NOT NULL
    CHECK (
      length(metadata_sha256) = 64
      AND metadata_sha256 NOT GLOB '*[^0-9a-f]*'
    ),
  material_sha256 TEXT
    CHECK (
      material_sha256 IS NULL OR (
        length(material_sha256) = 64
        AND material_sha256 NOT GLOB '*[^0-9a-f]*'
      )
    ),
  editorial_revision TEXT
    CHECK (
      editorial_revision IS NULL OR (
        length(editorial_revision) = 64
        AND editorial_revision NOT GLOB '*[^0-9a-f]*'
      )
    ),
  release_event_id TEXT,
  review_event_id TEXT,
  quality_event_id TEXT,
  source_status TEXT NOT NULL
    CHECK (source_status IN (
      'verification-candidate','held','excluded'
    )),
  material_verified INTEGER NOT NULL DEFAULT 0
    CHECK (material_verified = 0),
  production_verified INTEGER NOT NULL DEFAULT 0
    CHECK (production_verified = 0),
  publication_allowed INTEGER NOT NULL DEFAULT 0
    CHECK (publication_allowed = 0),
  distribution_allowed INTEGER NOT NULL DEFAULT 0
    CHECK (distribution_allowed = 0),

  CHECK (
    (source_system = 'GALLERY' AND language = 'UND')
    OR
    (source_system <> 'GALLERY' AND language IN ('EN','DE'))
  ),

  FOREIGN KEY (scan_id, source_system)
    REFERENCES sm_source_scan(scan_id, source_system),

  UNIQUE (
    scan_id, source_system, source_id, language
  ),

  UNIQUE (
    revision_id, source_system, source_id, language
  )
);

CREATE TABLE IF NOT EXISTS sm_source_baseline (
  source_system TEXT NOT NULL,
  source_id TEXT NOT NULL,
  language TEXT NOT NULL,
  revision_id TEXT NOT NULL,
  proposed_at TEXT NOT NULL,
  accepted INTEGER NOT NULL DEFAULT 0
    CHECK (accepted = 0),
  state TEXT NOT NULL DEFAULT 'draft-held'
    CHECK (state = 'draft-held'),

  PRIMARY KEY (
    source_system, source_id, language
  ),

  FOREIGN KEY (
    revision_id, source_system, source_id, language
  ) REFERENCES sm_source_revision (
    revision_id, source_system, source_id, language
  )
);

CREATE TABLE IF NOT EXISTS sm_source_exception (
  exception_id TEXT PRIMARY KEY,
  scan_id TEXT NOT NULL,
  source_system TEXT NOT NULL,
  source_id TEXT NOT NULL
    CHECK (length(source_id) BETWEEN 1 AND 512),
  language TEXT NOT NULL,
  exception_type TEXT NOT NULL
    CHECK (exception_type IN (
      'missing-source',
      'absence-unconfirmed',
      'withdrawn',
      'source-held',
      'authorization-recheck',
      'material-evidence-missing',
      'conflicting-evidence',
      'scan-incomplete'
    )),
  observed_at TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open-held'
    CHECK (state = 'open-held'),

  CHECK (
    (source_system = 'GALLERY' AND language = 'UND')
    OR
    (source_system <> 'GALLERY' AND language IN ('EN','DE'))
  ),

  FOREIGN KEY (scan_id, source_system)
    REFERENCES sm_source_scan(scan_id, source_system),

  UNIQUE (
    scan_id, source_system, source_id,
    language, exception_type
  )
);

CREATE INDEX IF NOT EXISTS sm_source_revision_lookup
  ON sm_source_revision (
    source_system, source_id, language
  );

CREATE INDEX IF NOT EXISTS sm_source_exception_lookup
  ON sm_source_exception (
    source_system, source_id, language
  );

CREATE TRIGGER IF NOT EXISTS sm_source_scan_no_update
BEFORE UPDATE ON sm_source_scan
BEGIN
  SELECT RAISE(ABORT,'immutable source scan');
END;

CREATE TRIGGER IF NOT EXISTS sm_source_scan_no_delete
BEFORE DELETE ON sm_source_scan
BEGIN
  SELECT RAISE(ABORT,'immutable source scan');
END;

CREATE TRIGGER IF NOT EXISTS sm_source_revision_no_update
BEFORE UPDATE ON sm_source_revision
BEGIN
  SELECT RAISE(ABORT,'immutable source revision');
END;

CREATE TRIGGER IF NOT EXISTS sm_source_revision_no_delete
BEFORE DELETE ON sm_source_revision
BEGIN
  SELECT RAISE(ABORT,'immutable source revision');
END;

CREATE TRIGGER IF NOT EXISTS sm_source_baseline_no_update
BEFORE UPDATE ON sm_source_baseline
BEGIN
  SELECT RAISE(ABORT,'immutable draft baseline');
END;

CREATE TRIGGER IF NOT EXISTS sm_source_baseline_no_delete
BEFORE DELETE ON sm_source_baseline
BEGIN
  SELECT RAISE(ABORT,'immutable draft baseline');
END;

CREATE TRIGGER IF NOT EXISTS sm_source_exception_no_update
BEFORE UPDATE ON sm_source_exception
BEGIN
  SELECT RAISE(ABORT,'immutable source exception');
END;

CREATE TRIGGER IF NOT EXISTS sm_source_exception_no_delete
BEFORE DELETE ON sm_source_exception
BEGIN
  SELECT RAISE(ABORT,'immutable source exception');
END;

INSERT OR IGNORE INTO sm_baseline_schema (
  component, version
) VALUES ('SMD-05B', 1);
