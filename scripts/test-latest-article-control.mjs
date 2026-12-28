import generatedRegistry from "../functions/_lib/latest-article-register.generated.js";
import assert from "node:assert/strict";
import registry from "../functions/_lib/latest-article-register.json" with { type: "json" };
import { articleInventory, articleAlertCounts } from "../functions/_lib/latest-article-control.js";
import { onRequest } from "../functions/admin/latest-articles.js";

assert.deepEqual(generatedRegistry, registry, "Article registers are out of sync");

// Fixed historical fixtures must not depend on subsequent editorial review events.
const baseline = structuredClone(registry);
for (const record of baseline.records) record.reviewHistory = [];
const historicalCounts = date => {
  const rows = articleInventory(date, baseline);
  const count = status => rows.filter(row => row.status === status).length;
  return { total: rows.length, overdue: count("Overdue"), dueToday: count("Due today"), dueSoon: count("Due soon"), actionRequired: count("Action required"), scheduled: count("Scheduled") };
};
const rows = articleInventory("2026-12-17", baseline);
assert.equal(rows.length, 12);
assert.equal(new Set(rows.map(r=>r.id)).size, 12);
assert.deepEqual(historicalCounts("2026-12-17"), {total:12,overdue:0,dueToday:6,dueSoon:6,actionRequired:0,scheduled:0});
assert.equal(historicalCounts("2026-12-18").overdue, 6);
assert.equal(historicalCounts("2026-12-25").overdue, 12);
assert.equal(rows.filter(r=>r.kind==="published-article").length,1);
assert.equal(rows.find(r=>r.id==="LFA-002").kind,"hub-article");
assert.equal(articleAlertCounts().total, registry.records.length);
assert.ok(rows.every(r=>r.lastReview===null && r.readingPath.startsWith("/guides/step-3/?zone=read-learn&area=")));
const example=structuredClone(baseline);
example.records[0].reviewHistory.push({date:"2026-12-17",outcome:"verified-no-change",note:"Fixture only"});
let reviewed=articleInventory("2026-12-18",example).find(r=>r.id==="LFA-001");
assert.equal(reviewed.nextDue,"2026-12-24");
assert.equal(reviewed.status,"Due soon");
example.records[0].reviewHistory.push({date:"2026-12-18",outcome:"update-required",note:"Fixture only"});
reviewed=articleInventory("2026-12-18",example).find(r=>r.id==="LFA-001");
assert.equal(reviewed.nextDue,"2026-12-24");
assert.equal(reviewed.status,"Action required");
assert.throws(()=>articleInventory("invalid"));
assert.throws(()=>articleInventory("2026-12-17",{...registry,records:[registry.records[0],registry.records[0]]}));
const origin="https://onocra.com";
const anonymous=await onRequest({request:new Request(origin+"/admin/latest-articles"),env:{}});
assert.equal(anonymous.status,303);
assert.equal(anonymous.headers.get("Location"),"/admin/reviews");
assert.equal((await onRequest({request:new Request(origin+"/admin/latest-articles",{method:"POST"}),env:{}})).status,405);
assert.equal((await onRequest({request:new Request("https://preview.pages.dev/admin/latest-articles"),env:{}})).status,404);
