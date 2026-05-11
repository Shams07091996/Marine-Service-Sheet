// ─── modals.js ────────────────────────────────────────────────────────────────
// All modal orchestration: add vessel, edit vessel, vessel summary, delete.
// Depends on: state.js, utils.js, api.js, services.js
// ─────────────────────────────────────────────────────────────────────────────

// ── Add Vessel modal ──────────────────────────────────────────────────────────

function openAddVesselModal() {
  document.getElementById("av-name").value = "";
  document.getElementById("av-date").value = "";
  document.getElementById("av-port").value = AppState.userPort || "alexandria";
  document.getElementById("av-port").disabled = AppState.userRole !== "admin";
  document.getElementById("av-services-list").innerHTML = "";

  populateSelect(document.getElementById("av-opr"), AppState.oprOptions, null);
  populateSelect(document.getElementById("av-poc"), AppState.pocOptions, null);

  AppState.tempCrewData = { onSigners: [], offSigners: [] };

  openModal("addVesselOverlay");
}

function closeAddVesselDirect() {
  closeModal("addVesselOverlay");
}

async function saveNewVessel() {
  const name = document.getElementById("av-name").value.trim().toUpperCase();
  const date = document.getElementById("av-date").value.trim();
  const oprId = document.getElementById("av-opr").value;
  const pocId = document.getElementById("av-poc").value;
  const port = document.getElementById("av-port").value;
  console.log("oprId:", oprId, "pocId:", pocId);
  console.log("oprOptions:", AppState.oprOptions);

  if (!name) {
    showToast("Please enter a vessel name.", "warn");
    return false;
  }
  if (!isValidDate(date) && !isValidDateTime(date)) {
    showToast("Invalid date format.", "warn");
    return;
  }
  if (!oprId) {
    showToast("Please select an OPR.", "warn");
    return false;
  }

  const services = collectServices("av-services-list");

  try {
    await apiCreateVessel({
      vessel_name: name,
      date,
      opr: oprId,
      poc: pocId || null,
      port,
      services,
    });
    closeAddVesselDirect();
    await loadAllData();
    renderTable();
    showToast(`${name} added successfully.`, "success");
    return true;
  } catch (err) {
    console.error("saveNewVessel:", err);
    showToast(`Failed to save vessel: ${err.message}`, "error");
    return false;
  }
}

// Fixed: resets modal properly before reopening
async function saveAndAddAnother() {
  const saved = await saveNewVessel();
  if (saved) openAddVesselModal();
}

// ── Edit modal ────────────────────────────────────────────────────────────────

function openEditModal(idx) {
  AppState.currentModalIdx = idx;
  const r = AppState.data[idx];

  document.getElementById("es-name").value = r.vesselName;
  document.getElementById("es-date").value = r.date;
  document.getElementById("es-port").value = r.port || "alexandria";
  document.getElementById("es-port").disabled = AppState.userRole !== "admin";

  populateSelect(
    document.getElementById("es-opr"),
    AppState.oprOptions,
    r.opr_id,
  );
  populateSelect(
    document.getElementById("es-poc"),
    AppState.pocOptions,
    r.poc_id,
  );
  populateAgentSelect(
    document.getElementById("es-entered-by"),
    AppState.agents,
    r.entered_by,
  );
  populateAgentSelect(
    document.getElementById("es-sailed-by"),
    AppState.agents,
    r.sailed_by,
  );

  document.getElementById("es-vessel-name").textContent = "✏ " + r.vesselName;
  document.getElementById("es-vessel-sub").textContent =
    `${r.date} — ${r.opr} / ${r.poc}`;

  // Reset transient state

  AppState.tempServiceData = {};
  AppState.tempCrewData = { onSigners: [], offSigners: [] };
  document.getElementById("es-services-list").innerHTML = "";

  const seenKeys = new Set();
  Object.entries(r.services || {}).forEach(([key, data]) => {
    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    if (key === "Crew Change") {
      AppState.tempCrewData = {
        onSigners: data?.onSigners || [],
        offSigners: data?.offSigners || [],
      };
    } else {
      AppState.tempServiceData[key] = data;
    }
    addServiceRow("es-services-list", key, data);
  });

  openModal("editServicesOverlay");
}

function closeEditServicesDirect() {
  closeModal("editServicesOverlay");
}

