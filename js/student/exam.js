const $ = (id) => document.getElementById(id);
const attemptId = new URLSearchParams(window.location.search).get("attempt");
const unsaved = new Set();

let questions = [];
let current = 0;
let endTime = 0;
let timerId;
let submitting = false;
let lastAutoTry = 0;
let saveQueue = Promise.resolve();
let advanceTimer;

function showError(text) {
  $("message").textContent = text;
  $("message").classList.remove("d-none");
}

function showDone() {
  clearInterval(timerId);
  window.location.replace(`result.html?attempt=${attemptId}`);
}

clearTimeout(advanceTimer);
function render() {
  const question = questions[current];
  $("questionNumber").textContent = `Question ${current + 1} of ${questions.length}`;
  $("questionText").textContent = question.question_text;

  $("options").replaceChildren(...question.options.map((option, i) => {
    const label = document.createElement("label");
    label.className = "list-group-item d-flex gap-3 text-break";
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "answer";
    radio.className = "form-check-input flex-shrink-0";
    radio.checked = question.selected_index === i;
    let tapped = false;
    label.addEventListener("pointerup", () => { tapped = true; });
    radio.addEventListener("change", () => {
    question.selected_index = i;
        saveAnswer(question);
        renderNavigator();
        clearTimeout(advanceTimer);
        if (tapped && current < questions.length - 1) {
            advanceTimer = setTimeout(() => { current++; render(); }, 350);
        }
    });
    const text = document.createElement("span");
    text.textContent = option;
    label.append(radio, text);
    return label;
  }));

  $("prevBtn").disabled = current === 0;
  $("nextBtn").disabled = current === questions.length - 1;
  renderNavigator();
}

function renderNavigator() {
  $("navigator").replaceChildren(...questions.map((question, i) => {
    const button = document.createElement("button");
    const answered = question.selected_index !== null;
    button.type = "button";
    button.textContent = i + 1;
    button.className = `btn btn-sm ${i === current ? "btn-primary"
      : answered ? "btn-secondary" : "btn-outline-secondary"}`;
    button.setAttribute("aria-label", `Question ${i + 1}, ${answered ? "answered" : "not answered"}`);
    button.addEventListener("click", () => { current = i; render(); });
    return button;
  }));
}

// Saves run one after another, so a later choice is never overwritten by an earlier one
function saveAnswer(question) {
  unsaved.add(question);
  $("saveStatus").textContent = "Saving…";
  saveQueue = saveQueue.then(async () => {
    const value = question.selected_index;
    const { error } = await db.rpc("save_answer", {
      p_attempt: attemptId, p_position: question.position, p_selected: value
    });
    if (!error && question.selected_index === value) unsaved.delete(question);
    $("saveStatus").textContent = error
      ? "Not saved. Check your connection." : "Answer saved.";
  });
}

async function submitExam(timeUp) {
  if (submitting) return;
  submitting = true;
  $("questionBox").disabled = true;
  $("submitBtn").disabled = true;

  await saveQueue;
  unsaved.forEach(saveAnswer);
  await saveQueue;

  let problem = unsaved.size && !timeUp ? "Some answers are not saved." : "";
  if (!problem) {
    const { error } = await db.rpc("submit_exam", { p_attempt: attemptId });
    if (!error) return showDone();
    problem = error.message;
  }

  showError(`${problem} Check your connection and try again.`);
  submitting = false;
  $("submitBtn").disabled = false;
  $("questionBox").disabled = Date.now() >= endTime;
}

function tick() {
  const left = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
  const minutes = Math.floor(left / 60);
  $("timer").textContent = `${minutes}:${String(left % 60).padStart(2, "0")}`;

  if (left === 0 && Date.now() - lastAutoTry > 5000) {
    lastAutoTry = Date.now();
    document.querySelectorAll(".modal.show")
      .forEach(m => bootstrap.Modal.getInstance(m)?.hide());
    submitExam(true);
  }
}

$("prevBtn").addEventListener("click", () => { current--; render(); });
$("nextBtn").addEventListener("click", () => { current++; render(); });
$("submitBtn").addEventListener("click", async () => {
  const unanswered = questions.filter(q => q.selected_index === null).length;
  const ok = await confirmAction({
    title: "Submit exam",
    message: unanswered
      ? `Unanswered questions: ${unanswered}. Submit anyway?`
      : "You cannot change your answers after submitting.",
    cancelLabel: "Keep working",
    confirmLabel: "Submit",
    confirmStyle: "btn-primary"
  });
  if (ok) submitExam(false);
});

(async () => {
  try {
    if (!await getStudent()) return window.location.replace("../index.html");

    const { data, error } = await db.rpc("get_exam", { p_attempt: attemptId });
    if (error) throw error;

    $("examTitle").textContent = data.subject_name;
    if (data.submitted) return showDone();

    questions = data.questions;
    endTime = Date.now() + data.remaining_seconds * 1000;
    $("loading").classList.add("d-none");
    $("exam").classList.remove("d-none");
    render();
    tick();
    timerId = setInterval(tick, 500);
  } catch (error) {
    $("loading").classList.add("d-none");
    showError(error.message);
  }
})();