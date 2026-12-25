async function openExamSettings(subject) {
  const [bank, saved] = await Promise.all([
    db.from("questions").select("*", { count: "exact", head: true }).eq("subject_id", subject.id),
    db.from("exam_settings").select("*").eq("subject_id", subject.id).maybeSingle()
  ]);
  const loadError = bank.error || saved.error;
  if (loadError) return showMessage("danger", loadError.message || "Settings could not be loaded.");
  if (bank.count === 0) return showMessage("warning", `Add questions to ${subject.name} first.`);

  const element = document.createElement("div");
  element.className = "modal fade";
  element.tabIndex = -1;
  element.innerHTML = `
    <div class="modal-dialog modal-dialog-centered">
      <form class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title h5"></h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body">
          <div class="alert alert-danger d-none" role="alert"></div>
          <label for="duration" class="form-label">Duration (minutes)</label>
          <input id="duration" type="number" class="form-control mb-3" min="1" max="300" required>
          <label for="questionCount" class="form-label">Questions per exam</label>
          <input id="questionCount" type="number" class="form-control" min="1" required>
          <div class="form-text"></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save settings</button>
        </div>
      </form>
    </div>`;

  const duration = element.querySelector("#duration");
  const questionCount = element.querySelector("#questionCount");
  const errorBox = element.querySelector(".alert");
  const submit = element.querySelector('[type="submit"]');

  element.querySelector(".modal-title").textContent = `${subject.name} exam settings`;
  element.querySelector(".form-text").textContent = `Questions in the bank: ${bank.count}`;
  questionCount.max = Math.min(bank.count, 1000);
  duration.value = saved.data?.duration_minutes ?? "";
  questionCount.value = saved.data?.question_count ?? "";

  document.body.append(element);
  const modal = new bootstrap.Modal(element);
  element.addEventListener("hidden.bs.modal", () => {
    modal.dispose();
    element.remove();
  });

  element.querySelector("form").addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    const { error } = await db.from("exam_settings").upsert({
      subject_id: subject.id,
      duration_minutes: Number(duration.value),
      question_count: Number(questionCount.value)
    });
    submit.disabled = false;

    if (error) {
      errorBox.textContent = error.message;
      errorBox.classList.remove("d-none");
      return;
    }
    modal.hide();
    showMessage("success", `${subject.name} exam settings saved.`);
  });

  modal.show();
}