async function saveEditedServices() {
  if (AppState.currentModalIdx < 0) return;
  const vessel = AppState.data[AppState.currentModalIdx];

  const name = document.getElementById("es-name").value.trim().toUpperCase();
  const date = document.getElementById("es-date").value.trim();
  const oprId = document.getElementById("es-opr").value;
  const pocId = document.getElementById("es-poc").value;
  const port = document.getElementById("es-port").value;
  const enteredBy = document.getElementById("es-entered-by").value || null;
  const sailedBy = document.getElementById("es-sailed-by").value || null;

  if (!name) {
    showToast("Please enter a vessel name.", "warn");
    return;
  }
  if (!isValidDate(date) && !isValidDateTime(date)) {
    showToast("Invalid date format.", "warn");
    return;
  }

  const servicesPayload = collectServices("es-services-list");
  console.log("services being saved:", JSON.stringify(servicesPayload));

  try {
    await apiPatchVessel(vessel._id, {
      vessel_name: name,
      date,
      opr: oprId,
      poc: pocId,
      port,
      entered_by: enteredBy,
      sailed_by: sailedBy,
      sailed_at: sailedBy ? new Date().toISOString() : null,
      services: servicesPayload,
    });
    closeEditServicesDirect();
    await loadAllData();
    renderTable();
    showToast(`${name} updated successfully.`, "success");
  } catch (err) {
    console.error("saveEditedServices:", err);
    showToast(`Failed to update vessel: ${err.message}`, "error");
  }
}

// ── Delete vessel ─────────────────────────────────────────────────────────────

async function deleteCurrentVessel() {
  if (AppState.currentModalIdx < 0) return;
  const vessel = AppState.data[AppState.currentModalIdx]; // ← ADD THIS

  if (!confirm(`Delete "${vessel.vesselName}"? This cannot be undone.`)) return;

  try {
    await apiDeleteVessel(vessel._id);
    closeEditServicesDirect();
    await loadAllData();
    renderTable();
    showToast(`${vessel.vesselName} deleted.`, "success");
  } catch (err) {
    console.error("deleteCurrentVessel:", err);
    showToast(`Failed to delete vessel: ${err.message}`, "error");
  }
}

async function deleteVesselById(idx) {
  const vessel = AppState.data[idx];
  if (!confirm(`Delete "${vessel.vesselName}"? This cannot be undone.`)) return;

  try {
    await apiDeleteVessel(vessel._id);
    await loadAllData();
    renderTable();
    showToast(`${vessel.vesselName} deleted.`, "success");
  } catch (err) {
    console.error("deleteVesselById:", err);
    showToast(`Failed to delete vessel: ${err.message}`, "error");
  }
}

// ── Quick add ─────────────────────────────────────────────────────────────────

function clearQuickAdd() {
  document.getElementById("qa-name").value = "";
  document.getElementById("qa-date").value = "";
}

async function quickAddVessel() {
  const name = document.getElementById("qa-name").value.trim().toUpperCase();
  const date = document.getElementById("qa-date").value.trim();
  const oprId = document.getElementById("qa-opr").value;
  const pocId = document.getElementById("qa-poc").value;

  if (!name) {
    document.getElementById("qa-name").focus();
    return;
  }
  if (!isValidDate(date) && !isValidDateTime(date)) {
    showToast("Invalid date format.", "warn");
    return;
  }
  if (!oprId) {
    showToast("Please select an OPR", "warn");
    return;
  }

  try {
    await apiCreateVessel({
      vessel_name: name,
      date,
      opr: oprId,
      poc: pocId || null,
      port: AppState.userPort || "alexandria",
      services: [],
    });
    clearQuickAdd();
    await loadAllData();
    renderTable();
    showToast(`${name} added.`, "success");
  } catch (err) {
    console.error("quickAddVessel:", err);
    showToast(`Failed to add vessel: ${err.message}`, "error");
  }
}

async function quickAddAndOpen() {
  await quickAddVessel();
  if (AppState.data.length > 0) openEditModal(AppState.data.length - 1);
}

// ── Vessel Summary modal ──────────────────────────────────────────────────────

