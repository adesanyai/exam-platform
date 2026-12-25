const form = document.getElementById("loginForm");
const message = document.getElementById("message");
const loginBtn = document.getElementById("loginBtn");

function showError(text) {
  message.textContent = text;
  message.classList.remove("d-none");
}

// Already signed in as admin? Go straight to the dashboard.
getAdminUser()
  .then(user => { if (user) window.location.replace("dashboard.html"); })
  .catch(console.error);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.classList.add("d-none");
  loginBtn.disabled = true;
  loginBtn.textContent = "Signing in…";

  try {
    const { error } = await db.auth.signInWithPassword({
      email: document.getElementById("email").value.trim(),
      password: document.getElementById("password").value
    });
    if (error) throw error;

    if (await getAdminUser()) {
      window.location.replace("dashboard.html");
      return;
    }

    await db.auth.signOut();
    showError("This account does not have admin access.");
  } catch (error) {
    console.error(error);
    showError(error.message || "Sign in failed. Please try again.");
  }

  loginBtn.disabled = false;
  loginBtn.textContent = "Sign in";
});