import json
from pathlib import Path
from collections import Counter

base = Path("src/data/diagnosticsguides")
path = base / "learningParentingUnitPlan.json"

def load(p):
    return json.loads(p.read_text(encoding="utf-8-sig"))

plan = load(path)
inventory = load(base / "learningAssessmentInventory.json")

assert plan["version"] == "DG-LCE-04B.4D.2B"
assert plan["publication"] == "held"

units = plan["units"]
assert len(units) == 16

source_ids = [
    v["id"]
    for p in sorted(base.glob("video*.json"))
    for v in load(p)["videos"]
]

inventory_ids = {
    r["contentId"] for r in inventory["records"]
}

assert len(source_ids) == 107
assert len(set(source_ids)) == 107
assert set(source_ids) == inventory_ids

original = {
    u["unitId"]: list(u["contentIds"])
    for u in units
}

assert sum(map(len, original.values())) == 12

shared = {
    "SS-01": [
        "VID-CS-CISA-4",
    ],
    "SS-02": [
        "VID-CS-APPLE-SAFETY",
        "VID-SUP-APPLE-FINDMY",
        "VID-DA-SHARE",
    ],
    "SS-03": [],
    "SS-04": [],
    "SS-05": [
        "VID-SUP-AI-DRAFT",
    ],
    "SS-06": [
        "VID-DA-KIKA-AI",
    ],
    "SS-07": [
        "VID-CS-CISA-PHISH",
        "VID-CS-CISA-PW",
        "VID-CS-CISA-MFA",
        "VID-CS-FTC-TECH",
        "VID-CS-FTC-REPORT",
        "VID-CS-FTC-ID",
        "VID-CS-FTC-BREACH",
        "VID-CS-UK-STORY",
        "VID-CS-BSI-PASSKEY",
        "VID-CS-BSI-MFA",
        "VID-CS-BSI-PHISH",
        "VID-CS-VZ-SHOP",
        "VID-CS-GOOGLE-PASSKEY",
        "VID-SUP-BSI-DEVICE",
        "VID-SUP-POLICE-CALL",
        "VID-SUP-FBI-RANSOMWARE",
    ],
    "SS-08": [],
    "SS-09": [
        "VID-SUP-APPLE-RESET",
    ],
    "SS-10": [
        "VID-SUP-ESAFETY-FAMILY",
        "VID-SUP-ESAFETY-GAMING",
    ],
    "SS-11": [
        "VID-SUP-ESAFETY-FAMILY",
    ],
    "SS-12": [
        "VID-DA-AI-INTRO",
        "VID-DA-AI-RESP",
        "VID-DA-PROMPT",
        "VID-DA-HALLUCINATIONS",
    ],
    "SS-13": [],
    "SS-14": [
        "VID-SUP-APPLE-CHILD",
        "VID-SUP-ESAFETY-CONTROLS",
        "VID-SUP-APPLE-FINDMY",
        "VID-SUP-APPLE-RESET",
        "VID-SUP-BSI-DEVICE",
        "VID-SUP-SAMSUNG-BACKUP",
        "VID-SUP-BSI-BACKUP",
        "VID-CS-CISA-UPDATE",
        "VID-IT-IPHONE-TRANSFER",
        "VID-IT-ANDROID-TRANSFER",
        "VID-IT-SAMSUNG-DE",
        "VID-IT-ICLOUD",
        "VID-IT-UPDATE",
    ],
    "SS-15": [
        "VID-NW-FRITZ-WIFI",
        "VID-NW-TELEKOM-POS",
        "VID-NW-TELEKOM-HOME",
        "VID-NW-FRITZ-GUEST",
        "VID-NW-PUBLIC",
        "VID-SUP-TELEKOM-DIAG",
        "VID-SUP-ESAFETY-CONTROLS",
    ],
    "SS-16": [
        "VID-IT-TIME-MACHINE",
        "VID-CS-CISA-UPDATE",
        "VID-SUP-BSI-BACKUP",
        "VID-SUP-FBI-RANSOMWARE",
        "VID-SUP-CHROMEBOOK-CHARGE",
        "VID-DA-OS",
        "VID-DA-SHARE",
        "VID-DA-ORGANISE",
        "VID-DA-COMPUTER-COURSE",
    ],
}

conditional = {
    "SS-15": ["VID-NW-SOHO"],
    "SS-16": [
        "VID-IT-INSTALL",
        "VID-IT-LICENSE",
    ],
}

all_selected = set()

for unit in units:
    uid = unit["unitId"]

    core = original[uid]
    extra = shared[uid]
    enrichment = conditional.get(uid, [])

    refs = core + extra + enrichment

    assert len(refs) == len(set(refs)), uid
    assert set(refs) <= inventory_ids, uid

    unit["sharedVideoIds"] = extra
    unit["conditionalVideoIds"] = enrichment

    unit["videoAssociationStatus"] = (
        "candidate-editorial-review-required"
    )

    unit["publication"] = "held"
    unit["publicationAllowed"] = False
    unit["assessmentEligibilityGranted"] = False
    unit["automaticLaunchCredit"] = False

    assert unit["contentIds"] == original[uid]

    all_selected.update(refs)

assert len(all_selected) == 56, len(all_selected)

plan["version"] = "DG-LCE-04B.4D.3B.7"

plan["videoAssociationPolicy"] = {
    "preserveOriginalCoreAssociations": True,
    "preserveOriginalClassification": True,
    "preserveExistingAssessments": True,
    "reuseAuthoritativeVideoIds": True,
    "candidateAssociationsOnly": True,
    "fullViewingRequired": True,
    "regionalPlaybackReviewRequired": True,
    "bilingualAccessibilityReviewRequired": True,
    "beginnerSuitabilityReviewRequired": True,
    "safeguardingReviewRequired": True,
    "conditionalResourcesRequireAdaptationReview": True,
    "publicationAuthorized": False,
    "automaticAssessmentEligibility": False,
    "automaticLaunchCredit": False,
}

path.write_text(
    json.dumps(plan, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)

print("DG-LCE-04B.4D.3B.7: PASS")
print("Authoritative video inventory:", len(inventory_ids))
print("Learning units:", len(units))
print("Original video associations:", sum(map(len, original.values())))
print("Unique parenting video candidates:", len(all_selected))
print("Additional distinct candidates:", len(all_selected) - 12)
print("Conditional enrichment resources: 3")
print("Publication: HELD")

for unit in units:
    print(
        unit["unitId"],
        "core:", len(unit["contentIds"]),
        "shared:", len(unit["sharedVideoIds"]),
        "conditional:", len(unit["conditionalVideoIds"]),
    )
