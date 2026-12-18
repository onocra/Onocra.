
function daysUntil(date, today) {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) return null;

  const target = Date.parse(`${date}T00:00:00Z`);
  const current = Date.parse(`${today}T00:00:00Z`);

  if (!Number.isFinite(target) || !Number.isFinite(current))
    return null;

  if (new Date(target).toISOString().slice(0, 10) !== date)
    return null;

  return Math.round((target - current) / 86400000);
}

export function buildReviewSchedule(videos, today, evidenceAvailable) {
  const alerts = [];

  function add(video, code, priority, message, date = null) {
    alerts.push({
      key: video?.key ?? null,
      title: video?.en ?? video?.id ?? "Evidence register",
      code,
      priority,
      message,
      date,
    });
  }

  if (!evidenceAvailable) {
    add(
      null,
      "database-unavailable",
      "critical",
      "Evidence register unavailable. Check database binding and schema."
    );
  }

  for (const video of videos) {
    const evidence = video.evidence;

    if (!video.classification) {
      add(
        video,
        "classification-pending",
        "planning",
        "Learning profile classification required."
      );
    }

    const dates = [
      video.nextReviewOn,
      evidenceAvailable
        ? evidence?.nextEvidenceReviewOn
        : null,
    ].filter(date => daysUntil(date, today) !== null);

    const nextReview = dates.sort()[0] ?? null;
    const days = daysUntil(nextReview, today);

    if (days === null) {
      add(
        video,
        "review-unscheduled",
        "planning",
        "No valid review date recorded."
      );
    } else if (days < 0) {
      add(
        video,
        "review-overdue",
        "critical",
        "Review overdue.",
        nextReview
      );
    } else if (days === 0) {
      add(
        video,
        "review-today",
        "high",
        "Review due today.",
        nextReview
      );
    } else if (days <= 7) {
      add(
        video,
        "review-within-seven-days",
        "high",
        "Review due within seven days.",
        nextReview
      );
    } else if (days <= 30) {
      add(
        video,
        "review-within-thirty-days",
        "planning",
        "Review due within thirty days.",
        nextReview
      );
    }

    if (!evidenceAvailable) continue;

    if (evidence.withdrawnRequirements > 0) {
      add(
        video,
        "evidence-withdrawn",
        "critical",
        evidence.withdrawnRequirements +
          " withdrawn requirements need corrective review."
      );
    }

    if (evidence.outdatedRequirements > 0) {
      add(
        video,
        "evidence-outdated",
        "critical",
        evidence.outdatedRequirements +
          " requirements need revision revalidation."
      );
    }

    if (evidence.expiredRequirements > 0) {
      add(
        video,
        "evidence-expired",
        "critical",
        evidence.expiredRequirements +
          " expired requirements need reassessment."
      );
    }


    if (
      evidence.clearancePassed < 10 ||
      evidence.accessibilityPassed < 10
    ) {
      add(
        video,
        "evidence-incomplete",
        "work-queue",
        "Clearance or accessibility evidence requires completion."
      );
    }
  }

  const rank = {
    critical: 0,
    high: 1,
    planning: 2,
    "work-queue": 3,
  };

  alerts.sort((a, b) =>
    rank[a.priority] - rank[b.priority] ||
    (a.date ?? "9999").localeCompare(b.date ?? "9999") ||
    a.title.localeCompare(b.title)
  );

  return {
    today,
    alerts,
    summary: {
      total: alerts.length,
      critical: alerts.filter(a => a.priority === "critical").length,
      high: alerts.filter(a => a.priority === "high").length,
      planning: alerts.filter(a => a.priority === "planning").length,
      workQueue: alerts.filter(a => a.priority === "work-queue").length,
    },
    publicationAuthorized: false,
  };
}

