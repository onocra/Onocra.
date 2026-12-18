// Administrative inventory only. Never use this projection as a public release list.
export function buildReadingInventory(library, articles) {
  const rows = [
    ...library.resources.map(resource => ({
      id: resource.resourceId,
      source: "existing-document-library",
      title: resource.title,
      format: resource.format,
      language: resource.language,
      sourceStatus: resource.status,
      ownership: "review-required",
      routeCandidate: "read-learn",
      publicationReady: false,
    })),
    ...articles.records.map(article => ({
      id: article.id,
      source: "latest-articles",
      title: article.title,
      format: article.kind,
      language: article.language,
      sourceStatus: article.kind,
      ownership: "onocra-original",
      area: article.dgArea,
      routeCandidate: "read-learn",
      publicationReady: false,
    })),
  ];
  const ids = rows.map(row => row.id);
  if (ids.some(id => !id) || new Set(ids).size !== ids.length) {
    throw new Error("Missing or duplicate reading resource identifier");
  }
  return rows;
}
