import test from "node:test";
import assert from "node:assert/strict";
import {PLANNING_VERSION,CATEGORIES,ALLOCATION,CHANNELS,MEDIA,TEMPLATES,calendar,nextMonday,exportRows,validateDraftRows} from "../../functions/_lib/social-media-planning.js";
import {onRequest} from "../../functions/admin/social-media-planning.js";
const start="2027-01-04";
const auth={REVIEW_ADMIN_PASSWORD:"synthetic-password-for-tests-only",REVIEW_DB:{prepare:()=>({bind:()=>({first:async()=>({csrf:"a".repeat(64)})})})}};
const req=(suffix="",method="GET",cookie=true,origin="https://onocra.com")=>new Request(origin+"/admin/social-media-planning"+suffix,{method,headers:cookie?{Cookie:"__Host-onocra-review-admin="+"b".repeat(64)}:{}});
test("24 categories and complete review policy; focus and format allocations",()=>{
  assert.equal(CATEGORIES.length,24);assert.equal(new Set(CATEGORIES.map(c=>c.id)).size,24);
  assert.ok(CATEGORIES.every(c=>c.state==="planned"&&c.sourceReviewAuthoritative));
  assert.equal(Object.values(ALLOCATION).reduce((a,b)=>a+b,0),100);
  assert.equal(ALLOCATION.security+ALLOCATION.parenting,55);
  assert.deepEqual(CHANNELS.map(c=>c.id),["facebook","instagram","youtube","pinterest"]);
});
test("eight draft locale/platform templates, known media, no approvals",()=>{
  assert.equal(TEMPLATES.length,8);assert.equal(new Set(TEMPLATES.map(t=>t.id)).size,8);
  for(const t of TEMPLATES){assert.equal(t.state,"draft-held");assert.equal(t.nativeReviewRequired,t.locale==="de");assert.ok(t.media.split(",").every(m=>MEDIA.some(x=>x.id===m)));}
});
test("four-week calendar has five original slots and two reuse slots each week",()=>{
  const slots=calendar(start);assert.equal(slots.length,28);assert.equal(new Set(slots.map(s=>s.id)).size,28);
  for(let w=1;w<=4;w++){const list=slots.filter(s=>s.week===w);assert.equal(list.filter(s=>s.kind==="original").length,5);assert.equal(list.filter(s=>s.kind==="reuse").length,2);}
  assert.ok(slots.every(s=>s.state==="planned-held"&&s.sourceId===""&&CATEGORIES.some(c=>c.id===s.category)));
});
test("UTC date validation handles invalid dates and non-Mondays",()=>{
  assert.equal(nextMonday(new Date("2027-01-05T23:00:00Z")),"2027-01-11");
  assert.equal(nextMonday(new Date("2027-01-04T01:00:00Z")),start);
  for(const d of ["2027-01-05","2027-02-30","bad","<script>"])assert.throws(()=>calendar(d));
});
test("CSV exports bounded catalogue, no private state or activation; invalid kind rejected",()=>{
  for(const k of ["categories","templates","media","calendar"]){const csv=exportRows(k,start);assert.ok(csv.startsWith("\ufeff"));assert.ok(csv.endsWith("\r\n"));assert.ok(!csv.includes("credential_binding_ref"));}
  assert.throws(()=>exportRows("unknown",start));
});
const row={slot_id:"SMD-SLOT-"+start,source_system:"LFA",source_id:"LFA-001",expected_plan_version:PLANNING_VERSION};
test("draft validation is syntactic only, never approves, stale versions and extra fields rejected",()=>{
  const result=validateDraftRows([row],start);assert.equal(result.ok,true);assert.equal(result.rows[0].sourceVerified,false);assert.equal(result.rows[0].state,"draft-held");
  for(const rows of [[row,row],[{...row,source_id:"=1+1"}],[{...row,expected_plan_version:"old"}],[{...row,approved:true}],[{...row,slot_id:"SMD-SLOT-2027-02-01"}]]){const r=validateDraftRows(rows,start);assert.equal(r.ok,false);assert.deepEqual(r.rows,[]);}
});
test("private route rejects unauthorized, wrong origin and writes",async()=>{
  assert.equal((await onRequest({request:req("","GET",false),env:auth})).status,303);
  assert.equal((await onRequest({request:req("","GET",true,"https://invalid.example"),env:auth})).status,404);
  assert.equal((await onRequest({request:req("","POST"),env:auth})).status,405);
});
test("planning available without social DB, all held and private",async()=>{
  const r=await onRequest({request:req("?start="+start),env:auth});assert.equal(r.status,200);assert.match(r.headers.get("Cache-Control"),/no-store/);
  const body=await r.text();assert.match(body,/All content, accounts and publication remain held/);assert.match(body,/SM-24/);assert.match(body,/SMD-T-pinterest-de/);
});
test("authenticated export is CSV, invalid start/kind fail, HEAD empty",async()=>{
  const r=await onRequest({request:req("?start="+start+"&export=calendar"),env:auth});assert.equal(r.status,200);assert.match(r.headers.get("Content-Type"),/text\/csv/);assert.match(r.headers.get("Content-Disposition"),/attachment/);
  assert.equal((await onRequest({request:req("?start=bad"),env:auth})).status,400);
  assert.equal((await onRequest({request:req("?export=bad"),env:auth})).status,400);
  const head=await onRequest({request:req("","HEAD"),env:auth});assert.equal(head.status,200);assert.equal(await head.text(),"");
});
