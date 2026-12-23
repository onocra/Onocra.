// SMD-03: read-only diagnostic. No adapter, credential, content or spending capability.
export const PLATFORMS = Object.freeze(["facebook", "instagram", "youtube", "pinterest"]);
export const HOLDS = Object.freeze({
  writes_enabled: 0,
  ingest_enabled: 0,
  organic_enabled: 0,
  paid_enabled: 0,
  metrics_enabled: 0,
  suspended: 1,
});
const FLAGS = Object.freeze(Object.fromEntries(Object.entries(HOLDS).map(([key, value]) => [
  "SMD_" + key.toUpperCase(), value === 1 ? "true" : "false",
])));
const TABLES = Object.freeze({
  sm_schema: ["component", "version"],
  sm_phase: ["phase", "first_month", "last_month", "state"],
  sm_account: ["account_id", "platform", "phase", "state", "capability_verified", "publish_mode", "row_version"],
  sm_control: ["key", "value"],
});

const queryRows = async (db, sql) => {
  const result = await db.prepare(sql).all();
  if (!Array.isArray(result?.results)) throw new Error("Unverified result");
  return result.results;
};

export async function inspectSocialMedia(env) {
  const flags = Object.entries(FLAGS).map(([name, safe]) => ({
    name, held: env[name] === undefined || env[name] === safe,
  }));
  const state = {
    binding: "missing",
    schemaReady: false,
    phasesReady: false,
    accountsReady: false,
    controlsHeld: false,
    flagsHeld: flags.every(flag => flag.held),
    flags,
    ready: false,
  };
  const db = env.SOCIAL_MEDIA_DB;
  if (!db) return state;
  if (db === env.REVIEW_DB || db === env.CONTENT_ANALYTICS_DB) {
    return { ...state, binding: "shared" };
  }
  state.binding = "present";
  try {
    // Reject known unrelated schemas even when provided through a different binding object.
    const objects = await queryRows(db, "SELECT name FROM sqlite_master WHERE type='table'");
    const names = new Set(objects.map(row => row.name));
    if (["review_admin_sessions", "content_analytics_daily", "dg_editorial_events"].some(name => names.has(name))) {
      return { ...state, binding: "shared" };
    }
    for (const [name, columns] of Object.entries(TABLES)) {
      if (!names.has(name)) return state;
      // Compile-time allowlisted identifiers only. No input from the request.
      const info = await queryRows(db, `PRAGMA table_info("${name}")`);
      if (!columns.every(column => info.some(row => row.name === column))) return state;
    }
    const version = await queryRows(db, "SELECT component,version FROM sm_schema LIMIT 2");
    state.schemaReady = version.length === 1 && version[0].component === "SMD-03" && version[0].version === 1;
    if (!state.schemaReady) return state;
    const phases = await queryRows(db, "SELECT phase,first_month,last_month,state FROM sm_phase ORDER BY phase LIMIT 4");
    state.phasesReady = phases.length === 3 && phases.every((p, i) =>
      p.phase === i + 1 && p.first_month === i * 2 + 1 && p.last_month === i * 2 + 2 && p.state === "held");
    const accounts = await queryRows(db, "SELECT account_id,platform,phase,state,capability_verified,publish_mode,row_version FROM sm_account LIMIT 5");
    state.accountsReady = accounts.length === PLATFORMS.length && PLATFORMS.every(platform => {
      const matches = accounts.filter(a => a.platform === platform);
      if (matches.length !== 1) return false;
      const a = matches[0];
      return a.account_id === "SMD-AR-" + platform && a.phase === 1 && a.state === "planned" &&
        a.capability_verified === 0 && a.publish_mode === "held" && a.row_version === 1;
    });
    const controls = await queryRows(db, "SELECT key,value FROM sm_control LIMIT 7");
    state.controlsHeld = controls.length === Object.keys(HOLDS).length && Object.entries(HOLDS).every(([key,value]) =>
      controls.filter(row => row.key === key && row.value === value).length === 1);
    state.ready = state.schemaReady && state.phasesReady && state.accountsReady && state.controlsHeld && state.flagsHeld;
    return state;
  } catch {
    // Never leak raw SQL errors, database data or binding values.
    return { ...state, ready: false, binding: "unverified" };
  }
}
