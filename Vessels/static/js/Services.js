// ─── Services.js ──────────────────────────────────────────────────────────────
// Service row management: adding, editing, collecting, and the service sub-modal.
// Depends on: State.js, Utils.js, Api.js
// No innerHTML used for user-supplied data — all dynamic content via DOM APIs.
// ─────────────────────────────────────────────────────────────────────────────


// ── Service row ───────────────────────────────────────────────────────────────

function addServiceRow(listId, key = '', val = '') {
  const list = document.getElementById(listId);
  if (!list) return;

  const div = document.createElement('div');
  div.className = 'svc-form-row';

  // ── Select ──
  const select = document.createElement('select');
  select.className = 'svc-key-select';
  select.addEventListener('change', () => handleServiceKeyChange(select));

  AppConstants.SERVICE_OPTIONS.forEach(o => {
    const opt = document.createElement('option');
    opt.value       = o;
    opt.textContent = o || '— Select service —';
    if (o === key) opt.selected = true;
    select.appendChild(opt);
  });

  // ── Detail area ──
  const area = document.createElement('div');
  area.className = 'svc-detail-area';
  area.style.flex = '1';

  // ── Remove button ──
  const removeBtn = document.createElement('button');
  removeBtn.className   = 'remove-svc-btn';
  removeBtn.textContent = '✕';
  removeBtn.addEventListener('click', () => removeSvcRow(div));

  div.appendChild(select);
  div.appendChild(area);
  div.appendChild(removeBtn);
  list.appendChild(div);

  if (key) {
    if (val) AppState.tempServiceData[key] = val;
    div.dataset.serviceKey = key;
    handleServiceKeyChange(select);
  }
}


function removeSvcRow(row) {
  const key = row.querySelector('.svc-key-select')?.value;
  if (key === 'Crew Change') {
    AppState.tempCrewData = { onSigners: [], offSigners: [] };
  } else if (key) {
    delete AppState.tempServiceData[key];
  }
  row.remove();
}


// ── Handle service type change ────────────────────────────────────────────────

function handleServiceKeyChange(sel) {
  const row     = sel.closest('.svc-form-row');
  const prevKey = row.dataset.serviceKey;
  const key     = sel.value;
  const area    = row.querySelector('.svc-detail-area');

  // Guard: prevent duplicate service types
  if (key) {
    const listEl  = row.closest('[id$="-services-list"]');
    const allRows = listEl ? listEl.querySelectorAll('.svc-form-row') : [];
    const isDupe  = [...allRows].some(
      r => r !== row && r.querySelector('.svc-key-select')?.value === key
    );
    if (isDupe) {
      showToast(`"${key}" is already added. Each service can only appear once.`, 'warn');
      sel.value = prevKey || '';
      if (!prevKey) area.innerHTML = '';
      return;
    }
  }

  // Clean up previous key
  if (prevKey && prevKey !== key) {
    if (prevKey === 'Crew Change') {
      AppState.tempCrewData = { onSigners: [], offSigners: [] };
    } else {
      delete AppState.tempServiceData[prevKey];
    }
  }

  delete row.dataset.crewChange;
  row.dataset.serviceKey = key;
  area.textContent = '';  // clear area safely

  if (!key) return;

  if (key === 'Crew Change') {
    _renderCrewChangeArea(area, row);
    return;
  }

  const existing  = AppState.tempServiceData[key] || {};
  const rawSvc    = AppState.data[AppState.currentModalIdx]
                      ?.servicesRaw?.find(s => s.service_type === key);
  const handledBy = rawSvc?.handled_by || null;

  _renderServiceChip(area, key, existing, handledBy);
}


// ── Crew Change area ──────────────────────────────────────────────────────────

