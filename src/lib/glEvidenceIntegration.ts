import structure from './glStructureV1.json';
import crosswalk from './glCriterionCrosswalkV1.json';
import { planGlContributions } from './glContributionControls.mjs';
import { glScorePresentation } from './glScorePresentation.mjs';
import { b52CategoryScore, b52VerifiedGlRow, type B52Context } from './scoreAssessmentB52';
import { prepareRegisteredStep5GL } from './step5GlCalibration';

// Internal diagnostic only. Never accepts caller-supplied earned points.
// Explicit register required; no implicit production lookup or release authority.
export function inspectGlEvidence(ctx: B52Context, register: unknown, mode: string) {
  const plan = planGlContributions(structure, crosswalk);
  const prepared = mode === 'internal-pilot' && register != null
    ? prepareRegisteredStep5GL(ctx, register) : null;
  const slots = plan.slots.map(slot => {
    const held = { ...slot, evidenceStatus: 'held', weight: null, earned: null, signed: null };
    if (!prepared || !b52CategoryScore(prepared, ctx, 'gl', slot.area)) return held;
    const row = prepared.categories[slot.area]?.rows?.[slot.criterion];
    // Weight originates exclusively from the fixed-weight R03 compiler.
    if (!row || !Number.isFinite(row.weight) || row.weight <= 0) return held;
    const earned = b52VerifiedGlRow(prepared, ctx, slot.area, slot.criterion, row.weight);
    if (earned === null) return held;
    // Only the explicitly relative ratio calculation is converted here.
    const signed = row.calculation?.method === 'symmetric-log-ratio-v1'
      ? glScorePresentation('b52-relative', 100 * earned / row.weight)?.signed ?? null : null;
    return { ...slot, evidenceStatus: 'validated-internal', weight: row.weight, earned, signed };
  });
  return { ...plan, slots, overall: null, scoringAuthorized: false, publicRelease: false };
}
