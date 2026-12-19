# Device lifecycle and condition policy — DLC V3.0

Approved policy direction: 2026-12-19. Supersedes the two-calendar-year classification rule. Implementation and regional reconciliation remain gated until evidence and tests pass.

## Classification

- New: latest officially launched regional model or model in active commercial supply, with qualifying new-condition evidence.
- New — Conditional: predecessor or earlier model with dated credible regional retailer evidence of unused stock. Subject to availability of remaining new units. A stale or out-of-stock listing is historical evidence only.
- Refurbished: qualifying refurbished-condition evidence, independent of age. Used is a separately labelled fallback.
- Not Available in Region: confirmed absence of official regional launch for the exact model/variant. Imports do not establish official launch.
- Pending Verification: internal only; do not infer exclusion from missing evidence.

Commercial lifecycle, regional launch, physical condition and factory production are independent. Successor launch triggers review, not automatic discontinuation. Factory status is supplementary. Do not mix conditions in price ranges. Existing pricing hierarchy and ±15% tolerance remain unchanged. Existing GL/VM eligibility gates remain in force pending controlled migration.

## Sources

- [Apple hardware service and distribution lifecycle](https://support.apple.com/en-us/102772)
- [Apple US](https://www.apple.com/iphone/), [UK](https://www.apple.com/uk/iphone/), [DE](https://www.apple.com/de/iphone/)
- [Samsung Enterprise Edition](https://www.samsungknox.com/en/enterprise-edition)
- [Samsung Australia Enterprise Edition](https://www.samsung.com/au/business/mobile/enterprise-edition/) (regional applicability must be checked)
- [Samsung security scope](https://security.samsungmobile.com/workScope.smsb)

These references do not establish a universal factory shutdown or retailer stock recall rule.

## PR-01 reconciliation gates

Review Apple and Samsung (96 models, 288 model-market records; 92-record lifecycle audit register). Preserve existing price evidence. Join by exact model ID and market; verify variant, condition, storage, seller, direct URL, date, currency and stock status. Retain new and refurbished observations separately. Do not certify unresolved rows or remove regional records without evidence. A13 LTE US launch evidence: https://news.samsung.com/us/samsung-galaxy-a13-reliable-smartphone-essentials-power-teams/ ; verify exact US variant. XCover7 US and A07 5G UK exclusion candidates require confirmation; S25 DE remaining new stock requires dated retailer evidence. No factory cessation inference from successor alone.

## Release gates

Update regional classification logic, gallery labels and EN/DE policy together; update tablet policy and ORPMS controls; test all affected routes and price eligibility. Do not publish revised public claims until the implementation matches them. No production data changes are authorized by this documentation commit alone.
