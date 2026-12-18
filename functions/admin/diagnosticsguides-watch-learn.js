import { buildReviewSchedule } from "../_lib/wl-review-schedule.mjs";
import { adminNavigation } from "../_lib/admin-navigation.js";
import { sessionFor } from "./diagnosticsguides.js";
import { buildWatchLearnInventory } from "../_lib/wl-operational.mjs";

const ROUTE = "/admin/diagnosticsguides-watch-learn";

const PROGRAMMES = {
  "elderly-digital-independence": "Elderly Digital Security & Independence",
  "seed-sapling": "Seed & Sapling",
  "household-digital-empowerment": "Household Digital Security & Empowerment",
  "catch-the-leap": "Catch the Leap",
  "latest-technology-highlights": "Latest Technology Highlights",
};

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store, private, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );

const respond = (body, status = 200, extra = {}) =>
  new Response(body, {
    status,
    headers: { ...HEADERS, ...extra },
  });

function metric(label, value) {
  return `<div class="metric"><small>${esc(label)}</small>
    <strong>${esc(value)}</strong></div>`;
}

function options(values, selected) {
  return values
    .map(
      ([value, label]) =>
        `<option value="${esc(value)}"${value === selected ? " selected" : ""}>${esc(label)}</option>`,
    )
    .join("");
}

