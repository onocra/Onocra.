import { adminNavigation } from "../_lib/admin-navigation.js";
import { adminSessionFor, ORIGIN } from "../_lib/content-analytics.js";
import { PLANNING_VERSION, CATEGORIES, ALLOCATION, CHANNELS, MEDIA, TEMPLATES, MARKETS, ALERT_RULES, nextMonday, calendar, exportRows } from "../_lib/social-media-planning.js";
const ROUTE="/admin/social-media-planning";
const HEADERS={
  "Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store, private, max-age=0",
  "X-Robots-Tag":"noindex, nofollow, noarchive","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"same-origin",
  "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
const response=(body,status=200,extra={})=>new Response(body,{status,headers:{...HEADERS,...extra}});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const table=(labels,rows)=>`<div class="scroll"><table><thead><tr>${labels.map(x=>`<th scope="col">${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
function page(start,slots){
  const download=kind=>`<a href="${ROUTE}?export=${kind}&amp;start=${esc(start)}">Export ${kind} (CSV)</a>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>ONOCRA Social Media Planning</title><style>
*{box-sizing:border-box}body{margin:0;background:#faf7ee;color:#20392e;font:16px/1.6 system-ui,sans-serif}header{padding:20px 5%;background:#eee8d8;border-bottom:2px solid #bca56b;font:700 24px Georgia,serif}main{max-width:1200px;margin:auto;padding:24px 20px}h1,h2{font-family:Georgia,serif;line-height:1.25}section{background:#fffdf6;border:1px solid #c8bfa8;border-radius:12px;padding:18px;margin:16px 0}.hold{border-left:5px solid #a68d4d;padding:12px;background:#f3eee0}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;min-width:600px}td,th{text-align:left;border-bottom:1px solid #d6cdbb;padding:8px;vertical-align:top}a{color:#204b39}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #a88335;outline-offset:3px}form{display:flex;gap:12px;flex-wrap:wrap;align-items:end}input,button{font:inherit;padding:8px}button{background:#204b39;color:white;border:0;border-radius:5px}@media(prefers-color-scheme:dark){body{background:#182820;color:#f4efdf}section,.hold{background:#263a30;border-color:#68776b}a{color:#e5d7a4}header{color:#20392e}}
</style></head><body><header>ONOCRA.TECH · Private ORPMS</header><main>${adminNavigation("social-media",true)}<p><a href="/admin/social-media">Account &amp; database readiness</a></p><h1>Social Media Content Planning</h1><p>${PLANNING_VERSION} · Read-only policy register</p><p class="hold"><strong>All content, accounts and publication remain held.</strong> These are proposed planning slots and draft template structures, not actual approved content, work assignments or publishing jobs. No source has been cleared here.</p>
<section><h2>Content inventory</h2><p>Mature targets are category review and publication guidance, not additive launch quotas. Existing source review schedules remain authoritative. ${download("categories")}</p>${table(["ID","English","Deutsch (draft label)","Mature target","Review days"],CATEGORIES.map(c=>[c.id,c.en,c.de,c.count===null?"As required":c.count+" / "+c.period,c.reviewDays??"Campaign-specific"]))}<p>Editorial mix target: ${esc(Object.entries(ALLOCATION).map(([k,v])=>k+" "+v+"%").join(" · "))}.</p></section>
<section><h2>Four-week editorial calendar</h2><form method="get" action="${ROUTE}"><label>First Monday <input type="date" name="start" value="${esc(start)}" required></label><button type="submit">Preview calendar</button></form><p>Five original packages per week; Saturday and Sunday reuse approved material. No source is assigned, no dates are operational deadlines, and emergency alerts require source review. ${download("calendar")}</p>${table(["Date","Week","Category","Theme","Package","State"],slots.map(s=>[s.date,s.week,s.category,s.theme,s.kind,s.state]))}</section>
<section><h2>Phase 1 channels and local time windows</h2>${table(["Channel","Initial weekly target","Format"],CHANNELS.map(c=>[c.label,c.weekly,c.en]))}${table(["Market","Locale","Time zone","Local test window"],MARKETS.map(m=>[m.market,m.locale,m.zone,m.window]))}<p>Local windows are test guidance, not scheduled UTC tasks.</p></section>
<section><h2>Bilingual platform templates</h2><p>German variants require native-language review; all final copy, rights and source approvals are separate. ${download("templates")}</p>${table(["Template ID","Locale","Format","Draft pattern","State"],TEMPLATES.map(t=>[t.id,t.locale,t.format,t.copy,t.state]))}</section>
<section><h2>Media formats</h2><p>Design targets, not verified platform limits. Rights and accessibility review mandatory. ${download("media")}</p>${table(["Format","Dimensions","Target","Rights","State"],MEDIA.map(m=>[m.id,m.dimensions,m.en,m.rights,m.state]))}</section>
<section><h2>Planning alerts &amp; Excel controls</h2>${table(["Rule","Trigger","Severity"],ALERT_RULES.map(r=>[r.id,r.rule,r.severity]))}<p>Alert definitions only; no overdue incidents inferred or sent. CSV exports open in Excel; they are read-only snapshots of this policy. SMD-04B provides a separate local XLSX export and validated preview utility (see repository docs/orpms/smd-04b-workbook.md). Browser upload, named-actor approval, persistent writes and live alert scheduling remain held.</p></section></main></body></html>`;
}
export async function onRequest({request,env}){
  const url=new URL(request.url);
  if(url.origin!==ORIGIN||![ROUTE,ROUTE+"/"].includes(url.pathname)) return response("Not found",404);
  if(!["GET","HEAD"].includes(request.method)) return response("Method not allowed",405,{"Allow":"GET, HEAD"});
  try{
    const session=await adminSessionFor(request,env);
    if(!session||typeof session.csrf!=="string"||!/^[a-f0-9]{64}$/.test(session.csrf)) return response(null,303,{Location:"/admin/reviews"});
    const start=url.searchParams.get("start")??nextMonday();
    let slots; try{slots=calendar(start);}catch{return response("Please choose a valid Monday.",400);}
    const kind=url.searchParams.get("export");
    if(kind!==null){
      if(!["categories","templates","media","calendar"].includes(kind)) return response("Unknown export.",400);
      return response(request.method==="HEAD"?null:exportRows(kind,start),200,{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="onocra-smd-${kind}.csv"`});
    }
    return response(request.method==="HEAD"?null:page(start,slots));
  }catch{return response("Planning register unavailable.",503);}
}
