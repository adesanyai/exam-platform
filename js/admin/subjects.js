const subjectForm = document.getElementById("subjectForm");
const nameInput = document.getElementById("subjectName");
const descriptionInput = document.getElementById("subjectDescription");
const saveBtn = document.getElementById("saveBtn");
const cancelBtn = document.getElementById("cancelBtn");
const subjectList = document.getElementById("subjectList");
const subjectMessage = document.getElementById("subjectMessage");

let editingId = null;

function showMessage(type, text) {
  subjectMessage.className = `alert alert-${type}`;
  subjectMessage.textContent = text;
}

function resetForm() {
  editingId = null;
  subjectForm.reset();
  document.getElementById("formTitle").textContent = "Add subject";
  saveBtn.textContent = "Add subject";
  cancelBtn.classList.add("d-none");
}

function startEdit(subject) {
  editingId = subject.id;
  nameInput.value = subject.name;
  descriptionInput.value = subject.description;
  document.getElementById("formTitle").textContent = "Edit subject";
  saveBtn.textContent = "Save changes";
  cancelBtn.classList.remove("d-none");
  nameInput.focus();
}

function makeButton(label, style, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `btn btn-sm ${style}`;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function listNote(text) {
  const item = document.createElement("li");
  item.className = "list-group-item text-secondary";
  item.textContent = text;
  subjectList.replaceChildren(item);
}

async function loadSubjects() {
  listNote("Loading subjects…");
  const { data, error } = await db.from("subjects").select("*").order("name");

  if (error) {
    listNote("Subjects could not be loaded. Refresh to try again.");
    showMessage("danger", error.message);
    return;
  }
  if (data.length === 0) {
    listNote("No subjects yet. Add your first one using the form.");
    return;
  }

  subjectList.replaceChildren(...data.map(subject => {
    const item = document.createElement("li");
    item.className = "list-group-item d-flex flex-column flex-sm-row justify-content-between align-items-start gap-3";

    const text = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = subject.name;
    const description = document.createElement("div");
    description.className = "text-secondary small";
    description.textContent = subject.description;
    text.append(name, description);

    const actions = document.createElement("div");
    actions.className = "d-flex flex-wrap gap-2";
    actions.append(
     makeButton("Questions", "btn-primary", () => {
        window.location.href = `questions.html?subject=${subject.id}`;
     }),
      makeButton("Settings", "btn-outline-primary", () => openExamSettings(subject)),
      makeButton("Edit", "btn-outline-secondary", () => startEdit(subject)),
      makeButton("Delete", "btn-outline-danger", () => deleteSubject(subject))
    );

    item.append(text, actions);
    return item;
  }));
}

async function deleteSubject(subject) {
  const confirmed = await confirmAction({
    title: "Delete subject",
    message: `Delete "${subject.name}" and all its questions? This cannot be undone.`,
    confirmLabel: "Delete"  
 });
 if (!confirmed) return;

  const { data, error } = await db.from("subjects").delete().eq("id", subject.id).select();

  if (error || data.length === 0) {
    showMessage("danger", error?.message || "The subject was not deleted.");
    return;
  }
  if (editingId === subject.id) resetForm();
  showMessage("success", "Subject deleted.");
  await loadSubjects();
}

subjectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = {
    name: nameInput.value.trim(),
    description: descriptionInput.value.trim()
  };
  if (!values.name) {
    showMessage("danger", "Enter a subject name.");
    return;
  }

  saveBtn.disabled = true;
  const wasEditing = editingId !== null;

  const query = wasEditing
    ? db.from("subjects").update(values).eq("id", editingId)
    : db.from("subjects").insert(values);
  const { error } = await query.select().single();

  saveBtn.disabled = false;

  if (error) {
    // 23505 = duplicate value
    showMessage("danger", error.code === "23505" ? "That subject already exists." : error.message);
    if (!wasEditing && error.code === "23505") resetForm();
    return;
  }

  resetForm();
  showMessage("success", wasEditing ? "Changes saved." : "Subject added.");
  await loadSubjects();
});

cancelBtn.addEventListener("click", resetForm);