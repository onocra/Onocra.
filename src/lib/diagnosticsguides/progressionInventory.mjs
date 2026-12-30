// Administrative references only. Existing peer and BMS controls remain authoritative.
export function buildProgressionInventory(peer, curricula) {
  const pathways = peer.pathways.map(row => ({
    id: row.id,
    source: "peerCareerPaths",
    kind: "pathway",
    routeCandidate: "peer-guidance",
    sourceStatus: row.status,
    topicCandidates: peer.topicGuidance
      .filter(topic => topic.pathwayIds.includes(row.id))
      .map(topic => topic.topicKey),
    publicationReady: false,
  }));
  const credentials = peer.credentials.map(row => ({
    id: row.id,
    source: "peerCareerPaths",
    kind: "credential-reference",
    routeCandidate: "peer-guidance",
    sourceStatus: row.reviewStatus,
    pathwayIds: row.pathwayIds,
    publicationReady: false,
  }));
  const lessons = curricula.flatMap(({ source, lessons, mappings }) =>
    lessons.map(row => ({
      id: row.id,
      source,
      kind: "lesson",
      routeCandidate: "build-skills",
      sourceStatus: row.status,
      topicCandidates: mappings
        .filter(mapping => mapping.lessonId === row.id)
        .map(mapping => mapping.topicKey),
      sourcePublicationAllowed: row.publicationAllowed === true,
      publicationReady: false,
    }))
  );
  const rows = [...pathways, ...credentials, ...lessons];
  const ids = rows.map(row => row.id);
  if (ids.some(id => !id) || new Set(ids).size !== ids.length) {
    throw new Error("Missing or duplicate progression resource identifier");
  }
  return rows;
}
