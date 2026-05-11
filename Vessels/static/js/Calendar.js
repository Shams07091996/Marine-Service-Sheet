// ─── Calendar.js ──────────────────────────────────────────────────────────────
// Full calendar modal + inline date picker popup.
// Depends on: State.js, Utils.js
// ─────────────────────────────────────────────────────────────────────────────

const _MONTH_NAMES_LONG = Object.freeze([
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]);
const _MONTH_NAMES_SHORT = Object.freeze([
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]);
const _DAY_HEADERS_LONG = Object.freeze([
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
]);
const _DAY_HEADERS_SHORT = Object.freeze(["S", "M", "T", "W", "T", "F", "S"]);

const _NAV_BTN_STYLE = {
  background: "rgba(0,180,216,0.15)",
  border: "1px solid var(--teal)",
  color: "var(--teal)",
  padding: "4px 10px",
  borderRadius: "6px",
  cursor: "pointer",
  fontSize: "13px",
};

const _MINI_NAV_BTN_STYLE = {
  background: "transparent",
  border: "none",
  color: "var(--teal, #00b4d8)",
  cursor: "pointer",
  fontSize: "16px",
  padding: "2px 6px",
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function _prevMonth(year, month) {
  return month === 0
    ? { year: year - 1, month: 11 }
    : { year, month: month - 1 };
}
function _nextMonth(year, month) {
  return month === 11
    ? { year: year + 1, month: 0 }
    : { year, month: month + 1 };
}

// ── Delegated event wiring ────────────────────────────────────────────────────
// All button wiring lives here — no onclick attributes needed in HTML.

document.addEventListener("DOMContentLoaded", () => {
  // Close buttons — any button with data-close="overlayId"
  document.body.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-close]");
    if (btn) closeModal(btn.dataset.close);
  });

  // Date picker inputs — any input with class .date-picker-input
  document.body.addEventListener("click", (e) => {
    const input = e.target.closest(".date-picker-input");
    if (input) {
      // For inputs without an id, use a temporary one
      if (!input.id) input.id = `_dp_${Math.random().toString(36).slice(2, 7)}`;
      openDatePicker(input.id);
    }
  });

  // Modal action bar buttons
  _on("btn-open-edit-info", "click", () => openEditInfoModal());
  _on("btn-open-edit-services", "click", () => openEditServicesModal());
  _on("btn-delete-vessel-main", "click", () => deleteCurrentVessel());
  _on("btn-delete-vessel-ei", "click", () => deleteCurrentVessel());
  _on("btn-delete-vessel-es", "click", () => deleteCurrentVessel());
  _on("btn-save-edit-info", "click", () => saveEditedInfo());
  _on("btn-save-edit-services", "click", () => saveEditedServices());
  _on("btn-save-new-vessel", "click", () => saveNewVessel());
  _on("btn-save-add-another", "click", () => saveAndAddAnother());
  _on("btn-save-crew", "click", () => saveCrewData());
  _on("btn-save-timeline", "click", () => saveTimeline());
  _on("btn-save-user", "click", () => saveUser());

  // Service / financial rows
  _on("btn-add-svc-av", "click", () => addServiceRow("av-services-list"));
  _on("btn-add-fin-av", "click", () => addSummaryRow("av-summary-list"));
  _on("btn-add-svc-es", "click", () => addServiceRow("es-services-list"));
  _on("btn-add-fin-es", "click", () => addSummaryRow("es-summary-list"));

  // Crew buttons
  _on("btn-add-on-signer", "click", () => addCrewMember("on"));
  _on("btn-add-off-signer", "click", () => addCrewMember("off"));
  _on("btn-upload-pdf", "click", () =>
    document.getElementById("pdf-upload-input").click(),
  );
  _on("pdf-upload-input", "change", (e) => handleFlightPDFs(e.target.files));

  // User role change
  _on("u-role", "change", () => handleUserRoleChange());
});

// Small helper — silently skips if element doesn't exist yet
function _on(id, event, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(event, fn);
}

// ── Full calendar modal ───────────────────────────────────────────────────────

function openCalendarView(focusIdx = null) {
  const now = new Date();
  let calYear = now.getFullYear();
  let calMonth = now.getMonth();

  const data = AppState.data;
  if (focusIdx !== null && data[focusIdx]) {
    const [, m, y] = data[focusIdx].date.split(".").map(Number);
    if (!isNaN(y) && !isNaN(m)) {
      calYear = y;
      calMonth = m - 1;
    }
  }

  renderCalendarMonth(calYear, calMonth, focusIdx);
  openModal("calendarOverlay");
}

