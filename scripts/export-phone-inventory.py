#!/usr/bin/env python3
"""Read-only Excel export from the built phone gallery. Run from repository root."""
import argparse
import importlib.util
import json
import subprocess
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
        values = [json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list))
                  else v for v in row]
        if any(isinstance(v, str) and len(v) > 32767 for v in values):
            raise ValueError(f"Excel cell limit exceeded in {name}; refusing silent truncation")
        ws.append(values)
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


def raw_evidence(book, catalogue):
    specs = []
    for model in catalogue:
        for index, obs in enumerate(model.get("observations", [])):
            raw = obs.get("raw") or {}
            specs.append([
                model["modelId"], model["brand"], obs.get("market"),
                obs.get("group"), obs.get("field"), obs.get("value"),
                raw.get("source"), raw.get("checkedAt"), raw.get("evidenceKind"),
                obs.get("batch"), obs.get("publicationApproved"),
                obs.get("scoreApproved"), index + 1, obs,
            ])
    sheet(book, "CTS Candidate Evidence", [
        "Model ID", "Brand", "Market", "Group", "Field", "Value",
        "Source", "Checked at", "Evidence kind", "Batch",
        "Publication approved", "Score approved", "Observation index", "Raw JSON",
    ], specs)
    entries, configurations = [], []
    for source in ("src/data/B44_GALLERY_PRICE_FEED.json",
                   "src/data/phones/otherPhonePricingB45.json"):
        feed = json.loads(Path(source).read_text(encoding="utf-8"))
        for index, entry in enumerate(feed, 1):
            common = [source, index, entry.get("modelId"), entry.get("brand"),
                      entry.get("region"), entry.get("priceTrack"), entry.get("priceStatus")]
            configs = entry.get("configurations") or []
            entries.append(common + [entry.get("currency"), len(configs),
                                     {k: v for k, v in entry.items() if k != "configurations"}])
            for config_index, config in enumerate(configs, 1):
                configurations.append(common + [config_index] + [
                    config.get(k) for k in (
                        "storageGB", "ramGB", "amount", "currency", "referenceType",
                        "sourceUrl", "seller", "checkedOn", "validThrough", "sourceMarket",
                        "localPriceVerified", "checkoutConfirmed", "availabilityConfirmed",
                        "priceComparisonConditional",
                    )
                ] + [config])
    common_headers = ["Source file", "Entry index", "Model ID", "Brand",
                      "Market", "Track", "Price status"]
    sheet(book, "Raw Price Entries", common_headers + [
        "Currency", "Configuration count", "Entry metadata JSON",
    ], entries)
    sheet(book, "Raw Price Configurations", common_headers + [
        "Configuration index", "Storage GB", "RAM GB", "Amount", "Currency",
        "Reference type", "Source URL", "Seller", "Checked on", "Valid through",
        "Source market", "Local price verified", "Checkout confirmed",
        "Availability confirmed", "Comparison conditional", "Raw JSON",
    ], configurations)


def indicative_and_advancement(book, expected):
    source = "src/data/phones/gc07IndicativePricing.json"
    data = json.loads(Path(source).read_text(encoding="utf-8"))
    keys = [(p["modelId"], p["region"]) for p in data]
    if len(keys) != len(set(keys)) or set(keys) != {(m, r) for m in expected for r in audit.MARKETS}:
        raise ValueError("Indicative pricing inventory mismatch")
    sheet(book, "Indicative Pricing", [
        "Model ID", "Brand", "Market", "Currency", "Low", "Stored median",
        "High", "Observations", "Status", "Source file",
    ], [[p.get(k) for k in ("modelId", "brand", "region", "currency", "low",
                           "median", "high", "observations", "status")] + [source] for p in data])
    register = json.loads(subprocess.check_output(
        ["node", "scripts/extract-phone-advancement.mjs"], text=True))
    rows = []
    for field, entry in register.items():
        for lang in ("en", "de"):
            for item in entry[lang]:
                rows.append([field, entry["id"], lang, item["capability"],
                             item["model"], item.get("context"),
                             "src/components/Phones/PhonesGalleryV2.astro"])
    sheet(book, "Advanced Technology", [
        "Field", "Reference ID", "Language", "Capability", "Model",
        "Context flag", "Source file",
    ], rows)


