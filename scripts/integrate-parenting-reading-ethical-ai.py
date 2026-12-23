import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/data/diagnosticsguides"

PLAN = DATA / "learningParentingUnitPlan.json"
LIBRARY = DATA / "library.json"
ARTICLES = ROOT / "functions/_lib/latest-article-register.json"
CATALOGUE = (
    ROOT / "src/components/DigitalParenting/EthicalAIPhase1.astro"
)

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))

plan = read_json(PLAN)
library = read_json(LIBRARY)
articles = read_json(ARTICLES)
catalogue = CATALOGUE.read_text(encoding="utf-8")

article_ids = {r["id"] for r in articles["records"]}
document_ids = {r["resourceId"] for r in library["resources"]}

catalogue_ids = set(
    re.findall(r'\bid:\s*"([^"]+)"', catalogue)
)

course_ids = {
    "EAI-T01",
    "EAI-T02",
}

assert course_ids <= catalogue_ids

for filename in [
    "ethicalAIHomework.json",
    "ethicalAIWellbeing.json",
]:
    course = read_json(DATA / filename)
    course_ids.add(course["id"])

free_ids = {
    "toolkit", "f01", "f02",
    "f03", "f04", "f05",
}

premium_ids = {
    "EAI-P01", "EAI-P02", "EAI-P03",
}

assert free_ids <= catalogue_ids
assert premium_ids <= catalogue_ids
assert len(course_ids) == 4

ARTICLE_MAP = {
    "SS-01": ["LFA-008"],
    "SS-02": ["LFA-011"],
    "SS-07": [
        "LFA-008", "LFA-009",
        "LFA-010", "LFA-012",
    ],
    "SS-09": ["LFA-001"],
    "SS-14": ["LFA-001", "LFA-011"],
    "SS-16": [
        "LFA-003", "LFA-004",
        "LFA-005", "LFA-006",
        "LFA-007",
    ],
}

DOCUMENT_MAP = {
    "SS-14": [
        "device-migration-secure-transfer",
        "imei-registry-anti-theft",
        "performance-recovery-cache",
        "smartphone-troubleshooting-master-matrix",
        "tablet-troubleshooting-archive",
        "tablet-troubleshooting-matrix",
    ],
    "SS-15": [
        "onocra-guide-router-vs-mesh-vs-access-points-vs-extender",
        "onocra-guide-which-home-internet-type-fits-my-home",
        "onocra-guide-broadband-speed-upload-latency-jitter-peak-time-consistency",
        "onocra-guide-wifi-generations-explained-wifi-4-5-6-6e-7",
        "onocra-guide-what-happens-in-a-power-cut-ont-modem-router-fwa-satellite",
    ],
}

CONDITIONAL_DOCUMENT_MAP = {
    "SS-15": [
        "onocra-guide-public-ip-cgnat-ipv6-port-forwarding-remote-access",
    ],
}

FREE_MAP = {
    "SS-04": ["toolkit", "f05"],
    "SS-05": ["toolkit", "f01", "f02", "f03"],
    "SS-06": ["toolkit"],
    "SS-08": ["toolkit", "f01", "f03", "f04"],
    "SS-09": ["toolkit", "f05"],
    "SS-12": ["toolkit", "f02", "f03", "f05"],
    "SS-13": ["toolkit"],
}

COURSE_MAP = {
    "SS-04": ["EAI-T01"],
    "SS-05": ["EAI-T01", "EAI-T02", "EAI-T03"],
    "SS-06": ["EAI-T01", "EAI-T03"],
    "SS-08": ["EAI-T02", "EAI-T04"],
    "SS-11": ["EAI-T04"],
    "SS-12": ["EAI-T03"],
    "SS-13": ["EAI-T04"],
}

PREMIUM_MAP = {
    "SS-04": ["EAI-P01"],
    "SS-05": ["EAI-P01", "EAI-P02", "EAI-P03"],
    "SS-08": ["EAI-P02"],
    "SS-09": ["EAI-P01"],
    "SS-10": ["EAI-P03"],
    "SS-12": ["EAI-P01", "EAI-P03"],
    "SS-13": ["EAI-P03"],
}

def distinct(mapping):
    return {
        resource_id
        for values in mapping.values()
        for resource_id in values
    }

units = plan["units"]
unit_ids = {u["unitId"] for u in units}

assert len(units) == 16
assert unit_ids == {
    f"SS-{i:02d}" for i in range(1, 17)
}

mappings = [
    ("articleIds", ARTICLE_MAP, article_ids),
    ("documentResourceIds", DOCUMENT_MAP, document_ids),
    (
        "conditionalDocumentResourceIds",
        CONDITIONAL_DOCUMENT_MAP,
        document_ids,
    ),
    ("ethicalAIFreeResourceIds", FREE_MAP, free_ids),
    ("ethicalAICourseIds", COURSE_MAP, course_ids),
    (
        "ethicalAIPremiumProductIds",
        PREMIUM_MAP,
        premium_ids,
    ),
]

