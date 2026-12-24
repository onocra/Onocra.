#!/usr/bin/env python3
"""Read-only GL evidence mapping; exports a review queue, never R03 approvals."""
import argparse
import csv
import json
import hashlib
import re
from pathlib import Path
from collections import Counter, defaultdict
from html.parser import HTMLParser
from urllib.parse import urlsplit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--root", type=Path, default=Path.cwd())
parser.add_argument("--out", type=Path, required=True)
parser.add_argument("--archive-only", action="store_true",
                    help="Audit JSON archive; do not claim live catalogue or variant verification.")
args = parser.parse_args()
root = args.root
data = root / "src/data/phones"
out = args.out.resolve()
out.mkdir(parents=True, exist_ok=True)
MARKETS = ("US", "UK", "DE")
BRANDS = ("Apple", "Samsung", "Google", "Xiaomi", "Motorola", "Nothing")
hashes = {}

def load(path):
    raw = path.read_bytes()
    hashes[str(path.relative_to(root)) if path.is_relative_to(root) else str(path)] = hashlib.sha256(raw).hexdigest()
    return json.loads(raw)

def read(name):
    return load(data / (name + ".json"))

def require(ok, message):
    if not ok:
        raise SystemExit("HOLD: " + message)

def index(items, key):
    result = {}
    for item in items:
        ident = item[key]
        require(ident not in result, f"duplicate {key}: {ident}")
        result[ident] = item
    return result

def text(value):
    if isinstance(value, list):
        return " / ".join(filter(None, (text(x) for x in value)))
    if isinstance(value, bool) or not isinstance(value, (str, int, float)):
        return ""
    value = str(value).strip()
    if re.match(r"^(unknown|not verified|not documented|not disclosed|not located|not established|research pending|not recorded|unverified|unavailable|missing|pending|n/a|—)(?:$|[ .:;])", value, re.I):
        return ""
    return value

def source_url(value):
    if not isinstance(value, str):
        return ""
    try:
        u = urlsplit(value)
        if u.scheme == "https" and u.hostname and not u.username and not u.password and not u.port:
            return value
    except ValueError:
        pass
    return ""