function renderCalendarMonth(year, month, focusIdx = null) {
  const data = AppState.data;

  const titleEl = document.getElementById("cal-title");
  titleEl.innerHTML = "";

  const prev = _prevMonth(year, month);
  const next = _nextMonth(year, month);

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.textContent = "◀";
  Object.assign(prevBtn.style, _NAV_BTN_STYLE);
  prevBtn.addEventListener("click", () =>
    renderCalendarMonth(prev.year, prev.month, focusIdx),
  );

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.textContent = "▶";
  Object.assign(nextBtn.style, _NAV_BTN_STYLE);
  nextBtn.addEventListener("click", () =>
    renderCalendarMonth(next.year, next.month, focusIdx),
  );

  const titleText = document.createElement("span");
  titleText.textContent = `📅 ${_MONTH_NAMES_LONG[month].toUpperCase()} ${year}`;

  const navWrap = document.createElement("div");
  Object.assign(navWrap.style, {
    display: "inline-flex",
    gap: "8px",
    marginLeft: "16px",
    verticalAlign: "middle",
  });
  navWrap.append(prevBtn, nextBtn);
  titleEl.append(titleText, navWrap);

  const byDate = {};
  for (const r of data) {
    const [d, m, y] = r.date.split(".").map(Number);
    if (m - 1 === month && y === year) {
      if (!byDate[d]) byDate[d] = [];
      byDate[d].push(r);
    }
  }

  const today = new Date();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let focusDay = null;
  if (focusIdx !== null && data[focusIdx]) {
    const [fd, fm, fy] = data[focusIdx].date.split(".").map(Number);
    if (fm - 1 === month && fy === year) focusDay = fd;
  }

  const grid = document.createElement("div");
  grid.className = "cal-grid";

  for (const d of _DAY_HEADERS_LONG) {
    const cell = document.createElement("div");
    cell.className = "cal-header-cell";
    cell.textContent = d;
    grid.appendChild(cell);
  }

  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement("div");
    empty.className = "cal-cell empty";
    grid.appendChild(empty);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const isToday =
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear();
    const isFocus = day === focusDay;
    const vessels = byDate[day] || [];

    const cell = document.createElement("div");
    cell.className = [
      "cal-cell",
      isToday ? "today" : "",
      vessels.length ? "has-vessels" : "",
      isFocus ? "cal-focus-day" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const dayNum = document.createElement("div");
    dayNum.className = "cal-day-num";
    dayNum.textContent = day;
    cell.appendChild(dayNum);

    for (const v of vessels) {
      const chip = document.createElement("div");
      chip.className = `cal-vessel-chip opr-${getOprClass(v.opr)}`;
      chip.textContent = v.vesselName;
      chip.addEventListener("click", () => openEditModal(data.indexOf(v)));
      cell.appendChild(chip);
    }

    grid.appendChild(cell);
  }

  const body = document.getElementById("cal-body");
  body.innerHTML = "";
  body.appendChild(grid);
}

// ── Date picker popup ─────────────────────────────────────────────────────────

let _datePickerTarget = null;

function openDatePicker(inputId) {
  _datePickerTarget = inputId;
  closeDatePicker();

  const input = document.getElementById(inputId);
  if (!input) return;
  const rect = input.getBoundingClientRect();

  // ← add this: detect if this is a date-only input
  const dateOnly = ["filterDateFrom", "filterDateTo"].includes(inputId);

  let selYear, selMonth, selDay;
  const datePart = (input.value || "").split(" ")[0];
  const parts = datePart.split(".");

  if (parts.length === 3 && parts[2].length === 4) {
    selDay = parseInt(parts[0]);
    selMonth = parseInt(parts[1]) - 1;
    selYear = parseInt(parts[2]);
  } else {
    const now = new Date();
    selDay = null;
    selMonth = now.getMonth();
    selYear = now.getFullYear();
  }

  const popup = document.createElement("div");
  popup.id = "_datepicker_popup";
  const POPUP_HEIGHT = dateOnly ? 220 : 340; // ← smaller for date-only
  const spaceBelow = window.innerHeight - rect.bottom;
  const topPos =
    spaceBelow >= POPUP_HEIGHT ? rect.bottom + 6 : rect.top - POPUP_HEIGHT - 6;

  Object.assign(popup.style, {
    position: "fixed",
    top: `${Math.max(8, topPos)}px`,
    left: `${Math.min(rect.left, window.innerWidth - 280)}px`,
    zIndex: "99999",
    background: "var(--navy2, #0d1b2a)",
    border: "1px solid rgba(0,180,216,0.4)",
    borderRadius: "12px",
    padding: "12px",
    boxShadow: "0 16px 48px rgba(0,0,0,0.7)",
    minWidth: "260px",
    fontFamily: "inherit",
  });

  popup.dataset.dateOnly = dateOnly ? "1" : "0"; // ← store flag on popup
  popup.addEventListener("click", (e) => e.stopPropagation());
  document.body.appendChild(popup);
  renderMiniCalendar(popup, selYear, selMonth, selDay);

  setTimeout(
    () => window.addEventListener("click", _closeDatePickerOutside),
    10,
  );
}

