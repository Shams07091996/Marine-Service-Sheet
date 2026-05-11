// ─── notifications.js ─────────────────────────────────────────────────────────
// Notification banner, side panel, and badge.
// Depends on: State.js, Utils.js
// Requires: #tpl-notif-banner-row, #tpl-notif-item, #tpl-notif-group-label
//           template elements in the HTML.
// ─────────────────────────────────────────────────────────────────────────────


// ── Template cloning ──────────────────────────────────────────────────────────
// One function to clone any <template> by id.
// Returns the first child element of the template content — ready to fill.

function _cloneTemplate(id) {
  const tpl = document.getElementById(id);
  if (!tpl) throw new Error(`Missing template: #${id}`);
  return tpl.content.firstElementChild.cloneNode(true);
}

// Build service tag <span> elements and append to a container el.
// Safe by default — uses textContent, never innerHTML.
function _appendSvcTags(container, keys, extraClass = '') {
  for (const key of keys) {
    const span = document.createElement('span');
    span.className   = ('notif-svc-tag ' + extraClass).trim();
    span.textContent = key;   // textContent — no XSS possible
    container.appendChild(span);
  }
}


// ── Data classification ───────────────────────────────────────────────────────

function _classifyVessels() {
  const { today, tomorrow } = getTodayTomorrow();
  const data = AppState.data;

  const dateOnly = str => (str || '').slice(0, 10);

  return {
    todayVessels: data.filter(r => dateOnly(r.date) === today),

    tomorrowVessels: data.filter(r => dateOnly(r.date) === tomorrow),

    unhandledVessels: data.filter(r => {
      if (!isPastDate(dateOnly(r.date))) return false;
      if (!r.servicesRaw?.length) return false;
      return r.servicesRaw.some(s => !s.handled_by);
    }),

    missingAgentVessels: data.filter(r => {
      if (!isPastDate(dateOnly(r.date))) return false;
      return !r.entered_by || !r.sailed_by;
    }),
  };
}


// ── Entry point ───────────────────────────────────────────────────────────────

function buildNotifications() {
  const groups = _classifyVessels();

  renderNotifBanner(groups);
  renderNotifPanel(groups);

  const total =
    groups.todayVessels.length +
    groups.tomorrowVessels.length +
    groups.unhandledVessels.length +
    groups.missingAgentVessels.length;

  const badge = document.querySelector('.notif-badge');
  if (badge) {
    badge.textContent   = total;
    badge.style.display = total > 0 ? 'flex' : 'none';
  }
}


// ── Index helper ──────────────────────────────────────────────────────────────

function _idxOf(r) {
  return AppState.data.indexOf(r);
}


// ── Banner (top of page) ──────────────────────────────────────────────────────

function renderNotifBanner({ todayVessels, tomorrowVessels, unhandledVessels, missingAgentVessels }) {
  const banner = document.getElementById('notifAlertBanner');
  if (!banner) return;
 
  const totalCount =
    todayVessels.length + tomorrowVessels.length +
    unhandledVessels.length + missingAgentVessels.length;
 
  // ── Clear previous content ────────────────────────────────────────────────
  while (banner.firstChild) banner.removeChild(banner.firstChild);
 
  if (totalCount === 0) {
    banner.style.display = 'none';
    return;
  }
 
  // ── Helper: single chip element ───────────────────────────────────────────
  function makeChip(label, cls) {
    const chip = document.createElement('span');
    chip.className   = `notif-chip ${cls}`;
    chip.textContent = label;
    return chip;
  }
 
  // ── Helper: group label div ───────────────────────────────────────────────
  function makeGroupLabel(text, cls) {
    const el = document.createElement('div');
    el.className   = `notif-banner-group-label ${cls}`;
    el.textContent = text;
    return el;
  }
 
  // ── Helper: one banner row from template ──────────────────────────────────
  function makeRow(r, cls, label, svcKeys, action) {
    const row = _cloneTemplate('tpl-notif-banner-row');
    row.classList.add(cls);
    row.querySelector('.notif-alert-label').textContent  = label;
    row.querySelector('.notif-alert-vessel').textContent = r.vesselName;
    _appendSvcTags(row.querySelector('.notif-alert-svcs'), svcKeys);
    row.addEventListener('click', () => action(_idxOf(r)));
    return row;
  }
 
  // ── Helper: append a full group (label + rows) to a container ────────────
  function appendGroup(container, vessels, cls, groupLabel, rowLabel, svcFn, actionFn) {
    if (!vessels.length) return;
    container.appendChild(makeGroupLabel(groupLabel, cls));
    for (const r of vessels) {
      container.appendChild(makeRow(r, cls, rowLabel, svcFn(r), idx => actionFn(idx)));
    }
  }
 
  // ── Build header ──────────────────────────────────────────────────────────
  const header = document.createElement('div');
  header.className = 'notif-banner-header';
 
  const title = document.createElement('span');
  title.className = 'notif-banner-title';
  const bellIcon = document.createElement('i');
  bellIcon.className = 'fa-solid fa-bell';
  bellIcon.style.cssText = 'margin-right:6px;opacity:0.7';
  title.appendChild(bellIcon);
  title.appendChild(document.createTextNode(' Notifications'));
 
  const chipsWrap = document.createElement('div');
  chipsWrap.className = 'notif-banner-chips';
  if (todayVessels.length)        chipsWrap.appendChild(makeChip(`${todayVessels.length} Today`,         'today'));
  if (tomorrowVessels.length)     chipsWrap.appendChild(makeChip(`${tomorrowVessels.length} Tomorrow`,   'tomorrow'));
  if (unhandledVessels.length)    chipsWrap.appendChild(makeChip(`${unhandledVessels.length} No Agent`,  'unhandled'));
  if (missingAgentVessels.length) chipsWrap.appendChild(makeChip(`${missingAgentVessels.length} Missing`,'missing-agent'));
 
  const chevron = document.createElement('i');
  chevron.className = 'fa-solid fa-chevron-down notif-banner-chevron';
 
  header.appendChild(title);
  header.appendChild(chipsWrap);
  header.appendChild(chevron);
 
  // ── Build collapsible body ────────────────────────────────────────────────
  const body = document.createElement('div');
  body.className = 'notif-banner-body';
 
  appendGroup(body, todayVessels, 'today',
    '📅 Today', 'TODAY',
    r => Object.keys(r.services || {}),
    idx => openVesselSummary(idx)
  );
  appendGroup(body, tomorrowVessels, 'tomorrow',
    '📅 Tomorrow', 'TOMORROW',
    r => Object.keys(r.services || {}),
    idx => openVesselSummary(idx)
  );
  appendGroup(body, unhandledVessels, 'unhandled',
    '⚠ Missing Service Agents', '⚠ NO AGENT',
    r => r.servicesRaw.filter(s => !s.handled_by).map(s => s.service_type),
    idx => openEditModal(idx)
  );
  appendGroup(body, missingAgentVessels, 'missing-agent',
    '⚠ Missing Entry / Sail', '⚠ MISSING',
    r => [
      ...(!r.entered_by ? ['Not Entered'] : []),
      ...(!r.sailed_by  ? ['Not Sailed']  : []),
    ],
    idx => openEditModal(idx)
  );
 
  // ── Toggle on header click ────────────────────────────────────────────────
  header.addEventListener('click', () => banner.classList.toggle('expanded'));
 
  // ── Mount ─────────────────────────────────────────────────────────────────
  banner.appendChild(header);
  banner.appendChild(body);
  banner.style.display = 'flex';
}


