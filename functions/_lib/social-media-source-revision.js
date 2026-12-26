
export const SOURCE_REVISION_POLICY = "SMD-05B-V1.0";

export function canonicalize(value) {
  if (value === null) return null;

  if (typeof value === "string" ||
      typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Invalid fingerprint number");
    }

    return value;
  }

  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (
    typeof value === "object" &&
    (Object.getPrototypeOf(value) === Object.prototype ||
      Object.getPrototypeOf(value) === null)
  ) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key])])
    );
  }

  throw new Error("Unsupported fingerprint value");
}

export async function sha256(value) {
  const serialized = JSON.stringify(canonicalize(value));

  const bytes = new TextEncoder().encode(serialized);

  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    bytes
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function sourceIdentity({
  sourceSystem,
  sourceId,
  language,
}) {
  if (
    typeof sourceSystem !== "string" ||
    !/^[A-Z][A-Z0-9_-]{0,39}$/.test(sourceSystem)
  ) {
    throw new Error("Invalid source system");
  }

  if (
    typeof sourceId !== "string" ||
    sourceId.length < 1 ||
    sourceId.length > 160 ||
    sourceId !== sourceId.trim() ||
    /[\u0000-\u001f\u007f]/.test(sourceId)
  ) {
    throw new Error("Invalid source identity");
  }

  if (!["EN", "DE"].includes(language)) {
    throw new Error("Invalid source language");
  }

  return JSON.stringify([
    sourceSystem,
    sourceId,
    language,
  ]);
}

export async function materialFingerprint(
  identity,
  approvedMaterial
) {
  const key = sourceIdentity(identity);

  if (
    !approvedMaterial ||
    typeof approvedMaterial !== "object" ||
    Array.isArray(approvedMaterial) ||
    Object.keys(approvedMaterial).length === 0
  ) {
    throw new Error("Material evidence required");
  }

  return sha256({
    policy: SOURCE_REVISION_POLICY,
    identity: key,
    material: approvedMaterial,
  });
}
