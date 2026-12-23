
import json
from pathlib import Path
from collections import Counter

ROOT = Path("src/data/diagnosticsguides")


def load(name):
    return json.loads(
        (ROOT / name).read_text(encoding="utf-8-sig")
    )


elderly = load("learningElderlyContentGaps.json")
checks = load("learningConsolidatedCheckPlan.json")

units = checks["unitChecks"]
sessions = checks["sessionCandidates"]

assert len(units) == 43
assert len(sessions) == 232

unit_ids = {u["unitId"] for u in units}
elderly_gaps = elderly["records"]

assert len(elderly_gaps) == 12

priorities = [
    (
        "LC-GAP-001", "SS-08", "P0",
        "Cyberbullying, exploitation and serious safety incidents"
    ),
    (
        "LC-GAP-002", "SS-13", "P1",
        "AI companions and emotional wellbeing"
    ),
    (
        "LC-GAP-003", "SS-11", "P1",
        "Social media and emotional wellbeing"
    ),
    (
        "LC-GAP-004", "SS-10", "P1",
        "Healthy screen habits and family agreements"
    ),
    (
        "LC-GAP-005", "SS-03", "P1",
        "Safe gaming and online interactions"
    ),
    (
        "LC-GAP-006", "HDE-01", "P1",
        "Practical smartphone and tablet guidance"
    ),
    (
        "LC-GAP-007", "HDE-02", "P1",
        "Safe household internet and Wi-Fi"
    ),
    (
        "LC-GAP-008", "HDE-03", "P1",
        "Practical computer and laptop guidance"
    ),
    (
        "LC-GAP-009", "HDE-04", "P1",
        "Household digital security"
    ),
    (
        "LC-GAP-010", "HDE-05", "P1",
        "Backups and everyday productivity"
    ),
]

records = []

for gap_id, uid, priority, title in priorities:
    assert uid in unit_ids, f"Unknown unit: {uid}"

    candidates = [
        {
            "resourceId": s["resourceId"],
            "resourceType": s["resourceType"],
        }
        for s in sessions
        if any(
            a["unitId"] == uid
            for a in s["associations"]
        )
    ]

    records.append({
        "gapId": gap_id,
        "unitId": uid,
        "title": title,
        "priority": priority,
        "classification": "editorial-coverage-review",
        "confirmedContentDeficiency": False,
        "existingResourceCandidates": candidates,
        "reviewExistingResourcesFirst": True,
        "newContentDevelopmentAuthorized": False,
        "status": "editorial-review-required",
        "publication": "held",
        "publicationAllowed": False,
        "automaticLaunchCredit": False,
    })

launch_programmes = [
    "elderly-digital-independence",
    "seed-sapling",
    "household-digital-empowerment",
    "catch-the-leap",
]

gates = []

for programme in launch_programmes:
    for ownership in ["onocra", "third-party"]:
        gates.append({
            "programmeId": programme,
            "ownership": ownership,
            "minimumApprovedCoveragePercent": 40,
            "requiredResourceCount": None,
            "approvedResourceCount": None,
            "approvedCoveragePercent": None,
            "status": "not-yet-demonstrated",
            "launchAuthorized": False,
        })

readiness = []

for unit in units:
    uid = unit["unitId"]
    programme = unit["programmeId"]

    candidates = [
        s for s in sessions
        if any(
            a["unitId"] == uid
            for a in s["associations"]
        )
    ]

    readiness.append({
        "unitId": uid,
        "programmeId": programme,
        "sessionCandidateCount": len(candidates),
        "resourceCategories": dict(Counter(
            s["resourceType"] for s in candidates
        )),
        "editorialApprovalVerified": False,
        "assessmentApprovalVerified": False,
        "bilingualReviewVerified": False,
        "accessibilityReviewVerified": False,
        "publicationAllowed": False,
        "publication": "held",
    })

result = {
    "version": "LC-03C",
    "status": "editorial-readiness-planning",
    "publication": "held",
    "publicationAllowed": False,
    "policy": {
        "scopeFrozen": True,
        "learningUnitCount": 43,
        "sessionCandidateCount": 232,
        "reuseExistingContentFirst": True,
        "duplicateContentDevelopment": False,
        "newCurriculumExpansion": False,
        "minimumDirectContactAge": 16,
        "under16Delivery": "parents-guardians",
        "urgentGuidanceRequiresAssessment": False,
        "urgentGuidanceRequiresPayment": False,
        "technologyAdvancementLaunchGate": False,
        "automaticLaunchCredit": False,
        "publicationAuthorized": False,
        "languages": ["en", "de"],
        "markets": ["US", "UK", "DE"],
    },
    "existingElderlyGapRegister": {
        "source": "learningElderlyContentGaps.json",
        "recordCount": len(elderly_gaps),
        "preserveOriginalPriorities": True,
        "preserveOriginalRecords": True,
    },
    "additionalEditorialPriorities": records,
    "launchGates": gates,
    "unitReadiness": readiness,
    "deferredDevelopment": [
        "Advanced question banks",
        "Additional technology advancement courses",
        "Professional certification",
        "Nonessential supplementary content",
        "Additional premium products",
    ],
}

assert len(readiness) == 43
assert len(gates) == 8
assert len(records) == 10

output = ROOT / "learningConsolidatedReadiness.json"

output.write_text(
    json.dumps(result, indent=2, ensure_ascii=False) + "\n",
    encoding="utf-8"
)

print("LC-03C: PASS")
print("Learning units:", len(readiness))
print("Session candidates:", len(sessions))
print("Existing elderly gaps:", len(elderly_gaps))
print("Additional editorial priorities:", len(records))
print("Launch gates:", len(gates))
print("Launch threshold: 40 percent")
print("Curriculum expansion: DISABLED")
print("Publication: HELD")
print("Generated:", output)
