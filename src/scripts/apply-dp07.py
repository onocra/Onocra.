#!/usr/bin/env python3
"""Guarded install. Run from repository root with this script in extracted package."""
from pathlib import Path
import json, re, sys

root = Path.cwd()
package = Path(__file__).resolve().parents[1]
manifest = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/tmp/dp07-files.json")
changes = {}
def need(condition, msg):
    if not condition:
        raise SystemExit("DP07 preflight: " + msg + " — no repository files written.")
def read(path):
    p = root / path
    need(p.is_file(), f"missing {path}")
    return p.read_bytes().decode("utf-8").replace("\r\n", "\n")
def stage(path, new):
    changes[path] = new
def exactly(s, pattern, replacement, name):
    s, n = re.subn(pattern, replacement, s)
    need(n == 1, f"expected one {name}, found {n}")
    return s
# The four approved data files are authoritative; never replace them.
names = [
    "ONOCRA_DP02_Regional_Parenting_Statistics_V1.json",
    "ONOCRA_DP03_Regional_Parenting_Policies_V1.json",
    "ONOCRA_DP04_Digital_Parenting_Knowledge_Base_V1.json",
    "ONOCRA_DP05_SEO_Regional_Discoverability_V1.json",
]
stats, policies, knowledge, seo = [json.loads(read("src/data/"+n)) for n in names]
need(len(stats["records"]) == 21 and len(policies["records"]) == 36 and len(knowledge["records"]) == 40 and len(seo["topics"]) == 40, "approved DP02–DP05 counts differ")
for doc, count in [(stats,21),(policies,36),(knowledge,40)]:
    need(len({r["id"] for r in doc["records"]}) == count, "duplicate dataset identity")
    for r in doc["records"]:
        need(all(l in r["copy"] for l in ["en","de"]), f"missing bilingual copy in {r['id']}")
        for source in r.get("sourceIds", [r.get("sourceId")]):
            need(source in doc["sources"], f"unresolved source {source}")
sids={r["id"] for r in stats["records"]}
pids={r["id"] for r in policies["records"]}
qids={r["id"] for r in knowledge["records"]}
need(qids=={r["questionId"] for r in seo["topics"]},"DP04 / DP05 topic identities differ")
need(sids=={i for r in seo["regions"].values() for i in r["statisticsIds"]},"DP02 / DP05 statistics identities differ")
for q in knowledge["records"]:
    need(set(q["relatedPolicyIds"]+q["helpPolicyIds"])<=pids and set(q["relatedStatisticsIds"])<=sids,f"unresolved cross-reference in {q['id']}")
for m, ids in knowledge["framework"]["helpByRegion"].items():
    need(set(ids)<=pids,f"unresolved regional help in {m}")
for base in ["src","public"]:
    for f in sorted((package/base).rglob("*")):
        if not f.is_file(): continue
        path = f.relative_to(package).as_posix()
        new = f.read_text()
        if (root/path).exists():
            need(read(path)==new,f"existing file {path} differs; refusing to overwrite")
        stage(path,new)

# Patch existing files only at recognizable, unique anchors.
p="src/data/translatedRoutes.ts"; s=read(p)
if not re.search(r'^\s*["\']/digital-parenting/["\']\s*,?\s*$',s,re.M):
    s=exactly(s,r'(export const TRANSLATED_DE_ROUTES\s*:\s*readonly string\[\]\s*=\s*\[)',lambda m:m[0]+'\n  "/digital-parenting/", // DP07: bilingual routes; preview indexing gated separately.',"translation registry")
stage(p,s)
p="src/layouts/Layout.astro"; s=read(p)
need(s.count('id="onocra-vertical-scroll-top"')==1, "shared Back to Top control not found exactly once")
if 'import { DP07_REVIEW_APPROVED }' not in s:
    s=exactly(s,r'(import\s+\{\s*hasGermanTranslation\s*\}\s+from\s+["\']@/data/translatedRoutes["\'];)',lambda m:m[0]+'\nimport { DP07_REVIEW_APPROVED } from "@/data/ONOCRA_DP07_Release";',"Layout translation import")
