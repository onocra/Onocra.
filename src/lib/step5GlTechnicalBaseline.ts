import type { B52Context } from "./scoreAssessmentB52";

type UnknownRecord = Record<string, unknown>;

const record = (value: unknown): value is UnknownRecord =>
  !!value && typeof value === "object" && !Array.isArray(value);

const exactVariant = (value: unknown): value is string =>
  typeof value === "string" &&
  value.trim() === value &&
  value.length > 0 &&
  value.toLowerCase() !== "model-wide";

const validDate = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime())) return false;
  return date.toISOString().slice(0, 10) === value;
};

const hasText = (value: unknown): value is string =>
  typeof value === "string" && !!value.trim();

const sourceUrl = (value: unknown): boolean => {
  if (!hasText(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !!url.hostname &&
      !url.username &&
      !url.password &&
      !url.port
    );
  } catch {
    return false;
  }
};

/**
 * A separately approved technical baseline is a new-unit MODEL reference,
 * not a claim about the Gallery's actual offer or the user's handset.
 * Return a distinct GL-only context; never mutate or replace the VM context.
 * The R03 engine must still validate the actual pair and each observation.
 */
export function resolveStep5GlTechnicalBaseline(
  context: B52Context,
  register: unknown
): B52Context | null {
  const storage = context.storageGB;
  if (
    !record(register) ||
    register.schema !== "ONOCRA-S5-GL-TECHNICAL-BASELINES" ||
    register.version !== "R05B.11" ||
    !Array.isArray(register.records) ||
    !hasText(context.primaryId) ||
    !hasText(context.alternativeId) ||
    context.primaryId === context.alternativeId ||
    !["US", "UK", "DE"].includes(context.region) ||
    !validDate(context.today) ||
    typeof storage !== "number" ||
    !Number.isInteger(storage) ||
    storage <= 0
  )
    return null;

  const matches = register.records.filter(
    (row: unknown) =>
      record(row) &&
      row.primaryId === context.primaryId &&
      row.alternativeId === context.alternativeId &&
      row.market === context.region &&
      row.storageGB === storage
  );
  if (matches.length !== 1) return null;
  const row = matches[0] as UnknownRecord;
  if (
    row.condition !== "new" ||
    row.evidenceApproved !== true ||
    row.publicationApproved !== true ||
    !hasText(row.reviewer) ||
    !validDate(row.approvedOn) ||
    row.approvedOn > context.today ||
    !validDate(row.validThrough) ||
    row.validThrough < context.today ||
    row.validThrough < row.approvedOn ||
    Date.parse(row.validThrough) - Date.parse(row.approvedOn) > 90 * 86400000 ||
    !exactVariant(row.primaryVariant) ||
    !exactVariant(row.alternativeVariant) ||
    row.primaryVariant === row.alternativeVariant ||
    !sourceUrl(row.primaryVariantSource) ||
    !sourceUrl(row.alternativeVariantSource) ||
    !hasText(row.conditionRationale) ||
    (hasText(context.primaryVariant) &&
      context.primaryVariant !== row.primaryVariant) ||
    (hasText(context.alternativeVariant) &&
      context.alternativeVariant !== row.alternativeVariant)
  )
    return null;

  return {
    ...context,
    primaryVariant: row.primaryVariant,
    alternativeVariant: row.alternativeVariant,
    track: "new",
  };
}