for field, mapping, authoritative_ids in mappings:
    assert set(mapping) <= unit_ids, field

    missing = distinct(mapping) - authoritative_ids

    assert not missing, (
        f"{field}: unresolved references {sorted(missing)}"
    )

    for values in mapping.values():
        assert len(values) == len(set(values)), field

assert len(distinct(ARTICLE_MAP)) == 11

all_documents = (
    distinct(DOCUMENT_MAP)
    | distinct(CONDITIONAL_DOCUMENT_MAP)
)

assert len(all_documents) == 12
assert len(distinct(FREE_MAP)) == 6
assert len(distinct(COURSE_MAP)) == 4
assert len(distinct(PREMIUM_MAP)) == 3

assert not (
    distinct(DOCUMENT_MAP)
    & distinct(CONDITIONAL_DOCUMENT_MAP)
)

original_knowledge = {
    u["unitId"]: list(u["knowledgeRecordIds"])
    for u in units
}

video_fields = [
    "contentIds",
    "sharedVideoIds",
    "conditionalVideoIds",
]

original_videos = {
    u["unitId"]: {
        field: list(u.get(field, []))
        for field in video_fields
    }
    for u in units
}

knowledge_ids = {
    item
    for values in original_knowledge.values()
    for item in values
}

video_ids = {
    item
    for fields in original_videos.values()
    for values in fields.values()
    for item in values
}

assert len(knowledge_ids) == 40
assert len(video_ids) == 56

for unit in units:
    uid = unit["unitId"]

    for field, mapping, _ in mappings:
        unit[field] = list(mapping.get(uid, []))

    unit["readingAssociationStatus"] = (
        "candidate-editorial-review-required"
    )

    unit["ethicalAIAssociationStatus"] = (
        "candidate-editorial-review-required"
    )

    unit["premiumResourceRole"] = "optional-enrichment"

    unit["publication"] = "held"
    unit["publicationAllowed"] = False
    unit["assessmentEligibilityGranted"] = False
    unit["automaticLaunchCredit"] = False

    assert unit["knowledgeRecordIds"] == original_knowledge[uid]

    for field in video_fields:
        assert (
            unit.get(field, [])
            == original_videos[uid][field]
        )

plan["version"] = "DG-LCE-04B.4D.3D.9"

plan["readingAndEthicalAIPolicy"] = {
    "reuseAuthoritativeResourceIds": True,
    "preserveOriginalContent": True,
    "preserveExistingReviewSchedules": True,
    "preserveExistingAssessmentQuestions": True,
    "preserveExistingCommercialClassification": True,
    "candidateAssociationsOnly": True,
    "fullContentReviewRequired": True,
    "regionalReviewRequired": True,
    "bilingualReviewRequired": True,
    "accessibilityReviewRequired": True,
    "safeguardingReviewRequired": True,
    "conditionalDocumentsRequireSuitabilityReview": True,
    "existingCourseChecksRequireCompatibilityReview": True,
    "premiumResourcesOptional": True,
    "premiumPurchaseRequiredForCoreLearning": False,
    "urgentGuidanceIndependentOfPayment": True,
    "urgentGuidanceIndependentOfRegistration": True,
    "urgentGuidanceIndependentOfAssessment": True,
    "minimumDirectContactAge": 16,
    "under16Delivery": "parents-guardians",
    "youth16To17": "separate-safeguarding-review",
    "duplicateResourceDevelopment": False,
    "automaticAssessmentEligibility": False,
    "automaticLaunchCredit": False,
    "publicationAuthorized": False,
}

plan["deferredEthicalAICourseIds"] = ["EAI-T05"]

assert "EAI-T05" in catalogue
assert "EAI-T05" not in distinct(COURSE_MAP)

plan["publication"] = "held"

total = (
    len(knowledge_ids)
    + len(video_ids)
    + len(distinct(ARTICLE_MAP))
    + len(all_documents)
    + len(distinct(FREE_MAP))
    + len(distinct(COURSE_MAP))
    + len(distinct(PREMIUM_MAP))
)

assert total == 132

PLAN.write_text(
    json.dumps(plan, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)

print("DG-LCE-04B.4D.3D.9: PASS")
print("Parenting units:", len(units))
print("DP04 knowledge records:", len(knowledge_ids))
print("Video candidates:", len(video_ids))
print("Article candidates:", len(distinct(ARTICLE_MAP)))
print("Document candidates:", len(all_documents))
print("Complimentary resources:", len(distinct(FREE_MAP)))
print("Ethical AI courses:", len(distinct(COURSE_MAP)))
print("Optional premium products:", len(distinct(PREMIUM_MAP)))
print("Total resource candidates:", total)
print("Deferred course: EAI-T05")
print("Publication: HELD")
print("Automatic launch credit: DISABLED")
