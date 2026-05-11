// ─── Settings.js ─────────────────────────────────────────────────────────────
// Settings page: manage OPRs, POCs, and Exchange Rates (Masterdata app).
// Depends on: Config.js, State.js, Api.js, Utils.js
// ─────────────────────────────────────────────────────────────────────────────

// ── Render Settings page ──────────────────────────────────────────────────────

function renderSettings() {
  renderOprList();
  renderPocList();
  renderAgentList();
  renderExchangeRateList();
}

// ── OPR ───────────────────────────────────────────────────────────────────────

function renderOprList() {
  const list = document.getElementById('st-opr-list');
  if (!list) return;

  list.innerHTML = AppState.oprOptions.map(opr => `
    <div class="st-item" data-id="${opr.id}">
      <span class="st-item-name">${escapeHtml(opr.name)}</span>
      <div class="st-item-actions">
        <button class="st-btn st-btn--edit" onclick="openEditOpr(${opr.id}, '${escapeHtml(opr.name)}')">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button class="st-btn st-btn--delete" onclick="deleteOpr(${opr.id}, '${escapeHtml(opr.name)}')">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('') || '<p class="st-empty">No OPRs defined yet.</p>';
}

function openAddOpr() {
  document.getElementById('st-opr-modal-title').textContent = 'Add OPR';
  document.getElementById('st-opr-id').value = '';
  document.getElementById('st-opr-name').value = '';
  openModal('oprModalOverlay');
}

function openEditOpr(id, name) {
  document.getElementById('st-opr-modal-title').textContent = 'Edit OPR';
  document.getElementById('st-opr-id').value = id;
  document.getElementById('st-opr-name').value = name;
  openModal('oprModalOverlay');
}

async function saveOpr() {
  const id   = document.getElementById('st-opr-id').value;
  const name = document.getElementById('st-opr-name').value.trim().toUpperCase();

  if (!name) { showToast('Please enter a name.', 'warn'); return; }

  try {
    if (id) {
      await _apiFetch(`/masterdata/oprs/${id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
      showToast('OPR updated.', 'success');
    } else {
      await _apiFetch('/masterdata/oprs/', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      showToast('OPR added.', 'success');
    }
    closeModal('oprModalOverlay');
    await reloadLookups();
    renderSettings();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
}

async function deleteOpr(id, name) {
  if (!confirm(`Delete OPR "${name}"? Vessels using this OPR will be affected.`)) return;
  try {
    await _apiFetch(`/masterdata/oprs/${id}/`, { method: 'DELETE' });
    showToast('OPR deleted.', 'success');
    await reloadLookups();
    renderSettings();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
}

// ── POC ───────────────────────────────────────────────────────────────────────

function renderPocList() {
  const list = document.getElementById('st-poc-list');
  if (!list) return;

  list.innerHTML = AppState.pocOptions.map(poc => `
    <div class="st-item" data-id="${poc.id}">
      <div class="st-item-info">
        <span class="st-item-name">${escapeHtml(poc.name)}</span>
        ${poc.email ? `<span class="st-item-sub">${escapeHtml(poc.email)}</span>` : ''}
      </div>
      <div class="st-item-actions">
        <button class="st-btn st-btn--edit" onclick="openEditPoc(${poc.id}, '${escapeHtml(poc.name)}', '${escapeHtml(poc.email || '')}')">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button class="st-btn st-btn--delete" onclick="deletePoc(${poc.id}, '${escapeHtml(poc.name)}')">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('') || '<p class="st-empty">No POCs defined yet.</p>';
}

function openAddPoc() {
  document.getElementById('st-poc-modal-title').textContent = 'Add POC';
  document.getElementById('st-poc-id').value = '';
  document.getElementById('st-poc-name').value = '';
  openModal('pocModalOverlay');
}

function openEditPoc(id, name, email) {
  document.getElementById('st-poc-modal-title').textContent = 'Edit POC';
  document.getElementById('st-poc-id').value = id;
  document.getElementById('st-poc-name').value = name;
  document.getElementById('st-poc-email').value = email;
  openModal('pocModalOverlay');
}

async function savePoc() {
  const id    = document.getElementById('st-poc-id').value;
  const name  = document.getElementById('st-poc-name').value.trim();

  if (!name) { showToast('Please enter a name.', 'warn'); return; }

  try {
    if (id) {
      await _apiFetch(`/masterdata/pocs/${id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ name, email }),
      });
      showToast('POC updated.', 'success');
    } else {
      await _apiFetch('/masterdata/pocs/', {
        method: 'POST',
        body: JSON.stringify({ name, email }),
      });
      showToast('POC added.', 'success');
    }
    closeModal('pocModalOverlay');
    await reloadLookups();
    renderSettings();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
}

