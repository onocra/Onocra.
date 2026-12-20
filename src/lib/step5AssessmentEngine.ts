/**
 * ONOCRA S5-E01B. Deterministic calculations for reviewed evidence.
 * This module does NOT approve evidence or a calibration rule. B52 remains the
 * authority for comparing variants, markets, observations, weights and prices.
 * Unreviewed Gallery references never enter the scoring calculation.
 */
import {
  b52ReviewedPair,
  b52CategoryScore,
  type B52Context,
} from "./scoreAssessmentB52";

type Obj = Record<string, any>;
type Kind = "gl" | "vm";
const obj = (v: unknown): v is Obj =>
  !!v && typeof v === "object" && !Array.isArray(v);
const finitePositive = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > 0;

export type RelativeRule = {
  approved: true;
  method: "symmetric-log-ratio-v1";
  rubricVersion: string;
  field: string;
  better: "higher" | "lower";
  neutralRatio: number; // 1 = no tolerance, e.g. 1.02 = a 2% neutral band
  saturationRatio: number; // full relative advantage at this ratio
};

/** Symmetric, bounded, relative score, with 50 = no material difference.
 *  Thresholds are supplied by an explicitly approved, criterion-specific rule.
 *  No universal or default thresholds are assumed. */
export function relativeScore(
  primary: unknown,
  alternative: unknown,
  rule: RelativeRule
): number | null {
  if (
    !finitePositive(primary) ||
    !finitePositive(alternative) ||
    !obj(rule) ||
    rule.approved !== true ||
    rule.method !== "symmetric-log-ratio-v1" ||
    !["higher", "lower"].includes(rule.better) ||
    !finitePositive(rule.neutralRatio) ||
    rule.neutralRatio < 1 ||
    !finitePositive(rule.saturationRatio) ||
    rule.saturationRatio <= rule.neutralRatio ||
    !rule.rubricVersion ||
    !rule.field
  )
    return null;
  const delta =
    (Math.log(primary) - Math.log(alternative)) *
    (rule.better === "higher" ? 1 : -1);
  const band = Math.log(rule.neutralRatio);
  const limit = Math.log(rule.saturationRatio);
  const magnitude = Math.max(
    0,
    Math.min(1, (Math.abs(delta) - band) / (limit - band))
  );
  return Math.max(0, Math.min(100, 50 + 50 * Math.sign(delta) * magnitude));
}

/**
 * Compute an individual B52 row only when its named editorial approval includes
 * an explicit calculation rule. Existing manually reviewed rows stay unchanged.
 * Unreviewed/malformed rules invalidate the row instead of defaulting to zero.
 * B52 performs its complete evidence/approval/schema validation afterwards.
 */
