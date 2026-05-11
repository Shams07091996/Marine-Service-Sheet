// ─── auth.js ──────────────────────────────────────────────────────────────────
// Authentication: session restore, login, logout, forgot password, role UI.
// Depends on: Config.js, State.js, Utils.js, Api.js
// ─────────────────────────────────────────────────────────────────────────────

// FIX: Holds the cancel handle returned by startAutoRefresh() so doLogout()
//      can stop the interval. Previously the interval ran forever after logout,
//      firing authenticated API calls against a cleared token.
let _stopAutoRefresh = null;


// ── Internal helpers ──────────────────────────────────────────────────────────

// FIX: showLogin / showApp were doing repeated getElementById lookups.
//      Cache the elements once and reuse them.
//      Using a lazy-init object so we don't query before DOMContentLoaded.
function _els() {
  if (!_els._cache) {
    _els._cache = {
      loading:       document.getElementById('loadingOverlay'),
      loginScreen:   document.getElementById('loginScreen'),
      appContent:    document.getElementById('appContent'),
      userEmail:     document.getElementById('userEmail'),
      userRoleBadge: document.getElementById('userRoleBadge'),
      portSelector:  document.getElementById('portSelector'),
      loginEmail:    document.getElementById('loginEmail'),
      loginPassword: document.getElementById('loginPassword'),
      loginBtn:      document.getElementById('loginBtn'),
      loginError:    document.getElementById('loginError'),
    };
  }
  return _els._cache;
}

// FIX: Setting .style.display was scattered and inconsistent
//      (loginScreen got 'flex', appContent got 'block', etc.).
//      One function owns the screen-switching logic.
function _showScreen(screen) {
  const e = _els();
  e.loading.style.display     = 'none';
  e.loginScreen.style.display = screen === 'login' ? 'flex'  : 'none';
  e.appContent.style.display  = screen === 'app'   ? 'block' : 'none';
}

// FIX: Login button state was duplicated across the try, catch, and early-return
//      paths. One helper resets it cleanly.
function _resetLoginBtn() {
  const e = _els();
  e.loginBtn.disabled    = false;
  e.loginBtn.textContent = 'Sign In';
}

function _showLoginError(msg) {
  const e = _els();
  e.loginError.textContent   = msg;
  e.loginError.style.display = 'block';
}

function _hideLoginError() {
  _els().loginError.style.display = 'none';
}


// ── Session restore ────────────────────────────────────────────────────────────

async function initAuth() {
  // FIX: Read from AppState instead of bare TOKEN global
  if (!AppState.token) {
    showLogin();
    return;
  }
  try {
    const res = await fetch(`${AppConfig.API_BASE}/auth/me/`, { headers: authHeaders() });
    if (res.ok) {
      AppState.currentUser = await res.json();
      await showApp();
    } else {
      _clearSession();
      showLogin();
    }
  } catch (err) {
    console.error('initAuth error:', err);
    showLogin();
  }
}


// ── Login ──────────────────────────────────────────────────────────────────────

async function doLogin() {
  const e        = _els();
  const email    = e.loginEmail.value.trim();
  const password = e.loginPassword.value;

  _hideLoginError();

  if (!email || !password) {
    _showLoginError('Please enter your email and password.');
    return;
  }

  e.loginBtn.disabled    = true;
  e.loginBtn.textContent = 'Signing in…';

  try {
    const res  = await fetch(`${AppConfig.API_BASE}/auth/login/`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      _showLoginError(data.message || data.detail || 'Login failed.');
      _resetLoginBtn();
      return;
    }

    // FIX: Write to AppState, not bare globals TOKEN / currentUser
    AppState.token       = data.tokens.access;
    AppState.currentUser = data.user;
    localStorage.setItem('token', AppState.token);

    _resetLoginBtn();
    await showApp();

  } catch {
    _showLoginError('Could not reach server. Please try again.');
    _resetLoginBtn();
  }
}


// ── Logout ────────────────────────────────────────────────────────────────────

function doLogout() {
  // FIX: Stop the auto-refresh interval before clearing state.
  //      Previously, the interval kept running after logout, making
  //      authenticated API calls with a null token every 30 seconds.
  if (_stopAutoRefresh) {
    _stopAutoRefresh();
    _stopAutoRefresh = null;
  }
  _clearSession();
  showLogin();
}

function _clearSession() {
  localStorage.removeItem('token');
  AppState.token       = null;
  AppState.currentUser = null;
  // Invalidate the element cache — DOM may be re-rendered after logout
  _els._cache = null;
}


// ── Forgot password ───────────────────────────────────────────────────────────

async function doForgotPassword() {
  const email = _els().loginEmail.value.trim();

  if (!email) {
    _showLoginError('Enter your email address above, then click "Forgot password".');
    return;
  }

  try {
    const res = await fetch(`${AppConfig.API_BASE}/auth/password-reset/`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email }),
    });

    if (res.ok) {
      showToast('Password reset email sent. Check your inbox.', 'success');
    } else if (res.status === 404) {
      showToast('Contact your administrator to reset your password.', 'info');
    } else {
      showToast('Could not send reset email. Contact your administrator.', 'error');
    }
  } catch {
    showToast('Could not reach the server. Contact your administrator.', 'error');
  }
}


// ── Show login / app ──────────────────────────────────────────────────────────

function showLogin() {
  _showScreen('login');
}

async function showApp() {
  const user = AppState.currentUser;

  _showScreen('app');
  _els().userEmail.textContent     = user.name;
  _els().userRoleBadge.textContent = user.role;

  _loadUserRole();
  _applyRoleUI();

  const path = window.location.pathname;

if (path.startsWith('/dashboard/')) {
    await initDashboardPage(user);
} else if (path.startsWith('/settings/')) {
    await initSettingsPage(user);  // calls renderSettings()
} else {
    await loadAllData();
    populateAllSelects();
    renderTable();
    buildNotifications();
    _stopAutoRefresh = startAutoRefresh(30);
}
}

// ── Role ──────────────────────────────────────────────────────────────────────
// FIX: Prefixed with _ — these are internal to auth, not public API surface.
//      No other file should be calling loadUserRole() directly.

function _loadUserRole() {
  const role = AppState.currentUser.role;
  AppState.userRole = role;
  AppState.userPort = AppConstants.PORT_ROLES.includes(role) ? role : null;
}

function _applyRoleUI() {
  const role         = AppState.userRole;
  const portSelector = _els().portSelector;
  if (portSelector) {
    portSelector.style.display =
      (role === 'admin' || role === 'readonly') ? 'block' : 'none';
  }
}


// ── Sidebar ───────────────────────────────────────────────────────────────────

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('collapsed');
  document.getElementById('mainContent').classList.toggle('collapsed');
}