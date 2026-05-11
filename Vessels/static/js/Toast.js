// ─── toast.js ─────────────────────────────────────────────────────────────────
// Non-blocking toast notifications. Replaces every alert() in the codebase.
// Must be loaded first — showToast() is called by every other module.
// No dependencies on any other app file.
// ─────────────────────────────────────────────────────────────────────────────

(function () {

  const DURATION = Object.freeze({ success: 3500, error: 6000, warn: 5000, info: 4000 });
  const ICONS    = Object.freeze({ success: '✓',  error: '✕',  warn: '⚠',  info: 'ℹ' });
  const STYLES   = Object.freeze({
    success: Object.freeze({ bg: 'rgba(82,183,136,0.15)',  border: 'rgba(82,183,136,0.4)',  color: '#52b788' }),
    error:   Object.freeze({ bg: 'rgba(230,57,70,0.15)',   border: 'rgba(230,57,70,0.4)',   color: '#e63946' }),
    warn:    Object.freeze({ bg: 'rgba(244,162,97,0.15)',  border: 'rgba(244,162,97,0.4)',  color: '#f4a261' }),
    info:    Object.freeze({ bg: 'rgba(0,180,216,0.15)',   border: 'rgba(0,180,216,0.4)',   color: '#00b4d8' }),
  });

  // FIX: Cap visible toasts so a failing auto-refresh can't stack indefinitely
  const MAX_VISIBLE = 5;

  // ── Container ─────────────────────────────────────────────────────────────────

  let container = null;

  function getContainer() {
    if (container && document.body.contains(container)) return container;
    container = document.createElement('div');
    Object.assign(container.style, {
      position: 'fixed', bottom: '24px', right: '24px',
      zIndex: '9999', display: 'flex', flexDirection: 'column',
      gap: '10px', pointerEvents: 'none',
    });
    document.body.appendChild(container);
    return container;
  }

  // ── Public API ────────────────────────────────────────────────────────────────

  window.showToast = function (message, type = 'info') {
    const s  = STYLES[type] || STYLES.info;
    const el = document.createElement('div');

    Object.assign(el.style, {
      background:     s.bg,
      border:         `1px solid ${s.border}`,
      color:          s.color,
      borderRadius:   '10px',
      padding:        '12px 16px',
      display:        'flex',
      alignItems:     'center',
      gap:            '10px',
      fontSize:       '13px',
      fontFamily:     "'DM Sans', sans-serif",
      fontWeight:     '500',
      maxWidth:       '380px',
      boxShadow:      '0 8px 32px rgba(0,0,0,0.4)',
      pointerEvents:  'auto',
      cursor:         'pointer',
      transition:     'opacity 0.3s, transform 0.3s',
      opacity:        '0',
      transform:      'translateY(12px)',
      backdropFilter: 'blur(8px)',
    });

    // FIX: Build with DOM instead of innerHTML so message can never inject HTML
    const iconSpan  = document.createElement('span');
    iconSpan.textContent  = ICONS[type] || 'ℹ';
    iconSpan.style.cssText = 'font-size:16px;flex-shrink:0;';

    const msgSpan   = document.createElement('span');
    msgSpan.textContent   = message;   // safe — textContent never parses HTML
    msgSpan.style.cssText  = 'flex:1;line-height:1.4;';

    const closeSpan = document.createElement('span');
    closeSpan.textContent  = '✕';
    closeSpan.style.cssText = 'font-size:16px;opacity:0.6;flex-shrink:0;';

    el.append(iconSpan, msgSpan, closeSpan);

    // FIX: Evict oldest toast if we're at the cap
    const c = getContainer();
    if (c.children.length >= MAX_VISIBLE) dismiss(c.children[0]);

    const timer = setTimeout(() => dismiss(el), DURATION[type] || 4000);
    el.addEventListener('click', () => { clearTimeout(timer); dismiss(el); });

    c.appendChild(el);
    requestAnimationFrame(() => {
      el.style.opacity   = '1';
      el.style.transform = 'translateY(0)';
    });
  };

  // ── Dismiss ───────────────────────────────────────────────────────────────────

  function dismiss(el) {
    el.style.opacity   = '0';
    el.style.transform = 'translateY(8px)';
    el.addEventListener('transitionend', () => el.remove(), { once: true });
  }

})();