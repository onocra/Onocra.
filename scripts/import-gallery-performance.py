import argparse,json
from pathlib import Path
from collections import Counter
from openpyxl import load_workbook
p=argparse.ArgumentParser();p.add_argument('workbook');p.add_argument('--apply',action='store_true');a=p.parse_args()
w=load_workbook(a.workbook,data_only=True)
def rows(n): return list(w[n].values)[1:]
master=rows('Performance Master'); markets=rows('Market integration'); baseline=rows('Gallery baseline')
ids={r[0] for r in master}; canonical={r['modelId'] for r in json.loads(Path('src/data/phones/ONOCRA_CTS_V2_Candidate.json').read_text(encoding='utf-8-sig'))['models']}
assert len(master)==len(ids)==147 and ids==canonical
expected={(i,m) for i in ids for m in ('US','UK','DE')}; assert len(markets)==441 and {(r[0],r[1]) for r in markets}==expected
fields=('chipset','ram','storage','cpuTest','gpuTest','sustained'); assert len(baseline)==2646 and {(r[0],r[1],r[3]) for r in baseline}=={(i,m,f) for i,m in expected for f in fields}
assert all(r[8]=='HOLD' for r in master) and all(r[4]=='HOLD' for r in markets)
records={i:{f:'review-pending' if v and str(v).strip() else 'unavailable' for f,v in zip(fields[3:],r[4:7])} for r in master for i in [r[0]]}
# All candidates remain held. No benchmark numbers are exported to the public bundle.
out={'version':'DB04-V1.0','publicationApproved':False,'scoreApproved':False,'models':records}
print('PASS: 147 models, 441 markets, 2646 baseline fields; all import gates held')
print(Counter(v for r in records.values() for v in r.values()))
if a.apply:
 Path('src/data/phones/galleryPerformanceDB04.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf-8')
 print('Wrote public disposition register only')
