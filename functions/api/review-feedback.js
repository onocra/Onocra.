// CREATE: functions/api/review-feedback.js
// Cloudflare Pages Function V1.1 — explicit HTTP method dispatcher.
// Replace the existing API file; no database or page changes are required.
// Bind D1 as REVIEW_DB. Set REVIEW_FEEDBACK_ENABLED=true only after the
// database migration, privacy notice and moderation workflow are ready.
const ROUND = "opening-2026-12-a1-s1";
const MODELS = new Set(["a1", "s1"]);
const COOKIE = "__Secure-onocra-review-participant";
const MAX_BYTES = 8192;
const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-ONOCRA-Review-API": "1.1",
};
function json(body, status = 200, cookie) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, ...(cookie ? { "Set-Cookie": cookie } : {}) },
  });
}
const enabled = env => env.REVIEW_FEEDBACK_ENABLED === "true" && !!env.REVIEW_DB;
const localeOk = locale => locale === "en" || locale === "de";
const fail = (code, status = 400) => json({ok:false,code},status);
function userCookie(request) {
  const match = (request.headers.get("Cookie") || "").split(";").map(v=>v.trim()).find(v=>v.startsWith(COOKIE+"="));
  const value = match?.slice(COOKIE.length+1);
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : undefined;
}
async function hash(value) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)))].map(n=>n.toString(16).padStart(2,"0")).join("");
}
async function safeRead(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty");
  const chunks = [];
  let count = 0;
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    count += value.byteLength;
    if (count > MAX_BYTES) { await reader.cancel(); throw new Error("large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(count);
  let offset = 0;
  for (const chunk of chunks) {bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}
async function getReadiness({env}) {
  if (!enabled(env)) return json({ready:false,version:"1.1"},503);
  try {
    await env.REVIEW_DB.prepare("SELECT id FROM review_feedback LIMIT 1").all();
    await env.REVIEW_DB.prepare("SELECT email FROM review_subscribers LIMIT 1").all();
    return json({ready:true,version:"1.1"});
  } catch { return json({ready:false,version:"1.1"},503); }
}
async function submitFeedback({request,env}) {
  if (!enabled(env)) return fail("unavailable",503);
  // Require same-origin browser submissions. No cross-origin data collection.
  if (request.headers.get("Origin") !== new URL(request.url).origin) return fail("origin",403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type") || "")) return fail("content-type",415);
  if (Number(request.headers.get("Content-Length")) > MAX_BYTES) return fail("too-large",413);
  let data;
  try { data=await safeRead(request); } catch {return fail("invalid-body");}
  if (!data || typeof data !== "object" || Array.isArray(data) || data.consent !== true || !localeOk(data.locale)) return fail("invalid-consent");
  const db=env.REVIEW_DB;
  try {
    if (data.kind === "subscribe") {
      const email=typeof data.email==="string" ? data.email.trim().toLowerCase() : "";
      if (!email || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("invalid-email");
      // This stores an email request, NOT a verified or active mailing-list membership.
      // Return equivalent responses for new and existing emails to avoid enumeration.
      await db.prepare("INSERT OR IGNORE INTO review_subscribers(email,locale,status,consent_version) VALUES(?,?,'pending_confirmation','v1')").bind(email,data.locale).run();
      return json({ok:true,status:"pending_confirmation"},201);
    }
    if (!["poll","comment"].includes(data.kind) || data.round!==ROUND ||
        !["male","female","prefer-not-to-say"].includes(data.gender) ||
        !["uk","usa","germany","others"].includes(data.residency)) return fail("invalid-fields");
    if (!MODELS.has(data.choice) && !(data.kind==="poll"&&data.choice==="unsure")) return fail("invalid-choice");
    const comment=typeof data.comment==="string"?data.comment.trim():"";
    if (comment.length>700 || data.kind==="comment"&&!comment) return fail("invalid-comment");

    // Random browser identifier, generated only after active consent.
    // Raw IP addresses and email addresses are not stored with review feedback.
    // This controls repeat votes in one browser, not unique real-world persons.
    const prior=userCookie(request);
    const token=prior || crypto.randomUUID();
    const participant=await hash(token);
    const cookie=prior?undefined:COOKIE+"="+token+"; Path=/api/review-feedback; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict";
    const id=crypto.randomUUID();
    if(data.kind==="poll"){
      const inserted=await db.prepare("INSERT OR IGNORE INTO review_feedback(id,round_id,participant_hash,kind,choice,gender,residency,comment,locale,status,consent_version) VALUES(?,?,?,?,?,?,?,?,?,'pending','v1')")
        .bind(id,ROUND,participant,data.kind,data.choice,data.gender,data.residency,comment,data.locale).run();
      if(inserted.meta?.changes!==1) return json({ok:false,code:"already-voted"},409,cookie);
    } else {
      // Atomic conditional insert limits one browser to three comments per round.
      const inserted=await db.prepare("INSERT INTO review_feedback(id,round_id,participant_hash,kind,choice,gender,residency,comment,locale,status,consent_version) SELECT ?,?,?,?,?,?,?,?,?,'pending','v1' WHERE (SELECT COUNT(*) FROM review_feedback WHERE round_id=? AND participant_hash=? AND kind='comment') < 3")
        .bind(id,ROUND,participant,data.kind,data.choice,data.gender,data.residency,comment,data.locale,ROUND,participant).run();
      if(inserted.meta?.changes!==1) return json({ok:false,code:"comment-limit"},429,cookie);
    }
    return json({ok:true,status:"pending",id},201,cookie);
  } catch {
    // Do not leak raw database errors or submitted data.
    return fail("storage-unavailable",503);
  }
}


// A single method-agnostic Pages Function export makes HTTP dispatch explicit.
// Do not export separate onRequestGet/onRequestPost handlers alongside this.
export async function onRequest(context) {
  switch (context.request.method.toUpperCase()) {
    case "GET": return getReadiness(context);
    case "POST": return submitFeedback(context);
    case "HEAD": {
      const result = await getReadiness(context);
      return new Response(null, { status: result.status, headers: result.headers });
    }
    default:
      return new Response(JSON.stringify({ok:false,code:"method-not-allowed"}), {
        status: 405,
        headers: {...headers, "Allow":"GET, HEAD, POST"},
      });
  }
}