export function prepareStep5Assessment(
  record: unknown,
  ctx: B52Context,
  kind: Kind
): Obj | null {
  const pair = b52ReviewedPair(record, ctx, kind);
  if (!pair) return null;

  const categories: Obj = {};
  for (const [category, cat] of Object.entries(pair.categories as Obj)) {
    if (!obj(cat) || !obj(cat.rows)) {
      categories[category] = cat;
      continue;
    }
    const rows: Obj = {};
    for (const [key, row] of Object.entries(cat.rows as Obj)) {
      if (
        !obj(row) ||
        !Object.prototype.hasOwnProperty.call(row, "calculation")
      ) {
        rows[key] = row;
        continue;
      }
      const rule = row.calculation;
      const unavailable = () => ({ ...row, validated: false, earned: null });
      // A resale/net upgrade calculation needs a different dedicated rule and
      // owner evidence. Do not use the new-device retail ratio for net cost.
      if (
        !obj(rule) ||
        row.validated !== true ||
        row.notApplicable === true ||
        rule.approved !== true ||
        rule.field !== key ||
        rule.rubricVersion !== pair.approval.rubricVersion ||
        row.rubricVersion !== pair.approval.rubricVersion ||
        !finitePositive(row.weight) ||
        !Array.isArray(row.evidence) ||
        row.evidence.length !== 2 ||
        !["matched-test", "documented-spec", "local-checkout"].includes(
          row.basis
        ) ||
        (kind === "vm" && category === "price" && key === "netCost") ||
        (row.basis === "local-checkout" && rule.better !== "lower")
      ) {
        rows[key] = unavailable();
        continue;
      }
      const p = row.evidence.find((e: Obj) => e?.modelId === ctx.primaryId);
      const a = row.evidence.find((e: Obj) => e?.modelId === ctx.alternativeId);
      if (
        !obj(p) ||
        !obj(a) ||
        [p, a].some(
          e =>
            e.verified !== true ||
            e.publicationApproved !== true ||
            e.variantVerified !== true ||
            e.researchOnly !== false ||
            e.conditional !== false ||
            !finitePositive(e.measuredValue) ||
            typeof e.methodId !== "string" ||
            !e.methodId.trim()
        ) ||
        p.methodId !== a.methodId ||
        (row.basis === "local-checkout"
          ? p.currency !== a.currency || !p.currency
          : typeof p.unit !== "string" ||
            !p.unit.trim() ||
            p.unit !== a.unit) ||
        (row.basis === "matched-test" &&
          (typeof p.protocol !== "string" ||
            !p.protocol.trim() ||
            p.protocol !== a.protocol))
      ) {
        rows[key] = unavailable();
        continue;
      }

      const score = relativeScore(
        p.measuredValue,
        a.measuredValue,
        rule as RelativeRule
      );
      const earned = score === null ? null : (row.weight * score) / 100;
      // No silent override of a previously approved manual points value.
      if (
        earned === null ||
        (row.earned !== undefined &&
          row.earned !== null &&
          (typeof row.earned !== "number" ||
            !Number.isFinite(row.earned) ||
            Math.abs(row.earned - earned) > 1e-7))
      ) {
        rows[key] = unavailable();
        continue;
      }
      rows[key] = { ...row, earned };
    }
    categories[category] = { ...cat, rows };
  }
  return { ...pair, categories };
}

/**
 * Checkout evidence is independent from B44 model-level/dated indicative
 * references. Never turn an indicative price into a checkout-approved score.
 * The whole B52 price category must pass its exact market/configuration/date,
 * evidence snapshot, resale and weight checks before enabling this gate.
 */
export function step5VerifiedCheckout(
  preparedVm: unknown,
  ctx: B52Context
): {
  primary: Obj;
  alternative: Obj;
  difference: number;
  score: number;
} | null {
  const pair = b52ReviewedPair(preparedVm, ctx, "vm");
  if (!pair || pair.priceEvidenceValidated !== true) return null;
  const category = b52CategoryScore(pair, ctx, "vm", "price", true);
  if (!category) return null;
  const evidence = pair.categories?.price?.rows?.offers?.evidence;
  if (!Array.isArray(evidence)) return null;
  const primary = evidence.find((e: Obj) => e.modelId === ctx.primaryId);
  const alternative = evidence.find(
    (e: Obj) => e.modelId === ctx.alternativeId
  );
  if (!primary || !alternative) return null;
  return {
    primary,
    alternative,
    difference:
      Math.round((primary.measuredValue - alternative.measuredValue) * 100) /
      100,
    score: category.earned,
  };
}

export type GalleryRange = {
  low: number;
  median: number;
  high: number;
  currency: string;
  status: string;
};
/** The precise Step 4/GC07 model-level fallback. It is never a VM checkout input. */
export function step5GalleryRange(
  row: unknown,
  id: string,
  brand: string,
  market: string,
  currency: string
): GalleryRange | null {
  if (
    !obj(row) ||
    row.modelId !== id ||
    row.brand !== brand ||
    row.region !== market ||
    row.currency !== currency ||
    ![
      "Feed reference",
      "Research candidate",
      "Archive reference",
      "Historical fallback",
    ].includes(row.status) ||
    !finitePositive(row.low) ||
    !finitePositive(row.median) ||
    !finitePositive(row.high) ||
    row.low > row.median ||
    row.median > row.high
  )
    return null;
  return {
    low: row.low,
    median: row.median,
    high: row.high,
    currency: row.currency,
    status: row.status,
  };
}
