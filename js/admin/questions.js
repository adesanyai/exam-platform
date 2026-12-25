const PAGE_SIZE = 10;
const LETTERS = ["A", "B", "C", "D"];
const subjectId = new URLSearchParams(window.location.search).get("subject");
const $ = (id) => document.getElementById(id);

let page = 0;
let editingId = null;
let shownCount = 0;
let codePrefix = "";

$("optionFields").innerHTML = LETTERS.map((letter, i) => `
  <div class="input-group mb-2">
    <div class="input-group-text">
      <input class="form-check-input mt-0 me-2" type="radio" name="correct" value="${i}"
             aria-label="Option ${letter} is correct" required>${letter}
    </div>
    <input class="form-control option-input" maxlength="500" aria-label="Option ${letter}"
           ${i < 2 ? "required" : 'placeholder="Optional"'}>
  </div>`).join("");

const optionInputs = [...document.querySelectorAll(".option-input")];
const radios = [...document.querySelectorAll('input[name="correct"]')];

function showMessage(type, text) {
  $("questionMessage").className = `alert alert-${type}`;
  $("questionMessage").textContent = text;
}

function makeElement(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function resetForm() {
  editingId = null;
  $("questionForm").reset();
  $("formTitle").textContent = "Add question";
  $("saveBtn").textContent = "Add question";
  $("cancelBtn").classList.add("d-none");
}

function startEdit(question) {
  resetForm();
  editingId = question.id;
  $("questionText").value = question.question_text;
  question.options.forEach((option, i) => optionInputs[i].value = option);
  radios[question.correct_index].checked = true;
  $("formTitle").textContent = `Edit ${question.question_code}`;
  $("saveBtn").textContent = "Save changes";
  $("cancelBtn").classList.remove("d-none");
  $("questionText").focus();
}

// Called by dashboard.js once the admin check has passed
async function loadQuestionPage() {
  if (!subjectId) {
    showMessage("warning", "No subject selected. Go back and choose one.");
    return;
  }
  const { data, error } = await db.from("subjects")
    .select("name, code_prefix").eq("id", subjectId).maybeSingle();

  if (error || !data) {
    showMessage("danger", error?.message || "That subject no longer exists.");
    return;
  }
  codePrefix = data.code_prefix;
  $("pageTitle").textContent = `${data.name} question bank`;
  $("workspace").classList.remove("d-none");
  await loadQuestions();
}

let searchTerm = "";
let requestNo = 0;

async function loadQuestions() {
  const thisRequest = ++requestNo;
  const from = page * PAGE_SIZE;

  let query = db.from("questions")
    .select("*", { count: "exact" })
    .eq("subject_id", subjectId);

  if (searchTerm) {
    const compact = searchTerm.replace(/[^a-z0-9]/gi, "");
    const looksLikeId = new RegExp(`^${codePrefix}(q\\d*)?$`, "i").test(compact);

    if (looksLikeId) {
        const fullId = /q\d+$/i.test(compact.slice(codePrefix.length));
        query = query.ilike("question_code", fullId ? compact : `${compact}%`);
    } else {
        const safe = searchTerm.replace(/[\\%_]/g, "\\$&");
        query = query.ilike("search_text", `%${safe}%`);
    }
 }

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (thisRequest !== requestNo) return; // a newer search has started
  if (error) return showMessage("danger", error.message);

  shownCount = data.length;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  $("listCount").textContent = searchTerm ? `Matches (${count})` : `Questions (${count})`;
  $("pageInfo").textContent = `Page ${page + 1} of ${totalPages}`;
  $("prevBtn").disabled = page === 0;
  $("nextBtn").disabled = page + 1 >= totalPages;

  if (count === 0) {
    $("questionList").replaceChildren(makeElement("li", "list-group-item text-secondary",
      searchTerm ? "No questions match your search." : "No questions yet. Add the first one."));
    return;
  }

  $("questionList").replaceChildren(...data.map(question => {
    const item = makeElement("li", "list-group-item d-flex gap-3");

    const body = makeElement("div", "flex-grow-1 text-break");
    const title = makeElement("p", "fw-semibold mb-2", question.question_text);
    title.style.whiteSpace = "pre-wrap";
    body.append(title);

    question.options.forEach((option, i) => {
      const correct = i === question.correct_index;
      body.append(makeElement("div", correct ? "text-success fw-semibold" : "",
        `${LETTERS[i]}. ${option}${correct ? " (correct)" : ""}`));
    });

    const side = makeElement("div", "d-flex flex-column align-items-end gap-2");
    const code = makeElement("span", "badge text-bg-light border", question.question_code);
    const actions = makeElement("div", "d-flex gap-2");
    const edit = makeElement("button", "btn btn-sm btn-outline-secondary", "Edit");
    const remove = makeElement("button", "btn btn-sm btn-outline-danger", "Delete");
    edit.type = remove.type = "button";
    edit.addEventListener("click", () => startEdit(question));
    remove.addEventListener("click", () => deleteQuestion(question));
    actions.append(edit, remove);
    side.append(code, actions);

    item.append(body, side);
    return item;
  }));
}

async function deleteQuestion(question) {
  const confirmed = await confirmAction({
    title: "Delete question",
    message: `Delete this question: ${question.question_code}? This cannot be undone.`,
    confirmLabel: "Delete"
  });
  if (!confirmed) return;

  const { error } = await db.from("questions").delete().eq("id", question.id).select().single();
  if (error) {
    showMessage("danger", error.message);
    return;
  }
  if (editingId === question.id) resetForm();
  if (shownCount === 1 && page > 0) page--;
  showMessage("success", `${question.question_code} deleted.`);
  await loadQuestions();
}

$("questionForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = $("questionText").value.trim();
  const filled = optionInputs
    .map((input, i) => ({ value: input.value.trim(), correct: radios[i].checked }))
    .filter(option => option.value);
  const options = filled.map(option => option.value);
  const correctIndex = filled.findIndex(option => option.correct);

  if (!text || options.length < 2) return showMessage("danger", "Enter a question and at least two options.");
  if (correctIndex === -1) return showMessage("danger", "The correct option cannot be empty.");
  if (new Set(options).size !== options.length) return showMessage("danger", "Options must be different.");

  const values = { subject_id: subjectId, question_text: text, options, correct_index: correctIndex };
  const wasEditing = editingId !== null;
  $("saveBtn").disabled = true;

  const query = wasEditing
    ? db.from("questions").update(values).eq("id", editingId)
    : db.from("questions").insert(values);
  const { data, error } = await query.select().single();
  $("saveBtn").disabled = false;

  if (error) return showMessage("danger", error.message);

  resetForm();
  if (!wasEditing) page = 0;
  showMessage("success", `${data.question_code} ${wasEditing ? "updated" : "added"}.`);
  await loadQuestions();
});

$("cancelBtn").addEventListener("click", resetForm);
$("prevBtn").addEventListener("click", () => { page--; loadQuestions(); });
$("nextBtn").addEventListener("click", () => { page++; loadQuestions(); });
let searchTimer;
$("searchInput").addEventListener("input", (event) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    searchTerm = event.target.value.trim();
    page = 0;
    loadQuestions();
  }, 300);
});