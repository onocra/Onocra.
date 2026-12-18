import contentRegister from "../../src/data/diagnosticsguides/contentRegister.json";
import { buildEditorialInventory } from "../admin/diagnosticsguides.js";
import { reconcileContentInventory } from "../../src/lib/diagnosticsguides/contentReconciliation.mjs";

// Internal administrative adapter; no public endpoint or release authority.
export function buildContentReconciliation() {
  let inventory;
  try {
    inventory = buildEditorialInventory();
  } catch {
    inventory = null;
  }
  return reconcileContentInventory(contentRegister, inventory);
}
