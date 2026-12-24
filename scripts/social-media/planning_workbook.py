"""SMD-04B local Excel interchange. No network, D1 writes or release authority."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import zipfile
import xml.etree.ElementTree as ET

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.utils.exceptions import InvalidFileException

ROOT = Path(__file__).resolve().parents[2]
VERSION = "SMD-04B-V1.0"
MAX_FILE = 2_000_000
MAX_EXPANDED = 12_000_000
MAX_ROWS, MAX_COLS = 1200, 16
HEADER = ("slot_id", "date", "category", "package", "source_system", "source_id")
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$")
SOURCES = {
    "LFA": ("functions/_lib/latest-article-register.json", "records", "id"),
    "DG": ("src/data/diagnosticsguides/library.json", "resources", "resourceId"),
}


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def digest(value):
    return hashlib.sha256(canonical(value)).hexdigest()


def planning(start, root=ROOT):
    code = """import {calendar,CATEGORIES,TEMPLATES,MEDIA,PLANNING_VERSION}
from './functions/_lib/social-media-planning.js';
process.stdout.write(JSON.stringify({slots:calendar(process.argv[1]),categories:CATEGORIES,
templates:TEMPLATES,media:MEDIA,version:PLANNING_VERSION}));"""
    result = subprocess.run(["node", "--input-type=module", "-e", code, start],
                            cwd=root, capture_output=True, encoding="utf-8", timeout=15, check=True)
    return json.loads(result.stdout)


def source_snapshot(root=ROOT):
    rows, hashes = [], {}
    for system, (path, key, id_key) in SOURCES.items():
        data = json.loads((root / path).read_text(encoding="utf-8-sig"))
        hashes[system] = digest(data)
        seen = set()
        for item in data[key]:
            ident = item[id_key]
            if not isinstance(ident, str) or not ID.fullmatch(ident) or ident in seen:
                raise ValueError(f"Invalid or duplicate source identifier in {system}")
            seen.add(ident)
            title = item.get("title", "")
            state = item.get("kind" if system == "LFA" else "status", "unverified")
            if not all(isinstance(v, str) and len(v) <= 500 and not any(ord(c)<32 for c in v) for v in (title,state)):
                raise ValueError(f"Invalid source metadata in {system}")
            rows.append((system, ident, title, state, "reference only — release held"))
    rows.sort(key=lambda r: (r[0], r[1]))
    if len(rows) >= MAX_ROWS:
        raise ValueError("Source catalogue exceeds workbook scope")
    return rows, hashes


def matrices(start, root=ROOT):
    plan = planning(start, root)
    sources, hashes = source_snapshot(root)
    fingerprint = digest({"plan": plan, "source_hashes": hashes, "contract": VERSION})
    readme = [
        ("ONOCRA.TECH", "Editorial planning workbook"),
        ("Contract", VERSION), ("Plan version", plan["version"]),
        ("First Monday", start), ("Snapshot SHA-256", fingerprint),
        ("Instructions", "Edit only source_system and source_id on Assignments. Leave both blank for unassigned."),
        ("Source systems", "LFA articles and DG document library only; no other system accepted."),
        ("Approval", "Reference existence does not establish clearance; everything remains held."),
        ("Refresh", "Export a fresh workbook after any source or plan revision; do not edit snapshot or reference sheets."),
    ]
    categories = [("id","English","German draft","count","period","review_days","state")]
    categories += [(c["id"],c["en"],c["de"],c["count"],c["period"],c["reviewDays"],c["state"]) for c in plan["categories"]]
    templates = [("id","locale","platform","format","copy","media","state")]
    templates += [(t["id"],t["locale"],t["platform"],t["format"],t["copy"],t["media"],t["state"]) for t in plan["templates"]]
    media = [("id","dimensions","English","German draft","rights","state")]
    media += [(m["id"],m["dimensions"],m["en"],m["de"],m["rights"],m["state"]) for m in plan["media"]]
    assignments = [HEADER] + [(s["id"],s["date"],s["category"],s["kind"],None,None) for s in plan["slots"]]
    return {"Readme":readme,"Assignments":assignments,
            "Sources":[("system","source_id","title","source_status","release_boundary")]+sources,
            "Categories":categories,"Templates":templates,"Media":media}, fingerprint


def export_workbook(start, target, root=ROOT):
    target = Path(target)
    if target.suffix.lower() != ".xlsx":
        raise ValueError("Export requires .xlsx")
    sheets, fingerprint = matrices(start, root)
    wb = Workbook()
    wb.remove(wb.active)
    for name, matrix in sheets.items():
        ws = wb.create_sheet(name)
        for values in matrix:
            ws.append(values)
        # All strings are literal; even source titles cannot become spreadsheet formulas.
        for row in ws.iter_rows():
            for cell in row:
                if isinstance(cell.value, str):
                    cell.data_type = "s"
                cell.font = Font(name="Calibri", size=11, color="244638")
                cell.alignment = Alignment(vertical="center", wrap_text=True)
        for cell in ws[1]:
            cell.fill = PatternFill("solid", fgColor="245C46")
            cell.font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        ws.freeze_panes = "A2"
        if name != "Readme":
            ws.auto_filter.ref = ws.dimensions
        widths = {"Readme":[24,96],"Assignments":[29,16,16,17,22,35],
                  "Sources":[16,40,65,24,36],"Categories":[14,46,49,12,14,16,18],
                  "Templates":[33,12,16,50,79,28,18],"Media":[24,18,38,38,16,18]}
        for i,width in enumerate(widths[name],1):
            ws.column_dimensions[get_column_letter(i)].width=width
        if name=="Assignments":
            for row in ws.iter_rows(min_row=2,min_col=5,max_col=6):
                for cell in row:
                    cell.fill=PatternFill("solid", fgColor="E3F0E3")
                    cell.number_format="@"
        for i in range(2,ws.max_row+1):
            ws.row_dimensions[i].height=36 if name in ("Readme","Sources","Templates","Categories") else 22
    wb.active=1
    # Exclusive creation: never replace an existing workbook accidentally.
    with target.open("xb") as stream:
        wb.save(stream)
    return fingerprint


def inspect_zip(raw):
    if len(raw)>MAX_FILE:
        raise ValueError("Workbook exceeds file size limit")
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        members=archive.infolist()
        names=[m.filename for m in members]
        if len(members)>100 or len(names)!=len(set(names)) or sum(m.file_size for m in members)>MAX_EXPANDED:
            raise ValueError("Workbook archive exceeds limits or contains duplicate members")
        allowed=re.compile(r"(?:\[Content_Types\]\.xml|_rels/\.rels|docProps/(?:app|core|custom)\.xml|xl/(?:workbook\.xml|styles\.xml|sharedStrings\.xml|calcChain\.xml|theme/theme1\.xml|_rels/workbook\.xml\.rels|worksheets/sheet[1-6]\.xml))")
        for member in members:
            name=member.filename
            if not allowed.fullmatch(name) or member.flag_bits&1:
                raise ValueError("Unsupported or encrypted workbook component")
            xml=archive.read(member).decode("utf-8-sig")
            if "\x00" in xml or re.search(r"<!\s*(?:DOCTYPE|ENTITY)",xml,re.I):
                raise ValueError("Unsafe XML declaration")
            element=ET.fromstring(xml)
            for node in element.iter():
                tag=node.tag.rsplit("}",1)[-1]
                if tag=="Relationship" and node.get("TargetMode","").lower()=="external":
                    raise ValueError("External workbook relationships prohibited")
                if tag=="Override" and ("macroEnabled" in node.get("ContentType","") or "vba" in node.get("ContentType","").lower()):
                    raise ValueError("Macros prohibited")
                if name.startswith("xl/worksheets/") and tag=="c":
                    ref=node.get("r","")
                    match=re.fullmatch(r"([A-P])([1-9][0-9]{0,3})",ref)
                    if not match or int(match.group(2))>MAX_ROWS:
                        raise ValueError("Worksheet cell outside permitted dimensions")
                if name.startswith("xl/worksheets/") and tag in ("f","formula","formula1","formula2","mergeCell","hyperlink","oleObject","drawing","dataValidation","conditionalFormatting"):
                    raise ValueError("Formulas, merged cells, links and embedded assets prohibited")


def preview_workbook(start, path, root=ROOT):
    # File size checked before reading; parsing and validation are strictly local.
    with Path(path).open("rb") as stream:
        raw=stream.read(MAX_FILE+1)
    inspect_zip(raw)
    expected,fingerprint=matrices(start,root)
    wb=load_workbook(io.BytesIO(raw),data_only=False,keep_links=False,read_only=False)
    if wb.sheetnames!=list(expected) or any(w.sheet_state!="visible" for w in wb):
        raise ValueError("Workbook sheets missing, renamed, reordered or hidden")
    if len(wb.defined_names)>0 or any(len(w.defined_names)>0 for w in wb):
        raise ValueError("Defined names are unsupported")
    errors=[];proposals=[]
    source_ids={(r[0],r[1]) for r in expected["Sources"][1:]}
    for name, matrix in expected.items():
        ws=wb[name]
        if ws.max_row!=len(matrix) or ws.max_column!=len(matrix[0]):
            errors.append(f"{name}: unexpected table dimensions");continue
        for i, baseline in enumerate(matrix,1):
            cells=[ws.cell(i,j) for j in range(1,len(matrix[0])+1)]
            values=tuple(c.value for c in cells)
            if any(c.data_type in ("f","e") or c.hyperlink or c.comment for c in cells):
                errors.append(f"{name} row {i}: unsupported cell");continue
            if name!="Assignments" or i==1:
                if values!=baseline:
                    errors.append(f"{name} row {i}: read-only data or snapshot changed; refresh workbook")
                continue
            if values[:4]!=baseline[:4]:
                errors.append(f"Assignments row {i}: protected slot fields changed");continue
            system,ident=values[4:6]
            if system is None and ident is None:
                continue
            if not isinstance(system,str) or not isinstance(ident,str) or not ID.fullmatch(ident) or (system,ident) not in source_ids:
                errors.append(f"Assignments row {i}: unknown, incomplete or invalid source reference");continue
            proposals.append({"slot_id":baseline[0],"source_system":system,"source_id":ident,
                              "source_reference_exists":True,"source_release_verified":False,"state":"draft-held"})
    wb.close()
    return {"contract":VERSION,"start":start,"snapshot_sha256":fingerprint,
            "workbook_sha256":hashlib.sha256(raw).hexdigest(),"valid":not errors,
            "errors":errors,"proposals":proposals if not errors else [],
            "commit_allowed":False,"publication_allowed":False}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="action",required=True)
    for name in ("export","preview"):
        p=sub.add_parser(name);p.add_argument("--start",required=True);p.add_argument("--workbook",required=True)
        if name=="preview":p.add_argument("--report",required=True)
    args=parser.parse_args()
    try:
        if args.action=="export":
            print("Held workbook exported; snapshot:",export_workbook(args.start,args.workbook))
            return 0
        report=preview_workbook(args.start,args.workbook)
        if Path(args.report).suffix.lower()!=".json":
            raise ValueError("Preview report must be .json")
        with Path(args.report).open("x",encoding="utf-8") as output:
            json.dump(report,output,ensure_ascii=False,indent=2)
            output.write("\n")
        print("Draft preview:",len(report["proposals"]),"valid assignments;",len(report["errors"]),"errors; no commit")
        return 0 if report["valid"] else 2
    except (OSError,ValueError,KeyError,zipfile.BadZipFile,ET.ParseError,InvalidFileException,subprocess.SubprocessError) as exc:
        print(f"Workbook held: {type(exc).__name__}. Check the local file, date and source registers.",file=sys.stderr)
        return 2


if __name__=="__main__":
    sys.exit(main())
