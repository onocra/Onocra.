import type { Device } from "@/data/devices";

export const focusBrands = [
  "Apple",
  "Samsung",
  "Google",
  "Motorola",
  "Nothing",
  "Xiaomi",
] as const;

export function sharedPhoneCatalogue(devices: readonly Device[], year: number) {
  const seen = new Set<string>();
  return devices
    .filter(d => {
      if (
        d.category !== "phones" ||
        !focusBrands.some(b => b === d.brand) ||
        !d.id ||
        !d.name ||
        !Number.isInteger(d.year) ||
        d.year < 2000 ||
        d.year > year ||
        /forecast|rumou?r|unreleased/i.test(d.catalogueRole ?? "") ||
        seen.has(d.id)
      )
        return false;
      seen.add(d.id);
      return true;
    })
    .sort(
      (a, b) =>
        b.year - a.year || b.name.localeCompare(a.name, "en", { numeric: true })
    );
}
