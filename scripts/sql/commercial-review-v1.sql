-- ORPMS-COM-01; apply explicitly to REVIEW_DB. No public advertising, payments or subscriber actions.
CREATE TABLE IF NOT EXISTS commercial_review_events (
  event_id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('reviewed','waiting','action-required')),
  note TEXT NOT NULL CHECK (length(trim(note)) BETWEEN 10 AND 700),
  created_at INTEGER NOT NULL CHECK (created_at > 0)
);
CREATE INDEX IF NOT EXISTS commercial_review_head ON commercial_review_events(task_id,event_id);
CREATE TRIGGER IF NOT EXISTS commercial_review_no_update
BEFORE UPDATE ON commercial_review_events BEGIN
  SELECT RAISE(ABORT,'commercial review history is append only');
END;
CREATE TRIGGER IF NOT EXISTS commercial_review_no_delete
BEFORE DELETE ON commercial_review_events BEGIN
  SELECT RAISE(ABORT,'commercial review history is append only');
END;
