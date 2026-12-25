const PAGE_SIZE = 10;
const $ = (id) => document.getElementById(id);
let page = 0;
let searchTerm = "";
let requestNo = 0;

function el(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

const percent = (value) => value === null ? "-" : `${value}%`;

function row(values) {
  const tr = el("tr");
  tr.append(...values.map(value => el("td", value)));
  return tr;
}

function emptyRow(text, columns) {
  const tr = el("tr");
  const td = el("td", text, "text-secondary");
  td.colSpan = columns;
  tr.append(td);
  return tr;
}

function showError(error) {
  $("pageMessage").textContent = error.message;
  $("pageMessage").classList.remove("d-none");
}

// Called by dashboard.js once the admin check has passed
async function loadStudentsPage() {
  await db.rpc("close_expired_attempts");
  await Promise.all([loadSubjectStats(), loadStudents()]);
}

async function loadSubjectStats() {
  const { data, error } = await db.from("subject_performance").select("*").order("subject_name");
  if (error) return showError(error);

  $("subjectRows").replaceChildren(...(data.length
    ? data.map(s => row([s.subject_name, s.attempts, percent(s.average), percent(s.best)]))
    : [emptyRow("No completed exams yet.", 4)]));
}

async function loadStudents() {
  const thisRequest = ++requestNo;
  const from = page * PAGE_SIZE;
  let query = db.from("student_performance").select("*", { count: "exact" });
  if (searchTerm) {
    query = query.ilike("search_text", `%${searchTerm.replace(/[\\%_]/g, "\\$&")}%`);
  }
  const { data, count, error } = await query.order("student_code").range(from, from + PAGE_SIZE - 1);

  if (thisRequest !== requestNo) return;
  if (error) return showError(error);

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  $("studentCount").textContent = `Students (${count})`;
  $("pageInfo").textContent = `Page ${page + 1} of ${totalPages}`;
  $("prevBtn").disabled = page === 0;
  $("nextBtn").disabled = page + 1 >= totalPages;

  if (!data.length) {
    $("studentRows").replaceChildren(
      emptyRow(searchTerm ? "No students match your search." : "No students have registered yet.", 7));
    return;
  }

    $("studentRows").replaceChildren(...data.map(student => {
    const tr = row([student.student_code, student.full_name, student.attempts,
      percent(student.average), percent(student.best),
      student.approved ? "Approved" : "Pending"]);

    const actions = el("td", "", "text-nowrap");
    const addButton = (label, style, onClick) => {
      const button = el("button", label, `btn btn-sm ${style} me-2`);
      button.type = "button";
      button.addEventListener("click", onClick);
      actions.append(button);
    };

    if (!student.approved) {
      addButton("Approve", "btn-success", async () => {
        const { error } = await db.from("students").update({ approved: true })
          .eq("user_id", student.user_id).select().single();
        if (error) return showError(error);
        loadStudents();
      });
      addButton("Delete", "btn-outline-danger", async () => {
        const ok = await confirmAction({
          title: "Delete pending student",
          message: `Delete ${student.full_name} (${student.student_code})? This cannot be undone.`,
          confirmLabel: "Delete"
        });
        if (!ok) return;
        const { error } = await db.rpc("delete_pending_student", { target: student.user_id });
        if (error) return showError(error);
        page = 0;
        loadStudents();
      });
    }
    addButton("History", "btn-outline-primary", () => openHistory(student));

    tr.append(actions);
    return tr;
  }));
}

async function openHistory(student) {
  const element = el("div", "", "modal fade");
  element.tabIndex = -1;
  element.innerHTML = `
    <div class="modal-dialog modal-lg modal-dialog-scrollable">
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title h5"></h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body">Loading history…</div>
      </div>
    </div>`;
  element.querySelector(".modal-title").textContent = `${student.full_name} (${student.student_code})`;
  const body = element.querySelector(".modal-body");

  document.body.append(element);
  const modal = new bootstrap.Modal(element);
  element.addEventListener("hidden.bs.modal", () => {
    modal.dispose();
    element.remove();
  });
  modal.show();

  const { data, error } = await db.from("exam_attempts")
    .select("*").eq("student_id", student.user_id).order("started_at", { ascending: false });

  if (error) return body.textContent = error.message;
  if (!data.length) return body.textContent = "No exam attempts yet.";
  body.replaceChildren(historyTable(data));
}

function historyTable(attempts) {
  const wrapper = el("div", "", "table-responsive");
  const table = el("table", "", "table");
  const head = el("tr");
  head.append(...["Date taken", "Subject", "Score", "Percentage"].map(t => el("th", t)));

  const rows = attempts.map(a => {
    const done = a.submitted_at !== null;
    return row([
      new Date(a.started_at).toLocaleString(),
      a.subject_name,
      done ? `${a.score}/${a.total_questions}` : "Not submitted",
      done ? `${Math.round(100 * a.score / a.total_questions)}%` : "-"
    ]);
  });

  table.append(head, ...rows);
  wrapper.append(table);
  return wrapper;
}

let searchTimer;
$("studentSearch").addEventListener("input", (event) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    searchTerm = event.target.value.trim();
    page = 0;
    loadStudents();
  }, 300);
});
$("prevBtn").addEventListener("click", () => { page--; loadStudents(); });
$("nextBtn").addEventListener("click", () => { page++; loadStudents(); });