class Payload(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.active = False
        self.count = 0
        self.chunks = []
    def handle_starttag(self, tag, attrs):
        if tag == "script" and dict(attrs).get("id") == "data" and dict(attrs).get("type") == "application/json":
            self.active = True
            self.count += 1
    def handle_endtag(self, tag):
        if tag == "script":
            self.active = False
    def handle_data(self, value):
        if self.active:
            self.chunks.append(value)

mapping = read("step5GlGalleryMapR04A")
register = read("step5GlCalibrationRegisterR03")
cts = read("ONOCRA_CTS_V2_Candidate")
gdm = read("gdm05aFieldDictionary")
b53 = read("phoneBenchmarkEvidenceB53")
rules = index(mapping["rows"], "field")
dictionary = index(gdm["fields"], "id")
groups = {f:g["id"] for g in cts["groups"] for f in g["fields"]}
require(len(cts["groups"]) == 14 and len(groups) == 26, "CTS schema changed")
require(len(rules)==24 and set(rules)==set(register["rules"]), "R03/R04 criterion mismatch")
require(mapping["rubricVersion"]==register["rubricVersion"], "rubric version mismatch")
require(set(groups)-set(rules)=={"sustained","videoCapability"}, "descriptive-only field mismatch")
area_weights = Counter()
for k,r in rules.items():
    rr=register["rules"][k]
    require(all(r[x]==rr[x] for x in ("area","weight","basis","mode","groupId")), f"R03 mapping drift {k}")
    require(groups[k]==r["groupId"] and dictionary[r["galleryDictionaryId"]].get("gl") is True, f"CTS/GDM mapping drift {k}")
    require(dictionary[r["galleryDictionaryId"]]["path"]==r["galleryResolver"], f"resolver drift {k}")
    area_weights[r["area"]]+=r["weight"]
require(dict(area_weights)==mapping["areaWeights"] and sum(area_weights.values())==100, "invalid area weights")
catalogue=index(cts["models"],"modelId")
require(all(m["brand"] in BRANDS for m in catalogue.values()), "unexpected catalogue brand")
require(len(catalogue)==cts["summary"]["modelCount"], "archive count mismatch")
require(Counter(m["brand"] for m in catalogue.values())==cts["summary"]["brandCounts"],"archive brand count mismatch")
live = {}
feed = {}
payload = {}
if not args.archive_only:
    path=root/"dist/phones/reviews/verdict/index.html"
    raw=path.read_bytes()
    hashes[str(path.relative_to(root))]=hashlib.sha256(raw).hexdigest()
    p=Payload()
    p.feed(raw.decode("utf-8"))
    require(p.count==1,"expected one Step 5 JSON payload; run the current production build")
    payload=json.loads("".join(p.chunks))
    live=index([d for d in payload["devices"] if d.get("category")=="phones" and d.get("brand") in BRANDS], "id")
    b54=load(root/"dist/data/phones/gallery-feed.json")
    require(b54["schema"]=="ONOCRA-PHONE-GALLERY-FEED-V1","unexpected B54 feed schema")
    feed=index(b54["models"],"id")
    require(set(live)==set(catalogue)==set(feed),"live, CTS and B54 model IDs differ; reconcile inventory before pilot")
    require(set(payload["ctsComparison"])==set(catalogue),"Step 5 CTS projection mismatch")
    for mid,m in catalogue.items():
        require(live[mid]["brand"]==feed[mid]["brand"]==m["brand"],"brand mismatch "+mid)
        require(set(feed[mid]["regions"])==set(MARKETS),"B54 market mismatch "+mid)
        require(set(payload["ctsComparison"][mid])==set(MARKETS),"Step 5 market mismatch "+mid)

# References are collected, not converted into R03 observations.
refs=defaultdict(list)
skips=Counter()
layer_counts=Counter()
unmatched=Counter()
def add(mid, field, value, source, layer, target_markets=(), **extra):
    if field not in rules:
        return
    if mid not in catalogue:
        unmatched[layer]+=1
        return
    value=text(value)
    source=source_url(source)
    if not value or not source:
        skips[layer]+=1
        return
    markets=sorted(set(m for m in target_markets if m in MARKETS))
    # Markets are labels for review only; never infer verified regional equivalence.
    refs[mid,field].append(dict(value=value,source=source,layer=layer,markets=markets,**extra))
    layer_counts[layer]+=1

for mid,model in catalogue.items():
    for e in model["observations"]:
        raw=e.get("raw") or {}
        targets=[e.get("market")]+(raw.get("targetMarkets") or [])
        add(mid,e["field"],e["value"],raw.get("source") or raw.get("Source URL"),"CTS-candidate",targets,
            note=raw.get("limit") or "",method=raw.get("evidenceKind") or "",checkedOn=raw.get("checkedAt"),batch=e.get("batch"))
for suffix in "ABCDEFG":
    for e in read("ctsSupplementB6704"+suffix):
        add(e["modelId"],e["field"],e["value"],e.get("source"),"CTS-supplement-"+suffix,(),
            note=e.get("limit") or "",checkedOn=e.get("checkedAt"))
for name in ("gallerySavedEvidenceDB03","galleryResearchDB03B","galleryResearchDB03C"):
    for e in read(name):
        add(e["modelId"],e["field"],e["value"],e.get("source"),name,e.get("markets") or [],
            note=e.get("limit") or "",checkedOn=e.get("checkedOn"))
for model in read("otherPhonesB45"):
    for market, specs in [(None,model.get("specs",{}))]+list(model.get("regionalSpecs",{}).items()):
        for key,e in specs.items():
            if not isinstance(e,dict):
                continue
            field={"processor":"chipset","video":"videoCapability"}.get(key,key)
            add(model["id"],field,e.get("value"),e.get("sourceUrl") or e.get("source"),"B45-source", [market] if market else [e.get("sourceScope")],
                note=e.get("note") or e.get("sourceScope") or "",checkedOn=e.get("checkedAt"))
metric_map={m:r["field"] for r in rules.values() for m in r["benchmarkMetrics"]}
require(b53["schema"]=="ONOCRA-B53-MEASUREMENTS","B53 schema mismatch")
for model in b53["models"]:
    require(model["modelId"] in catalogue and model["brand"]==catalogue[model["modelId"]]["brand"],"B53 identity mismatch")
    for metric, e in model["measurements"].items():
        if metric in metric_map:
            add(model["modelId"],metric_map[metric],e["value"],e["sourceUrl"],"B53-measurement",(),
                method=metric,configuration=e.get("testedConfiguration"),checkedOn=b53.get("checkedOn"))
for e in read("step5GlResearchCandidatesR03")["observations"]:
    if e["metric"] in metric_map:
        add(e["modelId"],metric_map[e["metric"]],e["value"],e["sourceUrl"],"R03-research",(),
            method=e["metric"],configuration=e.get("testedConfiguration"))

if live:
    for mid in live:
        for market in MARKETS:
            for proj,layer in ((payload["ctsComparison"],"runtime-CTS"),(payload.get("gallerySpecReferences",{}),"runtime-Gallery")):
                for field, entries in proj.get(mid,{}).get(market,{}).items():
                    for e in entries if isinstance(entries,list) else [entries]:
                        if not isinstance(e,dict):
                            continue
                        add(mid,field,e.get("value"),e.get("source"),layer,[market],note=e.get("note") or e.get("scope"),checkedOn=e.get("checkedAt"))
            for field,e in feed[mid]["regions"][market]["specifications"].items():
                if isinstance(e,dict):
                    add(mid,field,e.get("value"),e.get("sourceUrl"),"runtime-B54",[market],note=e.get("scope"),checkedOn=e.get("checkedAt"))

def variant(mid,market):
    # This is the exact property consumed by Step 5. A populated string is not verification.
    variants=live.get(mid,{}).get("regionalVariants")
    v=variants.get(market,{}) if isinstance(variants,dict) else {}
    if not isinstance(v,dict):
        return ""
    n=v.get("modelNumber")
    return n.strip() if isinstance(n,str) and n.strip() and n.strip()!="model-wide" else ""

review_rows=[]
cell_refs={}
for mid,m in sorted(catalogue.items()):
    for market in MARKETS:
        for field,r in rules.items():
            records=refs[mid,field]
            target=[e for e in records if market in e["markets"]]
            status="target-labelled-reference" if target else "other-or-unconfirmed-scope" if records else "no-source-linked-reference"
            cell_refs[mid,market,field]=records
            review_rows.append(dict(modelId=mid,brand=m["brand"],name=m.get("name",""),market=market,
                variantId=variant(mid,market),field=field,area=r["area"],group=r["groupId"],weight=r["weight"],
                basis=r["basis"],referenceStatus=status,referenceCount=len(records),targetLabelCount=len(target),
                layers=";".join(sorted(set(e["layer"] for e in records))),
                distinctValueCount=len(set(e["value"].casefold() for e in records)),
                requiredReview=r["reviewRequirement"],scoreApproved=False,scoreStatus="held"))
row_index={(r["modelId"],r["market"],r["field"]):r for r in review_rows}
require(len(row_index)==len(catalogue)*3*24,"mapping cell count mismatch")
pilot_rows=[]
for p in mapping["pilotPairs"]:
    mid,aid,market=p["primaryId"],p["alternativeId"],p["marketUnderReview"]
    require(mid in catalogue and aid in catalogue and market in MARKETS,"pilot identity mismatch")
    for k,r in rules.items():
        a,b=row_index[mid,market,k],row_index[aid,market,k]
        pilot_rows.append(dict(pairId=p["id"],market=market,primaryId=mid,alternativeId=aid,
            primaryVariant=a["variantId"],alternativeVariant=b["variantId"],field=k,area=r["area"],weight=r["weight"],
            primaryStatus=a["referenceStatus"],alternativeStatus=b["referenceStatus"],
            bothHaveReferences=a["referenceCount"]>0 and b["referenceCount"]>0,
            bothTargetLabelled=a["targetLabelCount"]>0 and b["targetLabelCount"]>0,
            scoreApproved=False,reviewRequirement=r["reviewRequirement"]))

summary=dict(schema="ONOCRA-S5-GL-MAPPING-AUDIT",version=mapping["version"],scope="archive-only" if args.archive_only else "current-built-payload",
    productionActivation=False,scoringApproved=False,models=len(catalogue),markets=list(MARKETS),brandCounts=dict(Counter(m["brand"] for m in catalogue.values())),
    areaWeights=dict(area_weights),criteria=len(rules),cells=len(review_rows),statusCounts=dict(Counter(r["referenceStatus"] for r in review_rows)),
    areas={a:dict(Counter(r["referenceStatus"] for r in review_rows if r["area"]==a)) for a in area_weights},
    fields={k:dict(Counter(r["referenceStatus"] for r in review_rows if r["field"]==k)) for k in rules},
    exactVariantPropertyPresentModelMarkets=None if args.archive_only else sum(bool(variant(mid,m)) for mid in live for m in MARKETS),
    exactVariantPropertyMissingModelMarkets=None if args.archive_only else sum(not variant(mid,m) for mid in live for m in MARKETS),
    layerReferenceCounts=dict(layer_counts),skippedEmptyOrInvalidSource=dict(skips),unmatchedReferenceCounts=dict(unmatched),
    pilotPairs=len(mapping["pilotPairs"]),pilotRows=len(pilot_rows),
    pilotBothHaveReferences=sum(r["bothHaveReferences"] for r in pilot_rows),
    pilotBothTargetLabelled=sum(r["bothTargetLabelled"] for r in pilot_rows),
    pilotByPair=[dict(pairId=p["id"],bothHaveReferences=sum(r["bothHaveReferences"] for r in pilot_rows if r["pairId"]==p["id"]),bothTargetLabelled=sum(r["bothTargetLabelled"] for r in pilot_rows if r["pairId"]==p["id"])) for p in mapping["pilotPairs"]],
    approvedNewObservations=0,approvedNewScores=0,
    notes=["Reference presence is not accuracy, comparability, local SKU confirmation, or approval.",
           "Target labels can be research tracking only. Exact variant property presence is not a verified variant.",
           "Layer counts include duplicated source references; distinct values can encode different metrics, not necessarily conflicts.",
           "The active R03 register is read only; no scores are calculated, even for complete-looking pairs."],sourceHashes=hashes)

def csvout(name,rows):
    with (out/name).open("w",newline="",encoding="utf-8") as f:
        writer=csv.DictWriter(f,fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

csvout("r04a-model-market-fields.csv",review_rows)
csvout("r04a-pilot-pairs.csv",pilot_rows)
# Preserve provenance of every pilot candidate. No scores and no inferred market equivalence.
pilot_evidence=[]
for p in mapping["pilotPairs"]:
    market=p["marketUnderReview"]
    for side in ("primaryId","alternativeId"):
        mid=p[side]
        for k in rules:
            for e in cell_refs[mid,market,k]:
                pilot_evidence.append(dict(pairId=p["id"],side=side,modelId=mid,market=market,field=k,
                    targetLabelled=market in e["markets"],scoreApproved=False,**e))
(out/"r04a-pilot-evidence.json").write_text(json.dumps(pilot_evidence,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
(out/"r04a-summary.json").write_text(json.dumps(summary,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(f"PASS: {len(rules)} GL criteria / {len(cts['groups'])} CTS groups / {sum(area_weights.values())} weight")
print(f"PASS: {len(catalogue)} models x 3 markets x 24 criteria = {len(review_rows)} held review cells")
print("Reference coverage:",summary["statusCounts"])
print("Pilot pair rows:",summary["pilotRows"],"both source-linked:",summary["pilotBothHaveReferences"],"both target-labelled:",summary["pilotBothTargetLabelled"])
print("Variant-property present (not verified):",summary["exactVariantPropertyPresentModelMarkets"])
print("Production approvals/new scores: 0; register unchanged. Scope:",summary["scope"])
print("Reports:",out)
