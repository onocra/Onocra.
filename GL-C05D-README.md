# GL-C05D — Gallery performance integration
Target: local GL-C05B worktree onocra/gallery-performance-v1, commit fb2251d6.

Based on the user's final publication instruction: display workbook-reported
model-level research on previously empty benchmark rows. It is not a verified
regional SKU specification or score. Existing CTS primary values, references,
independent measurements, pricing, and all GL/VM scoring are unchanged.

- 147 model identities; 441 market identities; 2,646 baseline spec fields.
- 441 model-level benchmark records; 626 structured reported observations.
- 417 model-level reported-reference records (1,056 previously empty market
  benchmark cells in the workbook baseline). 24 model-level fields have no
  comparable numeric reference in the selected workbook; status shown instead.
- 331 fields have potentially comparable candidate observations for review; 86
  incomplete/incompatible; 24 no comparable measurement recorded. These are
  dispositions, not verification results.
- Some reports are missing exact source URLs or exact regional applicability.
  No source, standalone GPU confirmation, 20-loop protocol, market eligibility
  or scoring approval is inferred. All original candidate text is retained;
  structured extraction is conservative and does not reconstruct missing values.
- Separate numerical research register and display register; no direct GL scoring.
  Display authorization is distinct from verified-specification approval.
- Audit/export include reported research separately, so it is not mistaken for
  an empty research cell. New --specs-only option skips the GL register export.

## Install
Extract this ZIP into the C05B repository root. Run from that root:
1. python scripts/apply-gallery-performance-c05d.py --apply
2. python scripts/test-gallery-performance-c05d.py --workbook PATH_TO_MASTER_XLSX
3. Run the full Astro build and validate the generated HTML:
   python scripts/test-gallery-performance-c05d.py --workbook PATH_TO_MASTER_XLSX --html dist/phones/gallery/index.html

The old C05B importer writes V1.0 dispositions only; never rerun it after C05D.
The new integrate-gallery-performance.py reproduces both supplied registers.
The patcher requires exact previous source anchors and is idempotent; it changes
only the CTS/Gallery/audit/export blocks. Do not bypass missing-anchor or baseline
mismatch failures.

## Validation in preparation workspace
PASS: all original workbook rows re-read; C05C original text cross-check;
catalogue identity; deterministic regeneration; parser unit regressions;
source patch idempotence; Python compilation; synthetic Gallery HTML covering
all 1,323 market benchmark slots and preservation of the workbook baseline.
Actual local Astro build, real generated HTML verification, PR and deployment
are pending because the Windows worktree is not available in this workspace.
