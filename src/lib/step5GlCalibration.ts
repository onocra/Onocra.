/** R03: controlled GL register. No Gallery headline or research candidate is a score. */
import registerJson from "../data/phones/step5GlCalibrationRegisterR03.json";
import {
  B52_GL_SCHEMA,
  b52VerifiedGlRow,
  type B52Context,
} from "./scoreAssessmentB52";
import { prepareStep5Assessment } from "./step5AssessmentEngine";

type Obj = Record<string, any>;
const object = (v: unknown): v is Obj =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown): v is string =>
  typeof v === "string" && !!v.trim() && v.length <= 4000;
const date = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const https = (v: unknown) => {
  if (!text(v)) return false;
  try {
    const u = new URL(v);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      !!u.hostname
    );
  } catch {
    return false;
  }
};
const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const positive = (v: unknown): v is number => finite(v) && v > 0;
const has = (o: Obj, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const exactKeys = (o: unknown, keys: readonly string[]) =>
  object(o) &&
  Object.keys(o).length === keys.length &&
  keys.every(k => has(o, k));

export const GL_R03_VERSION = "S5-E01C-R03-V1.0";
const FIXED_WEIGHTS: Record<string, number> = {
  chipset: 3,
  ram: 4,
  storage: 3,
  cpuTest: 8,
  gpuTest: 7,
  cameras: 6,
  zoom: 4,
  cameraTest: 6,
  videoTest: 4,
  battery: 3,
  charging: 3,
  enduranceTest: 6,
  fullChargeTest: 3,
  display: 4,
  refresh: 4,
  brightness: 7,
  software: 3,
  support: 5,
  security: 2,
  dimensions: 4,
  connectivity: 3,
  ipRating: 3,
  sim: 2,
  network: 3,
};
const RATIOS: Record<string, [string, number, number]> = {
  cpuTest: ["higher", 1.03, 1.5],
  gpuTest: ["higher", 1.05, 1.75],
  enduranceTest: ["higher", 1.05, 1.5],
  fullChargeTest: ["lower", 1.05, 1.75],
};
const TESTS = new Set([...Object.keys(RATIOS), "cameraTest", "videoTest"]);
const approved = (a: unknown, today: string): a is Obj =>
  object(a) &&
  a.approved === true &&
  text(a.reviewer) &&
  date(a.approvedOn) &&
  a.approvedOn <= today;
const fullMonths = (today: string, end: string) => {
  if (end <= today) return 0;
  const t = new Date(today + "T00:00:00Z"),
    e = new Date(end + "T00:00:00Z");
  return Math.max(
    0,
    (e.getUTCFullYear() - t.getUTCFullYear()) * 12 +
      e.getUTCMonth() -
      t.getUTCMonth() -
      (e.getUTCDate() < t.getUTCDate() ? 1 : 0)
  );
};

/**
 * Compile only an explicitly approved, ordered pair. Exact variant is mandatory.
 * A model-level lab measurement is not an individual used phone's condition.
 * Research-only candidates live in a different file and are never imported here.
 */
function compileGl(
  ctx: B52Context,
  register: unknown = registerJson,
  retainIncomplete = false
): Obj | null {
  if (
    !text(ctx.primaryId) ||
    !text(ctx.alternativeId) ||
    ctx.primaryId === ctx.alternativeId ||
    !text(ctx.primaryVariant) ||
    !text(ctx.alternativeVariant) ||
    [ctx.primaryVariant, ctx.alternativeVariant].includes("model-wide") ||
    !["US", "UK", "DE"].includes(ctx.region) ||
    !date(ctx.today) ||
    !object(register) ||
    register.schema !== "ONOCRA-S5-GL-CALIBRATION-REGISTER" ||
    register.rubricVersion !== GL_R03_VERSION ||
    register.status !== "approved" ||
    !approved(register.approval, ctx.today) ||
    !https(register.approval.rubricSource) ||
    !exactKeys(register.rules, Object.keys(FIXED_WEIGHTS)) ||
    !Array.isArray(register.reviewedObservations) ||
    !Array.isArray(register.pairApprovals)
  )
    return null;

  const ga = register.approval;
  const pairs = register.pairApprovals.filter(
    (p: unknown) =>
      object(p) &&
      p.primaryId === ctx.primaryId &&
      p.alternativeId === ctx.alternativeId &&
      p.primaryVariant === ctx.primaryVariant &&
      p.alternativeVariant === ctx.alternativeVariant &&
      p.market === ctx.region &&
      p.track === (ctx.track ?? null) &&
      p.storageGB === (ctx.storageGB ?? null)
  );
  if (pairs.length !== 1) return null;
  const p = pairs[0];
  if (
    !approved(p, ctx.today) ||
    p.approvedOn < ga.approvedOn ||
    p.rubricVersion !== GL_R03_VERSION ||
    !date(p.validThrough) ||
    p.validThrough < ctx.today ||
    p.validThrough < p.approvedOn ||
    !object(p.rows) ||
    Object.keys(p.rows).some(k => !has(FIXED_WEIGHTS, k))
  )
    return null;
  const observations = new Map<string, Obj>();
  for (const o of register.reviewedObservations) {
    if (!object(o) || !text(o.id) || observations.has(o.id)) return null;
    observations.set(o.id, o);
  }
  const categories: Obj = {};
  for (const area of B52_GL_SCHEMA) {
    const rows: Obj = {};
    for (const field of area.keys) {
      const rule = register.rules[field],
        row = p.rows[field],
        ratio = RATIOS[field];
      const mode = ratio ? "ratio" : field === "support" ? "months" : "ordinal";
      const test = TESTS.has(field);
      const basis = test ? "matched-test" : "documented-spec";
      if (
        !object(rule) ||
        rule.approved !== true ||
        rule.field !== field ||
        rule.area !== area.key ||
        rule.weight !== FIXED_WEIGHTS[field] ||
        rule.basis !== basis ||
        rule.mode !== mode ||
        !text(rule.methodId) ||
        !text(rule.label) ||
        !text(rule.comparison) ||
        !text(rule.doNotInfer) ||
        (test && (!text(rule.unit) || !text(rule.protocol))) ||
        (ratio &&
          (!object(rule.ratio) ||
            rule.ratio.better !== ratio[0] ||
            rule.ratio.neutralRatio !== ratio[1] ||
            rule.ratio.saturationRatio !== ratio[2])) ||
        (["cameraTest", "videoTest"].includes(field) &&
          !text(rule.bandPolicy)) ||
        !approved(row, p.approvedOn) ||
        row.approvedOn < ga.approvedOn ||
        row.rubricVersion !== GL_R03_VERSION ||
        row.equivalenceApproved !== true ||
        !text(row.equivalenceRationale) ||
        !text(row.rationale) ||
        !text(row.impact) ||
        !Array.isArray(row.observationIds) ||
        row.observationIds.length !== 2 ||
        row.observationIds[0] === row.observationIds[1]
      )
        continue;
      const evidence = row.observationIds.map((id: string) =>
        observations.get(id)
      ) as (Obj | undefined)[];
      const ids = [ctx.primaryId, ctx.alternativeId],
        variants = [ctx.primaryVariant, ctx.alternativeVariant];
      if (
        !evidence.every(
          (o, i) =>
            object(o) &&
            o.field === field &&
            o.modelId === ids[i] &&
            o.variantId === variants[i] &&
            o.market === ctx.region &&
            o.verified === true &&
            o.variantVerified === true &&
            o.publicationApproved === true &&
            o.researchOnly === false &&
            o.conditional === false &&
            approved(o, row.approvedOn) &&
            https(o.sourceUrl) &&
            text(o.observation) &&
            text(o.testedConfiguration) &&
            o.methodId === rule.methodId &&
            date(o.observedOn) &&
            date(o.checkedOn) &&
            o.observedOn <= o.checkedOn &&
            o.checkedOn <= o.approvedOn &&
            (o.conflictStatus === "none" ||
              (o.conflictStatus === "resolved" && text(o.conflictRationale))) &&
            (test
              ? o.kind === "independent" &&
                o.unit === rule.unit &&
                o.protocol === rule.protocol &&
                positive(o.measuredValue) &&
                o.testCondition === "new"
              : ["manufacturer", "independent"].includes(o.kind))
        )
      )
        continue;
      // A refurbished/mixed/unknown condition cannot inherit new-unit endurance or charging scores.
      if (
        ["enduranceTest", "fullChargeTest"].includes(field) &&
        ctx.track !== "new"
      )
        continue;
      const [primary, alternative] = evidence as Obj[];
      let earned: number | null = null;
      if (mode === "months") {
        if (
          row.relativeIndex !== undefined ||
          ![primary, alternative].every(
            o =>
              date(o.supportUntil) &&
              o.commitmentType === "guaranteed-minimum-security-support"
          )
        )
          continue;
        const delta =
          fullMonths(ctx.today, primary.supportUntil) -
          fullMonths(ctx.today, alternative.supportUntil);
        const magnitude =
          Math.abs(delta) < 6 ? 0 : Math.abs(delta) < 24 ? 25 : 50;
        earned = (rule.weight * (50 + Math.sign(delta) * magnitude)) / 100;
      } else if (mode === "ordinal") {
        if (![0, 25, 50, 75, 100].includes(row.relativeIndex)) continue;
        earned = (rule.weight * row.relativeIndex) / 100;
      } else if (row.relativeIndex !== undefined || row.earned !== undefined) {
        // A quantitative criterion cannot be overridden by a manual score.
        continue;
      }
      rows[field] = {
        validated: true,
        rubricVersion: GL_R03_VERSION,
        rubricItem: rule.label,
        impact: row.impact,
        rationale: row.rationale + "; " + row.equivalenceRationale,
        basis,
        weight: rule.weight,
        earned,
        evidence,
        ...(ratio
          ? {
              calculation: {
                approved: true,
                method: "symmetric-log-ratio-v1",
                rubricVersion: GL_R03_VERSION,
                field,
                better: ratio[0],
                neutralRatio: ratio[1],
                saturationRatio: ratio[2],
              },
            }
          : {}),
      };
    }
    // Keep incomplete areas visibly pending; do not renormalise or substitute zero.
    if (retainIncomplete || area.keys.every(k => has(rows, k)))
      categories[area.key] = { validated: true, rows };
  }
  return {
    schema: "ONOCRA-B52",
    kind: "gl",
    validated: true,
    primaryId: ctx.primaryId,
    alternativeId: ctx.alternativeId,
    region: ctx.region,
    primaryVariant: ctx.primaryVariant,
    alternativeVariant: ctx.alternativeVariant,
    approval: {
      approved: true,
      reviewer: p.reviewer,
      rubricVersion: GL_R03_VERSION,
      rubricSource: ga.rubricSource,
      approvedOn: p.approvedOn,
    },
    categories,
  };
}

/** Public Step 5 GL entry point. VM and the existing E01B calculator remain unchanged. */
export function prepareRegisteredStep5GL(
  ctx: B52Context,
  register: unknown = registerJson
) {
  return prepareStep5Assessment(compileRegisteredGl(ctx, register), ctx, "gl");
}

export function compileRegisteredGl(
  ctx: B52Context,
  register: unknown = registerJson
): Obj | null {
  return compileGl(ctx, register);
}

/** R05B preview only: never feeds B52 total, VM or composite verdict. */
export function prepareRegisteredGlCoverage(
  ctx: B52Context,
  register: unknown = registerJson
) {
  const prepared = prepareStep5Assessment(
    compileGl(ctx, register, true),
    ctx,
    "gl"
  );
  const supplementary = new Set(["cameraTest", "videoTest", "fullChargeTest"]);
  let coverage = 0,
    raw = 0;
  const missingCore: string[] = [],
    missingSupplementary: string[] = [];
  for (const area of B52_GL_SCHEMA) {
    for (const field of area.keys) {
      const weight = FIXED_WEIGHTS[field];
      const earned = b52VerifiedGlRow(prepared, ctx, area.key, field, weight);
      if (earned === null) {
        (supplementary.has(field) ? missingSupplementary : missingCore).push(
          field
        );
      } else {
        coverage += weight;
        raw += earned;
      }
    }
  }
  const status = missingCore.length
    ? "held"
    : coverage === 100
      ? "full"
      : "partial";
  return {
    status,
    coverage,
    missingCore,
    missingSupplementary,
    score: status === "held" ? null : Math.round((raw / coverage) * 1000) / 10,
  };
}
