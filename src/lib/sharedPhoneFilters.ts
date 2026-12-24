// Common catalogue discovery rules.
// These functions do not establish scoring or purchase evidence.

export function matchesMinimum(
  values: readonly number[],
  selected: string
): boolean {
  if (!selected) return true;
  if (selected === "unknown") return values.length === 0;
  const minimum = Number(selected);
  return (
    Number.isFinite(minimum) &&
    values.some(v => Number.isFinite(v) && v >= minimum)
  );
}

export function matchesPhoneSearch(text: string, query: string): boolean {
  const haystack = text.toLowerCase();
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every(word => haystack.includes(word));
}

export const sharedFilterThresholds = {
  ram: [2, 3, 4, 6, 8, 12, 16, 24],
  camera: [12, 16, 24, 32, 48, 50, 64, 108, 200],
  battery: [2000, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
  endurance: [10, 15, 20, 25, 30, 35, 40, 45, 50],
};
export const sharedUnknownFilters = new Set([
  "ram",
  "camera",
  "battery",
  "endurance",
]);
