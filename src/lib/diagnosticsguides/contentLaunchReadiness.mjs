import { buildContentIndex } from "./contentIndex.mjs";

// Internal calculation only. Approval evidence must come from the authoritative
// editorial release controls, never from a visitor or a mapping proposal.
export function calculateContentLaunchReadiness(
  register,
  inventory,
  approvedResourceIds
) {
  const index = buildContentIndex(register, inventory);
  const evidenceAvailable = approvedResourceIds instanceof Set;
  const gates = [];
  if (!index.valid)
    return {
      valid: false,
      gates,
      launchReady: false,
      publicationAuthorized: false,
    };
  for (const programme of register.programmes.filter(
    row => row.launchGate === true
  )) {
    for (const ownership of register.ownership) {
      const requirements = register.requirements.filter(
        row => row.programmeId === programme.id && row.ownership === ownership
      );
      const covered = new Set();
      if (evidenceAvailable) {
        for (const mapping of index.records.values()) {
          if (
            !approvedResourceIds.has(mapping.resourceId) ||
            mapping.priority !== "launch-mandatory" ||
            mapping.ownership !== ownership ||
            !mapping.programmeIds.includes(programme.id)
          )
            continue;
          for (const requirement of requirements) {
            if (
              mapping.requirementIds?.includes(requirement.id) &&
              mapping.topicIds.includes(requirement.topicId) &&
              mapping.routeIds.includes(requirement.routeId) &&
              (Array.isArray(mapping.placements)
                ? mapping.placements.some(
                    p =>
                      p.programmeId === requirement.programmeId &&
                      p.topicId === requirement.topicId &&
                      p.routeId === requirement.routeId
                  )
                : ["programmeIds", "topicIds", "routeIds"].every(
                    field => mapping[field].length === 1
                  ))
            )
              covered.add(requirement.id);
          }
        }
      }
      const assessed = evidenceAvailable && requirements.length > 0;
      const percent = assessed
        ? (100 * covered.size) / requirements.length
        : null;
      gates.push({
        programmeId: programme.id,
        ownership,
        required: requirements.length,
        covered: assessed ? covered.size : null,
        percent,
        status: !assessed
          ? "not-assessed"
          : percent >= 40
            ? "met"
            : "below-target",
      });
    }
  }
  return {
    valid: true,
    evidenceAvailable,
    gates,
    launchReady:
      gates.length === 8 && gates.every(gate => gate.status === "met"),
    publicationAuthorized: false,
  };
}
