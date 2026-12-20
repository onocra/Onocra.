import contentRegister from "../../src/data/diagnosticsguides/contentRegister.json" with { type: "json" };
import articleRegister from "./latest-article-register.json" with { type: "json" };
import { buildEditorialInventory } from "../admin/diagnosticsguides.js";
import { reconcileContentInventory } from "../../src/lib/diagnosticsguides/contentReconciliation.mjs";
import { classifyInventoryRoles } from "../../src/lib/diagnosticsguides/contentRecordRoles.mjs";

export function buildArticleInventory(register) {
  if (!Array.isArray(register?.records)) throw new TypeError("Article inventory unavailable");
  return register.records.map(record => {
    if (typeof record?.id !== "string" || !record.id.trim()) {
      throw new Error("Invalid article identity");
    }
    return {
      key: "latest-articles:Article:" + record.id,
      id: record.id,
      kind: "Article",
      dataset: "latest-articles",
    };
  });
}

import { previewProfileMatches } from "../../src/lib/diagnosticsguides/contentProfile.mjs";
import { buildContentIndex } from "../../src/lib/diagnosticsguides/contentIndex.mjs";

// Internal administrative adapter; no public endpoint or release authority.
export function buildContentReconciliation() {
  let inventory;
  try {
    inventory = [...buildEditorialInventory(), ...buildArticleInventory(articleRegister)];
  } catch {
    inventory = null;
  }
  const result = reconcileContentInventory(contentRegister, inventory);
  const roles = classifyInventoryRoles(result.rows);
  return { ...result, rows: roles.rows, roleSummary: roles.summary };
}

export function buildOperationalContentIndex() {
  const reconciliation = buildContentReconciliation();
  return buildContentIndex(contentRegister, reconciliation.valid ? reconciliation.rows : null);
}

export function previewOperationalProfile(profile) {
  return previewProfileMatches(buildOperationalContentIndex(), profile);
}
