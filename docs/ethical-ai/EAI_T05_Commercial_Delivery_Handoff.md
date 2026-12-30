# EAI-P2-09 — T05 commercial delivery handoff (held)

Status: product-specific architecture and acceptance criteria; no implementation of payments, entitlement endpoints, storage, or release. References: EAI-P2-06 through P2-08 and the shared COM-01 through COM-04A workstream. COM-05/06/07 remain the shared implementation and approval route. No separate EAI payment system.

## Product and catalogue reconciliation

- Stable SKU EAI-T05, central D&G channel, advanced course, proposed one-time purchase by an adult. Registry revision 2 reconciles the former 60-minute concept with the merged 90-minute bilingual preview and private printable review editions; it is not a release revision or an approval.
- Proposed initial delivery is a printable PDF course. An online interactive version, certification, registration or subscription is not part of this offer. T01–T04 and essential safeguarding information remain free, without any commerce dependency.
- Proposed one entitlement to the approved course revision covers English and German, each in A4 and US Letter. Confirm the inclusion of all four files and the access/recovery period with the owner before publishing an offer. Do not charge separately for changing the language or paper size if this proposal is approved.
- Four candidate variants: EN/A4, EN/US Letter, DE/A4, DE/US Letter. Each is currently review-only. The private review copies and their local export hashes are not the approved delivery assets. Final variant IDs, storage object keys, checksums, approved revision, content type and byte counts must be registered server-side after final editorial and accessibility approval.
- Proposed UK reference price GBP 4.99 is not an approved payable amount. US/USD and DE/EUR remain undecided. All registry amounts, approval references, delivery version, tax treatment, terms, merchant identity, access period and provider mappings remain unset. No automatic FX price generation. Commercial pilot markets follow COM-01; do not restrict free learning or essential safety information by the payment pilot market list. Further markets require separate commercial review.

## Shared customer journey

1. Central D&G preview shows the course duration, language, format, audience and the four free foundations. Purchase button remains absent until the shared release gate is approved.
2. After approval, display the sales entity, final currency-specific price and total, what is included, access/recovery period, applicable cancellation/refund terms, privacy and support information in the buyer's language before commitment. No marketing opt-in required; no data about children or worksheet answers collected. Confirm adult-buyer status without collecting unnecessary birth dates.
3. Server creates a bounded quote and immutable order snapshot from the approved registry and approved provider mapping. Shared provider-hosted checkout collects payment. Return URLs and client claims never authorize delivery.
4. Shared provider adapter verifies authentic events, environment, account, order, product and price revisions, final currency and amount, and capture state. Idempotent durable processing records payment, creates exactly one entitlement scoped to the purchased course revision and queues confirmation/recovery email. Unknown, contradictory or unmatched events go to exception review.
5. Adult buyer proves control of their order email via a single-use, time-limited recovery flow or authenticated session. Present only the approved variant choices from the entitlement. No permanent paid PDF links in email, public HTML or browser bundle.
6. On every protected request, server verifies current authenticated subject, entitlement, purchased SKU and revision, entitlement state and access period, variant allowlist and approved asset availability. Resolve the private object key on the server from a trusted manifest, never from an arbitrary client path. For the small PDF files, prefer authenticated same-origin server streaming from a private bucket, with attachment headers and private/no-store caching; do not expose bucket object keys, secrets, or public object URLs. Explicitly refuse unauthorized and cross-order requests. A temporary presigned URL, if needed later, is a bearer capability until expiry and requires separate assessment.
7. If payment is confirmed but delivery or email fails, record a recoverable paid-undelivered exception and retry the outbox; do not initiate a new charge or require a second purchase. Support can reissue recovery after verifying the adult buyer; do not expose another buyer's details.

## State, financial and security controls

