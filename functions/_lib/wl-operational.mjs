import {
  readDashboardEvidence,
  buildDashboardEvidence,
} from "./wl-dashboard-evidence.mjs";

import {
  buildEditorialInventory,
  editorialRevision,
} from "../admin/diagnosticsguides.js";
import { buildAssessmentRegistry } from "../../src/lib/diagnosticsguides/assessmentRegistry.mjs";
import { evaluateLearningReadiness } from "../../src/lib/diagnosticsguides/learningReadiness.mjs";
import { sourceEligible } from "../admin/diagnosticsguides-release.js";
import contentRegister from "../../src/data/diagnosticsguides/contentRegister.json" with { type: "json" };

export async function buildWatchLearnInventory(db = null) {
  const inventory = buildEditorialInventory(true);
  const currentRevision = await editorialRevision();
  const today = new Date().toISOString().slice(0, 10);

  const evidenceSnapshot = await readDashboardEvidence(db);

  const lessons = inventory
    .filter((row) => row.kind === "Lesson")
    .map((row) => row.record);

  const assessmentRegistry = buildAssessmentRegistry([
    { id: "editorial-inventory", lessons },
  ]);

  const videos = inventory
    .filter((row) => row.kind === "Video")
    .map((row) => {
      const learning = row.record.learning;

      const evidence = buildDashboardEvidence({
        videoId: row.id,
        recordKey: row.key,
        snapshot: evidenceSnapshot,
        currentRevision,
        today,
      });
      const readiness = evaluateLearningReadiness(
        row.record,
        today,
        {
          contentRegister,
          assessmentRegistry,
          currentRevision,
          clearanceEvidence: evidence.clearanceEvidence,
          accessibilityEvidence: evidence.accessibilityEvidence,
        },
      );

      return {
        key: row.key,
        id: row.id,
        dataset: row.dataset,
        en: row.en,
        de: row.de,
        sourceStatus: row.sourceStatus,
        programmes: learning?.programmes ?? [],
        ownership: learning?.ownership ?? "unclassified",
        classification: learning?.classification ?? null,
        nextReviewOn: learning?.nextReviewOn ?? null,
        sourceEligible: sourceEligible(row),
        readiness,
        evidence: {
          available: evidence.available,
          recordedRequirements: evidence.recordedRequirements,
          withdrawnRequirements: evidence.withdrawnRequirements,
          outdatedRequirements: evidence.outdatedRequirements,
          expiredRequirements: evidence.expiredRequirements,

          clearancePassed: evidence.clearancePassed,
          accessibilityPassed: evidence.accessibilityPassed,
          nextEvidenceReviewOn: evidence.nextEvidenceReviewOn,
        },
      };
    });

  return {
    currentRevision,
    today,
    videos,
    assessmentCount: assessmentRegistry.size,
    summary: {
      total: videos.length,
      classified: videos.filter((v) => v.classification).length,
      unclassified: videos.filter((v) => !v.classification).length,
      sourceEligible: videos.filter((v) => v.sourceEligible).length,
      learningReady: videos.filter((v) => v.readiness.learningReady).length,
      clearanceReady: videos.filter((v) => v.readiness.clearanceReady).length,
      accessibilityReady: videos.filter((v) => v.readiness.accessibilityReady).length,
      evidenceAvailable: evidenceSnapshot.available,
      evidenceStarted: evidenceSnapshot.available
        ? videos.filter(v => v.evidence.recordedRequirements > 0).length
        : null,
      clearanceEvidenceComplete: evidenceSnapshot.available
        ? videos.filter(v => v.evidence.clearancePassed === 10).length
        : null,
      accessibilityEvidenceComplete: evidenceSnapshot.available
        ? videos.filter(v => v.evidence.accessibilityPassed === 10).length
        : null,
      publicationAuthorized: null,
    },
  };
}
