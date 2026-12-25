const $ = (id) => document.getElementById(id);

function el(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function showError(error) {
  console.error(error);
  $("message").textContent = `Dashboard error: ${error.message}`;
  $("message").classList.remove("d-none");
}

async function loadExamSubjects() {
  $("subjectList").replaceChildren(el("p", "text-secondary", "Loading exams…"));
  const { data, error } = await db.rpc("list_exam_subjects");
  if (error) {
    $("subjectList").replaceChildren();
    return showError(error);
  }
  if (!data.length) {
    $("subjectList").replaceChildren(el("p", "text-secondary", "No exams are available yet."));
    return;
  }

  $("subjectList").replaceChildren(...data.map(subject => {
    const column = el("div", "col-md-6 col-lg-4");
    const card = el("div", "card h-100");
    const body = el("div", "card-body d-flex flex-column");
    const details = `${subject.question_count} questions, ${subject.duration_minutes} minutes`;
    const button = el("button", "btn btn-primary mt-auto", "Select exam");
    button.type = "button";
    button.addEventListener("click", () => selectExam(subject, details));

    body.append(
      el("h3", "h5", subject.name),
      el("p", "text-secondary", subject.description),
      el("p", "small", details),
      button
    );
    card.append(body);
    column.append(card);
    return column;
  }));
}

// The exam itself is connected here in Stage 7C
async function selectExam(subject, details) {
  const ok = await confirmAction({
    title: subject.name,
    message: `This exam has ${details}. The timer keeps running if you leave. If you already started it, you will resume.`,
    confirmLabel: "Start exam",
    confirmStyle: "btn-primary"
  });
  if (!ok) return;

  const { data, error } = await db.rpc("start_exam", { p_subject: subject.id });
  if (error) return showError(error);
  window.location.href = `exam.html?attempt=${data}`;
}

async function loadHistory() {
  await db.rpc("close_expired_attempts");
  const { data, error } = await db.rpc("get_my_history");
  if (error) return showError(error);
  if (!data.length) {
    $("history").replaceChildren(el("p", "text-secondary", "You have not taken any exams yet."));
    return;
  }

  const groups = new Map();
  data.forEach(a => {
    if (!groups.has(a.subject_name)) groups.set(a.subject_name, []);
    groups.get(a.subject_name).push(a);
  });

  $("history").replaceChildren(...[...groups].map(([name, attempts]) => {
    const card = el("div", "card card-body mb-3");
    const scores = attempts.filter(a => a.submitted_at)
      .map(a => Math.round(100 * a.score / a.total_questions));
    card.append(el("h3", "h6", name));
    if (scores.length) {
      card.append(el("p", "small text-secondary",
        `Latest: ${scores[0]}%. Best: ${Math.max(...scores)}%. Attempts: ${scores.length}.`));
    }

    attempts.forEach(a => {
      const done = a.submitted_at !== null;
      const percent = done ? Math.round(100 * a.score / a.total_questions) : 0;
      const row = el("div", "border-top py-2");
      const line = el("div", "d-flex flex-wrap justify-content-between gap-2");
      const link = el("a", "", done ? "Review" : "Resume");
      link.href = `${done ? "result" : "exam"}.html?attempt=${a.id}`;
      line.append(
        el("span", "", new Date(a.started_at).toLocaleString()),
        el("span", "", done ? `${a.score}/${a.total_questions} (${percent}%)` : "In progress"),
        link
      );

      const track = el("div", "progress mt-1");
      track.style.height = "6px";
      track.setAttribute("aria-hidden", "true");
      const bar = el("div", "progress-bar bg-success");
      bar.style.width = `${percent}%`;
      track.append(bar);

      row.append(line, track);
      card.append(row);
    });
    return card;
  }));
}

(async () => {
  try {
    const student = await getStudent();
    if (!student) return window.location.replace("../index.html");

    $("welcome").textContent = `Welcome, ${student.full_name}`;
    $("studentCode").textContent = student.student_code;
    $("avatar").textContent = student.full_name.charAt(0).toUpperCase();
    $("avatar").title = student.full_name;
    $("avatar").setAttribute("aria-label", `Signed in as ${student.full_name}`);

    $("approvedBadge").classList.toggle("d-none", !student.approved);
    $("pendingNotice").classList.toggle("d-none", student.approved);
    $("examSection").classList.toggle("d-none", !student.approved);
    $("content").classList.remove("d-none");

    await Promise.all([
    student.approved ? loadExamSubjects() : null,
    loadHistory()
    ]);
    } catch (error) {
        showError(error);
    }
})();

$("logoutBtn").addEventListener("click", async () => {
  await db.auth.signOut();
  window.location.replace("../index.html");
});