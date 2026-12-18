
const FIELDS = [
  "key",
  "revision",
  "expected",
  "policy",
  "requirement",
  "decision",
  "evidence",
  "reviewedOn",
  "nextReviewOn",
  "csrf",
];

export function evidenceWritesEnabled(env) {
  return (
    env.DG_EDITORIAL_WRITES_ENABLED === "true" &&
    env.DG_MULTIMEDIA_EVIDENCE_WRITES_ENABLED === "true"
  );
}

export function equalToken(a, b) {
  if (
    typeof a !== "string" ||
    typeof b !== "string" ||
    !/^[a-f0-9]{64}$/.test(a) ||
    !/^[a-f0-9]{64}$/.test(b)
  ) return false;

  let diff = 0;

  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return diff === 0;
}

export async function readEvidenceForm(request) {
  const type = request.headers.get("Content-Type") || "";

  if (
    !/^application\/x-www-form-urlencoded(?:;|$)/i.test(type)
  ) throw new Error("Invalid form type");

  const reader = request.body?.getReader();

  if (!reader) throw new Error("Missing request body");

  const decoder = new TextDecoder("utf-8", {
    fatal: true,
  });

  let size = 0;
  let body = "";

  for (;;) {
    const { done, value } = await reader.read();

    if (done) break;

    size += value.byteLength;

    if (size > 65536) {
      await reader.cancel();
      throw new Error("Form too large");
    }

    body += decoder.decode(value, {
      stream: true,
    });
  }

  const form = new URLSearchParams(
    body + decoder.decode()
  );

  if (
    [...form.keys()].length !== FIELDS.length ||
    FIELDS.some(key => form.getAll(key).length !== 1)
  ) throw new Error("Invalid form fields");

  const expected = form.get("expected");

  if (
    !/^(0|[1-9]\d*)$/.test(expected) ||
    !Number.isSafeInteger(Number(expected))
  ) throw new Error("Invalid expected event");

  const evidence = form.get("evidence").trim();

  if (
    !evidence ||
    evidence.length > 4000 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(evidence)
  ) throw new Error("Invalid evidence");

  return {
    csrf: form.get("csrf"),
    expectedHead: Number(expected),
    row: {
      record_key: form.get("key"),
      source_revision: form.get("revision"),
      policy_version: form.get("policy"),
      requirement_id: form.get("requirement"),
      decision: form.get("decision"),
      evidence,
      reviewed_on: form.get("reviewedOn"),
      next_review_on: form.get("nextReviewOn"),
      actor: "shared-onocra-admin",
    },
  };
}
