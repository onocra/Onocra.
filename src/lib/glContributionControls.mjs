// Structural contribution planning only. Never grants evidence approval.
export function planGlContributions(structure, crosswalk) {
  if (structure.release !== 'internal-pilot' || crosswalk.release !== 'internal-pilot') throw new Error('Release held');
  const slots = new Map();
  const features = new Map();
  for (const area of structure.areas) {
    for (const criterion of area.criteria) {
      if (slots.has(criterion)) throw new Error('Duplicate criterion');
      slots.set(criterion, { criterion, area: area.key, features: [], score: null, scoringAuthorized: false });
    }
    for (const group of area.groups) for (const feature of group.features) {
      if (features.has(feature)) throw new Error('Duplicate structural feature');
      features.set(feature, { area: area.key, group: group.spadGroup });
    }
  }
  const seen = new Set(), descriptiveOnly = [];
  for (const row of crosswalk.rows) {
    const expected = features.get(row.feature);
    if (!expected || seen.has(row.feature) || expected.area !== row.area || expected.group !== row.group) throw new Error('Invalid feature mapping');
    if (row.scoringAuthorized !== false || row.status !== 'review-required') throw new Error('Unauthorized crosswalk');
    seen.add(row.feature);
    if (!row.b52.length) descriptiveOnly.push(row.feature);
    if (new Set(row.b52).size !== row.b52.length) throw new Error('Duplicate feature link');
    for (const criterion of row.b52) {
      const slot = slots.get(criterion);
      if (!slot || slot.area !== row.area) throw new Error('Invalid criterion link');
      slot.features.push(row.feature);
    }
  }
  if (seen.size !== features.size || [...slots.values()].some(s => !s.features.length)) throw new Error('Incomplete crosswalk');
  return { release: 'internal-pilot', scoringAuthorized: false, overall: null, slots: [...slots.values()], descriptiveOnly };
}
