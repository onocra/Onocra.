import { glBibleRegister } from "@/lib/sharedPhoneAdvancement";

import { matchesMinimum, matchesPhoneSearch } from "@/lib/sharedPhoneFilters";
import {
  sharedFilterThresholds,
  sharedUnknownFilters,
} from "@/lib/sharedPhoneFilters";

// ONOCRA INF-06: wire types for the server-rendered Gallery data attributes.
// Evidence remains sourced and qualified on the server; these are reading types only.
type Card = HTMLElement & {
  dataset: DOMStringMap &
    Record<"model" | "name" | "brand" | "track" | "year", string>;
};
type Locale = "en" | "de";
type Market = "US" | "UK" | "DE";
type RankMode = "hits" | "comparisons";
type Spec = { label: string; value: string };
type Evidence = {
  value: string;
  status: string;
  source?: string;
  scope?: string;
  limit?: string;
  db03Recovered?: boolean;
  db03bRecovered?: boolean;
  db03cRecovered?: boolean;
  db03Kind?: string;
  db03CheckedOn?: string;
  recoveredB6703?: boolean;
};
type CTSField = Record<Locale, string> & {
  key: string;
  primary?: Evidence | null;
  references: Evidence[];
  measurements: Evidence[];
};
type CTSGroup = { id: string; fields: CTSField[] };
type CTSSection = Record<Locale, string> & { groups: CTSGroup[] };
type CTSReading = { sections: CTSSection[]; source?: string };
type Vendor = { seller: string; url: string; logo?: string; note?: string };
type Offer = Vendor & {
  storageGB: number;
  ramGB?: number | null;
  kind: string;
  checkedOn: string;
  validThrough: string;
  relationship: string;
  grade?: string;
  battery?: string;
  warranty?: string;
} & (
    | { amount: number; currency: string }
    | { amount?: undefined; currency?: undefined }
  );
type Buyer = {
  storage: number[];
  ram: number[];
  offers: Offer[];
  vendors: Vendor[];
  menuVendors?: Vendor[];
};
type RankRow = {
  id: string;
  label: string;
  total: number;
  US?: number;
  UK?: number;
  DE?: number;
};
type RankData = Partial<Record<RankMode, RankRow[]>> & {
  period?: string;
  source?: string;
  active?: boolean;
};
type TranslationPair = { en: string; de: string };
type Regional<T> = Partial<Record<string, T>>;
type Maker = (tag: string, cls: string, value?: string | null) => HTMLElement;
type BibleItem = { capability: string; model: string; context: boolean };
type BibleEntry = Record<Locale, BibleItem[]> & { id: string };

