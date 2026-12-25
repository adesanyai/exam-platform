// Supabase rejects example/test domains. Use your own domain here if you have one.
const EMAIL_DOMAIN = "students.examportal.app";
const $ = (id) => document.getElementById(id);

function showError(text) {
  $("message").textContent = text;
  $("message").classList.remove("d-none");
}

async function submitWithLoading(form, task) {
  const button = form.querySelector('[type="submit"]');
  const label = button.textContent;
  $("message").classList.add("d-none");
  button.disabled = true;
  button.textContent = "Please wait…";
  try {
    await task();
    window.location.href = "student/dashboard.html";
  } catch (error) {
    console.error(error);
    showError(error.message);
    button.disabled = false;
    button.textContent = label;
  }
}

$("loginForm").addEventListener("submit", (event) => {
  event.preventDefault();
  submitWithLoading(event.target, async () => {
    const { data: email, error } = await db.rpc("student_login_email", { code: $("studentId").value });
    if (error) throw error;
    if (!email) throw new Error("Wrong student ID or password.");

    const result = await db.auth.signInWithPassword({ email, password: $("loginPassword").value });
    if (result.error) throw new Error("Wrong student ID or password.");
  });
});

$("registerForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('[type="submit"]');
  const fullName = $("fullName").value.trim().replace(/\s+/g, " ");
  if (fullName.length < 2) return showError("Enter your full name.");
  if ($("newPassword").value !== $("confirmPassword").value) return showError("The passwords do not match.");

  button.disabled = true;
  const { data: exists, error } = await db.rpc("student_name_exists", { candidate: fullName });
  if (error) {
    button.disabled = false;
    return showError(error.message);
  }

  if (exists) {
    const createAnyway = await confirmAction({
      title: "Account already exists",
      message: "An account with this name has been created before. If it is yours, please sign in. Forgot your student ID? Ask your admin.",
      cancelLabel: "Go to sign in",
      confirmLabel: "I'm a different person",
      confirmStyle: "btn-outline-secondary"
    });
    if (!createAnyway) {
      button.disabled = false;
      form.reset();
      $("switchBtn").click();
      return;
    }
  }

  button.disabled = false;
  submitWithLoading(form, async () => {
    const { data, error } = await db.auth.signUp({
      email: `${crypto.randomUUID()}@${EMAIL_DOMAIN}`,
      password: $("newPassword").value,
      options: { data: { account_type: "student", full_name: fullName } }
    });
    if (error) throw error;
    if (!data.session) throw new Error("Turn off Confirm email in Supabase.");
  });
});

$("switchBtn").addEventListener("click", () => {
  const showRegister = $("registerForm").classList.contains("d-none");
  $("registerForm").classList.toggle("d-none", !showRegister);
  $("loginForm").classList.toggle("d-none", showRegister);
  $("message").classList.add("d-none");
  $("switchBtn").textContent = showRegister
    ? "Already registered? Sign in" : "New student? Create an account";
});

getStudent()
  .then(student => { if (student) window.location.replace("student/dashboard.html"); })
  .catch(console.error);