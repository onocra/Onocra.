import register from "../../src/data/diagnosticsguides/contentRegister.json";
import { adminNavigation } from "../_lib/admin-navigation.js";
import { selectIndexedResourceIds } from "../../src/lib/diagnosticsguides/contentIndex.mjs";
import { buildOperationalContentIndex, buildContentReconciliation } from "../_lib/ccr-operational.mjs";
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
    const routes = programme ? register.routes.map(id => {
      const count = selectIndexedResourceIds(index, { programme: programme.id, route: id }).length;
      const query = new URLSearchParams({ programme: programme.id, route: id });
      return `<li><a href="${ROUTE}?${esc(query)}">${esc(labels[id])}</a> — ${count} mapped resources</li>`;
    }).join("") : "";
    const matches = route ? selectIndexedResourceIds(index, { programme: programme.id, route }) : [];
    const results = route ? `<section><h2>${esc(labels[route])}</h2><p>${matches.length} mapped resources. Mapping does not imply approval.</p><ul>${matches.map(id => `<li>${esc(id)}</li>`).join("")}</ul>${matches.length ? "" : "<p>No mapped resources. Classification is pending.</p>"}</section>` : "";
    return respond(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Content &amp; Knowledge Management | ONOCRA</title><style>
    *{box-sizing:border-box}body{margin:0;background:#f7f3e8;color:#20382e;font:16px/1.6 system-ui,sans-serif}header{background:#173c30;color:#fffdf5;padding:24px 5%;border-bottom:3px solid #b38c43;font:700 26px Georgia,serif}main{max-width:1200px;margin:auto;padding:24px}section{background:#fffdf8;border:1px solid #d8d4c6;border-radius:10px;padding:20px;margin:18px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}.tile{display:grid;padding:20px;border:1px solid #bdb6a3;border-radius:8px;background:#faf8ef;color:#204b39}.tile span{font-size:14px}a{color:#194c3a}a:focus-visible{outline:3px solid #806337;outline-offset:3px}h1,h2{font-family:Georgia,serif}
    </style></head><body><header>ONOCRA.TECH · ORPMS</header><main>
    ${adminNavigation("content-management")}
    <h1>Content &amp; Knowledge Management</h1><p>Private administration · Read-only · Publication held</p>
    <section><h2>Executive overview</h2><p>${data.rows.length} reconciled inventory records · ${pending} content candidates awaiting mapping.</p><p>Classification is not approval. Launch readiness is not assessed on this screen.</p></section>
    <section><h2>Programmes</h2><div class="grid">${cards}</div><p>Programme counts may overlap.</p></section>
    ${programme ? `<section><h2>${esc(programme.title)}</h2><ul>${routes}</ul><a href="${ROUTE}">All programmes</a></section>` : ""}
    ${results}
    <section><h2>Specialist controls</h2><p><a href="/admin/diagnosticsguides">Editorial inventory</a> · <a href="/admin/diagnosticsguides-watch-learn">Watch &amp; Learn</a> · <a href="/admin/latest-articles">Latest articles</a> · <a href="/admin/diagnosticsguides-readiness">Database readiness</a></p></section>
    <section><details><summary>Technical reconciliation and inventory roles</summary><ul>${roles}</ul></details></section>
    </main></body></html>`);
  } catch {
    return respond("Content dashboard unavailable.", 503);
  }
}
