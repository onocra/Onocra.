-- CCR-02B.2C.1: private read-only evidence bridge.
-- Requires ccr-master-v1.sql and existing editorial audit, quality and release schemas.
-- No authoritative approval is inferred from these IDs alone.
-- Do not remove the original admission holds or consume this view in public routes.
CREATE VIEW ccr_approval_evidence_heads AS
SELECT c.content_id, c.source_key, c.kind, c.destination,
       v.revision, v.source_revision, v.title_en, v.title_de,
       (SELECT MAX(e.event_id) FROM dg_editorial_events e
        WHERE e.record_key=c.source_key) AS review_head,
       (SELECT MAX(e.event_id) FROM dg_editorial_quality_events e
        WHERE e.record_key=c.source_key) AS quality_head,
       (SELECT MAX(e.event_id) FROM dg_editorial_release_events e
        WHERE e.record_key=c.source_key) AS release_head
FROM ccr_content c
LEFT JOIN ccr_content_versions v
ON v.content_id=c.content_id AND v.revision=(
    SELECT MAX(x.revision) FROM ccr_content_versions x
    WHERE x.content_id=c.content_id);
