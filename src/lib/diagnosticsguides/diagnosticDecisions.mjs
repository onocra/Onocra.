// Server-side editorial evaluation; not a public release mechanism.
const ACTIONS = new Set([
  "stop",
  "isolate",
  "bank",
  "credentials",
  "specialist",
]);
const ORDER = ["stop", "isolate", "bank", "credentials", "specialist"];

export function evaluateDiagnosticAnswers(registry, topicKey, answers = {}) {
  const matches = registry.records.filter(
    record => record.topicKey === topicKey
  );
  if (matches.length !== 1)
    throw new Error("Unknown or duplicate diagnostic topic");
  const record = matches[0];
  const ids = new Set(record.questions.map(question => question.id));
  if (ids.size !== record.questions.length)
    throw new Error("Duplicate diagnostic question");
  for (const [id, answer] of Object.entries(answers)) {
    if (!ids.has(id) || !["yes", "no", "unknown"].includes(answer))
      throw new Error("Invalid diagnostic answer");
  }
  const selected = new Set();
  const add = actions => {
    if (!Array.isArray(actions)) throw new Error("Invalid action mapping");
    for (const action of actions) {
      if (!ACTIONS.has(action)) throw new Error("Unknown diagnostic action");
      selected.add(action);
    }
  };
  add(record.always);
  for (const question of record.questions) {
    for (const choice of ["yes", "no", "unknown"]) {
      if (
        !Array.isArray(question[choice]) ||
        question[choice].some(action => !ACTIONS.has(action))
      )
        throw new Error("Invalid conditional action mapping");
    }
    const answer = Object.hasOwn(answers, question.id)
      ? answers[question.id]
      : "unknown";
    add(question[answer]);
  }
  return {
    topicKey,
    publication: "held",
    complete: record.questions.every(question =>
      Object.hasOwn(answers, question.id)
    ),
    actions: ORDER.filter(action => selected.has(action)),
  };
}

// Editorial preview only: callers must not serialize this result publicly.
export function resolveDraftActions(result, registry, language) {
  if (result.publication !== "held" || registry.publication !== "held")
    throw new Error("Diagnostic publication boundary violated");
  if (!["en", "de"].includes(language))
    throw new Error("Unsupported diagnostic language");
  for (const id of ACTIONS) {
    const entry = registry.actions[id];
    if (
      !entry ||
      ["en", "de"].some(
        lang => typeof entry[lang] !== "string" || !entry[lang].trim()
      )
    )
      throw new Error("Incomplete bilingual action: " + id);
  }
  return result.actions.map(id => {
    if (!ACTIONS.has(id)) throw new Error("Unknown diagnostic action");
    return { id, text: registry.actions[id][language] };
  });
}
