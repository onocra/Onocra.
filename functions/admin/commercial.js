import { adminNavigation } from "../_lib/admin-navigation.js";
import { adminSessionFor, ORIGIN } from "../_lib/content-analytics.js";
import { commercialRows, commercialSummary, inspectCommercial, recordCommercial } from "../_lib/commercial-control.js";

const ROUTE = "/admin/commercial";
const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store, private, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
const response = (body,status=200,extra={}) => new Response(body,{status,headers:{...HEADERS,...extra}});
const esc = value => String(value ?? "").replace(/[&<>"']/g,c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const hidden = (name,value) => `<input type="hidden" name="${esc(name)}" value="${esc(value)}">`;
const labels = { "action-required":"Action required", overdue:"Overdue", due:"Due today", upcoming:"Due within 7 days", scheduled:"Scheduled" };
function equal(a,b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let difference = 0;
  for (let i=0;i<a.length;i++) difference |= a.charCodeAt(i)^b.charCodeAt(i);
  return difference === 0;
}
async function readForm(request) {
  if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(request.headers.get("Content-Type") || "")) throw Error("Invalid form");
  const reader = request.body?.getReader();
  if (!reader) throw Error("Invalid body");
  const decoder = new TextDecoder("utf-8",{fatal:true});
  let body="", bytes=0;
  for (;;) {
    const {done,value}=await reader.read();
    if (done) break;
    bytes+=value.byteLength;
    if (bytes>4096) { await reader.cancel(); throw Error("Form too large"); }
    body+=decoder.decode(value,{stream:true});
  }
  const form=new URLSearchParams(body+decoder.decode());
  const fields=["csrf","task","outcome","note","expected"];
  if ([...form].length!==fields.length || fields.some(key=>form.getAll(key).length!==1)) throw Error("Invalid fields");
  return form;
}
function render(registry,session,filter) {
  const all=commercialRows(registry.events);
  const counts=commercialSummary(registry.events);
  const rows=filter==="alerts"?all.filter(r=>r.alert!=="scheduled"):all;
  const metrics=[["Activities",counts.total],["Action required",counts.actionRequired],["Overdue",counts.overdue],["Due today",counts.due],["Due soon",counts.upcoming],["Scheduled",counts.scheduled]];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>ONOCRA · Commercial Management</title><style>
*{box-sizing:border-box}body{margin:0;background:#faf7ee;color:#20392e;font:16px/1.55 system-ui,sans-serif}header{background:#eee8d8;border-bottom:2px solid #bca56b;padding:20px 5%;font:700 29px Georgia,serif}main{max-width:1180px;margin:auto;padding:20px}h1,h2{font-family:Georgia,serif}a{color:#214e39}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #a88335;outline-offset:3px}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}.tile,article{background:#fffdf6;border:1px solid #c8bfa8;border-radius:10px;padding:16px;margin:10px 0}.tile strong{display:block;font-size:26px}.facts{display:flex;flex-wrap:wrap;gap:8px 24px;font-size:14px}.notice{background:#f4eddb;border-left:4px solid #ae8d43;padding:12px}.badge{padding:4px 10px;border-radius:20px;background:#e3eddf;font-weight:700}.urgent{background:#f4ded6;color:#8a281b}.soon{background:#efe2b8;color:#694a12}label{display:block;margin:8px 0}textarea,select,button{font:inherit;border:1px solid #bdb6a3;border-radius:6px;padding:8px}textarea{width:100%;max-width:680px;display:block}button{color:white;background:#204b39;cursor:pointer}small{color:#526458}details{margin:12px 0}summary{cursor:pointer}code{overflow-wrap:anywhere}
@media(prefers-color-scheme:dark){body{background:#182820;color:#f4efdf}article,.tile{background:#263a30;border-color:#68776b}main a,main small{color:#e4e9dc}.notice{background:#37473b;color:#f4efdf}.badge{color:#20392e}.urgent{color:#8a281b}header{color:#20392e}}</style></head><body><header>ONOCRA.<sup>TECH</sup></header><main>${adminNavigation("commercial")}<h1>Commercial Management — partner pipeline</h1><p class="notice"><strong>Advertising activation held.</strong> All dates are review dates, not launch deadlines or authorization to spend, sign contracts or load advertising scripts. Reviews are administrative evidence only.</p><p>${registry.ready?"Review storage available.":"Review storage setup pending. Displaying planned dates only; previous review outcomes not verified. Apply scripts/sql/commercial-review-v1.sql to REVIEW_DB before recording outcomes."}</p><div class="metrics">${metrics.map(([k,v])=>`<div class="tile"><small>${esc(k)}</small><strong>${v}</strong></div>`).join("")}</div><p>Private alerts recalculate daily on access (UTC). No subscriber or external messages are sent. Future eligibility checks do not authorize provider activation.</p><nav aria-label="Activity filter"><a href="${ROUTE}">All activities</a> · <a href="${ROUTE}?filter=alerts">Alerts and upcoming</a></nav>${rows.map(r=>`<article><div class="facts"><span>${esc(r.id)} · ${esc(r.phase)}</span><span class="badge ${["action-required","overdue","due"].includes(r.alert)?"urgent":r.alert==="upcoming"?"soon":""}">${esc(labels[r.alert])}</span></div><h2>${esc(r.title)}</h2><div class="facts"><span>Role: ${esc(r.role)}</span><span>Owner: ${esc(r.owner)}</span><span>Review due: <strong>${esc(r.due)}</strong></span><span>Cycle: ${r.days} days</span></div><p>${esc(r.activity)}</p>${r.source?`<p><a href="${esc(r.source)}" rel="noopener noreferrer">Official reference</a></p>`:""}<p>Latest review: ${esc(r.last ?? "Not recorded")} · ${esc(r.outcome)}${r.evidence?`<br>${esc(r.evidence)}`:""}</p>${registry.ready?`<form method="post" action="${ROUTE}">${hidden("csrf",session.csrf)}${hidden("task",r.id)}${hidden("expected",r.head)}<label>Review outcome <select name="outcome"><option value="reviewed">Reviewed — no outstanding action</option><option value="waiting">Waiting — eligibility or dependency not met</option><option value="action-required">Action required — keep alert open</option></select></label><label>Evidence / next action (10–700 characters)<textarea name="note" minlength="10" maxlength="700" required rows="2"></textarea></label><button>Record review</button></form>`:""}<details><summary>Review history</summary><ul>${registry.events.filter(e=>e.task_id===r.id).slice(-20).reverse().map(e=>`<li>${esc(new Date(e.created_at*1000).toISOString().slice(0,10))} · ${esc(e.outcome)} · ${esc(e.note)}</li>`).join("")||"<li>No recorded history</li>"}</ul></details></article>`).join("")||"<p>No matching activities.</p>"}<p><small>Plan version: ORPMS-COM-01 · No public monetization changes.</small></p></main></body></html>`;
}
export async function onRequest({request,env}) {
  const url=new URL(request.url);
  if (url.origin!==ORIGIN || ![ROUTE,ROUTE+"/"].includes(url.pathname)) return response("Not found",404);
  if (!["GET","HEAD","POST"].includes(request.method)) return response("Method not allowed",405,{Allow:"GET, HEAD, POST"});
  try {
    const session=await adminSessionFor(request,env);
    if (!session || typeof session.csrf!=="string" || !/^[a-f0-9]{64}$/.test(session.csrf)) return response(null,303,{Location:"/admin/reviews"});
    if (request.method==="HEAD") return response(null);
    const registry=await inspectCommercial(env.REVIEW_DB);
    if (request.method==="GET") return response(render(registry,session,url.searchParams.get("filter")));
    if (request.headers.get("Origin")!==ORIGIN) return response("Forbidden",403);
    if (!registry.ready) return response("Review storage unavailable",503);
    let form;
    try { form=await readForm(request); } catch { return response("Invalid form",400); }
    if (!equal(form.get("csrf"),session.csrf)) return response("Forbidden",403);
    if (!/^\d{1,16}$/.test(form.get("expected"))) return response("Invalid review revision",400);
    const saved=await recordCommercial(env.REVIEW_DB,form.get("task"),form.get("outcome"),form.get("note"),Number(form.get("expected")));
    return saved?response(null,303,{Location:ROUTE}):response("Review not recorded. Check evidence and refresh the register.",409);
  } catch { return response("Private commercial register unavailable.",503); }
}
