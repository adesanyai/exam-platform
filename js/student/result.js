const $ = (id) => document.getElementById(id);

function el(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function answerCard(answer) {
  const correct = answer.selected_index === answer.correct_index;
  const skipped = answer.selected_index === null;
  const card = el("div", "card card-body mb-3 text-break");

  const top = el("div", "d-flex justify-content-between gap-2 mb-2");
  top.append(
    el("span", `badge ${correct ? "text-bg-success" : "text-bg-danger"}`,
       correct ? "Correct" : skipped ? "Not answered" : "Incorrect"),
    el("span", "badge text-bg-light border", answer.question_code)
  );
  const question = el("p", "fw-semibold", `${answer.position}. ${answer.question_text}`);
  question.style.whiteSpace = "pre-wrap";
  card.append(top, question);

  answer.options.forEach((option, i) => {
    const notes = [];
    if (i === answer.selected_index) notes.push("your answer");
    if (i === answer.correct_index) notes.push("correct answer");
    const style = i === answer.correct_index ? "list-group-item-success"
      : i === answer.selected_index ? "list-group-item-danger" : "";
    card.append(el("div", `list-group-item border rounded mb-1 p-2 ${style}`,
      notes.length ? `${option} (${notes.join(", ")})` : option));
  });
  return card;
}

(async () => {
  try {
    if (!await getStudent()) return window.location.replace("../index.html");

    const attempt = new URLSearchParams(window.location.search).get("attempt");
    const { data, error } = await db.rpc("get_result", { p_attempt: attempt });
    if (error) throw error;

    const skipped = data.answers.filter(a => a.selected_index === null).length;
    $("title").textContent = `${data.subject_name} result`;
    $("date").textContent = new Date(data.submitted_at).toLocaleString();
    $("score").textContent =
      `${data.score}/${data.total} (${Math.round(100 * data.score / data.total)}%)`;
    $("breakdown").textContent =
      `Correct: ${data.score}. Incorrect: ${data.total - data.score - skipped}. Not answered: ${skipped}.`;
    $("answers").replaceChildren(...data.answers.map(answerCard));
    $("result").classList.remove("d-none");
  } catch (error) {
    $("message").textContent = error.message;
    $("message").classList.remove("d-none");
  }
  $("loading").classList.add("d-none");
})();