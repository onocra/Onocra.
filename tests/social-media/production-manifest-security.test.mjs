
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { buildEvidenceManifest } from "../../scripts/build-production-evidence.mjs";

const script = fileURLToPath(
  new URL("../../scripts/build-production-evidence.mjs", import.meta.url)
);

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "onocra-security-"));
  t.after(() => rm(root, { recursive: true, force: true }));

  await mkdir(join(root, "dist"));
  await mkdir(join(root, "public"));
  await writeFile(join(root, "dist", "index.html"), "ONOCRA");

  function git(args) {
    execFileSync("git", args, { cwd: root, stdio: "pipe" });
  }

  git(["init"]);
  git(["config", "user.name", "ONOCRA Test"]);
  git(["config", "user.email", "test@example.invalid"]);
  git(["config", "commit.gpgsign", "false"]);
  git(["commit", "--allow-empty", "-m", "Test fixture"]);

  return root;
}

function run(root, output) {
  return spawnSync(process.execPath, [script, output], {
    cwd: root,
    encoding: "utf8",
  });
}

for (const output of [
  "dist/evidence.json",
  "public/evidence.json",
  "public/private/evidence.json",
  "dist/../public/evidence.json",
]) {
  test(`Rejects public output: ${output}`, async t => {
    const root = await fixture(t);
    const result = run(root, output);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /outside public output|Resolved output directory is public/);
  });
}

test("Private diagnostic manifest remains held", async t => {
  const root = await fixture(t);
  const result = run(root, "evidence.json");
  assert.equal(result.status, 0, result.stderr);

  const manifest = JSON.parse(
    await readFile(join(root, "evidence.json"), "utf8")
  );

  assert.equal(manifest.pageCount, 1);
  assert.equal(manifest.verificationStatus, "held");
  assert.equal(manifest.productionVerified, false);
  assert.equal(manifest.distributionAllowed, false);
});

test("Existing manifest cannot be overwritten", async t => {
  const root = await fixture(t);
  const output = join(root, "evidence.json");

  await writeFile(output, "Existing evidence");

  assert.equal(run(root, "evidence.json").status, 1);
  assert.equal(await readFile(output, "utf8"), "Existing evidence");
});

test("Rejects linked build directories", async t => {
  const root = await fixture(t);

  await symlink(
    join(root, "public"),
    join(root, "dist", "linked"),
    process.platform === "win32" ? "junction" : "dir"
  );

  await assert.rejects(
    buildEvidenceManifest({
      distDirectory: join(root, "dist"),
      commitSha: "a".repeat(40),
    }),
    /Symbolic links are not permitted/
  );
});

test("Rejects linked public output directories", async t => {
  const root = await fixture(t);

  await symlink(
    join(root, "public"),
    join(root, "alias"),
    process.platform === "win32" ? "junction" : "dir"
  );

  const result = run(root, "alias/evidence.json");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Resolved output directory is public/);
});


test("Filesystem containment rejects sibling directories", async t => {
  const { within } = await import(
    "../../scripts/build-production-evidence.mjs"
  );

  const root = await fixture(t);

  assert.equal(
    within(join(root, "dist"), join(root, "public")),
    false
  );

  assert.equal(
    within(join(root, "dist"), join(root, "dist", "index.html")),
    true
  );
});

test("Filesystem containment handles different drive roots", async () => {
  const { within } = await import(
    "../../scripts/build-production-evidence.mjs"
  );

  if (process.platform === "win32") {
    assert.equal(
      within("D:\\ONOCRA\\dist", "C:\\Temp\\evidence.json"),
      false
    );

    assert.equal(
      within("D:\\ONOCRA\\dist", "D:\\ONOCRA\\dist\\evidence.json"),
      true
    );
  } else {
    assert.equal(
      within("/workspace/dist", "/tmp/evidence.json"),
      false
    );

    assert.equal(
      within("/workspace/dist", "/workspace/dist/evidence.json"),
      true
    );
  }
});
