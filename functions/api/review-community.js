// REPLACE: functions/api/review-community.js — FR-CV-01A
// Public read-only aggregate endpoint. No cookies, raw comments or identifiers.
const ROUND = 'opening-2026-12-a1-s1';
const MIN = 5;
const PREFIX = '[ONOCRA statements v1] ';
const ELIGIBLE = `f.round_id=? AND f.status='approved' AND f.consent_version='v1'
  AND NOT EXISTS (SELECT 1 FROM review_admin_exclusions x WHERE x.feedback_id=f.id)`;
const POLL = `SELECT f.choice AS k, COUNT(DISTINCT f.participant_hash) AS n FROM review_v12_eligible_ballots f
  WHERE ${ELIGIBLE} AND f.kind='poll' AND f.choice IN ('a1','s1','unsure') GROUP BY f.choice`;
const REGIONS = `SELECT f.residency AS k, COUNT(DISTINCT f.participant_hash) AS n FROM review_v12_eligible_ballots f
  WHERE ${ELIGIBLE} AND f.kind='poll' AND f.choice IN ('a1','s1','unsure') GROUP BY f.residency`;
// Parse ONLY the versioned first line. Never parse optional free-text lines.
// Reject duplicate answers in a single submission; use the latest valid answer
// per browser, nominee and question. Unanswered questions do not count as No.
const OPINIONS = `WITH RECURSIVE
  src AS (SELECT f.id,f.participant_hash,f.choice,f.created_at,
    substr(f.comment,${PREFIX.length+1},instr(f.comment||char(10),char(10))-${PREFIX.length+1})||'; ' AS rest
    FROM review_v12_eligible_opinions f WHERE ${ELIGIBLE} AND f.kind='comment'
      AND f.choice IN ('a1','s1') AND substr(f.comment,1,${PREFIX.length})='${PREFIX}'),
  tokens(id,participant_hash,choice,created_at,rest,token,depth) AS (
    SELECT id,participant_hash,choice,created_at,rest,'',0 FROM src
    UNION ALL SELECT id,participant_hash,choice,created_at,
      substr(rest,instr(rest,'; ')+2),substr(rest,1,instr(rest,'; ')-1),depth+1
    FROM tokens WHERE rest<>'' AND instr(rest,'; ')>0 AND depth<40),
  parsed AS (SELECT id,participant_hash,choice,created_at,substr(token,1,3) AS question,
    substr(token,5) AS answer FROM tokens WHERE depth>0 AND substr(token,4,1)='='
    AND substr(token,1,3) IN ('Q01','Q02','Q03','Q04','Q05','Q06','Q07','Q08','Q09','Q10')),
  valid AS (SELECT id,participant_hash,choice,created_at,question,MAX(answer) AS answer
    FROM parsed GROUP BY id,participant_hash,choice,created_at,question
    HAVING COUNT(*)=1 AND MAX(answer) IN ('Yes','No','Not sure')),
  latest AS (SELECT *,ROW_NUMBER() OVER (PARTITION BY participant_hash,choice,question ORDER BY created_at DESC,id DESC) AS rn FROM valid)
  SELECT choice,question,answer,COUNT(*) AS n FROM latest WHERE rn=1 GROUP BY choice,question,answer`;
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
function json(data,status=200,head=false,extra={}) {return new Response(head?null:JSON.stringify(data),{status,headers:{...headers,...extra}});}
const count=(rows,key)=>Number(rows.find(r=>r.k===key)?.n||0);
export async function onRequest({request,env}) {
  const method=request.method.toUpperCase(),head=method==='HEAD';
  if(method!=='GET'&&!head)return json({ok:false,code:'method'},405,false,{Allow:'GET, HEAD'});
  if(new URL(request.url).searchParams.get('round')!==ROUND)return json({ok:false,code:'unknown-round'},400,head);
  const checks={communityEnabled:env.REVIEW_COMMUNITY_ENABLED==='true',feedbackEnabled:env.REVIEW_FEEDBACK_ENABLED==='true',databaseBound:!!env.REVIEW_DB};
  if(!Object.values(checks).every(Boolean))return json({ready:false,round:ROUND,code:'activation-incomplete',version:'FR-CV-01A',checks},200,head);
  if(head)return json(null,200,true);
  try {
    const results=await env.REVIEW_DB.batch([POLL,OPINIONS,REGIONS].map(sql=>env.REVIEW_DB.prepare(sql).bind(ROUND)));
    if(results.length!==3||results.some(r=>r.success!==true||!Array.isArray(r.results)))throw Error('query');
    const [poll,opinions,regions]=results.map(r=>r.results);
    const choices=['a1','s1','unsure'].map(key=>({key,count:count(poll,key)}));
    const total=choices.reduce((s,r)=>s+r.count,0);
    const statements=['a1','s1'].map(key=>({key,rows:Array.from({length:10},(_,i)=>{
      const id='Q'+String(i+1).padStart(2,'0');
      const values=['Yes','No','Not sure'].map(answer=>Number(opinions.find(r=>r.choice===key&&r.question===id&&r.answer===answer)?.n||0));
      const n=values.reduce((a,b)=>a+b,0);
      return {id,counts:n>=MIN?{yes:values[0],no:values[1],unsure:values[2],total:n}:null};
    })}));
    const regional=['usa','uk','germany','others'].map(key=>({key,count:count(regions,key)}));
    const regionSafe=total>=MIN&&regional.reduce((s,r)=>s+r.count,0)===total&&regional.every(r=>r.count===0||r.count>=MIN);
    return json({ready:true,round:ROUND,statementVersion:'v1',minimum:MIN,
      ballot:total>=MIN?{total,choices}:null,statements,regions:regionSafe?regional:null});
  }catch{return json({ready:false,round:ROUND,code:'results-unavailable'},503);}
}
