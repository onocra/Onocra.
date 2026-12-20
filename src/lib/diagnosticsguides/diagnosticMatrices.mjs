import { resolveDiagnosticTopic } from "./knowledgeEngine.mjs";

// Editorial validation only. Never import draft records into browser bundles.
export function buildDiagnosticMatrixIndex(knowledgeIndex, records) {
  const index = new Map();
  for (const record of records) {
    const parts =
      typeof record.topicKey === "string" ? record.topicKey.split("/") : [];
    const [area, category, issue] = parts;
    const topic =
      parts.length === 3 &&
      resolveDiagnosticTopic(knowledgeIndex, {
        zone: "quick-help",
        area,
        category,
        issue,
      });
    if (!topic || index.has(topic.key))
      throw new Error("Unknown or duplicate diagnostic topic");
    for (const language of ["en", "de"]) {
      const lanes = record[language];
      if (!Array.isArray(lanes) || lanes.length !== 4)
        throw new Error("Four bilingual diagnostic lanes required");
      for (const lane of lanes) {
        if (
          typeof lane.title !== "string" ||
          !lane.title.trim() ||
          !Array.isArray(lane.items) ||
          lane.items.length !== 3 ||
          lane.items.some(item => typeof item !== "string" || !item.trim())
        )
          throw new Error("Incomplete diagnostic lane");
      }
    }
    index.set(topic.key, { publication: "held" });
  }
  return index;
}

// Public projection contains status only, never draft instructions.
export function publicDiagnosticMatrixStatus(index) {
  return Object.fromEntries(
    Array.from(index.keys(), key => [key, "review-pending"])
  );
}
