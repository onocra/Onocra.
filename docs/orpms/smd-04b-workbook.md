# SMD-04B — Local Excel workbook and held draft import preview

SMD-04B provides real XLSX export and offline validated import preview. The existing ORPMS shared admin session does not identify individual approvers; therefore no browser upload, D1 writer, persistent approval, expenditure or publishing is implemented. The optional SQL file defines immutable held draft storage for a future named-actor service; do not apply in production yet.

## Local Windows procedure

From a clean checkout of the merged branch, install the isolated optional workbook dependency (Python 3.12+, Node 24 already used for ONOCRA):

    python -m pip install -r scripts/social-media/requirements.txt

Choose a Monday. Use fresh output filenames (the utility never overwrites existing files).

    python scripts/social-media/planning_workbook.py export --start 2026-12-28 --workbook ONOCRA-SMD-Plan.xlsx

Open in Excel. Edit only source_system and source_id columns of Assignments, copying matching IDs from Sources. Leave both blank when unassigned. Save a copy without formulas, hyperlinks, macros, extra sheets or external relationships. Keep this workbook out of Git; it may contain private editorial planning.

    python scripts/social-media/planning_workbook.py preview --start 2026-12-28 --workbook ONOCRA-SMD-Plan.xlsx --report ONOCRA-SMD-Preview.json

The preview checks current source existence in the LFA register and DG document library, exact plan and reference sheets, snapshot hash, known slots and editable column boundaries. D&G and article preview records can be proposed only as held work; existence is not approval. Other systems require future adapters. Source or plan changes invalidate old workbooks; re-export. No source authorisation is inferred from a URL, metadata or source ID. All rows are held, and batch errors return no accepted proposals.

Workbook input is bounded before parsing; formulas, external workbook relationships, macros, unsafe XML, duplicate archive members, extra sheets/fields and stale or unknown IDs are rejected. The CLI only writes the new local XLSX or JSON preview path. No database, network, user profiles, or secret credentials are accessed. Use an isolated trusted workspace and do not open unknown attachments.

## Persistence boundary

scripts/sql/social-media-planning-v1.sql is an additive proposed migration for the dedicated social database only, with append-only draft-only tables, unique batch hash and slot identifiers, and hard publication holds. No runtime service reads or writes the tables yet. Named authorization, transactional stale-revision recheck, approved migration and audit need a separate work package. Existing SMD-03 controls remain unchanged.

Local test command: python -m unittest discover -s tests/social-media -p 'test_workbook.py' -v. Node synthetic tests remain in existing CI. Full actual Excel application round-trip and staging D1 testing remain required before any operational import.
