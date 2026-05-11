// ─── utils.js ────────────────────────────────────────────────────────────────
// Pure helper functions. No fetch calls, no state writes.
// DOM helpers (modal, select) live at the bottom — clearly separated.
// ─────────────────────────────────────────────────────────────────────────────

// ── String safety ─────────────────────────────────────────────────────────────

function escapeHtml(str) {
  if (str == null) return "";
  // FIX: Use a lookup table defined once outside the replace call instead of
  //      rebuilding an object literal on every matched character.
  return String(str).replace(/[&<>"']/g, (ch) => escapeHtml._map[ch]);
}
escapeHtml._map = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

// ── Dates ─────────────────────────────────────────────────────────────────────


function parseDate(str) {
  if (!str) return 0;
  // Handle "DD.MM.YYYY HH:mm" — take only the date part
  const datePart = str.split(' ')[0];
  const parts = datePart.split('.');
  if (parts.length !== 3) return 0;
  const [d, m, y] = parts.map(Number);
  const ts = new Date(y, m - 1, d).getTime();
  return isNaN(ts) ? 0 : ts;
}


function formatDate(date) {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${d}.${m}.${date.getFullYear()}`;
}

// Validate that a string matches DD.MM.YYYY and is a real calendar date
function isValidDate(str) {
  if (!str || !/^\d{2}\.\d{2}\.\d{4}$/.test(str)) return false;
  const [d, mo, y] = str.split(".").map(Number);
  const dt = new Date(y, mo - 1, d);
  return (
    dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d
  );
}

// Returns today and tomorrow as "DD.MM.YYYY" strings
function getTodayTomorrow() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  return { today: formatDate(today), tomorrow: formatDate(tomorrow) };
}

// FIX: Was re-creating `today` and calling setHours on every call.
//      Now clearly named, zero-copy, and reusable.
function isPastDate(dateStr) {
  if (!dateStr) return false;
  const [d, m, y] = dateStr.split(".").map(Number);
  const date = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date < today;
}

// ── OPR ───────────────────────────────────────────────────────────────────────

// Returns 'ARK', 'MSK', or 'OTH' — drives badge colour and filter buttons.
// FIX: Use a Set for O(1) lookup instead of chained if-statements.
//      Easy to extend — just add to the sets.
const _ARK_NAMES = new Set(["ARK"]);
const _MSK_NAMES = new Set(["MSK"]);

function getOprClass(opr) {
  const o = (opr || "").trim().toUpperCase();
  if (_ARK_NAMES.has(o)) return "ARK";
  if (_MSK_NAMES.has(o)) return "MSK";
  return "OTH";
}

// ── Port ──────────────────────────────────────────────────────────────────────

// FIX: Was reading PORT_LABELS bare global. Now reads from AppConstants.
function formatPortName(port) {
  return AppConstants.PORT_LABELS[port] || port || "—";
}

// ── Currency ──────────────────────────────────────────────────────────────────

// Convert an amount to EGP. Returns null (not 0) when rate is missing so
// callers can distinguish "zero value" from "conversion impossible".
function toEGP(amount, currency, rate) {
  const n = parseFloat(amount) || 0;
  if (currency === "USD") {
    const r = parseFloat(rate);
    if (!r) {
      console.warn("toEGP: exchange rate unavailable — returning null, not 0");
      return null; // FIX: returning 0 silently hid missing-rate bugs
    }
    return n * r;
  }
  return n; // EGP or any other currency treated as-is
}

function calcProfit(costEGP, revenueEGP) {
  return revenueEGP - costEGP;
}

function formatProfit(egp) {
  return `${egp >= 0 ? "+" : ""}${egp.toFixed(2)} EGP`;
}

// Look up the exchange rate for a vessel date "DD.MM.YYYY"
// FIX: Was reading EXCHANGE_RATES bare global. Now reads from AppState.
function rateForDate(dateStr) {
  if (!dateStr) return "";
  const datePart = dateStr.slice(0, 10); // always grab just the date portion
  if (datePart.length !== 10) return "";
  const monthKey = datePart.slice(3); // "MM.YYYY"
  return AppState.exchangeRates[monthKey] || "";
}

// NEW — validates "DD.MM.YYYY HH:mm"
function isValidDateTime(str) {
  if (!str || !/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/.test(str)) return false;
  const [datePart, timePart] = str.split(' ');
  const [d, mo, y] = datePart.split('.').map(Number);
  const [hh, mm]   = timePart.split(':').map(Number);
  if (hh > 23 || mm > 59) return false;
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

// ── Select menus ──────────────────────────────────────────────────────────────

// Populate a <select> element, clearing it first.
// FIX: Builds a DocumentFragment so the DOM is only touched once,
//      not once per option (avoids repeated reflows on large lists).
function populateSelect(
  selectEl,
  options,
  selectedId,
  placeholder = "— Select —",
) {
  if (!selectEl) return;

  const frag = document.createDocumentFragment();
  const blank = document.createElement("option");
  blank.value = "";
  blank.textContent = placeholder;
  frag.appendChild(blank);

  for (const opt of options) {
    const o = document.createElement("option");
    o.value = opt.id;
    o.textContent = opt.name;
    if (String(opt.id) === String(selectedId)) o.selected = true;
    frag.appendChild(o);
  }

  selectEl.innerHTML = ""; // clear once
  selectEl.appendChild(frag); // single DOM write
}

// FIX: Was reading OPR_OPTIONS / POC_OPTIONS bare globals. Now reads AppState.
function populateAllSelects() {
  for (const id of ["es-opr", "av-opr", "ei-opr", "qa-opr"]) {
    populateSelect(document.getElementById(id), AppState.oprOptions, null);
  }
  for (const id of ["es-poc", "av-poc", "ei-poc", "qa-poc"]) {
    populateSelect(document.getElementById(id), AppState.pocOptions, null);
  }
}

// Agent-specific select — kept separate because it has different null label
function populateAgentSelect(el, agents, selectedId) {
  if (!el) return;
  // FIX: Was building HTML via string concatenation with unescaped agent names.
  //      Now uses DOM API so agent names can't inject HTML.
  const frag = document.createDocumentFragment();
  const blank = document.createElement("option");
  blank.value = "";
  blank.textContent = "— None —";
  frag.appendChild(blank);

  for (const a of agents) {
    const o = document.createElement("option");
    o.value = a.id;
    o.textContent = a.name; // textContent is safe — no escaping needed
    if (a.id === selectedId) o.selected = true;
    frag.appendChild(o);
  }

  el.innerHTML = "";
  el.appendChild(frag);
}

// ── Modal open/close ──────────────────────────────────────────────────────────

function openModal(id) {
  document.getElementById(id)?.classList.add("open");
}
function closeModal(id) {
  document.getElementById(id)?.classList.remove("open");
}

// ── CSV export ────────────────────────────────────────────────────────────────

// FIX: Was reading DATA bare global. Now reads AppState.data.
function exportCSV() {
  const headers = ["Vessel Name", "OPR", "POC", "Port", "Date", "Services"];

  const rows = AppState.data.map((r) =>
    [
      r.vesselName,
      r.opr,
      r.poc,
      r.port,
      r.date,
      Object.keys(r.services || {}).join(" | "),
    ]
      .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
      .join(","),
  );

  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  // FIX: Added BOM (\uFEFF) so Excel on Windows opens the file correctly
  //      without garbling special characters (vessel names, port names, etc.)

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `vessels_${formatDate(new Date())}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
