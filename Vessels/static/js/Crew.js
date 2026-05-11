// ─── crew.js ──────────────────────────────────────────────────────────────────
// Crew Change modal: add/remove members, parse personal & flight data,
// render crew cards, sync back to tempCrewData.
// Depends on: State.js, Utils.js
// Requires: #tpl-crew-card template in HTML:
//
//  <template id="tpl-crew-card">
//    <div class="crew-member-card">
//      <div class="crew-member-header">
//        <span class="crew-member-name"></span>
//        <button type="button" class="btn-remove-crew">Remove</button>
//      </div>
//      <div class="crew-member-details">
//        <div class="crew-field">
//          <label>Full Name</label>
//          <input type="text" class="crew-name-input">
//        </div>
//        <div class="crew-field">
//          <label>Personal Data</label>
//          <textarea class="crew-personal-input"></textarea>
//        </div>
//        <div class="crew-field">
//          <label>Flight Details</label>
//          <textarea class="crew-flight-input"></textarea>
//        </div>
//      </div>
//    </div>
//  </template>
// ─────────────────────────────────────────────────────────────────────────────


// ── Internal helper ───────────────────────────────────────────────────────────
// FIX: `group === 'on' ? tempCrewData.onSigners : tempCrewData.offSigners`
//      was duplicated 8 times. One function replaces all of them.
//      Also reads from AppState instead of bare tempCrewData global.

function _crewList(group) {
  const crew = AppState.tempCrewData;
  return group === 'on' ? crew.onSigners : crew.offSigners;
}


// ── Modal open/close ──────────────────────────────────────────────────────────

function openCrewModal() {
  const crew = AppState.tempCrewData;   // FIX: was bare tempCrewData
  renderCrewList('on',  crew.onSigners);
  renderCrewList('off', crew.offSigners);
  openModal('crewModalOverlay');
}

function saveCrewData() {
  const crew = AppState.tempCrewData;   // FIX: was bare tempCrewData
  const row  = document.querySelector('#es-services-list [data-crew-change]');
  if (row) {
    const info = row.querySelector('.crew-summary-info');
    if (info) {
      info.textContent =
        `${crew.onSigners.length} on‑signers, ${crew.offSigners.length} off‑signers`;
    }
  }
  closeModal('crewModalOverlay');
}


// ── Add / remove members ──────────────────────────────────────────────────────

function addCrewMember(group) {
  const list = _crewList(group);
  list.push({ name: '', personalData: '', flightData: '', personalStructured: {}, flightStructured: {} });
  renderCrewList(group, list);
}

function removeCrewMember(group, idx) {
  const list = _crewList(group);
  list.splice(idx, 1);
  renderCrewList(group, list);
}


// ── Render crew list ──────────────────────────────────────────────────────────

function renderCrewList(group, list) {
  const container = document.getElementById(`${group}-signers-list`);
  if (!container) return;

  const frag = document.createDocumentFragment();

  list.forEach((member, i) => {
    // FIX: Was setting card.innerHTML with inline onclick/oninput attributes,
    //      then immediately overwriting .value via querySelector.
    //      Now uses <template> cloning + addEventListener throughout.
    const card = document.getElementById('tpl-crew-card')
      .content.firstElementChild.cloneNode(true);

    // Header — give the name span a stable id for refreshCrewCardHeader()
    const nameSpan = card.querySelector('.crew-member-name');
    nameSpan.id = `crew-header-${group}-${i}`;

    // FIX: header click to expand — addEventListener, no inline onclick
    const header = card.querySelector('.crew-member-header');
    header.addEventListener('click', () => card.classList.toggle('expanded'));

    // Remove button — stopPropagation so it doesn't also toggle expanded
    const removeBtn = card.querySelector('.btn-remove-crew');
    removeBtn.addEventListener('click', e => {
      e.stopPropagation();
      removeCrewMember(group, i);
    });

    // Inputs — .value is a DOM property, safe without escaping
    const nameInput     = card.querySelector('.crew-name-input');
    const personalInput = card.querySelector('.crew-personal-input');
    const flightInput   = card.querySelector('.crew-flight-input');

    nameInput.value     = member.name         || '';
    personalInput.value = member.personalData || '';
    flightInput.value   = member.flightData   || '';

    // FIX: Was inline oninput="updateCrewField('${group}', ${i}, 'name', this.value)".
    //      Now addEventListener closures — group and i are captured correctly.
    nameInput.addEventListener('input',     e => updateCrewField(group, i, 'name',         e.target.value));
    personalInput.addEventListener('input', e => updateCrewField(group, i, 'personalData', e.target.value));
    flightInput.addEventListener('input',   e => updateCrewField(group, i, 'flightData',   e.target.value));

    frag.appendChild(card);

    // Run parsers after card is in the fragment (not the live DOM yet — fine
    // because parseAndSync only touches the data model and nameInput.value)
    if (member.personalData) parseAndSyncPersonal(group, i);
    if (member.flightData)   parseAndSyncFlight(group, i);
  });

  container.innerHTML = '';       // clear once
  container.appendChild(frag);   // single DOM write

  // Refresh headers after all cards are in the DOM
  list.forEach((_, i) => refreshCrewCardHeader(group, i));
}


