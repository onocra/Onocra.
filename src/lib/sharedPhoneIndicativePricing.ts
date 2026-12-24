import pricing from "@/data/phones/gc07IndicativePricing.json";
import type { Device } from "@/data/devices";
import type { B44Market } from "@/lib/b44Pricing";

export function sharedIndicativePrice(
  d: Pick<Device, "id" | "brand">,
  market: B44Market
) {
  return pricing.find(
    r => r.modelId === d.id && r.brand === d.brand && r.region === market
  );
}
