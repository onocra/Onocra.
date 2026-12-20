# DG-LCE-03F — Shared Learning Assessment Architecture

Status: proposed implementation baseline; publication held.

## Canonical linkage

Retain the existing master topic identifiers and original content identifiers. Programme and unit identifiers are classification links, not replacements for canonical topic IDs. Each eligible beginner session must resolve to a bank of three to five bilingual questions. Participation remains voluntary.

A bank may be reused across programmes for the same content and equivalent objectives. Cross-content reuse requires explicit editorial equivalence review and an approved association; do not bypass the current contentId/topicId validator. Until the association model is implemented, retain the existing per-content validation contract.

## Proposed association fields

- assessmentId: stable bank identifier
- contentId: existing registered session identifier
- topicId: exact authoritative topic identifier
- route: read-learn, watch-learn or build-my-skills
- programmeIds and unitIds: existing classification links
- objectiveRevision and bankRevision: versioned editorial linkage
- eligibility: pending, eligible or excluded, with reason
- editorialStatus and publication: independent approval and release gates

These fields describe a proposed association contract, not a deployed schema.

## Eligibility and controls

Exclude promotional material and urgent diagnostic interactions from beginner learning checks. Advanced content requires explicit beginner suitability review. Quick Help diagnostic answers are not learning scores. Never delay urgent safety guidance with a quiz.

Review the actual learning source, objective alignment, EN/DE accuracy, regional applicability, accessibility and evidence before approval. For external video, preserve playback, caption, rights and regional release gates. A changed objective or source triggers reassessment of linked banks. No held question content may be serialized into public assets.

ORPMS should derive inventory counts from canonical associations, distinguish unique banks from programme associations, track missing mappings, eligibility, review due dates and release status. No personal answers, persistent scores or analytics collection are authorized by this document.

## Next implementation

1. Inspect authoritative content/topic registries for all three learning routes.
2. Define and test the association schema and exact-ID resolver.
3. Reconcile existing video candidate inventory and unit plans.
4. Map article and introductory training sessions.
5. Author pilot question banks only against reviewed source objectives.
6. Integrate held preview, test accessibility and release controls before authorization.
