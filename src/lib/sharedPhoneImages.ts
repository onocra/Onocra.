import type { Device } from "@/data/devices";
import { devices } from "@/data/devices";
import { applePhones } from "@/data/applePhones";
import { resolvePhoneId } from "@/data/phoneSelectionV19";
import { samsungReference } from "@/lib/samsungEvidenceBridge";
import { focusBrands, sharedPhoneCatalogue } from "@/lib/sharedPhoneCatalogue";
import { existsSync, readdirSync } from "node:fs";
import { resolve, sep } from "node:path";

const catalogue = sharedPhoneCatalogue(devices, new Date().getUTCFullYear());

const root = resolve(process.cwd(), "public");
const isImage = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\/phones\/(?:apple|samsung|google|motorola|nothing|xiaomi)\/[A-Za-z0-9_.%-]+\.(?:png|jpe?g|webp|avif)$/i.test(
    s
  );
export function exists(s: string) {
  try {
    const p = resolve(root, "." + decodeURIComponent(s));
    return p.startsWith(root + sep) && existsSync(p);
  } catch {
    return false;
  }
}
// ONOCRA_GAL03_EXACT_IMAGES — only unique, exact model identities, never a similar model.
const gal03Normalize = (value: string) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]/g, "");
function gal03Keys(d: Device): Set<string> {
  const brand = gal03Normalize(d.brand);
  const keys = [d.id, d.name].map(gal03Normalize);
  return new Set(
    keys
      .flatMap(k => [
        k,
        k.startsWith(brand) ? k.slice(brand.length) : brand + k,
      ])
      .filter(Boolean)
  );
}
const gal03Owners = new Map<string, Set<string>>();
for (const model of catalogue) {
  for (const key of gal03Keys(model)) {
    const ownerKey = model.brand.toLowerCase() + ":" + key;
    const owners = gal03Owners.get(ownerKey) ?? new Set<string>();
    owners.add(model.id);
    gal03Owners.set(ownerKey, owners);
  }
}
const gal03Files = new Map<string, string[]>();
function gal03ExactImages(d: Device): string[] {
  const brand = d.brand.toLowerCase();
  // Preserve the verified Apple/Samsung mappings; only recover the other four brands.
  if (!["google", "motorola", "nothing", "xiaomi"].includes(brand)) return [];
  if (!gal03Files.has(brand)) {
    let urls: string[] = [];
    try {
      const dir = resolve(root, "phones", brand);
      urls = readdirSync(dir, { withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(
          entry =>
            "/phones/" +
            brand +
            "/" +
            encodeURIComponent(entry.name).replace(
              /[!'()*]/g,
              ch => "%" + ch.charCodeAt(0).toString(16).toUpperCase()
            )
        )
        .filter(path => isImage(path) && exists(path));
    } catch {
      /* Missing brand folder: keep honest placeholder. */
    }
    gal03Files.set(brand, urls);
  }
  const keys = gal03Keys(d);
  const matches = (gal03Files.get(brand) ?? []).filter(path => {
    const name = decodeURIComponent(path.split("/").pop() ?? "");
    const stem = name
      .replace(/\.onocra-optimized\.webp$/i, "")
      .replace(/\.(png|jpe?g|webp|avif)$/i, "");
    const key = gal03Normalize(stem);
    const owners = gal03Owners.get(brand + ":" + key);
    return keys.has(key) && owners?.size === 1 && owners.has(d.id);
  });
  return matches.sort(
    (a, b) =>
      Number(b.endsWith(".onocra-optimized.webp")) -
        Number(a.endsWith(".onocra-optimized.webp")) || a.localeCompare(b)
  );
}

export function imagePaths(d: Device) {
  // Explicit model slug from the source catalogue, not guessed from the name or variant.
  const a =
    d.brand === "Apple"
      ? applePhones.find(p => p.slug === resolvePhoneId(d.id))
      : undefined;
  const s = d.brand === "Samsung" ? samsungReference(d.id) : undefined;
  const explicit = [
    d.image,
    a?.image,
    s?.slug ? "/phones/samsung/" + s.slug + ".png" : undefined,
    a?.slug ? "/phones/apple/" + a.slug + ".png" : undefined,
  ].filter(isImage);
  // For every approved brand, the stable catalogue ID doubles as the upload filename.
  // Canonical model assets are discovered only if the exact file exists in public/.
  const folder = focusBrands.find(b => b === d.brand)?.toLowerCase();
  const canonical =
    folder &&
    /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(d.id) &&
    !d.id.includes("..")
      ? ["png", "webp", "jpg", "jpeg", "avif"]
          .flatMap(ext => {
            const path = "/phones/" + folder + "/" + d.id + "." + ext;
            return [path + ".onocra-optimized.webp", path];
          })
          .filter(p => isImage(p) && exists(p))
      : [];
  const candidates: string[] = [];
  for (const path of [...explicit, ...canonical]) {
    const originalPath = path.replace(/\.onocra-optimized\.webp$/i, "");
    const base = originalPath.replace(/\.(png|jpe?g|webp|avif)$/i, "");
    for (const p of [
      originalPath + ".onocra-optimized.webp",
      base + ".onocra-optimized.webp",
      path,
      originalPath,
      base + ".png",
      base + ".webp",
      base + ".jpg",
      base + ".jpeg",
    ])
      if (isImage(p) && !candidates.includes(p)) candidates.push(p);
  }
  const found = candidates.filter(exists);
  // Existing verified paths always win; recover exact filename aliases only if missing.
  if (!found.length) found.push(...gal03ExactImages(d));
  // If a runtime cannot inspect public/, still try the exact catalogue PNG URL.
  // Never substitute a different model photograph.
  return found.length ? found : [...new Set([...explicit, ...candidates])];
}
