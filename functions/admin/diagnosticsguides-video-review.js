import { evidenceWritesEnabled } from "../_lib/wl-review-form.mjs";
import { submitVideoEvidence } from "../_lib/wl-review-submit.mjs";
import { renderEvidenceEntry } from "../_lib/wl-review-entry.mjs";


import { adminNavigation } from "../_lib/admin-navigation.js";

import {
  buildEditorialInventory,
  editorialRevision,
  sessionFor,
} from "./diagnosticsguides.js";

import {
  readEvidenceSnapshot,
  buildEvidenceEnvelope,
} from "../_lib/wl-evidence.mjs";

import {
  CLEARANCE_POLICY,
  CLEARANCE_REQUIREMENTS,
} from "../../src/lib/diagnosticsguides/videoClearance.mjs";

import {
  ACCESSIBILITY_POLICY,
  ACCESSIBILITY_REQUIREMENTS,
} from "../../src/lib/diagnosticsguides/learningAccessibility.mjs";

const ROUTE = "/admin/diagnosticsguides-video-review";
const ORIGIN = "https://onocra.com";

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function page(body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Video Review | ONOCRA ORPMS</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f4f2e9;color:#20362c;font:16px/1.6 system-ui,sans-serif}
header{background:#123529;color:white;padding:20px 5%;border-bottom:3px solid #b38c43;font:700 24px Georgia,serif}
main{max-width:1200px;margin:auto;padding:24px}
section{background:white;border:1px solid #d9e4dc;border-radius:12px;padding:20px;margin:18px 0}
h1,h2,h3{font-family:Georgia,serif}
a{color:#194c3a}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px}
.metric{background:#edf3ee;padding:18px;border-radius:8px}
.metric strong{display:block;font-size:28px}
.held{color:#825b19}
.pass{color:#17683b}
.requirement{border-top:1px solid #d9e4dc;padding:14px 0}
small{color:#53685d}
p,code{overflow-wrap:anywhere}
.evidence{white-space:pre-wrap;overflow-wrap:anywhere;background:#f3f6f2;padding:12px}
</style>
</head>
<body>
<header>ONOCRA.TECH · ORPMS · Watch &amp; Learn</header>
<main>${adminNavigation("dg", true)}${body}</main>
</body>
</html>`;
}

function respond(body, status = 200, extra = {}) {
  return new Response(page(body), {
    status,
    headers: { ...HEADERS, ...extra },
  });
}

function recordLink(route, key) {
  return `${route}?${new URLSearchParams({ key })}`;
}

function safeSource(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function renderRequirements(
  title,
  requirements,
  envelope,
  rows
) {
  const passed = envelope.checks.filter(
    check => check.status === "pass"
  ).length;

  return `<section>
    <h2>${esc(title)}</h2>
    <p><strong>${passed} / ${requirements.length}</strong>
    current evidence checks passed</p>
    ${requirements.map(requirement => {
      const check = envelope.checks.find(
        item => item.id === requirement.id
      );

      const latest = rows.find(
        item =>
          item.policy_version === envelope.policy &&
          item.requirement_id === requirement.id
      );

      const blockers = envelope.blockers.filter(
        item => item.startsWith(`${requirement.id}:`)
      );

      return `<div class="requirement">
        <h3>${esc(requirement.id)} · ${esc(
          requirement.name ??
          requirement.label ??
          requirement.title ??
          requirement.id
        )}</h3>
        <p class="${check?.status === "pass" ? "pass" : "held"}">
          ${check?.status === "pass"
            ? "Current evidence passed"
            : "Review required"}
        </p>
        ${latest ? `
          <p>Latest decision: ${esc(latest.decision)}</p>
          <p>Reviewed: ${esc(latest.reviewed_on)}
          · Next review: ${esc(latest.next_review_on)}</p>
          <details>
            <summary>Recorded evidence</summary>
            <p class="evidence">${esc(latest.evidence)}</p>
            <small>Event ${esc(latest.event_id)}</small>
          </details>
        ` : "<p>No evidence recorded.</p>"}
        ${blockers.length
          ? `<p class="held">${esc(blockers.join(" · "))}</p>`
          : ""}
      </div>`;
    }).join("")}
  </section>`;
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);

  if (url.origin !== ORIGIN || url.pathname !== ROUTE)
    return respond("<h1>Not found</h1>", 404);

  if (!["GET", "POST"].includes(request.method))
    return respond(
      "<h1>Method not allowed</h1>",
      405,
      { Allow: "GET, POST" }
    );

  try {
    const session = await sessionFor(request, env);

    if (
      !session ||
      typeof session.csrf !== "string" ||
      !/^[a-f0-9]{64}$/.test(session.csrf)
    ) {
      return respond(
        "<h1>Private administration</h1><p>Sign in through Reviews administration.</p>",
        401
      );
    }

    if (request.method === "POST") {
      const result = await submitVideoEvidence(
        request, env, session
      );

      if (result.status === 303) {
        return new Response(null, {
          status: 303,
          headers: {
            ...HEADERS,
            Location: result.location,
          },
        });
      }

      return respond(
        `<h1>Evidence recording</h1><p>${esc(result.message)}</p>`,
        result.status
      );
    }

    const key = url.searchParams.get("key");

    const row = buildEditorialInventory(true).find(
      item => item.kind === "Video" && item.key === key
    );

    if (!row)
      return respond("<h1>Unknown video record</h1>", 404);

    const revision = await editorialRevision();
    const today = new Date().toISOString().slice(0, 10);
    const rows = await readEvidenceSnapshot(
      env.REVIEW_DB,
      row.key
    );

    const context = {
      videoId: row.id,
      recordKey: row.key,
      rows,
      currentRevision: revision,
      today,
    };

    const clearance = buildEvidenceEnvelope({
      ...context,
      policy: CLEARANCE_POLICY,
    });

    const accessibility = buildEvidenceEnvelope({
      ...context,
      policy: ACCESSIBILITY_POLICY,
    });

    const learning = row.record.learning ?? {};
    const source = safeSource(row.record.url);

    const clearancePassed = clearance.checks.filter(
      item => item.status === "pass"
    ).length;

    const accessibilityPassed = accessibility.checks.filter(
      item => item.status === "pass"
    ).length;

    return respond(`
      <p><a href="/admin/diagnosticsguides-watch-learn">
      Return to Watch &amp; Learn dashboard</a></p>

      <h1>Individual Video Review</h1>

      <section>
        <h2>${esc(row.en || row.id)}</h2>
        <p>${esc(row.de)}</p>
        <p>Video ID: <code>${esc(row.id)}</code></p>
        <p>Publisher: ${esc(row.record.publisher ?? "Not recorded")}</p>
        <p>Ownership: ${esc(learning.ownership ?? "Unclassified")}</p>
        <p>Classification: ${esc(learning.classification ?? "Unclassified")}</p>
        <p>Programmes: ${esc(
          (learning.programmes ?? []).join(", ") ||
          "Not mapped"
        )}</p>
        ${source
          ? `<p><a href="${esc(source)}" target="_blank" rel="noopener noreferrer">Open source video</a></p>`
          : "<p>Source link not available in this view.</p>"}
        <p>Source status: ${esc(row.sourceStatus)}</p>
      </section>

      <div class="grid">
        <div class="metric">
          Video clearance evidence
          <strong>${clearancePassed} / ${CLEARANCE_REQUIREMENTS.length}</strong>
        </div>
        <div class="metric">
          Accessibility evidence
          <strong>${accessibilityPassed} / ${ACCESSIBILITY_REQUIREMENTS.length}</strong>
        </div>
        <div class="metric">
          Publication
          <strong class="held">Held</strong>
          <small>Not authorized by this interface</small>
        </div>
      </div>

      ${renderRequirements(
        "VCC — Video Clearance",
        CLEARANCE_REQUIREMENTS,
        clearance,
        rows
      )}

      ${renderRequirements(
        "SLA — Learning Accessibility",
        ACCESSIBILITY_REQUIREMENTS,
        accessibility,
        rows
      )}

      ${renderEvidenceEntry({
        key,
        revision,
        today,
        rows,
        csrf: session.csrf,
        enabled: evidenceWritesEnabled(env),
      })}

      <section>
        <h2>Editorial and release controls</h2>
        <p><a href="${esc(recordLink(
          "/admin/diagnosticsguides-review", key
        ))}">Editorial review</a></p>
        <p><a href="${esc(recordLink(
          "/admin/diagnosticsguides-quality", key
        ))}">Quality review</a></p>
        <p><a href="${esc(recordLink(
          "/admin/diagnosticsguides-release", key
        ))}">Release control</a></p>
        <small>Current revision: ${esc(revision)}</small>
      </section>

      <section>
        <h2>Operational status</h2>
        <p>Evidence recording: ${
          evidenceWritesEnabled(env)
            ? "Enabled"
            : "Disabled"
        }.</p>
        <p>All recorded decisions remain subject to
        independent editorial and release controls.</p>
        <p>No automatic approval or publication.</p>
      </section>
    `);
  } catch {
    return respond(
      "<h1>Multimedia evidence register unavailable</h1><p>Check the database binding and evidence schema. No automatic migration is attempted.</p>",
      503
    );
  }
}
