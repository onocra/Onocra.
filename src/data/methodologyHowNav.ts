/**
 * Shared How We Serve menu for the common and Digital Parenting headers.
 * Guidance links open the existing Step 1 with its purpose preselected.
 * Menu order is intentional: overview routes, then the five D&G pathways.
 */
import { getLanguageURL, type SiteLanguage } from "@/utils/languageEngine";

export const HOW_WE_SERVE_SEPARATOR_INDEX = 3;

export function getHowWeServeEntries(lang: SiteLanguage) {
  const text = (en: string, de: string) => (lang === "de" ? de : en);
  const link = (
    en: string,
    de: string,
    route: string,
    search = "",
    supplementary = false
  ) => ({
    label: text(en, de),
    href: getLanguageURL(lang, route, search),
    supplementary,
  });

  return [
    link("Diagnostics & Guides", "Diagnose & Ratgeber", "guides/"),
    link("Reviews", "Testberichte", "phones/flagship-reviews/"),
    link(
      "Comparisons",
      "Vergleiche",
      "phones/reviews/",
      lang === "de" ? "?lang=de" : ""
    ),
    link("Quick Help", "Soforthilfe", "guides/", "?zone=quick-help", true),
    link("Read & Learn", "Lesen & Lernen", "guides/", "?zone=read-learn", true),
    link(
      "Watch & Learn",
      "Ansehen & Lernen",
      "guides/",
      "?zone=watch-learn",
      true
    ),
    link(
      "Peer Guidance",
      "Beratung & Austausch",
      "guides/",
      "?zone=peer-guidance",
      true
    ),
    link(
      "Build Your Skills",
      "Kompetenzen aufbauen",
      "guides/",
      "?zone=build-skills",
      true
    ),
  ];
}
