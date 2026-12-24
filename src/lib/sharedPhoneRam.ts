import type { Device } from "@/data/devices";

// Submitted third-party RAM references.
// For catalogue discovery, not approved scoring evidence.

const appleRamReferences: Record<string, number> = {
  "iphone-duo": 12,
  "iphone18-promax": 12,
  "iphone18-pro": 12,
  "iphone17-e": 8,
  "iphone17-promax": 12,
  "iphone17-pro": 12,
  "iphone17-air": 12,
  "iphone17-standard": 8,
  "iphone16-e": 8,
  "iphone16-promax": 8,
  "iphone16-pro": 8,
  "iphone16-plus": 8,
  "iphone16-standard": 8,
  "iphone15-promax": 8,
  "iphone15-pro": 8,
  "iphone15-plus": 6,
  "iphone15-standard": 6,
  "iphone14-promax": 6,
  "iphone14-pro": 6,
  "iphone14-plus": 6,
  "iphone14-standard": 6,
};
export function appleRamReference(d: Pick<Device, "id" | "brand">) {
  return d.brand === "Apple" ? appleRamReferences[d.id] : undefined;
}
