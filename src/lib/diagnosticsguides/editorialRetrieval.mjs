import { selectIndexedResourceIds } from "./contentIndex.mjs";

// Administrative retrieval only; never grants publication permission.
export function retrieveEditorialResources(register, index, filters = {}) {
  const empty = { valid: false, rows: [], publicationAuthorized: false };
  if (!index?.valid || !register?.editorialTaxonomy || !register?.regionalLanguageMaster)
    return empty;
  if (!filters || typeof filters !== "object" || Array.isArray(filters))
    return empty;
  const taxonomy = register.editorialTaxonomy;
  const master = register.regionalLanguageMaster;
  const allowed = {
    thematicArea: taxonomy.thematicAreas.map(row => row.id),
    route: register.routes,
    ownership: register.ownership,
    region: master.regions.filter(row => row.active).map(row => row.id),
    audience: taxonomy.audienceGroups.map(row => row.id),
    language: master.languages.filter(row => row.active).map(row => row.id),
  };
  const selected = {};
  for (const [key, value] of Object.entries(filters)) {
    if (!Object.hasOwn(allowed, key) || typeof value !== "string")
      return empty;
    if (value === "") continue;
    const normalized = key === "region" && value === "GB" ? "UK" : value;
    if (!allowed[key].includes(normalized)) return empty;
    selected[key] = normalized;
  }
  const exact = {};
  for (const key of ["route", "ownership", "language"]) {
    if (selected[key]) exact[key] = selected[key];
  }
  if (selected.region) exact.market = selected.region;
  const area = taxonomy.thematicAreas.find(row => row.id === selected.thematicArea);
  if (area?.programmeId) exact.programme = area.programmeId;
  const group = taxonomy.audienceGroups.find(row => row.id === selected.audience);
  const rows = selectIndexedResourceIds(index, exact)
    .map(id => index.records.get(id))
    .filter(row => {
      if (area && !area.programmeId && !row.thematicAreaIds?.includes(area.id))
        return false;
      if (group && !group.audienceIds.some(id => row.targetAudiences.includes(id)))
        return false;
      return true;
    });
  return { valid: true, rows, publicationAuthorized: false };
}