function _renderCrewChangeArea(area, row) {
  const rawSvc    = (AppState.currentModalIdx >= 0)
    ? AppState.data[AppState.currentModalIdx]
        ?.servicesRaw?.find(s => s.service_type === 'Crew Change')
    : null;
  const handledBy = rawSvc?.handled_by || null;

  // Summary line
  const summary = document.createElement('div');
  summary.className = 'crew-summary-info';
  _updateCrewSummaryText(summary);

  // Manage crew button
  const manageBtn = document.createElement('button');
  manageBtn.type      = 'button';
  manageBtn.className = 'btn-manage-crew';
  manageBtn.textContent = 'Manage Crew';
  manageBtn.addEventListener('click', openCrewModal);

  // Agent select
  const agentSel = _buildAgentSelect(handledBy);

  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;gap:8px;align-items:center;margin-top:6px;';
  controls.appendChild(manageBtn);
  controls.appendChild(agentSel);

  area.appendChild(summary);
  area.appendChild(controls);
  row.dataset.crewChange = 'true';
}

function _updateCrewSummaryText(el) {
  el.textContent =
    `${AppState.tempCrewData.onSigners.length} on‑signers, ` +
    `${AppState.tempCrewData.offSigners.length} off‑signers`;
}

// Called from Crew.js after crew modal saves so the summary updates live
function refreshCrewSummaryInRow() {
  const summary = document.querySelector('.svc-form-row[data-crew-change] .crew-summary-info');
  if (summary) _updateCrewSummaryText(summary);
}


// ── Service chip (non-crew) ───────────────────────────────────────────────────

function _renderServiceChip(area, key, d, handledBy) {
  area.textContent = '';

  const chip = document.createElement('div');
  chip.className = 'svc-chip';

  // Summary span
  const summarySpan = document.createElement('span');
  summarySpan.className   = 'svc-chip-summary';
  summarySpan.textContent = _buildSummaryText(key, d);

  // Agent select
  const agentSel = _buildAgentSelect(handledBy);

  // Edit button
  const editBtn = document.createElement('button');
  editBtn.type      = 'button';
  editBtn.className = 'svc-edit-btn';
  editBtn.textContent = '✏ Edit';
  editBtn.addEventListener('click', () => {
    openServiceModal(key, area.closest('.svc-form-row'));
  });

  chip.appendChild(summarySpan);
  chip.appendChild(agentSel);
  chip.appendChild(editBtn);
  area.appendChild(chip);
}

function _buildSummaryText(key, d) {
  if (AppConstants.MULTI_ENTRY_SERVICES.has(key)) {
    const entries = Array.isArray(d) ? d : [];
    return entries.length
      ? `${entries.length} entr${entries.length > 1 ? 'ies' : 'y'}`
      : 'No entries yet';
  }
  if (key === 'Cash to Master') {
    return d.amount
      ? `${d.amountCurrency || 'USD'} ${d.amount} @ ${d.percentage || 0}%`
      : 'Not set';
  }
  if (key === 'Others / Remarks') {
    return (typeof d === 'string' && d)
      ? d.slice(0, 40) + (d.length > 40 ? '…' : '')
      : 'Not set';
  }
  const cost = d.cost    ? `Cost: ${d.costCurrency    || 'EGP'} ${d.cost}`    : '';
  const rev  = d.revenue ? `Rev: ${d.revenueCurrency  || 'EGP'} ${d.revenue}` : '';
  return [cost, rev].filter(Boolean).join(' · ') || 'Not set';
}

function _buildAgentSelect(handledBy) {
  const sel = document.createElement('select');
  sel.className = 'svc-agent-select';
  sel.title     = 'Handled by';

  const blank = document.createElement('option');
  blank.value       = '';
  blank.textContent = '— Agent —';
  sel.appendChild(blank);

  (AppState.agents || []).forEach(a => {
    const opt = document.createElement('option');
    opt.value       = a.id;
    opt.textContent = a.name;
    if (a.id === handledBy) opt.selected = true;
    sel.appendChild(opt);
  });

  return sel;
}


// ── Service sub-modal ─────────────────────────────────────────────────────────