function parseData<T>(value: string | undefined, fallback: T): T {
  try {
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function isMarket(value: string | null | undefined): value is Market {
  return value === "US" || value === "UK" || value === "DE";
}
function isRankMode(value: string | undefined): value is RankMode {
  return value === "hits" || value === "comparisons";
}

(() => {
  const galleryRoot = document.querySelector("[data-phone-gallery]");
  if (!(galleryRoot instanceof HTMLElement)) return;
  const root: HTMLElement = galleryRoot;
  if (root.dataset.ready === "yes") return;
  root.dataset.ready = "yes";
  // Use simple, concrete DOM return types rather than broad generic selector inference.
  const $ = (
    selector: string,
    container: ParentNode = root
  ): HTMLElement | null => container.querySelector<HTMLElement>(selector);
  const required = (
    selector: string,
    container: ParentNode = root
  ): HTMLElement => {
    const found = $(selector, container);
    if (!found) throw new Error("Phones Gallery element missing: " + selector);
    return found;
  };
  const all = (selector: string, container: ParentNode = root): HTMLElement[] =>
    Array.from(container.querySelectorAll<HTMLElement>(selector));
  const selects = (
    selector: string,
    container: ParentNode = root
  ): HTMLSelectElement[] =>
    Array.from(container.querySelectorAll<HTMLSelectElement>(selector));
  const details = (
    selector: string,
    container: ParentNode = root
  ): HTMLDetailsElement[] =>
    Array.from(container.querySelectorAll<HTMLDetailsElement>(selector));
  const closestCard = (element: Element): Card | null =>
    element.closest<Card>("[data-card]");
  const cardList = (container: ParentNode = root): Card[] =>
    Array.from(container.querySelectorAll<Card>("[data-card]"));
  const galleryAsk = $("[data-gallery-ask-dialog]") as HTMLDialogElement | null,
    galleryAskTrigger = $("[data-gallery-ask-open]"),
    galleryAskForm = $("[data-gallery-ask-form]") as HTMLFormElement | null;
  if (galleryAsk && galleryAskTrigger) {
    galleryAskTrigger.addEventListener("click", () => {
      if (!galleryAsk.open) {
        ($("[data-motion-video]") as HTMLVideoElement | null)?.pause();
        galleryAsk.showModal();
      }
    });
    galleryAsk.addEventListener("click", event => {
      if (event.target !== galleryAsk) return;
      const rect = galleryAsk.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        galleryAsk.close();
    });
    galleryAsk.addEventListener("close", () =>
      galleryAskTrigger.focus({ preventScroll: true })
    );
  }
  const mobileNav = $("[data-pg-mobile-nav]") as HTMLDetailsElement | null;
  if (mobileNav) {
    mobileNav.addEventListener("click", event => {
      if (
        event.target instanceof Element &&
        event.target.closest("nav a, nav button")
      )
        mobileNav.open = false;
    });
    mobileNav.addEventListener("keydown", event => {
      if (event.key === "Escape" && mobileNav.open) {
        event.preventDefault();
        mobileNav.open = false;
        mobileNav.querySelector<HTMLElement>("summary")?.focus();
      }
    });
    root.addEventListener("click", event => {
      if (
        mobileNav.open &&
        event.target instanceof Node &&
        !mobileNav.contains(event.target)
      )
        mobileNav.open = false;
    });
  }
  const siteSearch = $("[data-pg-site-search]") as HTMLDetailsElement | null,
    siteSearchForm = $("[data-pg-search-form]") as HTMLFormElement | null;
  if (siteSearch && siteSearchForm) {
    const searchInput =
      siteSearchForm.querySelector<HTMLInputElement>("input[name=q]");
    siteSearch.addEventListener("toggle", () => {
      if (siteSearch.open) searchInput?.focus();
    });
    siteSearch.addEventListener("keydown", event => {
      if (event.key === "Escape" && siteSearch.open) {
        event.preventDefault();
        siteSearch.open = false;
        siteSearch.querySelector<HTMLElement>("summary")?.focus();
      }
    });
    root.addEventListener("click", event => {
      if (
        siteSearch.open &&
        event.target instanceof Node &&
        !siteSearch.contains(event.target)
      )
        siteSearch.open = false;
    });
  }
  const region = required("[data-region]") as HTMLSelectElement,
    brand = required("[data-brand-filter]") as HTMLSelectElement,
    track = required("[data-track-filter]") as HTMLSelectElement,
    search = required("[data-search]") as HTMLInputElement;
  const shelves = all("[data-shelf]"),
    cards = cardList();
  const markets: Market[] = ["US", "UK", "DE"];
  const rowSize = () =>
    Number(getComputedStyle(root).getPropertyValue("--pg-row-size").trim()) ||
    4;
  let page = rowSize();
  const limits = new Map(shelves.map(s => [s, 1])); // values are visible row counts
  const visibleLimit = (shelf: HTMLElement) => (limits.get(shelf) || 1) * page;
  // Restrict specification dropdown population to these exact controls.
  // Brand values are never inferred from phone specs or battery capacity.
  const allowedBrands = [
    "Apple",
    "Samsung",
    "Google",
    "Motorola",
    "Nothing",
    "Xiaomi",
  ];
  const initialBrand = brand.value;
  brand.replaceChildren(
    new Option("All brands", ""),
    ...allowedBrands.map(b => new Option(b, b))
  );
  brand.value = allowedBrands.includes(initialBrand) ? initialBrand : "";
  const filterKeys = [
    "price",
    "ram",
    "storage",
    "screen",
    "camera",
    "battery",
    "endurance",
    "network",
  ];
  const fields: Record<string, HTMLSelectElement> = Object.fromEntries(
    filterKeys.map(key => [
      key,
      required('select[data-filter="' + key + '"]') as HTMLSelectElement,
    ])
  );
  const filterNames: Record<string, string> = {
    price: "Any price (unfiltered)",
    ram: "Any RAM",
    storage: "Any ROM",
    screen: "Any size",
    camera: "Any camera",
    battery: "Any capacity",
    endurance: "Any playback time",
  };
  const yearChoices = Array.from(
    root.querySelectorAll<HTMLInputElement>("[data-year-choice]")
  );
  const selectedYears = () =>
    yearChoices.filter(c => c.checked).map(c => c.value);
  const yearMatches = (card: Card, choices = selectedYears()) =>
    !choices.length ||
    choices.some(y =>
      y === "earlier"
        ? Number(card.dataset.year) < 2022
        : Number(card.dataset.year) === Number(y)
    );
  function syncYears() {
    const chosen = selectedYears();
    const any = required("[data-year-any]"),
      selected = required("[data-year-selected]");
    any.hidden = chosen.length > 0;
    selected.hidden = !chosen.length;
    selected.textContent = chosen
      .map(y => (y === "earlier" ? "<2022" : y))
      .join(", ");
  }
  function updateYearCounts(scoped: Card[]) {
    for (const choice of yearChoices) {
      const count = scoped.filter(card =>
        yearMatches(card, [choice.value])
      ).length;
      const el = $('[data-year-count="' + choice.value + '"]');
      if (el) el.textContent = String(count);
    }
    syncYears();
  }
  const specCache = new WeakMap<Card, Regional<Spec[]>>();
  const buyCache = new WeakMap<Card, Regional<Buyer>>();
  const ctsCache = new WeakMap<Card, Regional<CTSReading>>();
  function jsonData<T>(
    card: Card,
    key: string,
    cache: WeakMap<Card, Regional<T>>
  ): Regional<T> {
    const existing = cache.get(card);
    if (existing) return existing;
    const parsed = parseData<Regional<T>>(card.dataset[key], {});
    cache.set(card, parsed);
    return parsed;
  }
  const cardSpecs = (card: Card): Spec[] =>
    jsonData(card, "specData", specCache)[region.value] || [];
  const cardBuy = (card: Card): Buyer =>
    jsonData(card, "buyData", buyCache)[region.value] || {
      storage: [],
      ram: [],
      offers: [],
      vendors: [],
    };
  const getSpec = (card: Card, label: string): string =>
    cardSpecs(card).find(s => s.label === label)?.value || "";
  function numbers(value: unknown, regex: RegExp, max: number): number[] {
    return [...String(value).matchAll(regex)]
      .map(m => Number(m[1].replace(/[, ]/g, "")))
      .filter(n => Number.isFinite(n) && n > 0 && n <= max);
  }
  function specOptions(card: Card, key: string): number[] {
    const data = cardBuy(card);
    if (key === "year") return [Number(card.dataset.year)];
    if (key === "ram") {
      if (data.ram?.length) return data.ram;
      const payload = jsonData(card, "ctsReading", ctsCache)[region.value];
      const field = payload?.sections
        ?.flatMap(section =>
          section.groups.flatMap(group => group.fields || [])
        )
        .find(field => field.key === "ram");
      return numbers(
        field?.primary?.value || getSpec(card, "RAM"),
        /(\d+(?:\.\d+)?)\s*GB\b/gi,
        128
      );
    }
    if (key === "storage") return data.storage || [];
    if (key === "screen")
      return numbers(
        getSpec(card, "Display"),
        /(\d+(?:\.\d+)?)\s*(?:[- ]?inch(?:es)?|["″])/gi,
        15
      );
    if (key === "camera")
      return numbers(getSpec(card, "Cameras"), /(\d+(?:\.\d+)?)\s*MP\b/gi, 500);
    if (key === "battery")
      return numbers(getSpec(card, "Battery"), /(\d[\d, ]+)\s*mAh\b/gi, 20000);
    // Compare only explicitly described video playback; do not mix streamed,
    // typical-use, talk-time or independent endurance measurements.
    if (key === "endurance") {
      const value = getSpec(card, "Battery");
      return [
        ...value.matchAll(
          /\bvideo\s+playback(?!\s*\(streamed\))\s*(?:estimate|time)?\s*[:–—-]?\s*(?:up\s+to\s+)?(\d+(?:\.\d+)?)\s*(?:hours?|hrs?\.?|h)\b/gi
        ),
      ]
        .map(m => Number(m[1]))
        .filter(n => n > 0 && n <= 200);
    }
    return [];
  }
  function networkStatus(card: Card) {
    const value = getSpec(card, "Network / 5G").toLowerCase();
    if (!value || /not verified|unknown|not recorded/.test(value))
      return "unknown";
    if (
      /\b(?:no 5g|not 5g|4g only|lte only|does not support 5g|5g not supported)\b/.test(
        value
      )
    )
      return "no";
    return /\b5g\b/.test(value) ? "yes" : "unknown";
  }
  function priceRows(card: Card) {
    return all('[data-market="' + region.value + '"] [data-price-row]', card);
  }
  function eligiblePriceRows(card: Card) {
    return priceRows(card).filter(
      r =>
        correctTrack(card) &&
        r.dataset.observed !== undefined &&
        r.dataset.observed <= safeDay() &&
        r.dataset.referenceKind !== "overseas-converted" &&
        r.dataset.referenceKind !== "gallery-archived" &&
        Number.isFinite(Number(r.dataset.amount))
    );
  }
  const marketCurrency: Record<string, string> = {
    US: "USD",
    UK: "GBP",
    DE: "EUR",
  };
  const formatMoney = (n: number, c: string) =>
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: c,
      maximumFractionDigits: 0,
    }).format(n);
  const unitLabel = (key: string, n: number) =>
    key === "price"
      ? "Up to " + formatMoney(n, marketCurrency[region.value])
      : key === "screen"
        ? n + '"'
        : key === "camera"
          ? n + " MP"
          : key === "battery"
            ? n.toLocaleString("en-US") + " mAh"
            : key === "endurance"
              ? n + " h"
              : key === "ram"
                ? n + " GB"
                : key === "storage"
                  ? n >= 1024 && n % 1024 === 0
                    ? n / 1024 + " TB"
                    : n + " GB"
                  : String(n);
  // V5.4 — evidence-aware minimum filters, scoped to selected years.
  const thresholds: Partial<Record<string, number[]>> = sharedFilterThresholds;
  const unknownEnabled = sharedUnknownFilters;
  function updateFilterOptions() {
    const base = cards.filter(
      c =>
        (!brand.value || c.dataset.brand === brand.value) &&
        (!track.value || browsingTrack(c) === track.value)
    );
    updateYearCounts(base);
    const scoped = base.filter(c => yearMatches(c));
    for (const key of Object.keys(filterNames)) {
      const select = fields[key],
        prior = select.value;
      let values =
        key === "price"
          ? scoped.flatMap(c =>
              eligiblePriceRows(c).map(r => Number(r.dataset.amount))
            )
          : scoped.flatMap(c => specOptions(c, key));
      if (key === "price" && values.length) {
        const max = Math.max(...values);
        values = [
          100, 200, 300, 400, 600, 800, 1000, 1500, 2000, 2500, 3000, 4000,
        ].filter(v => v < max);
        values.push(Math.ceil(max / 100) * 100);
      }
      const extraThresholds = thresholds[key];
      if (extraThresholds && values.length) {
        const max = Math.max(...values);
        values.push(...extraThresholds.filter(v => v <= max));
      }
      values = [...new Set(values)]
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      const options = [
        new Option(filterNames[key], ""),
        ...values.map(n => new Option(unitLabel(key, n), String(n))),
      ];
      if (
        unknownEnabled.has(key) &&
        scoped.some(c => !specOptions(c, key).length)
      )
        options.push(new Option("Not recorded", "unknown"));
      select.replaceChildren(...options);
      select.value = options.some(o => o.value === prior) ? prior : "";
      select.disabled = options.length <= 1;
    }
  }
  function matchesFilters(card: Card) {
    if (!yearMatches(card)) return false;
    for (const key of [
      "ram",
      "storage",
      "screen",
      "camera",
      "battery",
      "endurance",
    ]) {
      const selected = fields[key].value;
      if (!selected) continue;
      const values = specOptions(card, key);
      if (!matchesMinimum(values, selected)) return false;
    }
    if (fields.network.value && networkStatus(card) !== fields.network.value)
      return false;
    if (fields.price.value) {
      const max = Number(fields.price.value),
        storageMin = Number(fields.storage.value) || 0;
      if (
        !eligiblePriceRows(card).some(
          r =>
            Number(r.dataset.amount) <= max &&
            Number(r.dataset.storageGb) >= storageMin
        )
      )
        return false;
    }
    return true;
  }
  const url = new URL(location.href);
  const requestedRegion = url.searchParams.get("region");
  const requestedBrand = url.searchParams.get("brand");
  const requestedCondition = url.searchParams.get("condition");
  const requestedQuery = url.searchParams.get("q");
  if (isMarket(requestedRegion)) region.value = requestedRegion;
  if (
    requestedBrand !== null &&
    [...brand.options].some(o => o.value === requestedBrand)
  )
    brand.value = requestedBrand;
  if (requestedCondition === "new" || requestedCondition === "refurbished")
    track.value = requestedCondition;
  if (requestedQuery !== null) search.value = requestedQuery.slice(0, 120);
  const safeDay = () => new Date().toISOString().slice(0, 10);
  const correctTrack = (card: Card): boolean =>
    ["Apple", "Samsung", "Google", "Motorola", "Xiaomi", "Nothing"].includes(
      card.dataset.brand
    )
      ? browsingTrack(card) === card.dataset.track
      : card.dataset.track ===
        (Number(card.dataset.year) >= Number(safeDay().slice(0, 4)) - 1
          ? "new"
          : "refurbished");
  function loadPhoto(card: Card) {
    const img = card.querySelector<HTMLImageElement>("[data-gallery-photo]");
    if (!img || img.dataset.started === "yes") return;
    img.dataset.started = "yes";
    const paths = parseData<string[]>(img.dataset.candidates, []);
    let i = 0;
    const placeholder = card.querySelector<HTMLElement>("[data-placeholder]");
    const next = () => {
      if (i < paths.length) {
        img.src = paths[i++];
        return;
      }
      img.hidden = true;
      card.querySelector("[data-zoom-photo]")?.setAttribute("disabled", "");
      if (placeholder) {
        placeholder.hidden = false;
        const text = placeholder.querySelector("span");
        if (text) text.textContent = "Model photograph pending";
      }
    };
    img.addEventListener("load", () => {
      img.dataset.loaded = "yes";
      if (placeholder) placeholder.hidden = true;
      const zoom = card.querySelector<HTMLButtonElement>("[data-zoom-photo]");
      if (zoom) zoom.disabled = false;
    });
    img.addEventListener("error", next);
    next();
  }
  // PH-F01-R2: comparable, documented maxima across the entire six-brand
  // catalogue for the selected market. No model-age or brand proxy for advancement.
  function capacityValues(value: unknown): number[] {
    const values = [];
    const text = String(value || "").replace(/\b1,024\s*GB\b/gi, "1024 GB");
    for (const match of text.matchAll(
      /((?:\d+(?:\.\d+)?\s*(?:[/,–-]|\band\b)\s*)*\d+(?:\.\d+)?)\s*(TB|GB)\b/gi
    )) {
      const factor = match[2].toUpperCase() === "TB" ? 1024 : 1;
      for (const n of match[1].match(/\d+(?:\.\d+)?/g) || [])
        values.push(Number(n) * factor);
    }
    return values.filter(n => Number.isFinite(n) && n > 0);
  }
  const capacityText = (n: number) =>
    n >= 1024 && n % 1024 === 0 ? n / 1024 + " TB" : n + " GB";
  function compactSpec(key: string, raw: unknown) {
    const text = String(raw || "").trim();
    if (key === "ram" || key === "storage") {
      const values = capacityValues(text).filter(
        n => key !== "ram" || n <= 128
      );
      if (values.length) {
        const lo = Math.min(...values),
          hi = Math.max(...values);
        if (lo === hi) return capacityText(hi);
        if (hi < 1024) return lo + "–" + hi + " GB";
        if (lo >= 1024 && lo % 1024 === 0 && hi % 1024 === 0)
          return lo / 1024 + "–" + hi / 1024 + " TB";
        return capacityText(lo) + "–" + capacityText(hi);
      }
    }
    return text
      .replace(/\s*[·;]\s*published options\b/gi, "")
      .replace(/\s*\(storage-dependent\)/gi, "")
      .replace(
        /^(?:Apple\s+)?video playback estimate:\s*/i,
        "Video playback: "
      );
  }
  // ONOCRA_GL_BIBLE_V1 — Central Cross-Brand Technology Reference Register (v1.0, 16 Dec 2026)
  // Authoritative cross-brand frontier anchors across Apple, Samsung, Google, Xiaomi, Motorola & Nothing.
  // Descriptive reading layer only; does not alter GL weights, VM logic, or verdict gates.
  // Helper to render the Technology Advancement column from glBibleRegister
  function renderBibleAdvancement(
    contextCell: HTMLElement,
    fieldKey: string,
    lang: Locale,
    make: Maker
  ) {
    const register: Partial<Record<string, BibleEntry>> = glBibleRegister;
    const entry = register[fieldKey];
    if (!entry || !entry[lang]?.length) {
      contextCell.append(
        make(
          "small",
          "pg-cts-unavailable",
          lang === "de"
            ? "Keine GL-Referenz für diesen Parameter"
            : "No GL reference for this parameter"
        )
      );
      return;
    }
    const badge = make("span", "pg-cts-bible-id", entry.id + " · GL v1.0");
    contextCell.append(badge);
    for (const item of entry[lang]) {
      const highlight = make(
        "div",
        "pg-cts-latest" + (item.context ? " pg-cts-context-ref" : "")
      );
      highlight.append(make("strong", "pg-cts-value", item.capability));
      highlight.append(make("small", "pg-cts-status", item.model));
      contextCell.append(highlight);
    }
  }

  const ctsUI = {
    en: {
      source: "Source ↗",
      local: "Local source description",
      sourceMarket: "Manufacturer reference · check regional applicability",
      price: "Published price-configuration reference",
      research: "Research reference · not publication-validated",
      savedManufacturer:
        "Saved manufacturer reference · local applicability unconfirmed",
      savedSecondary:
        "Saved secondary reference · local applicability unconfirmed",
      lab: "Independent test observation · test unit only",
      labResearch:
        "Independent research candidate · test unit only · not approved",
      scope: "Source scope",
      limit: "Limitation",
      more: "Further research references retained in database",
      manufacturer: "Manufacturer / further specifications ↗",
      intro:
        "Specifications summarise documented configurations; variants can differ by market. Supplementary test/research evidence is separate. Check sources below.",
      heading: "Specifications & Technology Advancement",
      introduction:
        "Discover what this model offers and compare it with documented current technology references.",
      specification: "Parameter",
      thisModel: "This Model",
      advancement: "Technology Advancement",
      practical: "ONOCRA Caring Guidance",
      supplementary: "Show supplementary test and research details",
      noReference: "No eligible reference",
      policyTitle: "Our Specifications Policy",
      latestNote:
        "Advancement shows documented cross-brand technology references from the ONOCRA Phones GL Reference Register (v1.0 · 16 Dec 2026) across Apple, Samsung, Google, Xiaomi, Motorola and Nothing. Wider Xiaomi-family POCO items are labelled as technology context. Manufacturer playback claims are not comparable lab tests. Each row is a documented reference, not a verdict.",
      policyLink: "Read our Specifications Policy",
      noEvidence:
        "No source-linked specifications are available for this market.",
    },
    de: {
      source: "Quelle ↗",
      local: "Beschreibung aus lokaler Quelle",
      sourceMarket: "Herstellerreferenz · regionale Gültigkeit prüfen",
      price: "Veröffentlichte Preiskonfiguration",
      research: "Recherchereferenz · nicht zur Veröffentlichung validiert",
      savedManufacturer:
        "Gespeicherte Herstellerreferenz · regionale Gültigkeit unbestätigt",
      savedSecondary:
        "Gespeicherte Sekundärreferenz · regionale Gültigkeit unbestätigt",
      lab: "Unabhängiger Testwert · nur Testgerät",
      labResearch:
        "Unabhängiger Recherchekandidat · nur Testgerät · nicht freigegeben",
      scope: "Quellenbereich",
      limit: "Einschränkung",
      more: "Weitere Recherchereferenzen in der Datenbank",
      manufacturer: "Hersteller / weitere technische Daten ↗",
      intro:
        "Technische Daten fassen dokumentierte Konfigurationen zusammen; regionale Varianten können abweichen. Test- und Recherchenachweise sind getrennt. Quellen siehe unten.",
      heading: "Technische Daten & technologische Entwicklung",
      introduction:
        "Entdecken Sie die Ausstattung dieses Modells und vergleichen Sie sie mit dokumentierten aktuellen Technologiereferenzen.",
      specification: "Parameter",
      thisModel: "Dieses Modell",
      advancement: "Technologischer Fortschritt",
      practical: "ONOCRA Fürsorge-Ratgeber",
      supplementary: "Zusätzliche Test- und Recherchedetails anzeigen",
      noReference: "Keine geeignete Referenz",
      policyTitle: "Unsere Richtlinie für technische Daten",
      latestNote:
        "Der technologische Fortschritt zeigt dokumentierte markenübergreifende Technologiereferenzen aus dem ONOCRA Phones GL-Referenzregister (v1.0 · 16. Dez. 2026) für Apple, Samsung, Google, Xiaomi, Motorola und Nothing. Erweiterte POCO-Referenzen sind als Technologiekontext gekennzeichnet. Herstellerangaben zur Videowiedergabe sind keine vergleichbaren Labortests. Jede Zeile ist eine dokumentierte Referenz, kein Urteil.",
      policyLink: "Unsere Richtlinie für technische Daten lesen",
      noEvidence:
        "Für diesen Markt liegen keine technischen Daten mit Quellenbeleg vor.",
    },
  };
  function renderSpec(card: Card | null) {
    if (!card) return;
    const box = card.querySelector<HTMLDetailsElement>("[data-spec-box]"),
      list = box?.querySelector<HTMLElement>("[data-spec-list]");
    const lang = root.lang === "de" ? "de" : "en",
      token = region.value + ":" + lang;
    if (!box?.open || !list || box.dataset.renderedMarket === token) return;
    const ui = ctsUI[lang],
      payload = jsonData(card, "ctsReading", ctsCache)[region.value];
    if (!payload) return;
    const make = (tag: string, cls: string, value?: string | null) => {
      const el = document.createElement(tag);
      el.className = cls || "";
      if (value !== undefined) el.textContent = value;
      return el;
    };
    const link = (url: string, label: string) => {
      const a = make("a", "pg-cts-source", label) as HTMLAnchorElement;
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      return a;
    };
    const present = (f: CTSField) =>
      !!f.primary || f.references.length > 0 || f.measurements.length > 0;
    const hadSections = !!list.querySelector("details[data-cts-section]");
    const previousOpen = new Set(
      Array.from(
        list.querySelectorAll<HTMLDetailsElement>("details[open]")
      ).map(detail => detail.dataset.ctsSection)
    );
    const modelHead = make("div", "pg-cts-model-head");
    const photo = card.querySelector<HTMLImageElement>(
      "[data-gallery-photo]:not([hidden])"
    );
    const description = make("div", "pg-cts-model-description");
    description.append(
      make("h3", "pg-cts-heading", card.dataset.name),
      make(
        "small",
        "",
        card.dataset.brand + " · " + card.dataset.year + " · " + region.value
      ),
      make(
        "small",
        "",
        card.dataset.track === "new"
          ? lang === "de"
            ? "Neu"
            : "New"
          : lang === "de"
            ? "Generalüberholt"
            : "Refurbished"
      )
    );
    modelHead.append(description);
    if (photo) {
      const image = make("img", "pg-cts-model-image") as HTMLImageElement;
      image.src =
        photo.currentSrc || photo.getAttribute("data-src") || photo.src;
      image.alt = card.dataset.name;
      image.addEventListener("error", () => (image.hidden = true), {
        once: true,
      });
      modelHead.append(image);
      description.append(
        make(
          "small",
          "pg-cts-image-disclosure",
          lang === "de"
            ? "ONOCRA Illustration · Kein offizielles Produktfoto"
            : "ONOCRA illustrative replica · Not an official product photograph"
        )
      );
    }
    const nav = make("nav", "pg-cts-nav");
    nav.setAttribute("aria-label", ui.heading);
    const showSupplementarySpecs = false;
    const toggleLabel = make("label", "pg-cts-toggle");
    const toggle = make("input", "") as HTMLInputElement;
    toggle.type = "checkbox";
    toggle.checked =
      showSupplementarySpecs &&
      (list.querySelector<HTMLInputElement>(".pg-cts-toggle input")?.checked ||
        false);
    list.classList.toggle("pg-show-supplement", toggle.checked);
    toggle.addEventListener("change", () => {
      if (!showSupplementarySpecs) toggle.checked = false;
      list.classList.toggle("pg-show-supplement", toggle.checked);
      for (const section of list.querySelectorAll<HTMLElement>(
        ".pg-cts-section"
      )) {
        section.hidden =
          !toggle.checked &&
          !section.querySelector(".pg-cts-field:not(.pg-cts-supplement)");
      }
      for (const button of nav.querySelectorAll("button")) {
        button.hidden =
          list.querySelector<HTMLElement>(
            '[data-cts-section="' + button.dataset.section + '"]'
          )?.hidden === true;
      }
      if (!nav.querySelector('button[aria-pressed="true"]:not([hidden])')) {
        const available = nav.querySelector<HTMLButtonElement>(
          "button:not([hidden])"
        );
        if (available) markActive(available.dataset.section);
      }
    });
    toggleLabel.append(toggle, document.createTextNode(ui.supplementary));
    const fixed = make("div", "pg-cts-fixed");
    fixed.append(modelHead);
    if (showSupplementarySpecs) fixed.append(toggleLabel);
    fixed.append(nav);
    const blocks = [fixed];
    const sourceList = new Map<string, string>();
    function rememberSource(e: { source?: string }, name: string) {
      if (e?.source && !sourceList.has(e.source))
        sourceList.set(e.source, name);
    }
    function markActive(index: number | string | undefined) {
      for (const button of nav.querySelectorAll("button"))
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.section === String(index))
        );
    }
    const meanings: Partial<Record<string, string[][]>> = {
      chipset: [
        [
          "Responsive calls and apps",
          "Smooth learning apps",
          "Everyday multitasking",
        ],
        [
          "Flüssige Anrufe und Apps",
          "Flüssige Lern-Apps",
          "Alltags-Multitasking",
        ],
      ],
      ram: [
        ["Stable app switching", "Learning and games", "Multiple apps open"],
        ["Stabiler App-Wechsel", "Lernen und Spiele", "Mehrere Apps offen"],
      ],
      storage: [
        [
          "Keep photos and contacts",
          "Room for learning media",
          "Family photos and backups",
        ],
        [
          "Fotos und Kontakte speichern",
          "Platz für Lernmedien",
          "Familienfotos und Backups",
        ],
      ],
      cameras: [
        [
          "Clear family memories",
          "Creative learning",
          "Family photos and video",
        ],
        [
          "Klare Familienerinnerungen",
          "Kreatives Lernen",
          "Familienfotos und Videos",
        ],
      ],
      zoom: [
        ["Capture distant details", "Explore nature", "Events and travel"],
        [
          "Entfernte Details erfassen",
          "Natur erkunden",
          "Veranstaltungen und Reisen",
        ],
      ],
      videoCapability: [
        ["Record family moments", "Creative projects", "Home videos"],
        ["Familienmomente aufnehmen", "Kreative Projekte", "Heimvideos"],
      ],
      battery: [
        [
          "Reliable contact on outings",
          "School-day use",
          "Less frequent charging",
        ],
        ["Erreichbarkeit unterwegs", "Nutzung am Schultag", "Seltener laden"],
      ],
      charging: [
        [
          "Simple charging routine",
          "Safe compatible charger",
          "Shared charger convenience",
        ],
        ["Einfache Laderoutine", "Passendes Ladegerät", "Gemeinsames Laden"],
      ],
      display: [
        [
          "Readable text and icons",
          "Clear learning content",
          "Comfortable viewing",
        ],
        [
          "Lesbare Schrift und Symbole",
          "Klare Lerninhalte",
          "Angenehmes Betrachten",
        ],
      ],
      refresh: [
        [
          "Smoother scrolling",
          "Smooth games and lessons",
          "Comfortable navigation",
        ],
        [
          "Flüssiger scrollen",
          "Flüssige Spiele und Lektionen",
          "Angenehme Bedienung",
        ],
      ],
      brightness: [
        ["Read outdoors", "Visibility during travel", "Outdoor use"],
        ["Draußen lesen", "Sichtbarkeit unterwegs", "Nutzung im Freien"],
      ],
      software: [
        ["Familiar controls", "Compatible learning apps", "App compatibility"],
        ["Vertraute Bedienung", "Kompatible Lern-Apps", "App-Kompatibilität"],
      ],
      support: [
        [
          "Security over time",
          "Safer long-term use",
          "Longer useful device life",
        ],
        [
          "Langfristige Sicherheit",
          "Sicherere Langzeitnutzung",
          "Längere Nutzungsdauer",
        ],
      ],
      security: [
        [
          "Simple secure unlocking",
          "Privacy and parental settings",
          "Protect family accounts",
        ],
        [
          "Einfach sicher entsperren",
          "Privatsphäre und Elternkontrolle",
          "Familienkonten schützen",
        ],
      ],
      dimensions: [
        ["Comfortable grip", "Manageable size", "Pocket and travel fit"],
        ["Bequemer Griff", "Handliche Größe", "Taschen- und Reisekomfort"],
      ],
      ipRating: [
        [
          "Protection from spills",
          "Everyday durability",
          "Check rated conditions",
        ],
        [
          "Schutz vor Spritzern",
          "Robustheit im Alltag",
          "Schutzklasse beachten",
        ],
      ],
      connectivity: [
        [
          "Connect accessories",
          "Learning and sharing",
          "Home network compatibility",
        ],
        ["Zubehör verbinden", "Lernen und Teilen", "Heimnetz-Kompatibilität"],
      ],
      sim: [
        ["Stay reachable", "Family contact plan", "Flexible travel SIM"],
        ["Erreichbar bleiben", "Familien-Kontakttarif", "Flexible Reise-SIM"],
      ],
      network: [
        [
          "Reliable calls where covered",
          "Family contact on the move",
          "Check local coverage",
        ],
        [
          "Anrufe bei Netzabdeckung",
          "Familienkontakt unterwegs",
          "Lokale Abdeckung prüfen",
        ],
      ],
    };
    const guidanceFallback: Partial<Record<string, string>> = {
      cpuTest: "chipset",
      gpuTest: "chipset",
      sustained: "chipset",
      cameraTest: "cameras",
      videoTest: "videoCapability",
      enduranceTest: "battery",
      fullChargeTest: "charging",
    };
    let hasFacts = false;
    function showEvidence(
      parent: HTMLElement,
      e: Evidence,
      key: string,
      label: string
    ) {
      const item = make("div", "pg-cts-evidence");
      const supplementary = ["research", "lab"].includes(e.status);
      if (e.status === "submitted-ram-reference") {
        item.append(
          make(
            "small",
            "pg-cts-status",
            lang === "de"
              ? "Eingereichte Drittanbieter-Referenz; nicht unabhängig geprüft"
              : "Submitted third-party reference; not independently checked"
          )
        );
        item.append(make("small", "pg-cts-limit", e.scope));
      }
      if (supplementary) item.classList.add("pg-cts-supplement");
      item.append(make("span", "pg-cts-value", compactSpec(key, e.value)));
      if (supplementary) {
        item.append(
          make(
            "small",
            "pg-cts-status",
            e.db03Recovered || e.db03bRecovered || e.db03cRecovered
              ? e.db03Kind === "manufacturer"
                ? ui.savedManufacturer
                : ui.savedSecondary
              : e.status === "research"
                ? ui.research
                : e.recoveredB6703
                  ? ui.labResearch
                  : ui.lab
          )
        );
        if (e.db03Recovered || e.db03bRecovered || e.db03cRecovered) {
          if (e.db03Recovered) item.dataset.db03Recovered = "";
          if (e.db03bRecovered) item.dataset.db03bRecovered = "";
          if (e.db03cRecovered) item.dataset.db03cRecovered = "";
          item.append(
            make(
              "small",
              "pg-cts-limit",
              ui.scope +
                ": " +
                e.scope +
                (e.db03CheckedOn ? " · " + e.db03CheckedOn : "")
            )
          );
        }
        if (e.limit) item.append(make("small", "pg-cts-limit", e.limit));
      }
      rememberSource(e, label);
      parent.append(item);
    }
    for (const [index, section] of payload.sections.entries()) {
      const groups = section.groups.filter(group => group.fields.some(present));
      if (!groups.length) continue;
      const sectionEl = make("details", "pg-cts-section") as HTMLDetailsElement;
      sectionEl.dataset.ctsSection = String(index);
      sectionEl.open = hadSections ? previousOpen.has(String(index)) : true;
      const summary = make("summary", "pg-cts-section-title", section[lang]);
      summary.addEventListener("click", () => markActive(index));
      const jump = make("button", "", section[lang]) as HTMLButtonElement;
      jump.type = "button";
      jump.dataset.section = String(index);
      jump.setAttribute("aria-pressed", "false");

      jump.addEventListener("click", () => {
        sectionEl.open = true;
        markActive(index);
        const scroller = list.closest(".pg-reader-body");
        if (scroller)
          scroller.scrollTop +=
            sectionEl.getBoundingClientRect().top -
            fixed.getBoundingClientRect().bottom -
            6;
        else sectionEl.scrollIntoView({ block: "start" });
      });
      nav.append(jump);
      const table = make("table", "pg-cts-table");
      table.setAttribute("aria-label", section[lang]);
      const header = make("thead", "");
      const headerRow = make("tr", "");
      for (const label of ["", ui.thisModel, ui.advancement, ui.practical]) {
        const th = make("th", "", label) as HTMLTableCellElement;
        th.scope = "col";
        if (!label) th.setAttribute("aria-label", ui.specification);
        headerRow.append(th);
      }
      header.append(headerRow);
      table.append(header);
      for (const group of groups) {
        const body = make("tbody", "pg-cts-group");
        body.dataset.ctsGroup = group.id;
        for (const f of group.fields.filter(present)) {
          hasFacts = true;
          const row = make("tr", "pg-cts-field");
          row.dataset.b67Field = f.key;
          if (
            !f.primary &&
            !f.references.some(ref => ref.status === "submitted-ram-reference")
          )
            row.classList.add("pg-cts-supplement");
          const th = make("th", "", f[lang]) as HTMLTableCellElement;
          th.scope = "row";
          const value = make("td", "pg-cts-model");
          value.dataset.columnLabel = ui.thisModel;
          if (f.primary) showEvidence(value, f.primary, f.key, f[lang]);
          for (const ref of f.references)
            showEvidence(value, ref, f.key, f[lang]);
          for (const lab of f.measurements)
            showEvidence(value, lab, f.key, f[lang]);
          const context = make("td", "pg-cts-advancement");
          context.dataset.columnLabel = ui.advancement;
          renderBibleAdvancement(context, f.key, lang, make);
          const significance = make("td", "pg-cts-practical");
          const guidance =
            meanings[f.key] || meanings[guidanceFallback[f.key] || ""];
          if (guidance) {
            const bullets = make("ul", "pg-cts-care");
            const labels =
              lang === "de"
                ? ["Senioren", "Kinder", "Haushalt"]
                : ["Seniors", "Children", "Household"];
            guidance[lang === "de" ? 1 : 0].forEach((point, i) => {
              const li = make("li", "");
              li.append(
                make("strong", "", labels[i] + ": "),
                document.createTextNode(point)
              );
              bullets.append(li);
            });
            significance.append(bullets);
          }
          significance.dataset.columnLabel = ui.practical;
          row.append(th, value, context, significance);
          body.append(row);
        }
        table.append(body);
      }
      sectionEl.append(summary, table);
      blocks.push(sectionEl);
    }
    if (!hasFacts) blocks.push(make("p", "pg-cts-intro", ui.noEvidence));
    if (payload.source)
      rememberSource({ source: payload.source }, ui.manufacturer);
    if (sourceList.size) {
      const evidence = make("details", "pg-cts-sources");
      evidence.append(
        make(
          "summary",
          "",
          lang === "de" ? "Quellen und Nachweise" : "Sources and evidence"
        )
      );
      const links = make("ul", "");
      for (const [url, name] of sourceList) {
        const li = make("li", "");
        li.append(link(url, name + " ↗"));
        links.append(li);
      }
      evidence.append(links);
      blocks.push(evidence);
    }
    const policy = make("section", "pg-cts-policy");
    const policyLink = make(
      "a",
      "pg-cts-source",
      ui.policyLink
    ) as HTMLAnchorElement;
    policyLink.href = "#gallery-specifications-policy";
    policy.append(
      make("h3", "", ui.policyTitle),
      make("p", "", ui.latestNote),
      make("p", "", ui.intro),
      policyLink
    );
    blocks.push(policy);
    list.replaceChildren(...blocks);
    if (
      showSupplementarySpecs &&
      !list.querySelector(".pg-cts-field:not(.pg-cts-supplement)") &&
      hasFacts
    )
      toggle.checked = true;
    toggle.dispatchEvent(new Event("change"));
    const first = nav.querySelector<HTMLButtonElement>("button:not([hidden])");
    if (first) markActive(first.dataset.section);
    box.dataset.renderedMarket = token;
  }
  function prices() {
    all("[data-market]").forEach(
      panel => (panel.hidden = panel.dataset.market !== region.value)
    );
    cards.forEach(card => {
      renderSpec(card);
      const market = region.value;
      const select = card.querySelector<HTMLSelectElement>(
        '[data-storage-market="' + market + '"]'
      );
      const storageMin = Number(fields.storage.value) || 0,
        priceMax = Number(fields.price.value) || Infinity;
      const currentSelection = select?.value || "";
      if (select && (storageMin || Number.isFinite(priceMax))) {
        const eligible = eligiblePriceRows(card)
          .filter(
            r =>
              Number(r.dataset.storageGb) >= storageMin &&
              Number(r.dataset.amount) <= priceMax
          )
          .sort((a, b) => Number(a.dataset.amount) - Number(b.dataset.amount));
        if (
          eligible.length &&
          !eligible.some(r => r.dataset.storageGb === currentSelection)
        )
          select.value = eligible[0].dataset.storageGb || "";
        else if (Number(currentSelection) < storageMin) {
          const suitable = Array.from(select.options).find(
            o => Number(o.value) >= storageMin
          );
          if (suitable) select.value = suitable.value;
        }
      }
      const storage = select?.value || "";
      // Start at Step 1 with the card identity and the currently displayed configuration.
      // Prices and specifications are re-read from the shared evidence sources in Step 4/5.
      const comparison =
        card.querySelector<HTMLAnchorElement>("a[data-compare]");
      if (comparison) {
        const url = new URL(comparison.href, location.href);
        url.searchParams.set("region", market);
        url.searchParams.set("priceCondition", browsingTrack(card));
        if (/^\d{1,5}$/.test(storage) && Number(storage) > 0)
          url.searchParams.set("storageGB", storage);
        else url.searchParams.delete("storageGB");
        comparison.href = url.pathname + url.search;
      }
      const box = card.querySelector(
        '.pg-market-price[data-market="' + market + '"] [data-price-box]'
      );
      if (box) {
        const rows = all("[data-price-row]", box);
        // Only show the selected storage's current reference; never substitute a different capacity.
        rows.forEach(
          row =>
            (row.hidden =
              !correctTrack(card) ||
              (row.dataset.observed || "") > safeDay() ||
              row.dataset.storageGb !== storage)
        );
        const current = rows.find(row => !row.hidden);
        const status = "Price not verified";
        const fallback = box.closest<HTMLElement>("[data-market]")?.dataset;
        if (!fallback) return;
        const regionLabel = card.querySelector("[data-card-region]");
        if (regionLabel)
          regionLabel.textContent =
            region.selectedOptions[0]?.textContent?.trim() || market;
        const condition = card.querySelector(
          ".pg-condition [data-regional-condition]"
        );
        if (condition)
          condition.textContent =
            fallback.regionalCondition || "Pending Verification";
        const regionalEvidence = card.querySelector<HTMLElement>(
          "[data-regional-evidence]"
        );
        if (regionalEvidence) {
          regionalEvidence.hidden = !fallback.gc07Condition;
          regionalEvidence.textContent = fallback.gc07Condition
            ? fallback.gc07Condition + " · " + fallback.gc07Range
            : "";
        }
        // Explicit condition-tagged indicative evidence is display-only.
        // It must not unlock configuration prices, VM or purchase links.
        const reviewedEstimate =
          [
            "Apple",
            "Samsung",
            "Google",
            "Motorola",
            "Xiaomi",
            "Nothing",
          ].includes(card.dataset.brand) &&
          ((fallback.gc07Condition === "Refurbished" &&
            browsingTrack(card) === "refurbished") ||
            (fallback.gc07Condition === "New stock reference" &&
              browsingTrack(card) === "new"));
        const estimate =
          !current &&
          (correctTrack(card) || reviewedEstimate) &&
          fallback.gc07Cash;
        required("[data-price-summary]", box).textContent = current
          ? current.dataset.summary || ""
          : status;
        const display = required("[data-price-display]", card),
          label = required("[data-price-label]", card);
        const mean = element(
          "strong",
          "pg-price-mean",
          current ? current.dataset.cash : estimate || status
        );
        mean.dataset.priceMean = "";
        display.replaceChildren();
        display.append(mean);
        if (current) {
          const info = element(
            "span",
            "pg-price-label",
            current.dataset.referenceKind === "gallery-archived"
              ? "Dated estimate"
              : "Indicative Price"
          );
          const icon = element("span", "pg-price-info", " ⓘ");
          icon.setAttribute("aria-hidden", "true");
          info.append(icon);
          display.append(info);
        }
        if (estimate) {
          display.append(
            element(
              "span",
              "pg-price-label",
              fallback.gc07Condition
                ? "Model estimate · " + fallback.gc07Condition
                : "Model estimate"
            )
          );
        }
        const priceHelp = current
          ? "Indicative range: " +
            current.dataset.range +
            " · Midpoint used for guidance; not a live offer. Open for evidence." +
            (current.dataset.referenceKind === "overseas-converted"
              ? " · Converted overseas reference"
              : current.dataset.referenceKind === "gallery-archived"
                ? " · Archived seller estimate; not rechecked"
                : "")
          : estimate
            ? "Model-level indicative range: " +
              fallback.gc07Range +
              " · Dated register; storage and condition not confirmed. Not a live offer."
            : "View price evidence in specifications";
        display.title = priceHelp;
        display.setAttribute(
          "aria-label",
          (current ? current.dataset.cash + " · " : "") + priceHelp
        );
        label.textContent = "";
        label.hidden = true;
        required("[data-price-kind]", box).textContent = current
          ? current.dataset.kind || ""
          : "Check source";
        const empty = required("[data-price-empty]", box);
        empty.hidden = !!current;
        empty.textContent =
          "No qualifying reference for this storage and market.";
      }
    });
  }
  // Browsing placement is independent of the existing comparison track.
  const browsingTrack = (card: Card): string => {
    const market = card.querySelector<HTMLElement>(
      '.pg-market-price[data-market="' + region.value + '"]'
    );
    const condition = market?.dataset.regionalCondition || "";
    if (condition.startsWith("Refurbished")) return "refurbished";
    if (condition.startsWith("New")) return "new";
    return card.dataset.track;
  };
  function render() {
    cards.forEach(card => {
      const destination = shelves.find(
        shelf =>
          shelf.dataset.track === browsingTrack(card) &&
          shelf.closest<HTMLElement>("[data-brand-section]")?.dataset
            .brandSection === card.dataset.brand
      );
      const grid = destination?.querySelector(".pg-grid");
      if (grid && card.parentElement !== grid) grid.append(card);
    });
    const words = search.value
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    all("[data-brand-section]").forEach(
      section =>
        (section.hidden =
          !!brand.value && section.dataset.brandSection !== brand.value)
    );
    let totalMatches = 0;
    shelves.forEach(shelf => {
      const parentHidden =
        !!brand.value &&
        shelf.closest<HTMLElement>("[data-brand-section]")?.dataset
          .brandSection !== brand.value;
      const localTrack =
        shelf
          .closest<HTMLElement>("[data-brand-section]")
          ?.querySelector<HTMLSelectElement>("[data-brand-condition]")?.value ||
        "";
      const selectedTrack = track.value || localTrack;
      shelf.hidden = !!selectedTrack && selectedTrack !== shelf.dataset.track;
      let matches = 0,
        shown = 0;
      cardList(shelf).forEach(card => {
        const ok =
          matchesPhoneSearch(card.dataset.match || "", words.join(" ")) &&
          matchesFilters(card);
        if (ok) matches++;
        const visible = ok && matches <= visibleLimit(shelf);
        card.hidden = !visible;
        if (visible && !shelf.hidden && !parentHidden) {
          shown++;
          loadPhoto(card);
        }
      });
      if (!shelf.hidden && !parentHidden) totalMatches += matches;
      required("[data-shelf-count]", shelf).textContent =
        "Showing " +
        (shelf.hidden || parentHidden ? 0 : shown) +
        " of " +
        matches;
      required("[data-more]", shelf).hidden = matches <= visibleLimit(shelf);
      required("[data-shelf-empty]", shelf).hidden = matches !== 0;
    });
    prices();
    const count = cards.filter(
      c =>
        !c.hidden &&
        !c.closest<HTMLElement>("[data-shelf]")?.hidden &&
        !c.closest<HTMLElement>("[data-brand-section]")?.hidden
    ).length;
    const pending = all("[data-pending-brand]").find(
      panel => panel.dataset.pendingBrand === brand.value
    );
    all("[data-pending-brand]").forEach(panel => {
      panel.hidden = panel !== pending;
      const link = panel.querySelector<HTMLAnchorElement>(
        "[data-pending-site]"
      );
      const href = link?.dataset[region.value.toLowerCase()];
      if (link && href) link.href = href;
    });
    required("[data-filter-status]").textContent = pending
      ? "Catalogue coming soon"
      : "Showing " + count + " of " + totalMatches;
    const summary = $("[data-active-filters]");
    const labels = [
      brand.value || brand.selectedOptions[0]?.textContent,
      region.selectedOptions[0]?.textContent,
      track.selectedOptions[0]?.textContent,
      ...selectedYears(),
      ...Object.values(fields)
        .filter(field => field.value)
        .map(
          field =>
            field.closest("label")?.querySelector("span")?.textContent +
            ": " +
            field.selectedOptions[0]?.textContent
        ),
      search.value.trim(),
      ...selects("[data-brand-condition]")
        .filter(
          field =>
            field.value &&
            !field.closest<HTMLElement>("[data-brand-section]")?.hidden
        )
        .map(
          field =>
            field.closest<HTMLElement>("[data-brand-section]")?.dataset
              .brandSection +
            ": " +
            field.selectedOptions[0]?.textContent
        ),
    ].filter(Boolean);
    if (summary)
      summary.textContent =
        labels.join(" · ") + " · " + count + "/" + totalMatches;
    details("[data-seller-menu][open]").forEach(menu =>
      renderSellerMenu(closestCard(menu), menu)
    );
    try {
      const u = new URL(location.href);
      [
        ["region", region.value === "US" ? "" : region.value],
        ["brand", brand.value],
        ["condition", track.value],
        ["q", search.value.trim()],
      ].forEach(([k, v]) =>
        v ? u.searchParams.set(k, v) : u.searchParams.delete(k)
      );
      if (u.href !== location.href)
        history.replaceState(history.state, "", u.href);
    } catch {}
  }
  const reset = () => {
    shelves.forEach(s => limits.set(s, 1));
    render();
  };
  const recorded = new Set<string>();
  let popularityActive = false;
  function modelInterest(kind: string, card: Card | null) {
    if (!card || !["view", "search"].includes(kind) || !card.dataset.model)
      return;
    if (
      !popularityActive ||
      (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl === true ||
      navigator.doNotTrack === "1"
    )
      return;
    const key = region.value + "|" + card.dataset.model;
    if (recorded.has(key)) return;
    recorded.add(key);
    window.dispatchEvent(
      new CustomEvent("onocra:phone-interest", {
        detail: {
          surface: "phones-gallery",
          kind,
          modelId: card.dataset.model,
          selectedMarket: region.value,
        },
      })
    );
    // No persistent visitor identifier, IP address, cookies or raw search text is saved.
    if (!globalThis.crypto?.randomUUID) return;
    const eventId = crypto.randomUUID();
    fetch("/api/phone-popularity", {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId,
        kind: "hit",
        market: region.value,
        modelIds: [card.dataset.model],
      }),
    })
      .then(r => {
        if (r.ok && root.isConnected) queuePopularityRefresh();
      })
      .catch(() => {});
  }
  const normalizeName = (value: string) =>
    value.trim().toLowerCase().replace(/\s+/g, " ");
  function registerExactSearch() {
    const query = normalizeName(search.value);
    if (!query) return;
    const found = cards.filter(
      c =>
        query === normalizeName(c.dataset.name) ||
        query === normalizeName(c.dataset.brand + " " + c.dataset.name)
    );
    if (found.length === 1) modelInterest("search", found[0]);
  }
  search.addEventListener("change", registerExactSearch);
  search.addEventListener("keydown", e => {
    if (e.key === "Enter") registerExactSearch();
  });
  const buyDialog = required("[data-buy-dialog]") as HTMLDialogElement,
    mediaDialog = required("[data-media-dialog]") as HTMLDialogElement;
  const buyMarket = required("[data-buy-market]") as HTMLSelectElement,
    buySeller = required("[data-buy-seller]") as HTMLSelectElement,
    buyRam = required("[data-buy-ram]") as HTMLSelectElement,
    buyStorage = required("[data-buy-storage]") as HTMLSelectElement,
    buyBudget = required("[data-buy-budget]") as HTMLSelectElement,
    buyMin = required("[data-buy-min]") as HTMLSelectElement;
  const buyResults = required("[data-buy-results]"),
    buyStatus = required("[data-buy-status]"),
    buyNote = required("[data-buy-config-note]");
  const currency: Record<string, string> = { US: "USD", UK: "GBP", DE: "EUR" };
  let buyCard: Card | null = null;
  let buyData: Regional<Buyer> = {};
  let mediaTrigger: HTMLElement | null = null;
  let buyTrigger: HTMLElement | null = null;
  const storageText = (n: number) =>
    n >= 1024 && n % 1024 === 0 ? n / 1024 + " TB" : n + " GB";
  const money = (amount: number, c: string) =>
    new Intl.NumberFormat("en", { style: "currency", currency: c }).format(
      amount
    );
  const isFresh = (offer: Offer) =>
    offer.checkedOn <= safeDay() && safeDay() <= offer.validThrough;
  function element(tag: string, cls?: string, text?: string | null) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function exactOptions<T extends string | number>(
    select: HTMLSelectElement,
    placeholder: string,
    values: T[],
    label: (value: T) => string,
    desired = ""
  ) {
    select.replaceChildren(
      new Option(placeholder, ""),
      ...values.map(n => new Option(label(n), String(n)))
    );
    select.value = values.map(String).includes(String(desired))
      ? String(desired)
      : "";
  }
  function chooseMarket(initial = false) {
    const card = buyCard;
    if (!card) return;
    const m: Buyer = buyData[buyMarket.value] || {
      storage: [],
      ram: [],
      offers: [],
      vendors: [],
    };
    const fromCard = initial
      ? card.querySelector<HTMLSelectElement>(
          '[data-storage-market="' + buyMarket.value + '"]'
        )?.value || ""
      : "";
    exactOptions(
      buyRam,
      m.ram.length ? "Any documented option" : "RAM not recorded",
      m.ram,
      n => n + " GB"
    );
    buyRam.disabled = !m.ram.length;
    exactOptions(
      buyStorage,
      m.storage.length ? "Choose storage" : "Storage not recorded",
      m.storage,
      storageText,
      fromCard
    );
    buyStorage.disabled = !m.storage.length;
    const sellers = [
      ...new Set([
        ...(m.vendors || []).map(v => v.seller),
        ...m.offers.filter(o => isFresh(o)).map(o => o.seller),
      ]),
    ].sort((a, b) => a.localeCompare(b));
    exactOptions(
      buySeller,
      sellers.length
        ? "All selected sellers"
        : "No selected seller for this market",
      sellers,
      n => n
    );
    buySeller.disabled = !sellers.length;
    const liveLocal = m.offers.filter(
      o => isFresh(o) && o.kind === "local-single-source"
    );
    const highest = Math.max(0, ...liveLocal.map(o => o.amount || 0));
    const caps = [
      100, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000, 4000,
    ];
    if (highest > 4000) caps.push(Math.ceil(highest / 500) * 500);
    exactOptions(
      buyBudget,
      "Any qualifying price",
      caps,
      n => "Up to " + money(n, currency[buyMarket.value])
    );
    exactOptions(
      buyMin,
      "No minimum",
      caps,
      n => "From " + money(n, currency[buyMarket.value])
    );
    all("[data-buy-price-field]").forEach(
      field => (field.hidden = card.dataset.track !== "refurbished")
    );
    buyBudget.disabled = buyMin.disabled = card.dataset.track !== "refurbished";
    showOffers();
  }
  function showOffers() {
    const card = buyCard;
    if (!card) return;
    buyResults.replaceChildren();
    const m: Buyer = buyData[buyMarket.value] || {
      storage: [],
      ram: [],
      offers: [],
      vendors: [],
    };
    const storage = Number(buyStorage.value),
      ram = Number(buyRam.value),
      max = buyBudget.value ? Number(buyBudget.value) : null,
      min = buyMin.value ? Number(buyMin.value) : null;
    const isRefurb = card.dataset.track === "refurbished",
      seller = buySeller.value;
    // Native market selection is independent of the gallery filter. Only exact
    // storage and current local links can appear; overseas refs never qualify.
    if (isRefurb && min !== null && max !== null && min > max) {
      buyStatus.textContent =
        "Choose a maximum price that is greater than or equal to the minimum.";
      return;
    }
    if (!correctTrack(card)) {
      buyStatus.textContent =
        "The model age classification has changed. Please refresh after the Gallery's next data update.";
      return;
    }
    const current = m.offers.filter(
      o =>
        isFresh(o) &&
        (!seller || o.seller === seller) &&
        o.storageGB === storage &&
        (!isRefurb || o.kind === "local-single-source") &&
        (!isRefurb ||
          max === null ||
          (typeof o.amount === "number" && o.amount <= max)) &&
        (!isRefurb ||
          min === null ||
          (typeof o.amount === "number" && o.amount >= min))
    );
    const exact = current.filter(
      o => !ram || (o.ramGB != null && o.ramGB === ram)
    );
    const unconfirmed = ram ? current.filter(o => o.ramGB == null) : [];
    buyNote.textContent = ram
      ? "Selected " +
        ram +
        " GB RAM. Listed model specifications may vary by configuration. Links whose exact RAM is not evidenced are identified separately."
      : "Select storage to find configuration-specific links. RAM, regional model, stock and checkout must be confirmed.";
    const addOffer = (o: Offer, uncertain: boolean) => {
      const box = element("article", "pg-buy-offer");
      box.append(element("strong", "", o.seller));
      if (typeof o.amount === "number")
        box.append(
          element(
            "strong",
            "",
            money(o.amount, o.currency) +
              " · " +
              storageText(o.storageGB) +
              (o.ramGB ? " / " + o.ramGB + " GB RAM" : "")
          ),
          element(
            "small",
            "pg-micro",
            o.kind === "manufacturer-new"
              ? "Dated manufacturer reference"
              : "Single local seller · indicative; not a market average"
          )
        );
      else
        box.append(
          element(
            "small",
            "pg-micro",
            storageText(o.storageGB) +
              " · seller's current offer must be checked at destination; not used as ONOCRA's VM price"
          )
        );
      if (o.grade)
        box.append(
          element(
            "small",
            "pg-micro",
            [o.grade, o.battery, o.warranty].filter(Boolean).join(" · ")
          )
        );
      if (uncertain)
        box.append(
          element(
            "small",
            "pg-micro",
            "Exact " +
              ram +
              " GB RAM is not independently verified for this link. Confirm before purchase."
          )
        );
      box.append(
        element(
          "small",
          "pg-micro",
          "Checked " + o.checkedOn + " · valid through " + o.validThrough
        )
      );
      if (o.relationship === "affiliate")
        box.append(
          element(
            "p",
            "pg-micro",
            "Affiliate link — ONOCRA may earn a commission. This does not alter our assessment."
          )
        );
      else box.append(element("small", "pg-micro", "Non-commission link."));
      const link = element(
        "a",
        "pg-action pg-buy-action",
        "Visit " + o.seller + " ↗"
      ) as HTMLAnchorElement;
      link.href = o.url;
      link.target = "_blank";
      link.rel =
        o.relationship === "affiliate"
          ? "sponsored noopener noreferrer"
          : "noopener noreferrer";
      link.dataset.offerExpiry = o.validThrough;
      link.dataset.offerChecked = o.checkedOn;
      box.append(link);
      buyResults.append(box);
    };
    if (!storage) {
      buyStatus.textContent =
        "Select a documented storage size to see matching references. You can still browse the selected platform below.";
    } else if (!exact.length && !unconfirmed.length) {
      buyStatus.textContent =
        "No current qualifying local offer matches the selected seller, configuration and price limits. You may browse the platform below if listed. This does not establish that the model is unavailable.";
    } else {
      buyStatus.textContent =
        exact.length +
        " matching seller " +
        (exact.length === 1 ? "option" : "options") +
        (unconfirmed.length
          ? " · " + unconfirmed.length + " link(s) need RAM confirmation"
          : "") +
        ".";
      exact.forEach(o => addOffer(o, false));
      if (unconfirmed.length) {
        buyResults.append(
          element(
            "strong",
            "pg-micro",
            "Other local links — exact RAM requires seller confirmation"
          )
        );
        unconfirmed.forEach(o => addOffer(o, true));
      }
    }
    const vendors = (m.vendors || []).filter(
      v => !seller || v.seller === seller
    );
    if (vendors.length) {
      buyResults.append(
        element(
          "strong",
          "pg-browse-heading",
          "Browse selected selling platforms — not verified offers"
        ),
        element(
          "p",
          "pg-micro",
          "General catalogue links are provided for your convenience. RAM, storage and price filters apply to ONOCRA's qualifying references above, not to the seller's catalogue. No model availability or price is asserted."
        )
      );
      vendors.forEach(v => {
        const box = element("article", "pg-browse-link");
        if (!isRefurb && v.seller === card.dataset.brand)
          box.classList.add("pg-manufacturer-choice");
        const identity = element("strong", "pg-buy-seller-identity");
        identity.append(
          sellerMark(v.seller, v.logo),
          element("span", "", v.seller)
        );
        box.append(
          identity,
          element("small", "pg-micro", v.note),
          element(
            "small",
            "pg-micro",
            "General catalogue · non-commission link."
          )
        );
        const link = element(
          "a",
          "pg-action pg-buy-action",
          "Browse " + v.seller + " ↗"
        ) as HTMLAnchorElement;
        link.href = v.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        box.append(link);
        buyResults.append(box);
      });
    }
  }
  function sellerMark(seller: string, logo?: string) {
    const mark = element(
      "span",
      "pg-seller-mark",
      seller
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(t => t[0])
        .join("")
        .toUpperCase()
    );
    if (logo) {
      const img = element("img") as HTMLImageElement;
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("load", () => mark.replaceChildren(img), {
        once: true,
      });
      img.addEventListener("error", () => {}, { once: true });
      img.src = logo;
    }
    return mark;
  }
  function renderSellerMenu(card: Card | null, menu: HTMLDetailsElement) {
    if (!card) return;
    const data = cardBuy(card),
      box = required("[data-seller-dropdown]", menu);
    box.replaceChildren();
    if (!correctTrack(card)) {
      box.append(
        element(
          "p",
          "pg-micro",
          "Model category changed. Awaiting data refresh."
        )
      );
      return;
    }
    const marketNames: Record<string, string> = {
      US: "United States",
      UK: "United Kingdom",
      DE: "Germany",
    };
    const heading = element("strong", "pg-micro");
    heading.append(
      element("span", "", marketNames[region.value] || region.value),
      document.createTextNode(" · "),
      element("span", "", "Selected platforms")
    );
    box.append(heading);
    const policy = element("div", "pg-buy-policy");
    const policyLink = element("a", "", "ONOCRA Policy ↓") as HTMLAnchorElement;
    policyLink.href = "#gallery-policy";
    policy.append(
      element("strong", "", "Prices & regional evidence"),
      element(
        "p",
        "",
        "ONOCRA provides indicative price guidance (±15%), not live offers. We do not sell phones. Check final price, stock, condition and warranty with the seller."
      ),
      element("p", "", "General catalogue · non-commission link."),
      policyLink
    );
    box.append(policy);
    // Exact rule: four existing regional retailers; add the selected brand's official site only for new.
    const sellers = data.menuVendors || [];
    for (const vendor of sellers) {
      const link = element("a", "pg-seller-row") as HTMLAnchorElement;
      if (card.dataset.track === "new" && vendor.seller === card.dataset.brand)
        link.classList.add("pg-manufacturer-choice");
      link.href = vendor.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.append(
        sellerMark(vendor.seller, vendor.logo),
        element("span", "", vendor.seller),
        element("span", "", "↗")
      );
      box.append(link);
    }
    box.append(
      element(
        "small",
        "pg-micro",
        card.dataset.track === "new"
          ? "General catalogue links · check exact configuration, availability and seller terms."
          : "General retailer links · confirm professional refurbishment, condition, battery and warranty. No qualifying stock is implied."
      )
    );
    const more = element(
      "button",
      "pg-exact-offers",
      "Find exact offer / change market ›"
    ) as HTMLButtonElement;
    more.type = "button";
    more.dataset.choose = "";
    box.append(more);
  }
  function openChoose(card: Card, trigger: HTMLElement) {
    buyCard = card;
    buyTrigger = trigger;
    buyData = parseData<Regional<Buyer>>(card.dataset.buyData, {});
    required("[data-buy-title]").textContent =
      card.dataset.name + " · Choose to buy";
    required("[data-buy-track]").textContent =
      card.dataset.track === "new"
        ? "New · manufacturer reference and approved selling destinations"
        : "Refurbished · browsing links and separately qualified local references";
    buyMarket.value = region.value;
    chooseMarket(true);
    if (typeof buyDialog.showModal === "function") buyDialog.showModal();
    else buyDialog.setAttribute("open", "");
  }
  buyMarket.addEventListener("change", () => chooseMarket());
  [buySeller, buyRam, buyStorage, buyBudget, buyMin].forEach(c =>
    c.addEventListener("change", showOffers)
  );
  buyDialog.addEventListener("close", () => {
    const fallback = buyCard?.querySelector<HTMLElement>(
      "[data-seller-menu]>summary"
    );
    const trigger = buyTrigger;
    buyCard = null;
    buyTrigger = null;
    if (trigger?.getClientRects().length) trigger.focus();
    else fallback?.focus();
  });
  function showMedia(trigger: HTMLElement, title: string, content: Node) {
    mediaTrigger = trigger;
    required("[data-media-title]").textContent = title;
    required("[data-media-content]").replaceChildren(content);
    if (typeof mediaDialog.showModal === "function") mediaDialog.showModal();
    else mediaDialog.setAttribute("open", "");
  }
  mediaDialog.addEventListener("close", () => {
    required("[data-media-content]").replaceChildren();
    mediaTrigger?.focus();
    mediaTrigger = null;
  });
  all("[data-close-dialog]").forEach(btn =>
    btn.addEventListener("click", () =>
      btn.closest<HTMLDialogElement>("dialog")?.close()
    )
  );
  [buyDialog, mediaDialog].forEach(d =>
    d.addEventListener("click", e => {
      if (e.target === d) {
        const rect = d.getBoundingClientRect();
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        )
          d.close();
      }
    })
  );
  function clearAdvanced() {
    Object.values(fields).forEach(f => (f.value = ""));
    yearChoices.forEach(c => (c.checked = false));
    syncYears();
  }
  function jumpToModel(b: string | undefined, name = "", id = "") {
    brand.value = b || "";
    track.value = "";
    search.value = name;
    clearAdvanced();
    updateFilterOptions();
    reset();
    const card = id ? cards.find(c => c.dataset.model === id) : null;
    (card && !card.hidden
      ? card
      : required("[id=gallery-models]")
    )?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }
  region.addEventListener("change", () => {
    updateFilterOptions();
    reset();
  });
  selects("[data-brand-condition]").forEach(select =>
    select.addEventListener("change", () => {
      track.value = "";
      updateFilterOptions();
      reset();
    })
  );
  [brand, track].forEach(c =>
    c.addEventListener("change", () => {
      selects("[data-brand-condition]").forEach(select => (select.value = ""));
      updateFilterOptions();
      reset();
    })
  );
  Object.values(fields).forEach(c => c.addEventListener("change", reset));
  yearChoices.forEach(c =>
    c.addEventListener("change", () => {
      updateFilterOptions();
      reset();
    })
  );
  required("[data-year-clear]").addEventListener("click", () => {
    yearChoices.forEach(c => (c.checked = false));
    updateFilterOptions();
    reset();
  });
  root.addEventListener("click", e => {
    const menu = required("[data-year-menu]") as HTMLDetailsElement;
    if (menu.open && e.target instanceof Node && !menu.contains(e.target))
      menu.open = false;
  });
  (required("[data-year-menu]") as HTMLDetailsElement).addEventListener(
    "keydown",
    e => {
      if (e.key === "Escape") {
        (required("[data-year-menu]") as HTMLDetailsElement).open = false;
        required("[data-year-menu] summary").focus();
      }
    }
  );
  search.addEventListener("input", reset);
  required("[data-apply-filters]").addEventListener("click", () => {
    registerExactSearch();
    reset();
    const menu = required("[data-year-menu]") as HTMLDetailsElement;
    if (menu) menu.open = false;
    const first = cards.find(
      c =>
        !c.hidden &&
        !c.closest<HTMLElement>("[data-shelf]")?.hidden &&
        !c.closest<HTMLElement>("[data-brand-section]")?.hidden
    );
    const target =
      first?.closest("[data-brand-section]") ||
      all("[data-brand-section]").find(
        s => !s.hidden && s.dataset.brandSection === brand.value
      );
    if (target) {
      target.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    } else {
      // No result: retain the filters and bring the existing status into view.
      required("[data-filter-status]").scrollIntoView({
        behavior: "auto",
        block: "nearest",
      });
    }
  });
  required("[data-reset-filters]").addEventListener("click", () => {
    selects("[data-brand-condition]").forEach(select => (select.value = ""));
    brand.value = "";
    track.value = "";
    search.value = "";
    clearAdvanced();
    updateFilterOptions();
    reset();
  });
  shelves.forEach(s =>
    required("[data-more]", s).addEventListener("click", () => {
      limits.set(s, (limits.get(s) || 1) + 1);
      render();
    })
  );
  all("[data-storage]").forEach(select =>
    select.addEventListener("change", prices)
  );
  window.addEventListener("pageshow", () => {
    if (!root.isConnected) return;
    prices();
    if (buyDialog.open) showOffers();
  });
  root.addEventListener("click", e => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const closest = (selector: string): HTMLElement | null =>
      target.closest<HTMLElement>(selector);
    const choose = closest("[data-choose]");
    if (choose) {
      const card = closestCard(choose);
      if (!card) return;
      modelInterest("view", card);
      openChoose(card, choose);
      return;
    }
    const display = closest("[data-price-display]");
    if (display) {
      const card = closestCard(display);
      if (!card) return;
      const spec = card.querySelector<HTMLDetailsElement>("[data-spec-box]");
      if (spec) spec.open = true;
      renderSpec(card);
      const priceBox = card.querySelector<HTMLDetailsElement>(
        '[data-market="' + region.value + '"] [data-price-box]'
      );
      if (priceBox) priceBox.open = true;
      return;
    }
    const jumpTrack = closest("[data-jump-track]");
    if (jumpTrack) {
      brand.value = "";
      track.value = jumpTrack.dataset.jumpTrack || "";
      search.value = "";
      clearAdvanced();
      updateFilterOptions();
      reset();
      required("[id=gallery-models]").scrollIntoView({ behavior: "smooth" });
      return;
    }
    const insight = closest("[data-rank-insights]");
    if (insight) {
      openInsights(insight);
      return;
    }
    const zoom = closest("[data-zoom-photo]") as HTMLButtonElement | null;
    if (zoom && !zoom.disabled) {
      const card = closestCard(zoom);
      if (!card) return;
      const source = card.querySelector<HTMLImageElement>(
        "[data-gallery-photo]"
      );
      if (source?.dataset.loaded === "yes") {
        modelInterest("view", card);
        const img = element("img") as HTMLImageElement;
        img.alt = source.alt;
        const loaded = source.currentSrc || source.src;
        const candidates = parseData<string[]>(source.dataset.candidates, []);
        const original = candidates.find(
          p =>
            !p.endsWith(".onocra-optimized.webp") &&
            /\.(png|jpe?g|webp|avif)$/i.test(p)
        );
        img.addEventListener(
          "error",
          () => {
            if (loaded && img.src !== loaded) img.src = loaded;
          },
          { once: true }
        );
        img.src = original || loaded;
        const rect = source.getBoundingClientRect();
        img.style.width = Math.max(1, Math.round(rect.width * 1.6)) + "px";
        img.style.height = "auto";
        img.style.maxWidth = "100%";
        showMedia(zoom, card.dataset.name, img);
      }
      return;
    }
    const compare = closest("[data-compare]");
    if (compare) modelInterest("view", closestCard(compare));
    const journey = closest(
      "a[data-popular-pair],a[data-method-continue],a[data-onocra-comparison-entry]"
    ) as HTMLAnchorElement | null;
    if (journey && !e.defaultPrevented) {
      try {
        const href = new URL(journey.href, location.href);
        const pair = href.searchParams.get("onocraPopularPair");
        if (
          pair &&
          href.origin === location.origin &&
          href.pathname === "/phones/reviews/"
        ) {
          sessionStorage.setItem(
            "onocra:popular-pair",
            JSON.stringify({ pair, expires: Date.now() + 30 * 60 * 1000 })
          );
        } else if (href.pathname === "/phones/reviews/") {
          sessionStorage.removeItem("onocra:popular-pair");
        }
      } catch {}
    }
    const marketJump = closest("[data-scope-market]");
    if (marketJump) {
      if (isMarket(marketJump.dataset.scopeMarket))
        region.value = marketJump.dataset.scopeMarket;
      updateFilterOptions();
      reset();
      required("[id=gallery-models]").scrollIntoView({ behavior: "smooth" });
      return;
    }
    const jump = closest("[data-jump-brand]");
    if (jump) {
      jumpToModel(jump.dataset.jumpBrand);
      return;
    }
    const popular = closest("[data-popular-model]");
    if (popular) {
      const card = cards.find(
        c => c.dataset.model === popular.dataset.popularModel
      );
      if (card) {
        modelInterest("view", card);
        jumpToModel(card.dataset.brand, card.dataset.name, card.dataset.model);
      }
      return;
    }
    const offer = closest("[data-offer-expiry]");
    if (
      offer &&
      (!buyCard ||
        !correctTrack(buyCard) ||
        !(
          offer.dataset.offerChecked !== undefined &&
          offer.dataset.offerExpiry !== undefined &&
          offer.dataset.offerChecked <= safeDay() &&
          safeDay() <= offer.dataset.offerExpiry
        ))
    ) {
      e.preventDefault();
      showOffers();
    }
  });
  let lastDay = safeDay();
  const expiryTimer = setInterval(() => {
    if (!root.isConnected) {
      clearInterval(expiryTimer);
      return;
    }
    if (safeDay() !== lastDay) {
      lastDay = safeDay();
      updateFilterOptions();
      render();
      if (buyDialog.open) showOffers();
    }
  }, 60000);
  root.addEventListener(
    "toggle",
    e => {
      const target = e.target;
      if (!(target instanceof HTMLDetailsElement) || !target.open) return;
      if (target.matches("[data-seller-menu]")) {
        const menu = target;
        modelInterest("view", closestCard(menu));
        details("[data-seller-menu][open]").forEach(m => {
          if (m !== menu) m.open = false;
        });
        renderSellerMenu(closestCard(menu), menu);
      } else if (target.matches("[data-spec-box]")) {
        const card = closestCard(target);
        modelInterest("view", card);
        renderSpec(card);
      } else if (target.matches("[data-price-box]")) {
        modelInterest("view", closestCard(target));
        prices();
      }
    },
    true
  );
  const insights = required("[data-insights-dialog]") as HTMLDialogElement,
    chart = required("[data-insights-chart]"),
    insightNote = required("[data-insights-note]");
  let rankData: RankData = { hits: [], comparisons: [] };
  let insightMode: RankMode = "hits";
  let insightMarket: Market | "all" = "all";
  let insightTrigger: HTMLElement | null = null;
  rankData = parseData<RankData>(
    $("[data-rank-data]")?.dataset.rankData,
    rankData
  );
  let rankFetchBusy = false,
    rankRefreshTimer = 0;
  function renderLiveRanks() {
    for (const mode of ["hits", "comparisons"] as const) {
      const panel = $('[data-live-rank="' + mode + '"]');
      if (!panel) continue;
      const rows = (rankData[mode] || [])
        .filter(
          r =>
            r &&
            typeof r.label === "string" &&
            Number.isSafeInteger(r.total) &&
            r.total > 0
        )
        .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
        .slice(0, 10);
      const names = all("[data-rank-label]", panel),
        totals = all("[data-rank-total]", panel);
      names.forEach((cell, index) => {
        const row = rows[index];
        cell.replaceChildren();
        totals[index].textContent = row
          ? row.total.toLocaleString("en-US")
          : "—";
        if (!row) {
          cell.textContent = "—";
          return;
        }
        if (mode === "hits") {
          const item = cards.find(c => c.dataset.model === row.id);
          if (item) {
            const button = element(
              "button",
              "",
              row.label
            ) as HTMLButtonElement;
            button.type = "button";
            button.dataset.popularModel = row.id;
            cell.append(button);
          } else cell.textContent = row.label;
        } else {
          const ids = String(row.id).split("|");
          if (
            ids.length !== 2 ||
            !ids.every(id => typeof id === "string" && id.length > 0)
          ) {
            cell.textContent = row.label;
            return;
          }
          const link = element("a", "", row.label) as HTMLAnchorElement;
          const href = new URL("/phones/reviews/", location.origin);
          href.searchParams.set("onocraPopularPair", ids.join("|"));
          href.searchParams.set("region", region.value);
          link.href = href.pathname + href.search;
          link.dataset.popularPair = "";
          link.dataset.onocraComparisonEntry = "";
          link.dataset.astroReload = "";
          cell.append(link);
        }
      });
      const status = panel.querySelector<HTMLElement>("[data-rank-state]"),
        period = panel.querySelector<HTMLElement>("[data-rank-period]");
      if (status) {
        status.hidden = rows.length > 0;
      }
      if (period) {
        period.hidden = !rows.length;
        period.textContent = rankData.period || "";
      }
    }
    if (insights.open) renderInsights();
    scheduleLanguage();
  }
  async function refreshPopularity() {
    if (rankFetchBusy || !root.isConnected || document.hidden) return;
    rankFetchBusy = true;
    try {
      const r = await fetch("/api/phone-popularity", {
        headers: { Accept: "application/json" },
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!r.ok) return;
      const data = (await r.json()) as RankData;
      if (!root.isConnected) return;
      popularityActive = data.active === true;
      if (
        !popularityActive ||
        !Array.isArray(data.hits) ||
        !Array.isArray(data.comparisons)
      )
        return;
      rankData = data;
      renderLiveRanks();
    } catch {
    } finally {
      rankFetchBusy = false;
    }
  }
  function queuePopularityRefresh() {
    if (rankRefreshTimer) return;
    rankRefreshTimer = window.setTimeout(() => {
      rankRefreshTimer = 0;
      refreshPopularity();
    }, 1200);
  }
  const rankInterval = setInterval(refreshPopularity, 60000);
  document.addEventListener("visibilitychange", refreshPopularity);
  document.addEventListener(
    "astro:before-swap",
    () => {
      clearInterval(rankInterval);
      clearTimeout(rankRefreshTimer);
      document.removeEventListener("visibilitychange", refreshPopularity);
    },
    { once: true }
  );

  function renderInsights() {
    all("[data-insights-mode]").forEach(b =>
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.insightsMode === insightMode)
      )
    );
    all("[data-insights-region]").forEach(b =>
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.insightsRegion === insightMarket)
      )
    );
    const selected: Market[] =
      insightMarket === "all" ? markets : [insightMarket];
    let rows = (rankData[insightMode] || []).filter(r =>
      selected.some(m => typeof r[m] === "number")
    );
    rows = [...rows]
      .sort(
        (a, b) =>
          ((insightMarket === "all" ? b.total : b[insightMarket]) ?? 0) -
          ((insightMarket === "all" ? a.total : a[insightMarket]) ?? 0)
      )
      .slice(0, 10);
    chart.replaceChildren();
    if (!rows.length) {
      const empty = element("div", "pg-chart-empty");
      empty.append(
        element("strong", "", "Coming soon"),
        element(
          "span",
          "",
          "Regional popularity charts will appear after verified ONOCRA records are published."
        )
      );
      chart.append(empty);
      insightNote.textContent =
        "No invented statistics. Rankings are independent of advertising and paid partnerships.";
      return;
    }
    const max = Math.max(
      1,
      ...rows.flatMap(r =>
        selected.map(m => {
          const count = r[m];
          return typeof count === "number" ? count : 0;
        })
      )
    );
    rows.forEach((r, i) => {
      const row = element("div", "pg-chart-row"),
        name = element("strong", "pg-chart-name", i + 1 + ". " + r.label),
        bars = element("div", "pg-chart-bars");
      for (const m of selected) {
        const line = element("div", "pg-chart-line"),
          track = element("div", "pg-chart-track"),
          n = r[m],
          fill = element("div", "pg-chart-fill");
        fill.dataset.marketBar = m;
        fill.style.width =
          typeof n === "number"
            ? Math.max(0, Math.min(100, (n / max) * 100)) + "%"
            : "0%";
        track.append(fill);
        line.append(
          element("span", "", m),
          track,
          element(
            "span",
            "",
            typeof n === "number" ? n.toLocaleString("en-US") : "—"
          )
        );
        bars.append(line);
      }
      row.append(name, bars);
      chart.append(row);
    });
    insightNote.textContent =
      (rankData.period || "") +
      " · " +
      (rankData.source || "") +
      " · — = no verified value. Counts are recorded interactions, not quality ratings.";
  }
  function openInsights(trigger: HTMLElement) {
    insightTrigger = trigger;
    if (isRankMode(trigger.dataset.rankInsights))
      insightMode = trigger.dataset.rankInsights;
    insightMarket = "all";
    renderInsights();
    if (typeof insights.showModal === "function") insights.showModal();
    else insights.setAttribute("open", "");
  }
  all("[data-insights-mode]").forEach(b =>
    b.addEventListener("click", () => {
      if (isRankMode(b.dataset.insightsMode))
        insightMode = b.dataset.insightsMode;
      renderInsights();
    })
  );
  all("[data-insights-region]").forEach(b =>
    b.addEventListener("click", () => {
      const market = b.dataset.insightsRegion;
      if (market === "all" || isMarket(market)) insightMarket = market;
      renderInsights();
    })
  );
  insights.addEventListener("close", () => {
    insightTrigger?.focus();
    insightTrigger = null;
  });
  insights.addEventListener("click", e => {
    if (e.target === insights) {
      const r = insights.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        insights.close();
    }
  });
  root.addEventListener("click", e => {
    if (!(
      e.target instanceof Element && e.target.closest("[data-seller-menu]")
    ))
      details("[data-seller-menu][open]").forEach(m => (m.open = false));
  });
  updateFilterOptions();
  render();
  // Gallery-local EN/DE controls. Translate UI copy, not model names, seller names,
  // filenames, source quotations, or the underlying B44 data. Same ?lang= contract as Home.
  const german: Record<string, string> = {
    "▱ Battery capacity (minimum)": "▱ Akkukapazität (Minimum)",
    "▱ Video playback (minimum)": "▱ Videowiedergabe (Minimum)",
    "Any capacity": "Beliebige Kapazität",
    "Any playback time": "Beliebige Wiedergabedauer",
    "Select release years": "Erscheinungsjahre auswählen",
    "Release years": "Erscheinungsjahre",
    "Before 2022": "Vor 2022",
    "Clear years": "Jahre zurücksetzen",
    "Counts reflect the selected brand and condition.":
      "Anzahl entsprechend der gewählten Marke und dem Zustand.",
    "GALLERY ASSISTANCE": "GALERIE-HILFE",
    "How can we help you with the Phones Gallery?":
      "Wie können wir Ihnen in der Smartphone-Galerie helfen?",
    "Choose a topic for practical guidance, or search ONOCRA for more information.":
      "Wählen Sie ein Thema für praktische Hinweise oder durchsuchen Sie ONOCRA nach weiteren Informationen.",
    "Find the right phone": "Das passende Smartphone finden",
    "Start with your market, budget and preferred condition. Choose a brand only if it matters to you. Clear the filters to broaden the selection.":
      "Wählen Sie zunächst Ihren Markt, Ihr Budget und den gewünschten Zustand. Wählen Sie eine Marke nur, wenn sie für Sie wichtig ist. Setzen Sie die Filter zurück, um die Auswahl zu erweitern.",
    "Go to gallery filters": "Zu den Galeriefiltern",
    "Understand specifications and 5G": "Technische Daten und 5G verstehen",
    "Open the specifications for a model to see its recorded features and source links. Not verified means a qualifying source is missing from our catalogue; it does not mean that the phone lacks that feature.":
      "Öffnen Sie die technischen Daten eines Modells, um erfasste Funktionen und Quellenlinks anzuzeigen. Nicht verifiziert bedeutet, dass eine geeignete Quelle in unserem Katalog fehlt; die Funktion muss deshalb nicht fehlen.",
    "New or refurbished?": "Neu oder generalüberholt?",
    "Compare total cost, battery condition, software support, warranty and return terms. Check the exact model and configuration before buying.":
      "Vergleichen Sie Gesamtkosten, Akkuzustand, Softwareunterstützung, Garantie und Rückgabebedingungen. Prüfen Sie vor dem Kauf das genaue Modell und die Ausstattung.",
    "Prices and sellers": "Preise und Händler",
    "Select the correct market and storage option. A dated price is a reference, not a guarantee of stock or checkout cost. ONOCRA is not the seller.":
      "Wählen Sie den richtigen Markt und die passende Speicheroption. Eine datierte Preisangabe ist ein Richtwert, keine Garantie für Bestand oder Endpreis. ONOCRA ist nicht der Verkäufer.",
    "Guidance for every generation": "Ratgeber für alle Generationen",
    "Consider accessibility, age-appropriate safeguards and the real needs of your household. Open our Caring Guide for practical advice.":
      "Berücksichtigen Sie Barrierefreiheit, altersgerechte Schutzmaßnahmen und den tatsächlichen Bedarf Ihres Haushalts. Öffnen Sie unseren Ratgeber für praktische Hinweise.",
    "Go to Caring Guide": "Zum Ratgeber",
    "Compare phones independently": "Smartphones unabhängig vergleichen",
    "Use the comparison engine to explore differences relevant to your priorities. Specifications alone are not a performance score.":
      "Nutzen Sie den Vergleich, um Unterschiede zu erkunden, die für Ihre Prioritäten relevant sind. Technische Daten allein sind keine Leistungsbewertung.",
    "Open comparison and reviews": "Vergleiche und Tests öffnen",
    "Ask a question about the gallery": "Eine Frage zur Galerie stellen",
    "For example: Which phone has a clear display?":
      "Zum Beispiel: Welches Smartphone hat ein gut lesbares Display?",
    "Search ONOCRA in a new tab": "ONOCRA in einem neuen Tab durchsuchen",
    "This searches existing ONOCRA content. It is not a live AI chat.":
      "Dies durchsucht vorhandene ONOCRA-Inhalte. Es handelt sich nicht um einen Live-KI-Chat.",
    "Close gallery assistance": "Galerie-Hilfe schließen",
    "Contact ONOCRA": "ONOCRA kontaktieren",
    "ONOCRA support": "ONOCRA-Hilfe",
    "Ask ONOCRA": "ONOCRA fragen",
    "Open WhatsApp for general enquiries":
      "WhatsApp für allgemeine Anfragen öffnen",
    "Chat on WhatsApp": "Auf WhatsApp schreiben",
    "ONOCRA Visual Transparency": "ONOCRA – Transparenz bei Produktabbildungen",
    "ONOCRA uses independently created illustrative product replicas for educational, identification and comparison purposes. These replicas are not official manufacturer or seller photographs. Actual product appearance, colours and finishes may vary. Source-attributed third-party images, where used, are identified separately.":
      "ONOCRA verwendet eigenständig erstellte illustrative Produktnachbildungen zu Informations-, Bildungs- und Vergleichszwecken. Diese Nachbildungen sind keine offiziellen Hersteller- oder Händlerfotografien. Das tatsächliche Aussehen, die Farben und die Oberflächen können abweichen. Abbildungen Dritter werden, sofern verwendet, gesondert mit Quellenangabe gekennzeichnet.",
    "ONOCRA illustrative replica · Not an official product photograph":
      "ONOCRA Produktnachbildung · Kein offizielles Produktfoto",
    "Read our product imagery policy":
      "Unsere Richtlinie zu Produktabbildungen lesen",
    "TECHNOLOGY WITH CARE": "TECHNOLOGIE MIT FÜRSORGE",
    "ONOCRA Caring Guide for Elderlies and Children":
      "ONOCRA-Ratgeber für ältere Menschen und Kinder",
    "Technology should fit the person, not the other way around.":
      "Technologie sollte zum Menschen passen, nicht umgekehrt.",
    "For older loved ones, prioritise accessibility, easy communication and everyday confidence.":
      "Für ältere Angehörige stehen Barrierefreiheit, einfache Kommunikation und Sicherheit im Alltag an erster Stelle.",
    "For children, balance learning and connection with age-appropriate safeguards and family guidance.":
      "Für Kinder sollten Lernen und Austausch mit altersgerechten Schutzmaßnahmen und familiärer Begleitung verbunden werden.",
    "Read our guidance for older people and children":
      "Lesen Sie unseren Ratgeber für ältere Menschen und Kinder",
    "For older loved ones": "Für ältere Angehörige",
    "Choose a phone with clearly readable text, comfortable controls, adjustable sound and dependable battery life. A familiar interface, a simple home screen and well-placed contacts can matter more than additional features.":
      "Wählen Sie ein Smartphone mit gut lesbarer Schrift, bequemer Bedienung, einstellbarer Lautstärke und zuverlässiger Akkulaufzeit. Eine vertraute Oberfläche, ein einfacher Startbildschirm und leicht erreichbare Kontakte können wichtiger sein als zusätzliche Funktionen.",
    "Check accessibility options, hearing or vision preferences, emergency calling and software support before purchasing. Involve the person in the choice and help them practise everyday tasks at their own pace; preserve their independence and privacy.":
      "Prüfen Sie vor dem Kauf Bedienungshilfen, Einstellungen für Hören und Sehen, Notruffunktionen und Softwareunterstützung. Beziehen Sie die Person in die Auswahl ein und üben Sie alltägliche Aufgaben in ihrem eigenen Tempo; achten Sie auf Selbstständigkeit und Privatsphäre.",
    "Discuss suspicious calls, messages and payment requests. Agree on a trusted way to ask for help without sharing passwords, verification codes or unnecessary personal information.":
      "Besprechen Sie verdächtige Anrufe, Nachrichten und Zahlungsaufforderungen. Vereinbaren Sie einen vertrauenswürdigen Weg, Hilfe zu erhalten, ohne Passwörter, Bestätigungscodes oder unnötige persönliche Daten weiterzugeben.",
    "For children and young people": "Für Kinder und Jugendliche",
    "Choose according to age, maturity, actual communication and learning needs, not brand pressure. Consider a durable device, suitable software support and family-managed settings that can evolve as the child grows.":
      "Wählen Sie nach Alter, Reife und tatsächlichem Kommunikations- und Lernbedarf, nicht aufgrund von Markendruck. Achten Sie auf ein robustes Gerät, geeignete Softwareunterstützung und Familieneinstellungen, die mit dem Kind mitwachsen können.",
    "Set age-appropriate app permissions, purchase approvals, privacy and content controls together. Agree on healthy routines, discuss online contact and scams, and encourage children to seek help if something feels uncomfortable. Use controls as guidance, not a substitute for conversation.":
      "Legen Sie altersgerechte App-Berechtigungen, Kaufgenehmigungen, Datenschutz- und Inhaltskontrollen gemeinsam fest. Vereinbaren Sie gesunde Routinen, sprechen Sie über Online-Kontakte und Betrug und ermutigen Sie Kinder, bei Unbehagen Hilfe zu suchen. Kontrollen dienen der Orientierung, ersetzen aber kein Gespräch.",
    "Compare the total cost, accessibility, update support and relevant specifications across compatible devices. The right choice is one that serves the family's needs without paying for features they do not require.":
      "Vergleichen Sie Gesamtkosten, Barrierefreiheit, Update-Unterstützung und relevante technische Daten geeigneter Geräte. Die richtige Wahl erfüllt die Bedürfnisse der Familie, ohne für unnötige Funktionen zu bezahlen.",
    "Further caring guidance": "Weitere Empfehlungen",
    "Explore Digital Parenting →": "Digitale Erziehung entdecken →",
    "Compare suitable phones →": "Geeignete Smartphones vergleichen →",
    "Diagnostics & Guides": "Diagnose & Anleitungen",
    Reviews: "Tests",
    Compare: "Vergleichen",
    "No catalogue models available in this shelf yet.":
      "In diesem Bereich sind noch keine Katalogmodelle verfügbar.",
    "Digital Parenting": "Digitale Erziehung",
    "Digital Security": "Digitale Sicherheit",
    Contact: "Kontakt",
    "Our focus is six phone brands across three markets. We help visitors understand technology, compare independently and explore buying options. Model records, specifications and prices are displayed only where supported by our integrated catalogue and source evidence.":
      "Unser Fokus liegt auf sechs Smartphone-Marken in drei Märkten. Wir helfen Besuchern, Technologie zu verstehen, unabhängig zu vergleichen und Kaufoptionen zu erkunden. Modelldaten, technische Angaben und Preise werden nur angezeigt, soweit sie durch unseren integrierten Katalog und Quellen belegt sind.",
    "Phones Gallery": "Smartphone-Galerie",
    "Phones & Tablets": "Smartphones & Tablets",
    Home: "Startseite",
    Choose: "Auswählen",
    "⚖ Compare & Reviews": "⚖ Vergleiche & Tests",
    "▣ Choose": "▣ Auswählen",
    "▶ Motion in Action": "▶ Technik in Bewegung",
    "♜ Top 10": "♜ Top 10",
    "▤ Sellers": "▤ Händler",
    "♢ Our Policy": "♢ Unsere Richtlinien",
    "❧ Focus Areas": "❧ Schwerpunkte",
    "Methodology ▶": "Methodik ▶",
    "Explore Gallery": "Galerie entdecken",
    "Motion in Action": "Technik in Bewegung",
    Advertising: "Werbung",
    "New Mobiles": "Neue Smartphones",
    Refurbished: "Generalüberholt",
    "Top 10": "Top 10",
    "Popular Comparisons": "Beliebte Vergleiche",
    "Sellers Platforms": "Händlerplattformen",
    "ONOCRA Policy": "ONOCRA-Richtlinien",
    "Our Focused Areas": "Unsere Schwerpunkte",
    "▶ How comparison works": "▶ So funktioniert der Vergleich",
    "Tablets Gallery": "Tablet-Galerie",
    "Back to top": "Nach oben",
    "Select language": "Sprache auswählen",
    "Select brand": "Marke auswählen",
    "ONOCRA brand feature": "ONOCRA-Markenfilm",
    "Experience the technology in motion. Watch, explore, and feel the innovation.":
      "Erleben Sie Technologie in Bewegung. Entdecken Sie Innovationen.",
    "Watch ONOCRA feature": "ONOCRA-Film ansehen",
    "Video coming soon": "Video folgt",
    "Press play to watch": "Zum Abspielen drücken",
    "Watch again": "Erneut ansehen",
    "This brand feature is coming soon.": "Dieser Markenfilm folgt in Kürze.",
    "The video could not be loaded. Select the brand again to retry.":
      "Das Video konnte nicht geladen werden. Bitte wählen Sie die Marke erneut.",
    "ONOCRA original brand feature · select a brand to play.":
      "ONOCRA-Markenfilm · Marke zum Abspielen auswählen.",
    "ADVERTISEMENT · RESERVED SPACE": "WERBUNG · RESERVIERTER PLATZ",
    "Brand campaigns & selected advertising partners":
      "Markenkampagnen & ausgewählte Werbepartner",
    "Advertising enquiries ↗": "Werbeanfragen ↗",
    "Compare independently. Choose with confidence.":
      "Unabhängig vergleichen. Sicher entscheiden.",
    "⌕ Find your phone": "⌕ Smartphone finden",
    "◈ Brand": "◈ Marke",
    "⌖ Region": "⌖ Region",
    "▤ Condition": "▤ Zustand",
    "◇ Indicative price range": "◇ Richtpreisbereich",
    "▦ Release year": "▦ Erscheinungsjahr",
    "▧ RAM (minimum)": "▧ RAM (Minimum)",
    "▤ ROM (minimum)": "▤ Speicher (Minimum)",
    "▯ Screen (minimum)": "▯ Display (Minimum)",
    "◎ Camera (minimum)": "◎ Kamera (Minimum)",
    "▱ Battery (minimum)": "▱ Akku (Minimum)",
    "⌁ 5G support": "⌁ 5G-Unterstützung",
    "Research scope": "Rechercheumfang",
    "Evidence-led filters": "Belegbasierte Filter",
    "All brands": "Alle Marken",
    "All conditions": "Alle Zustände",
    "United States (USD)": "USA (USD)",
    "United Kingdom (GBP)": "Vereinigtes Königreich (GBP)",
    "Germany (EUR)": "Deutschland (EUR)",
    "United States": "USA",
    "United Kingdom": "Vereinigtes Königreich",
    Germany: "Deutschland",
    "Any price (unfiltered)": "Beliebiger Preis (ungefiltert)",
    "Any year": "Beliebiges Jahr",
    "Any RAM": "Beliebiger RAM",
    "Any ROM": "Beliebiger Speicher",
    "Any size": "Beliebige Größe",
    "Any camera": "Beliebige Kamera",
    "Any battery": "Beliebiger Akku",
    "Any / not specified": "Beliebig / nicht festgelegt",
    "5G documented": "5G belegt",
    "No 5G documented": "Kein 5G belegt",
    "Not recorded": "Nicht erfasst",
    "Search model": "Modell suchen",
    "Search model (e.g. iPhone 17, Galaxy S25…)":
      "Modell suchen (z. B. iPhone 17, Galaxy S25…)",
    "Show matching phones ›": "Passende Smartphones anzeigen ›",
    "↻ Reset": "↻ Zurücksetzen",
    "Regional insights": "Regionale Analyse",
    "Regional popularity insights": "Beliebtheit nach Regionen",
    "Coming soon": "In Kürze",
    Device: "Gerät",
    Favorites: "Favoriten",
    Comparison: "Vergleich",
    Searches: "Suchanfragen",
    "ONOCRA · DEEPER ANALYSIS": "ONOCRA · VERTIEFTE ANALYSE",
    "Fan favourites": "Fan-Favoriten",
    "Popular comparisons": "Beliebte Vergleiche",
    "Region:": "Region:",
    "All regions": "Alle Regionen",
    "Regional data chart": "Regionaldiagramm",
    "Close regional insights": "Regionale Analyse schließen",
    "Regional popularity charts will appear after verified ONOCRA records are published.":
      "Regionale Diagramme erscheinen nach Veröffentlichung geprüfter ONOCRA-Daten.",
    "No invented statistics. Rankings are independent of advertising and paid partnerships.":
      "Keine erfundenen Statistiken. Ranglisten sind unabhängig von Werbung und bezahlten Partnerschaften.",
    "Legacy comparison grouping · regional condition evidence shown separately":
      "Bisherige Vergleichsgruppen · regionale Zustandsbelege separat angezeigt",
    "Legacy comparison grouping · refurbished evidence assessed separately":
      "Bisherige Vergleichsgruppen · Aufbereitungsbelege separat bewertet",
    New: "Neu",
    Condition: "Zustand",
    "Regional condition": "Regionaler Zustand",
    "Pending Verification": "Prüfung ausstehend",
    "New — Conditional": "Neu — vorbehaltlich Verfügbarkeit",
    "New — dated reference": "Neu — datierter Referenzpreis",
    "Refurbished — dated reference": "Aufbereitet — datierter Referenzpreis",
    "New stock reference": "Neuwaren-Referenz",
    Specifications: "Technische Daten",
    "Not verified": "Nicht verifiziert",
    "Price not verified": "Preis nicht verifiziert",
    "Awaiting refresh": "Aktualisierung ausstehend",
    "View price evidence in specifications":
      "Preisbelege in den technischen Daten ansehen",
    "Storage for price evidence": "Speicher für Preisbeleg",
    "New · manufacturer": "Neu · Hersteller",
    "Refurbished · reference": "Generalüberholt · Referenz",
    "New · retailer browsing links": "Neu · Händler-Websites",
    "Manufacturer · dated reference": "Hersteller · datierter Referenzpreis",
    "Single seller · indicative": "Einzelhändler · Richtpreis",
    Indicative: "Richtpreis",
    Manufacturer: "Hersteller",
    "Overseas estimate": "Auslandsschätzung",
    "Estimated overseas equivalent · conditional":
      "Umgerechneter Auslandswert · bedingt",
    "Specifications Policy": "Richtlinie für technische Daten",
    "Technology advancement references provide general guidance. Newer technology does not necessarily mean a better choice for everyone.":
      "Referenzen zur technologischen Entwicklung dienen der allgemeinen Orientierung. Neuere Technologie ist nicht für alle die bessere Wahl.",
    "ONOCRA uses documented manufacturer references and identifies regional and independent test limitations. A missing value is not a zero, a score or an indication of inferior quality.":
      "ONOCRA verwendet dokumentierte Herstellerreferenzen und kennzeichnet regionale Einschränkungen sowie Grenzen unabhängiger Tests. Ein fehlender Wert ist weder eine Null noch eine Bewertung oder ein Hinweis auf geringere Qualität.",
    "Specifications and test references are not ratings. Check regional configurations and source limitations.":
      "Technische Daten und Testreferenzen sind keine Bewertungen. Regionale Konfigurationen und Quellenbeschränkungen prüfen.",
    "Manufacturer descriptions only. Check regional configurations and availability. No rating or performance judgement.":
      "Nur Herstellerbeschreibungen. Regionale Ausstattung und Verfügbarkeit prüfen. Keine Bewertung der Leistung.",
    "The dated reference has expired. Awaiting refresh.":
      "Die Preisreferenz ist abgelaufen. Aktualisierung ausstehend.",
    "No current qualifying reference for this storage and market.":
      "Keine aktuelle qualifizierte Referenz für diesen Speicher und Markt.",
    "Seller policy ↗": "Händlerrichtlinie ↗",
    "Price source": "Preisquelle",
    "Overseas evidence": "Auslandsbeleg",
    "Source ↗": "Quelle ↗",
    "Processor / chipset": "Prozessor / Chipsatz",
    Display: "Display",
    "Refresh rate": "Bildwiederholrate",
    RAM: "RAM",
    "Storage (ROM)": "Speicher (ROM)",
    Cameras: "Kameras",
    Battery: "Akku",
    Charging: "Laden",
    "Network / 5G": "Netzwerk / 5G",
    "Software at launch": "Software zur Markteinführung",
    "Update support": "Update-Unterstützung",
    Security: "Sicherheit",
    Connectivity: "Konnektivität",
    "Water / dust rating": "Wasser-/Staubschutz",
    "Still unsure?": "Noch unsicher?",
    "Ready to buy?": "Kaufbereit?",
    "GL, VM, independent reviews and your preferences help you reach a balanced verdict with confidence.":
      "GL, VM, unabhängige Tests und Ihre Wünsche helfen Ihnen, sicher zu einem ausgewogenen Urteil zu gelangen.",
    "▶ Our methodology": "▶ Unsere Methodik",
    "Go to Comparison & Reviews": "Zu Vergleichen & Tests",
    "Compare & Review": "Vergleich & Test",
    "Choose to Buy": "Kaufen",
    "Navigation menu": "Navigationsmenü",
    "Website navigation": "Website-Navigation",
    "Check offers from our selected selling platforms. Commercial arrangements, if any, are disclosed. Seller terms apply.":
      "Prüfen Sie Angebote unserer ausgewählten Händler. Kommerzielle Vereinbarungen werden offengelegt. Es gelten die Händlerbedingungen.",
    "Our disclosure ↓": "Unsere Offenlegung ↓",
    "Choose to Buy ⌄": "Zum Kauf auswählen ⌄",
    "More selling platforms coming later.":
      "Weitere Händlerplattformen folgen.",
    "General catalogue links · check exact configuration, availability and seller terms.":
      "Allgemeine Kataloglinks · genaue Ausstattung, Verfügbarkeit und Händlerbedingungen prüfen.",
    "Find exact offer / change market ›":
      "Passendes Angebot finden / Markt wechseln ›",
    "No matching models in this shelf.":
      "Keine passenden Modelle in dieser Rubrik.",
    "ONOCRA · CHOOSE WITH CONFIDENCE": "ONOCRA · SICHER ENTSCHEIDEN",
    "CHOOSE · EXTERNAL SELLER PLATFORMS":
      "AUSWÄHLEN · EXTERNE HÄNDLERPLATTFORMEN",
    "TRANSPARENCY & INDEPENDENCE": "TRANSPARENZ & UNABHÄNGIGKEIT",
    "OUR RESEARCH SCOPE": "UNSER RECHERCHEUMFANG",
    "About our Focused Areas": "Über unsere Schwerpunkte",
    "New · official manufacturers": "Neu · offizielle Hersteller",
    "Refurbished · selected B48 research sources":
      "Generalüberholt · ausgewählte B48-Quellen",
    "Browse platform ↗": "Plattform besuchen ↗",
    "Individual quote check required": "Einzelangebot prüfen",
    "New phones": "Neue Smartphones",
    "Refurbished phones": "Generalüberholte Smartphones",
    "Prices & regional evidence": "Preise & regionale Belege",
    "Selling partners & disclosure": "Verkaufspartner & Offenlegung",
    "Stores & buying platforms →": "Geschäfte & Händlerplattformen →",
    "CHOOSE · YOUR CONFIGURATION": "AUSWÄHLEN · IHRE AUSSTATTUNG",
    "Choose to buy": "Zum Kauf auswählen",
    "Region / market": "Region / Markt",
    "Seller / selling platform": "Händler / Plattform",
    "All selected sellers": "Alle ausgewählten Händler",
    "No selected seller for this market":
      "Kein ausgewählter Händler für diesen Markt",
    "RAM preference": "RAM-Wunsch",
    "Any documented option": "Beliebige belegte Option",
    "RAM not recorded": "RAM nicht erfasst",
    "ROM / internal storage": "ROM / interner Speicher",
    "Choose a storage size": "Speichergröße wählen",
    "Choose storage": "Speicher wählen",
    "Storage not recorded": "Speicher nicht erfasst",
    "Minimum reference price": "Minimaler Richtpreis",
    "Maximum reference price": "Maximaler Richtpreis",
    "No minimum": "Kein Mindestpreis",
    "Any qualifying price": "Beliebiger qualifizierter Preis",
    "Check exact RAM, storage and regional availability with the seller.":
      "RAM, Speicher und regionale Verfügbarkeit beim Händler prüfen.",
    "A dated reference is not an inventory or checkout guarantee. Seller terms apply.":
      "Eine datierte Referenz garantiert weder Bestand noch Endpreis. Es gelten die Händlerbedingungen.",
    "ONOCRA remains independent and does not handle checkout.":
      "ONOCRA bleibt unabhängig und wickelt keine Käufe ab.",
    "ONOCRA Policy ↓": "ONOCRA-Richtlinien ↓",
    "Non-commission link.": "Link ohne Provision.",
    "Browse selected selling platforms — not verified offers":
      "Ausgewählte Plattformen besuchen – keine verifizierten Angebote",
    "General catalogue · non-commission link.":
      "Allgemeiner Katalog · Link ohne Provision.",
    "Close buying options": "Kaufoptionen schließen",
    "Model photograph": "Modellfoto",
    "Close media": "Medien schließen",
    "Loading model image": "Modellbild wird geladen",
    "Model photograph pending": "Modellfoto folgt",
    "At present, ONOCRA has no commission or affiliate arrangements with the selected selling platforms. We provide these links for the convenience of our valued visitors. If any commercial or commission arrangement materialises in the future, we will transparently disclose it before you follow the relevant links.":
      "Derzeit hat ONOCRA keine Provisions- oder Affiliate-Vereinbarungen mit den ausgewählten Händlerplattformen. Die Links dienen unseren Besuchern als Service. Künftige kommerzielle oder Provisionsvereinbarungen legen wir vor dem Aufruf der betreffenden Links transparent offen.",
    "Some approved seller links may earn ONOCRA a commission. Any such link is expressly labelled before you follow it. Other links are provided without commission, for your convenience.":
      "Einige genehmigte Händlerlinks können ONOCRA eine Provision einbringen. Solche Links werden vor dem Aufruf ausdrücklich gekennzeichnet. Andere Links dienen ohne Provision Ihrem Komfort.",
    "Catalogue coming soon": "Gerätekatalog folgt",
    "Model comparisons and prices will appear here when the validated catalogue is ready. Explore the official brand website meanwhile.":
      "Modellvergleiche und Preise werden nach Fertigstellung des geprüften Katalogs angezeigt. Bis dahin können Sie die offizielle Markenwebsite besuchen.",
    "Official website ↗": "Offizielle Website ↗",
    "Explore regional retailers and official brand websites. All destinations open in a new tab. Browse independently and confirm the model, condition, availability and seller terms. These links are not verified model-specific offers.":
      "Entdecken Sie regionale Händler und offizielle Markenwebsites. Alle Ziele öffnen sich in einem neuen Tab. Prüfen Sie Modell, Zustand, Verfügbarkeit und Händlerbedingungen. Diese Links sind keine geprüften modellspezifischen Angebote.",
    "Stores & buying platforms": "Geschäfte & Kaufplattformen",
    "Official brand websites": "Offizielle Markenwebsites",
    "Xiaomi US links to official brand information; local smartphone sales are not verified.":
      "Xiaomi USA verweist auf offizielle Markeninformationen; der lokale Smartphone-Verkauf ist nicht verifiziert.",
    "Our independent GL, VM, review selection and verdicts are not influenced by commercial relationships.":
      "Unsere unabhängigen GL- und VM-Bewertungen, Testauswahl und Urteile werden nicht durch Geschäftsbeziehungen beeinflusst.",
    "Read our policy ↓": "Unsere Richtlinien ↓",
    "New and remaining unused retailer stock are assessed by region. Earlier models may have conditional new-stock references. The comparison grouping still uses the legacy release-year rule until the evidence migration is complete. Only dated local manufacturer cash-price references inform the new-device Value Matrix.":
      "Neue Geräte und unbenutzte Restbestände werden regional bewertet. Frühere Modelle können bedingte Neuwarenangebote haben. Bis zur vollständigen Umstellung gelten die bisherigen Vergleichsgruppen nach Erscheinungsjahr. Nur datierte lokale Hersteller-Barpreise fließen in die Value Matrix für Neugeräte ein.",
    "Refurbished condition is independent of release year. Our minimum qualification is professional seller, Good or higher condition, operational functions, at least 85% included battery, minimum 12-month warranty, exact storage and regional model, known mandatory charges and dated evidence.":
      "Der aufbereitete Zustand ist unabhängig vom Erscheinungsjahr. Mindestanforderungen: professioneller Händler, mindestens guter Zustand, funktionsfähiges Gerät, mindestens 85 % Akkukapazität, mindestens 12 Monate Garantie, exakter Speicher und regionale Modellversion, bekannte Pflichtkosten und datierter Beleg.",
    "Two distinct comparable-grade qualifying sellers are needed for a local midpoint. A single seller is indicative only; unlike conditions are not averaged. B48 currently has no validated local two-seller averages.":
      "Für einen lokalen Mittelwert sind zwei unterschiedliche qualifizierte Händler mit vergleichbarem Zustand erforderlich. Ein einzelner Händler liefert lediglich einen Richtwert; unterschiedliche Zustandseinstufungen werden nicht gemittelt. B48 enthält derzeit keine validierten lokalen Zwei-Händler-Mittelwerte.",
    "The four general retailer links are browsing destinations only. Use Find exact offer for qualifying B48 references and their evidence. Not every retailer stocks professional refurbished phones.":
      "Die vier allgemeinen Händlerlinks dienen nur der Orientierung. Unter „Passendes Angebot finden“ finden Sie qualifizierte B48-Referenzen und deren Belege. Nicht jeder Händler führt professionell aufbereitete Geräte.",
    "ONOCRA does not sell phones or handle checkout.":
      "ONOCRA verkauft keine Smartphones und wickelt keine Käufe ab.",
    "Commercial relationships must not influence GL, VM, review selection, ranking or verdict. Verify price, configuration, delivery, availability, returns and warranty at the seller.":
      "Geschäftsbeziehungen dürfen GL, VM, Testauswahl, Ranglisten oder Urteile nicht beeinflussen. Prüfen Sie Preis, Ausstattung, Lieferung, Verfügbarkeit, Rückgabe und Garantie beim Händler.",
    "Qualified B48 refurbished reference sources":
      "Qualifizierte B48-Referenzquellen für generalüberholte Geräte",
    "OUR SCOPE OF WORK": "UNSER TÄTIGKEITSBEREICH",
    "Our Scope of Work & Focused Areas":
      "Unser Tätigkeitsbereich & unsere Schwerpunkte",
    "Our focus is six phone brands across three markets. We help visitors understand technology, compare independently and explore buying options. Apple and Samsung currently have integrated model catalogues; other focus brands will be added when validated data is ready.":
      "Unser Fokus liegt auf sechs Smartphone-Marken in drei Märkten. Wir helfen Besuchern, Technik zu verstehen, unabhängig zu vergleichen und Kaufmöglichkeiten zu entdecken. Apple und Samsung verfügen bereits über integrierte Modellkataloge; weitere Marken folgen nach Datenprüfung.",
    "Focused markets": "Fokusmärkte",
    "Focused brands": "Fokusmarken",
    "Check each manufacturer's regional listing for configurations and local availability. Other brands and countries are not excluded on merit.":
      "Prüfen Sie die regionalen Herstellerangaben zu Ausstattung und Verfügbarkeit. Andere Marken und Länder werden nicht aufgrund ihrer Qualität ausgeschlossen.",
    "Selected platforms": "Ausgewählte Plattformen",
    "General retailer links · confirm professional refurbishment, condition, battery and warranty. No qualifying stock is implied.":
      "Allgemeine Händlerlinks · professionelle Aufbereitung, Zustand, Akku und Garantie prüfen. Kein qualifizierter Lagerbestand wird zugesichert.",
    "General retailer catalogue. Confirm sealed-new condition, exact model, stock, warranty and total price. Not a manufacturer-price source.":
      "Allgemeiner Händlerkatalog. Versiegelten Neuzustand, exaktes Modell, Bestand, Garantie und Gesamtpreis prüfen. Keine Herstellerpreisquelle.",
    "General retailer catalogue. Search for professionally refurbished devices; availability and qualification are not verified. Check grade, battery, warranty and exact configuration.":
      "Allgemeiner Händlerkatalog. Suchen Sie professionell aufbereitete Geräte; Verfügbarkeit und Qualifikation sind nicht verifiziert. Zustand, Akku, Garantie und genaue Ausstattung prüfen.",
    "Official regional manufacturer catalogue. Check the chosen model and exact configuration on the platform.":
      "Offizieller regionaler Herstellerkatalog. Gewähltes Modell und genaue Ausstattung dort prüfen.",
    "Refurbished · browsing links and separately qualified local references":
      "Generalüberholt · Händlerlinks und gesondert qualifizierte lokale Referenzen",
    "Compare & Reviews": "Vergleiche & Tests",
    Sellers: "Händler",
    "Our Policy": "Unsere Richtlinien",
    "Focus Areas": "Schwerpunkte",
    "How comparison works": "So funktioniert der Vergleich",
    "Gallery thematic navigation": "Thematische Galerienavigation",
    "Gallery navigation": "Galerienavigation",
    "Gallery sections": "Galeriebereiche",
    "Gallery controls": "Galerie-Steuerung",
    Breadcrumb: "Brotkrumennavigation",
    "Search ONOCRA": "ONOCRA durchsuchen",
    Search: "Suchen",
    "Search…": "Suchen…",
    ADVERTISEMENT: "WERBUNG",
    "Reserved space": "Reservierter Platz",
    "Model Phone of the Month": "Smartphone des Monats",
    "ONOCRA is an independent comparison guide, not a seller. Our indicative range is ±15% around the recorded reference (the highlighted midpoint), not a live market average or guaranteed offer. Prices remain visible with their source and date. Confirm final price, availability, configuration and warranty with the seller. Overseas estimates are conditional comparisons, not local offers. The VM and exact-offer evidence gates remain separate.":
      "ONOCRA ist ein unabhängiger Vergleichsratgeber, kein Verkäufer. Der Richtpreisbereich liegt ±15 % um die dokumentierte Referenz (hervorgehobener Mittelwert), nicht um einen Live-Marktdurchschnitt. Preise bleiben mit Quelle und Datum sichtbar. Prüfen Sie Endpreis, Verfügbarkeit, Konfiguration und Garantie beim Verkäufer. Auslandswerte dienen nur als bedingte Vergleichswerte, nicht als lokale Angebote. Die Nachweisregeln für VM und konkrete Angebote bleiben getrennt.",
    "ONOCRA provides indicative price guidance (±15%), not live offers. We do not sell phones. Check final price, stock, condition and warranty with the seller.":
      "ONOCRA bietet Richtpreise (±15 %), keine Live-Angebote. Wir verkaufen keine Smartphones. Prüfen Sie Endpreis, Bestand, Zustand und Garantie beim Händler.",
    "These suppliers provide documented refurbished price references and product listings. Use their catalogues to check current prices, condition, battery and warranty; not every listing qualifies.":
      "Diese Anbieter liefern dokumentierte Preisreferenzen und Angebote für aufbereitete Geräte. Prüfen Sie aktuelle Preise, Zustand, Akku und Garantie; nicht jedes Angebot erfüllt die Kriterien.",
    "No qualifying reference for this storage and market.":
      "Keine geeignete Referenz für diesen Speicher und Markt.",
    "Indicative Price": "Richtpreis",
    "Indicative midpoint": "Richtpreis-Mittelwert",
    "Indicative · unverified after 7 days":
      "Richtpreis · nach 7 Tagen ungeprüft",
    "Overseas estimate · unverified after 7 days":
      "Auslandsschätzung · nach 7 Tagen ungeprüft",
    "Unverified after 7 days": "Nach 7 Tagen ungeprüft",
    "Dated reference": "Datierte Referenz",
    "Top 10 by Hits": "Top 10 nach Aufrufen",
    "Top 10 by Comparison": "Top 10 nach Vergleichen",
    Hits: "Aufrufe",
    Submissions: "Vergleichsanfragen",
    "Model hits": "Modellaufrufe",
    "Advertising space": "Werbefläche",
    "Switch between light and dark theme":
      "Zwischen hellem und dunklem Design wechseln",
    "Change appearance": "Darstellung ändern",
    "ONOCRA Home — TechnoNavigation Made Easy":
      "ONOCRA Startseite — TechnoNavigation leicht gemacht",
    "ONOCRA — TechnoNavigation Made Easy":
      "ONOCRA — TechnoNavigation leicht gemacht",
    "Switch to English": "Zu Englisch wechseln",
  };
  let language: Locale =
    new URLSearchParams(location.search).get("lang") === "de" ||
    (/^\/de(?:\/|$)/.test(location.pathname) &&
      new URLSearchParams(location.search).get("lang") !== "en")
      ? "de"
      : "en";
  const originalText = new WeakMap<Node, TranslationPair>(),
    originalAttr = new WeakMap<HTMLElement, Record<string, TranslationPair>>();
  const translate = (value: string): string => {
    const key = value.trim(),
      exact = german[key];
    if (exact) return value.replace(key, exact);
    if (key.includes("Indicative range: "))
      return value
        .replace("Indicative range: ", "Richtpreisbereich: ")
        .replace(
          "Midpoint used for guidance; not a live offer. Open for evidence.",
          "Mittelwert dient zur Orientierung, kein Live-Angebot. Belege öffnen."
        )
        .replace(
          "Converted overseas reference",
          "Umgerechnete Auslandsreferenz"
        );
    const staleSuffix = " · unverified after 7 days";
    if (key.endsWith(staleSuffix)) {
      const base = key.slice(0, -staleSuffix.length);
      return value.replace(
        key,
        (german[base] || base) + " · nach 7 Tagen ungeprüft"
      );
    }
    let m;
    if ((m = key.match(/^Up to (.+)$/)))
      return value.replace(key, "Bis " + m[1]);
    if ((m = key.match(/^From (.+)$/))) return value.replace(key, "Ab " + m[1]);
    if ((m = key.match(/^Showing (\d+) of (\d+)$/)))
      return value.replace(key, m[1] + " von " + m[2] + " angezeigt");
    if (
      (m = key.match(
        /^(\d+) models displayed · open specifications for source evidence\.$/
      ))
    )
      return value.replace(
        key,
        m[1] + " Modelle angezeigt · technische Daten für Quellen öffnen."
      );
    if ((m = key.match(/^(\d+) models$/)))
      return value.replace(key, m[1] + " Modelle");
    if ((m = key.match(/^(.+) in Motion$/)))
      return value.replace(key, m[1] + " in Bewegung");
    if ((m = key.match(/^Show more (new mobiles|refurbished) ↓$/)))
      return value.replace(
        key,
        m[1] === "new mobiles"
          ? "Weitere neue Smartphones ↓"
          : "Weitere generalüberholte Geräte ↓"
      );
    // Replace full disclosure sentence inside a combined text node.
    for (const k of [
      "At present, ONOCRA has no commission or affiliate arrangements with the selected selling platforms. We provide these links for the convenience of our valued visitors. If any commercial or commission arrangement materialises in the future, we will transparently disclose it before you follow the relevant links.",
      "Some approved seller links may earn ONOCRA a commission. Any such link is expressly labelled before you follow it. Other links are provided without commission, for your convenience.",
    ]) {
      if (value.includes(k)) return value.replace(k, german[k]);
    }
    return value;
  };
  let translationFrame = 0;
  function applyLanguage() {
    if (!root.isConnected) return;
    root.lang = language;
    cards.forEach(card => renderSpec(card));
    if (siteSearchForm)
      siteSearchForm.action = language === "de" ? "/de/search/" : "/search/";
    if (galleryAskForm)
      galleryAskForm.action = language === "de" ? "/de/search/" : "/search/";
    all("[data-gallery-lang]").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.galleryLang === language))
    );
    all("[data-pg-href-en][data-pg-href-de]").forEach(a => {
      const path = language === "de" ? a.dataset.pgHrefDe : a.dataset.pgHrefEn;
      if (path && a.getAttribute("href") !== path) a.setAttribute("href", path);
    });
    Array.from(
      root.querySelectorAll<HTMLAnchorElement>(
        "a[data-onocra-comparison-entry]"
      )
    ).forEach(a => {
      const path = new URL(a.href, location.href);
      if (
        path.origin !== location.origin ||
        !path.pathname.startsWith("/phones/reviews/")
      )
        return;
      if (language === "de") path.searchParams.set("lang", "de");
      else path.searchParams.delete("lang");
      if (a.href !== path.href) a.href = path.href;
    });
    const skip = (el: Element | null) =>
      !el ||
      el.closest(
        "script,style,svg,textarea,[data-gallery-lang],[data-no-translate]"
      );
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (skip(node.parentElement)) continue;
      const current = node.nodeValue || "",
        pair = originalText.get(node);
      const en =
        pair && (current === pair.en || current === pair.de)
          ? pair.en
          : current;
      const de = translate(en);
      if (en !== de) originalText.set(node, { en, de });
      const target = language === "de" ? de : en;
      if (current !== target) node.nodeValue = target;
    }
    for (const el of all("[placeholder],[aria-label],[title]")) {
      if (skip(el)) continue;
      const pairs: Record<string, TranslationPair> = originalAttr.get(el) || {};
      for (const key of ["placeholder", "aria-label", "title"]) {
        const val = el.getAttribute(key);
        if (!val) continue;
        const p = pairs[key];
        const en = p && (val === p.en || val === p.de) ? p.en : val,
          de = translate(en);
        if (en !== de) pairs[key] = { en, de };
        const next = language === "de" ? de : en;
        if (val !== next) el.setAttribute(key, next);
      }
      originalAttr.set(el, pairs);
    }
    all("[data-gallery-lang]").forEach(
      b => (b.title = b.dataset.galleryLang === "de" ? "Deutsch" : "English")
    );
  }
  function scheduleLanguage() {
    if (!translationFrame)
      translationFrame = requestAnimationFrame(() => {
        translationFrame = 0;
        applyLanguage();
      });
  }
  // Single shell: only the gallery rail is rendered; no mutation of other pages.
  const galleryHeader = $("[data-pg-header]");
  const syncHeaderHeight = () => {
    if (galleryHeader)
      root.style.setProperty(
        "--pg-header-height",
        Math.ceil(galleryHeader.getBoundingClientRect().height) + "px"
      );
  };
  syncHeaderHeight();
  // Keep the rail panels exactly level with the associated content as filters,
  // pagination, specs, media, language and viewport geometry change.
  const railSide = $(".pg-side"),
    railContent = $(".pg-content");
  const railMonth = $('[data-pg-rail-panel="month"]'),
    railModels = $('[data-pg-rail-panel="models"]'),
    railSellers = $('[data-pg-rail-panel="sellers"]');
  const railDesktop = matchMedia("(min-width:900px)");
  let railFrame = 0;
  const railVisible = (el: HTMLElement | null | undefined): el is HTMLElement =>
    !!el && el.getClientRects().length > 0;
  function alignRail() {
    railFrame = 0;
    if (
      !root.isConnected ||
      !railSide ||
      !railContent ||
      !railMonth ||
      !railModels ||
      !railSellers
    )
      return;
    const models = $("#gallery-models"),
      caringGuide = $("#caring-guide");
    const monthAnchor = caringGuide || models;
    if (!railDesktop.matches) {
      // Same featured panel, not a duplicate; show above the filters on smaller screens.
      if (models && railMonth.parentElement !== railContent)
        railContent.insertBefore(railMonth, models);
      all("[data-pg-ad-brand]").forEach(panel => (panel.hidden = true));
      railSide.removeAttribute("data-rail-ready");
      return;
    }
    if (railMonth.parentElement !== railSide)
      railSide.insertBefore(railMonth, railModels);
    const sideTop = railSide.getBoundingClientRect().top + railSide.clientTop;
    const modelSections = all("[data-brand-section]").filter(
      el =>
        railVisible(el) &&
        all("[data-shelf]:not([hidden]) [data-card]:not([hidden])", el).some(
          railVisible
        )
    );
    const apple = modelSections.find(el => el.dataset.brandSection === "Apple");
    const adAnchor = apple || modelSections[0];
    for (const panel of all("[data-pg-ad-brand]")) {
      const anchor = modelSections.find(
        el => el.dataset.brandSection === panel.dataset.pgAdBrand
      );
      panel.hidden = !anchor || anchor === adAnchor;
      if (anchor && !panel.hidden) {
        panel.style.top =
          Math.max(
            0,
            Math.round(anchor.getBoundingClientRect().top - sideTop)
          ) + "px";
        panel.style.maxHeight =
          Math.max(0, Math.floor(anchor.getBoundingClientRect().height - 8)) +
          "px";
      }
    }
    const anchors: Record<string, HTMLElement | null | undefined> = {
      month: monthAnchor,
      models: adAnchor,
      sellers: $('[data-directory-market="US"]'),
    };
    for (const [key, panel] of Object.entries({
      month: railMonth,
      models: railModels,
      sellers: railSellers,
    })) {
      const anchor = anchors[key];
      const visible = railVisible(anchor);
      panel.hidden = !visible;
      if (visible)
        railSide.style.setProperty(
          "--pg-rail-" + key + "-top",
          Math.max(
            0,
            Math.round(anchor.getBoundingClientRect().top - sideTop)
          ) + "px"
        );
    }
    if (railVisible(monthAnchor))
      railSide.style.setProperty(
        "--pg-rail-nav-height",
        Math.max(
          0,
          Math.round(monthAnchor.getBoundingClientRect().top - sideTop - 18)
        ) + "px"
      );
    railSide.dataset.railReady = "yes";
  }
  function queueRailAlignment() {
    if (!railFrame) railFrame = requestAnimationFrame(alignRail);
  }
  const railObserver =
    typeof ResizeObserver === "function" && railContent
      ? new ResizeObserver(queueRailAlignment)
      : null;
  if (railObserver && railContent) {
    railObserver.observe(railContent);
    for (const el of all(
      "#caring-guide,#gallery-models,[data-brand-section],[data-directory-market],.pg-opening,.pg-shelf,.pg-filter-panel"
    ))
      railObserver.observe(el);
  }
  const railMutations = railContent
    ? new MutationObserver(queueRailAlignment)
    : null;
  if (railContent)
    railMutations?.observe(railContent, {
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "open"],
    });
  const onGalleryResize = () => {
    const next = rowSize();
    if (next !== page) {
      page = next;
      render();
    }
  };
  window.addEventListener("resize", onGalleryResize, { passive: true });
  window.addEventListener("resize", queueRailAlignment, { passive: true });
  document.fonts?.ready.then(() => {
    if (root.isConnected) queueRailAlignment();
  });
  queueRailAlignment();
  const headerObserver =
    typeof ResizeObserver === "function" && galleryHeader
      ? new ResizeObserver(syncHeaderHeight)
      : null;
  if (headerObserver && galleryHeader) headerObserver.observe(galleryHeader);
  if (!headerObserver) window.addEventListener("resize", syncHeaderHeight);
  all("[data-gallery-lang]").forEach(b =>
    b.addEventListener("click", () => {
      const nextLanguage = b.dataset.galleryLang;
      if (nextLanguage !== "en" && nextLanguage !== "de") return;
      language = nextLanguage;
      const u = new URL(location.href);
      u.searchParams.set("lang", language);
      try {
        history.replaceState(history.state, "", u.href);
      } catch {}
      applyLanguage();
      syncHeaderHeight();
      queueRailAlignment();
    })
  );
  applyLanguage();
  refreshPopularity();
  const observer = new MutationObserver(scheduleLanguage);
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  document.addEventListener(
    "astro:before-swap",
    () => {
      observer.disconnect();
      headerObserver?.disconnect();
      railObserver?.disconnect();
      railMutations?.disconnect();
      window.removeEventListener("resize", queueRailAlignment);
      window.removeEventListener("resize", onGalleryResize);
      if (railFrame) cancelAnimationFrame(railFrame);
      if (!headerObserver)
        window.removeEventListener("resize", syncHeaderHeight);
      if (translationFrame) cancelAnimationFrame(translationFrame);
    },
    { once: true }
  );
})();
