
import json
from pathlib import Path
from collections import Counter

ROOT = Path("src/data/diagnosticsguides")
OUTPUT = ROOT / "learningConsolidatedCheckPlan.json"


def load(name):
    return json.loads(
        (ROOT / name).read_text(encoding="utf-8-sig")
    )


elderly = load("learningElderlyUnitPlan.json")
parenting = load("learningParentingUnitPlan.json")
technology = load("learningTechnologyUnitPlan.json")
inventory = load("learningAssessmentInventory.json")
elderly_checks = load("learningElderlyCheckPlan.json")

video_index = {
    r["contentId"]: r
    for r in inventory["records"]
}

lesson_index = {}
for path in ROOT.glob("bms*.json"):
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    for lesson in data.get("lessons", []):
        lesson_index[lesson["id"]] = lesson

groups = [
    ("elderly-digital-independence", elderly["units"]),
    ("seed-sapling", parenting["units"]),
    ("catch-the-leap", technology["units"]),
    (
        None,
        technology.get("additionalProgrammeUnits", [])
    ),
]

existing_unit_checks = {
    r["unitId"]: r
    for r in elderly_checks["unitChecks"]
}

units = []
sessions = {}
missing = set()


def add_resource(kind, resource_id, unit_id, programme, role):
    key = f"{kind}:{resource_id}"

    if kind == "video":
        source = video_index.get(resource_id)
        if source is None:
            missing.add(key)
        assessment_id = (source or {}).get("assessmentId")
        treatment = (
            "reuse-existing-assessment"
            if assessment_id
            else "question-authoring-review-required"
        )
    elif kind == "lesson":
        source = lesson_index.get(resource_id)
        if source is None:
            missing.add(key)
        assessment_id = (source or {}).get("assessmentId")
        treatment = "review-existing-lesson-assessment"
    elif kind == "ethical-ai-course":
        assessment_id = None
        treatment = "preserve-existing-course-assessment"
    else:
        assessment_id = None
        treatment = "content-and-assessment-review-required"

    if key not in sessions:
        sessions[key] = {
            "resourceId": resource_id,
            "resourceType": kind,
            "assessmentId": assessment_id,
            "assessmentTreatment": treatment,
            "associations": [],
            "questionTarget": {"min": 3, "max": 5},
            "publication": "held",
            "publicationAllowed": False,
            "automaticLaunchCredit": False,
        }

    association = {
        "unitId": unit_id,
        "programmeId": programme,
        "role": role,
    }

    if association not in sessions[key]["associations"]:
        sessions[key]["associations"].append(association)


fields = {
    "contentIds": ("video", "core-candidate"),
    "sharedVideoIds": ("video", "shared-candidate"),
    "conditionalVideoIds": ("video", "conditional"),
    "lessonIds": ("lesson", "core-candidate"),
    "sharedLessonIds": ("lesson", "shared-candidate"),
    "conditionalLessonIds": ("lesson", "conditional"),
    "optionalLessonIds": ("lesson", "optional"),
    "articleIds": ("article", "core-candidate"),
    "documentResourceIds": ("document", "core-candidate"),
    "conditionalDocumentResourceIds": (
        "document", "conditional"
    ),
    "ethicalAIFreeResourceIds": (
        "ethical-ai-resource", "candidate"
    ),
    "ethicalAICourseIds": (
        "ethical-ai-course", "candidate"
    ),
    "knowledgeRecordIds": (
        "parenting-knowledge", "core-candidate"
    ),
    "secondaryKnowledgeRecordIds": (
        "parenting-knowledge", "shared-candidate"
    ),
}

for default_programme, programme_units in groups:
    for unit in programme_units:
        uid = unit["unitId"]
        programme = unit.get("programmeId", default_programme)

        optional = programme == "technology-advancement"

        units.append({
            "unitId": uid,
            "programmeId": programme,
            "existingCheckPlanId": (
                existing_unit_checks.get(uid, {})
                .get("planningId")
            ),
            "checkRole": "supplementary",
            "questionFormat": (
                "optional-reflection"
                if optional
                else "yes-no-preferred"
            ),
            "questionTarget": {"min": 3, "max": 5},
            "mandatoryBeginnerLearning": False,
            "status": "editorial-review-required",
            "publication": "held",
            "publicationAllowed": False,
        })

        advanced = set(unit.get("advancedVideoIds", []))

        for field, (kind, role) in fields.items():
            for rid in unit.get(field, []):
                effective_role = role

                if optional or rid in advanced:
                    effective_role = "optional-progression"

                add_resource(
                    kind, rid, uid, programme, effective_role
                )

        cross = unit.get("crossDomainResources", {})

        for field, kind in [
            ("contentIds", "video"),
            ("lessonIds", "lesson"),
        ]:
            for rid in cross.get(field, []):
                add_resource(
                    kind, rid, uid, programme,
                    "cross-domain-review-required"
                )

# Preserve existing elderly session planning references.
for candidate in elderly_checks.get("sessionCandidates", []):
    kind = candidate["resourceType"]
    rid = candidate["resourceId"]

    for uid in candidate.get("unitIds", []):
        add_resource(
            kind, rid, uid,
            "elderly-digital-independence",
            "existing-elderly-plan"
        )

assert len(units) == 43, "Unexpected unit count"
assert len({u["unitId"] for u in units}) == 43
assert not missing, f"Missing references: {sorted(missing)}"

result = {
    "version": "LC-03B",
    "status": "consolidated-planning-review-required",
    "publication": "held",
    "publicationAllowed": False,
    "policy": {
        "formativeOnly": True,
        "reuseExistingAssessments": True,
        "preserveExistingAssessmentIds": True,
        "duplicateAssessmentDevelopment": False,
        "yesNoPreferredForBeginners": True,
        "immediateSupportiveFeedback": True,
        "unlimitedRetries": True,
        "passFailGrading": False,
        "certification": False,
        "personalDataCollection": False,
        "minimumDirectContactAge": 16,
        "under16Delivery": "parents-guardians",
        "youth16To17": "separate-safeguarding-review",
        "urgentGuidanceRequiresAssessment": False,
        "quickHelpRequiresAssessment": False,
        "premiumPurchaseRequired": False,
        "advancedContentMandatoryForBeginners": False,
        "bilingualReviewRequired": True,
        "accessibilityReviewRequired": True,
        "sourceContentReviewRequired": True,
        "automaticLaunchCredit": False,
        "publicationAuthorized": False,
        "languages": ["en", "de"],
        "markets": ["US", "UK", "DE"],
        "timeLimit": None,
    },
    "existingElderlyCheckPlan": "learningElderlyCheckPlan.json",
    "unitChecks": units,
    "sessionCandidates": list(sessions.values()),
}

OUTPUT.write_text(
    json.dumps(result, indent=2, ensure_ascii=False) + "\n",
    encoding="utf-8"
)

print("LC-03B: PASS")
print("Units:", len(units))
print("Distinct session candidates:", len(sessions))
print("Missing video/lesson references:", len(missing))
print("Resource categories:")

for kind, count in sorted(Counter(
    r["resourceType"] for r in sessions.values()
).items()):
    print(f"  {kind}: {count}")

print("Publication: HELD")
print("Generated:", OUTPUT)