function recordLink(route, key, label) {
  return `<a href="${esc(route + "?" + new URLSearchParams({ key }))}">${esc(label)}</a>`;
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);

  if (
    url.origin !== "https://onocra.com" ||
    url.pathname !== ROUTE
  ) {
    return respond("Not found", 404);
  }

  if (request.method !== "GET") {
    return respond("Method not allowed", 405, {
      Allow: "GET",
    });
  }

  try {
    const session = await sessionFor(request, env);

    if (
      !session ||
      typeof session.csrf !== "string" ||
      !/^[a-f0-9]{64}$/.test(session.csrf)
    ) {
      return respond("Private administration. Sign in first.", 401);
    }

    const data = await buildWatchLearnInventory(env.REVIEW_DB);
    const schedule = buildReviewSchedule(
      data.videos,
      data.today,
      data.summary.evidenceAvailable
    );

    const alertRows = schedule.alerts.map(alert => `
      <tr>
        <td>${esc(alert.priority)}</td>
        <td>${esc(alert.title)}</td>
        <td>${esc(alert.message)}</td>
        <td>${esc(alert.date ?? "Not scheduled")}</td>
        <td>${alert.key
          ? recordLink(
              "/admin/diagnosticsguides-video-review",
              alert.key,
              "Review"
            )
          : "Check configuration"}</td>
      </tr>
    `).join("");
    const s = data.summary;

    const programme = url.searchParams.get("programme") || "all";
    const ownership = url.searchParams.get("ownership") || "all";

    const programmeOptions = [
      ["all", "All programmes"],
      ...Object.entries(PROGRAMMES),
      ["unmapped", "Unmapped resources"],
    ];

    const ownershipOptions = [
      ["all", "All ownership types"],
      ["onocra", "ONOCRA original"],
      ["third-party", "Third-party recommended"],
      ["unclassified", "Unclassified"],
    ];

    if (
      !programmeOptions.some(([id]) => id === programme) ||
      !ownershipOptions.some(([id]) => id === ownership)
    ) {
      return respond("Invalid filter", 400);
    }

    const filtered = data.videos.filter(
      (v) =>
        (programme === "all" ||
          (programme === "unmapped" && !v.programmes.length) ||
          v.programmes.includes(programme)) &&
        (ownership === "all" || v.ownership === ownership),
    );

    const percent = s.total
      ? ((s.classified / s.total) * 100).toFixed(1)
      : "0.0";

    const programmeRows = Object.entries(PROGRAMMES)
      .map(([id, name]) => {
        const members = data.videos.filter((v) =>
          v.programmes.includes(id),
        );

        return `<tr>
          <td><a href="${ROUTE}?programme=${esc(id)}">${esc(name)}</a></td>
          <td>${members.length}</td>
          <td>${members.filter((v) => v.ownership === "onocra").length}</td>
          <td>${members.filter((v) => v.ownership === "third-party").length}</td>
          <td>${members.filter((v) => v.readiness.learningReady).length}</td>
        </tr>`;
      })
      .join("");

    const videoRows = filtered
      .map((v) => {
        const blockers = v.readiness.blockers
          .map((item) => `<li>${esc(item)}</li>`)
          .join("");

        const review = !v.nextReviewOn
          ? "Not scheduled"
          : v.nextReviewOn <= data.today
            ? "Review due: " + v.nextReviewOn
            : v.nextReviewOn;

        return `<tr>
          <td><strong>${esc(v.en)}</strong><br>
          <small>${esc(v.de)}</small><br>
          <code>${esc(v.id)}</code></td>
          <td>${esc(v.ownership)}<br>
          ${esc(v.classification || "Pending")}</td>
          <td>${v.programmes.map((id) => esc(PROGRAMMES[id] || id)).join("<br>") || "Unmapped"}</td>
          <td>${v.readiness.learningReady ? "Ready" : "Held"}</td>
          <td>${v.readiness.clearanceReady ? "Ready" : "Held"}<br>
    <small>${v.evidence.available
      ? v.evidence.clearancePassed + "/10 evidence checks"
      : "Evidence unavailable"}</small></td>
          <td>${v.readiness.accessibilityReady ? "Ready" : "Held"}<br>
    <small>${v.evidence.available
      ? v.evidence.accessibilityPassed + "/10 evidence checks"
      : "Evidence unavailable"}</small></td>
          <td>${esc(review)}<br>
    <small>Evidence review: ${esc(
      v.evidence.available
        ? v.evidence.nextEvidenceReviewOn ?? "Not scheduled"
        : "Unavailable"
    )}</small></td>
          <td><details><summary>${v.readiness.blockers.length} requirements</summary>
          <ul>${blockers}</ul></details></td>
          <td>
          ${recordLink("/admin/diagnosticsguides-video-review", v.key, "Video Evidence Review")}<br>
    ${recordLink("/admin/diagnosticsguides-review", v.key, "Editorial")}<br>
          ${recordLink("/admin/diagnosticsguides-quality", v.key, "Quality")}<br>
          ${recordLink("/admin/diagnosticsguides-release", v.key, "Release")}
          </td>
        </tr>`;
      })
      .join("");

    return respond(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Watch & Learn Control | ONOCRA</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f4f1e8;color:#20382e;font:15px/1.6 system-ui,sans-serif}
header{background:#173c30;color:#fffdf5;padding:24px 5%;border-bottom:3px solid #b38c43;font:700 26px Georgia,serif}
main{max-width:1500px;margin:auto;padding:24px}
h1,h2{font-family:Georgia,serif}
section{background:#fffdf8;border:1px solid #d8d4c6;border-radius:10px;padding:20px;margin:18px 0}
.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
.metric{padding:16px;border:1px solid #d8d4c6;border-radius:8px;background:#faf8ef}
.metric strong{display:block;font-size:28px;color:#204b39}
.metric small{color:#53685d}
.scroll{overflow:auto}
table{border-collapse:collapse;width:100%}
td,th{padding:12px;text-align:left;vertical-align:top;border-bottom:1px solid #ddd9cc}
th{background:#e9eee6}
a{color:#194c3a}
form{display:flex;flex-wrap:wrap;gap:16px;align-items:end}
label{display:grid;gap:5px}
select,button{font:inherit;padding:10px;border:1px solid #899b90;border-radius:6px}
button{background:#204b39;color:white;cursor:pointer}
progress{width:100%;height:18px;accent-color:#43866a}
code{overflow-wrap:anywhere}
small{color:#53685d}
details{min-width:130px}
summary{cursor:pointer}
.inventory{min-width:1250px}
</style>
</head>
<body>
<header>ONOCRA.TECH · Watch &amp; Learn Control</header>
<main>
${adminNavigation("dg", true)}
<h1>Multimedia Resource Management</h1>
<p>Private operational inventory · Read-only monitoring</p>

<section>
<h2>Executive overview</h2>
<div class="metrics">
${metric("Registered videos", s.total)}
${metric("Classified profiles", s.classified)}
${metric("Profiles pending", s.unclassified)}
${metric("Assessment references", data.assessmentCount)}
${metric("Source eligible", s.sourceEligible)}
${metric("Learning ready", s.learningReady)}
${metric("Clearance ready", s.clearanceReady)}
    ${metric("Evidence register", s.evidenceAvailable ? "Connected" : "Unavailable")}
    ${metric("Evidence started", s.evidenceStarted ?? "Not assessed")}
    ${metric("Clearance evidence complete", s.clearanceEvidenceComplete ?? "Not assessed")}
    ${metric("Accessibility evidence complete", s.accessibilityEvidenceComplete ?? "Not assessed")}
${metric("Accessibility ready", s.accessibilityReady)}
${metric("Publication authorization", "Not assessed")}
</div>
<h3>Learning profile preparation — ${percent}%</h3>
<progress value="${s.classified}" max="${Math.max(1, s.total)}"></progress>
<p>Classification progress is not publication readiness.</p>
</section>

<section>
<h2>Review schedule and internal alerts</h2>
<div class="metrics">
${metric("Critical alerts", schedule.summary.critical)}
${metric("High priority", schedule.summary.high)}
${metric("Planning tasks", schedule.summary.planning)}
${metric("Evidence work queue", schedule.summary.workQueue)}
${metric("Total outstanding alerts", schedule.summary.total)}
</div>
<p>Counts represent tasks and alerts, not unique videos.</p>
<details>
<summary>Open prioritised review schedule</summary>
<div class="scroll">
<table>
<thead><tr>
<th>Priority</th><th>Resource</th><th>Required action</th>
<th>Review date</th><th>Action</th>
</tr></thead>
<tbody>${alertRows || '<tr><td colspan="5">No outstanding alerts.</td></tr>'}</tbody>
</table>
</div>
</details>
</section>

<section>
<h2>Programme inventory</h2>
<div class="scroll">
<table>
<thead><tr>
<th>Programme</th><th>Mapped videos</th>
<th>ONOCRA original</th><th>Third-party</th>
<th>Learning ready</th>
</tr></thead>
<tbody>${programmeRows}</tbody>
</table>
</div>
<p>Resources may belong to multiple programmes. Programme counts are not additive.</p>
</section>

<section>
<h2>Individual resource inventory</h2>
<form method="get" action="${ROUTE}">
<label>Programme
<select name="programme">${options(programmeOptions, programme)}</select>
</label>
<label>Ownership
<select name="ownership">${options(ownershipOptions, ownership)}</select>
</label>
<button type="submit">Apply filters</button>
<a href="${ROUTE}">Reset</a>
</form>
<p>Showing ${filtered.length} of ${s.total} registered videos.</p>
<div class="scroll">
<table class="inventory">
<thead><tr>
<th>Video</th><th>Ownership / type</th><th>Programmes</th>
<th>Learning</th><th>Clearance</th><th>Accessibility</th>
<th>Next review</th><th>Outstanding requirements</th>
<th>Existing controls</th>
</tr></thead>
<tbody>${videoRows || '<tr><td colspan="9">No matching resources.</td></tr>'}</tbody>
</table>
</div>
</section>

<section>
<h2>Operational safeguards</h2>
<p>Structured multimedia evidence is retrieved from the evidence register when available. Evidence completion does not constitute publication authorization. Live release decisions are not yet assessed here. Existing editorial and release controls remain authoritative.</p>
<p>No database writes, publication, migration or bulk approval is performed.</p>
<p>Evaluation date: ${esc(data.today)}</p>
<p>Editorial revision: <code>${esc(data.currentRevision)}</code></p>
</section>
</main>
</body>
</html>`);
  } catch {
    return respond("Watch & Learn inventory unavailable.", 503);
  }
}
