// ─── app.js ───────────────────────────────────────────────────────────────────
// Application bootstrap. Wires up global DOM events and starts the app.
// Loaded last — all other files must be loaded before this.
// ─────────────────────────────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  // ── Boot ──────────────────────────────────────────────────────────────────
  initAuth().catch((err) => console.error("initAuth error:", err));



  // ── Search ────────────────────────────────────────────────────────────────
  document
    .getElementById("searchInput")
    ?.addEventListener("input", renderTable);

  // ── Login — submit on Enter ────────────────────────────────────────────────
  document.getElementById("loginPassword")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") doLogin();
  });

  // ── Close modals on backdrop click ────────────────────────────────────────
  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.classList.remove("open");
    });
  });

  // ── Close modals on Escape ─────────────────────────────────────────────────
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document
        .querySelectorAll(".modal-overlay.open")
        .forEach((m) => m.classList.remove("open"));
      document.getElementById("svcSubModal")?.remove();
    }
  });

    document.addEventListener("click", (e) => {
    const panel = document.getElementById("notifPanel");
    const toggle = document.querySelector(".notif-toggle-btn");
    if (panel && !panel.contains(e.target) && !toggle?.contains(e.target)) {
      typeof closeNotifPanel === "function" && closeNotifPanel();
    }
  });


  // ── Crew tabs ─────────────────────────────────────────────────────────────
  document.querySelectorAll(".crew-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const group = tab.dataset.group;
      document
        .querySelectorAll(".crew-tab")
        .forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      document
        .querySelectorAll(".crew-group")
        .forEach((g) => g.classList.remove("active"));
      document.getElementById(`crew-group-${group}`)?.classList.add("active");
    });
  });

  // ── Close notification panel on outside click ──────────────────────────────
  document.addEventListener("click", (e) => {
    const panel = document.getElementById("notifPanel");
    const toggle = document.querySelector(".notif-toggle-btn");
    if (panel && !panel.contains(e.target) && !toggle?.contains(e.target)) {
      closeNotifPanel();
    }
  });
});

