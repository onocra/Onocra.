// ONOCRA CP-B07: Shared ranking publication source.
// Never substitute recency or estimated activity for measured rankings.

export interface PhoneRankingEntry {
  id: string;
  label: string;
  total: number;
  US?: number;
  UK?: number;
  DE?: number;
}

export interface PhoneRankingPayload {
  hits: PhoneRankingEntry[];
  comparisons: PhoneRankingEntry[];
  period: string;
  source: string;
}

export const rankPayload: PhoneRankingPayload = {
  hits: [],
  comparisons: [],
  period: "",
  source: "",
};

export const PHONE_RANKING_ENDPOINT = "/api/phone-popularity";

export function publishedRankingRows(rows: unknown): PhoneRankingEntry[] {
  if (!Array.isArray(rows)) return [];

  return rows
    .filter(
      (r): r is PhoneRankingEntry =>
        !!r &&
        typeof r.id === "string" &&
        r.id.length > 0 &&
        typeof r.label === "string" &&
        Number.isSafeInteger(r.total) &&
        r.total > 0
    )
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
    .slice(0, 10);
}

export async function fetchPublishedRankings(): Promise<PhoneRankingPayload | null> {
  try {
    const response = await fetch(PHONE_RANKING_ENDPOINT, {
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });

    if (!response.ok) return null;

    const data = await response.json();

    if (
      data.active !== true ||
      !Array.isArray(data.hits) ||
      !Array.isArray(data.comparisons)
    ) {
      return null;
    }

    return {
      hits: publishedRankingRows(data.hits),
      comparisons: publishedRankingRows(data.comparisons),
      period: typeof data.period === "string" ? data.period : "",
      source: typeof data.source === "string" ? data.source : "",
    };
  } catch {
    return null;
  }
}
