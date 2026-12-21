# S5-E01C-R05B.11 — GL-only technical baseline preview

## Owner decision and boundary

On 21 December 2026 the owner approved R05B.8 for internal pilot use
only, and approved a separately labelled, evidence-approved factory-new
technical model reference when the Gallery offers a refurbished model.
Neither decision approves any specific product evidence, score, or public release.

This branch adds a GL-only resolver and presentation, not a production calibration.
The technical baseline register is empty. The R03 register remains draft.
A separate baseline may become eligible only with exact ordered models, market,
storage, variant identifiers and their source URLs, a reviewed condition rationale,
a named reviewer, valid dates (maximum 90 days), and evidence and publication
approval. No inferred regional variant, automatic reversal, or condition relabel.
R03 continues to validate every pair and observation separately.

The Gallery shelf and condition, price/checkout calculation, condition-based full
GL index, VM, radar and composite verdict are unchanged. A complete independent
technical baseline is labelled separately; it is not substituted into those
scores. Partial preview requires all 21 core criteria and at least 87/100 of the
fixed weights. Omitted supplementary tests are named. Evidence weight is not a
performance score. Invalid or missing core evidence prevents numeric preview.

## First pilot: P03 — Pixel 9a versus Pixel 8a, US

The current Gallery lifecycle treats Pixel 8a as refurbished and Pixel 9a as new.
The B45 source catalogue does not supply their US regional model identifiers:
`otherPhoneCatalogueB45.ts` sets `regionalVariants: {}` for its devices.
The original verdict context takes regional identifiers only from those
catalogue records and sets a condition track only if both offers agree.

Remaining tasks:
1. Verify the exact US model-number and matched storage for both devices from
   primary evidence. Do not infer variant IDs from a country suffix or brand.
2. Reconcile criterion-level evidence and equivalent test protocols, including
   factory-new CPU, GPU and endurance. Verify support end dates.
3. Review and approve each of the 21 mandatory rows under R05B.8; keep
   unsupported supplementary tests held. Preserve validity and provenance.
4. Obtain separate named evidence and publication approval before filling
   the baseline register or activating live scores in the R03 register.
5. Validate the Step 5 UI and report in both languages, light/dark and mobile;
   run formatting, lint, type checking and full Astro build before merging.

The only numerical results exercised in this patch are synthetic tests.
