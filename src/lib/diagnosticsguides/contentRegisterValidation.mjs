// Structural validation only. Existing release controls remain authoritative.
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonempty = value => typeof value === "string" && value.trim().length > 0;

export function validateContentRegister(register, context = {}) {
  const errors = [];
  const pending = [];
  const fail = (path, reason) => errors.push({ path, reason });
  const list = (value, path) => {
    if (!Array.isArray(value)) {
      fail(path, "expected-array");
      return [];
    }
    return value;
  };
  const ids = (value, path) => {
    const seen = new Set();
    for (const id of list(value, path)) {
      if (!nonempty(id) || seen.has(id)) fail(path, "invalid-or-duplicate-id");
      else seen.add(id);
    }
    return seen;
  };
  const rows = (value, path) => {
    const result = list(value, path);
    if (result.some(row => !object(row))) fail(path, "expected-record");
    return result.filter(object);
  };
  const refs = (value, allowed, path, required = true) => {
    const selected = ids(value, path);
    if (required && !selected.size) fail(path, "empty-selection");
    for (const id of selected) if (!allowed.has(id)) fail(path, "unknown-id");
    return selected;
  };
  if (!object(register)) return { valid: false, errors: [{ path: "register", reason: "expected-record" }], pending, publicationAuthorized: false };
  if (register.schemaVersion !== 2) fail("schemaVersion", "unsupported-version");
  const programmes = rows(register.programmes, "programmes");
  const programmeIds = ids(programmes.map(row => row.id), "programmes");
  const ownership = ids(register.ownership, "ownership");
  const routes = ids(register.routes, "routes");
  const topics = rows(register.topics, "topics");
  const topicIds = ids(topics.map(row => row.id), "topics");
  const requirements = rows(register.requirements, "requirements");
  ids(requirements.map(row => row.id), "requirements");
  const mappings = rows(register.resourceMappings, "resourceMappings");
  const resourceIds = ids(mappings.map(row => row.resourceId), "resourceMappings.resourceId");
  ids(mappings.map(row => row.sourceRecordKey), "resourceMappings.sourceRecordKey");
  const c = register.classification ?? {};
  const levels = ids(c.contentLevels, "classification.contentLevels");
  const audiences = ids(c.targetAudiences, "classification.targetAudiences");
  const modes = ids(c.learningModes, "classification.learningModes");
  const priorities = ids(c.priorities, "classification.priorities");
  const languages = ids(c.languages, "classification.languages");
  const markets = ids(c.markets, "classification.markets");
  if (register.launchPolicy?.minimumPercent !== 40 || register.launchPolicy?.measure !== "approved-resource-requirements" || register.launchPolicy?.emptyBaseline !== "not-assessed") fail("launchPolicy", "policy-mismatch");
  if (register.safeguarding?.minimumDirectContactAge !== 16 || register.deliveryPolicy?.publicActivation !== false) fail("deliveryPolicy", "unsafe-policy");
  for (const [i, row] of mappings.entries()) {
    const p = "resourceMappings." + i;
    const programmesForRow = refs(row.programmeIds, programmeIds, p + ".programmeIds");
    refs(row.topicIds, topicIds, p + ".topicIds");
    refs(row.routeIds, routes, p + ".routeIds");
    if (!ownership.has(row.ownership)) fail(p + ".ownership", "unknown-id");
    if (!levels.has(row.contentLevel)) fail(p + ".contentLevel", "unknown-id");
    if (!priorities.has(row.priority)) fail(p + ".priority", "unknown-id");
    const selected = refs(row.targetAudiences, audiences, p + ".targetAudiences");
    if (selected.has("all") && selected.size !== 1) fail(p + ".targetAudiences", "all-must-be-exclusive");
    if (programmesForRow.has("seed-sapling") && (selected.size !== 1 || !selected.has("parents-guardians"))) fail(p + ".targetAudiences", "parent-facing-required");
    refs(row.learningModes, modes, p + ".learningModes", false);
    if (row.languages !== undefined) refs(row.languages, languages, p + ".languages");
    if (row.markets !== undefined) refs(row.markets, markets, p + ".markets");
    for (const field of ["prerequisiteResourceIds", "nextResourceIds"]) {
      if (row[field] !== undefined) {
        const linked = refs(row[field], resourceIds, p + "." + field, false);
        if (linked.has(row.resourceId)) fail(p + "." + field, "self-reference");
      }
    }
    if (context.sourceRecordKeys instanceof Set) {
      if (!context.sourceRecordKeys.has(row.sourceRecordKey)) fail(p + ".sourceRecordKey", "unknown-source");
    } else pending.push(p + ".sourceRecordKey");
    if ("publicationAuthorized" in row || "publicationAllowed" in row) fail(p, "approval-authority-external");
  }
  return { valid: errors.length === 0, errors, pending, publicationAuthorized: false };
}
