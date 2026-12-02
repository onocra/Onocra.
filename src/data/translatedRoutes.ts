// ONOCRA — Verified German translation registry.
// Register routes only after German content and SEO
// metadata have been implemented and validated.

export const TRANSLATED_DE_ROUTES: readonly string[] = [
  // "/internet/",
];

export function normalizeRoute(pathname: string): string {
  const path = pathname
    .replace(/^\/(?:en|de)(?=\/|$)/, "")
    .replace(/\/+$/, "");

  return path ? `${path}/` : "/";
}

export function hasGermanTranslation(
  pathname: string
): boolean {
  return TRANSLATED_DE_ROUTES.includes(
    normalizeRoute(pathname)
  );
}
