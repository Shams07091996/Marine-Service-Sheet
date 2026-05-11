const TIMELINE_EVENTS = Object.freeze([
  { key: "arrived", label: "Arrived" },
  { key: "berthed", label: "Berthed" },
  { key: "began_operation", label: "Began Operation" },
  { key: "finished_operation", label: "Finished Operation" },
  { key: "sailed", label: "Sailed" },
]);

// ── Convert ISO → DD.MM.YYYY HH:mm ───────────────────────────────────────────
function isoToDisplay(str) {
  if (!str) return "";
  // Handle "2026-05-07T12:00:00Z", "2026-05-07T12:00:00", "2026-05-07 12:00"
  const clean = str.replace("Z", "").replace("T", " ").trim();
  const spaceIdx = clean.indexOf(" ");
  const datePart = spaceIdx > -1 ? clean.slice(0, spaceIdx) : clean;
  const timePart =
    spaceIdx > -1 ? clean.slice(spaceIdx + 1, spaceIdx + 6) : "00:00";
  const [yyyy, mm, dd] = datePart.split("-");
  if (!yyyy || !mm || !dd) return "";
  return `${dd}.${mm}.${yyyy} ${timePart}`;
}

// ── Validate chronological order ──────────────────────────────────────────────
function validateTimelineOrder() {
  const values = {};
  for (const e of TIMELINE_EVENTS) {
    const val = document.getElementById(`tl-dt-${e.key}`)?.value.trim();
    if (val) values[e.key] = _toISODateTime(val); // reuse existing converter
  }

  const order = TIMELINE_EVENTS.map((e) => e.key).filter((k) => values[k]);
  for (let i = 1; i < order.length; i++) {
    if (values[order[i]] < values[order[i - 1]]) {
      const a = TIMELINE_EVENTS.find((e) => e.key === order[i - 1]).label;
      const b = TIMELINE_EVENTS.find((e) => e.key === order[i]).label;
      return `"${b}" cannot be before "${a}"`;
    }
  }
  return null;
}

function parseUserDateInput(str) {
  if (!str) return '';
  // Normalize: replace newlines and multiple spaces with a single space
  str = str.trim().replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ');

  const spaceIdx = str.indexOf(' ');
  const datePart = spaceIdx > -1 ? str.slice(0, spaceIdx) : str;
  const timePart = spaceIdx > -1 ? str.slice(spaceIdx + 1).replace(':', '') : '0000';

  const dateCleaned = datePart.replace(/[\/\-\.]/g, '.');
  const dateBits = dateCleaned.split('.');
  if (dateBits.length !== 3) return '';

  let [dd, mm, yyyy] = dateBits;
  if (dd.length === 4) [yyyy, mm, dd] = [dd, mm, yyyy];

  const timePadded = timePart.padStart(4, '0');
  const hh = timePadded.slice(0, 2);
  const mn = timePadded.slice(2, 4);

  if (parseInt(hh) > 23 || parseInt(mn) > 59) return '';
  if (!dd || !mm || !yyyy || yyyy.length !== 4) return '';

  return `${dd.padStart(2, '0')}.${mm.padStart(2, '0')}.${yyyy} ${hh}:${mn}`;
}
// ── Open modal ────────────────────────────────────────────────────────────────
function openTimelineModal(idx) {
  AppState.currentModalIdx = idx;
  const r = AppState.data[idx];

  document.getElementById('tl-vessel-name').textContent = `⏱ ${r.vesselName}`;
  document.getElementById('tl-vessel-sub').textContent  = `${r.date} — ${r.opr} / ${r.poc}`;

  const existing = {};
  for (const t of r.timeline || []) existing[t.event] = t;

  const frag = document.createDocumentFragment();

  for (const e of TIMELINE_EVENTS) {
    const saved = existing[e.key] || {};
    const row   = document.getElementById('tpl-tl-event-row')
      .content.firstElementChild.cloneNode(true);

    row.querySelector('.tl-event-label').textContent = e.label;

    const dtInput = row.querySelector('.tl-datetime');
    dtInput.id            = `tl-dt-${e.key}`;
    dtInput.dataset.event = e.key;
    dtInput.value         = isoToDisplay(saved.datetime || '');

    // Reformat on blur
    dtInput.addEventListener('blur', () => {
      const parsed = parseUserDateInput(dtInput.value);
      if (parsed) dtInput.value = parsed;
      else if (dtInput.value) showToast('Invalid date format. Use: DD/MM/YYYY HHmm', 'warn');
    });

    const noteInput = row.querySelector('.tl-note');
    noteInput.dataset.event = e.key;
    noteInput.value         = saved.note || '';

    frag.appendChild(row);
  }

  const container = document.getElementById('tl-events');
  container.innerHTML = '';
  container.appendChild(frag);

  openModal('timelineOverlay');
}

// ── Save ──────────────────────────────────────────────────────────────────────
async function saveTimeline() {
  const idx = AppState.currentModalIdx;
  if (idx < 0) return;

  // Validate order before saving
  const orderError = validateTimelineOrder();
  if (orderError) {
    showToast(orderError, "warn");
    return;
  }

  const vessel = AppState.data[idx];
  const saves = [];

  for (const row of document.querySelectorAll(".tl-event-row")) {
    const dtInput = row.querySelector(".tl-datetime");
    let datetime = dtInput.value.trim();
    if (!datetime) continue;

    // Normalize whatever the user typed
    datetime = parseUserDateInput(datetime) || datetime;

    if (!isValidDateTime(datetime)) {
      showToast(
        `Invalid date for ${dtInput.dataset.event}. Use DD/MM/YYYY HHmm`,
        "warn",
      );
      return;
    }

    const event = dtInput.dataset.event;
    const note = row.querySelector(".tl-note").value.trim();
    saves.push(apiSaveTimeline(vessel._id, event, datetime, note));
  }

  if (!saves.length) {
    showToast("No dates entered — nothing to save.", "info");
    return;
  }

  if (_stopAutoRefresh) {
    _stopAutoRefresh();
    _stopAutoRefresh = null;
  }

  try {
    await Promise.all(saves);
    closeModal("timelineOverlay");
    await loadAllData();
    renderTable();
    showToast("Timeline saved.", "success");
  } catch (err) {
    showToast(`Failed to save timeline: ${err.message}`, "error");
  } finally {
    _stopAutoRefresh = startAutoRefresh(30);
  }
}

window.openTimelineModal = openTimelineModal;
window.saveTimeline = saveTimeline;
