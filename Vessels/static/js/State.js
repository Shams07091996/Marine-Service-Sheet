// ─── state.js ────────────────────────────────────────────────────────────────
// Single source of truth for all runtime state.
// Exported as a single `AppState` object so nothing leaks onto window.
// ─────────────────────────────────────────────────────────────────────────────

const AppState = (() => {

  // ── Private backing store ──────────────────────────────────────────────────
  //    All mutable state lives here. Other modules call getters/setters
  //    instead of reaching in directly, so we always know who changed what.

  let _token       = localStorage.getItem('token') || null;
  let _currentUser = null;
  let _userRole    = null;
  let _userPort    = null;

  let _data          = [];
  let _agents        = [];   // FIX: was `AGENTS = []` — missing let, was an accidental global
  let _oprOptions    = [];
  let _pocOptions    = [];
  let _exchangeRates = {};   // { "04.2025": 48.75, … }

  let _currentFilter  = 'ALL';
  let _currentSort    = { key: 'date', dir: 1 };
  let _filteredData   = [];
  let _selectedPort   = 'ALL';

  let _currentModalIdx = -1;
  let _tempServiceData = {};
  let _tempCrewData    = { onSigners: [], offSigners: [] };
  let _currentSvcKey   = '';
  let _currentSvcRow   = null;

  // ── Public API ─────────────────────────────────────────────────────────────
  return {

    // Auth
    get token()       { return _token; },
    set token(v)      { _token = v; },

    get currentUser() { return _currentUser; },
    set currentUser(v){ _currentUser = v; },

    get userRole()    { return _userRole; },
    set userRole(v)   { _userRole = v; },

    get userPort()    { return _userPort; },
    set userPort(v)   { _userPort = v; },

    // Data
    get data()          { return _data; },
    set data(v)         { _data = v; },

    get agents()        { return _agents; },
    set agents(v)       { _agents = v; },

    get oprOptions()    { return _oprOptions; },
    set oprOptions(v)   { _oprOptions = v; },

    get pocOptions()    { return _pocOptions; },
    set pocOptions(v)   { _pocOptions = v; },

    get exchangeRates() { return _exchangeRates; },
    set exchangeRates(v){ _exchangeRates = v; },

    // Table view
    get currentFilter()  { return _currentFilter; },
    set currentFilter(v) { _currentFilter = v; },

    get currentSort()    { return _currentSort; },
    set currentSort(v)   { _currentSort = v; },

    get filteredData()   { return _filteredData; },
    set filteredData(v)  { _filteredData = v; },

    get selectedPort()   { return _selectedPort; },
    set selectedPort(v)  { _selectedPort = v; },

    // Modal
    get currentModalIdx()   { return _currentModalIdx; },
    set currentModalIdx(v)  { _currentModalIdx = v; },

    get tempServiceData()   { return _tempServiceData; },
    set tempServiceData(v)  { _tempServiceData = v; },

    get tempCrewData()      { return _tempCrewData; },
    set tempCrewData(v)     { _tempCrewData = v; },

    get currentSvcKey()     { return _currentSvcKey; },
    set currentSvcKey(v)    { _currentSvcKey = v; },

    get currentSvcRow()     { return _currentSvcRow; },
    set currentSvcRow(v)    { _currentSvcRow = v; },

    // Convenience reset for modal state (call this when opening any modal)
    resetModalState() {
      _currentModalIdx = -1;
      _tempServiceData = {};
      _tempCrewData    = { onSigners: [], offSigners: [] };
      _currentSvcKey   = '';
      _currentSvcRow   = null;
    },
  };

})();

// ── Constants ─────────────────────────────────────────────────────────────────
// These never change at runtime so they stay as plain consts.
// Grouping them in a single frozen object prevents accidental mutation.

const AppConstants = Object.freeze({

  PORT_ROLES: Object.freeze(['alexandria', 'portsaid', 'damietta', 'suez']),

  PORT_LABELS: Object.freeze({
    alexandria: 'Alexandria',
    portsaid:   'Port Said',
    damietta:   'Damietta',
    suez:       'Suez',
  }),

  PORT_COLORS: Object.freeze({
    alexandria: 'var(--teal)',
    portsaid:   'var(--gold)',
    damietta:   '#a8dadc',
    suez:       '#c77dff',
  }),

  SERVICE_OPTIONS: Object.freeze([
    '', 'Crew Change', 'Delivery Parcels', 'Delivery Courier',
    'Medical Treatment', 'Landing', 'Certificates', 'Fresh Water',
    'Cash to Master', 'Others / Remarks',
  ]),

  // Use a getter so the Set is created once but callers can't replace it
  get MULTI_ENTRY_SERVICES() {
    return new Set(['Delivery Parcels', 'Delivery Courier', 'Landing']);
  },
});