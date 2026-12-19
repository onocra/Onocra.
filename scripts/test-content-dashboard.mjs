import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/admin/diagnosticsguides-content.js";
import { ADMIN_SECTIONS } from "../functions/_lib/admin-navigation.js";

const route = "https://onocra.com/admin/diagnosticsguides-content";

test("common dashboard is registered in administration navigation", () => {
  assert.equal(
    ADMIN_SECTIONS.filter(row => row.href === "/admin/diagnosticsguides-content").length,
    1
  );
});

test("dashboard rejects other origins and paths", async () => {
  for (const url of ["https://example.com/admin/diagnosticsguides-content", route + "/other"]) {
    const response = await onRequest({ request: new Request(url), env: {} });
    assert.equal(response.status, 404);
  }
});

test("dashboard rejects write methods", async () => {
  const response = await onRequest({
    request: new Request(route, { method: "POST" }),
    env: {},
  });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("Allow"), "GET");
});

test("dashboard does not disclose inventory to anonymous requests", async () => {
  const response = await onRequest({ request: new Request(route), env: {} });
  assert.ok([401, 503].includes(response.status));
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  assert.match(response.headers.get("X-Robots-Tag"), /noindex/);
  assert.match(response.headers.get("Content-Security-Policy"), /frame-ancestors 'none'/);
  assert.doesNotMatch(await response.text(), /Classification queue/);
});
