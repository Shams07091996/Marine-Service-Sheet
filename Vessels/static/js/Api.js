// ─── api.js ───────────────────────────────────────────────────────────────────
// All network calls live here. No UI logic, no alert(), no DOM access.
// Depends on: Config.js, State.js
// ─────────────────────────────────────────────────────────────────────────────

// ── Internal fetch wrapper ─────────────────────────────────────────────────────
// FIX: Every CRUD function was copy-pasting the same fetch + !res.ok + res.json()
//      pattern. One central wrapper handles all of that:
//        - attaches auth headers automatically
//        - parses error bodies uniformly
//        - throws a consistent Error so callers only need try/catch, not
//          per-call response inspection
//        - handles 204 No Content (DELETE) without trying to parse empty body

async function _apiFetch(path, options = {}) {
  const url = `${AppConfig.API_BASE}${path}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      ...authHeaders(),
      ...options.headers, // allow callers to override individual headers
    },
  });

  // 204 No Content — successful but no body (typical for DELETE)
  if (res.status === 204) return null;

  // For error responses, try to extract a readable message from the body
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || body.message || JSON.stringify(body) || detail;
    } catch {
      // body wasn't JSON — use the status text
      detail = res.statusText || detail;
    }
    throw new Error(detail);
  }

  return res.json();
}

// ── Data mapping ──────────────────────────────────────────────────────────────
// Converts a Django REST Framework row → internal app object.
// Kept as a pure function — no side effects, easy to unit test.

function dbToApp(row) {
  const servicesArray = Array.isArray(row.services) ? row.services : [];
  const servicesObj = {};

  for (const svc of servicesArray) {
    if (!Object.prototype.hasOwnProperty.call(servicesObj, svc.service_type)) {
      servicesObj[svc.service_type] = svc.data;
    }
  }

  const timelineArr = Array.isArray(row.timeline) ? row.timeline : [];

  const sailedEntry = timelineArr.find((t) => t.event === "sailed");

 function fromISODateTime(str) {
  if (!str) return '';
  // Normalize: remove Z, replace T with space
  const clean = str.replace('Z', '').replace('T', ' ').trim();
  const [datePart, timePart = '00:00'] = clean.split(' ');
  // Only process if it looks like YYYY-MM-DD
  if (!datePart.includes('-')) return str;
  const [yyyy, mm, dd] = datePart.split('-');
  if (!yyyy || !mm || !dd || yyyy.length !== 4) return str;
  return `${dd}.${mm}.${yyyy} ${timePart.slice(0, 5)}`;
}

  const displayDate = sailedEntry?.datetime
    ? fromISODateTime(sailedEntry.datetime)
    : row.date || "";

  return {
    _id: row.id,
    vesselName: row.vessel_name || "",
    opr: row.opr_name || "",
    opr_id: row.opr,
    poc: row.poc_name || "",
    poc_id: row.poc,
    date: displayDate,
    originalDate: row.date || "",
    port: row.port || "alexandria",
    services: servicesObj,
    servicesRaw: servicesArray,
    created_by: row.created_by || null,
    created_by_name: row.created_by_name || "",
    entered_by: row.entered_by || null,
    entered_by_name: row.entered_by_name || "",
    sailed_by: row.sailed_by || null,
    sailed_by_name: row.sailed_by_name || "",
    sailed_at: row.sailed_at || null,
    timeline: timelineArr,
  };
}

// ── Load all data ─────────────────────────────────────────────────────────────

async function loadAllData() {
  try {
    const [vessels, agents, oprOptions, pocOptions] = await Promise.all([
      _apiFetch("/vessels/"),
      _apiFetch("/masterdata/agents/"),
      _apiFetch("/masterdata/oprs/"),       
      _apiFetch("/masterdata/pocs/"),       
    ]);

    AppState.data = vessels.map(dbToApp);
    AppState.agents = agents;
    AppState.oprOptions = oprOptions;
    AppState.pocOptions = pocOptions;

    await loadExchangeRates();
    buildNotifications();
  } catch (err) {
    console.error("loadAllData error:", err);
    showToast("Failed to load vessel data. Please refresh.", "error");
  }
}

async function loadExchangeRates() {
  try {
    const data = await _apiFetch("/masterdata/exchange-rates/");

    if (!Array.isArray(data))
      throw new Error("Unexpected exchange rate format");

    // FIX: Write to AppState instead of bare global EXCHANGE_RATES
    const rates = {};
    for (const r of data) rates[r.month] = r.rate;
    AppState.exchangeRates = rates;
  } catch (err) {
    console.warn("Exchange rates unavailable:", err.message);
    AppState.exchangeRates = {};
  }
}

// ── Vessels CRUD ──────────────────────────────────────────────────────────────
// FIX: All three functions were identical except for method + path.
//      Now they're thin wrappers over _apiFetch — no duplicated error handling.

async function apiCreateVessel(payload) {
  return _apiFetch("/vessels/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

async function apiPatchVessel(id, payload) {
  return _apiFetch(`/vessels/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

async function apiDeleteVessel(id) {
  // Returns null on 204 — callers don't need the response body
  return _apiFetch(`/vessels/${id}/`, { method: "DELETE" });
}

// ── Timeline ──────────────────────────────────────────────────────────────────
function _toISODateTime(str) {
  // Converts "DD.MM.YYYY HH:mm" → "YYYY-MM-DD HH:mm" for the Django backend
  if (!str || !str.includes(".")) return str;
  const [datePart, timePart = "00:00"] = str.split(" ");
  const [dd, mm, yyyy] = datePart.split(".");
  return `${yyyy}-${mm}-${dd} ${timePart}`;
}

async function apiSaveTimeline(vesselId, event, datetime, note) {
  return _apiFetch(`/vessels/${vesselId}/timeline/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event,
      datetime: _toISODateTime(datetime),
      note,
    }),
  });
}

// ── Service partial HTML ───────────────────────────────────────────────────────
// FIX: This endpoint returns HTML text, not JSON, so it bypasses _apiFetch
//      and handles the response manually. The comment makes this obvious.
function toSlug(str) {
  return str
    .toLowerCase()
    .replace(/\s*\/\s*/g, "-")
    .replace(/\s+/g, "-");
}

async function fetchServicePartial(key, rate) {
  const slug = toSlug(key); // "Delivery Parcels" → "delivery-parcels"
  const path = `/partials/service/${slug}/?rate=${encodeURIComponent(rate)}`;
  const res = await fetch(`${AppConfig.API_BASE}${path}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Partial load failed (${res.status})`);
  return res.text();
}

// ── Auto-refresh ──────────────────────────────────────────────────────────────
// FIX: The old setInterval had no way to stop it (e.g. on logout).
//      Now returns a cancel function so Auth.js can call it on doLogout().
//
// Usage:
//   const stopRefresh = startAutoRefresh(30);
//   // later:
//   stopRefresh();

function startAutoRefresh(intervalSeconds = 30) {
  const id = setInterval(async () => {
    await loadAllData();
    renderTable();
    buildNotifications();
  }, intervalSeconds * 1000);

  return () => clearInterval(id); // cancel handle
}

