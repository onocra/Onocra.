/** Presentation only: the R03 engine remains the sole source of approved GL results. */
type Preview = {
  status: string;
  coverage: number;
  missingCore: string[];
  missingSupplementary: string[];
  score: number | null;
};

type Context = {
  primaryVariant?: unknown;
  alternativeVariant?: unknown;
  storageGB?: unknown;
  track?: unknown;
};

type Translate = (en: string, de: string) => string;

const SUPPLEMENTARY: Record<string, [string, string, number]> = {
  cameraTest: ["Photo quality test", "Fotoqualitätstest", 6],
  videoTest: ["Video quality test", "Videoqualitätstest", 4],
  fullChargeTest: ["Full charging test", "Vollständiger Ladetest", 3],
};

const exactVariant = (value: unknown) =>
  typeof value === "string" &&
  !!value.trim() &&
  value.trim() !== "model-wide";

/**
 * Keep the coverage display separate from the full GL index, VM and verdict.
 * Never render a partial number when any mandatory core criterion is missing.
 * The translator is the page's existing escaping/bilingual span helper.
 */
export function renderStep5GlPreview(
  preview: Preview,
  context: Context,
  t: Translate,
  separateBaseline = false
): string {
  const hasVariants =
    exactVariant(context.primaryVariant) &&
    exactVariant(context.alternativeVariant);
  const hasStorage =
    typeof context.storageGB === "number" &&
    Number.isInteger(context.storageGB) &&
    context.storageGB > 0;
  const hasTrack = context.track === "new";
  const contextReady = hasVariants && hasStorage && hasTrack;
  const coverageValid =
    Number.isInteger(preview.coverage) &&
    preview.coverage >= 0 &&
    preview.coverage <= 100;
  const coreCount = preview.missingCore.length;
  const omissions = preview.missingSupplementary;
  const omissionsValid =
    new Set(omissions).size === omissions.length &&
    omissions.every(key =>
      Object.prototype.hasOwnProperty.call(SUPPLEMENTARY, key)
    );
  const coverageMatchesOmissions =
    omissionsValid &&
    preview.coverage ===
      100 - omissions.reduce((sum, key) => sum + SUPPLEMENTARY[key][2], 0);
  const scoreValid =
    typeof preview.score === "number" &&
    Number.isFinite(preview.score) &&
    preview.score >= 0 &&
    preview.score <= 100;
  const partial =
    contextReady &&
    coverageValid &&
    preview.status === "partial" &&
    coreCount === 0 &&
    coverageMatchesOmissions &&
    omissions.length > 0 &&
    preview.coverage >= 87 &&
    preview.coverage < 100 &&
    scoreValid;
  const full =
    contextReady &&
    coverageValid &&
    preview.status === "full" &&
    coreCount === 0 &&
    omissions.length === 0 &&
    preview.coverage === 100 &&
    scoreValid;
  const held =
    preview.status === "held" &&
    preview.score === null &&
    coverageValid &&
    Number.isInteger(coreCount) &&
    coreCount > 0 &&
    coreCount <= 21 &&
    preview.coverage < 100 &&
    omissionsValid;
  const status = partial ? "partial" : full ? "full" : "held";
  const displayCoverage = partial || full || held ? preview.coverage : null;
  const coverageText =
    displayCoverage === null
      ? t(
          "Approved coverage not established.",
          "Geprüfte Abdeckung nicht festgestellt."
        )
      : t(
          `Approved evidence weight: ${displayCoverage}/100`,
          `Geprüftes Beleggewicht: ${displayCoverage}/100`
        );
  const trackNote = !hasTrack
    ? t(
        "A separately verified factory-new technical baseline is not available. New-device tests do not describe the condition of a refurbished phone.",
        "Eine separat geprüfte technische Neugeräte-Referenz liegt nicht vor. Neugerätetests beschreiben nicht den Zustand eines generalüberholten Geräts."
      )
    : "";
  const identityNote =
    !hasVariants || !hasStorage
      ? t(
          "The exact market variants or matching storage configuration still need verification.",
          "Die genauen Marktvarianten oder die vergleichbare Speicherkonfiguration müssen noch geprüft werden."
        )
      : "";
  let body: string;
  if (partial) {
    const omittedNames = omissions
      .map(key => {
        const [en, de] = SUPPLEMENTARY[key];
        return `<li>${t(en, de)}</li>`;
      })
      .join("");
    body = `<p><strong data-s5-gl-partial-score>${preview.score}/100</strong> · ${t("Partial GL preview", "GL-Teilvorschau")}</p>
      <p>${t("All 21 core criteria are approved. This normalized preview excludes the following unapproved supplementary criteria and is not the full GL index, VM or verdict.", "Alle 21 Kernkriterien sind geprüft. Diese normierte Vorschau schließt die folgenden ungeprüften Zusatzkriterien aus und ist weder der vollständige GL-Index noch die VM oder das Urteil.")}</p><ul>${omittedNames}</ul>`;
  } else if (full) {
    body = separateBaseline
      ? `<p><strong data-s5-gl-baseline-score>${preview.score}/100</strong> · ${t("Technical GL baseline", "Technische GL-Referenz")}</p><p>${t("All 24 GL criteria are approved. This reference is separate from the condition-based GL, VM and verdict.", "Alle 24 GL-Kriterien sind geprüft. Diese Referenz ist getrennt von der zustandsbezogenen GL, VM und dem Urteil.")}</p>`
      : `<p>${t("All 24 GL criteria are approved. Refer to the full GL index.", "Alle 24 GL-Kriterien sind geprüft. Siehe den vollständigen GL-Index.")}</p>`;
  } else {
    body = `<p><strong>${t("GL preview pending", "GL-Vorschau ausstehend")}</strong></p>
      <p>${held ? t(`${coreCount} of 21 mandatory criteria remain unapproved. All 21 are required before an index can appear.`, `${coreCount} von 21 Pflichtkriterien sind noch ungeprüft. Alle 21 sind erforderlich, bevor ein Index angezeigt werden kann.`) : t("Approved core evidence is not established. No score is available.", "Geprüfte Kernbelege sind nicht festgestellt. Keine Wertung verfügbar.")}</p>
      ${identityNote ? `<p>${identityNote}</p>` : ""}
      ${trackNote ? `<p>${trackNote}</p>` : ""}`;
  }
  const baselineNote = separateBaseline
    ? `<p>${t("Factory-new model reference only. Gallery condition, actual battery health, VM pricing and the verdict are unchanged.", "Nur Neugeräte-Modellreferenz. Galeriezustand, tatsächlicher Akkuzustand, VM-Preise und Urteil bleiben unverändert.")}</p>`
    : "";
  return `<section class="s5-gl-coverage-preview" data-s5-gl-coverage-status="${status}"><p class="s5-gl-coverage-label">${coverageText}</p>${baselineNote}${body}</section>`;
}
