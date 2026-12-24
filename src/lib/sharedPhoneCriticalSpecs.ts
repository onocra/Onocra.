import type { Device } from "@/data/devices";
import { appleRamReference } from "@/lib/sharedPhoneRam";
import {
  safeURL,
  manufacturerURL,
  specFields,
  specData,
} from "@/lib/sharedPhoneSpecifications";
import { getCriticalSpecsCTS } from "@/lib/criticalSpecsCTS";
import { gallerySavedEvidenceDB03 } from "@/lib/gallerySavedEvidenceDB03";
import { galleryResearchDB03B } from "@/lib/galleryResearchDB03B";
import { galleryResearchDB03C } from "@/lib/galleryResearchDB03C";
import { B52_GL_SCHEMA, B52_VM_SCHEMA } from "@/lib/scoreAssessmentB52";
import {
  B44_MARKETS as markets,
  b44Today,
  getB44StorageOptions,
  type B44Market as Market,
} from "@/lib/b44Pricing";

const optionsFor = (d: Device, market: Market) =>
  getB44StorageOptions(
    {
      modelId: d.id,
      brand: d.brand,
      releaseYear: d.year,
      market,
    },
    b44Today()
  );

const storage = (n: number) => (n >= 1024 ? `${n / 1024} TB` : `${n} GB`);

