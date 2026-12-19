// Guidance preferences only; never identity, age verification or consent.
export const PROFILE_OPTIONS = Object.freeze({
  audience: Object.freeze(["elderly", "households", "parents-guardians", "youth-16-plus", "general-adults", "none"]),
  level: Object.freeze(["foundation", "intermediate", "advanced", "help-me-choose"]),
  learningMode: Object.freeze(["read", "watch", "both"]),
});

export const DEFAULT_PROFILE = Object.freeze({
  audience: "none",
  level: "help-me-choose",
  learningMode: "both",
});

export function validateVisitorProfile(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const keys = Object.keys(input);
  if (keys.length !== 3 || keys.some(key => !Object.hasOwn(PROFILE_OPTIONS, key))) return null;
  const profile = {};
  for (const [key, options] of Object.entries(PROFILE_OPTIONS)) {
    if (!Object.hasOwn(input, key) || !options.includes(input[key])) return null;
    profile[key] = input[key];
  }
  return Object.freeze(profile);
}

// No preference is deliberately not converted to an unrestricted audience.
// Retrieval must resolve an appropriate audience separately.
export function visitorProfileContext(input) {
  const preferences = validateVisitorProfile(input);
  if (!preferences) return null;
  return {
    preferences,
    audienceResolved: preferences.audience !== "none",
    youthSafeguardingRequired: preferences.audience === "youth-16-plus",
    publicationAuthorized: false,
  };
}
