// Reusable confirmation modal. Resolves to true (confirmed) or false (dismissed).
function confirmAction({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", confirmStyle = "btn-danger" }) {
  return new Promise((resolve) => {
    const element = document.createElement("div");
    element.className = "modal fade";
    element.tabIndex = -1;
    element.setAttribute("aria-labelledby", "confirmTitle");
    element.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h5" id="confirmTitle"></h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body"></div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-danger" data-confirm></button>
          </div>
        </div>
      </div>`;

    element.querySelector(".modal-title").textContent = title;
    element.querySelector(".modal-body").textContent = message;
    const okButton = element.querySelector("[data-confirm]");
    okButton.textContent = confirmLabel;
    okButton.className = `btn ${confirmStyle}`;
    element.querySelector(".modal-footer [data-bs-dismiss]").textContent = cancelLabel;

    document.body.append(element);
    const modal = new bootstrap.Modal(element);
    let confirmed = false;

    okButton.addEventListener("click", () => {
      confirmed = true;
      modal.hide();
    });
    element.addEventListener("hidden.bs.modal", () => {
      modal.dispose();
      element.remove();
      resolve(confirmed);
    });

    modal.show();
  });
}