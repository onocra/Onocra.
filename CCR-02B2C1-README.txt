ONOCRA CCR-02B.2C.1 — private approval evidence bridge
Baseline: CCR-02B.2A 99966a19; CCR-02B.2B a541c7eb.

Extract into D:\ONOCRA\Onocra-CCR. This package adds three source files:
  scripts/sql/ccr-approval-evidence-v1.sql
  functions/_lib/ccr-approval-evidence.mjs
  scripts/test-ccr-approval-evidence.mjs

The SQL view selects the latest CCR revision and current editorial, quality
and release event heads by exact source key. The inspector uses existing
ORPMS snapshot/releaseState logic, checks the canonical source identity,
current registry revision and titles, detects observed concurrent evidence
changes, and always denies CCR admission, publication and launch credit.
It does not verify the full underlying document or mapping payload, so
there is no new positive approval authority. The results refer only to the
existing source evidence, not the imported CCR document's approval status.

Only Resource, Diagnostic pack and Lesson are supported in this first bridge.
Videos and articles require specialist authoritative adapters; other kinds
are held. No public routes, production migrations, or admission triggers
are changed. Classification remains pending. This is an administrative
inspection module only and is not yet connected to a route.

Local verification command (uses in-memory SQLite only):
node --import ./scripts/ccr-test-json-loader.mjs --test scripts/test-ccr-master.mjs scripts/test-ccr-classification.mjs scripts/test-ccr-approval-evidence.mjs
Expected: 16 + 14 + 21 = 51 tests.

Local packaging verification: 21 approval tests and 14 prior classification
tests passed using the exact previously inspected approval functions extracted
from the source assessment, Node v24.24.0 and SQLite. The complete repository
and live Cloudflare environment were not available in this packaging workspace.
Full repository execution on the ONOCRA Windows worktree remains required.
Do not apply SQL to production or merge to main yet.