function openVesselSummary(idx) {
  const r = AppState.data[idx];
  const svcKeys = Object.keys(r.services || {});
  const oprClass = getOprClass(r.opr);

  document.getElementById("vs-vessel").textContent = r.vesselName;
  document.getElementById("vs-meta").innerHTML =
    `<span class="opr-badge opr-${oprClass}">${escapeHtml(r.opr)}</span>
     <span class="poc-badge">${escapeHtml(r.poc)}</span>
     <span class="vs-date">📅 ${r.date}</span>`;

  let html = "";

  if (svcKeys.length === 0) {
    html = '<div class="no-services-msg">No services recorded.</div>';
  } else {
    const nonCrewKeys = svcKeys.filter((k) => k !== "Crew Change");
    let grandProfit = 0;

    nonCrewKeys.forEach((k) => {
      const v = r.services[k];
      html += renderServiceDetail(k, v);
      if (Array.isArray(v)) {
        v.forEach((e) => {
          grandProfit += parseFloat(e.profitEGP) || 0;
        });
      } else if (v && typeof v === "object") {
        grandProfit += parseFloat(v.profitEGP) || 0;
      }
    });

    if (r.services["Crew Change"]) {
      html += renderCrewSummary(r.services["Crew Change"]);
    }

    if (nonCrewKeys.length > 0) {
      const color = grandProfit >= 0 ? "var(--success)" : "var(--danger)";
      html += `
        <div class="grand-profit-banner">
          <div class="grand-profit-label">TOTAL PROFIT (EGP)</div>
          <div class="grand-profit-value" style="color:${color};">
            ${grandProfit >= 0 ? "+" : ""}${grandProfit.toFixed(2)} EGP
          </div>
        </div>`;
    }
  }

  document.getElementById("vs-body").innerHTML = html;
  openModal("vesselSummaryOverlay");
}

// ── Service detail renderer ───────────────────────────────────────────────────

function renderServiceDetail(key, val) {
  const pill = (label, value, color = "var(--success)") => `
    <div class="summary-pill">
      <div class="summary-pill-label">${label}</div>
      <div class="summary-pill-value" style="color:${color};">${value || "—"}</div>
    </div>`;

  const profitColor = (p) =>
    parseFloat(p) >= 0 ? "var(--success)" : "var(--danger)";

  let html = `
    <div class="svc-detail-card">
      <div class="svc-detail-title">⚙ ${escapeHtml(key)}</div>`;

  if (typeof val === "string") {
    html += `<div class="svc-detail-text">${escapeHtml(val)}</div>`;
    return html + "</div>";
  }

  if (Array.isArray(val)) {
    if (val.length === 0) {
      html += `<div class="svc-detail-empty">No entries.</div>`;
    } else {
      let totalProfit = 0;
      val.forEach((e, i) => {
        const profit = parseFloat(e.profitEGP) || 0;
        totalProfit += profit;
        html += `
          <div class="svc-entry-row">
            <div class="svc-entry-label">
              Entry ${i + 1}${e.awb ? ` — AWB: <strong>${escapeHtml(e.awb)}</strong>` : ""}
            </div>
            <div class="summary-pills">
              ${e.weight ? pill("Weight", e.weight + " kg", "var(--white)") : ""}
              ${e.cost ? pill("Cost", `${e.costCurrency || "EGP"} ${e.cost}`, "var(--muted)") : ""}
              ${e.revenue ? pill("Revenue", `${e.revenueCurrency || "EGP"} ${e.revenue}`, "var(--success)") : ""}
              ${pill("Profit (EGP)", formatProfit(profit), profitColor(profit))}
            </div>
          </div>`;
      });
      html += `
        <div class="svc-totals">
          ${pill("Total Entries", String(val.length), "var(--white)")}
          ${pill("Total Profit (EGP)", formatProfit(totalProfit), profitColor(totalProfit))}
        </div>`;
    }
    return html + "</div>";
  }

  if (key === "Cash to Master") {
    const profit = parseFloat(val.profitEGP) || 0;
    html += `<div class="summary-pills">
      ${pill("Amount", `${val.amountCurrency || "USD"} ${val.amount || "—"}`, "var(--white)")}
      ${pill("Percentage", `${val.percentage || 0}%`, "var(--white)")}
      ${pill("Revenue (EGP)", val.revenueEGP || "—", "var(--success)")}
      ${pill("Profit (EGP)", formatProfit(profit), profitColor(profit))}
      ${val.exchangeRate ? pill("Rate Used", val.exchangeRate, "var(--gold)") : ""}
    </div>`;
    return html + "</div>";
  }

  if (typeof val === "object" && val !== null) {
    const profit = parseFloat(val.profitEGP) || 0;
    html += `<div class="summary-pills">
      ${pill("Cost", `${val.costCurrency || "EGP"} ${val.cost || "—"}`, "var(--muted)")}
      ${pill("Revenue", `${val.revenueCurrency || "EGP"} ${val.revenue || "—"}`, "var(--success)")}
      ${pill("Profit (EGP)", formatProfit(profit), profitColor(profit))}
      ${val.exchangeRate ? pill("Rate Used", val.exchangeRate, "var(--gold)") : ""}
    </div>`;
  }

  return html + "</div>";
}