async function deletePoc(id, name) {
  if (!confirm(`Delete POC "${name}"?`)) return;
  try {
    await _apiFetch(`/masterdata/pocs/${id}/`, { method: 'DELETE' });
    showToast('POC deleted.', 'success');
    await reloadLookups();
    renderSettings();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
}

// ── Exchange Rates ─────────────────────────────────────────────────────────────

function renderExchangeRateList() {
  const list = document.getElementById('st-rate-list');
  if (!list) return;

  const entries = Object.entries(AppState.exchangeRates)
    .sort((a, b) => b[0].localeCompare(a[0]));

  list.innerHTML = entries.map(([month, rate]) => `
    <div class="st-item" data-month="${month}">
      <div class="st-item-info">
        <span class="st-item-name">${formatMonth(month)}</span>
        <span class="st-item-sub">${rate} EGP / USD</span>
      </div>
      <div class="st-item-actions">
        <button class="st-btn st-btn--edit" onclick="openEditRate('${month}', ${rate})">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button class="st-btn st-btn--delete" onclick="deleteRate('${month}')">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('') || '<p class="st-empty">No exchange rates defined yet.</p>';
}

// ── Agents ────────────────────────────────────────────────────────────────────

function renderAgentList() {
  const list = document.getElementById('st-agent-list');
  if (!list) return;

  list.innerHTML = (AppState.agents || []).map(agent => `  
    <div class="st-item" data-id="${agent.id}">
      <span class="st-item-name">${escapeHtml(agent.name)}</span>
      <div class="st-item-actions">
        <button class="st-btn st-btn--edit" onclick="openEditAgent(${agent.id}, '${escapeHtml(agent.name)}')">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button class="st-btn st-btn--delete" onclick="deleteAgent(${agent.id}, '${escapeHtml(agent.name)}')">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('') || '<p class="st-empty">No agents defined yet.</p>';
}


function openAddAgent() {
  document.getElementById('st-agent-modal-title').textContent = 'Add Agent';
  document.getElementById('st-agent-id').value = '';
  document.getElementById('st-agent-name').value = '';
  openModal('agentModalOverlay');
}

function openEditAgent(id, name) {
  document.getElementById('st-agent-modal-title').textContent = 'Edit Agent';
  document.getElementById('st-agent-id').value = id;
  document.getElementById('st-agent-name').value = name;
  openModal('agentModalOverlay');
}

async function saveAgent() {
  const id   = document.getElementById('st-agent-id').value;
  const name = document.getElementById('st-agent-name').value.trim();

  if (!name) { showToast('Please enter a name.', 'warn'); return; }

  try {
    if (id) {
      await _apiFetch(`/masterdata/agents/${id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
      showToast('Agent updated.', 'success');
    } else {
      await _apiFetch('/masterdata/agents/', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      showToast('Agent added.', 'success');
    }
    closeModal('agentModalOverlay');
    await reloadLookups();
    renderSettings();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
}

async function deleteAgent(id, name) {
  if (!confirm(`Delete Agent "${name}"?`)) return;
  try {
    await _apiFetch(`/masterdata/agents/${id}/`, { method: 'DELETE' });
    showToast('Agent deleted.', 'success');
    await reloadLookups();
    renderSettings();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
}

function formatMonth(str) {
  if (!str || !str.includes('-')) return str;
  const [yyyy, mm] = str.split('-');
  const months = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December'];
  return `${months[parseInt(mm, 10) - 1]} ${yyyy}`;
}

function openAddRate() {
  document.getElementById('st-rate-modal-title').textContent = 'Add Exchange Rate';
  document.getElementById('st-rate-month-orig').value = '';
  document.getElementById('st-rate-month').value = '';
  document.getElementById('st-rate-value').value = '';
  document.getElementById('st-rate-month').disabled = false;
  openModal('rateModalOverlay');
}

function openEditRate(month, rate) {
  document.getElementById('st-rate-modal-title').textContent = 'Edit Exchange Rate';
  document.getElementById('st-rate-month-orig').value = month;
  document.getElementById('st-rate-month').value = month;
  document.getElementById('st-rate-value').value = rate;
  document.getElementById('st-rate-month').disabled = true;
  openModal('rateModalOverlay');
}

async function saveRate() {
  const origMonth = document.getElementById('st-rate-month-orig').value;
  const month     = document.getElementById('st-rate-month').value.trim();
  const rate      = parseFloat(document.getElementById('st-rate-value').value);

  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    showToast('Month must be in YYYY-MM format (e.g. 2025-01).', 'warn');
    return;
  }
  if (isNaN(rate) || rate <= 0) {
    showToast('Please enter a valid rate.', 'warn');
    return;
  }

  try {
    if (origMonth) {
      const all = await _apiFetch('/masterdata/exchange-rates/');
      const record = all.find(r => r.month === origMonth);
      if (!record) throw new Error('Record not found');
      await _apiFetch(`/masterdata/exchange-rates/${record.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ month, rate }),
      });
      showToast('Rate updated.', 'success');
    } else {
      await _apiFetch('/masterdata/exchange-rates/', {
        method: 'POST',
        body: JSON.stringify({ month, rate }),
      });
      showToast('Rate added.', 'success');
    }
    closeModal('rateModalOverlay');
    await loadExchangeRates();
    renderExchangeRateList();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
}

async function deleteRate(month) {
  if (!confirm(`Delete exchange rate for ${formatMonth(month)}?`)) return;
  try {
    const all = await _apiFetch('/masterdata/exchange-rates/');
    const record = all.find(r => r.month === month);
    if (!record) throw new Error('Record not found');
    await _apiFetch(`/masterdata/exchange-rates/${record.id}/`, { method: 'DELETE' });
    showToast('Rate deleted.', 'success');
    await loadExchangeRates();
    renderExchangeRateList();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
}

// ── Reload lookups after add/edit/delete ──────────────────────────────────────

async function reloadLookups() {
  try {
    const [oprOptions, pocOptions, agents] = await Promise.all([
      _apiFetch('/masterdata/oprs/'),
      _apiFetch('/masterdata/pocs/'),
      _apiFetch('/masterdata/agents/'),
    ]);
    AppState.oprOptions = oprOptions;
    AppState.pocOptions = pocOptions;
    AppState.agents     = agents;       
    populateAllSelects();
  } catch (err) {
    console.error('reloadLookups error:', err);
  }
}