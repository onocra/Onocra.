#!/usr/bin/env python3
"""Narrow, repeatable change to the E01B Step 5 integration; no layout rewrite."""
from pathlib import Path
import re
p = Path("src/pages/phones/reviews/verdict/index.astro")
s = p.read_text()
if "import { prepareRegisteredStep5GL }" in s:
    if re.search(r'kind\s*===\s*"gl"\s*\?\s*prepareRegisteredStep5GL\(ctx\)', s):
        print("R03 integration already installed.")
        raise SystemExit(0)
    raise SystemExit("Partial R03 integration: inspect source; no changes made.")
pattern = r'(import\s*\{[^{}]*\bprepareStep5Assessment\b[^{}]*\}\s*from\s*["\'][^"\']*step5AssessmentEngine["\'];)'
s, n = re.subn(pattern, r'\1\n  import { prepareRegisteredStep5GL } from "@/lib/step5GlCalibration";', s)
if n != 1:
    raise SystemExit("Unexpected E01B import: source not changed.")
pattern = r'prepareStep5Assessment\(\s*raw\s*,\s*ctx\s*,\s*kind\s*\)'
s, n = re.subn(pattern, 'kind === "gl" ? prepareRegisteredStep5GL(ctx) : prepareStep5Assessment(raw, ctx, kind)', s)
if n != 1:
    raise SystemExit("Unexpected E01B call: source not changed.")
p.write_text(s)
print("PASS: Step 5 GL now reads the R03 register; VM and layout unchanged.")
