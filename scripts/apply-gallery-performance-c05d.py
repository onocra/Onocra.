"""Surgical UI/CTS integration for the committed GL-C05B baseline, without replacing full pages."""
import argparse
from pathlib import Path

GALLERY=Path('src/components/Phones/PhonesGalleryV2.astro')
CTS=Path('src/lib/criticalSpecsCTS.ts')
IMPORT='import performanceDB04 from "@/data/phones/galleryPerformanceDB04.json";\n'
OLD_FIELD='performanceDisposition: (performanceDB04.models as Record<string, Record<string, string>>)[d.id]?.[key],'
NEW_FIELD='''performanceDisposition: f.performanceDisposition,
                performanceResearchReference:
                  !primary && !references.length && !measurements.length
                    ? f.performanceResearchReference
                    : undefined,'''
CTS_IMPORT='import candidateJson from "../data/phones/ONOCRA_CTS_V2_Candidate.json";'
CTS_ADD=CTS_IMPORT+'\nimport performanceDB04 from "../data/phones/galleryPerformanceDB04.json";'
CTS_FIELD='      field,\n      existing: existing[field] ?? [],'
CTS_FIELD_NEW='''      field,
      // Editorially authorized model-level reported research, separate from
      // verified regional measurements and approved scores.
      performanceDisposition: (performanceDB04.models as Record<
        string, Record<string, string>
      >)[modelId]?.[field],
      performanceResearchReference: performanceDB04.researchDisplayAuthorized
        ? (performanceDB04.reportedReferences as Record<
            string, Record<string, string>
          >)[modelId]?.[field]
        : undefined,
      existing: existing[field] ?? [],'''
OLD_LABEL='''            if (f.performanceDisposition && !f.primary && !f.references.length && !f.measurements.length) {
              value.append(make("small", "pg-cts-status", f.performanceDisposition === "unavailable"
                ? (lang === "de" ? "Keine vergleichbare Messung verfügbar" : "No comparable measurement available")
                : (lang === "de" ? "Messdaten in Prüfung" : "Benchmark evidence under review")));
            }'''
NEW_LABEL='''            if (
              f.performanceDisposition &&
              !f.primary &&
              !f.references.length &&
              !f.measurements.length
            ) {
              const message =
                f.performanceDisposition === "unavailable"
                  ? (lang === "de"
                      ? "Keine vergleichbare Messung erfasst"
                      : "No comparable measurement recorded")
                  : f.performanceDisposition === "not-comparable"
                    ? (lang === "de"
                        ? "Gemeldete Testdaten unvollständig oder nicht vergleichbar"
                        : "Reported benchmark incomplete or not comparable")
                    : (lang === "de"
                        ? "Gemeldete Messdaten noch nicht verifiziert"
                        : "Reported benchmark — verification pending");
              if (f.performanceResearchReference) {
                value.append(
                  make(
                    "small",
                    "pg-cts-status",
                    lang === "de"
                      ? "Gemeldeter Modell-Referenzwert · nicht für diesen Markt verifiziert"
                      : "Reported model-level reference · regional applicability unverified"
                  ),
                  make("div", "pg-cts-limit", f.performanceResearchReference),
                  make(
                    "small",
                    "pg-cts-status",
                    lang === "de" ? "Nicht für GL-Bewertung verwendet" : "Not used for GL scoring"
                  )
                );
                if (f.performanceDisposition === "not-comparable")
                  value.append(make("small", "pg-cts-status", message));
              } else {
                value.append(make("small", "pg-cts-status", message));
              }
            }'''

def replace_once(s,old,new):
    if new and s.count(new)==1: return s
    if s.count(old)!=1: raise ValueError('Expected exact C05B anchor not present: '+old[:110])
    return s.replace(old,new,1)

def patch_gallery(s):
    s=replace_once(s,OLD_FIELD,NEW_FIELD)
    s=replace_once(s,OLD_LABEL,NEW_LABEL)
    if IMPORT in s:
        if s.count(IMPORT)!=1: raise ValueError('Ambiguous old Gallery import')
        s=s.replace(IMPORT,'',1)
    return s