async function openServiceModal(key, row) {
  AppState.currentSvcKey = key;
  AppState.currentSvcRow = row;

  const rate = rateForDate(
    document.getElementById('es-date')?.value ||
    document.getElementById('av-date')?.value || ''
  );

  // Remove any existing sub-modal
  document.getElementById('svcSubModal')?.remove();

  // ── Build modal DOM entirely without innerHTML ──

  const overlay = document.createElement('div');
  overlay.id        = 'svcSubModal';
  overlay.className = 'svc-sub-modal-overlay';
  overlay.addEventListener('click', e => { if (e.target === overlay) closeSvcModal(false); });

  const modal = document.createElement('div');
  modal.className = 'svc-sub-modal';

  // Header
  const header = document.createElement('div');
  header.className = 'svc-sub-modal-header';

  const title = document.createElement('div');
  title.className   = 'svc-sub-modal-title';
  title.textContent = key;                      // textContent — safe

  const closeBtn = document.createElement('button');
  closeBtn.className   = 'svc-sub-modal-close';
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', () => closeSvcModal(false));

  header.appendChild(title);
  header.appendChild(closeBtn);

  // Body
  const body = document.createElement('div');
  body.className = 'svc-sub-modal-body';
  body.id        = 'svcModalBody';

  const loading = document.createElement('div');
  loading.className   = 'loading-placeholder';
  loading.textContent = 'Loading…';
  body.appendChild(loading);

  // Footer
  const footer = document.createElement('div');
  footer.className = 'svc-sub-modal-footer';

  const cancelBtn = document.createElement('button');
  cancelBtn.className   = 'btn-secondary';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.addEventListener('click', () => closeSvcModal(false));

  const saveBtn = document.createElement('button');
  saveBtn.className   = 'btn-primary';
  saveBtn.textContent = 'Save';
  saveBtn.addEventListener('click', () => closeSvcModal(true));

  footer.appendChild(cancelBtn);
  footer.appendChild(saveBtn);

  modal.appendChild(header);
  modal.appendChild(body);
  modal.appendChild(footer);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  // Load partial HTML from server into body
  // The partial HTML comes from Django templates (trusted) so innerHTML is safe here
  try {
    const html = await fetchServicePartial(key, rate);
    body.innerHTML = html;
    _populateSvcModalFields(key);
  } catch (err) {
    body.textContent = `Failed to load form: ${err.message}`;
  }
}

// Pre-fill modal fields from existing tempServiceData
function _populateSvcModalFields(key) {
  const d = AppState.tempServiceData[key];
  if (!d) return;

  if (AppConstants.MULTI_ENTRY_SERVICES.has(key)) {
    const entries = Array.isArray(d) ? d : [];
    // Clear any default empty row the partial may have rendered
    const list = document.getElementById('multi-entry-list');
    if (list) list.textContent = '';
    entries.forEach(e => addMultiEntry(key, e));
    return;
  }

  if (key === 'Others / Remarks') {
    const el = document.getElementById('svc-val');
    if (el && typeof d === 'string') el.value = d;
    return;
  }

  // Generic fields
  const fields = {
    'svc-cost':         d.cost         || '',
    'svc-cost-cur':     d.costCurrency || '',
    'svc-revenue':      d.revenue      || '',
    'svc-rev-cur':      d.revenueCurrency || '',
    'svc-rate':         d.exchangeRate || '',
    'svc-amount':       d.amount       || '',
    'svc-pct':          d.percentage   || '',
    'svc-patient-name': d.patientName  || '',
    'svc-cert-name':    d.certName     || '',
    'svc-fw-quantity':  d.quantity     || '',
  };

  Object.entries(fields).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el && val !== '') el.value = val;
  });
}


function closeSvcModal(save) {
  if (save) {
    const data = collectSvcModalData(AppState.currentSvcKey);
    if (data !== null) {
      AppState.tempServiceData[AppState.currentSvcKey] = data;
      const area = AppState.currentSvcRow?.querySelector('.svc-detail-area');
      if (area) {
        _renderServiceChip(area, AppState.currentSvcKey, data, null);
      }
    }
  }
  document.getElementById('svcSubModal')?.remove();
}


// ── Collect modal data ────────────────────────────────────────────────────────

