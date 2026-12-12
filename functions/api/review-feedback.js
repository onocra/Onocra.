// CREATE functions/api/computer-review-feedback.js
// Additive endpoint using REVIEW_DB; existing phones API and tables unchanged.
const COOKIE='__Secure-onocra-computer-review';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(body,status=200,cookie)=>new Response(JSON.stringify(body),{status,headers:{...headers,...(cookie?{'Set-Cookie':cookie}:{})}});
const fail=(code,status=400)=>reply({ok:false,code},status);
const validId=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,100}$/.test(s);
function config(env){
 if(env.COMPUTER_REVIEW_FEEDBACK_ENABLED!=='true'||!env.REVIEW_DB||!validId(env.COMPUTER_REVIEW_ROUND))return null;
 try{const nominees=JSON.parse(env.COMPUTER_REVIEW_NOMINEES||'[]');if(!Array.isArray(nominees)||nominees.length!==2||nominees.some(n=>!n||!validId(n.id)||n.id==='unsure'||typeof n.name!=='string'||!n.name.trim()||n.name.length>150)||nominees[0].id===nominees[1].id)return null;return {round:env.COMPUTER_REVIEW_ROUND,nominees:nominees.map(n=>({id:n.id,name:n.name.trim()}))};}catch{return null;}
}
const tokenOf=req=>{const raw=req.headers.get('Cookie')||'';const match=raw.split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));const token=match?.slice(COOKIE.length+1);return token&&/^[a-f0-9]{64}$/.test(token)?token:null;};
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
async function limitedJson(request){const reader=request.body?.getReader();if(!reader)throw Error('body');const decoder=new TextDecoder();let total=0,text='';while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>8192){await reader.cancel();throw Error('size');}text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
export async function onRequest({request,env}){
 const cfg=config(env);const db=env.REVIEW_DB;
 if(request.method==='GET'){
  if(!cfg)return reply({ready:false,version:'computer-1.0'});
  try{await db.prepare('SELECT id FROM computer_review_feedback LIMIT 1').first();return reply({ready:true,version:'computer-1.0',...cfg});}catch{return reply({ready:false,version:'computer-1.0'});}
 }
 if(request.method!=='POST')return fail('method',405);
 if(!cfg)return fail('not-ready',503);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return fail('origin',403);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return fail('content-type',415);
 let data;try{data=await limitedJson(request);}catch{return fail('invalid-body');}
 if(!data||typeof data!=='object'||Array.isArray(data)||data.round!==cfg.round||data.consent!==true||!['comment','poll'].includes(data.kind)||!['en','de'].includes(data.locale)||!['male','female','prefer-not-to-say'].includes(data.gender)||!['uk','usa','germany','others'].includes(data.residency))return fail('invalid-fields');
 const allowed=cfg.nominees.map(n=>n.id);if(!allowed.includes(data.choice)&&!(data.kind==='poll'&&data.choice==='unsure'))return fail('invalid-choice');
 if(typeof data.comment!=='string'||data.comment.length>470||!data.answers||typeof data.answers!=='object'||Array.isArray(data.answers))return fail('invalid-feedback');
 const entries=Object.entries(data.answers);if(entries.length>10||entries.some(([k,v])=>!/^q(?:0[1-9]|10)$/.test(k)||!['Yes','No','Not sure'].includes(v))||(data.kind==='poll'&&entries.length)||(data.kind==='comment'&&!entries.length&&!data.comment.trim()))return fail('invalid-answers');
 // Cookie is issued only following explicit consent. No raw IP or email stored.
 const existing=tokenOf(request),token=existing||hex(crypto.getRandomValues(new Uint8Array(32)));
 const cookie=existing?undefined:`${COOKIE}=${token}; Path=/api/computer-review-feedback; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000`;
 const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
 try{
  const result=await db.prepare(`INSERT INTO computer_review_feedback(id,round_id,participant_hash,kind,choice,answers_json,comment,gender,residency,locale,consent_version) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`).bind(crypto.randomUUID(),cfg.round,hash,data.kind,data.choice,JSON.stringify(Object.fromEntries(entries.sort(([a],[b])=>a.localeCompare(b)))),data.comment.trim(),data.gender,data.residency,data.locale,'computer-review-v1').run();
  if(result.success!==true)return fail('database',503);
  if(result.meta?.changes!==1)return reply({ok:false,code:'duplicate'},409,cookie);
  return reply({ok:true,status:'pending'},201,cookie);
 }catch{return fail('database',503);}
}
