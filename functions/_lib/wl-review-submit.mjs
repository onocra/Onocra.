
import {
  buildEditorialInventory,
  editorialRevision,
} from "../admin/diagnosticsguides.js";

import {
  evidenceWritesEnabled,
  equalToken,
  readEvidenceForm,
} from "./wl-review-form.mjs";

import {
  appendEvidenceEvent,
} from "./wl-evidence.mjs";

const ORIGIN = "https://onocra.com";
const ROUTE = "/admin/diagnosticsguides-video-review";

export async function submitVideoEvidence(
  request,
  env,
  session
) {
  const url = new URL(request.url);

  if (
    url.origin !== ORIGIN ||
    url.pathname !== ROUTE ||
    request.method !== "POST"
  ) {
    return { status: 405, message: "Invalid request" };
  }

  if (
    !session ||
    !/^[a-f0-9]{64}$/.test(session.csrf ?? "") ||
    !evidenceWritesEnabled(env) ||
    request.headers.get("Origin") !== ORIGIN
  ) {
    return { status: 403, message: "Forbidden" };
  }

  let submission;

  try {
    submission = await readEvidenceForm(request);
  } catch {
    return { status: 400, message: "Invalid evidence form" };
  }

  if (!equalToken(submission.csrf, session.csrf)) {
    return { status: 403, message: "Forbidden" };
  }

  const row = buildEditorialInventory(true).find(
    item =>
      item.kind === "Video" &&
      item.key === submission.row.record_key
  );

  if (!row) {
    return { status: 404, message: "Unknown video record" };
  }

  const revision = await editorialRevision();

  if (submission.row.source_revision !== revision) {
    return {
      status: 409,
      message: "Source revision changed. Reload the review.",
    };
  }

  const today = new Date().toISOString().slice(0, 10);

  const result = await appendEvidenceEvent(
    env.REVIEW_DB,
    submission.row,
    revision,
    today,
    submission.expectedHead
  );

  if (!result.saved) {
    const conflict = [
      "revision-changed",
      "concurrent-review-change",
    ].includes(result.reason);

    return {
      status: conflict ? 409 : 400,
      message: conflict
        ? "Review changed. Reload before saving."
        : `Evidence rejected: ${result.reason}`,
    };
  }

  return {
    status: 303,
    location: `${ROUTE}?${new URLSearchParams({
      key: row.key,
    })}`,
    publicationAuthorized: false,
  };
}