function collectSvcModalData(key) {
  const rateEl        = document.getElementById('svc-rate');
  const rate          = rateEl?.value || '';
  const effectiveRate = rate || rateForDate(
    document.getElementById('es-date')?.value || ''
  );

  if (AppConstants.MULTI_ENTRY_SERVICES.has(key)) {
    const entries = [];
    document.querySelectorAll('#multi-entry-list .multi-entry-row').forEach(row => {
      const awb     = row.querySelector('.me-awb')?.value.trim()  || '';
      const weight  = row.querySelector('.me-weight')?.value       || '';
      const cost    = row.querySelector('.me-cost')?.value         || '';
      const costCur = row.querySelector('.me-cost-cur')?.value     || 'EGP';
      const revenue = row.querySelector('.me-revenue')?.value      || '';
      const revCur  = row.querySelector('.me-rev-cur')?.value      || 'EGP';

      const profitEGP = calcProfit(
        toEGP(cost,    costCur, effectiveRate),
        toEGP(revenue, revCur,  effectiveRate)
      );

      const entry = {
        awb,
        cost,     costCurrency:    costCur,
        revenue,  revenueCurrency: revCur,
        profitEGP: profitEGP.toFixed(2),
      };
      if (weight)        entry.weight       = weight;
      if (effectiveRate) entry.exchangeRate = effectiveRate;
      entries.push(entry);
    });
    return entries;
  }

  if (key === 'Cash to Master') {
    const amount    = document.getElementById('svc-amount')?.value   || '';
    const amountCur = document.getElementById('svc-cost-cur')?.value || 'USD';
    const pct       = parseFloat(document.getElementById('svc-pct')?.value) || 0;
    const revenueRaw = parseFloat(amount) * pct / 100;
    const revenueEGP = toEGP(revenueRaw, amountCur, effectiveRate);
    const costEGP    = toEGP(parseFloat(amount) || 0, amountCur, effectiveRate);
    return {
      amount,
      amountCurrency: amountCur,
      percentage:     pct,
      exchangeRate:   effectiveRate,
      revenueEGP:     revenueEGP.toFixed(2),
      profitEGP:      calcProfit(costEGP, revenueEGP).toFixed(2),
    };
  }

  if (key === 'Others / Remarks') {
    return document.getElementById('svc-val')?.value.trim() || '';
  }

  // Generic cost/revenue service
  const cost    = document.getElementById('svc-cost')?.value     || '';
  const costCur = document.getElementById('svc-cost-cur')?.value || 'EGP';
  const revenue = document.getElementById('svc-revenue')?.value  || '';
  const revCur  = document.getElementById('svc-rev-cur')?.value  || 'EGP';

  const profitEGP = calcProfit(
    toEGP(cost,    costCur, effectiveRate),
    toEGP(revenue, revCur,  effectiveRate)
  );

  const result = {
    cost,     costCurrency:    costCur,
    revenue,  revenueCurrency: revCur,
    exchangeRate: effectiveRate,
    profitEGP:    profitEGP.toFixed(2),
  };

  const patientName = document.getElementById('svc-patient-name')?.value.trim() || '';
  const certName    = document.getElementById('svc-cert-name')?.value.trim()    || '';
  const quantity    = document.getElementById('svc-fw-quantity')?.value.trim()  || '';
  if (patientName) result.patientName = patientName;
  if (certName)    result.certName    = certName;
  if (quantity)    result.quantity    = quantity;

  return result;
}


// ── Collect all services from a list (returns array for Django) ───────────────

function collectServices(listId) {
  const services = [];
  const seen     = new Set();

  document.querySelectorAll(`#${listId} .svc-form-row`).forEach(row => {
    const key = row.querySelector('.svc-key-select')?.value?.trim();
    if (!key || seen.has(key)) return;
    seen.add(key);

    const handledByVal = row.querySelector('.svc-agent-select')?.value || null;
    const handledBy    = handledByVal ? parseInt(handledByVal, 10) : null;

    if (key === 'Crew Change') {
      services.push({
        service_type: 'Crew Change',
        data: {
          onSigners:  AppState.tempCrewData.onSigners  || [],
          offSigners: AppState.tempCrewData.offSigners || [],
        },
        handled_by: handledBy,
      });
    } else {
      services.push({
        service_type: key,
        data:         AppState.tempServiceData[key] ?? {},
        handled_by:   handledBy,
      });
    }
  });

  return services;
}


