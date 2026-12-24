import { B52_GL_SCHEMA, b52CategoryScore, type B52Context } from './scoreAssessmentB52';
import { prepareRegisteredStep5GL, prepareRegisteredGlCoverage } from './step5GlCalibration';
import { glScorePresentation } from './glScorePresentation.mjs';

// Diagnostic only: no verdict wiring or release authorization.
export function inspectGlWeightedAssessment(ctx: B52Context, register: unknown, mode: string) {
  const enabled = mode === 'internal-pilot' && register != null;
  const prepared = enabled ? prepareRegisteredStep5GL(ctx, register) : null;
  const coverage = enabled ? prepareRegisteredGlCoverage(ctx, register) : null;
  const areas = B52_GL_SCHEMA.map(area => {
    const result = b52CategoryScore(prepared, ctx, 'gl', area.key);
    const relative = result && result.max === area.weight ? 100 * result.raw / area.weight : null;
    return { area: area.key, weight: area.weight, relative,
      signed: relative === null ? null : glScorePresentation('b52-relative', relative)?.signed ?? null,
      contribution: relative === null ? null : relative * area.weight / 100 };
  });
  const complete = coverage?.coverage === 100 && areas.length === 6 && areas.reduce((s,a)=>s+a.weight,0) === 100 && areas.every(a=>a.contribution !== null);
  const relative = complete ? areas.reduce((s,a)=>s+(a.contribution ?? 0),0) : null;
  return { areas, coverage: coverage?.coverage ?? 0, missingCore: coverage?.missingCore ?? [], missingSupplementary: coverage?.missingSupplementary ?? [],
    diagnosticRelative: relative, diagnosticSigned: relative === null ? null : glScorePresentation('b52-relative',relative)?.signed ?? null,
    overall: null, scoringAuthorized: false, publicRelease: false };
}
