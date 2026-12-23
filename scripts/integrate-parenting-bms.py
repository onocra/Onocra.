
import json
from pathlib import Path
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/data/diagnosticsguides"
PLAN = DATA / "learningParentingUnitPlan.json"


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


plan = load(PLAN)

# 1. Authoritative BMS inventory

curricula = {
    "bmsCybersecurity.json": 14,
    "bmsDigitalSkillsAI.json": 15,
    "bmsITSupport.json": 15,
    "bmsNetworkingWiFi.json": 14,
    "bmsRobotics.json": 4,
}

inventory = {}

for filename, expected in curricula.items():
    source = load(DATA / filename)
    lessons = source["lessons"]

    assert len(lessons) == expected, filename

    for lesson in lessons:
        lesson_id = lesson["id"]
        assert lesson_id not in inventory, lesson_id
        inventory[lesson_id] = lesson

assert len(inventory) == 62

# 2. Primary lesson associations

PRIMARY = {
    "SS-01": [
        "BMS-CS-BASICS",
        "BMS-CS-BROWSE",
    ],
    "SS-02": [
        "BMS-CS-PRIVACY",
        "BMS-CS-SHARING",
    ],
    "SS-04": [
        "BMS-DA-AI-BASICS",
        "BMS-DA-AI-LIMIT",
    ],
    "SS-05": [
        "BMS-DA-AI-SAFE",
        "BMS-DA-PROMPT",
        "BMS-DA-REFINE",
    ],
    "SS-06": [
        "BMS-DA-AI-VERIFY",
    ],
    "SS-07": [
        "BMS-CS-PHISH",
        "BMS-CS-PASSWORD",
        "BMS-CS-MFA",
        "BMS-CS-PASSKEY",
        "BMS-CS-RECOVERY",
        "BMS-CS-FAKESITE",
        "BMS-CS-FAKECALL",
        "BMS-CS-RESPONSE",
    ],
    "SS-09": [
        "BMS-DA-DEV",
    ],
    "SS-14": [
        "BMS-CS-DEVICE",
        "BMS-DA-DIG-PRACTICE",
        "BMS-IT-SETUP",
        "BMS-IT-MOBILE-DIAG",
        "BMS-IT-MOBILE-APPS",
        "BMS-IT-MOBILE-BACKUP",
    ],
    "SS-15": [
        "BMS-DA-NET",
        "BMS-NW-BASICS",
        "BMS-NW-HOME",
        "BMS-NW-WIFI",
        "BMS-NW-CONFIG",
        "BMS-NW-COVERAGE",
        "BMS-NW-SECURITY",
        "BMS-NW-CONNECTION",
        "BMS-NW-DROPOUTS",
        "BMS-NW-HARDEN",
        "BMS-NW-GUEST",
        "BMS-NW-PUBLIC",
    ],
    "SS-16": [
        "BMS-DA-OS",
        "BMS-DA-FILES",
        "BMS-IT-OS",
        "BMS-IT-HARDWARE",
        "BMS-IT-DIAG",
        "BMS-IT-STORAGE",
        "BMS-IT-INSTALL",
        "BMS-IT-APP-DIAG",
        "BMS-IT-SIGNIN",
        "BMS-IT-SYNC",
    ],
}

# 3. Secondary associations

SECONDARY = {
    "SS-01": [
        "BMS-DA-NET",
        "BMS-NW-PUBLIC",
    ],
    "SS-02": [
        "BMS-CS-PASSWORD",
        "BMS-DA-FILES",
        "BMS-IT-MOBILE-APPS",
    ],
    "SS-03": [
        "BMS-CS-BROWSE",
    ],
    "SS-05": [
        "BMS-CS-SHARING",
    ],
    "SS-07": [
        "BMS-CS-BASICS",
        "BMS-IT-MOBILE-BACKUP",
        "BMS-IT-SIGNIN",
        "BMS-NW-SECURITY",
    ],
    "SS-09": [
        "BMS-IT-SETUP",
        "BMS-NW-PUBLIC",
    ],
    "SS-12": [
        "BMS-DA-AI-BASICS",
        "BMS-DA-AI-SAFE",
        "BMS-DA-AI-VERIFY",
        "BMS-DA-PROMPT",
        "BMS-DA-REFINE",
    ],
    "SS-13": [
        "BMS-DA-AI-LIMIT",
        "BMS-DA-AI-SAFE",
    ],
    "SS-14": [
        "BMS-CS-PRIVACY",
        "BMS-DA-DEV",
        "BMS-DA-OS",
        "BMS-IT-DIAG",
        "BMS-IT-STORAGE",
        "BMS-IT-APP-DIAG",
        "BMS-IT-SYNC",
    ],
    "SS-16": [
        "BMS-CS-DEVICE",
        "BMS-DA-DIG-PRACTICE",
        "BMS-NW-CONNECTION",
    ],
}

