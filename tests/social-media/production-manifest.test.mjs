
import test from "node:test";
import assert from "node:assert/strict";

import {
  mkdtemp,
  mkdir,
  writeFile,
  rm,
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";

import {
  buildEvidenceManifest,
  MANIFEST_POLICY,
} from "../../scripts/build-production-evidence.mjs";

const commit = "a".repeat(40);

async function fixture(t, files = {}) {
  const root = await mkdtemp(
    join(tmpdir(), "onocra-manifest-")
  );

  t.after(() =>
    rm(root, {
      recursive: true,
      force: true,
    })
  );

  for (const [name, content] of Object.entries(files)) {
    const target = join(root, name);

    await mkdir(dirname(target), {
      recursive: true,
    });

    await writeFile(target, content);
  }

  return root;
}

async function manifest(root, options = {}) {
  return buildEvidenceManifest({
    distDirectory: root,
    commitSha: commit,
    workingTreeClean: false,
    ...options,
  });
}

test("Manifest uses approved policy version", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  const result = await manifest(root);

  assert.equal(
    result.policyVersion,
    MANIFEST_POLICY
  );
});

test("Build commit is recorded", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  const result = await manifest(root);

  assert.equal(result.commitSha, commit);
});

test("Invalid commit SHA is rejected", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  await assert.rejects(
    manifest(root, {
      commitSha: "invalid",
    }),
    /Invalid build commit SHA/
  );
});

test("Empty build is rejected", async t => {
  const root = await fixture(t);

  await assert.rejects(
    manifest(root),
    /No generated HTML found/
  );
});

test("Non-HTML assets are excluded", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
    "logo.png": "image",
    "style.css": "css",
    "script.js": "javascript",
  });

  const result = await manifest(root);

  assert.equal(result.pageCount, 1);
});

test("Root index maps to homepage", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  const result = await manifest(root);

  assert.equal(result.pages[0].route, "/");
});

test("Nested index maps to directory route", async t => {
  const root = await fixture(t, {
    "phones/gallery/index.html": "Gallery",
  });

  const result = await manifest(root);

  assert.equal(
    result.pages[0].route,
    "/phones/gallery/"
  );
});

test("Standalone HTML retains file route", async t => {
  const root = await fixture(t, {
    "404.html": "Not found",
  });

  const result = await manifest(root);

  assert.equal(
    result.pages[0].route,
    "/404.html"
  );
});

test("English and German routes are classified", async t => {
  const root = await fixture(t, {
    "index.html": "English",
    "de/index.html": "Deutsch",
    "de/phones/index.html": "Telefone",
  });

  const result = await manifest(root);

  assert.deepEqual(
    result.languageCounts,
    { EN: 1, DE: 2 }
  );

  assert.equal(result.pageCount, 3);
});

test("Route language does not verify content language", async t => {
  const root = await fixture(t, {
    "de/index.html": "English fallback",
  });

  const result = await manifest(root);

  assert.equal(
    result.pages[0].routeLanguage,
    "DE"
  );

  assert.equal(
    result.languageContentVerified,
    false
  );
});

test("Page byte length uses actual bytes", async t => {
  const content = "Grüße";

  const root = await fixture(t, {
    "index.html": content,
  });

  const result = await manifest(root);

  assert.equal(
    result.pages[0].byteLength,
    Buffer.byteLength(content)
  );
});

test("Page fingerprint matches HTML bytes", async t => {
  const content = "ONOCRA";

  const root = await fixture(t, {
    "index.html": content,
  });

  const result = await manifest(root);

  const expected = createHash("sha256")
    .update(content)
    .digest("hex");

  assert.equal(
    result.pages[0].contentSha256,
    expected
  );
});

test("Manifest generation is deterministic", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
    "de/index.html": "Deutsch",
  });

  const first = await manifest(root);
  const second = await manifest(root);

  assert.deepEqual(first, second);
});

test("Changed HTML changes manifest fingerprint", async t => {
  const root = await fixture(t, {
    "index.html": "Original",
  });

  const first = await manifest(root);

  await writeFile(
    join(root, "index.html"),
    "Revised"
  );

  const second = await manifest(root);

  assert.notEqual(
    first.manifestSha256,
    second.manifestSha256
  );

  assert.notEqual(
    first.pages[0].contentSha256,
    second.pages[0].contentSha256
  );
});

test("Manifest fingerprint independently validates", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  const result = await manifest(root);

  const payload = {
    policyVersion: result.policyVersion,
    commitSha: result.commitSha,
    workingTreeClean: result.workingTreeClean,
    pageCount: result.pageCount,
    languageCounts: result.languageCounts,
    pages: result.pages,
  };

  const expected = createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");

  assert.equal(
    result.manifestSha256,
    expected
  );
});

test("Routes are sorted and unique", async t => {
  const root = await fixture(t, {
    "z/index.html": "Z",
    "a/index.html": "A",
    "index.html": "Home",
  });

  const result = await manifest(root);

  const routes = result.pages.map(
    page => page.route
  );

  assert.deepEqual(routes, [
    "/",
    "/a/",
    "/z/",
  ]);

  assert.equal(
    new Set(routes).size,
    result.pageCount
  );
});

test("Invalid working tree status is rejected", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  await assert.rejects(
    manifest(root, {
      workingTreeClean: "true",
    }),
    /Invalid working tree status/
  );
});

test("Dirty working tree remains recorded", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  const result = await manifest(root);

  assert.equal(
    result.workingTreeClean,
    false
  );

  assert.equal(
    result.buildProvenanceVerified,
    false
  );
});

test("Clean tree does not establish build provenance", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  const result = await manifest(root, {
    workingTreeClean: true,
  });

  assert.equal(
    result.workingTreeClean,
    true
  );

  assert.equal(
    result.buildProvenanceVerified,
    false
  );
});

test("All operational gates remain blocked", async t => {
  const root = await fixture(t, {
    "index.html": "Home",
  });

  const result = await manifest(root);

  assert.equal(
    result.verificationStatus,
    "held"
  );

  for (const field of [
    "buildProvenanceVerified",
    "inventoryCompletenessVerified",
    "languageContentVerified",
    "providerAuthenticated",
    "productionVerified",
    "contentVerified",
    "baselineAcceptanceAllowed",
    "publicationEventAllowed",
    "distributionAllowed",
    "databaseWritesAllowed",
  ]) {
    assert.equal(result[field], false);
  }
});
