import { COMMERCIAL_PLAN } from "./commercial-plan.js";

const DAY = 86400000;
export const OUTCOMES = ["reviewed", "waiting", "action-required"];
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const dayStart = ms => Math.floor(ms / DAY) * DAY;
const q = (db, sql, ...args) => db.prepare(sql).bind(...args);

export function commercialRows(events = [], now = Date.now()) {
  const today = dayStart(now);
  const latest = new Map();
  const completed = new Map();
  for (const event of events) {
    if (!latest.has(event.task_id) || latest.get(event.task_id).event_id < event.event_id) {
      latest.set(event.task_id, event);
    }
    if (event.outcome !== "action-required" && (!completed.has(event.task_id) || completed.get(event.task_id).event_id < event.event_id)) {
      completed.set(event.task_id, event);
    }
  }
  return COMMERCIAL_PLAN.map(task => {
    const event = latest.get(task.id);
    const last = completed.get(task.id);
    const due = last ? dayStart(last.created_at * 1000) + task.days * DAY : Date.parse(task.firstDue);
    const daysLeft = (due - today) / DAY;
    const alert = event?.outcome === "action-required" ? "action-required" : daysLeft < 0 ? "overdue" : daysLeft === 0 ? "due" : daysLeft <= 7 ? "upcoming" : "scheduled";
    return { ...task, due: iso(due), daysLeft, alert, head: event?.event_id ?? 0, outcome: event?.outcome ?? "not-reviewed", evidence: event?.note ?? "", last: event ? iso(event.created_at * 1000) : null };
  }).sort((a,b) => Number(b.alert === "action-required") - Number(a.alert === "action-required") || a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}

export function commercialSummary(events = [], now = Date.now()) {
  const rows = commercialRows(events, now);
  const count = state => rows.filter(row => row.alert === state).length;
  return { total: rows.length, actionRequired: count("action-required"), overdue: count("overdue"), due: count("due"), upcoming: count("upcoming"), scheduled: count("scheduled") };
}

export async function inspectCommercial(db) {
  try {
    const objects = (await q(db, "SELECT name,type FROM sqlite_master WHERE tbl_name=?", "commercial_review_events").all()).results ?? [];
    const expected = [["commercial_review_events","table"],["commercial_review_head","index"],["commercial_review_no_update","trigger"],["commercial_review_no_delete","trigger"]];
    if (!expected.every(([name,type]) => objects.some(o => o.name === name && o.type === type))) return { ready: false, events: [] };
    const columns = (await q(db, "PRAGMA table_info(commercial_review_events)").all()).results ?? [];
    if (!["event_id","task_id","outcome","note","created_at"].every(name => columns.some(c => c.name === name))) return { ready: false, events: [] };
    const events = (await q(db, "WITH ranked AS (SELECT event_id,task_id,outcome,note,created_at, ROW_NUMBER() OVER (PARTITION BY task_id ORDER BY event_id DESC) AS recent FROM commercial_review_events) SELECT event_id,task_id,outcome,note,created_at FROM ranked WHERE recent<=20 OR event_id IN (SELECT MAX(event_id) FROM commercial_review_events WHERE outcome!='action-required' GROUP BY task_id) ORDER BY event_id").all()).results ?? [];
    return { ready: true, events };
  } catch {
    return { ready: false, events: [] };
  }
}

// Append only. The compare-and-insert statement rejects a stale browser form atomically.
export async function recordCommercial(db, id, outcome, note, expected, now = Date.now()) {
  if (!COMMERCIAL_PLAN.some(task => task.id === id) || !OUTCOMES.includes(outcome) || typeof note !== "string" || note.trim().length < 10 || note.length > 700 || !Number.isSafeInteger(expected) || expected < 0) return false;
  const result = await q(db, `INSERT INTO commercial_review_events(task_id,outcome,note,created_at)
    SELECT ?,?,?,? WHERE COALESCE((SELECT MAX(event_id) FROM commercial_review_events WHERE task_id=?),0)=?`,
    id, outcome, note.trim(), Math.floor(now / 1000), id, expected).run();
  return result.meta?.changes === 1;
}
