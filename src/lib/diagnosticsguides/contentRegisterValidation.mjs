// Structural validation only. Existing release controls remain authoritative.
const object = value =>
  value !== null && typeof value === "object" && !Array.isArray(value);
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
  if (!object(register))
    return {
      valid: false,
      errors: [{ path: "register", reason: "expected-record" }],
      pending,
      publicationAuthorized: false,
    };
  if (register.schemaVersion !== 2)
    fail("schemaVersion", "unsupported-version");
  const programmes = rows(register.programmes, "programmes");
  const programmeIds = ids(
    programmes.map(row => row.id),
    "programmes"
  );
  const ownership = ids(register.ownership, "ownership");
  const routes = ids(register.routes, "routes");
  const topics = rows(register.topics, "topics");
  const topicIds = ids(
    topics.map(row => row.id),
    "topics"
  );
  const requirements = rows(register.requirements, "requirements");
  ids(
    requirements.map(row => row.id),
    "requirements"
  );
  const mappings = rows(register.resourceMappings, "resourceMappings");
  const resourceIds = ids(
    mappings.map(row => row.resourceId),
    "resourceMappings.resourceId"
  );
  ids(
    mappings.map(row => row.sourceRecordKey),
    "resourceMappings.sourceRecordKey"
  );
  const c = register.classification ?? {};
  const levels = ids(c.contentLevels, "classification.contentLevels");
  const audiences = ids(c.targetAudiences, "classification.targetAudiences");
  const modes = ids(c.learningModes, "classification.learningModes");
  const priorities = ids(c.priorities, "classification.priorities");
  const languages = ids(c.languages, "classification.languages");
  const markets = ids(c.markets, "classification.markets");
  const master = register.regionalLanguageMaster;
  if (master !== undefined) {
    if (!object(master)) fail("regionalLanguageMaster", "expected-record");
    else {
      for (const [field, allowed] of [
        ["regions", markets],
        ["languages", languages],
      ]) {
        const path = "regionalLanguageMaster." + field;
        const entries = rows(master[field], path);
        ids(entries.map(row => row.id), path);
        const active = new Set(
          entries.filter(row => row.active === true).map(row => row.id)
        );
        if (
          active.size !== allowed.size ||
          [...allowed].some(id => !active.has(id))
        )
          fail(path, "active-vocabulary-mismatch");
        for (const row of entries) {
          if (!nonempty(row.title) || typeof row.active !== "boolean")
            fail(path, "invalid-master-entry");
          if (
            field === "regions" &&
            (row.id === "global"
              ? row.isoCode !== null
              : typeof row.isoCode !== "string" ||
                !/^[A-Z]{2}$/.test(row.isoCode))
          )
            fail(path, "invalid-region-code");
          if (field === "languages" && !/^[a-z]{2,3}$/.test(row.id))
            fail(path, "invalid-language-code");
        }
      }
      if (
        master.regionLanguageIndependent !== true ||
        master.activationPolicy !== "separate-public-release-approval"
      )
        fail("regionalLanguageMaster", "unsafe-policy");
    }
  }
  const taxonomy = register.editorialTaxonomy;
  if (taxonomy !== undefined) {
    if (!object(taxonomy)) fail("editorialTaxonomy", "expected-record");
    else {
      const areas = rows(taxonomy.thematicAreas, "editorialTaxonomy.thematicAreas");
      ids(areas.map(row => row.id), "editorialTaxonomy.thematicAreas");
      for (const row of areas) {
        if (
          !nonempty(row.title) ||
          (row.programmeId !== null && !programmeIds.has(row.programmeId))
        )
          fail("editorialTaxonomy.thematicAreas", "invalid-thematic-area");
      }
      const groups = rows(taxonomy.audienceGroups, "editorialTaxonomy.audienceGroups");
      ids(groups.map(row => row.id), "editorialTaxonomy.audienceGroups");
      for (const row of groups) {
        if (!nonempty(row.title))
          fail("editorialTaxonomy.audienceGroups", "invalid-title");
        refs(row.audienceIds, audiences, "editorialTaxonomy.audienceGroups");
      }
      if (taxonomy.pendingClassification !== "pending")
        fail("editorialTaxonomy", "invalid-pending-classification");
    }
  }
  if (
    register.launchPolicy?.minimumPercent !== 40 ||
    register.launchPolicy?.measure !== "approved-resource-requirements" ||
    register.launchPolicy?.emptyBaseline !== "not-assessed"
  )
    fail("launchPolicy", "policy-mismatch");
  if (
    register.safeguarding?.minimumDirectContactAge !== 16 ||
    register.deliveryPolicy?.publicActivation !== false
  )
    fail("deliveryPolicy", "unsafe-policy");
  const requirementIds = new Set(requirements.map(row => row.id));
  for (const [i, row] of requirements.entries()) {
    const p = "requirements." + i;
    if (!programmeIds.has(row.programmeId))
      fail(p + ".programmeId", "unknown-id");
    if (!ownership.has(row.ownership)) fail(p + ".ownership", "unknown-id");
    if (!topicIds.has(row.topicId)) fail(p + ".topicId", "unknown-id");
    if (!routes.has(row.routeId)) fail(p + ".routeId", "unknown-id");
  }
  for (const [i, row] of mappings.entries()) {
    const p = "resourceMappings." + i;
    const programmesForRow = refs(
      row.programmeIds,
      programmeIds,
      p + ".programmeIds"
    );
    refs(row.topicIds, topicIds, p + ".topicIds");
    refs(row.routeIds, routes, p + ".routeIds");
    if (row.placements !== undefined) {
      const placements = rows(row.placements, p + ".placements");
      const seen = new Set();
      if (!placements.length) fail(p + ".placements", "empty-selection");
      for (const placement of placements) {
        const key = JSON.stringify([
          placement.programmeId,
          placement.topicId,
          placement.routeId,
        ]);
        if (
          seen.has(key) ||
          !programmesForRow.has(placement.programmeId) ||
          !Array.isArray(row.topicIds) ||
          !row.topicIds.includes(placement.topicId) ||
          !Array.isArray(row.routeIds) ||
          !row.routeIds.includes(placement.routeId)
        )
          fail(p + ".placements", "invalid-or-duplicate-placement");
        seen.add(key);
      }
    }
    if (!ownership.has(row.ownership)) fail(p + ".ownership", "unknown-id");
    if (!levels.has(row.contentLevel)) fail(p + ".contentLevel", "unknown-id");
    if (!priorities.has(row.priority)) fail(p + ".priority", "unknown-id");
    const selected = refs(
      row.targetAudiences,
      audiences,
      p + ".targetAudiences"
    );
    if (selected.has("all") && selected.size !== 1)
      fail(p + ".targetAudiences", "all-must-be-exclusive");
    if (
      programmesForRow.has("seed-sapling") &&
      (selected.size !== 1 || !selected.has("parents-guardians"))
    )
      fail(p + ".targetAudiences", "parent-facing-required");
    refs(row.learningModes, modes, p + ".learningModes", false);
    refs(row.languages, languages, p + ".languages");
    refs(row.markets, markets, p + ".markets");
    for (const field of ["prerequisiteResourceIds", "nextResourceIds"]) {
      if (row[field] !== undefined) {
        const linked = refs(row[field], resourceIds, p + "." + field, false);
        if (linked.has(row.resourceId)) fail(p + "." + field, "self-reference");
      }
    }
    if (row.requirementIds !== undefined) {
      const linked = refs(
        row.requirementIds,
        requirementIds,
        p + ".requirementIds",
        false
      );
      for (const requirement of requirements.filter(item =>
        linked.has(item.id)
      )) {
        if (
          !programmesForRow.has(requirement.programmeId) ||
          row.ownership !== requirement.ownership ||
          !Array.isArray(row.topicIds) ||
          !row.topicIds.includes(requirement.topicId) ||
          !Array.isArray(row.routeIds) ||
          !row.routeIds.includes(requirement.routeId)
        )
          fail(p + ".requirementIds", "requirement-context-mismatch");
      }
    }
    if (row.seo !== undefined) {
      if (!object(row.seo)) fail(p + ".seo", "expected-record");
      else {
        const seo = row.seo;
        for (const field of [
          "primaryKeyword",
          "seoTitle",
          "metaDescription",
          "searchIntent",
          "canonicalPlacement",
          "evidenceId",
        ]) {
          if (seo[field] !== undefined && !nonempty(seo[field]))
            fail(p + ".seo." + field, "expected-text");
        }
        if (seo.secondaryKeywords !== undefined)
          ids(seo.secondaryKeywords, p + ".seo.secondaryKeywords");
        if (
          seo.evidenceGrade !== undefined &&
          !["A", "B", "C"].includes(seo.evidenceGrade)
        )
          fail(p + ".seo.evidenceGrade", "unknown-grade");
        for (const field of ["evidenceDate", "nextReviewOn"]) {
          const value = seo[field];
          if (
            value !== undefined &&
            (typeof value !== "string" ||
              !/^\\d{4}-\\d{2}-\\d{2}$/.test(value) ||
              !Number.isFinite(Date.parse(value)) ||
              new Date(value).toISOString().slice(0, 10) !== value)
          )
            fail(p + ".seo." + field, "invalid-date");
        }
        if (seo.regionalAliases !== undefined) {
          if (!object(seo.regionalAliases))
            fail(p + ".seo.regionalAliases", "expected-record");
          else
            for (const [market, aliases] of Object.entries(
              seo.regionalAliases
            )) {
              if (!markets.has(market))
                fail(p + ".seo.regionalAliases", "unknown-market");
              ids(aliases, p + ".seo.regionalAliases." + market);
            }
        }
      }
    }
    if (
      row.estimatedDurationMinutes !== undefined &&
      (!Number.isFinite(row.estimatedDurationMinutes) ||
        row.estimatedDurationMinutes <= 0)
    )
      fail(p + ".estimatedDurationMinutes", "invalid-duration");
    if (
      row.assessmentRequired !== undefined &&
      typeof row.assessmentRequired !== "boolean"
    )
      fail(p + ".assessmentRequired", "expected-boolean");
    if (context.sourceRecordKeys instanceof Set) {
      if (!context.sourceRecordKeys.has(row.sourceRecordKey))
        fail(p + ".sourceRecordKey", "unknown-source");
    } else pending.push(p + ".sourceRecordKey");
    if ("publicationAuthorized" in row || "publicationAllowed" in row)
      fail(p, "approval-authority-external");
  }
  return {
    valid: errors.length === 0,
    errors,
    pending,
    publicationAuthorized: false,
  };
}
