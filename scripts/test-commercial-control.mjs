import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { COMMERCIAL_PLAN } from "../functions/_lib/commercial-plan.js";
import { commercialRows, commercialSummary, inspectCommercial, recordCommercial } from "../functions/_lib/commercial-control.js";
import { onRequest } from "../functions/admin/commercial.js";
import { ORIGIN } from "../functions/_lib/content-analytics.js";

const now = Date.parse("2026-12-22T15:00:00Z");
const row = (events, date = now) => commercialRows(events, date).find(r => r.id === "ADV-001");
function database() {
  const sql = new DatabaseSync(":memory:");
  const db = {
    prepare(query) {
      const stmt = sql.prepare(query);
      return {
        bind(...args) {
          return {
            all: async () => ({ results: stmt.all(...args) }),
            run: async () => ({ meta: stmt.run(...args) }),
            first: async () => stmt.get(...args),
          };
        },
      };
    },
  };
  return { sql, db };
}

test("19 unique scheduled activities, including all 11 partners", () => {
  assert.equal(COMMERCIAL_PLAN.length, 19);
  assert.equal(new Set(COMMERCIAL_PLAN.map(r => r.id)).size, 19);
  assert.equal(COMMERCIAL_PLAN.filter(r => r.id.startsWith("ADV-")).length, 11);
  assert.ok(COMMERCIAL_PLAN.every(r => Date.parse(r.firstDue) && r.days > 0));
  const { total, ...counts } = commercialSummary([], now);
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), total);
  assert.equal(row([], now).alert, "due");
  assert.equal(row([], now + 86400000).alert, "overdue");
  assert.equal(row([], now - 7 * 86400000).alert, "upcoming");
  assert.equal(row([], now - 8 * 86400000).alert, "scheduled");
});

test("waiting advances check; unresolved action persists", () => {
  const events = [{ event_id: 1, task_id: "ADV-001", outcome: "waiting", created_at: now / 1000, note: "Eligibility pending" }];
  assert.equal(row(events).due, "2026-12-29");
  events.push({ ...events[0], event_id: 2, outcome: "action-required" });
  assert.equal(row(events).alert, "action-required");
  assert.equal(row(events).due, "2026-12-29");
});

test("SQLite migration, history, stale revision and validation", async () => {
  const { sql, db } = database();
  assert.equal((await inspectCommercial(db)).ready, false);
  sql.exec(readFileSync(new URL("./sql/commercial-review-v1.sql", import.meta.url), "utf8"));
  assert.equal((await inspectCommercial(db)).ready, true);
  assert.equal(await recordCommercial(db, "ADV-001", "waiting", "Eligibility pending", 0, now), true);
  assert.equal(await recordCommercial(db, "ADV-001", "reviewed", "Eligibility verified", 0, now), false);
  assert.equal(await recordCommercial(db, "INVALID", "reviewed", "Eligibility verified", 0, now), false);
  assert.equal(await recordCommercial(db, "ADV-001", "reviewed", "short", 1, now), false);
  assert.equal(await recordCommercial(db, "ADV-001", "action-required", "Check policy again", 1, now), true);
  const registry = await inspectCommercial(db);
  assert.equal(registry.events.length, 2);
  assert.equal(row(registry.events).alert, "action-required");
  assert.throws(() => sql.exec("DELETE FROM commercial_review_events"));
  assert.throws(() => sql.exec("UPDATE commercial_review_events SET note='changed note'"));
  sql.close();
});

test("private route rejects anonymous and cross-origin requests", async () => {
  const { sql, db } = database();
  const url = ORIGIN + "/admin/commercial";
  const result = await onRequest({ request: new Request(url), env: {} });
  assert.equal(result.status, 303);
  assert.equal(result.headers.get("Location"), "/admin/reviews");
  const bad = await onRequest({ request: new Request("https://example.com/admin/commercial"), env: {} });
  assert.equal(bad.status, 404);
  sql.exec("CREATE TABLE review_admin_sessions(token_hash TEXT, csrf TEXT, expires_at INTEGER)");
  const password = "test-password-at-least-24-characters";
  const token = "a".repeat(64);
  const csrf = "b".repeat(64);
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hash = Buffer.from(await crypto.subtle.sign("HMAC", key, enc.encode("session:" + token))).toString("hex");
  sql.prepare("INSERT INTO review_admin_sessions VALUES(?,?,?)").run(hash, csrf, Math.floor(Date.now()/1000)+3600);
  const env = { REVIEW_ADMIN_PASSWORD: password, REVIEW_DB: db };
  const headers = { Cookie: "__Host-onocra-review-admin=" + token };
  const read = await onRequest({ request: new Request(url, { headers }), env });
  assert.equal(read.status, 200);
  assert.match(await read.text(), /Review storage setup pending/);
  sql.exec(readFileSync(new URL("./sql/commercial-review-v1.sql", import.meta.url), "utf8"));
  const active = await onRequest({ request: new Request(url, { headers }), env });
  assert.match(await active.text(), /Advertising activation held/);
  const form = new URLSearchParams({ csrf, task: "ADV-001", outcome: "waiting", note: "Eligibility pending", expected: "0" });
  const cross = await onRequest({ request: new Request(url, { method: "POST", body: form, headers: { ...headers, Origin: "https://example.com" } }), env });
  assert.equal(cross.status, 403);
  const post = await onRequest({ request: new Request(url, { method: "POST", body: form, headers: { ...headers, Origin: ORIGIN } }), env });
  assert.equal(post.status, 303);
  assert.equal((await inspectCommercial(db)).events.length, 1);
  sql.close();
});
