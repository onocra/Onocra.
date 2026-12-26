// Read-only administrative monitor. Never executes writes or external requests.
const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store, private, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};
const route = "/admin/social-media-events";
const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

export async function readEventMonitor(db) {
  if (!db || typeof db.prepare !== "function") throw new Error("Database unavailable");
  const schema = await db.prepare("SELECT version FROM sm_event_control_schema WHERE component='SMD-05DEF'").first();
  if (schema?.version !== 1) throw new Error("Event control schema unavailable");
  const totals = await db.prepare("SELECT COUNT(*) AS total, COUNT(CASE WHEN effective_state='blocked' THEN 1 END) AS blocked FROM sm_event_monitor").first();
  const holds = await db.prepare("SELECT COUNT(*) AS total FROM sm_event_hold").first();
  const exceptions = await db.prepare("SELECT COUNT(*) AS total FROM sm_source_exception WHERE state='open-held'").first();
  const result = await db.prepare("SELECT source_system,source_id,language,kind,effective_state,hold_reason FROM sm_event_monitor ORDER BY source_system,source_id,language,event_id LIMIT 100").all();
  for (const n of [totals?.total, totals?.blocked, holds?.total, exceptions?.total]) {
    if (!Number.isSafeInteger(n) || n < 0) throw new Error("Invalid monitor totals");
  }
  if (totals.blocked > totals.total || !Array.isArray(result?.results) || result.results.length > 100) throw new Error("Invalid monitor result");
  return { total: totals.total, blocked: totals.blocked, held: totals.total - totals.blocked, holds: holds.total, exceptions: exceptions.total, rows: result.results };
}

function render(report) {
  const metrics = report ? [[report.total,"Draft events"],[report.held,"Awaiting verification"],[report.blocked,"Blocked events"],[report.holds,"Source holds"],[report.exceptions,"Open exceptions"]] : [];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>ONOCRA · Publication events</title><style>
  *{box-sizing:border-box}body{margin:0;background:#faf7ee;color:#20392e;font:16px/1.55 system-ui,sans-serif}header{background:#eee8d8;padding:20px 5%;font:700 23px Georgia,serif;border-bottom:2px solid #bca56b}main{max-width:1180px;margin:auto;padding:24px 20px}h1,h2{font-family:Georgia,serif}a{color:#204b39}section{padding:18px;margin:14px 0;background:#fffdf6;border:1px solid #c8bfa8;border-radius:12px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.tile{padding:14px;border:1px solid #c8bfa8;border-radius:8px}.number{display:block;font-size:30px;font-weight:700}.hold{border-left:5px solid #a68d4d;padding:12px;background:#f3eee0}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;min-width:580px}td,th{border-bottom:1px solid #d6cdbb;text-align:left;padding:10px;overflow-wrap:anywhere}@media(prefers-color-scheme:dark){body{background:#182820;color:#f4efdf}section,.tile,.hold{background:#263a30;border-color:#68776b}a{color:#e5d7a4}header{color:#20392e}}
  </style></head><body><header>ONOCRA.TECH · Private ORPMS</header><main><a href="/admin/social-media">Social media management</a><h1>Website publication events</h1><p class="hold"><strong>Distribution suspended.</strong> Draft register only. No account connection, publishing or write operations.</p>${report ? `<section><h2>Register overview</h2><div class="grid">${metrics.map(([n,label])=>`<div class="tile"><span class="number">${n}</span>${label}</div>`).join("")}</div></section><section><h2>Review alerts</h2><ul><li>Authenticated production verification and accepted baselines are pending.</li><li>${report.holds} recorded source holds; existing events remain blocked.</li><li>${report.exceptions} open source exceptions require review.</li></ul></section><section><h2>Event register</h2><p>Showing up to 100 draft records. Counts above cover the whole register.</p><div class="scroll"><table><thead><tr><th>Source</th><th>Language</th><th>Event</th><th>Status</th><th>Hold reason</th></tr></thead><tbody>${report.rows.map(r=>`<tr><td>${escape(r.source_system)} · ${escape(r.source_id)}</td><td>${escape(r.language)}</td><td>${escape(r.kind)}</td><td>${escape(r.effective_state)}</td><td>${escape(r.hold_reason ?? "Verification required")}</td></tr>`).join("") || '<tr><td colspan="5">No draft events recorded.</td></tr>'}</tbody></table></div></section>` : '<section><h2>Register unavailable</h2><p>Dedicated database and event schema validation are pending. No register counts are assumed.</p></section>'}</main></body></html>`;
}

// Dependencies are passed from the existing admin route modules, allowing
// authentication/readiness behavior to be tested without a live binding.
export function makeEventMonitorHandler({ origin, sessionFor, inspectReadiness }) {
  return async ({ request, env }) => {
    const url = new URL(request.url);
    const reply = (body, status, extra={}) => new Response(request.method === "HEAD" ? null : body,{status,headers:{...headers,...extra}});
    if (url.origin !== origin || ![route, route+"/"].includes(url.pathname)) return reply("Not found",404);
    if (!["GET","HEAD"].includes(request.method)) return reply("Method not allowed",405,{Allow:"GET, HEAD"});
    try {
      const session = await sessionFor(request,env);
      if (!session || typeof session.csrf !== "string" || !/^[a-f0-9]{64}$/.test(session.csrf)) return reply(null,303,{Location:"/admin/reviews"});
      const state = await inspectReadiness(env);
      if (state?.ready !== true || state.binding !== "present") return reply(render(null),503);
      const report = await readEventMonitor(env.SOCIAL_MEDIA_DB);
      return reply(render(report),200);
    } catch {
      return reply("Publication event register unavailable.",503);
    }
  };
}
