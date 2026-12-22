// Pure session controller. No persistence, analytics or publication authority.
export function createLearningCheckSession(questions, language = "en") {
  if (
    !["en", "de"].includes(language) ||
    !Array.isArray(questions) ||
    questions.length < 3 ||
    questions.length > 5 ||
    !questions.every(
      q =>
        q &&
        ["yes", "no"].includes(q.correctAnswer) &&
        typeof q.prompt?.[language] === "string" &&
        q.prompt[language].trim() &&
        ["yes", "no"].every(
          a =>
            typeof q.feedback?.[a]?.[language] === "string" &&
            q.feedback[a][language].trim()
        )
    )
  ) {
    throw new Error("Invalid learning session");
  }

  const items = questions.map(q => ({
    prompt: q.prompt[language],
    correctAnswer: q.correctAnswer,
    feedback: {
      yes: q.feedback.yes[language],
      no: q.feedback.no[language],
    },
  }));
  let index = 0;
  let answers = [];
  let finished = false;

  function snapshot() {
    const current = finished ? null : items[index];
    const answer = current ? answers[index] : undefined;
    return {
      total: items.length,
      position: finished ? null : index + 1,
      answered: answers.length,
      correct: answers.filter((a, i) => a === items[i].correctAnswer).length,
      finished,
      prompt: current?.prompt ?? null,
      answer: answer ?? null,
      feedback: answer ? current.feedback[answer] : null,
      isCorrect: answer ? answer === current.correctAnswer : null,
    };
  }

  return {
    snapshot,
    answer(value) {
      if (
        finished ||
        answers[index] !== undefined ||
        !["yes", "no"].includes(value)
      ) {
        throw new Error("Invalid learning answer");
      }
      answers.push(value);
      return snapshot();
    },
    next() {
      if (finished || answers[index] === undefined) {
        throw new Error("Answer the current question first");
      }
      if (index + 1 === items.length) finished = true;
      else index += 1;
      return snapshot();
    },
    finish() {
      finished = true;
      return snapshot();
    },
    restart() {
      index = 0;
      answers = [];
      finished = false;
      return snapshot();
    },
  };
}
