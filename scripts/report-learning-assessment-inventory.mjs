import { readFileSync } from "node:fs";
import { buildKnowledgeIndex } from "../src/lib/diagnosticsguides/knowledgeEngine.mjs";
import { reconcileLearningAssessmentInventory } from "../src/lib/diagnosticsguides/learningAssessmentMapping.mjs";

const load = name => JSON.parse(readFileSync(new URL("../src/data/diagnosticsguides/" + name + ".json", import.meta.url), "utf8"));
const names = ["library","householdKnowledgeMappings","householdGapPacks","bmsDigitalSkillsAI","bmsITSupport","bmsNetworkingWiFi","bmsCybersecurity","bmsRobotics","peerCareerPaths","videoDigitalSkillsAI","videoITSupport","videoNetworkingWiFi","videoCybersecurity","videoPeerCareers","videoHouseholdSupplement","videoRobotics","learningAssessmentInventory"];
const [library, household, gaps, ...rest] = names.map(load);
const curricula = rest.slice(0, 5);
const peer = rest[5];
const archives = rest.slice(6, 13);
const inventory = rest[13];
const index = buildKnowledgeIndex(library, household, gaps, curricula, peer, archives);
const rows = reconcileLearningAssessmentInventory(index, inventory);
const videos = archives.flatMap(archive => archive.videos);
const ids = new Set(videos.map(video => video.id));
const inventoryIds = new Set(rows.map(row => row.contentId));
const missing = [...ids].filter(id => !inventoryIds.has(id));
const stale = [...inventoryIds].filter(id => !ids.has(id));
const counts = {};
for (const row of rows) counts[row.mappingStatus] = (counts[row.mappingStatus] ?? 0) + 1;
const programmes = {};
for (const video of videos) for (const programme of new Set(video.learning?.programmes ?? [])) programmes[programme] = (programmes[programme] ?? 0) + 1;
process.stdout.write(JSON.stringify({
  masterTopics: index.size,
  videos: videos.length,
  uniqueVideos: ids.size,
  inventoryRecords: rows.length,
  missing, stale,
  mappingCounts: counts,
  editorialReconciliation: {
    primaryConfirmed: counts["editorial-mapping-confirmed"] ?? 0,
    crossDomainReviewed: counts["cross-domain-reviewed"] ?? 0,
    programmeLedReviewed: counts["programme-led-reviewed"] ?? 0,
    totalReviewed: rows.filter(row => [
      "editorial-mapping-confirmed",
      "cross-domain-reviewed",
      "programme-led-reviewed"
    ].includes(row.mappingStatus)).length,
    totalResources: rows.length
  },
  programmeAssociations: programmes,
  assessmentLinked: videos.filter(video => Boolean(video.learning?.assessmentId)).length,
  learningApproved: videos.filter(video => video.learning?.learningApproved === true).length,
  publication: "held",
  rows,
}, null, 2) + "\n");
if (missing.length || stale.length || ids.size !== videos.length) process.exitCode = 1;
