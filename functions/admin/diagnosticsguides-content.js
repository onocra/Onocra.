import register from "../../src/data/diagnosticsguides/contentRegister.json" with { type: "json" };
import { adminNavigation } from "../_lib/admin-navigation.js";
import { selectIndexedResourceIds } from "../../src/lib/diagnosticsguides/contentIndex.mjs";
import { buildOperationalContentIndex, buildContentReconciliation } from "../_lib/ccr-operational.mjs";
import { buildOperationalLaunchReadiness } from "../_lib/ccr-readiness.mjs";
import { buildWatchLearnInventory } from "../_lib/wl-operational.mjs";
import { buildReviewSchedule } from "../_lib/wl-review-schedule.mjs";
import { sessionFor } from "./diagnosticsguides.js";

const ROUTE = "/admin/diagnosticsguides-content";
const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store, private, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
const respond = (body, status = 200, extra = {}) =>
  new Response(body, { status, headers: { ...headers, ...extra } });

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (url.origin !== "https://onocra.com" || url.pathname !== ROUTE)
    return respond("Not found", 404);
  if (request.method !== "GET")
    return respond("Method not allowed", 405, { Allow: "GET" });
  try {
    const session = await sessionFor(request, env);
    if (!session || !/^[a-f0-9]{64}$/.test(session.csrf ?? ""))
      return respond("Private administration. Sign in first.", 401);
    const data = buildContentReconciliation();
    if (!data.valid) return respond("Content reconciliation unavailable.", 503);
    const readiness = await buildOperationalLaunchReadiness(env.REVIEW_DB);
    const gateRows = readiness.gates.map(gate => {
      const title = register.programmes.find(row => row.id === gate.programmeId)?.title ?? gate.programmeId;
      const owner = gate.ownership === "onocra-original" ? "ONOCRA Original" : "Third-party Recommended";
      const percent = gate.percent === null ? "Not assessed" : gate.percent.toFixed(1) + "%";
      return `<tr><td>${esc(title)}</td><td>${esc(owner)}</td><td>${esc(gate.required)}</td><td>${esc(gate.covered ?? "Not assessed")}</td><td>${esc(percent)}</td><td>${esc(gate.status)}</td></tr>`;
    }).join("");
    let schedule = null;
    try {
      const videos = await buildWatchLearnInventory(env.REVIEW_DB);
      schedule = buildReviewSchedule(videos.videos, videos.today, videos.summary.evidenceAvailable);
    } catch {
      schedule = null;
    }
    const alertRows = schedule ? schedule.alerts.map(alert => {
      const link = alert.key ? "/admin/diagnosticsguides-video-review?" + new URLSearchParams({ key: alert.key }) : "/admin/diagnosticsguides-readiness";
      return `<tr><td>${esc(alert.priority)}</td><td>${esc(alert.title)}</td><td>${esc(alert.message)}</td><td>${esc(alert.date ?? "Not scheduled")}</td><td><a href="${esc(link)}">Review</a></td></tr>`;
    }).join("") : "";
    const selected = url.searchParams.get("programme");
    const programme = register.programmes.find(row => row.id === selected);
    if (selected !== null && !programme) return respond("Invalid programme", 400);
    const index = buildOperationalContentIndex();
    if (!index.valid) return respond("Content index unavailable.", 503);
    const route = url.searchParams.get("route");
    if (route !== null && (!programme || !register.routes.includes(route)))
      return respond("Invalid route", 400);
    const labels = { "quick-help": "Quick Help", "read-learn": "Read & Learn", "watch-learn": "Watch & Learn", "peer-guidance": "Peer Guidance", "build-skills": "Build My Skills" };
    const cards = register.programmes.map(row => {
      const count = selectIndexedResourceIds(index, { programme: row.id }).length;
      return `<a class="tile" href="${ROUTE}?programme=${esc(row.id)}"><strong>${esc(row.title)}</strong><span>${count} mapped resources · ${row.launchGate ? "Primary" : "Secondary"}</span></a>`;
    }).join("");
    const roles = Object.entries(data.roleSummary).map(([role, count]) =>
      `<li>${esc(role)}: ${esc(count)}</li>`
    ).join("");
    const pending = data.rows.filter(row =>
      row.recordRole === "content-candidate" && !row.resourceId
    ).length;
    const queue = data.rows.filter(row =>
      row.recordRole === "content-candidate" && !row.resourceId
    );
    const kind = url.searchParams.get("kind");
    const kinds = [...new Set(queue.map(row => row.kind))].sort();
    if (kind !== null && kind !== "" && !kinds.includes(kind))
      return respond("Invalid inventory kind", 400);
    const filteredQueue = queue.filter(row => !kind || row.kind === kind);
    const queueRows = filteredQueue.map(row => {
      const article = row.kind === "Article";
      const link = article ? "/admin/latest-articles" : "/admin/diagnosticsguides-review?" + new URLSearchParams({ key: row.key });
      return `<tr><td>${esc(row.id)}</td><td>${esc(row.kind)}</td><td>${esc(row.dataset)}</td><td>Pending mapping</td><td><a href="${esc(link)}">Existing editorial controls</a></td></tr>`;
    }).join("");
    const queueForm = `<form method="get" action="${ROUTE}"><label>Resource type<select name="kind"><option value="">All candidates</option>${kinds.map(value => `<option value="${esc(value)}"${kind === value ? " selected" : ""}>${esc(value)}</option>`).join("")}</select></label><button type="submit">Filter queue</button></form>`;
    const routes = programme ? register.routes.map(id => {
      const count = selectIndexedResourceIds(index, { programme: programme.id, route: id }).length;
      const query = new URLSearchParams({ programme: programme.id, route: id });
      return `<li><a href="${ROUTE}?${esc(query)}">${esc(labels[id])}</a> — ${count} mapped resources</li>`;
    }).join("") : "";
    const dimensions = [
      ["ownership", "Ownership", register.ownership],
      ["level", "Content level", register.classification.contentLevels],
      ["audience", "Target audience", register.classification.targetAudiences],
      ["learningMode", "Learning mode", register.classification.learningModes],
    ];
    const filters = {};
    for (const [key, , values] of dimensions) {
      const value = url.searchParams.get(key);
      if (value !== null && value !== "") {
        if (!route || !values.includes(value)) return respond("Invalid filter", 400);
        filters[key] = value;
      }
    }
    const form = route ? `<form method="get" action="${ROUTE}"><input type="hidden" name="programme" value="${esc(programme.id)}"><input type="hidden" name="route" value="${esc(route)}">${dimensions.map(([key, label, values]) => `<label>${esc(label)} <select name="${esc(key)}"><option value="">All</option>${values.map(value => `<option value="${esc(value)}"${filters[key] === value ? " selected" : ""}>${esc(value)}</option>`).join("")}</select></label>`).join("")}<button type="submit">Apply filters</button></form>` : "";
    const matches = route ? selectIndexedResourceIds(index, { programme: programme.id, route, ...filters }) : [];
    const results = route ? `<section><h2>${esc(labels[route])}</h2>${form}<p>${matches.length} mapped resources. Mapping does not imply approval.</p><ul>${matches.map(id => `<li>${esc(id)}</li>`).join("")}</ul>${matches.length ? "" : "<p>No mapped resources. Classification is pending.</p>"}</section>` : "";
    return respond(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Content &amp; Knowledge Management | ONOCRA</title><style>
    *{box-sizing:border-box}body{margin:0;background:#f7f3e8;color:#20382e;font:16px/1.6 system-ui,sans-serif}header{background:#173c30;color:#fffdf5;padding:24px 5%;border-bottom:3px solid #b38c43;font:700 26px Georgia,serif}main{max-width:1200px;margin:auto;padding:24px}section{background:#fffdf8;border:1px solid #d8d4c6;border-radius:10px;padding:20px;margin:18px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}.tile{display:grid;padding:20px;border:1px solid #bdb6a3;border-radius:8px;background:#faf8ef;color:#204b39}.tile span{font-size:14px}a{color:#194c3a}a:focus-visible{outline:3px solid #806337;outline-offset:3px}h1,h2{font-family:Georgia,serif}form{display:flex;flex-wrap:wrap;gap:12px;align-items:end}label{display:grid;gap:4px}select,button{font:inherit;padding:8px;border:1px solid #899b90;border-radius:6px}button{background:#204b39;color:white}.scroll{overflow:auto}table{border-collapse:collapse;width:100%}td,th{padding:10px;text-align:left;border-bottom:1px solid #d8d4c6;overflow-wrap:anywhere}summary{cursor:pointer}
    </style></head><body><header>ONOCRA.TECH · ORPMS</header><main>
    ${adminNavigation("content-management")}
    <h1>Content &amp; Knowledge Management</h1><p>Private administration · Read-only · Publication held</p>
    <section><h2>Executive overview</h2><p>${data.rows.length} reconciled inventory records · ${pending} content candidates awaiting mapping.</p><p>Classification is not approval. Launch readiness is measured separately below.</p></section>
    <section><h2>Independent launch-readiness gates</h2><p>Target: 40% of approved resource requirements in each programme and ownership category. All eight gates must meet the target; no averaging.</p><p>${readiness.valid ? (readiness.launchReady ? "All readiness targets met" : "Launch readiness not established") : "Readiness calculation unavailable"}. Evidence: ${readiness.evidenceAvailable ? "Available for assessment" : "Unavailable or held"}.</p><div class="scroll"><table><thead><tr><th>Programme</th><th>Ownership</th><th>Required</th><th>Covered</th><th>Coverage</th><th>Status</th></tr></thead><tbody>${gateRows || '<tr><td colspan="6">Not assessed.</td></tr>'}</tbody></table></div><p>Multimedia launch credit remains held. Readiness does not authorize publication.</p></section>
    <section><h2>Programmes</h2><div class="grid">${cards}</div><p>Programme counts may overlap.</p></section>
    ${programme ? `<section><h2>${esc(programme.title)}</h2><ul>${routes}</ul><a href="${ROUTE}">All programmes</a></section>` : ""}
    ${results}
    <section><h2>Editorial work queues and review alerts</h2><p><a href="#reconciliation">${pending} content candidates awaiting classification</a></p><h3>Multimedia review schedule</h3>${schedule ? `<p>Critical: ${esc(schedule.summary.critical)} · High priority: ${esc(schedule.summary.high)} · Planning: ${esc(schedule.summary.planning)} · Evidence work queue: ${esc(schedule.summary.workQueue)}</p><details><summary>Open multimedia alerts</summary><div class="scroll"><table><thead><tr><th>Priority</th><th>Resource</th><th>Action required</th><th>Review date</th><th>Action</th></tr></thead><tbody>${alertRows || '<tr><td colspan="5">No outstanding multimedia alerts.</td></tr>'}</tbody></table></div></details>` : "<p>Multimedia review schedule unavailable.</p>"}<p>Counts are tasks, not unique resources. Alerts are calculated when this dashboard is opened.</p><p><a href="/admin/latest-articles">Article review schedule</a> · <a href="/admin/diagnosticsguides">Editorial work queue</a> · <a href="/admin/diagnosticsguides-watch-learn">Multimedia specialist controls</a></p></section>
    <section><h2>Specialist controls</h2><p><a href="/admin/diagnosticsguides">Editorial inventory</a> · <a href="/admin/diagnosticsguides-watch-learn">Watch &amp; Learn</a> · <a href="/admin/latest-articles">Latest articles</a> · <a href="/admin/diagnosticsguides-readiness">Database readiness</a></p></section>
    <section id="reconciliation"><h2>Classification queue</h2><p>Existing content candidates without common mappings. Supporting references and operational controls are excluded.</p>${queueForm}<p>${filteredQueue.length} of ${queue.length} pending candidates.</p><details${kind ? " open" : ""}><summary>Open classification queue</summary><div class="scroll"><table><thead><tr><th>Resource ID</th><th>Type</th><th>Dataset</th><th>Status</th><th>Editorial controls</th></tr></thead><tbody>${queueRows || '<tr><td colspan="5">No pending candidates.</td></tr>'}</tbody></table></div></details><p>Read-only reconciliation. Mapping proposals and approval remain separate.</p></section>
    <section><details><summary>Technical reconciliation and inventory roles</summary><ul>${roles}</ul></details></section>
    </main></body></html>`);
  } catch {
    return respond("Content dashboard unavailable.", 503);
  }
}
