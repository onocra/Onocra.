import { validateContentRegister } from "./contentRegisterValidation.mjs";

const text = value => typeof value === "string" && value.trim().length > 0;

// Administrative inventory only. Never use this result as a public feed.
export function reconcileContentInventory(register, inventory) {
  const sources = new Map();
  const errors = [];
  if (!Array.isArray(inventory)) {
    errors.push({ reason: "inventory-unavailable" });
  } else {
    for (const row of inventory) {
      if (
        !row ||
        !text(row.key) ||
        !text(row.id) ||
        !text(row.kind) ||
        !text(row.dataset)
      ) {
        errors.push({ reason: "invalid-source-record" });
        continue;
      }
      if (sources.has(row.key)) {
        errors.push({ reason: "duplicate-source-key", key: row.key });
        continue;
      }
      sources.set(row.key, {
        key: row.key,
        id: row.id,
        kind: row.kind,
        dataset: row.dataset,
      });
    }
  }
  const validation = validateContentRegister(register, {
    sourceRecordKeys: new Set(sources.keys()),
  });
  const valid = errors.length === 0 && validation.valid;
  const mappings = new Map(
    valid
      ? register.resourceMappings.map(row => [
          row.sourceRecordKey,
          row.resourceId,
        ])
      : []
  );
  const rows = [...sources.values()].map(row => ({
    ...row,
    resourceId: mappings.get(row.key) ?? null,
    reconciliationStatus: !valid
      ? "held"
      : mappings.has(row.key)
        ? "mapped"
        : "pending-classification",
  }));
  return {
    valid,
    errors: [...errors, ...validation.errors],
    rows,
    summary: {
      sourceRecords: rows.length,
      mapped: rows.filter(row => row.reconciliationStatus === "mapped").length,
      pending: rows.filter(
        row => row.reconciliationStatus === "pending-classification"
      ).length,
      held: rows.filter(row => row.reconciliationStatus === "held").length,
    },
    publicationAuthorized: false,
  };
}
