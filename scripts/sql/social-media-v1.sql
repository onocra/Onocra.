-- SMD-03 foundation. Apply ONLY to an approved, new dedicated SOCIAL_MEDIA_DB.
-- No source content, external account identifiers, credentials or network jobs.
-- Re-running this seed does not overwrite existing rows or reset a changed setting.
CREATE TABLE IF NOT EXISTS sm_schema (
  component TEXT PRIMARY KEY CHECK (component = 'SMD-03'),
  version INTEGER NOT NULL CHECK (version = 1)
);
CREATE TABLE IF NOT EXISTS sm_phase (
  phase INTEGER PRIMARY KEY CHECK (phase BETWEEN 1 AND 3),
  first_month INTEGER NOT NULL,
  last_month INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'held' CHECK (state = 'held'),
  CHECK (first_month = phase * 2 - 1 AND last_month = phase * 2)
);
CREATE TABLE IF NOT EXISTS sm_account (
  account_id TEXT PRIMARY KEY,
  platform TEXT NOT NULL UNIQUE CHECK (platform IN ('facebook','instagram','youtube','pinterest')),
  phase INTEGER NOT NULL CHECK (phase = 1) REFERENCES sm_phase(phase),
  state TEXT NOT NULL DEFAULT 'planned' CHECK (state = 'planned'),
  capability_verified INTEGER NOT NULL DEFAULT 0 CHECK (capability_verified = 0),
  publish_mode TEXT NOT NULL DEFAULT 'held' CHECK (publish_mode = 'held'),
  row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version >= 1),
  CHECK (account_id = 'SMD-AR-' || platform)
);
CREATE TABLE IF NOT EXISTS sm_control (
  key TEXT PRIMARY KEY CHECK (key IN (
    'writes_enabled','ingest_enabled','organic_enabled','paid_enabled','metrics_enabled','suspended'
  )),
  value INTEGER NOT NULL CHECK (value = CASE WHEN key = 'suspended' THEN 1 ELSE 0 END)
);
INSERT OR IGNORE INTO sm_schema (component, version) VALUES ('SMD-03', 1);
INSERT OR IGNORE INTO sm_phase (phase,first_month,last_month) VALUES
  (1,1,2),(2,3,4),(3,5,6);
INSERT OR IGNORE INTO sm_account (account_id,platform,phase) VALUES
  ('SMD-AR-facebook','facebook',1),('SMD-AR-instagram','instagram',1),
  ('SMD-AR-youtube','youtube',1),('SMD-AR-pinterest','pinterest',1);
INSERT OR IGNORE INTO sm_control (key,value) VALUES
  ('writes_enabled',0),('ingest_enabled',0),('organic_enabled',0),
  ('paid_enabled',0),('metrics_enabled',0),('suspended',1);
