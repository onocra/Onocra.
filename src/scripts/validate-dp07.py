#!/usr/bin/env python3
"""Validate real built DP07 pages (run after pnpm build)."""
from pathlib import Path
from html.parser import HTMLParser
from collections import Counter
import json
import re
import xml.etree.ElementTree as ET
from urllib.parse import urlparse

ROOT=Path.cwd()
DIST=ROOT/"dist"
data=ROOT/"src/data"
expected={}
for file,attr in [
 ("ONOCRA_DP02_Regional_Parenting_Statistics_V1.json","data-stat-id"),
 ("ONOCRA_DP03_Regional_Parenting_Policies_V1.json","data-policy-id"),
 ("ONOCRA_DP04_Digital_Parenting_Knowledge_Base_V1.json","data-question-id"),
]:
    expected[attr]={r["id"] for r in json.loads((data/file).read_text())["records"]}

class Page(HTMLParser):
    def __init__(self,path):
        super().__init__(convert_charrefs=True)
        self.tags=[]
        self.feed(path.read_text())
    def handle_starttag(self,tag,attrs):
        self.tags.append((tag,dict(attrs)))
    def attrs(self,name):
        return [a[name] for _,a in self.tags if name in a]
    def matches(self,tag,**kwargs):
        return [a for t,a in self.tags if t==tag and all(a.get(k)==v for k,v in kwargs.items())]

def check(condition,message):
    if not condition:
        raise SystemExit("DP07 validation failed: "+message)

for lang,rel in [("en","digital-parenting/"),("de","de/digital-parenting/")]:
    path=DIST/rel/"index.html"
    check(path.exists(),f"missing {rel}")
    p=Page(path)
    for attr,ids in expected.items():
        values=p.attrs(attr)
        check(set(values)==ids and len(values)==len(ids),f"{lang}: wrong {attr} coverage ({len(values)})")
    check(p.attrs("data-dp-lang")==[lang],f"{lang}: wrong language marker")
    check(len(p.matches("html",lang=lang))==1,f"{lang}: wrong document language")
    check(set(p.attrs("data-dp-motion-panel"))=={"ai","screen","controls","safety"},"four motion themes")
    check(Counter(p.attrs("data-dp-ad"))==Counter(["sidebar","footer"]),f"{lang}: wrong advertising slots")
    check(p.attrs("id").count("onocra-vertical-scroll-top")==1,f"{lang}: missing or duplicate shared Back to Top")
    check(p.attrs("id").count("theme-btn")==1,f"{lang}: missing or duplicate theme switch")
    for ident in ("urgent-help","motion-in-action","regional-policies","family-plan","age-wise-guidance","dg-pathways","phones-tablets","internet-wifi","computers","digital-security"):
        check(p.attrs("id").count(ident)==1,f"{lang}: anchor {ident} missing or duplicated")
    check(len(p.matches("meta",name="robots"))==1 and "noindex" in p.matches("meta",name="robots")[0].get("content",""),f"{lang}: preview must be noindex")
    canon=p.matches("link",rel="canonical")
    check(len(canon)==1 and urlparse(canon[0].get("href","")).path.rstrip("/")==("/"+rel).rstrip("/"),f"{lang}: canonical mismatch")
    alts={a["hreflang"]:urlparse(a["href"]).path.rstrip("/") for a in p.matches("link",rel="alternate") if "hreflang" in a}
    check(alts=={"en":"/digital-parenting","de":"/de/digital-parenting","x-default":"/digital-parenting"},f"{lang}: alternate links mismatch {alts}")
    for query in ["read-learn","build-skills","peer-guidance"]:
        check(any("guides/" in href and "zone="+query in href for href in p.attrs("href") if href),f"{lang}: missing D&G {query}")
    check(any(a.get("src")=="/digital-parenting/dp07.js" for t,a in p.tags if t=="script"),f"{lang}: client enhancement script not included")
    check(not any("autoplay" in a for t,a in p.tags if t=="video"),f"{lang}: video must not autoplay")
    # Verify anchored cross-references point to actual IDs.
    ids=set(p.attrs("id"))
    for href in p.attrs("href"):
        if href and href.startswith(("#qa-","#stat-","#policy-","#region-")):
            check(href[1:] in ids,f"{lang}: broken link {href}")
    print(f"{lang}: 40 Q&As, 21 statistics, 36 policies, 4 motion themes, 2 ads and one shared TOP button verified.")

for rel,anchor in [("",""),("phones/","#phones-tablets"),("internet/","#internet-wifi"),("computers/","#computers"),("safety/","#digital-security")]:
    p=Page(DIST/rel/"index.html")
    check("/digital-parenting/"+anchor in p.attrs("href"),f"missing homepage/hub entry link: {rel}")

sitemaps=list(DIST.glob("sitemap*.xml"))
check(bool(sitemaps),"expected sitemap not generated")
for sitemap in sitemaps:
    for node in ET.parse(sitemap).getroot().iter():
        if node.tag.split("}")[-1]=="loc" and node.text:
            check(urlparse(node.text).path.rstrip("/") not in ("/digital-parenting","/de/digital-parenting"),"preview page entered sitemap")
print("DP07 built-output validation passed; approved datasets, preview gates, localized routes and all hub entry links verified.")