- Use the shared commerce data model: immutable order and payment events, distinct adjustment/dispute facts, separate entitlement lifecycle, delivery/outbox and append-only admin audit. Uniqueness on verified event/economic transaction and order entitlement prevents duplicate processing. Use an atomic write strategy or transactional outbox. For D1, test constrained multi-write batches in an isolated database; a zero-row UPDATE is not a failing statement, so must not be treated as an authorization check. Do not apply COM-03 synthetic SQL to production or the review-feedback database.
- Create no entitlement for pending, failed, abandoned, mismatched or unverified payments. A confirmed purchase may be entitled even before settlement; keep settlement, fees, refunds and disputes in the shared reconciliation records.
- Refund request, provider acceptance, confirmed financial adjustment, and entitlement disposition are separate recorded steps. A full refund or dispute outcome may affect future access according to approved policy and law. Partial refunds require a documented decision; do not automatically invalidate the whole entitlement. Preserve records of original order, amount, currency, tax, fee, adjustment reference, actor and decision reason. Notify the buyer. Do not claim already downloaded/printed copies can be recalled.
- Shared kill switch blocks new paid orders, not essential free resources, authorized existing access or support/refund processing. Asset withdrawal for safety/legal reasons is a distinct audited action with customer remediation.
- Separate sandbox/live merchant accounts, secrets, database and storage. Disable public access to paid storage, deny direct object serving, and never include paid files in public Git, Astro output, static assets, search indexes, client bundles or public preview deploys. Use security-conscious session cookies, expiry, rate limits and recovery anti-enumeration; store one-use token hashes only. Restrict access and logs, and avoid sensitive URLs or customer data in them.
- All provider, merchant, settlement, refund, tax, privacy and retention decisions follow the central commerce workstream and independent reviews. No provider selection or onboarding in EAI-P2-09.

## Acceptance matrix for COM-05/06 integration

Each item must be tested in isolation with synthetic PDFs and payment events first, not review copies or real money. Record pass/fail evidence and repeat on any release candidate.

- [ ] All free routes remain reachable while commerce is off or unavailable.
- [ ] Every unapproved SKU/price/revision/market is blocked; no payable amount from client data.
- [ ] Successful verified capture yields one course entitlement and the correct four approved variants; pending/failed/abandoned returns yield none.
- [ ] Forged, replayed, duplicated, out-of-order, wrong-merchant, wrong-amount/currency and cross-environment events are rejected or quarantined; concurrent retries cannot create multiple entitlements.
- [ ] Payment and entitlement write failures recover consistently without lost payment or duplicate charge; outbox retries do not duplicate fulfilment.
- [ ] Anonymous, expired, revoked, unrelated order, wrong SKU/revision, unrelated language/format, path traversal and direct object requests cannot retrieve bytes.
- [ ] Recovery token use is single-use and time-bound; account/email enumeration is not disclosed, session expiry/rotation and rate limits work.
- [ ] EN/DE and both paper formats return exactly the approved asset, verified checksums and expected content type; no fallback to drafts or other purchasers' orders.
- [ ] CDN, browser, proxy, range requests and shared-cache tests do not expose paid bytes between users; confirm no accidental public storage, public build, search or source exposure.
- [ ] A confirmed full refund, partial refund, open/won/lost dispute and corrected adjustment apply the authorized policy, with correct financial reconciliation and access decisions.
- [ ] Email failure, missing asset and provider outage produce a recoverable support exception; paid buyers can recover once resolved.
- [ ] Administrative actions are role restricted, auditable and require approved reasons; exports redact personal data; restore/reconciliation and incident response tested.
- [ ] Independent child-safeguarding, native-German, timing and comprehension, physical print, accessibility, commercial/legal and approved final asset checks from EAI-P2-07/08 are completed.

Platform documentation reviewed 16 December 2026: [R2 Worker access and privacy](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/), [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [D1 database batch and atomicity](https://developers.cloudflare.com/d1/worker-api/d1-database/). Exact Cloudflare configuration and transaction behaviour must be validated in the shared sandbox.

Only catalogue metadata reconciliation and a regression test accompany this contract. No checkout, payment, asset upload, public preview change, cloud binding, DB migration, recovery email, customer record, release flag or production endpoint is introduced.
