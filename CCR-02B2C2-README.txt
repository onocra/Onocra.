ONOCRA CCR-02B.2C.2 — permanent numbering ledger (admission held)
Baseline: onocra/ccr-02b-foundation, commit 95f5ee66.

Extract into D:\ONOCRA\Onocra-CCR. This package adds:
  scripts/sql/ccr-numbering-v1.sql
  scripts/test-ccr-numbering.mjs
  CCR-02B2C2-README.txt

Numbering design:
- One immutable assignment per permanent content identity, with the admitted
  revision, sequence, display ID, and allocation timestamp.
- SQLite INTEGER PRIMARY KEY assigns the next number under the writer lock.
  The ledger has no delete, update or replacement path. Display ID is a
  generated column using printf('CCR-%06d',sequence); six digits minimum.
- Ledger insertion and first master admission are one statement. A failed or
  rolled-back admission does not leave a number allocated; the previously
  issued numbers are never reused. A nonsequential manual value is blocked.
- The later trusted admission service must omit sequence, display ID and
  allocation timestamp from its inputs and provide only the identity and
  verified revision. Do not expose database writes or SQL to public clients.
- Existing master identity replacement is explicitly blocked; master numbers
  must be backed by their exact ledger entry and cannot be cleared or changed.
- Numbering is not an editorial, mapping or publication approval. The existing
  admission triggers remain intact. The candidate view is deliberately empty.
  NO real content can allocate a number or enter CCR under this migration.

The positive numbering tests replace the empty candidate view and master
UPDATE hold ONLY within disposable synthetic fixture databases. Neither
fixture authority nor test trigger is shipped in the SQL migration. They
demonstrate the allocation mechanics, not a verified real admission policy.
C3/C4 must integrate actual document/revision evidence, authenticated audit
and register transitions, withdrawal and re-review. Re-admission of a
previously numbered content item must use the existing ledger number.
Article/video specialist evidence, actual workbook mappings and public
delivery remain held. Do not apply migrations to production at this stage.

Local verification:
node --import ./scripts/ccr-test-json-loader.mjs --test scripts/test-ccr-master.mjs scripts/test-ccr-classification.mjs scripts/test-ccr-approval-evidence.mjs scripts/test-ccr-numbering.mjs

Expected: 76 tests (16+14+21+25).
The concurrency test uses temporary, file-backed SQLite and deletes the
fixture when complete. Other scenarios use in-memory SQLite. The tests
do not write to Cloudflare or to project production data.
Packaging validation: 76/76 passed in Node 24.24.0 with SQLite, using the
previously inspected editorial/quality/release logic extracted for the local
evidence test harness. 1,001 consecutive synthetic admissions exercised;
million-plus number formatting verified without inserting a million rows.
Full repository and D1 staging validation remain required.
