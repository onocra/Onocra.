// Administrative compatibility projection. The video archives remain authoritative.
const programmeAliases = new Map([
  ["elderly-digital-security", "elderly-digital-independence"],
  ["seed-and-sapling", "seed-sapling"],
]);
const ownershipAliases = new Map([["third-party", "third-party-recommended"]]);

export function buildMultimediaInventory(register, archives) {
  const programmes = new Set(register.programmes.map(row => row.id));
  const ownership = new Set(register.ownership);
  const ids = new Set();
  return archives.flatMap(({ source, videos }) =>
    videos.map(video => {
      if (!video.id || ids.has(video.id)) {
        throw new Error("Missing or duplicate video identifier");
      }
      ids.add(video.id);
      const mapped = (video.learning?.programmes ?? []).map(
        id => programmeAliases.get(id) ?? id
      );
      const originalOwnership = video.learning?.ownership;
      const mappedOwnership =
        ownershipAliases.get(originalOwnership) ?? originalOwnership;
      return {
        id: video.id,
        source,
        routeCandidate: "watch-learn",
        classified: Boolean(video.learning?.classification),
        programmes: [...new Set(mapped.filter(id => programmes.has(id)))],
        unresolvedProgrammes: mapped.filter(id => !programmes.has(id)),
        ownership: ownership.has(mappedOwnership) ? mappedOwnership : null,
        sourceStatus: video.status,
        sourcePublicationAllowed: video.publicationAllowed === true,
        learningApproved: video.learning?.learningApproved === true,
        publicationReady: false,
      };
    })
  );
}
