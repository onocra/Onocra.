# SMD-03 — Private social media foundation

Scope: read-only ORPMS Commercial Management section, three held operational registers (phase, account, control), schema marker, and synthetic tests. No live publisher, outbound requests, credentials, content, campaign records, analytics collection, subscriptions or expenditure. The original module registry, session protocol, D&G and gallery publication gates remain authoritative. No automated migration is configured.

## Staging setup (separate owner approval)

1. Create a new empty dedicated D1 database for social media. Do NOT apply this migration to Reviews, content analytics, D&G, gallery, or commercial databases. Verify the target identity and backup/recovery plan.
2. Apply `scripts/sql/social-media-v1.sql` to that dedicated staging database. Verify the marker SMD-03 version 1 and counts: three phases, four planned accounts, six held controls. The migration is additive and repeatable; it does not reset existing rows. Never use it as automatic repair.
3. Configure the Pages staging/preview binding `SOCIAL_MEDIA_DB` only; keep production unbound until separately approved. Keep all SMD_*_ENABLED controls absent or literal false and SMD_SUSPENDED absent or literal true. Preview origin follows the existing production-only admin route; use a controlled equivalent origin or synthetic test harness for staging, never expose admin on a preview host.
4. After approved deployment, sign into existing Reviews admin and open Commercial Management → Social Media & Digital Outreach. The screen reports HTTP 503 with useful instructions when the database or schema is missing or unsafe. A 200 response means only foundation checks passed, not account authorisation. The database constraints enforce the foundation-only held lifecycle. Future changes require separate migrations, tests and approval.
5. Test unauthorized request, wrong origin, POST rejection, missing binding, proper binding, and unchanged existing admin sections. Run `node --test tests/social-media/*.test.mjs` using Node 24. CI runs this synthetic suite without D1 or network.

The screen checks known schema/seed objects and held configuration, not proof of real D1 identity or actual provider eligibility. A named-actor authorization mechanism is required before writes. To roll back, remove binding and revert this PR; retain rather than delete the dedicated database until approved retention/recovery decision.
