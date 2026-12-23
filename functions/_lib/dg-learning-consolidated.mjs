import readiness from "../../src/data/diagnosticsguides/learningConsolidatedReadiness.json" with { type: "json" };
import checks from "../../src/data/diagnosticsguides/learningConsolidatedCheckPlan.json" with { type: "json" };

export function inspectConsolidated(r = readiness, c = checks) {
  const require = (condition) => { if (!condition) throw new Error("Consolidated learning planning invariant failed"); };
  const held = x => x.publication === "held" && x.publicationAllowed === false;
  require(held(r) && held(c));
  require(r.policy.scopeFrozen === true && r.policy.newCurriculumExpansion === false && r.policy.reuseExistingContentFirst === true);
  for (const p of [r.policy, c.policy]) require(p.publicationAuthorized === false && p.automaticLaunchCredit === false && p.minimumDirectContactAge === 16 && p.under16Delivery === "parents-guardians" && p.urgentGuidanceRequiresAssessment === false);
  require(c.policy.formativeOnly === true && c.policy.certification === false && c.policy.personalDataCollection === false && c.policy.quickHelpRequiresAssessment === false);
  const units = new Map(r.unitReadiness.map(u => [u.unitId, u]));
  require(units.size === r.unitReadiness.length && units.size === r.policy.learningUnitCount);
  require(c.unitChecks.length === units.size && new Set(c.unitChecks.map(u => u.unitId)).size === units.size);
  require(r.unitReadiness.every(held) && c.unitChecks.every(u => held(u) && units.get(u.unitId)?.programmeId === u.programmeId));
  require(c.sessionCandidates.length === r.policy.sessionCandidateCount && new Set(c.sessionCandidates.map(s => JSON.stringify([s.resourceType,s.resourceId]))).size === c.sessionCandidates.length);
  require(c.sessionCandidates.every(s => held(s) && s.automaticLaunchCredit === false && s.associations.length > 0 && s.associations.every(a => units.get(a.unitId)?.programmeId === a.programmeId)));
  require(r.additionalEditorialPriorities.every(g => held(g) && units.has(g.unitId) && g.reviewExistingResourcesFirst === true && g.newContentDevelopmentAuthorized === false && g.automaticLaunchCredit === false));
  const programmes = [...new Set(r.unitReadiness.map(u => u.programmeId))];
  const expected = programmes.filter(p => p !== "technology-advancement").flatMap(p => [p+":onocra",p+":third-party"]);
  require(r.policy.technologyAdvancementLaunchGate === false && expected.length === 8 && r.launchGates.length === expected.length && new Set(r.launchGates.map(g => g.programmeId+":"+g.ownership)).size === expected.length);
  require(r.launchGates.every(g => expected.includes(g.programmeId+":"+g.ownership) && g.minimumApprovedCoveragePercent === 40 && g.launchAuthorized === false && g.approvedCoveragePercent === null && g.approvedResourceCount === null && g.requiredResourceCount === null));
  return { units: units.size, sessions: c.sessionCandidates.length, programmes: programmes.map(id => ({id, units:r.unitReadiness.filter(u=>u.programmeId===id).length, sessions:c.sessionCandidates.filter(s=>s.associations.some(a=>a.programmeId===id)).length})), gaps:r.additionalEditorialPriorities, gates:r.launchGates, elderlyGaps:r.existingElderlyGapRegister.recordCount };
}
