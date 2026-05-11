/**
 * Pagination.js
 * Self-contained pagination module for the Marine Service Sheet.
 *
 * Usage:
 *   Pagination.init({ getData, renderRows, defaultPerPage });
 *   Pagination.refresh()   — filter/search/sort changed  → resets to page 1
 *   Pagination.rerender()  — inline edit                 → stays on current page
 */

const Pagination = (() => {

  // ── state ──────────────────────────────────────────────────────────────────
  let _getData    = null;
  let _renderRows = null;
  let _page       = 1;
  let _perPage    = 10;

  // ── DOM refs ───────────────────────────────────────────────────────────────
  let elBar, elInfo, elPrev, elNext, elPerPage, elPages;
  let _domReady = false;

  // ── DOM wiring ─────────────────────────────────────────────────────────────
  function _wireDOM() {
    elBar     = document.getElementById('paginationBar');
    elInfo    = document.getElementById('pagInfo');
    elPrev    = document.getElementById('pagPrev');
    elNext    = document.getElementById('pagNext');
    elPerPage = document.getElementById('pagPerPage');
    elPages   = document.getElementById('pagPages');

    // Any required element missing → not ready yet, bail silently
    if (!elBar || !elInfo || !elPrev || !elNext || !elPerPage || !elPages) {
      return false;
    }

    elPerPage.value = String(_perPage);

    elPerPage.addEventListener('change', () => {
      _perPage = parseInt(elPerPage.value, 10);
      _page    = 1;
      _render();
    });

    elPrev.addEventListener('click', () => _goTo(_page - 1));
    elNext.addEventListener('click', () => _goTo(_page + 1));

    _domReady = true;
    return true;
  }

  // ── helpers ────────────────────────────────────────────────────────────────
  function _totalPages(total) {
    return Math.max(1, Math.ceil(total / _perPage));
  }

  function _clamp(p, max) {
    return Math.min(Math.max(1, p), max);
  }

  // ── core render ────────────────────────────────────────────────────────────
  function _render() {
    if (!_domReady && !_wireDOM()) {
      // Elements not in DOM yet — wait one animation frame and retry once
      requestAnimationFrame(() => {
        if (!_domReady && !_wireDOM()) {
          console.warn('Pagination: DOM elements still not found after rAF retry.');
          return;
        }
        _doRender();
      });
      return;
    }
    _doRender();
  }

  function _doRender() {
    const all   = _getData();
    const total = all.length;
    const pages = _totalPages(total);

    _page = _clamp(_page, pages);

    const start = (_page - 1) * _perPage;
    const end   = Math.min(start + _perPage, total);
    const slice = all.slice(start, end);

    _renderRows(slice);

    elInfo.textContent = total === 0
      ? 'No records'
      : `Showing ${start + 1}–${end} of ${total}`;

    elPrev.disabled = _page <= 1;
    elNext.disabled = _page >= pages;

    _buildPageButtons(pages);
  }

  function _buildPageButtons(pages) {
    elPages.innerHTML = '';

    const visible = new Set([1, pages]);
    for (let i = Math.max(1, _page - 1); i <= Math.min(pages, _page + 1); i++) {
      visible.add(i);
    }

    let prev = 0;
    [...visible].sort((a, b) => a - b).forEach(p => {
      if (p - prev > 1) {
        const dots = document.createElement('span');
        dots.className   = 'pag-ellipsis';
        dots.textContent = '…';
        elPages.appendChild(dots);
      }

      const btn = document.createElement('button');
      btn.className   = 'pag-page-btn' + (p === _page ? ' active' : '');
      btn.textContent = p;
      btn.addEventListener('click', () => _goTo(p));
      elPages.appendChild(btn);
      prev = p;
    });
  }

  // ── navigation ─────────────────────────────────────────────────────────────
  function _goTo(p) {
    _page = _clamp(p, _totalPages(_getData().length));
    _render();
  }

  // ── public API ─────────────────────────────────────────────────────────────

  function init({ getData, renderRows, defaultPerPage = 10 }) {
    _getData    = getData;
    _renderRows = renderRows;
    _perPage    = defaultPerPage;
    _page       = 1;
    _domReady   = false;   // reset so _wireDOM re-runs with fresh refs

    _render();             // _render handles its own DOM-readiness check
  }

  function refresh() {
    _page = 1;
    if (_getData) _render();
  }

  function rerender() {
    if (_getData) _render();
  }

  return { init, refresh, rerender };

})();