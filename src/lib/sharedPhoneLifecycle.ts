import type { Device } from "@/data/devices";
import { getB44PriceRows, type B44Market as Market } from "@/lib/b44Pricing";
import { classifyRegionalDevice } from "@/lib/deviceLifecycle";

const samsungSubmittedNew = new Set([
  "galaxy-a06-5g",
  "galaxy-a07-lte",
  "galaxy-a07-5g",
  "galaxy-a08-lte",
  "galaxy-a17-5g",
  "galaxy-a17-lte",
  "galaxy-a18",
  "ONOCRA-SAMSUNG-GALAXY-A26-5G",
  "galaxy-a27-5g",
  "SAMSUNG-GALAXYA365G",
  "galaxy-a37-5g",
  "SAMSUNG-GALAXYA565G",
  "galaxy-a57-5g",
  "galaxy-xcover7-pro",
  "galaxy-s25-edge",
  "galaxy-s26",
  "galaxy-s26-fe",
  "SAMSUNG-GALAXYS26PLUS",
  "SAMSUNG-GALAXYS26ULTRA",
  "galaxy-z-flip7-fe",
  "galaxy-z-flip8",
  "galaxy-z-fold8",
  "galaxy-z-fold8-ultra",
  "galaxy-z-trifold",
]);
export const regionalCondition = (d: Device, market: Market, today: string) => {
  if (d.brand === "Xiaomi" || d.brand === "Nothing") {
    return [
      "xiaomi-14",
      "nothing-phone-1",
      "nothing-phone-2",
      "nothing-phone-2a",
      "nothing-phone-2a-plus",
    ].includes(d.id)
      ? "Refurbished — submitted reference"
      : "New — submitted reference";
  }
  if (d.brand === "Google" || d.brand === "Motorola") {
    return [
      "google-pixel-8-pro",
      "google-pixel-8a",
      "google-pixel-9",
      "motorola-edge-50-neo",
    ].includes(d.id)
      ? "Refurbished — submitted reference"
      : "New — submitted reference";
  }
  if (d.brand === "Samsung") {
    if (d.id === "galaxy-z-fold-special-edition") return "Pending Verification";
    return samsungSubmittedNew.has(d.id)
      ? "New — submitted reference"
      : "Refurbished — submitted reference";
  }
  if (d.brand === "Apple") {
    if (d.id === "iphone17-pro" || d.id === "iphone17-promax") {
      if (market === "UK") return "New — dated reference";
      return classifyRegionalDevice({
        lifecycle: "remaining-stock",
        condition: "new",
        qualified: true,
        stockConfirmed: true,
      });
    }
    if (d.id === "iphone16-e" || d.id.startsWith("iphone14-"))
      return "Refurbished — dated reference";
  }
  const refs = getB44PriceRows(
    {
      modelId: d.id,
      brand: d.brand,
      releaseYear: d.year,
      market,
    },
    today
  );
  if (refs.some(r => r.kind === "manufacturer-new"))
    return "New — dated reference";
  if (refs.some(r => r.track === "refurbished"))
    return "Refurbished — dated reference";
  return "Pending Verification";
};