function _closeDatePickerOutside(e) {
  const popup = document.getElementById("_datepicker_popup");
  if (!popup) {
    window.removeEventListener("click", _closeDatePickerOutside);
    return;
  }
  if (!popup.contains(e.target) && !e.target.closest(".date-picker-input")) {
    closeDatePicker();
  }
}

function closeDatePicker() {
  document.getElementById("_datepicker_popup")?.remove();
  window.removeEventListener("click", _closeDatePickerOutside);
}

// ── Mini calendar ─────────────────────────────────────────────────────────────

function renderMiniCalendar(popup, year, month, selectedDay) {
  const now = new Date();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const input = document.getElementById(_datePickerTarget);
  let curH = "12",
    curM = "00";
  if (input?.value.includes(" ")) {
    [curH, curM] = input.value.split(" ")[1].split(":");
  }

  const frag = document.createDocumentFragment();

  // Header
  const header = document.createElement("div");
  Object.assign(header.style, {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "10px",
  });

  const prev = _prevMonth(year, month);
  const next = _nextMonth(year, month);

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.textContent = "◀";
  Object.assign(prevBtn.style, _MINI_NAV_BTN_STYLE);
  prevBtn.addEventListener("click", () =>
    renderMiniCalendar(popup, prev.year, prev.month, null),
  );

  const monthLabel = document.createElement("span");
  monthLabel.textContent = `${_MONTH_NAMES_SHORT[month]} ${year}`;
  Object.assign(monthLabel.style, {
    color: "#e0e0e0",
    fontSize: "13px",
    fontWeight: "600",
    letterSpacing: "1px",
  });

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.textContent = "▶";
  Object.assign(nextBtn.style, _MINI_NAV_BTN_STYLE);
  nextBtn.addEventListener("click", () =>
    renderMiniCalendar(popup, next.year, next.month, null),
  );

  header.append(prevBtn, monthLabel, nextBtn);
  frag.appendChild(header);

  // Day grid
  const grid = document.createElement("div");
  Object.assign(grid.style, {
    display: "grid",
    gridTemplateColumns: "repeat(7,1fr)",
    gap: "2px",
    textAlign: "center",
    marginBottom: "12px",
  });

  for (const d of _DAY_HEADERS_SHORT) {
    const cell = document.createElement("div");
    cell.textContent = d;
    Object.assign(cell.style, {
      fontSize: "10px",
      color: "#6b7a99",
      padding: "3px 0",
    });
    grid.appendChild(cell);
  }

  for (let i = 0; i < firstDay; i++)
    grid.appendChild(document.createElement("div"));

  for (let day = 1; day <= daysInMonth; day++) {
    const isToday =
      day === now.getDate() &&
      month === now.getMonth() &&
      year === now.getFullYear();
    const isSel = day === selectedDay;

    const bg = isSel
      ? "var(--teal,#00b4d8)"
      : isToday
        ? "rgba(0,180,216,0.2)"
        : "transparent";
    const color = isSel ? "#000" : isToday ? "var(--teal,#00b4d8)" : "#ccc";

    const cell = document.createElement("div");
    cell.textContent = day;
    Object.assign(cell.style, {
      padding: "5px 2px",
      borderRadius: "6px",
      cursor: "pointer",
      fontSize: "12px",
      background: bg,
      color,
      fontWeight: isSel || isToday ? "700" : "400",
      transition: "background .15s",
    });

    const dd = String(day).padStart(2, "0");
    const mm = String(month + 1).padStart(2, "0");
    const dateVal = `${dd}.${mm}.${year}`;

    cell.addEventListener("click", () => {
      const popup = document.getElementById("_datepicker_popup");
      if (popup?.dataset.dateOnly === "1") {
        // Date-only: write directly and close, no time needed
        const input = document.getElementById(_datePickerTarget);
        if (input) {
          input.value = dateVal;
          input.dispatchEvent(new Event("input"));
        }
        _pendingDateVal = null;
        closeDatePicker();
      } else {
        pickDate(dateVal);
      }
    });
    cell.addEventListener("mouseover", () => {
      cell.style.background = "rgba(0,180,216,0.3)";
    });
    cell.addEventListener("mouseout", () => {
      cell.style.background = bg;
    });

    grid.appendChild(cell);
  }

  frag.appendChild(grid);

  // ── Time picker ───────────────────────────────────────────────────────────
  const isDateOnly = popup.dataset?.dateOnly === "1";
  if (isDateOnly) {
    popup.innerHTML = "";
    popup.appendChild(frag);
    return; // ← skip time picker entirely
  }
  const timeSection = document.createElement("div");
  Object.assign(timeSection.style, {
    borderTop: "1px solid rgba(255,255,255,0.1)",
    paddingTop: "12px",
    marginTop: "4px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  });

  // Time label row
  const timeLabel = document.createElement("div");
  Object.assign(timeLabel.style, {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "11px",
    color: "var(--teal, #00b4d8)",
    letterSpacing: "1px",
    textTransform: "uppercase",
  });
  const clockIcon = document.createElement("i");
  clockIcon.className = "fa-solid fa-clock";
  timeLabel.append(clockIcon, document.createTextNode("Time"));
  timeSection.appendChild(timeLabel);

  // Time inputs row
  const timeRow = document.createElement("div");
  Object.assign(timeRow.style, {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
  });

  const timeInputStyle = {
    width: "48px",
    background: "#1b263b",
    border: "1px solid #334155",
    color: "#fff",
    borderRadius: "6px",
    textAlign: "center",
    fontSize: "14px",
    fontWeight: "600",
    padding: "4px 2px",
  };

  const hourInput = document.createElement("input");
  hourInput.type = "number";
  hourInput.id = "cal-hour";
  hourInput.value = curH;
  hourInput.min = "0";
  hourInput.max = "23";
  hourInput.placeholder = "HH";
  Object.assign(hourInput.style, timeInputStyle);

  const colon = document.createElement("span");
  colon.textContent = ":";
  Object.assign(colon.style, {
    color: "#fff",
    fontSize: "20px",
    fontWeight: "700",
  });

  const minInput = document.createElement("input");
  minInput.type = "number";
  minInput.id = "cal-min";
  minInput.value = curM;
  minInput.min = "0";
  minInput.max = "59";
  minInput.placeholder = "MM";
  Object.assign(minInput.style, timeInputStyle);

  timeRow.append(hourInput, colon, minInput);
  timeSection.appendChild(timeRow);

  // ── Confirm button ────────────────────────────────────────────────────────
  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.textContent = "Apply";
  Object.assign(confirmBtn.style, {
    width: "100%",
    padding: "9px",
    background: "var(--teal, #00b4d8)",
    color: "#000",
    border: "none",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "700",
    letterSpacing: "0.5px",
    cursor: "pointer",
    marginTop: "2px",
  });
  confirmBtn.addEventListener("click", () => confirmPickedDate());
  timeSection.appendChild(confirmBtn);

  frag.appendChild(timeSection);

  popup.innerHTML = "";
  popup.appendChild(frag);
}

// Stores the currently highlighted date string waiting for confirm
let _pendingDateVal = null;

// ── Pick date — highlights day, waits for confirm ─────────────────────────────

function pickDate(dateVal) {
  _pendingDateVal = dateVal;

  // Re-render calendar with the new selection highlighted
  const popup = document.getElementById("_datepicker_popup");
  if (!popup) return;

  const parts = dateVal.split(".");
  const day = parseInt(parts[0]);
  const month = parseInt(parts[1]) - 1;
  const year = parseInt(parts[2]);
  renderMiniCalendar(popup, year, month, day);
}

// ── Confirm — writes value to input and closes ────────────────────────────────

function confirmPickedDate() {
  if (!_datePickerTarget) return;
  const input = document.getElementById(_datePickerTarget);
  const h = document.getElementById("cal-hour")?.value || "00";
  const m = document.getElementById("cal-min")?.value || "00";

  const dateVal = _pendingDateVal || (input?.value || "").split(" ")[0];
  if (!dateVal || !dateVal.includes(".")) return;

  if (input) {
    input.value = `${dateVal} ${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
    input.dispatchEvent(new Event("input"));
  }

  _pendingDateVal = null;
  closeDatePicker();
}

_on("loginBtn", "click", () => doLogin());
_on("forgotPasswordLink", "click", () => doForgotPassword());
_on("logoutBtn", "click", () => doLogout());
_on("hamburgerBtn", "click", () => toggleSidebar());
_on("portSelector", "change", () => onPortChange());
_on("notifPanelCloseBtn", "click", () => closeNotifPanel());
_on("btn-add-vessel", "click", () => openAddVesselModal());
_on("btn-export-csv", "click", () => exportCSV());
_on("btn-quick-add", "click", () => quickAddVessel());
_on("btn-quick-add-open", "click", () => quickAddAndOpen());
_on("searchInput", "input", () => renderTable());
// ── Exports ───────────────────────────────────────────────────────────────────

window.openCalendarView = openCalendarView;
window.renderCalendarMonth = renderCalendarMonth;
window.openDatePicker = openDatePicker;
window.renderMiniCalendar = renderMiniCalendar;
window.pickDate = pickDate;
window.confirmPickedDate = confirmPickedDate;
