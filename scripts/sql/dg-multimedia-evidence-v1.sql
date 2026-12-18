-- WL-DE.3A: additive multimedia evidence history.
CREATE TABLE IF NOT EXISTS dg_multimedia_evidence_events (
  event_id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_key TEXT NOT NULL CHECK(length(record_key) BETWEEN 1 AND 512),
  source_revision TEXT NOT NULL CHECK(length(source_revision)=64 AND source_revision NOT GLOB '*[^0-9a-f]*'),
  policy_version TEXT NOT NULL CHECK(policy_version IN ('VCC-V1.0','SLA-V1.0')),
  requirement_id TEXT NOT NULL CHECK((policy_version='VCC-V1.0' AND requirement_id IN ('VC-01','VC-02','VC-03','VC-04','VC-05','VC-06','VC-07','VC-08','VC-09','VC-10')) OR (policy_version='SLA-V1.0' AND requirement_id IN ('SLA-01','SLA-02','SLA-03','SLA-04','SLA-05','SLA-06','SLA-07','SLA-08','SLA-09','SLA-10'))),
  decision TEXT NOT NULL CHECK(decision IN ('pass','changes-required','withdraw')),
  evidence TEXT NOT NULL CHECK(length(trim(evidence)) BETWEEN 1 AND 4000),
  reviewed_on TEXT NOT NULL CHECK(length(reviewed_on)=10 AND date(reviewed_on) IS NOT NULL AND date(reviewed_on)=reviewed_on),
  next_review_on TEXT NOT NULL CHECK(length(next_review_on)=10 AND date(next_review_on) IS NOT NULL AND date(next_review_on)=next_review_on AND next_review_on>reviewed_on),
  actor TEXT NOT NULL CHECK(actor='shared-onocra-admin'),
  created_at INTEGER NOT NULL CHECK(created_at>0)
);
CREATE INDEX IF NOT EXISTS dg_multimedia_evidence_head ON dg_multimedia_evidence_events(record_key,policy_version,requirement_id,event_id DESC);
CREATE TRIGGER IF NOT EXISTS dg_multimedia_evidence_no_update BEFORE UPDATE ON dg_multimedia_evidence_events BEGIN SELECT RAISE(ABORT,'Multimedia evidence history is append-only'); END;
CREATE TRIGGER IF NOT EXISTS dg_multimedia_evidence_no_delete BEFORE DELETE ON dg_multimedia_evidence_events BEGIN SELECT RAISE(ABORT,'Multimedia evidence history is append-only'); END;