// ── Multi-entry rows ──────────────────────────────────────────────────────────

function addMultiEntry(key, e = {}) {
  const list = document.getElementById('multi-entry-list');
  if (!list) return;

  const hasWeight = key === 'Delivery Parcels';
  const row       = document.createElement('div');
  row.className   = 'multi-entry-row';

  // Header
  const rowHeader = document.createElement('div');
  rowHeader.className = 'multi-entry-header';

  const label = document.createElement('span');
  label.className = 'multi-entry-label';

  const removeBtn = document.createElement('button');
  removeBtn.type        = 'button';
  removeBtn.className   = 'btn-remove-entry';
  removeBtn.textContent = 'Remove';
  removeBtn.addEventListener('click', () => {
    row.remove();
    renumberEntries();
  });

  rowHeader.appendChild(label);
  rowHeader.appendChild(removeBtn);

  // Fields container
  const fields = document.createElement('div');
  fields.className = 'multi-entry-fields';

  // AWB + optional weight row
  const topGroup = document.createElement('div');
  topGroup.className = `field-group ${hasWeight ? 'two-col' : 'one-col'}`;

  topGroup.appendChild(_field('AWB No.',    'text',   'me-awb',    e.awb    || '', 'e.g. 123-45678901'));
  if (hasWeight) {
    topGroup.appendChild(_field('Weight (kg)', 'number', 'me-weight', e.weight || '', '0.0'));
  }

  // Revenue + Cost row
  const bottomGroup = document.createElement('div');
  bottomGroup.className = 'field-group four-col';

  const revInput  = _field('Revenue', 'number', 'me-revenue', e.revenue || '', '0.00');
  const revSelWrap = _currencyField(e.revenueCurrency || 'USD', ['USD', 'EGP']);
  const costInput = _field('Cost',    'number', 'me-cost',    e.cost    || '', '0.00');
  const costSelWrap = _currencyField(e.costCurrency || 'EGP', ['EGP', 'USD']);

  // Rename selects for collectSvcModalData
  revSelWrap.querySelector('select').className  = 'me-rev-cur';
  costSelWrap.querySelector('select').className = 'me-cost-cur';

  bottomGroup.appendChild(revInput);
  bottomGroup.appendChild(revSelWrap);
  bottomGroup.appendChild(costInput);
  bottomGroup.appendChild(costSelWrap);

  fields.appendChild(topGroup);
  fields.appendChild(bottomGroup);
  row.appendChild(rowHeader);
  row.appendChild(fields);
  list.appendChild(row);
  renumberEntries();
}

// Small DOM helper: labeled input field wrapper
function _field(labelText, type, className, value, placeholder) {
  const wrap  = document.createElement('div');
  wrap.className = 'field';

  const lbl   = document.createElement('label');
  lbl.textContent = labelText;

  const input = document.createElement('input');
  input.type        = type;
  input.className   = className;
  input.value       = value;
  input.placeholder = placeholder;

  wrap.appendChild(lbl);
  wrap.appendChild(input);
  return wrap;
}

// Small DOM helper: labeled currency select wrapper
function _currencyField(selected, options) {
  const wrap = document.createElement('div');
  wrap.className = 'field';

  const lbl = document.createElement('label');
  lbl.innerHTML = '&nbsp;';

  const sel = document.createElement('select');
  options.forEach(o => {
    const opt = document.createElement('option');
    opt.value       = o;
    opt.textContent = o;
    if (o === selected) opt.selected = true;
    sel.appendChild(opt);
  });

  wrap.appendChild(lbl);
  wrap.appendChild(sel);
  return wrap;
}

function renumberEntries() {
  document.querySelectorAll('#multi-entry-list .multi-entry-row').forEach((row, i) => {
    const lbl = row.querySelector('.multi-entry-label');
    if (lbl) lbl.textContent = `Entry ${i + 1}`;
  });
}