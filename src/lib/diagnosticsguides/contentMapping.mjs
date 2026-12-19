import { reconcileContentInventory } from "./contentReconciliation.mjs";
import { contentRecordRole } from "./contentRecordRoles.mjs";

// Preview only: no persistence, approval or publication side effects.
export function previewContentMappings(register, inventory, proposals) {
  const errors = [];
  const baseline = reconcileContentInventory(register, inventory);
  if (!baseline.valid) errors.push(...baseline.errors);
  if (!Array.isArray(proposals)) {
    errors.push({ reason: "invalid-proposals" });
  }
  if (errors.length)
    return {
      valid: false,
      errors,
      proposedRegister: null,
      publicationAuthorized: false,
    };

  const sources = new Map(baseline.rows.map(row => [row.key, row]));
  const existing = new Set(
    register.resourceMappings.map(row => row.sourceRecordKey)
  );
  const requirements = new Map(register.requirements.map(row => [row.id, row]));
  for (const proposal of proposals) {
    const source = sources.get(proposal?.sourceRecordKey);
    if (!source || contentRecordRole(source.kind) !== "content-candidate") {
      errors.push({
        reason: "not-content-candidate",
        key: proposal?.sourceRecordKey,
      });
    }
    if (existing.has(proposal?.sourceRecordKey)) {
      errors.push({
        reason: "existing-mapping-requires-review",
        key: proposal.sourceRecordKey,
      });
    }
    if (
      !Array.isArray(proposal?.languages) ||
      !proposal.languages.length ||
      !Array.isArray(proposal?.markets) ||
      !proposal.markets.length
    ) {
      errors.push({ reason: "language-and-market-required" });
    }
    if (Array.isArray(proposal?.requirementIds)) {
      for (const id of proposal.requirementIds) {
        const requirement = requirements.get(id);
        if (
          !requirement ||
          !Array.isArray(proposal.programmeIds) ||
          !proposal.programmeIds.includes(requirement.programmeId) ||
          !Array.isArray(proposal.topicIds) ||
          !proposal.topicIds.includes(requirement.topicId) ||
          !Array.isArray(proposal.routeIds) ||
          !proposal.routeIds.includes(requirement.routeId) ||
          proposal.ownership !== requirement.ownership
        ) {
          errors.push({ reason: "requirement-dimension-mismatch", id });
        }
      }
    }
  }
  if (errors.length)
    return {
      valid: false,
      errors,
      proposedRegister: null,
      publicationAuthorized: false,
    };
  const proposedRegister = {
    ...register,
    resourceMappings: [...register.resourceMappings, ...proposals],
  };
  const result = reconcileContentInventory(proposedRegister, inventory);
  return {
    valid: result.valid,
    errors: result.errors,
    proposedRegister: result.valid ? proposedRegister : null,
    publicationAuthorized: false,
  };
}
