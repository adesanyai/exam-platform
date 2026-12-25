(async () => {
  try {
    const user = await getAdminUser();
    if (!user) {
      window.location.replace("index.html");
      return;
    }
    document.getElementById("adminEmail").textContent = `Signed in as ${user.email}`;
    const avatar = document.getElementById("adminAvatar");
    avatar.textContent = user.email.charAt(0).toUpperCase();
    avatar.title = `Signed in as ${user.email}`;
    avatar.setAttribute("aria-label", avatar.title);
    document.getElementById("content").classList.remove("d-none");
    const loadPage = window.loadStudentsPage || window.loadQuestionPage || window.loadSubjects;
    await loadPage();
  } catch (error) {
    console.error(error);
    const box = document.createElement("div");
    box.className = "alert alert-danger m-3";
    box.textContent = `Dashboard error: ${error.message}`;
    document.body.prepend(box);
  }
})();

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await db.auth.signOut();
  window.location.replace("index.html");
});