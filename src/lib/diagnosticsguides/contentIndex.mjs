import { reconcileContentInventory } from "./contentReconciliation.mjs";
import { contentRecordRole } from "./contentRecordRoles.mjs";

const dimensions = {
  programme: "programmeIds",
  topic: "topicIds",
  route: "routeIds",
  ownership: "ownership",
  audience: "targetAudiences",
  level: "contentLevel",
  language: "languages",
  market: "markets",
  learningMode: "learningModes",
};

// Administrative discovery only. Never expose this index as a public feed.
export function buildContentIndex(register, inventory) {
  const reconciliation = reconcileContentInventory(register, inventory);
  const errors = [...reconciliation.errors];
  const sources = new Map(reconciliation.rows.map(row => [row.key, row]));
  const records = new Map();
  const indexes = new Map(Object.keys(dimensions).map(key => [key, new Map()]));
  if (reconciliation.valid) {
    for (const mapping of register.resourceMappings) {
      const source = sources.get(mapping.sourceRecordKey);
      if (!source || contentRecordRole(source.kind) !== "content-candidate") {
        errors.push({
          reason: "not-content-candidate",
          key: mapping.sourceRecordKey,
        });
      }
      if (
        !Array.isArray(mapping.languages) ||
        !mapping.languages.length ||
        !Array.isArray(mapping.markets) ||
        !mapping.markets.length
      ) {
        errors.push({
          reason: "language-and-market-required",
          key: mapping.sourceRecordKey,
        });
      }
    }
  }
  if (!reconciliation.valid || errors.length) {
    return {
      valid: false,
      errors,
      records,
      indexes,
      publicationAuthorized: false,
    };
  }
  for (const mapping of register.resourceMappings) {
    records.set(mapping.resourceId, mapping);
    for (const [dimension, field] of Object.entries(dimensions)) {
      const values = Array.isArray(mapping[field])
        ? mapping[field]
        : [mapping[field]];
      const index = indexes.get(dimension);
      for (const value of values) {
        if (typeof value !== "string") continue;
        if (!index.has(value)) index.set(value, new Set());
        index.get(value).add(mapping.resourceId);
      }
    }
  }
  return {
    valid: true,
    errors,
    records,
    indexes,
    publicationAuthorized: false,
  };
}

// Exact intersection across selected dimensions; no implicit audience fallback.
export function selectIndexedResourceIds(index, filters = {}) {
  if (
    !index?.valid ||
    !filters ||
    typeof filters !== "object" ||
    Array.isArray(filters)
  )
    return [];
  let ids = new Set(index.records.keys());
  for (const [dimension, value] of Object.entries(filters)) {
    if (
      !index.indexes.has(dimension) ||
      typeof value !== "string" ||
      !value.trim()
    )
      return [];
    const matches = index.indexes.get(dimension).get(value);
    ids = new Set([...ids].filter(id => matches?.has(id)));
  }
  const placementFields = {
    programme: "programmeId",
    topic: "topicId",
    route: "routeId",
  };
  const placementFilters = Object.entries(filters).filter(([key]) =>
    Object.hasOwn(placementFields, key)
  );
  return [...ids].filter(id => {
    const row = index.records.get(id);
    if (!placementFilters.length) return true;
    if (Array.isArray(row.placements))
      return row.placements.some(placement =>
        placementFilters.every(
          ([key, value]) => placement[placementFields[key]] === value
        )
      );
    // Ambiguous legacy mappings remain discoverable only by a single dimension.
    if (placementFilters.length < 2) return true;
    return ["programmeIds", "topicIds", "routeIds"].every(
      field => row[field]?.length === 1
    );
  });
}
