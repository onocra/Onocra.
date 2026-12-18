#!/usr/bin/env python3
"""Validate the private workbook against source records before deployment."""
import argparse
import importlib.util
import json
from pathlib import Path

from openpyxl import load_workbook

spec = importlib.util.spec_from_file_location(
    "audit", Path(__file__).with_name("audit-phone-gallery.py"))
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate(path):
    catalogue = json.loads(Path("src/data/phones/ONOCRA_CTS_V2_Candidate.json").read_text(encoding="utf-8"))["models"]
    models = {m["modelId"]: m["brand"] for m in catalogue}
    markets = {(m, r) for m in models for r in audit.MARKETS}
    fields = {(m, r, g, f) for m, r in markets for g, fs in audit.GROUPS.items() for f in fs}
    book = load_workbook(path, read_only=True, data_only=False)
    try:
        names = ["Read me", "Master Inventory", "Regional Inventory",
                 "Technical Specifications", "Displayed Prices", "CTS Candidate Evidence",
                 "Raw Price Entries", "Raw Price Configurations", "Indicative Pricing",
                 "Advanced Technology", "Media Inventory", "Research Gap Candidates",
                 "Research Register Template", "Change Register Template", "Field Dictionary"]
        require(book.sheetnames == names, "Unexpected worksheet contract")

        def rows(name):
            return list(book[name].iter_rows(min_row=2, values_only=True))

        def keys(name, indices, expected):
            actual = [tuple(row[i] for i in indices) for row in rows(name)]
            require(len(actual) == len(expected) and set(actual) == expected,
                    name + " identity or count mismatch")

        keys("Master Inventory", (0, 1), set(models.items()))
        keys("Regional Inventory", (0, 1), markets)
        keys("Technical Specifications", (0, 1, 2, 3), fields)
        keys("Indicative Pricing", (0, 2), markets)
        keys("Media Inventory", (0, 1), set(models.items()))
        require(len(rows("CTS Candidate Evidence")) == sum(len(m.get("observations", [])) for m in catalogue),
                "CTS observation count mismatch")
        feeds = [json.loads(Path(p).read_text(encoding="utf-8")) for p in
                 ("src/data/B44_GALLERY_PRICE_FEED.json", "src/data/phones/otherPhonePricingB45.json")]
        require(len(rows("Raw Price Entries")) == sum(map(len, feeds)), "Price entry count mismatch")
        require(len(rows("Raw Price Configurations")) == sum(len(e.get("configurations") or []) for feed in feeds for e in feed),
                "Price configuration count mismatch")
        require(bool(rows("Advanced Technology")), "Empty technology register")
        for name in ("Research Register Template", "Change Register Template"):
            require(not rows(name), "Unexpected persisted records in " + name)
        for ws in book:
            require(all(cell.data_type != "f" for row in ws.iter_rows() for cell in row),
                    "Unexpected formula in " + ws.title)
    finally:
        book.close()
    print(f"Validated {len(models)} models, {len(markets)} regional records, {len(fields)} technical rows, 15 sheets")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("workbook", type=Path)
    validate(ap.parse_args().workbook)