// ── Crew summary (used inside vessel summary modal) ────────────────────────────

function renderCrewSummary(cc) {
  const on = cc.onSigners || [];
  const off = cc.offSigners || [];

  function buildCrewCards(list, group) {
    if (!list.length) return '<p class="crew-none">None</p>';
    return list
      .map((c) => {
        const p = c.personalStructured || {};
        const segs = c.flightStructured?.segments || [];
        const egyptSeg = segs.find((s) =>
          ["alex", "cairo", "egypt", "borg"].some((k) =>
            (s.arrivalCity || "").toLowerCase().includes(k),
          ),
        );

        const flightsHtml = egyptSeg
          ? `
        <div class="crew-flight-info">
          <span class="flight-no">${escapeHtml(egyptSeg.flightNo || "")} ${escapeHtml(egyptSeg.airline || "")}</span>
          <span class="flight-route">
            ${escapeHtml((egyptSeg.departureCity || "").split(",")[0])}
            <span class="flight-arrow">→</span>
            ${escapeHtml((egyptSeg.arrivalCity || "").split(",")[0])}
          </span>
          <span class="flight-time">${escapeHtml(egyptSeg.arrivalTime || "")}</span>
        </div>`
          : "";

        const docsHtml =
          p.dob || p.passport
            ? `
        <div class="crew-docs">
          ${p.dob ? `<span>DOB: <strong>${escapeHtml(p.dob)}</strong></span>` : ""}
          ${p.passport ? `<span>Passport: <strong>${escapeHtml(p.passport)}</strong></span>` : ""}
        </div>`
            : "";

        return `
        <div class="crew-rich-card ${group === "on" ? "on-card" : "off-card"}">
          <div class="crew-rich-top">
            <div class="crew-rich-name">${escapeHtml(c.name || "—")}</div>
            <div class="crew-rich-meta">
              ${p.rank ? `<span class="crew-meta-chip rank-chip">${escapeHtml(p.rank)}</span>` : ""}
              ${p.nationality ? `<span class="crew-meta-chip nat-chip">${escapeHtml(p.nationality)}</span>` : ""}
            </div>
          </div>
          ${docsHtml}
          ${flightsHtml}
          ${
            !segs.length && c.flightData
              ? `<div class="crew-raw-flight">${escapeHtml(c.flightData.slice(0, 120))}${c.flightData.length > 120 ? "…" : ""}</div>`
              : ""
          }
        </div>`;
      })
      .join("");
  }

  return `
    <div class="crew-summary-card">
      <div class="crew-summary-header">
        <span class="crew-summary-title">👥 Crew Change</span>
        <span class="crew-count-badge on-badge">↑ ${on.length} On</span>
        <span class="crew-count-badge off-badge">↓ ${off.length} Off</span>
      </div>
      <div class="crew-summary-body">
        <div class="crew-group-section on-section">
          <div class="crew-group-label on-label">↑ ON-SIGNERS <span class="crew-count-badge on-badge">${on.length}</span></div>
          <div class="crew-group-list">${buildCrewCards(on, "on")}</div>
        </div>
        <div class="crew-group-section off-section">
          <div class="crew-group-label off-label">↓ OFF-SIGNERS <span class="crew-count-badge off-badge">${off.length}</span></div>
          <div class="crew-group-list">${buildCrewCards(off, "off")}</div>
        </div>
      </div>
    </div>`;
}

