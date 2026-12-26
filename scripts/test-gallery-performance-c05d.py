"""Validate GL-C05D data, approval boundaries, parser regressions and optionally built Gallery HTML."""
import argparse
from collections import Counter
import importlib.util
import json
from pathlib import Path

def module(name,filename):
    spec=importlib.util.spec_from_file_location(name,Path('scripts')/filename)
    obj=importlib.util.module_from_spec(spec); spec.loader.exec_module(obj)
    return obj

imp=module('performance_import','integrate-gallery-performance.py')
patch=module('performance_patch','apply-gallery-performance-c05d.py')
def check(ok,msg):
    if not ok: raise AssertionError(msg)
def read(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--workbook',type=Path)
    p.add_argument('--review',type=Path)
    p.add_argument('--html',type=Path)
    a=p.parse_args()
    evidence=read(imp.EVIDENCE); public=read(imp.PUBLIC)
    canonical={m['modelId']:m['brand'] for m in read(imp.CATALOGUE)['models']}
    check(len(canonical)==147 and set(canonical)==set(public['models'])==set(evidence['models']),'exact catalogue')
    check(not evidence['publicationApproved'] and not evidence['scoreApproved'] and not public['publicationApproved'] and not public['scoreApproved'],'verified-spec and scoring gates')
    check(evidence['researchDisplayAuthorized'] is True and public['researchDisplayAuthorized'] is True,'user-authorized reported-reference display')
    check(set(public['reportedReferences'])==set(canonical),'reference identity')
    counts=Counter(); original=0
    for mid,brand in canonical.items():
        m=evidence['models'][mid]
        check(m['brand']==brand and set(m['fields'])==set(imp.FIELDS),'model fields')
        check(set(public['models'][mid])==set(imp.FIELDS),'public fields')
        for f,r in m['fields'].items():
            check(r['publicationApproved'] is False and r['scoreApproved'] is False and r['verifiedMarkets']==[],'record gates')
            check(r['disposition']==public['models'][mid][f] and r['disposition'] in ('review-pending','not-comparable','unavailable'),'status match')
            check(isinstance(public['models'][mid][f],str),'public disposition contains only labels')
            check(r['researchDisplayAuthorized'] is True,'editorial display authorization')
            expected_ref=imp.normalize(r['reported']) if r['disposition']!='unavailable' else None
            check(public['reportedReferences'][mid].get(f)==expected_ref,'reported reference is exact workbook text, not approved score')
            check(bool(r['reported']),'original supplied text retained')
            check(set(r['baselineDisplayMarkets'])<=set(imp.MARKETS),'baseline market')
            for x in r['observations']:
                if f=='cpuTest': check(x['single']>0 and x['multi']>0,'CPU pair')
                if f=='gpuTest': check(x['standaloneConfirmed'] is False and x['value']>0,'GPU display gate')
                if f=='sustained' and x.get('rawBoundsAvailable'):
                    check(x['high']>=x['low']>0 and x['calculatedPercent']==round(x['low']/x['high']*100,2),'stress math')
            original+=1;counts[f,r['disposition']]+=1
    check(original==441,'research records')
    # Regressions for the old C05C extraction defects.
    check(imp.cpu_observations('Geekbench 6: Single 3,668 / Multi 9,498; Geekbench 7: Single 3,225 / Multi 8,881')[1]['version']=='7','version split')
    check(imp.cpu_observations('GB6.7.1 1102 / 3326')[0]['single']==1102,'compact CPU')
    check(not imp.cpu_observations('Geekbench 6: 1,161–1,162 single / 3,315–3,351 multi'),'no range coercion')
    check(not imp.cpu_observations('Incomplete: multi ~2600; single unavailable'),'no unpaired CPU')
    stress=imp.sustained_observations('Steel Nomad Light: High 2,592 / Low 1,584 | Wild Life Extreme Stress: High 5,914 / Low 3,506')
    check([x['protocol'] for x in stress]==['SNL','WLE'],'protocol isolation')
    g=imp.gpu_observations('WLE: 5914 (stress high) / 5800 (UL median)',stress)
    check(g[0]['classification']=='stress-peak-or-ambiguous' and g[1]['classification']=='reported-score','stress versus GPU')
    pct=imp.sustained_observations('WLE: stability 98% (raw bounds unrecorded)')
    check(imp.classify('sustained','WLE: stability 98%',pct)=='not-comparable','percent-only not comparable')
    derived=imp.sustained_observations('WLE: high 2677; low 2080 (derived from 77.7%)')
    check(imp.classify('sustained','derived',derived)=='not-comparable','derived bounds held')
    check(imp.classify('sustained','Unavailable',[])=='unavailable','unavailable')
    if a.workbook:
        pub,ev=imp.build(a.workbook,a.review)
        check(pub==public and ev==evidence,'workbook exact reproducibility')
    # Check the installed contract independently of Prettier's line wrapping.
    gallery=''.join(patch.GALLERY.read_text(encoding='utf-8-sig').split())
    cts=''.join(patch.CTS.read_text(encoding='utf-8-sig').split())
    check('performanceDisposition:f.performanceDisposition' in gallery and 'performanceResearchReference:' in gallery and '!performanceFallback&&!f.primary' in gallery and 'row.dataset.performanceReference=' in gallery,'Gallery install and visible fallback')
    check('performanceDisposition:' in cts and 'performanceResearchReference:' in cts and 'performanceDB04.researchDisplayAuthorized' in cts,'CTS install')
    if a.html:
        audit=module('gallery_audit','audit-phone-gallery.py')
        parser=audit.Gallery()
        html=a.html.read_text(encoding='utf-8');parser.feed(html);parser.close()
        check(set(parser.cards)==set(canonical),'built Gallery identity')
        # Compare with the workbook baseline when supplied; any unexpected data
        # change is a release blocker, not an opportunity to replace existing data.
        baseline={}
        if a.workbook:
            from openpyxl import load_workbook
            w=load_workbook(a.workbook,read_only=True,data_only=True)
            for mid,market,group,f,primary,refs,measure in list(w['Gallery baseline'].values)[1:]:
                baseline[mid,market,f]=[json.loads(primary or 'null'),json.loads(refs or '[]'),json.loads(measure or '[]')]
            w.close()
        seen=0
        for mid,card in parser.cards.items():
            check(set(card['cts'])==set(imp.MARKETS),'built markets')
            for market,payload in card['cts'].items():
                fields={f['key']:f for sec in payload['sections'] for g in sec['groups'] for f in g['fields']}
                for f in imp.FIELDS:
                    x=fields[f]
                    check(x.get('performanceDisposition')==public['models'][mid][f],f'public status {mid}/{market}/{f}')
                    check(not set(x)&{'observations','reported','sourceReferences','verifiedMarkets'},'internal evidence leak')
                    existing=bool(x['primary'] or x['references'] or x['measurements'])
                    expected_ref=None if existing else public['reportedReferences'][mid].get(f)
                    check(x.get('performanceResearchReference')==expected_ref,f'reported reference {mid}/{market}/{f}')
                    seen+=1
                if baseline:
                    for f in ('chipset','ram','storage',*imp.FIELDS):
                        x=fields[f]
                        check([x['primary'],x['references'],x['measurements']]==baseline[mid,market,f],f'baseline changed {mid}/{market}/{f}')
        check(seen==1323,'built benchmark slots')
        check('workbookSha256' not in html and 'galleryPerformanceEvidenceDB04' not in html,'research not serialized')
        print('PASS: built Gallery 147 models, 441 market identities, 1323 benchmark slots; existing values preserved' if baseline else 'PASS: built Gallery identities and 1323 benchmark statuses')
    print('PASS: 441 imported records; exact identities, protocol regressions, reported-reference display authorized; zero new verified-spec or GL approvals')
    for f in imp.FIELDS: print(f,dict((s,n) for (field,s),n in sorted(counts.items()) if f==field))
    print('Published model-level research references:',sum(len(x) for x in public['reportedReferences'].values()))
    print('Workbook-baseline empty market/benchmark cells filled with reported research:',sum(3-len(r['baselineDisplayMarkets']) for m in evidence['models'].values() for r in m['fields'].values() if r['disposition']!='unavailable'))
if __name__=='__main__': main()
