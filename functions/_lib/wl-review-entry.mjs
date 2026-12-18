
import {
  CLEARANCE_POLICY,
  CLEARANCE_REQUIREMENTS,
} from "../../src/lib/diagnosticsguides/videoClearance.mjs";

import {
  ACCESSIBILITY_POLICY,
  ACCESSIBILITY_REQUIREMENTS,
} from "../../src/lib/diagnosticsguides/learningAccessibility.mjs";

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderEvidenceEntry({
  key,
  revision,
  today,
  rows,
  csrf,
  enabled,
}) {
  if (!enabled) {
    return `<section>
      <h2>Evidence recording</h2>
      <p>Recording is currently disabled.</p>
      <p>Both editorial and multimedia evidence
      write permissions must be enabled.</p>
    </section>`;
  }

  const head = Math.max(
    0,
    ...rows.map(row => Number(row.event_id))
  );

  const next = new Date(`${today}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 90);

  const nextReview = next.toISOString().slice(0, 10);

  const policies = [
    {
      policy: CLEARANCE_POLICY,
      title: "Video Clearance",
      requirements: CLEARANCE_REQUIREMENTS,
    },
    {
      policy: ACCESSIBILITY_POLICY,
      title: "Learning Accessibility",
      requirements: ACCESSIBILITY_REQUIREMENTS,
    },
  ];

  const hidden = (name, value) =>
    `<input type="hidden" name="${esc(name)}"
      value="${esc(value)}">`;

  return `<section>
    <h2>Record review evidence</h2>
    <p>Record only checks that have actually been
    performed. Evidence recording does not authorize
    publication.</p>

    ${policies.map(group => `
      <h3>${esc(group.title)}</h3>

      ${group.requirements.map(requirement => `
        <details style="padding:12px;border-bottom:1px solid #d9e4dc">
          <summary style="cursor:pointer;font-weight:600">
            ${esc(requirement.id)} · ${esc(
              requirement.name ??
              requirement.label ??
              requirement.title ??
              requirement.id
            )}
          </summary>

          <form method="post"
            action="/admin/diagnosticsguides-video-review"
            style="display:grid;gap:12px;margin:16px 0">

            ${hidden("key", key)}
            ${hidden("revision", revision)}
            ${hidden("expected", head)}
            ${hidden("csrf", csrf)}
            ${hidden("policy", group.policy)}
            ${hidden("requirement", requirement.id)}

            <label>Review decision
              <select name="decision" required>
                <option value="">Choose decision</option>
                <option value="pass">Pass</option>
                <option value="changes-required">
                  Changes required
                </option>
                <option value="withdraw">Withdraw</option>
              </select>
            </label>

            <label>Supporting evidence
              <textarea name="evidence"
                rows="5"
                maxlength="4000"
                required
                style="display:block;width:100%;font:inherit"
                placeholder="Record the source, checks performed, findings and supporting references."></textarea>
            </label>

            <label>Reviewed on
              <input type="date"
                name="reviewedOn"
                value="${esc(today)}"
                max="${esc(today)}"
                required>
            </label>

            <label>Next review
              <input type="date"
                name="nextReviewOn"
                value="${esc(nextReview)}"
                required>
            </label>

            <button type="submit"
              style="background:#194c3a;color:white;padding:12px;border:0;border-radius:6px;cursor:pointer;font:inherit">
              Save evidence
            </button>
          </form>
        </details>
      `).join("")}
    `).join("")}

    <p><small>Every saved decision creates a new
    evidence event. Previous decisions are retained
    in the audit register.</small></p>
  </section>`;
}
