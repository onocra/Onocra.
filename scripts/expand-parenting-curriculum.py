import json
from pathlib import Path
from collections import Counter

path = Path(
    "src/data/diagnosticsguides/learningParentingUnitPlan.json"
)

knowledge_path = Path(
    "src/data/ONOCRA_DP04_Digital_Parenting_Knowledge_Base_V1.json"
)

plan = json.loads(path.read_text(encoding="utf-8-sig"))
knowledge = json.loads(knowledge_path.read_text(encoding="utf-8-sig"))

assert plan["version"] == "DG-LCE-03D"
assert plan["programme"] == "seed-sapling"
assert plan["publication"] == "held"
assert plan["audience"] == "parents-guardians"

units = plan["units"]

assert len(units) == 6
assert {u["unitId"] for u in units} == {
    f"SS-{i:02d}" for i in range(1, 7)
}

original_videos = {
    u["unitId"]: list(u["contentIds"])
    for u in units
}

assert sum(map(len, original_videos.values())) == 12

additions = [
    (
        "SS-07",
        "Family account security, scams and account recovery",
        "digital-safety",
    ),
    (
        "SS-08",
        "Cyberbullying, online exploitation and serious safety incidents",
        "digital-safety",
    ),
    (
        "SS-09",
        "First devices, age-appropriate readiness and digital independence",
        "digital-wellbeing",
    ),
    (
        "SS-10",
        "Healthy screen habits, gaming balance and family agreements",
        "digital-wellbeing",
    ),
    (
        "SS-11",
        "Social media, online relationships and emotional wellbeing",
        "digital-wellbeing",
    ),
    (
        "SS-12",
        "AI-assisted learning, ethical boundaries and academic integrity",
        "responsible-ai",
    ),
    (
        "SS-13",
        "AI companions, emotional attachment and responsible relationships",
        "responsible-ai",
    ),
    (
        "SS-14",
        "Smartphone and tablet management for families",
        "parental-empowerment",
    ),
    (
        "SS-15",
        "Safe home internet, Wi-Fi and connected devices",
        "parental-empowerment",
    ),
    (
        "SS-16",
        "Computers, school technology and safe software management",
        "parental-empowerment",
    ),
]

for unit_id, title, pillar in additions:
    units.append({
        "unitId": unit_id,
        "title": title,
        "pillar": pillar,
        "contentIds": [],
        "questionTarget": {
            "min": 3,
            "max": 5,
        },
        "publication": "held",
    })

mapping = {
    "SS-01": ["IN06", "SE10"],
    "SS-02": ["PH06", "PH08", "SE09"],
    "SS-03": ["CO04", "CO05", "CO06"],
    "SS-04": [],
    "SS-05": [],
    "SS-06": ["CO08"],
    "SS-07": ["SE01", "SE02", "SE08"],
    "SS-08": ["SE03", "SE04", "SE05", "SE06"],
    "SS-09": ["PH01", "PH09"],
    "SS-10": ["PH02", "IN09", "CO10"],
    "SS-11": ["PH05"],
    "SS-12": ["CO07"],
    "SS-13": ["SE07"],
    "SS-14": ["PH03", "PH04", "PH07", "PH10"],
    "SS-15": [
        "IN01", "IN02", "IN03", "IN04",
        "IN05", "IN07", "IN08", "IN10",
    ],
    "SS-16": ["CO01", "CO02", "CO03", "CO09"],
}

records = knowledge["records"]
knowledge_ids = {r["id"] for r in records}

mapped_ids = [
    ref
    for refs in mapping.values()
    for ref in refs
]

assert len(records) == 40
assert len(knowledge_ids) == 40
assert len(mapped_ids) == 40
assert len(set(mapped_ids)) == 40
assert set(mapped_ids) == knowledge_ids

urgent_ids = {
    r["id"] for r in records
    if r["priority"] == "urgent"
}

assert urgent_ids == {
    "SE03", "SE04", "SE05", "SE06"
}

for unit in units:
    uid = unit["unitId"]

    unit["knowledgeRecordIds"] = mapping[uid]
    unit["secondaryKnowledgeRecordIds"] = []
    unit["urgentKnowledgeRecordIds"] = [
        ref for ref in mapping[uid]
        if ref in urgent_ids
    ]

    unit["associationStatus"] = (
        "candidate-editorial-review-required"
    )

    unit["publicationAllowed"] = False
    unit["assessmentEligibilityGranted"] = False
    unit["automaticLaunchCredit"] = False

    assert unit["publication"] == "held"

    if uid in original_videos:
        assert unit["contentIds"] == original_videos[uid]

plan["version"] = "DG-LCE-04B.4D.2B"
plan["status"] = "expanded-curriculum-editorial-review-required"

plan["pillars"] = [
    {
        "id": "digital-safety",
        "title": "Digital Safety & Protection",
    },
    {
        "id": "digital-wellbeing",
        "title": "Digital Wellbeing & Family Relationships",
    },
    {
        "id": "responsible-ai",
        "title": "Responsible & Ethical AI",
    },
    {
        "id": "parental-empowerment",
        "title": "Parental Digital Empowerment",
    },
]

plan["knowledgeSource"] = {
    "dataset": "ONOCRA_DP04_Digital_Parenting_Knowledge_Base_V1",
    "path": knowledge_path.as_posix(),
    "referenceField": "id",
    "primaryAssociationUnique": True,
    "secondaryAssociationsAllowed": True,
    "preserveOriginalMetadata": True,
    "duplicateKnowledgeContent": False,
}

plan["curriculumPolicy"] = {
    "reuseExistingContentFirst": True,
    "preserveExistingUnitIds": True,
    "preserveExistingVideoAssociations": True,
    "candidateAssociationsOnly": True,
    "minimumDirectContactAge": 16,
    "under16Delivery": "parents-guardians",
    "youth16To17": "separate-safeguarding-review",
    "regionalReviewRequired": True,
    "bilingualReviewRequired": True,
    "safeguardingReviewRequired": True,
    "accessibilityReviewRequired": True,
    "urgentGuidanceIndependentOfAssessment": True,
    "urgentGuidanceIndependentOfRegistration": True,
    "urgentGuidanceIndependentOfPayment": True,
    "publicationAuthorized": False,
    "automaticAssessmentEligibility": False,
    "automaticLaunchCredit": False,
}

counts = Counter(u["pillar"] for u in units)

assert len(units) == 16
assert len({u["unitId"] for u in units}) == 16
assert counts == {
    "digital-safety": 5,
    "digital-wellbeing": 3,
    "responsible-ai": 5,
    "parental-empowerment": 3,
}

assert sum(len(u["contentIds"]) for u in units) == 12

path.write_text(
    json.dumps(plan, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)

print("DG-LCE-04B.4D.2B: PASS")
print("Learning units:", len(units))
print("Pillars:", dict(counts))
print("Original video associations preserved: 12")
print("Unique primary knowledge references:", len(mapped_ids))
print("Urgent safeguarding references:", len(urgent_ids))
print("Audience: parents-guardians")
print("Publication: HELD")
print("Assessment eligibility: NOT GRANTED")
print("Automatic launch credit: DISABLED")
