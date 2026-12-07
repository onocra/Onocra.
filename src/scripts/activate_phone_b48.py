#!/usr/bin/env python3
"""Guarded in-place integration; no Git commands. Use --check for preview."""
from pathlib import Path
import argparse, difflib, re, json, sys
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,default=Path('.'));p.add_argument('--check',action='store_true');p.add_argument('--skip-step5',action='store_true',help='For offline exported-source testing ONLY');args=p.parse_args()
root=args.root
marker='ONOCRA_PHONE_B48_ACTIVE'
paths={
 'devices':'src/data/devices.ts',
 'flow':'src/lib/reviewFlow.ts',
 'gallery':'src/components/Phones/PhonesGalleryV2.astro',
 'step4':'src/pages/phones/reviews/models/index.astro',
 'step5':'src/pages/phones/reviews/verdict/index.astro'}
if args.skip_step5:paths.pop('step5')
def fail(reason):raise SystemExit('B48 stopped; no source files modified. '+reason)
for x in ['src/data/B44_GALLERY_PRICE_FEED.json','src/data/ONOCRA_B39_Source_Registry.json','src/data/phones/otherPhonesB45.json','src/data/phones/otherPhonePricingB45.json','src/data/phones/otherPhoneReviewsB45.json','src/lib/b44Pricing.ts','src/lib/b44VerdictPricing.ts','src/lib/otherPhoneCatalogueB45.ts','src/lib/phoneCatalogueB48.ts']:
 if not (root/x).is_file():fail('Missing prerequisite '+x)
try:
 assert len(json.loads((root/'src/data/phones/otherPhonesB45.json').read_text()))==51
 assert len(json.loads((root/'src/data/phones/otherPhonePricingB45.json').read_text()))==153
 assert len(json.loads((root/'src/data/phones/otherPhoneReviewsB45.json').read_text()))==51
 assert 'B44_RELEASE = "B48"' in (root/'src/lib/b44Pricing.ts').read_text()
except Exception:fail('B47 Corrected/B48 prerequisites not loaded.')
try:old={k:(root/v).read_text() for k,v in paths.items()}
except FileNotFoundError as e:fail(str(e))
if all(marker in s for s in old.values()):print('B48 already active.');sys.exit(0)
if any(marker in s for s in old.values()):fail('Partial B48 integration; reconcile manually.')
new=dict(old)
def exact(k,a,b):
 if new[k].count(a)!=1:fail(f'{paths[k]} expected one anchor: {a[:110]!r}, got {new[k].count(a)}. Use current source for reconciliation.')
 new[k]=new[k].replace(a,b,1)
# Append only after exported array initialization. Never replace the actual file.
# Preserve preceding source, including Apple/Samsung records, non-phone modules and evidence.
if not re.search(r'export\s+const\s+devices\s*(?::\s*Device\[\])?\s*=',new['devices']):fail('devices export not recognized.')
if 'activatePhoneCatalogueB48' in new['devices']:fail('Existing activation detected.')
# Require exactly one exported devices declaration; no arbitrary replacement.
new['devices']='import { activatePhoneCatalogueB48 } from "../lib/phoneCatalogueB48";\n'+new['devices']+'\n// '+marker+'\n{ const active = activatePhoneCatalogueB48(devices); devices.splice(0, devices.length, ...active); }\n'
# Replace only the brand list, never other user selections or review-flow code.
a=re.findall(r'export const BRANDS\s*=\s*\[[^\]\n]+\]\s*as const;',new['flow'])
if len(a)!=1:fail('Review-flow brand list not recognized.')
exact('flow',a[0],'// '+marker+'\nexport const BRANDS = ["Apple", "Samsung", "Google", "Xiaomi", "Motorola", "Nothing"] as const;')
# Gallery: retain layout, photo rules and motion assets.
exact('gallery','const brands = ["Apple", "Samsung"] as const;','// '+marker+'\nconst brands = ["Apple", "Samsung", "Google", "Xiaomi", "Motorola", "Nothing"] as const;')
exact('gallery','const domain = brand === "Apple" ? "apple.com" : brand === "Samsung" ? "samsung.com" : "";\n  return domain && (host === domain || host.endsWith("." + domain)) ? url : undefined;',
'''const domains: Record<string,string[]> = {Apple:["apple.com"],Samsung:["samsung.com"],Google:["store.google.com","support.google.com"],Xiaomi:["mi.com"],Motorola:["motorola.com","motorolanews.com"],Nothing:["nothing.tech","nothing.community"]};
  return domains[brand]?.some(domain => host === domain || host.endsWith("." + domain)) ? url : undefined;''')
