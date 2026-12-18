// Inventory references only; no diagnostic content is copied or released.
export function buildQuickHelpInventory(library, household) {
  const topics = new Map(library.topicRecords.map(row => [row.key, row]));
  const rows = [
    ...library.packs.map(pack => ({
      id: pack.issueId,
      source: "existing-document-library",
      kind: "recovered-diagnostic",
      sourceStatus: pack.status,
      topicCandidates: library.topicRecords
        .filter(row => row.issue === pack.issueId)
        .map(row => row.key),
      publicationReady: false,
    })),
    ...household.packs.map(pack => ({
      id: pack.id,
      source: "household-gap-packs",
      kind: pack.kind,
      sourceStatus: pack.status,
      topicCandidates: pack.topicKeys,
      publicationReady: false,
    })),
  ];
  const ids = rows.map(row => row.id);
  if (ids.some(id => !id) || new Set(ids).size !== ids.length) {
    throw new Error("Missing or duplicate guidance pack identifier");
  }
  return rows.map(row => ({
    ...row,
    quickHelpCandidates: row.topicCandidates.filter(key =>
      topics.get(key)?.routes.includes("quick-help")
    ),
    unresolvedTopics: row.topicCandidates.filter(key => !topics.has(key)),
  }));
}