// ── Field update ──────────────────────────────────────────────────────────────

function updateCrewField(group, idx, field, value) {
  _crewList(group)[idx][field] = value;

  if (field === 'personalData') {
    parseAndSyncPersonal(group, idx);
    refreshCrewCardHeader(group, idx);
  } else if (field === 'flightData') {
    parseAndSyncFlight(group, idx);
    refreshCrewCardHeader(group, idx);
  } else if (field === 'name') {
    refreshCrewCardHeader(group, idx);
  }
}


// ── Parse personal data ───────────────────────────────────────────────────────
// FIX: Long chain of repeated `if (key === 'x' || key === 'y')` checks.
//      Replaced with a lookup map — O(1) and easy to extend.

const _PERSONAL_KEY_MAP = {
  'last name':       'lastName',
  'surname':         'lastName',
  'given name':      'firstName',
  'first name':      'firstName',
  'name':            'firstName',
  'rank':            'rank',
  'position':        'rank',
  'nationality':     'nationality',
  'date of birth':   'dob',
  'dob':             'dob',
  'passport number': 'passport',
  'passport no':     'passport',
};

function parseAndSyncPersonal(group, idx) {
  const member = _crewList(group)[idx];
  const parsed = {};

  for (const raw of (member.personalData || '').split('\n')) {
    const line  = raw.trim();
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();
    if (!val) continue;

    const field = _PERSONAL_KEY_MAP[key];
    if (field && !parsed[field]) parsed[field] = val;   // first match wins
  }

  if      (parsed.firstName && parsed.lastName) parsed.name = `${parsed.firstName} ${parsed.lastName}`;
  else if (parsed.firstName)                    parsed.name = parsed.firstName;
  else if (parsed.lastName)                     parsed.name = parsed.lastName;

  member.personalStructured = parsed;
  if (parsed.name) member.name = parsed.name;

  // Sync name input if it differs
  const cards     = document.querySelectorAll(`#${group}-signers-list .crew-member-card`);
  const nameInput = cards[idx]?.querySelector('.crew-name-input');
  if (nameInput && member.name && nameInput.value !== member.name) {
    nameInput.value = member.name;
  }
}


// ── Parse flight data ─────────────────────────────────────────────────────────
// Logic unchanged — pure text parsing with no DOM or state side effects.

function parseAndSyncFlight(group, idx) {
  const member   = _crewList(group)[idx];
  const segments = [];

  for (const block of (member.flightData || '').split(/FLIGHT\s+/i).filter(b => b.trim())) {
    const flightNoMatch = block.match(/^([A-Z]{2}\s*\d+)\s*-\s*([^\n]+)/);
    const depMatch      = block.match(/DEPARTURE:\s*([^\n,]+(?:,[^\n]+)?)\s{2,}(\d{1,2}\s+[A-Z]{3}\s+\d{2}:\d{2})/i);
    const arrMatch      = block.match(/ARRIVAL:\s*([^\n,]+(?:,[^\n]+)?)\s{2,}(\d{1,2}\s+[A-Z]{3}\s+\d{2}:\d{2})/i);

    if (!flightNoMatch) continue;

    segments.push({
      flightNo:      flightNoMatch[1].replace(/\s+/, ''),
      airline:       flightNoMatch[2].trim(),
      departureCity: depMatch?.[1].trim() || '',
      departureTime: depMatch?.[2].trim() || '',
      arrivalCity:   arrMatch?.[1].trim() || '',
      arrivalTime:   arrMatch?.[2].trim() || '',
    });
  }

  member.flightStructured = { segments };
}


// ── Crew card header ──────────────────────────────────────────────────────────
// FIX: Was building an HTML string with escapeHtml() and setting innerHTML.
//      Now uses DOM API + textContent — no escaping needed, no injection possible.

function refreshCrewCardHeader(group, idx) {
  const member = _crewList(group)[idx];
  const el     = document.getElementById(`crew-header-${group}-${idx}`);
  if (!el) return;

  const p    = member.personalStructured || {};
  const seg  = member.flightStructured?.segments?.[0];

  // Clear and rebuild with textContent / DOM nodes
  el.innerHTML = '';

  const nameNode = document.createTextNode(member.name || `Crew Member ${idx + 1}`);
  el.appendChild(nameNode);

  if (p.rank) {
    const chip = document.createElement('span');
    chip.className   = 'crew-rank-chip';
    chip.textContent = p.rank;       // textContent — safe
    el.appendChild(chip);
  }

  if (p.nationality) {
    const chip = document.createElement('span');
    chip.className   = 'crew-nat-chip';
    chip.textContent = p.nationality;
    el.appendChild(chip);
  }

  if (seg) {
    const city = (seg.arrivalCity || seg.departureCity || '').split(',')[0];
    const time = seg.arrivalTime  || seg.departureTime || '';
    if (city || time) {
      const chip = document.createElement('span');
      chip.className   = 'crew-flight-chip';
      chip.textContent = `✈ ${city} ${time}`.trim();
      el.appendChild(chip);
    }
  }
}