exact('gallery','(?:apple|samsung)','(?:apple|samsung|google|xiaomi|motorola|nothing)')
exact('gallery','const official: Record<string, Record<Market,string>> = {','const official: Record<string, Partial<Record<Market,string>>> = {')
exact('gallery','Samsung: {US:"https://www.samsung.com/us/smartphones/",UK:"https://www.samsung.com/uk/smartphones/",DE:"https://www.samsung.com/de/smartphones/"},','''Samsung: {US:"https://www.samsung.com/us/smartphones/",UK:"https://www.samsung.com/uk/smartphones/",DE:"https://www.samsung.com/de/smartphones/"},
  Google: {US:"https://store.google.com/us/category/phones",UK:"https://store.google.com/gb/category/phones",DE:"https://store.google.com/de/category/phones"},
  Xiaomi: {UK:"https://www.mi.com/uk/",DE:"https://www.mi.com/de/"},
  Motorola: {US:"https://www.motorola.com/us/",UK:"https://www.motorola.co.uk/",DE:"https://www.motorola.de/"},
  Nothing: {US:"https://us.nothing.tech/",UK:"https://nothing.tech/",DE:"https://de.nothing.tech/"},''')
exact('gallery','brands.map(b=><a href={official[b][m.id]}','brands.filter(b=>!!official[b]?.[m.id]).map(b=><a href={official[b][m.id]}')
exact('gallery','const brandMovies=brands.map','const brandMovies=(["Apple","Samsung"] as const).map')
exact('gallery','Apple · Samsung<br/>Evidence-led filters','Apple · Samsung · Google · Xiaomi · Motorola · Nothing<br/>Evidence-led filters')
exact('gallery','We currently focus on Apple and Samsung phones','We currently focus on Apple, Samsung, Google, Xiaomi, Motorola and Nothing phones')
exact('gallery','["Apple","Samsung"].includes(url.searchParams.get("brand"))','["Apple","Samsung","Google","Xiaomi","Motorola","Nothing"].includes(url.searchParams.get("brand"))')
exact('gallery','b44Today, b44TrackFor, getB44PriceRows, getB44StorageOptions, isB44PriceFresh,','b44Today, b44TrackFor, getB44PriceRows, getB44ConfigurationRows, getB44StorageOptions, isB44PriceFresh,')
exact('gallery','...pricesFor(d,m.id).filter(r=>r.kind!==','...getB44ConfigurationRows(priceSelection(d,m.id),today).filter(r=>r.kind!==')
exact('gallery','storageGB:r.storageGB,ramGB:null,kind:r.kind','storageGB:r.storageGB,ramGB:r.ramGB??null,kind:r.kind')
exact('gallery','storage(r.storageGB)+" · "+money(r.amount,r.currency)','storage(r.storageGB)+(r.ramGB?" / "+r.ramGB+" GB RAM":"")+" · "+money(r.amount,r.currency)')
exact('gallery','{storage(r.storageGB)} · {money(r.amount,r.currency)}','{storage(r.storageGB)}{r.ramGB?" / "+r.ramGB+" GB RAM":""} · {money(r.amount,r.currency)}')
# Step 4: real catalogue, existing comparison and navigation retained.
exact('step4','const targetBrands = ["Apple", "Samsung"];','// '+marker+'\nconst targetBrands: string[] = [...BRANDS];')
exact('step4','d.category, year: d.year','d.category, year: d.year') # baseline sanity anchor
exact('step4','amount:r.amount,currency:r.currency,storageGB:r.storageGB,track:r.track,','amount:r.amount,currency:r.currency,storageGB:r.storageGB,ramGB:r.ramGB,track:r.track,')
exact('step4','storageGB:number;track:Track;kind:','storageGB:number;ramGB?:number;track:Track;kind:')
exact('step4','${storageLabel(p.storageGB)} · ${priceKind(p)}','${storageLabel(p.storageGB)}${p.ramGB?" / "+p.ramGB+" GB RAM":""} · ${priceKind(p)}')
# Already connected B44 Step 5 consumes shared API. Adjust its label, not verdict functions.
if 'step5' in new:
 if 'ONOCRA_B44_STEP5_V1' not in new['step5']:fail('Install existing B44 Step 5 handoff first; no B48 source edits made.')
 exact('step5','B44 · Dated price references','B48 · Dated price references')
 exact('step5','B44 · Datierte Richtpreise','B48 · Datierte Richtpreise')
 exact('step5','${storage} · ${b44VerdictMoney(r.amount,state.region,lang)}','${storage}${r.ramGB?" / "+r.ramGB+" GB RAM":""} · ${b44VerdictMoney(r.amount,state.region,lang)}')
 exact('step5','// ONOCRA_B44_STEP5_V1','// '+marker+'\n  // ONOCRA_B44_STEP5_V1')
for k in paths:
 print(''.join(difflib.unified_diff(old[k].splitlines(True),new[k].splitlines(True),fromfile='a/'+paths[k],tofile='b/'+paths[k])),end='')
if not args.check:
 for k in paths:(root/paths[k]).write_text(new[k])
 print('B48 source changes applied. Run full website build before publishing.')
else:print('B48 dry run successful; no source files modified.')
