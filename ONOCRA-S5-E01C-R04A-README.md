# ONOCRA S5-E01C-R04A V1.0 — Gallery-to-GL mapping and coverage audit
Checkpoint: 75e9e0df, R03 committed and pushed. 21 December 2026.

## Purpose
Reuse existing Gallery and CTS technical data, not duplicate the 147-phone database or manually re-research it. Map all six GL assessment areas and all 24 weighted fields precisely to GDM05A/CTS and B53, retaining sustained performance and video capability as descriptive-only fields. The read-only auditor consumes the current built Step 5 JSON payload and B54 Gallery feed in addition to archived candidate, supplementary, B45, B53, DB03 and R03 research files. It never modifies source data, promotes evidence, computes public scores, activates production, or changes GL/VM presentation.

## Installation and execution
In /workspaces/Onocra-CPV2 on onocra/cp-v2-step4-checkpoint, with R03 installed:
```bash
git log -1 --oneline
tar -tzf ONOCRA-S5-E01C-R04A-Mapping.tar.gz
tar -xzf ONOCRA-S5-E01C-R04A-Mapping.tar.gz
pnpm exec prettier --write src/data/phones/step5GlGalleryMapR04A.json
python3 scripts/audit-step5-gl-gallery-r04a.py --out /tmp/ONOCRA-R04A
cat /tmp/ONOCRA-R04A/r04a-summary.json
```
The auditor requires the most recent successful build at dist/phones/reviews/verdict/index.html and dist/data/phones/gallery-feed.json; the R03 build is adequate if no source changes occurred afterward. If those files are missing or stale, build again first; do not silently fall back to archive coverage. This code uses only Python 3 standard library. The optional --archive-only command audits source JSON but cannot establish live coverage or variant property presence.

If PASS, upload /tmp/ONOCRA-R04A/r04a-summary.json, r04a-pilot-pairs.csv and r04a-pilot-evidence.json (or archive that directory). Archive results in this package are from the earlier supplied source snapshot, not the current Codespace.

## Output definitions
- r04a-summary.json: counts by area/field/brand, status, input hashes, seven pair readiness counts, count of model-market records with exact Step 5 variant property present/missing (not variant verified).
- r04a-model-market-fields.csv: one row per model, market and weighted criterion; target scope, source count, evidence lane, exact variant property if available, review requirement. All scores held.
- r04a-pilot-pairs.csv: seven ordered R02 pairs x 24 criteria; both sides' reference status, exact stored variant properties and next check.
- r04a-pilot-evidence.json: pilot source-linked raw value, URL, source lane, target labels, available method/configuration/date/limits. Includes alternative evidence without selecting a winner.

Target-labelled-reference = source-linked reference carrying the target market label in a source/research projection. This is **not** verified applicability. Other-or-unconfirmed-scope = only source references without this target label. No-source-linked-reference = none in the audited inputs. Values or references from repeated source layers are not independently corroborated evidence. Different values can describe different endpoints or modes; this is a review signal, not proven conflict.

## Control gates
Exact 24-row and 100-weight consistency with R03; 14 CTS groups and two unweighted fields; exact GDM resolver paths; no duplicate identity; baseline archive counts; strict match of actual Step 5, CTS and Gallery B54 model IDs/brands/market keys. Unknown/missing records do not trigger source assumptions. R03 registry approval remains separate. If catalogue identity mismatch occurs, stop and reconcile it instead of changing the expected model count to force PASS.

## Archive-only findings
147 models, six brands, three markets. 10,584 weighted model-market-field cells. 3,613 target-labelled, 2,018 other/unconfirmed scope, 4,953 without linked references in **this archive**. Some live Apple/Samsung baseline modules were absent from the supplied snapshot; so the archive's missing count is NOT the current Gallery gap count. 118/168 pilot rows have references on both sides; 53/168 are target-labelled on both sides. None is a reviewed score. B53 single/multi, GPU and both Wi-Fi revisions remain separate; no unapproved quantitative endpoint has been selected.

## Local verification
Archive audit passed on actual supplied records, exact mapping and weights. A synthetic built-payload fixture validated runtime extraction, exact variant-property presence count and no scoring activation; removing a feed model triggered the expected identity hold. Current Codespace production payload still needs audit; the package is read-only and adds no runtime imports or route changes.

## Next
R04-B reconcile exact regional SKU codes and source-market scope for the seven pilots first. R04-C validate independent methods, variants and protocol, resolve tracked evidence conflicts. R04-D approved pilot judgments only after rubric review. No mass-fill or production activation based solely on reference counts.
