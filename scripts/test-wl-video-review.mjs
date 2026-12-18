
import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

import {
  onRequest,
} from "../functions/admin/diagnosticsguides-video-review.js";

import {
  buildEditorialInventory,
  editorialRevision,
} from "../functions/admin/diagnosticsguides.js";

test("Authenticated multimedia evidence workflow", async () => {
  const sqlite = new DatabaseSync(":memory:");

  try {
    sqlite.exec(
      readFileSync(
        new URL(
          "./sql/dg-multimedia-evidence-v1.sql",
          import.meta.url
        ),
        "utf8"
      )
    );

    const csrf = "a".repeat(64);
    const origin = "https://onocra.com";
    const route = "/admin/diagnosticsguides-video-review";

    const row = buildEditorialInventory(true).find(
      item => item.kind === "Video"
    );

    assert.ok(row);

    const revision = await editorialRevision();
    const today = new Date().toISOString().slice(0, 10);

    const next = new Date(`${today}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 30);

    const url = origin + route + "?" +
      new URLSearchParams({ key: row.key });

    const env = {
      REVIEW_ADMIN_PASSWORD:
        "test-password-for-local-validation",

      DG_EDITORIAL_WRITES_ENABLED: "true",
      DG_MULTIMEDIA_EVIDENCE_WRITES_ENABLED: "true",

      REVIEW_DB: {
        prepare(sql) {
          return {
            bind(...args) {
              return {
                first: async () => {
                  assert.match(
                    sql,
                    /review_admin_sessions/i
                  );

                  return {
                    csrf,
                    expires_at: 9999999999,
                  };
                },

                all: async () => ({
                  success: true,
                  results: sqlite.prepare(sql).all(...args),
                }),

                run: async () => ({
                  success: true,
                  meta: {
                    changes: Number(
                      sqlite.prepare(sql).run(...args).changes
                    ),
                  },
                }),
              };
            },
          };
        },
      },
    };

    const headers = {
      Cookie: "__Host-onocra-review-admin=" + csrf,
      Origin: origin,
    };

    const fields = {
      key: row.key,
      revision,
      expected: "0",
      policy: "VCC-V1.0",
      requirement: "VC-01",
      decision: "pass",
      evidence: "Synthetic test evidence only",
      reviewedOn: today,
      nextReviewOn: next.toISOString().slice(0, 10),
      csrf,
    };

    const get = (authenticated = true) =>
      onRequest({
        request: new Request(url, {
          headers: authenticated ? headers : {},
        }),
        env,
      });

    const post = (
      overrides = {},
      requestHeaders = headers
    ) =>
      onRequest({
        request: new Request(url, {
          method: "POST",
          headers: requestHeaders,
          body: new URLSearchParams({
            ...fields,
            ...overrides,
          }),
        }),
        env,
      });

    const count = () =>
      sqlite.prepare(
        "SELECT COUNT(*) AS total FROM dg_multimedia_evidence_events"
      ).get().total;

    assert.equal((await get(false)).status, 401);

    assert.equal(
      (await post({}, { Origin: origin })).status,
      401
    );

    assert.equal(
      (await post({ csrf: "b".repeat(64) })).status,
      403
    );

    assert.equal(
      (await post({}, {
        ...headers,
        Origin: "https://example.com",
      })).status,
      403
    );

    env.DG_MULTIMEDIA_EVIDENCE_WRITES_ENABLED = "false";

    assert.equal((await post()).status, 403);

    const disabled = await get();

    assert.equal(disabled.status, 200);
    assert.match(
      await disabled.text(),
      /Recording is currently disabled/
    );

    env.DG_MULTIMEDIA_EVIDENCE_WRITES_ENABLED = "true";
    env.DG_EDITORIAL_WRITES_ENABLED = "false";

    assert.equal((await post()).status, 403);

    env.DG_EDITORIAL_WRITES_ENABLED = "true";

    assert.equal(
      (await post({ key: "unknown-video" })).status,
      404
    );

    assert.equal(
      (await post({ revision: "b".repeat(64) })).status,
      409
    );

    assert.equal(
      (await post({ evidence: "" })).status,
      400
    );

    assert.equal(
      (await post({ requirement: "VC-99" })).status,
      400
    );

    assert.equal(count(), 0);

    const before = await get();

    assert.equal(before.status, 200);

    const html = await before.text();

    assert.match(html, /Record review evidence/);
    assert.match(html, /Save evidence/);
    assert.match(html, /Held/);

    const saved = await post();

    assert.equal(saved.status, 303);
    assert.match(
      saved.headers.get("Location"),
      /diagnosticsguides-video-review/
    );

    assert.equal(count(), 1);

    assert.equal((await post()).status, 409);
    assert.equal(count(), 1);

    const after = await get();

    assert.equal(after.status, 200);

    const reviewed = await after.text();

    assert.match(reviewed, /Current evidence passed/);
    assert.match(reviewed, /Synthetic test evidence only/);
    assert.match(reviewed, /Held/);

    const withdrawn = await post({
      expected: "1",
      decision: "withdraw",
      evidence: "Synthetic withdrawal test",
    });

    assert.equal(withdrawn.status, 303);
    assert.equal(count(), 2);

    const latest = await get();

    assert.equal(latest.status, 200);

    const latestHtml = await latest.text();

    assert.match(latestHtml, /Latest decision: withdraw/);
    assert.match(latestHtml, /Held/);
    assert.match(
      latest.headers.get("Cache-Control"),
      /no-store/
    );

  } finally {
    sqlite.close();
  }
});
