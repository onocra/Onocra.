// Commercial review plan. Dates are proposed review dates, not activation deadlines.
export const COMMERCIAL_PLAN = Object.freeze([
  {
    id: "ADV-001",
    title: "Google AdSense",
    phase: "Launch",
    role: "Primary",
    activity: "Review status, account eligibility, ads.txt and policy readiness; no auto ads.",
    source: "https://support.google.com/adsense/answer/1346295",
    firstDue: "2026-12-22",
    days: 7,
    owner: "Commercial owner"
  },
  {
    id: "ADV-002",
    title: "Media.net",
    phase: "Launch",
    role: "Complementary",
    activity: "Confirm Pakistan publisher eligibility, payout, contextual formats, EN/DE/US/UK/DE demand and coexistence.",
    source: "https://www.media.net/ads/publisher-program/",
    firstDue: "2026-12-28",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-003",
    title: "Journey by Mediavine",
    phase: "Growth",
    role: "Managed alternative",
    activity: "Check 5,000 monthly qualifying-country sessions, domain ≥4 months, GA4 and contract; US/UK/DE qualify.",
    source: "https://www.journeymv.com/",
    firstDue: "2027-01-11",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-004",
    title: "Infolinks",
    phase: "Growth",
    role: "Conditional complementary",
    activity: "Check current publisher and payment rules; no minimum stated. Reject notification-like, overlay or in-text ads in guidance.",
    source: "https://www.infolinks.com/",
    firstDue: "2027-01-11",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-005",
    title: "Raptive",
    phase: "Established",
    role: "Managed alternative",
    activity: "Check ≥25,000 monthly pageviews, domain ≥6 months and qualifying geography (50% at 25k–99,999, 40% at ≥100k); GA4/contract.",
    source: "https://help.raptive.com/hc/en-us/articles/360032840891-Who-is-eligible-for-Raptive",
    firstDue: "2027-01-25",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-006",
    title: "Mediavine",
    phase: "Mature",
    role: "Managed alternative",
    activity: "Check ≥$5,000 annual advertising revenue, quality, Google standing and contract.",
    source: "https://www.mediavine.com/application-requirements/",
    firstDue: "2027-01-25",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-007",
    title: "EthicalAds",
    phase: "Established",
    role: "Specialist alternative",
    activity: "Check developer audience, ≥50,000 monthly pageviews, placement and page exclusivity.",
    source: "https://www.ethicalads.io/publishers/",
    firstDue: "2027-01-25",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-008",
    title: "Ezoic",
    phase: "Mature",
    role: "Managed alternative",
    activity: "Check ≥250,000 monthly active users; selective Incubator only if appropriate. Verify analytics and contract.",
    source: "https://support.ezoic.com/kb/article/getting-started-ezoics-requirements",
    firstDue: "2027-01-25",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-009",
    title: "Carbon Ads",
    phase: "Established",
    role: "Exclusive alternative",
    activity: "Check developer audience, ≥10,000 monthly pageviews and site exclusivity; not simultaneous AdSense.",
    source: "https://www.carbonads.net/join",
    firstDue: "2027-01-25",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-010",
    title: "Monetag",
    phase: "Reserve",
    role: "Restricted",
    activity: "Verify approved payout and nonintrusive format only; reject popunder, push, vignette and MultiTag.",
    source: "https://monetag.com/",
    firstDue: "2027-01-25",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "ADV-011",
    title: "Monumetric",
    phase: "Reserve",
    role: "Not a current fit",
    activity: "Propel: WordPress/Blogger, 10k–80k PV, 6 slots, $99 setup and geography rules; Astro incompatible unless confirmed otherwise.",
    source: "https://www.monumetric.com/propel-program/",
    firstDue: "2027-01-25",
    days: 30,
    owner: "Commercial owner"
  },
  {
    id: "COM-001",
    title: "Traffic and revenue evidence",
    phase: "Launch",
    role: "Analytics",
    activity: "Review aggregate sessions, pageviews, active users and ad revenue separately; country qualification; evidence or unknown. No analytics activation.",
    source: "https://search.google.com/search-console",
    firstDue: "2026-12-28",
    days: 7,
    owner: "Analytics"
  },
  {
    id: "COM-002",
    title: "Safeguarding & ad placement policy",
    phase: "Launch",
    role: "Commercial / editorial",
    activity: "Verify emergency security, children, assessment and paid learning exclusions; no deceptive notification-like ads or disruptive journeys.",
    source: "https://support.google.com/adsense/answer/1346295",
    firstDue: "2026-12-24",
    days: 14,
    owner: "Commercial / editorial"
  },
  {
    id: "COM-003",
    title: "Privacy and consent readiness",
    phase: "Launch",
    role: "Privacy",
    activity: "Verify CMP vendor disclosures, consent gating, withdrawal, US/UK/DE applicability; legal review before activation.",
    source: "https://support.google.com/adsense/answer/13554116",
    firstDue: "2026-12-24",
    days: 14,
    owner: "Privacy"
  },
  {
    id: "COM-004",
    title: "Pakistan payout and terms",
    phase: "Launch",
    role: "Finance",
    activity: "Review registration eligibility, payment methods/fees, taxes, identity requirements and exclusivity before signing; record provider evidence.",
    source: "",
    firstDue: "2026-12-28",
    days: 30,
    owner: "Finance"
  },
  {
    id: "COM-005",
    title: "Astro and ad quality pilot",
    phase: "Growth",
    role: "Engineering",
    activity: "Review placement isolation, mobile UX, accessibility, performance, ad quality, ads.txt and rollback in test environment; no live tags.",
    source: "",
    firstDue: "2027-01-11",
    days: 14,
    owner: "Engineering"
  },
  {
    id: "COM-006",
    title: "Owner commercial release decision",
    phase: "Launch",
    role: "Owner",
    activity: "Review all gates, contractual terms and owner approval separately; recording a review cannot activate ads or authorize spend.",
    source: "",
    firstDue: "2027-01-04",
    days: 7,
    owner: "Owner"
  },
  {
    id: "COM-007",
    title: "Affiliate and owned products",
    phase: "Growth",
    role: "Commercial",
    activity: "Review affiliate disclosure, independent ranking, approved adult checkout and premium release controls; no sales activation.",
    source: "",
    firstDue: "2027-01-11",
    days: 14,
    owner: "Commercial"
  },
  {
    id: "COM-008",
    title: "Advertising performance and risk",
    phase: "Growth",
    role: "Commercial",
    activity: "Review net RPM, complaints, revenue reconciliation, policy flags and consent; no inferred baseline while unavailable.",
    source: "",
    firstDue: "2027-01-11",
    days: 7,
    owner: "Commercial"
  }
]);