# 4. Conditional and optional enrichment

CONDITIONAL = {
    "SS-15": [
        "BMS-NW-IPDNS",
        "BMS-NW-PRACTICE",
        "BMS-NW-SPEED",
    ],
}

OPTIONAL = {
    "SS-04": [
        "BMS-RB-INTRO",
    ],
}

DEFERRED = {
    "BMS-CS-CAREERS": "technology-advancement",
    "BMS-DA-WORKFLOW": "technology-advancement",
    "BMS-DA-TOOLS": "catch-the-leap",
    "BMS-DA-ORG": "household-digital-empowerment",
    "BMS-DA-PROD-PRACTICE": "catch-the-leap",
    "BMS-IT-WORKFLOW": "technology-advancement",
    "BMS-IT-COMM": "technology-advancement",
    "BMS-IT-DOC": "technology-advancement",
    "BMS-RB-SENSORS": "technology-advancement",
    "BMS-RB-LOGIC": "technology-advancement",
    "BMS-RB-CAREERS": "technology-advancement",
}


def flatten(mapping):
    return [
        lesson_id
        for values in mapping.values()
        for lesson_id in values
    ]


primary = set(flatten(PRIMARY))
secondary = set(flatten(SECONDARY))
conditional = set(flatten(CONDITIONAL))
optional = set(flatten(OPTIONAL))
deferred = set(DEFERRED)

assert len(primary) == 47
assert len(flatten(PRIMARY)) == 47
assert secondary <= primary
assert len(conditional) == 3
assert len(optional) == 1
assert len(deferred) == 11

assert not primary & conditional
assert not primary & optional
assert not conditional & optional

selected = primary | secondary | conditional | optional

assert len(selected) == 51
assert not selected & deferred
assert selected | deferred == set(inventory)

# 5. Preserve existing parenting resources

units = plan["units"]

expected_units = {
    f"SS-{number:02d}"
    for number in range(1, 17)
}

assert len(units) == 16
assert {unit["unitId"] for unit in units} == expected_units

for mapping in (PRIMARY, SECONDARY, CONDITIONAL, OPTIONAL):
    assert set(mapping) <= expected_units

resource_groups = {
    "knowledge": ["knowledgeRecordIds"],
    "videos": [
        "contentIds",
        "sharedVideoIds",
        "conditionalVideoIds",
    ],
    "articles": ["articleIds"],
    "documents": [
        "documentResourceIds",
        "conditionalDocumentResourceIds",
    ],
    "complimentary": ["ethicalAIFreeResourceIds"],
    "courses": ["ethicalAICourseIds"],
    "premium": ["ethicalAIPremiumProductIds"],
}

expected_counts = {
    "knowledge": 40,
    "videos": 56,
    "articles": 11,
    "documents": 12,
    "complimentary": 6,
    "courses": 4,
    "premium": 3,
}


def resource_snapshot():
    return {
        unit["unitId"]: {
            field: list(unit.get(field, []))
            for fields in resource_groups.values()
            for field in fields
        }
        for unit in units
    }


def resource_counts():
    return {
        group: len({
            resource_id
            for unit in units
            for field in fields
            for resource_id in unit.get(field, [])
        })
        for group, fields in resource_groups.items()
    }


before = resource_snapshot()

assert resource_counts() == expected_counts
assert sum(expected_counts.values()) == 132

# 6. Integrate BMS candidate associations

for unit in units:
    uid = unit["unitId"]

    unit["lessonIds"] = list(PRIMARY.get(uid, []))
    unit["sharedLessonIds"] = list(SECONDARY.get(uid, []))
    unit["conditionalLessonIds"] = list(
        CONDITIONAL.get(uid, [])
    )
    unit["optionalLessonIds"] = list(
        OPTIONAL.get(uid, [])
    )

    unit["bmsAssociationStatus"] = (
        "candidate-editorial-review-required"
    )

    unit["publication"] = "held"
    unit["publicationAllowed"] = False
    unit["assessmentEligibilityGranted"] = False
    unit["automaticLaunchCredit"] = False

    associated = (
        unit["lessonIds"]
        + unit["sharedLessonIds"]
        + unit["conditionalLessonIds"]
        + unit["optionalLessonIds"]
    )

    assert len(associated) == len(set(associated)), uid
    assert set(associated) <= selected, uid

