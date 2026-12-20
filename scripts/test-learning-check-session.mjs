import assert from "node:assert/strict";
import { createLearningCheckSession } from "../src/lib/diagnosticsguides/learningCheckSession.mjs";
import { mountLearningCheck } from "../src/lib/diagnosticsguides/learningCheckInterface.mjs";

const questions = Array.from({ length: 3 }, (_, i) => ({
  prompt: { en: "Fixture " + i, de: "Testfrage " + i },
  correctAnswer: i === 1 ? "no" : "yes",
  feedback: {
    yes: { en: "Yes feedback", de: "Ja Rückmeldung" },
    no: { en: "No feedback", de: "Nein Rückmeldung" },
  },
  editorialStatus: "draft",
  publication: "held",
}));

const session = createLearningCheckSession(questions);
assert.equal(session.snapshot().position, 1);
assert.equal(session.snapshot().answered, 0);
assert.throws(() => session.next());
assert.throws(() => session.answer("unknown"));
assert.equal(session.answer("yes").isCorrect, true);
assert.throws(() => session.answer("yes"));
assert.equal(session.next().position, 2);
assert.equal(session.answer("yes").isCorrect, false);
assert.equal(session.next().position, 3);
assert.equal(session.answer("yes").correct, 2);
assert.equal(session.next().finished, true);
assert.equal(session.snapshot().answered, 3);
assert.throws(() => session.next());
assert.throws(() => session.answer("no"));
assert.equal(session.restart().answered, 0);
assert.equal(session.finish().finished, true);
assert.equal(session.snapshot().correct, 0);
assert.equal(session.restart().position, 1);

const german = createLearningCheckSession(questions, "de");
assert.equal(german.snapshot().prompt, "Testfrage 0");
assert.equal(german.answer("no").feedback, "Nein Rückmeldung");
assert.throws(() => createLearningCheckSession(questions, "fr"));
assert.throws(() => createLearningCheckSession(questions.slice(0, 2)));
assert.throws(() => createLearningCheckSession([...questions, ...questions]));
assert.equal(mountLearningCheck(null, questions), false);
assert.equal(mountLearningCheck({ dataset: { publication: "held" } }, questions), false);
assert.equal(mountLearningCheck({ dataset: { publication: "released" } }, questions), false);
process.stdout.write("PASS: learning session lifecycle, bilingual feedback and interface holds\n");