// ── Side panel ────────────────────────────────────────────────────────────────

function renderNotifPanel({ todayVessels, tomorrowVessels, unhandledVessels, missingAgentVessels }) {
  const body = document.getElementById('notifPanelBody');
  if (!body) return;

  const isEmpty =
    !todayVessels.length && !tomorrowVessels.length &&
    !unhandledVessels.length && !missingAgentVessels.length;

  if (isEmpty) {
    body.innerHTML = '';
    const empty  = document.createElement('div');
    empty.className  = 'notif-empty';
    const icon   = document.createElement('div');
    icon.className   = 'notif-empty-icon';
    icon.textContent = '✓';
    const msg    = document.createElement('span');
    msg.textContent  = 'No vessels due today or tomorrow.';
    empty.append(icon, msg);
    body.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();

  function addGroupLabel(text, cls) {
    const label = _cloneTemplate('tpl-notif-group-label');
    label.classList.add(cls);
    label.textContent = text;
    frag.appendChild(label);
  }

  function addPanelItem(r, cls, svcKeys, svcExtraClass, action) {
    const item = _cloneTemplate('tpl-notif-item');
    item.classList.add(cls);
    item.querySelector('.notif-vessel-name').textContent = r.vesselName;
    item.querySelector('.notif-vessel-date').textContent =
      `${r.date} — ${r.opr} / ${r.poc}`;
    _appendSvcTags(item.querySelector('.notif-services-list'), svcKeys, svcExtraClass);
    item.addEventListener('click', () => { closeNotifPanel(); action(_idxOf(r)); });
    frag.appendChild(item);
  }

  if (todayVessels.length) {
    addGroupLabel('📅 Today', 'today');
    for (const r of todayVessels) {
      addPanelItem(r, 'today', Object.keys(r.services || {}), '',
        idx => openVesselSummary(idx));
    }
  }

  if (tomorrowVessels.length) {
    addGroupLabel('📅 Tomorrow', 'tomorrow');
    for (const r of tomorrowVessels) {
      addPanelItem(r, 'tomorrow', Object.keys(r.services || {}), '',
        idx => openVesselSummary(idx));
    }
  }

  if (unhandledVessels.length) {
    addGroupLabel('⚠ Missing Service Agents', 'unhandled');
    for (const r of unhandledVessels) {
      const keys = r.servicesRaw.filter(s => !s.handled_by).map(s => s.service_type);
      addPanelItem(r, 'unhandled', keys, 'unhandled-tag', idx => openEditModal(idx));
    }
  }

  if (missingAgentVessels.length) {
    addGroupLabel('⚠ Missing Entry/Sail', 'missing-agent');
    for (const r of missingAgentVessels) {
      const keys = [
        ...(!r.entered_by ? ['Not Entered'] : []),
        ...(!r.sailed_by  ? ['Not Sailed']  : []),
      ];
      addPanelItem(r, 'missing-agent', keys, 'missing-tag', idx => openEditModal(idx));
    }
  }

  body.innerHTML = '';
  body.appendChild(frag);
}


// ── Panel toggle ──────────────────────────────────────────────────────────────

function toggleNotifPanel() {
  document.getElementById('notifPanel')?.classList.toggle('open');
}

function closeNotifPanel() {
  document.getElementById('notifPanel')?.classList.remove('open');
}