def administrative_sheets(book, html, expected):
    control_spec = importlib.util.spec_from_file_location(
        "gallery_control", Path(__file__).with_name("build-gallery-control.py"))
    control = importlib.util.module_from_spec(control_spec)
    control_spec.loader.exec_module(control)
    parser = control.CardParser("phones")
    parser.feed(html)
    parser.close()
    if {k: v["brand"] for k, v in parser.records.items()} != expected:
        raise ValueError("Administrative inventory differs from catalogue")
    media, gaps = [], []
    for model, row in sorted(parser.records.items()):
        media.append([model, row["brand"], row["year"], row["image"],
                      "Built markup candidate presence; not file verification"])
        for market, fields in row["fields"].items():
            for field in fields["missing"]:
                gaps.append([model, row["brand"], market, "cts." + field,
                             "conditional", "Missing descriptive evidence; review classification"])
            if fields["measured"] < fields["measuredRequired"]:
                gaps.append([model, row["brand"], market, "measured-coverage",
                             "supplementary", f'{fields["measured"]}/{fields["measuredRequired"]} measured fields present'])
            if not row["prices"][market]:
                gaps.append([model, row["brand"], market, "displayed-price",
                             "conditional", "No qualifying displayed price row; review indicative coverage"])
    sheet(book, "Media Inventory", ["Model ID", "Brand", "Year",
          "Image candidate present", "Verification scope"], media)
    sheet(book, "Research Gap Candidates", ["Model ID", "Brand", "Market",
          "Field ID", "Proposed classification", "Reason"], gaps)
    controls = json.loads(Path("src/data/phones/gdm05aRegisterControls.json").read_text(encoding="utf-8"))
    sheet(book, "Research Register Template", controls["researchRegister"]["fields"], [])
    sheet(book, "Change Register Template", controls["changeRegister"]["fields"], [])
    dictionary = json.loads(Path("src/data/phones/gdm05aFieldDictionary.json").read_text(encoding="utf-8"))
    sheet(book, "Field Dictionary", ["Field ID", "Column", "Classification", "Definition JSON"],
          [[f["id"], f.get("column"), f.get("classification"), f] for f in dictionary["fields"]])
    book["Read me"].append(["Administrative registers", "Empty templates; no persisted task or change history claimed"])
    book["Read me"].append(["Research gaps", "Candidates only; not launch blockers or approved tasks"])
    book["Read me"].auto_filter.ref = book["Read me"].dimensions


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--html", type=Path, default=Path("dist/phones/gallery/index.html"))
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--specs-only", action="store_true", help="Skip GL advancement register; export Gallery specifications only")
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
    performance = []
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
                    if f.get("performanceDisposition"):
                        performance.append([model, market, f["key"], f.get("performanceDisposition"),
                                            f.get("performanceResearchReference") or "",
                                            "Model-level; regional applicability unverified; not approved for GL"])
            for p in card["prices"][market]:
                prices.append([model, market, p["storage"], p["midpoint"], p["range"], p["reference_kind"], p["checked_on"]])
    book = Workbook()
    book.remove(book.active)
    sheet(book, "Read me", ["Item", "Value"], [
        ["Scope", "Built gallery display plus CTS candidate and B44/B45 raw feed evidence; not approved scores"],
        ["Models", len(inventory)], ["Model markets", len(regional)],
        ["Technical rows", len(technical)], ["Displayed price rows", len(prices)],
        ["Source", str(args.html)], ["Policy", "Read-only; no availability or scoring approval implied"],
    ])
    sheet(book, "Master Inventory", ["Model ID", "Brand", "Name", "Condition"], inventory)
    sheet(book, "Regional Inventory", ["Model ID", "Market"], regional)
    sheet(book, "Technical Specifications", ["Model ID", "Market", "Group", "Field", "Primary JSON", "References JSON", "Measurements JSON"], technical)
    sheet(book, "Displayed Prices", ["Model ID", "Market", "Storage GB", "Displayed midpoint", "Range", "Reference kind", "Observed date"], prices)
    raw_evidence(book, catalogue)
    sheet(book, "Reported Performance References", ["Model ID", "Market", "Field", "Disposition", "Displayed reported reference", "Scope and scoring"], performance)
    if not args.specs_only:
        indicative_and_advancement(book, expected)
    administrative_sheets(book, args.html.read_text(encoding="utf-8"), expected)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    book.save(args.out)
    print(f"Exported {len(inventory)} models, {len(regional)} model markets, {len(technical)} technical rows")


if __name__ == "__main__":
    main()
