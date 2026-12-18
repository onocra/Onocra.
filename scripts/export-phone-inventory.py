#!/usr/bin/env python3
"""Read-only Excel export from the built phone gallery. Run from repository root."""
import argparse
import importlib.util
import json
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

spec = importlib.util.spec_from_file_location(
    "audit", Path(__file__).with_name("audit-phone-gallery.py")
)
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


def sheet(book, name, headers, rows):
    ws = book.create_sheet(name)
    ws.append(headers)
    for row in rows:
        ws.append([json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list))
                   else v for v in row])
        for cell in ws[ws.max_row]:
            if cell.data_type == "f":
                cell.data_type = "s"
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="24465B")
    for i, header in enumerate(headers, 1):
        ws.column_dimensions[get_column_letter(i)].width = max(16, min(42, len(header) + 4))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--html", type=Path, default=Path("dist/phones/gallery/index.html"))
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    if args.out.suffix.lower() != ".xlsx":
        raise ValueError("Output must be an .xlsx file")
    if args.out.resolve().is_relative_to(Path("dist").resolve()) or args.out.resolve().is_relative_to(Path("public").resolve()):
        raise ValueError("Export must remain outside public deployment directories")
    parser = audit.Gallery()
    parser.feed(args.html.read_text(encoding="utf-8"))
    parser.close()
    catalogue = json.loads(Path("src/data/phones/ONOCRA_CTS_V2_Candidate.json").read_text(encoding="utf-8"))["models"]
    expected = {m["modelId"]: m["brand"] for m in catalogue}
    if len(expected) != len(catalogue) or expected != {k: v["brand"] for k, v in parser.cards.items()}:
        raise ValueError("Gallery inventory differs from source catalogue")
    inventory, regional, technical, prices = [], [], [], []
    for model, card in sorted(parser.cards.items()):
        inventory.append([model, card["brand"], card["name"], card["condition"]])
        if set(card["cts"]) != set(audit.MARKETS):
            raise ValueError("Unexpected markets")
        for market in audit.MARKETS:
            regional.append([model, market])
            groups = {g["id"]: g["fields"] for s in card["cts"][market]["sections"] for g in s["groups"]}
            if {k: tuple(f["key"] for f in fs) for k, fs in groups.items()} != audit.GROUPS:
                raise ValueError("Unexpected CTS mapping")
            for group, fields in groups.items():
                for f in fields:
                    technical.append([model, market, group, f["key"], f.get("primary"), f.get("references", []), f.get("measurements", [])])
            for p in card["prices"][market]:
                prices.append([model, market, p["storage"], p["midpoint"], p["range"], p["reference_kind"], p["checked_on"]])
    book = Workbook()
    book.remove(book.active)
    sheet(book, "Read me", ["Item", "Value"], [
        ["Scope", "Built gallery display evidence; not raw database or approved scores"],
        ["Models", len(inventory)], ["Model markets", len(regional)],
        ["Technical rows", len(technical)], ["Displayed price rows", len(prices)],
        ["Source", str(args.html)], ["Policy", "Read-only; no availability or scoring approval implied"],
    ])
    sheet(book, "Master Inventory", ["Model ID", "Brand", "Name", "Condition"], inventory)
    sheet(book, "Regional Inventory", ["Model ID", "Market"], regional)
    sheet(book, "Technical Specifications", ["Model ID", "Market", "Group", "Field", "Primary JSON", "References JSON", "Measurements JSON"], technical)
    sheet(book, "Displayed Prices", ["Model ID", "Market", "Storage GB", "Displayed midpoint", "Range", "Reference kind", "Observed date"], prices)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    book.save(args.out)
    print(f"Exported {len(inventory)} models, {len(regional)} model markets, {len(technical)} technical rows")


if __name__ == "__main__":
    main()
