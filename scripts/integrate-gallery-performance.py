"""GL-C05D: import the Performance Master into an isolated, non-scoring Gallery ledger.

The public register includes editorially authorized reported research references,
not verified regional specifications. Never amend existing measurements or scores.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re

FIELDS = ('cpuTest', 'gpuTest', 'sustained')
MARKETS = ('US', 'UK', 'DE')
CATALOGUE = Path('src/data/phones/ONOCRA_CTS_V2_Candidate.json')
PUBLIC = Path('src/data/phones/galleryPerformanceDB04.json')
EVIDENCE = Path('src/data/phones/galleryPerformanceEvidenceDB04.json')
NUM = r'(?<![\d,~.–-])([1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*)(?![\d,–-])'
VERSION = r'(?i)\b(?:Geekbench\s*|GB\s*)([67](?:\.\d+){0,2})\b'
BENCH = re.compile(r'(?i)\b(Wild Life Extreme(?:\s+Unlimited)?|WLE|Steel Nomad Light|SNL|Solar Bay|Sling Shot(?: Extreme)?)\b')

def require(ok, msg):
    if not ok:
        raise ValueError(msg)

def read_json(p):
    return json.loads(p.read_text(encoding='utf-8-sig'))

def normalize(s):
    return re.sub(r'^No gap flagged\s*[—–-]\s*', '', str(s or '').strip(), flags=re.I)

def protocol(s):
    s = s.lower()
    if 'unlimited' in s:
        return 'WLE-Unlimited'
    if s in ('wle','wild life extreme'):
        return 'WLE'
    if s in ('snl','steel nomad light'):
        return 'SNL'
    return s

def number(s):
    return int(s.replace(',', ''))

def cpu_observations(raw):
    # Preserve actually paired results; never take single/multi from separate labs
    # and never turn a range or an approximate/missing pair into an exact result.
    pairs = [
        re.compile(NUM+r'\s+single(?:[- ]core)?\s*/\s*'+NUM+r'\s+multi(?:[- ]core)?',re.I),
        re.compile(r'\bsingle(?:[- ]core)?\s*:?\s*'+NUM+r'\s*/\s*multi(?:[- ]core)?\s*:?\s*'+NUM,re.I),
    ]
    results=[]
    for m in sorted([m for p in pairs for m in p.finditer(raw)],key=lambda m:m.start()):
        pre=raw[:m.start()]
        # Only an explicit version in the same clause is assigned. The source
        # text still records the preceding context for unlabeled alternatives.
        clause=re.split(r'[;|]',pre)[-1]
        versions=list(re.finditer(VERSION,clause))
        results.append(dict(single=number(m[1]),multi=number(m[2]),version=versions[-1][1] if versions else None,reportedText=m[0]))
    if not results:
        m=re.fullmatch(r'\s*(?:(?:Geekbench\s*|GB\s*)([67](?:\.\d+){0,2})\s*:?\s*)?'+NUM+r'\s*/\s*'+NUM+r'(?:\s*\([^)]*\))?\s*',raw,re.I)
        if m:
            results.append(dict(single=number(m[2]),multi=number(m[3]),version=m[1],reportedText=m[0]))
    return results

def bench_segments(raw):
    # Ignore metric names inside parentheses: they are contextual notes, not
    # separate metric headings.
    outside=[]; depth=0
    for m in BENCH.finditer(raw):
        before=raw[:m.start()]
        depth=before.count('(')-before.count(')')
        if depth<=0:
            outside.append(m)
    for i,m in enumerate(outside):
        end=outside[i+1].start() if i+1<len(outside) else len(raw)
        yield protocol(m[0]),raw[m.end():end].strip(' ;|'),m[0]

def sustained_observations(raw):
    out=[]
    segments=list(bench_segments(raw))
    if not segments: segments=[('unspecified',raw,'')]
    for kind,seg,_ in segments:
        matches=list(re.finditer(r'\b(?:high|peak)\s*:?\s*'+NUM+r'\s*[/;—, ]+\s*low\s*:?\s*'+NUM,seg,re.I))
        if not matches:
            # Workbook shorthand WLE 853 / 848; 99.4%.
            m=re.match(r'\s*:?\s*'+NUM+r'\s*/\s*'+NUM,seg)
            if m: matches=[m]
        for m in matches:
            hi,lo=map(number,m.groups())
            if not 0<lo<=hi: continue
            out.append(dict(protocol=kind,high=hi,low=lo,calculatedPercent=round(100*lo/hi,2),
                explicit20Loop=bool(re.search(r'\b20[- ]loop\b',seg,re.I)),
                derivedBounds=bool(re.search(r'\bderived\b|\bestimat',seg,re.I)),rawBoundsAvailable=True,reportedText=m[0]))
        # Preserve percentages independently when no actual paired bounds were
        # reported. They are not a substitute for the exact WLE stress protocol.
        if not matches and not re.search(r'excluded|generic|gameplay',seg,re.I):
            for m in re.finditer(r'(?<![\d.])(100(?:\.0+)?|[1-9]?\d(?:\.\d+)?)\s*%',seg):
                out.append(dict(protocol=kind,reportedPercent=float(m[1]),rawBoundsAvailable=False,
                    explicit20Loop=bool(re.search(r'\b20[- ]loop\b',seg,re.I)),reportedText=m[0]))
    return out

def gpu_observations(raw, stress):
    out=[]
    highs={x['high'] for x in stress if x['protocol']=='WLE' and x.get('rawBoundsAvailable')}
    for kind,seg,_ in bench_segments(raw):
        # Capture a leading reported score and each explicit slash/pipe
        # alternative; don't harvest FPS, model numbers, or estimates.
        for m in re.finditer(r'(?:^\s*:?\s*|[/|]\s*)'+NUM+r'(?=\s*(?:\(|[/|;—]|$))',seg):
            n=number(m[1])
            tail=seg[m.end():]
            qualifier=re.match(r'\s*\(([^)]*)\)',tail)
            qualifier=qualifier[1] if qualifier else ''
            stress_peak=bool(re.search(r'\bstress\b|\bpeak\b',qualifier or seg[:m.start()+len(m[0])+32],re.I))
            # Even a score equal to the recorded stress peak is ambiguous unless
            # the source is independently verified. Never set standalone true.
            classification='stress-peak-or-ambiguous' if stress_peak or (kind=='WLE' and n in highs) else 'reported-score'
            if re.search(r'estimat|generic|typical|~',qualifier,re.I): classification='estimated'
            out.append(dict(protocol=kind,value=n,classification=classification,standaloneConfirmed=False,reportedContext=qualifier))
    return out

def classify(field, raw, obs):
    if field=='cpuTest':
        if any(x['version'] in (None,'6') or str(x['version']).startswith('6.') for x in obs):
            return 'review-pending'
        if obs or re.search(r'incomplete|pending|range|–|generic estimate',raw,re.I):
            return 'not-comparable'
    elif field=='gpuTest':
        if any(x['protocol']=='WLE' and x['classification']=='reported-score' for x in obs):
            return 'review-pending'
        if obs or re.search(r'unsupported|incompatible|stress peak|stress high|alternative|Sling Shot',raw,re.I):
            return 'not-comparable'
    else:
        if any(x['protocol']=='WLE' and x.get('rawBoundsAvailable') and not x['derivedBounds'] for x in obs):
            return 'review-pending'
        # Reported stability alone, other protocols and derived bounds do not
        # satisfy the agreed exact raw WLE high/low requirement.
        if obs or re.search(r'\d+(?:\.\d+)?\s*%|raw high/low.*unrecorded',raw,re.I):
            return 'not-comparable'
    return 'unavailable'

def urls(s):
    return sorted(set(re.findall(r'https://[^\s<>"\]]+',str(s or ''))))

def source_rows(w):
    # Attach hints only if the exact original model name AND field text match.
    # The URLs are supplied context, not independently confirmed citations.
    out={}
    for name,model_col,first,comment_col in [
        ('Supplied evidence',0,1,4),('Supplied new evidence',1,2,5),
        ('Apple original',0,1,4),('Samsung original',0,1,4)]:
        for i,row in enumerate(w[name].values,1):
            if i==1: continue
            for j,field in enumerate(FIELDS):
                k=(str(row[model_col]),field,normalize(row[first+j]))
                links=[]
                for line in str(row[comment_col] or '').splitlines():
                    match=(field=='cpuTest' and re.search(r'\bCPU\b',line,re.I) or
                           field!='cpuTest' and re.search(r'\bGPU\b|\bstress\b',line,re.I))
                    if match: links.extend(urls(line))
                out.setdefault(k,[]).append(dict(sheet=name,row=i,sourceHints=sorted(set(links))))
    return out

def build(workbook,review=None):
    from openpyxl import load_workbook
    w=load_workbook(workbook,read_only=True,data_only=True)
    cat=read_json(CATALOGUE)
    models={m['modelId']:m['brand'] for m in cat['models']}
    require(len(models)==len(cat['models'])==147,'Catalogue identity changed; stop.')
    master=list(w['Performance Master'].values)[1:]
    market=list(w['Market integration'].values)[1:]
    baseline=list(w['Gallery baseline'].values)[1:]
    expected={(m,reg) for m in models for reg in MARKETS}
    require(len(master)==147 and {r[0]:r[1] for r in master}==models,'Master model/brand mismatch')
    require(len(market)==441 and {(r[0],r[1]) for r in market}==expected,'Market map mismatch')
    require(all(models[r[0]]==r[2] and r[4]=='HOLD' for r in market),'Market brand or approval changed')
    require(len(baseline)==2646 and {(r[0],r[1],r[3]) for r in baseline}=={(m,reg,f) for m,reg in expected for f in ('chipset','ram','storage',*FIELDS)},'Baseline fields mismatch')
    require(all(r[8]=='HOLD' for r in master),'Master approval changed')
    if review:
        old=read_json(review)
        require(len(old)==441 and {(r['modelId'],r['field'],r['original']) for r in old}=={(r[0],f,str(v or '')) for r in master for f,v in zip(FIELDS,r[4:7])},'C05C input does not match workbook')
        require(all(r.get('publicationApproved') is False and r.get('scoreApproved') is False for r in old),'C05C approval changed')
    bybase={(r[0],r[1],r[3]):bool(json.loads(r[4] or 'null') or json.loads(r[5] or '[]') or json.loads(r[6] or '[]')) for r in baseline}
    hints=source_rows(w)
    evidence={};dispositions={}
    for i,r in enumerate(master,2):
        mid,brand,name,condition,*_=r
        raw={f:normalize(v) for f,v in zip(FIELDS,r[4:7])}
        sustained=sustained_observations(raw['sustained'])
        parsed={'cpuTest':cpu_observations(raw['cpuTest']),'gpuTest':gpu_observations(raw['gpuTest'],sustained),'sustained':sustained}
        records={}
        dispositions[mid]={}
        for f,original in zip(FIELDS,r[4:7]):
            obs=parsed[f]
            state=classify(f,raw[f],obs)
            records[f]=dict(reported=str(original or ''),observations=obs,disposition=state,
                masterRow=i,sourceReferences=hints.get((name,f,raw[f]),[]),verifiedMarkets=[],
                publicationApproved=False,scoreApproved=False,researchDisplayAuthorized=True,
                baselineDisplayMarkets=[reg for reg in MARKETS if bybase[(mid,reg,f)]])
            dispositions[mid][f]=state
        evidence[mid]=dict(brand=brand,model=name,condition=condition,fields=records)
    w.close()
    return (
        dict(version='DB04-V1.1',publicationApproved=False,scoreApproved=False,
             researchDisplayAuthorized=True,models=dispositions,
             reportedReferences={mid:{f:normalize(r['reported']) for f,r in m['fields'].items()
                                      if r['disposition']!='unavailable'}
                                 for mid,m in evidence.items()}),
        dict(version='DB04-V1.1',scope='Model-level submitted research; not verified regional specifications or approved scores',
             workbookSha256=hashlib.sha256(workbook.read_bytes()).hexdigest(),publicationApproved=False,scoreApproved=False,researchDisplayAuthorized=True,models=evidence))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('workbook',type=Path)
    p.add_argument('--review',type=Path)
    p.add_argument('--apply',action='store_true')
    a=p.parse_args()
    pub,ev=build(a.workbook,a.review)
    counts=Counter((f,r['disposition']) for m in ev['models'].values() for f,r in m['fields'].items())
    print('PASS: 147 exact models / 441 market identities / 2646 baseline fields / 441 imported research fields')
    for f in FIELDS:
        print(f,dict(sorted((s,n) for (field,s),n in counts.items() if field==f)))
    print('Structured reported observations:',sum(len(r['observations']) for m in ev['models'].values() for r in m['fields'].values()))
    print('Reported research display authorized; new verified-specification approvals: 0; new GL approvals: 0')
    frames=[(PUBLIC,pub),(EVIDENCE,ev)]
    if a.apply:
        for path,data in frames:
            path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print('Wrote actual candidate values and separate public reported-reference register.')
    else:
        for path,data in frames:
            require(read_json(path)==data,f'{path} does not match workbook; run --apply after review.')
        print('Both integrated registers reproduce exactly from the workbook.')
if __name__=='__main__':
    main()
