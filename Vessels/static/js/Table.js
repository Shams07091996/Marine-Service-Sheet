// ─── table.js ─────────────────────────────────────────────────────────────────

const _SORT_KEY_MAP = Object.freeze({
  vessel_name: "vesselName",
  opr: "opr",
  poc: "poc",
  port: "port",
});

let _paginationReady = false;

// ── Filter ────────────────────────────────────────────────────────────────────

function setFilter(f, btn) {
  // FIX: Write to AppState instead of bare global currentFilter
  AppState.currentFilter = f;
  document
    .querySelectorAll(".filter-btn")
    .forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  renderTable();
}

// ── Sort ──────────────────────────────────────────────────────────────────────

function sortTable(key) {
  const sort = AppState.currentSort; // FIX: was bare global currentSort

  if (sort.key === key) sort.dir *= -1;
  else {
    sort.key = key;
    sort.dir = 1;
  }

  // Reset all arrows
  document.querySelectorAll(".sort-arrow i").forEach((i) => {
    i.className = "fa-solid fa-sort";
    i.parentElement.style.opacity = "0.4";
  });

  // FIX: Was selecting by inline onclick attribute — brittle and only works
  //      if the attribute string matches exactly. Use a data attribute instead.
  //      Add data-sort-key="date" (etc.) to your <th> elements in HTML.
  const activeTh = document.querySelector(
    `[data-sort-key="${key}"] .sort-arrow i`,
  );
  if (activeTh) {
    activeTh.className =
      sort.dir === 1 ? "fa-solid fa-sort-up" : "fa-solid fa-sort-down";
    activeTh.parentElement.style.opacity = "1";
  }

  renderTable();
}

// ── Port selector ─────────────────────────────────────────────────────────────

function onPortChange() {
  const port = document.getElementById("portSelector").value;
  const banner = document.getElementById("portBanner");

  // FIX: Write to AppState instead of bare global SELECTED_PORT
  AppState.selectedPort = port;

  if (port !== "ALL") {
    // FIX: Was reading PORT_COLORS bare global — now reads AppConstants
    const color = AppConstants.PORT_COLORS[port] || "var(--teal)";
    banner.style.display = "block";
    banner.style.color = color;
    banner.style.borderTop = `2px solid ${color}`;
    // FIX: textContent instead of string concat into innerHTML
    banner.textContent = `📍 ${formatPortName(port)} — showing vessels for this port only`;
  } else {
    banner.style.display = "none";
  }

  renderTable();
}

function _renderRows(slice) {
  const data = AppState.data;
  const tbody = document.getElementById("tableBody");
  const emptyEl = document.getElementById("emptyState");

  if (slice.length === 0) {
    tbody.innerHTML = "";
    emptyEl.style.display = "block";
    return;
  }

  emptyEl.style.display = "none";
  const frag = document.createDocumentFragment();

  for (const r of slice) {
    const dataIdx = data.indexOf(r);
    const oprClass = getOprClass(r.opr);
    const svcKeys = Object.keys(r.services || {});

    const row = document
      .getElementById("tpl-table-row")
      .content.firstElementChild.cloneNode(true);

    row.querySelector(".vessel-name").textContent = r.vesselName;

    const oprBadge = row.querySelector(".opr-badge");
    oprBadge.textContent = r.opr;
    oprBadge.classList.add(`opr-${oprClass}`);

    row.querySelector(".poc-badge").textContent = r.poc;
    row.querySelector(".date-cell").textContent = r.date;
    row.querySelector(".port-badge").textContent = formatPortName(r.port);

    const svcCell = row.querySelector(".services-cell");
    if (svcKeys.length) {
      for (const k of svcKeys) {
        const tag = document.createElement("span");
        tag.className = "svc-tag";
        tag.textContent = k;
        svcCell.appendChild(tag);
      }
    } else {
      svcCell.textContent = "—";
      svcCell.className = "no-services";
    }

    row.addEventListener("click", () => openEditModal(dataIdx));
    row.querySelector(".btn-timeline").addEventListener("click", (e) => {
      e.stopPropagation();
      openTimelineModal(dataIdx);
    });
    row.querySelector(".btn-summary").addEventListener("click", (e) => {
      e.stopPropagation();
      openVesselSummary(dataIdx);
    });
    row.querySelector(".btn-danger").addEventListener("click", (e) => {
      e.stopPropagation();
      deleteVesselById(dataIdx);
    });

    frag.appendChild(row);
  }

  tbody.innerHTML = "";
  tbody.appendChild(frag);
}

// ── Render ────────────────────────────────────────────────────────────────────