def patch_cts(s):
    return replace_once(replace_once(s,CTS_IMPORT,CTS_ADD),CTS_FIELD,CTS_FIELD_NEW)

AUDIT=Path("scripts/audit-phone-gallery.py")
EXPORT=Path("scripts/export-phone-inventory.py")

def patch_audit(s):
    s=replace_once(s,'                        elif refs or labs:\n                            status = "supplementary_only"\n                        else:\n                            status = "missing"','                        elif refs or labs:\n                            status = "supplementary_only"\n                        elif field.get("performanceResearchReference"):\n                            status = "reported_performance_reference"\n                        elif field.get("performanceDisposition"):\n                            status = "performance_disposition_only"\n                        else:\n                            status = "missing"')
    s=replace_once(s,'                        if key in MEASURED:\n                            action = ("test_observation_present" if labs else','                        if status == "reported_performance_reference":\n                            action = "review_reported_performance"\n                        elif status == "performance_disposition_only":\n                            action = "performance_mode_b_candidate"\n                        elif key in MEASURED:\n                            action = ("test_observation_present" if labs else')
    s=replace_once(s,'                            "lab_sources": " | ".join(str(e.get("source", "")) for e in labs),','                            "lab_sources": " | ".join(str(e.get("source", "")) for e in labs),\n                            "reported_performance_reference": field.get("performanceResearchReference") or "",\n                            "performance_disposition": field.get("performanceDisposition") or "",')
    s=replace_once(s,'            "independent_test_gap": 9,','            "independent_test_gap": 9,\n            "review_reported_performance": 10,\n            "performance_mode_b_candidate": 11,')
    return s

def patch_export(s):
    s=replace_once(s,'    ap.add_argument("--out", type=Path, required=True)','    ap.add_argument("--out", type=Path, required=True)\n    ap.add_argument("--specs-only", action="store_true", help="Skip GL advancement register; export Gallery specifications only")')
    s=replace_once(s,'    inventory, regional, technical, prices = [], [], [], []','    inventory, regional, technical, prices = [], [], [], []\n    performance = []')
    s=replace_once(s,'                    technical.append([model, market, group, f["key"], f.get("primary"), f.get("references", []), f.get("measurements", [])])','                    technical.append([model, market, group, f["key"], f.get("primary"), f.get("references", []), f.get("measurements", [])])\n                    if f.get("performanceDisposition"):\n                        performance.append([model, market, f["key"], f.get("performanceDisposition"),\n                                            f.get("performanceResearchReference") or "",\n                                            "Model-level; regional applicability unverified; not approved for GL"])')
    s=replace_once(s,'    indicative_and_advancement(book, expected)','    sheet(book, "Reported Performance References", ["Model ID", "Market", "Field", "Disposition", "Displayed reported reference", "Scope and scoring"], performance)\n    if not args.specs_only:\n        indicative_and_advancement(book, expected)')
    return s

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--apply',action='store_true')
    a=p.parse_args()
    out=[]
    # Compute all edits before writing any. Preserve original line endings.
    for path,transform in [(GALLERY,patch_gallery),(CTS,patch_cts),(AUDIT,patch_audit),(EXPORT,patch_export)]:
        raw=path.read_bytes()
        s=raw.decode('utf-8-sig').replace('\r\n','\n')
        updated=transform(s)
        if transform(updated)!=updated: raise ValueError('Non-idempotent source patch')
        if updated!=s:
            data=updated.replace('\n','\r\n') if b'\r\n' in raw else updated
            out.append((path,(b'\xef\xbb\xbf' if raw.startswith(b'\xef\xbb\xbf') else b'')+data.encode('utf-8')))
    if a.apply:
        for path,data in out:
            path.write_bytes(data)
        print('PASS: CTS/Gallery research reference display and audit/export connected; existing measurements untouched.')
    else:
        if out: raise SystemExit('Run with --apply to install the two surgical source changes.')
        print('PASS: CTS and Gallery source changes present.')
if __name__=='__main__':
    main()
