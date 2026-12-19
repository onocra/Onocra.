export type RegionalLifecycle =
  | "active-supply"
  | "remaining-stock"
  | "withdrawn"
  | "not-launched"
  | "unknown";

export type DeviceCondition = "new" | "refurbished" | "used" | "unknown";

export type LifecycleEvidence = {
  lifecycle: RegionalLifecycle;
  condition: DeviceCondition;
  qualified: boolean;
  stockConfirmed: boolean;
};

export type LifecycleClassification =
  | "New"
  | "New — Conditional"
  | "Refurbished"
  | "Used"
  | "Not Available in Region"
  | "Pending Verification";

// Release year and comparison eligibility are deliberately independent.
export function classifyRegionalDevice(
  evidence: LifecycleEvidence
): LifecycleClassification {
  if (!evidence.qualified) return "Pending Verification";
  if (evidence.lifecycle === "not-launched") return "Not Available in Region";
  if (evidence.condition === "refurbished") return "Refurbished";
  if (evidence.condition === "used") return "Used";
  if (evidence.condition === "new") {
    if (evidence.lifecycle === "active-supply") return "New";
    if (
      evidence.lifecycle === "remaining-stock" &&
      evidence.stockConfirmed
    )
      return "New — Conditional";
  }
  return "Pending Verification";
}