const ctsSections = [
  {
    en: "Performance",
    de: "Leistung",
    groups: [
      ["processor", "Processor", "Prozessor"],
      ["memoryStorage", "Memory and storage", "Arbeitsspeicher und Speicher"],
      ["actualPerformance", "Actual performance", "Gemessene Leistung"],
    ],
  },
  {
    en: "Camera & Video",
    de: "Kamera und Video",
    groups: [
      ["cameraHardware", "Camera hardware", "Kamera-Hardware"],
      ["photoVideo", "Photo and video", "Foto und Video"],
    ],
  },
  {
    en: "Battery & Charging",
    de: "Akku und Laden",
    groups: [
      ["battery", "Battery", "Akku"],
      ["charging", "Charging", "Laden"],
    ],
  },
  {
    en: "Display",
    de: "Display",
    groups: [
      ["screen", "Screen", "Bildschirm"],
      ["brightness", "Brightness", "Helligkeit"],
    ],
  },
  {
    en: "Software & Security",
    de: "Software und Sicherheit",
    groups: [
      [
        "softwareLongevity",
        "Software and longevity",
        "Software und Nutzungsdauer",
      ],
      ["security", "Security", "Sicherheit"],
    ],
  },
  {
    en: "Design, Durability & Connectivity",
    de: "Design, Robustheit und Konnektivität",
    groups: [
      ["designDurability", "Design and durability", "Design und Robustheit"],
      ["connectivity", "Connectivity", "Konnektivität"],
      ["mobileNetwork", "Mobile network", "Mobilfunk"],
    ],
  },
];
const ctsLabels: Record<string, [string, string]> = {
  chipset: ["Processor / chipset", "Prozessor / Chipsatz"],
  ram: ["RAM", "RAM"],
  storage: ["Storage (ROM)", "Speicher (ROM)"],
  cpuTest: ["CPU benchmark", "CPU-Benchmark"],
  gpuTest: ["GPU benchmark", "GPU-Benchmark"],
  sustained: ["Sustained performance", "Dauerleistung"],
  cameras: ["Cameras", "Kameras"],
  zoom: ["Camera zoom", "Kamerazoom"],
  videoCapability: ["Video recording", "Videoaufnahme"],
  cameraTest: ["Photo test", "Fototest"],
  videoTest: ["Video test", "Videotest"],
  battery: ["Battery", "Akku"],
  enduranceTest: ["Measured endurance", "Gemessene Akkulaufzeit"],
  charging: ["Charging", "Laden"],
  fullChargeTest: ["Measured full charge", "Gemessene Ladezeit"],
  display: ["Display", "Display"],
  refresh: ["Refresh rate", "Bildwiederholrate"],
  brightness: ["Brightness", "Helligkeit"],
  software: ["Software at launch", "Software bei Markteinführung"],
  support: ["Update support", "Update-Unterstützung"],
  security: ["Security", "Sicherheit"],
  dimensions: ["Size and weight", "Abmessungen und Gewicht"],
  ipRating: ["Water / dust rating", "Wasser- / Staubschutz"],
  connectivity: ["Connectivity", "Konnektivität"],
  sim: ["SIM / eSIM", "SIM / eSIM"],
  network: ["Network / 5G", "Mobilfunk / 5G"],
};
// B67.01: retain internal mapping for the audit; never display as a public score.
const ctsVMFields: Record<string, string[]> = {
  chipset: ["processor"],
  cpuTest: ["cpu"],
  gpuTest: ["gpu"],
  sustained: ["sustained"],
  cameras: ["camera"],
  zoom: ["camera"],
  videoCapability: ["camera"],
  cameraTest: ["camera"],
  videoTest: ["camera"],
  display: ["screen"],
  refresh: ["screen"],
  brightness: ["screen"],
  software: ["software"],
  support: ["software"],
  security: ["software"],
  dimensions: ["design"],
  ipRating: ["design"],
  connectivity: ["design"],
  sim: ["design"],
  network: ["design"],
  enduranceTest: ["endurance"],
  fullChargeTest: ["fullCharge"],
  charging: ["charging"],
};
const ctsGLKeys = new Set<string>(B52_GL_SCHEMA.flatMap(c => [...c.keys]));
const ctsVMKeys = new Set<string>(B52_VM_SCHEMA.flatMap(c => [...c.keys]));
const ctsVariant = new Set(["chipset", "ram", "storage", "sim", "network"]);
const ctsMeasured = new Set([
  "cpuTest",
  "gpuTest",
  "sustained",
  "cameraTest",
  "videoTest",
  "enduranceTest",
  "fullChargeTest",
]);
function ctsText(v: unknown) {
  return Array.isArray(v)
    ? v.map(x => (typeof x === "number" ? x + " GB" : String(x))).join(" / ")
    : typeof v === "string" || typeof v === "number"
      ? String(v)
      : "";
}
function ctsFieldText(key: string, v: unknown) {
  return key === "battery" && typeof v === "number" ? v + " mAh" : ctsText(v);
}
function ctsPresent(v: unknown) {
  const t = ctsText(v).trim();
  return (
    !!t &&
    !/^(unknown|not verified|n\/a|not disclosed|not located|not established|research pending|not recorded)(?:$|[ .:;])/i.test(
      t
    )
  );
}
// GR-008: owner-submitted physical RAM references; not manufacturer or score evidence.
export function ctsReadingData(d: Device) {
  return Object.fromEntries(
    markets.map(m => {
      const result = getCriticalSpecsCTS(d.id, m.id);
      const existingRows = specData(d)[m.id] || [];
      const source = manufacturerURL(d.identitySource, d.brand);
      const groups = ctsSections.map(section => ({
        en: section.en,
        de: section.de,
        groups: section.groups.map(([id, en, de]) => {
          const group = (result?.groups || []).find((g: any) => g.id === id);
          if (!group)
            throw new Error("B58 missing CTS group " + id + " for " + d.id);
          return {
            id,
            en,
            de,
            fields: (group?.fields || []).map((f: any) => {
              const key = String(f.field),
                label = ctsLabels[key] || [key, key];
              const options = (f.existing || []).filter(
                (e: any) =>
                  ctsPresent(e.value) && manufacturerURL(e.source, d.brand)
              );
              const baseline =
                options.find((e: any) => e.applicability === "local-source") ||
                options[0];
              const old = existingRows.find(
                r =>
                  r.label === specFields.find(x => x.key === key)?.label &&
                  ctsPresent(r.value)
              );
              const primary = baseline
                ? {
                    value: ctsFieldText(key, baseline.value),
                    source: baseline.source,
                    scope: String(baseline.scope || ""),
                    status:
                      baseline.applicability === "local-source"
                        ? "local"
                        : "source",
                  }
                : old
                  ? {
                      value: old.value,
                      source: old.source,
                      scope: old.scope || "",
                      status: old.source ? "source" : "price",
                    }
                  : null;
              if (key === "storage") {
                const published = optionsFor(d, m.id);
                if (primary && published.length)
                  primary.value = published.map(storage).join(" / ");
              }
              const references: any[] = [];
              const seen = new Set<string>();
              if (!primary) {
                for (const e of f.candidates || []) {
                  const raw = e.raw || {},
                    value = ctsFieldText(key, e.value),
                    url = manufacturerURL(
                      raw.source || raw["Source URL"],
                      d.brand
                    );
                  const kind = String(
                    raw.kind ||
                      raw.evidenceKind ||
                      raw["Source scope"] ||
                      raw.Scope ||
                      ""
                  ).toLowerCase();
                  const status = String(
                    raw.status || raw.originalStatus || ""
                  ).toLowerCase();
                  if (
                    !url ||
                    !ctsPresent(value) ||
                    ctsMeasured.has(key) ||
                    /independent|secondary|unclassified/.test(kind) ||
                    /conflict|exception|not located|not verified|undisclosed/.test(
                      status
                    )
                  )
                    continue;
                  if (
                    ctsVariant.has(key) &&
                    e.applicability !== "candidate-target-match"
                  )
                    continue;
                  if (e.market && e.market !== m.id && ctsVariant.has(key))
                    continue;
                  if (seen.has(value.toLowerCase())) continue;
                  seen.add(value.toLowerCase());
                  references.push({
                    value,
                    source: url,
                    scope: String(
                      raw.sourceScope ||
                        raw["Source scope"] ||
                        raw.Scope ||
                        e.market ||
                        "Source-market reference"
                    ),
                    limit: String(raw.limit || raw.Limit || ""),
                    status: "research",
                  });
                }
              }
              // Existing lab ledger is kept distinct; never convert unknown tests into zero or a rating.
              const measurements: any[] = [];
              const keys =
                key === "cpuTest"
                  ? ["single", "multi"]
                  : key === "gpuTest"
                    ? ["gpu"]
                    : key === "enduranceTest"
                      ? ["wifi", "wifi_unspecified"]
                      : [];
              for (const k of keys) {
                const e = (result?.independentBenchmarkEvidence as any)
                  ?.measurements?.[k];
                const url = safeURL(e?.sourceUrl);
                if (e && url && ctsPresent(e.value))
                  measurements.push({
                    value:
                      (
                        {
                          single: "Single-core",
                          multi: "Multi-core",
                          gpu: "GPU",
                          wifi: "Wi-Fi hours",
                          wifi_unspecified: "Wi-Fi test",
                        } as Record<string, string>
                      )[k] +
                      ": " +
                      ctsText(e.value),
                    source: url,
                    scope: String(e.testedConfiguration || ""),
                    status: "lab",
                  });
              }
              // B67.03: retain explicitly scoped independent test-unit references
              // for missing non-variant specifications, never as local specifications.
              if (
                !primary &&
                !references.length &&
                !measurements.length &&
                !ctsVariant.has(key) &&
                !ctsMeasured.has(key)
              ) {
                const recovered = new Set<string>();
                for (const e of f.candidates || []) {
                  const raw = e.raw || {};
                  const value = ctsFieldText(key, e.value);
                  const url = safeURL(raw.source || raw["Source URL"]);
                  const scope = String(
                    raw.sourceScope ||
                      raw["Source scope"] ||
                      raw.Scope ||
                      raw.evidenceKind ||
                      ""
                  );
                  const limit = String(raw.limit || raw.Limit || "");
                  const status = String(raw.status || raw.originalStatus || "");
                  if (
                    !url ||
                    !ctsPresent(value) ||
                    !/test|tested|reviewed/i.test(scope + " " + limit) ||
                    !/independent|notebookcheck/i.test(scope) ||
                    !/unit|variant|configuration/i.test(scope + " " + limit) ||
                    /conflict|exception|not located|not verified|undisclosed/i.test(
                      status
                    ) ||
                    !limit
                  )
                    continue;
                  const host = new URL(url).hostname;
                  if (
                    !["notebookcheck.net", "phonearena.com"].some(
                      domain => host === domain || host.endsWith("." + domain)
                    )
                  )
                    continue;
                  const identity = value + "|" + url + "|" + scope;
                  if (recovered.has(identity)) continue;
                  recovered.add(identity);
                  measurements.push({
                    value,
                    source: url,
                    scope,
                    limit,
                    status: "lab",
                    recoveredB6703: true,
                  });
                }
              }
              // DB03-A: only fill a genuinely empty descriptive gallery cell.
              // Keep the original CTS evidence, local/variant gates and scores intact.
              if (
                !primary &&
                !references.length &&
                !measurements.length &&
                !ctsMeasured.has(key)
              ) {
                references.push(
                  ...gallerySavedEvidenceDB03(
                    d.id,
                    d.brand,
                    m.id,
                    key,
                    f.candidates || []
                  )
                );
              }
              // DB03-B: only previously empty descriptive cells; never score.
              if (
                !primary &&
                !references.length &&
                !measurements.length &&
                !ctsMeasured.has(key)
              ) {
                references.push(
                  ...galleryResearchDB03B(d.id, d.brand, m.id, key)
                );
              }
              // DB03-C: final sourced descriptive gaps; no scoring approvals.
              if (
                !primary &&
                !references.length &&
                !measurements.length &&
                !ctsMeasured.has(key)
              ) {
                references.push(
                  ...galleryResearchDB03C(d.id, d.brand, m.id, key)
                );
              }
              const submittedRam =
                key === "ram" ? appleRamReference(d) : undefined;
              if (!primary && submittedRam) {
                references.unshift({
                  value: submittedRam + " GB",
                  status: "submitted-ram-reference",
                  scope: ["iphone17-pro", "iphone17-promax"].includes(d.id)
                    ? "MacRumors"
                    : d.id === "iphone17-e"
                      ? "GSMArena / MacRumors"
                      : "GSMArena",
                });
              }
              return {
                key,
                gl: ctsGLKeys.has(key),
                vm: (ctsVMFields[key] || []).filter(k => ctsVMKeys.has(k)),
                en: label[0],
                de: label[1],
                primary,
                references: references.slice(0, 3),
                additional: Math.max(0, references.length - 3),
                measurements,
              };
            }),
          };
        }),
      }));
      const fields = groups.flatMap(s => s.groups.flatMap(g => g.fields));
      const gl = fields.filter(f => f.gl);
      const vm = new Set(fields.flatMap(f => f.vm));
      if (
        fields.length !== 26 ||
        new Set(fields.map(f => f.key)).size !== 26 ||
        gl.length !== 24 ||
        vm.size !== 11
      )
        throw new Error("B67 assessment mapping mismatch for " + d.id);
      return [
        m.id,
        {
          sections: groups,
          source: existingRows.find(r => r.source)?.source || source || null,
        },
      ];
    })
  );
}
