/**
 * Model-level benchmark research. Not approved as verified regional specifications
 * or for GL/VM computation. The public display uses a separate reported-reference
 * register; do not serialize this accessor's full return values.
 * Market applicability is deliberately empty until verified.
 */
import researchJson from "../data/phones/galleryPerformanceEvidenceDB04.json";

type BenchmarkField = "cpuTest" | "gpuTest" | "sustained";
type ResearchRecord = {
  reported: string;
  observations: ReadonlyArray<Readonly<Record<string, unknown>>>;
  disposition: "review-pending" | "not-comparable" | "unavailable";
  masterRow: number;
  sourceReferences: ReadonlyArray<{
    sheet: string;
    row: number;
    sourceHints: readonly string[];
  }>;
  verifiedMarkets: readonly string[];
  publicationApproved: false;
  scoreApproved: false;
  researchDisplayAuthorized: true;
  baselineDisplayMarkets: readonly string[];
};
type ModelResearch = {
  brand: string;
  model: string;
  condition: string;
  fields: Record<BenchmarkField, ResearchRecord>;
};
const ledger = researchJson.models as unknown as Record<string, ModelResearch>;

/** Exact model ID only: never fall back to a similar name, chipset or regional variant. */
export function getGalleryPerformanceResearchDB04(
  modelId: string,
  field: BenchmarkField
): ResearchRecord | null {
  if (!Object.hasOwn(ledger, modelId)) return null;
  const fields = ledger[modelId].fields;
  if (!Object.hasOwn(fields, field)) return null;
  return structuredClone(fields[field]);
}
