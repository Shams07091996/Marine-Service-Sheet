// ─── config.js ────────────────────────────────────────────────────────────────
// App-wide configuration. No logic, no state, no DOM.
// Change API_BASE here and it propagates everywhere.
// ─────────────────────────────────────────────────────────────────────────────

const AppConfig = Object.freeze({

  // FIX 1: Named API_BASE instead of bare `API` — less likely to clash with
  //         any third-party script or future Web API that uses the name `API`.
  //
  // FIX 2: Reads from a meta tag first, falls back to localhost.
  //         This means your HTML can do:
  //           <meta name="api-base" content="https://yourserver.com/api">
  //         and you never have to touch this file between environments.
  //         In development, the meta tag is absent and localhost kicks in.
  API_BASE: (() => {
    const meta = document.querySelector('meta[name="api-base"]');
    return meta?.content?.replace(/\/$/, '') || 'http://127.0.0.1:8000/api';
  })(),

});

// ── Auth headers factory ───────────────────────────────────────────────────────
// FIX 3: Reads token from AppState instead of the bare global TOKEN.
//         This is the only place in the codebase that knows how auth headers
//         are structured — if you switch from Bearer to a cookie or API key,
//         you change exactly one function.
//
// FIX 4: Returns a plain object (not a Headers instance) because fetch() and
//         all our existing callers already handle plain objects fine.
//         If you ever need a Headers instance, convert at the call site.

function authHeaders() {
  const token = AppState.token;

  if (!token) {
    // Warn loudly in dev so you catch unauthenticated calls immediately.
    // In production this is harmless — the server will reject the request anyway.
    console.warn('authHeaders() called with no token — request will likely be rejected');
  }

  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
}