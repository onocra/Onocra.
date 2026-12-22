import { createLearningCheckSession } from "./learningCheckSession.mjs";

// Call only with a separately authorized, approved public question bank.
// Held components remain hidden and are never initialized.
export function mountLearningCheck(root, questions) {
  if (!root || root.dataset.publication !== "released") return false;
  if (root.dataset.learningMounted === "true") return false;
  if (
    !Array.isArray(questions) ||
    !questions.every(
      q => q.editorialStatus === "approved" && q.publication === "released"
    )
  )
    return false;

  const de = root.lang === "de";
  const session = createLearningCheckSession(questions, de ? "de" : "en");
  const prompt = root.querySelector("[data-learning-question]");
  const progress = root.querySelector("[data-learning-progress]");
  const feedback = root.querySelector("[data-learning-feedback]");
  const next = root.querySelector("[data-learning-next]");
  const finish = root.querySelector("[data-learning-finish]");
  const restart = root.querySelector("[data-learning-restart]");
  const buttons = [...root.querySelectorAll("[data-learning-answer]")];
  if (
    !prompt ||
    !progress ||
    !feedback ||
    !next ||
    !finish ||
    !restart ||
    buttons.length !== 2
  ) {
    return false;
  }

  function render(state, focus = false) {
    progress.textContent = state.finished
      ? de
        ? "Lernkontrolle beendet"
        : "Learning check finished"
      : (de ? "Frage " : "Question ") +
        state.position +
        (de ? " von " : " of ") +
        state.total;
    prompt.textContent = state.finished
      ? (de ? "Richtig beantwortet: " : "Correct answers: ") +
        state.correct +
        " / " +
        state.answered +
        (de ? ". Beantwortete Fragen: " : ". Questions answered: ") +
        state.answered +
        " / " +
        state.total
      : state.prompt;
    feedback.textContent = state.feedback ?? "";
    for (const button of buttons) {
      button.hidden = state.finished;
      button.disabled = state.answer !== null;
    }
    next.hidden = state.finished || state.answer === null;
    next.textContent =
      state.position === state.total
        ? de
          ? "Abschließen"
          : "Complete learning check"
        : de
          ? "Weiter"
          : "Next";
    finish.hidden = state.finished;
    restart.hidden = !state.finished;
    if (focus) prompt.focus();
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      render(session.answer(button.dataset.learningAnswer));
      next.focus();
    });
  }
  next.addEventListener("click", () => render(session.next(), true));
  finish.addEventListener("click", () => render(session.finish(), true));
  restart.addEventListener("click", () => render(session.restart(), true));
  root.dataset.learningMounted = "true";
  render(session.snapshot());
  root.hidden = false;
  return true;
}