function renderTable() {
  const search =
    document.getElementById("searchInput")?.value.toLowerCase() || "";
  const data = AppState.data; // FIX: was bare DATA
  const filter = AppState.currentFilter; // FIX: was bare currentFilter
  const sort = AppState.currentSort; // FIX: was bare currentSort
  const selectedPort = AppState.selectedPort; // FIX: was bare SELECTED_PORT

  // ── Filter ─────────────────────────────────────────────────────────────────

  const filtered = data.filter((r) => {
    if (selectedPort !== "ALL" && r.port !== selectedPort) return false;

    const oprClass = getOprClass(r.opr);
    const svcKeys = Object.keys(r.services || {});

    if (filter === "ARK" && oprClass !== "ARK") return false;
    if (filter === "MSK" && oprClass !== "MSK") return false;
    if (filter === "OTH" && oprClass !== "OTH") return false;
    if (filter === "SERVICES" && svcKeys.length === 0) return false;

    // ── Date range filter ───────────────────────────────────────────────────
    const fromStr = document.getElementById("filterDateFrom")?.value.trim();
    const toStr = document.getElementById("filterDateTo")?.value.trim();
    const vDate = parseDate(r.date); // already parses DD.MM.YYYY

    if (fromStr && isValidDate(fromStr)) {
      if (vDate < parseDate(fromStr)) return false;
    }
    if (toStr && isValidDate(toStr)) {
      if (vDate > parseDate(toStr)) return false;
    }
    // ────────────────────────────────────────────────────────────────────────

    if (search) {
      const hay = `${r.vesselName} ${r.opr} ${r.poc} ${r.date}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }

    return true;
  });

  // ── Sort ───────────────────────────────────────────────────────────────────

  filtered.sort((a, b) => {
    let av, bv;
    if (sort.key === "date") {
      av = parseDate(a.date);
      bv = parseDate(b.date);
    } else {
      const k = _SORT_KEY_MAP[sort.key] || sort.key;
      av = (a[k] || "").toLowerCase();
      bv = (b[k] || "").toLowerCase();
    }
    if (av < bv) return -sort.dir;
    if (av > bv) return sort.dir;
    return 0;
  });

  // FIX: Write back to AppState so other modules can read filteredData
  AppState.filteredData = filtered;

  // ── Count label ────────────────────────────────────────────────────────────
  // FIX: Was using innerHTML with <strong> tags — safe here since both values
  //      are numbers, but using DOM API is more consistent.

  const countEl = document.getElementById("results-count");
  if (countEl) {
    countEl.textContent = `${filtered.length} of ${data.length} vessels`;
  }

  // ── Empty state ────────────────────────────────────────────────────────────

  const tbody = document.getElementById("tableBody");
  const emptyEl = document.getElementById("emptyState");

  if (filtered.length === 0) {
    tbody.innerHTML = "";
    emptyEl.style.display = "block";
    buildNotifications();
    return;
  }

  emptyEl.style.display = "none";

  // ── Build rows ─────────────────────────────────────────────────────────────
  // FIX: Was building HTML strings with inline onclick attributes containing
  //      raw indices. Now uses <template> cloning + addEventListener.
  //      No user data ever touches an HTML attribute.

  // ── Hand off to Pagination ─────────────────────────────────────────────────
  if (!_paginationReady) {
    Pagination.init({
      getData: () => AppState.filteredData,
      renderRows: _renderRows,
      defaultPerPage: 10,
    });
    _paginationReady = true;
  } else {
    Pagination.refresh();
  }

  buildNotifications();
}

function clearDateFilter() {
  document.getElementById("filterDateFrom").value = "";
  document.getElementById("filterDateTo").value = "";
  renderTable();
}

// Wire up date inputs to re-render on change
document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("filterDateFrom")
    ?.addEventListener("input", renderTable);
  document
    .getElementById("filterDateTo")
    ?.addEventListener("input", renderTable);
});

// ── Sort column header wiring ─────────────────────────────────────────────────
// FIX: The old code used onclick="sortTable('key')" on <th> elements, which
//      requires sortTable to be a global and is hard to manage.
//      Instead, add data-sort-key="date" (etc.) to your <th> elements and
//      this single delegated listener handles all of them.

document.addEventListener("DOMContentLoaded", () => {
  document.querySelector("thead")?.addEventListener("click", (e) => {
    const th = e.target.closest("[data-sort-key]");
    if (th) sortTable(th.dataset.sortKey);
  });
});
document
  .getElementById("filterDateFrom")
  ?.addEventListener("input", renderTable);
document.getElementById("filterDateTo")?.addEventListener("input", renderTable);