if '(!DP07_REVIEW_APPROVED && seoPath === "/digital-parenting/")' not in s:
    s=exactly(s,r'const shouldNoindex\s*=\s*isExcludedPath\s*\|\|\s*isGermanFallback\s*;',lambda m:'const shouldNoindex = isExcludedPath || isGermanFallback || (!DP07_REVIEW_APPROVED && seoPath === "/digital-parenting/");',"Layout robots rule")
stage(p,s)
p="astro.config.ts"; s=read(p)
if 'import { DP07_REVIEW_APPROVED }' not in s:
    s=exactly(s,r'(import\s+\{\s*hasGermanTranslation\s*\}\s+from\s+["\']./src/data/translatedRoutes["\'];)',lambda m:m[0]+'\nimport { DP07_REVIEW_APPROVED } from "./src/data/ONOCRA_DP07_Release";',"sitemap translation import")
if 'DP07_REVIEW_APPROVED &&' not in s:
    s=exactly(s,r'(const pathname\s*=\s*new URL\(page\)\.pathname;)',lambda m:m[0]+'\n        if (!DP07_REVIEW_APPROVED && /^\\/(?:de\\/)?digital-parenting\\/?$/.test(pathname)) return false;',"sitemap path")
stage(p,s)

def section(s, id):
    matches=list(re.finditer(r'<section\b[^>]*\bid=["\']'+re.escape(id)+r'["\'][^>]*>',s))
    need(len(matches)==1,f"section {id} missing or duplicated")
    start=matches[0].start()
    end=s.find("</section>",matches[0].end())
    need(end!=-1,f"no closing section {id}")
    return start,end+len("</section>")
p="src/pages/index.astro"; s=read(p)
start,end=section(s,"digital-parenting")
part=s[start:end]
old='href={`${searchPath}?q=digital%20parenting`}'
new='href={getRelativeLocaleUrl(locale, "digital-parenting/")}'
if old in part:
    need(part.count(old)==2,"homepage parenting CTA count changed")
    part=part.replace(old,new)
else:
    need(part.count(new)==2,"homepage parenting CTA changed")
stage(p,s[:start]+part+s[end:])

def hub_link(anchor):
    return '{Astro.url.pathname.startsWith("/de/") ? "/de/digital-parenting/#'+anchor+'" : "/digital-parenting/#'+anchor+'"}'
for directory,anchor in [("phones","phones-tablets"),("internet","internet-wifi"),("safety","digital-security")]:
    p=f"src/pages/{directory}/index.astro"; s=read(p)
    pattern=r'<a\b[^>]*class=["\'][^"\']*\bparenting-link\b[^"\']*["\'][^>]*>'
    matches=list(re.finditer(pattern,s))
    need(len(matches)==1,f"{directory} parenting link changed")
    tag=matches[0][0]
    if hub_link(anchor) not in tag:
        tag=exactly(tag,r'href=["\'](?:/de)?/digital-parenting/(?:#[\w-]+)?["\']',lambda m:"href="+hub_link(anchor),"hub link destination")
    stage(p,s[:matches[0].start()]+tag+s[matches[0].end():])
p="src/pages/computers/index.astro"; s=read(p)
start,end=section(s,"family-computing")
part=s[start:end]
if hub_link("computers") not in part:
    need("digital-parenting/#computers" not in part,"computers link is already independently modified")
    part=part[:-len("</section>")]+'  <a class="guides-view-all parenting-link" href='+hub_link("computers")+' data-astro-reload>{Astro.url.pathname.startsWith("/de/") ? "Digitale Medienerziehung entdecken →" : "Explore Digital Parenting →"}</a>\n        </section>'
stage(p,s[:start]+part+s[end:])

# Do not register future gallery changes or replace existing components.
for path,new in changes.items():
    if (root/path).is_file() and read(path)==new: continue
    target=root/path
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(new)
manifest.write_text(json.dumps(sorted(changes),indent=2)+"\n")
print(f"DP07 preflight passed: {len(changes)} guarded files; all four approved datasets unchanged.")
for p in sorted(changes): print(p)
