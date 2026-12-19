// Inventory roles are not publication decisions or launch readiness credits.
const candidates = new Set([
  "Resource",
  "Course",
  "Diagnostic pack",
  "Lesson",
  "Video",
  "Career pathway",
  "Article",
]);
const references = new Set([
  "Source",
  "Credential",
  "External training reference",
  "Digital product reference",
  "Priority training pathway",
  "Prospective institution",
]);
const controls = new Set([
  "Institutional reservation",
  "Service control",
  "Programme handoff",
]);

export function contentRecordRole(kind) {
  if (candidates.has(kind)) return "content-candidate";
  if (references.has(kind)) return "supporting-reference";
  if (controls.has(kind)) return "operational-control";
  return "unclassified-kind";
}

export function classifyInventoryRoles(rows) {
  if (!Array.isArray(rows)) throw new TypeError("Expected inventory rows");
  const classified = rows.map(row => ({
    ...row,
    recordRole: contentRecordRole(row.kind),
    launchCredit: false,
  }));
  const summary = {};
  for (const role of [
    "content-candidate",
    "supporting-reference",
    "operational-control",
    "unclassified-kind",
  ]) {
    summary[role] = classified.filter(row => row.recordRole === role).length;
  }
  return { rows: classified, summary, publicationAuthorized: false };
}