# 7. Programme governance

plan["version"] = "DG-LCE-04B.4D.3E.9"

plan["bmsAssociationPolicy"] = {
    "reuseAuthoritativeLessonIds": True,
    "preserveOriginalCurriculumClassification": True,
    "preserveExistingAssessments": True,
    "preserveExistingLearningContent": True,
    "candidateAssociationsOnly": True,
    "fullInstructionalReviewRequired": True,
    "parentingContextReviewRequired": True,
    "beginnerSuitabilityReviewRequired": True,
    "regionalReviewRequired": True,
    "bilingualReviewRequired": True,
    "accessibilityReviewRequired": True,
    "safeguardingReviewRequired": True,
    "assessmentCompatibilityReviewRequired": True,
    "conditionalLessonsRequireSuitabilityReview": True,
    "optionalLessonsAreEnrichmentOnly": True,
    "respectSchoolManagedDeviceRestrictions": True,
    "respectAuthorizedAdministratorControls": True,
    "minimumDirectContactAge": 16,
    "under16Delivery": "parents-guardians",
    "youth16To17": "separate-safeguarding-review",
    "urgentGuidanceIndependentOfAssessment": True,
    "urgentGuidanceIndependentOfRegistration": True,
    "urgentGuidanceIndependentOfPayment": True,
    "duplicateLessonDevelopment": False,
    "duplicateAssessmentDevelopment": False,
    "automaticAssessmentEligibility": False,
    "automaticLaunchCredit": False,
    "publicationAuthorized": False,
}

plan["deferredBmsLessonCandidates"] = [
    {
        "lessonId": lesson_id,
        "proposedProgramme": programme,
        "status": "future-reconciliation-required",
        "publicationAllowed": False,
    }
    for lesson_id, programme in DEFERRED.items()
]

plan["publication"] = "held"

# 8. Final integrity validation

assert resource_snapshot() == before
assert resource_counts() == expected_counts

lesson_fields = [
    "lessonIds",
    "sharedLessonIds",
    "conditionalLessonIds",
    "optionalLessonIds",
]

integrated = {
    lesson_id
    for unit in units
    for field in lesson_fields
    for lesson_id in unit[field]
}

assert integrated == selected
assert len(integrated) == 51

assert all(
    unit["publication"] == "held"
    and unit["publicationAllowed"] is False
    and unit["assessmentEligibilityGranted"] is False
    and unit["automaticLaunchCredit"] is False
    for unit in units
)

brand_counts = Counter(
    lesson_id.split("-")[1]
    for lesson_id in integrated
)

assert dict(brand_counts) == {
    "CS": 13,
    "DA": 11,
    "IT": 12,
    "NW": 14,
    "RB": 1,
}

total_resources = (
    sum(resource_counts().values())
    + len(integrated)
)

assert total_resources == 183

# 9. Write only the parenting programme register

PLAN.write_text(
    json.dumps(
        plan,
        ensure_ascii=False,
        indent=2,
    ) + "\n",
    encoding="utf-8",
)

# 10. Integration report

print("DG-LCE-04B.4D.3E.9: PASS")
print(f"Authoritative BMS inventory: {len(inventory)}")
print(f"Parenting units: {len(units)}")
print(f"Regular BMS candidates: {len(primary)}")
print(f"Conditional BMS candidates: {len(conditional)}")
print(f"Optional BMS candidates: {len(optional)}")
print(f"Distinct BMS candidates: {len(integrated)}")
print(f"Deferred BMS lessons: {len(deferred)}")

print("\nBMS candidates by curriculum:")

for prefix in ("CS", "DA", "IT", "NW", "RB"):
    print(f"  {prefix}: {brand_counts[prefix]}")

print("\nParenting unit BMS associations:")

for unit in units:
    count = sum(
        len(unit[field])
        for field in lesson_fields
    )
    print(f"  {unit['unitId']}: {count}")

print("\nPreviously integrated resources: 132")
print(f"Total resource candidates: {total_resources}")
print("Existing resource associations: PRESERVED")
print("Original BMS curricula: UNCHANGED")
print("Existing assessments: UNCHANGED")
print("Publication: HELD")
print("Automatic launch credit: DISABLED")
