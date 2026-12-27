import { adminNavigation } from "../_lib/admin-navigation.js";
import { adminSessionFor, ORIGIN } from "../_lib/content-analytics.js";
import { inspectSocialMedia } from "../_lib/social-media-readiness.js";

const ROUTE = "/admin/social-media";
const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store, private, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};
const response = (body, status = 200, extra = {}) => new Response(body, {
  status, headers: { ...HEADERS, ...extra },
});
const pass = value => value ? "Confirmed" : "Pending / review required";
const bindingLabel = {
  missing: "Dedicated database binding pending",
  present: "Binding present — verify database identity separately",
  shared: "Unsafe shared database — stop and inspect binding",
  unverified: "Database inspection failed",
};
function page(s) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>ONOCRA · Social Media &amp; Digital Outreach</title><style>
*{box-sizing:border-box}body{margin:0;background:#faf7ee;color:#20392e;font:16px/1.6 system-ui,sans-serif}header{padding:20px 5%;background:#eee8d8;border-bottom:2px solid #bca56b;font:700 24px Georgia,serif}main{max-width:1180px;margin:auto;padding:24px 20px}h1,h2{font-family:Georgia,serif;line-height:1.25}section,.tile{background:#fffdf6;border:1px solid #c8bfa8;border-radius:12px;padding:18px;margin:14px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.tile{margin:0}.hold{border-left:5px solid #a68d4d;padding:12px;background:#f3eee0}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;min-width:460px}td,th{text-align:left;border-bottom:1px solid #d6cdbb;padding:10px}code{overflow-wrap:anywhere}a{color:#204b39}a:focus-visible{outline:3px solid #a88335;outline-offset:3px}@media(prefers-color-scheme:dark){body{background:#182820;color:#f4efdf}section,.tile,.hold{background:#263a30;border-color:#68776b}a{color:#e5d7a4}header{color:#20392e}}
</style></head><body><header>ONOCRA.TECH · Private ORPMS</header><main>${adminNavigation("social-media")}<h1>Social Media &amp; Digital Outreach</h1><p>SMD-03 · Foundation and account readiness</p>
<p class="hold"><strong>Publication, spending and metrics collection: HELD.</strong> No account connections, outbound publishing, advertising or writes are implemented.</p>
<section><h2>Phase 1 · Initial account inventory</h2><p>Four proposed accounts, not registered or connected by this module.</p><div class="grid">${["Facebook Page","Instagram","YouTube","Pinterest"].map(label=>`<article class="tile"><h3>${label}</h3><p>Planned · capability unverified · held</p></article>`).join("")}</div><p>Database seed: ${pass(s.accountsReady)}.</p></section>
<section><h2>Six-month rollout</h2><div class="scroll"><table><thead><tr><th>Phase</th><th>Time</th><th>Scope</th></tr></thead><tbody><tr><td>1</td><td>Months 1–2</td><td>Four initial accounts; readiness only</td></tr><tr><td>2</td><td>Months 3–4</td><td>Optional expansion, separate approval</td></tr><tr><td>3</td><td>Months 5–6</td><td>Selective expansion, separate approval</td></tr></tbody></table></div></section>
<section><h2>Database readiness</h2><p><strong>${s.ready ? "Foundation checks passed — activation remains held" : "Foundation setup or verification pending"}</strong></p><p>${bindingLabel[s.binding]}</p><ul><li>Schema version: ${pass(s.schemaReady)}</li><li>Phase register: ${pass(s.phasesReady)}</li><li>Account register: ${pass(s.accountsReady)}</li><li>Database holds: ${pass(s.controlsHeld)}</li><li>Environment holds: ${pass(s.flagsHeld)}</li></ul><p>Configuration and schema checks are not proof of live account eligibility or authorisation.</p></section>
<section><h2>Environment control checks</h2><ul>${s.flags.map(flag=>`<li><code>${flag.name}</code> — ${flag.held?"Held":"Unexpected setting — review required"}</li>`).join("")}</ul></section>
<section><h2>Content planning</h2><p><a href="/admin/social-media-planning">Open content inventory, calendar, bilingual templates and media formats</a></p><p><a href="/admin/social-media-events">Open publication event register and review alerts</a></p><p>Read-only planning is available independently of the database. Distribution queue, campaigns, budget, analytics and live alerts remain planned. No existing publication gates or subscriber notifications are modified.</p></section></main></body></html>`;
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (url.origin !== ORIGIN || ![ROUTE, ROUTE + "/"].includes(url.pathname)) return response("Not found", 404);
  if (!["GET", "HEAD"].includes(request.method)) return response("Method not allowed", 405, { Allow: "GET, HEAD" });
  try {
    const session = await adminSessionFor(request, env);
    if (!session || typeof session.csrf !== "string" || !/^[a-f0-9]{64}$/.test(session.csrf)) {
      return response(null, 303, { Location: "/admin/reviews" });
    }
    const state = await inspectSocialMedia(env);
    const status = state.ready ? 200 : 503;
    return response(request.method === "HEAD" ? null : page(state), status);
  } catch {
    return response(request.method === "HEAD" ? null : "Social media readiness unavailable.", 503);
  }
}
