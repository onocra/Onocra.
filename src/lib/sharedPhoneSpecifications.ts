import type { Device } from "@/data/devices";
import { appleRamReference } from "@/lib/sharedPhoneRam";
import { appleRegionalData } from "@/data/appleRegionalData";
import { samsungField } from "@/lib/samsungEvidenceBridge";
import {
  B44_MARKETS as markets,
  b44Today,
  getB44StorageOptions,
  type B44Market as Market,
} from "@/lib/b44Pricing";

const today = b44Today();

const optionsFor = (d: Device, market: Market) =>
  getB44StorageOptions(
    {
      modelId: d.id,
      brand: d.brand,
      releaseYear: d.year,
      market,
    },
    today
  );

const storage = (gb: number) =>
  gb >= 1024 && gb % 1024 === 0 ? gb / 1024 + " TB" : gb + " GB";

export const safeURL = (s: unknown) => {
  if (typeof s !== "string") return undefined;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !u.username && !u.password
      ? u.href
      : undefined;
  } catch {
    return undefined;
  }
};
export function manufacturerURL(s: unknown, brand: string) {
  const url = safeURL(s);
  if (!url) return undefined;
  const host = new URL(url).hostname;
  const domains: Record<string, string[]> = {
    Apple: ["apple.com"],
    Samsung: ["samsung.com"],
    Google: ["google.com"],
    Motorola: ["motorola.com", "motorolanews.com"],
    Nothing: ["nothing.tech", "nothing.community"],
    Xiaomi: ["mi.com", "xiaomi.com"],
  };
  return (domains[brand] || []).some(
    domain => host === domain || host.endsWith("." + domain)
  )
    ? url
    : undefined;
}
export const specFields: { key: string; label: string }[] = [
  { key: "chipset", label: "Processor / chipset" },
  { key: "display", label: "Display" },
  { key: "refresh", label: "Refresh rate" },
  { key: "ram", label: "RAM" },
  { key: "storage", label: "Storage (ROM)" },
  { key: "cameras", label: "Cameras" },
  { key: "battery", label: "Battery" },
  { key: "charging", label: "Charging" },
  { key: "network", label: "Network / 5G" },
  { key: "software", label: "Software at launch" },
  { key: "support", label: "Update support" },
  { key: "security", label: "Security" },
  { key: "connectivity", label: "Connectivity" },
  { key: "ipRating", label: "Water / dust rating" },
];
export function spec(d: Device, market: Market, key: string) {
  if (d.brand === "Samsung") {
    const r = samsungField(d.id, key, market) ?? samsungField(d.id, key);
    const source = manufacturerURL(r?.source, d.brand);
    // Descriptions only; this does not unlock the research-only numeric scoring gate.
    if (
      r?.value &&
      source &&
      !/^(not verified|unknown|n\/a)$/i.test(r.value.trim())
    )
      return {
        value: r.value,
        source,
        scope: r.scope || "Manufacturer source-market description",
      };
    return undefined;
  }
  const a = appleRegionalData[d.id];
  const local = a?.regions?.[market];
  for (const e of [
    (local?.specifications as Record<string, any> | undefined)?.[key],
    key === "network" ? local?.network : undefined,
    (a?.common as Record<string, any> | undefined)?.[key],
  ]) {
    const source = manufacturerURL(e?.source, d.brand);
    if (
      e?.value &&
      e.publicationApproved === true &&
      source &&
      !/^(not verified|unknown|n\/a)$/i.test(e.value.trim())
    )
      return {
        value: e.value,
        source,
        scope: e.scope || "Manufacturer-listed; check local configuration",
      };
  }
  for (const r of [
    (
      d.regionalSpecs?.[market] as
        Record<string, Device["specs"]["ram"]> | undefined
    )?.[key],
    (d.specs as Record<string, Device["specs"]["ram"]>)[key],
  ]) {
    const source = manufacturerURL(r?.source, d.brand);
    if (
      r?.value &&
      r.publicationApproved === true &&
      r.kind === "manufacturer" &&
      !r.researchOnly &&
      source &&
      !/^(not verified|unknown|n\/a)$/i.test(r.value.trim())
    )
      return {
        value: r.value,
        source,
        scope:
          r.sourceScope ||
          "Manufacturer-listed specification; check local configuration",
      };
  }
}
// Details are built only when opened, avoiding thousands of initially hidden rows.
export function specData(d: Device) {
  return Object.fromEntries(
    markets.map(m => [
      m.id,
      specFields.map(({ key, label }) => {
        const field = spec(d, m.id, key);
        return {
          label,
          value:
            field?.value ||
            (key === "storage" && optionsFor(d, m.id).length
              ? optionsFor(d, m.id).map(storage).join(" / ") +
                " · published options"
              : "Not verified"),
          source: field?.source,
          scope: field?.scope,
        };
      }),
    ])
  );
}
export const ramOptions = (d: Device, m: Market) => {
  const submitted = appleRamReference(d);
  if (submitted) return [submitted];
  const val = spec(d, m, "ram")?.value || "";
  const simple = val.replace(/\([^)]*\)/g, "");
  const numbers: number[] = [];
  for (const match of simple.matchAll(
    /((?:\d+(?:\.\d+)?\s*[/,]\s*)*\d+(?:\.\d+)?)\s*GB\b/gi
  )) {
    for (const n of match[1].split(/[/,]/).map(Number))
      if (n > 0 && n <= 128) numbers.push(n);
  }
  return [...new Set(numbers)].sort((a, b) => a - b);
};
