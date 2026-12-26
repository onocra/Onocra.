import { format as formatCliOutput } from 'node:util';

import {
  readdir,
  readFile,
  mkdir,
  writeFile,
  realpath,
} from "node:fs/promises";

import { isAbsolute,
  resolve,
  relative,
  dirname,
  sep,
} from "node:path";

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const MANIFEST_POLICY =
  "ONOCRA-BUILD-EVIDENCE-V1.0";

function sha256(value) {
  return createHash("sha256")
    .update(value)
    .digest("hex");
}

function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function git(args) {
  return execFileSync("git", args, {
    encoding: "utf8",
  }).trim();
}

export function within(root, target) {
  const path = relative(root, target);
  return path === "" || (!isAbsolute(path) && path !== ".." && !path.startsWith(".." + sep));
}

async function collectHtml(root, directory = root) {
  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  const files = [];

  for (const entry of entries) {
    const path = resolve(directory, entry.name);

    if (entry.isSymbolicLink()) {
      throw new Error(
        "Symbolic links are not permitted"
      );
    }

    if (entry.isDirectory()) {
      files.push(
        ...(await collectHtml(root, path))
      );
    } else if (
      entry.isFile() &&
      entry.name.endsWith(".html")
    ) {
      files.push(path);
    }
  }

  return files;
}

function routeFromFile(file) {
  if (file === "index.html") {
    return "/";
  }

  if (file.endsWith("/index.html")) {
    return `/${file.slice(0, -10)}`;
  }

  return `/${file}`;
}

function routeLanguage(route) {
  return route === "/de" ||
    route.startsWith("/de/")
    ? "DE"
    : "EN";
}

export async function buildEvidenceManifest({
  distDirectory,
  commitSha,
  workingTreeClean = false,
}) {
  if (
    typeof commitSha !== "string" ||
    !/^[a-f0-9]{40}$/.test(commitSha)
  ) {
    throw new Error("Invalid build commit SHA");
  }

  if (typeof workingTreeClean !== "boolean") {
    throw new Error("Invalid working tree status");
  }

  const root = await realpath(
    resolve(distDirectory)
  );

  const files = await collectHtml(root);

  if (files.length === 0) {
    throw new Error("No generated HTML found");
  }

  const pages = [];

  for (const path of files) {
    const file = relative(root, path)
      .split(sep)
      .join("/");

    const route = routeFromFile(file);
    const bytes = await readFile(path);

    pages.push({
      file,
      route,
      routeLanguage: routeLanguage(route),
      byteLength: bytes.length,
      contentSha256: sha256(bytes),
    });
  }

  pages.sort((a, b) =>
    compare(a.route, b.route)
  );

  const routes = new Set();

  for (const page of pages) {
    if (routes.has(page.route)) {
      throw new Error("Duplicate generated route");
    }

    routes.add(page.route);
  }

  const payload = {
    policyVersion: MANIFEST_POLICY,
    commitSha,
    workingTreeClean,

    pageCount: pages.length,

    languageCounts: {
      EN: pages.filter(
        page => page.routeLanguage === "EN"
      ).length,

      DE: pages.filter(
        page => page.routeLanguage === "DE"
      ).length,
    },

    pages,
  };

  return {
    ...payload,

    manifestSha256: sha256(
      JSON.stringify(payload)
    ),

    verificationStatus: "held",

    buildProvenanceVerified: false,
    inventoryCompletenessVerified: false,
    languageContentVerified: false,
    providerAuthenticated: false,
    productionVerified: false,
    contentVerified: false,

    baselineAcceptanceAllowed: false,
    publicationEventAllowed: false,
    distributionAllowed: false,
    databaseWritesAllowed: false,
  };
}

async function main() {
  const dist = await realpath(resolve("dist"));

  const output = resolve(
    process.argv[2] ||
      "../ONOCRA-Production-Evidence.json"
  );

  const publicRoot = resolve("public");

  if (
    within(dist, output) ||
    within(publicRoot, output)
  ) {
    throw new Error(
      "Manifest must remain outside public output"
    );
  }

  const parent = dirname(output);

  await mkdir(parent, {
    recursive: true,
  });

  const actualParent = await realpath(parent);

  if (
    within(dist, actualParent) ||
    within(
      await realpath(publicRoot),
      actualParent
    )
  ) {
    throw new Error(
      "Resolved output directory is public"
    );
  }

  const commitSha = git(["rev-parse", "HEAD"]);

  const workingTreeClean =
    git([
      "status",
      "--porcelain",
      "--untracked-files=normal",
    ]) === "";

  const manifest = await buildEvidenceManifest({
    distDirectory: dist,
    commitSha,
    workingTreeClean,
  });

  await writeFile(
    output,
    JSON.stringify(manifest, null, 2) + "\n",
    {
      encoding: "utf8",
      flag: "wx",
    }
  );

  process.stdout.write(formatCliOutput("Production evidence: GENERATED") + "\n");
  process.stdout.write(formatCliOutput("Commit:", manifest.commitSha) + "\n");
  process.stdout.write(formatCliOutput("Pages:", manifest.pageCount) + "\n");
  process.stdout.write(formatCliOutput("Languages:", manifest.languageCounts) + "\n");
  process.stdout.write(formatCliOutput("Clean tree:", manifest.workingTreeClean) + "\n");
  process.stdout.write(formatCliOutput("Manifest:", manifest.manifestSha256) + "\n");
  process.stdout.write(formatCliOutput("Verification: HELD") + "\n");
  process.stdout.write(formatCliOutput("Output:", output) + "\n");
}

if (
  process.argv[1] &&
  import.meta.url ===
    pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch(error => {
    process.stderr.write(formatCliOutput(error.message) + "\n");
    process.exitCode = 1;
  });
}
