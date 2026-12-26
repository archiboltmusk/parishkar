/* Simple / Full view mode toggle for kasa.html.
 * Defaults to "simple" so new residents see a calm, NammaKasa-simple map (pins, search, report).
 * Switching to "full" restores Civic Stack, boundary layer pills, and deep public-record overlays.
 * Persists locally in localStorage; zero tracking, zero deleted features.
 */
(function () {
  'use strict';

  var KEY = 'parishkar_kasa_mode';

  function getMode() {
    try {
      var saved = localStorage.getItem(KEY);
      if (saved === 'full' || saved === 'simple') return saved;
    } catch (_) {}
    return 'simple';
  }

  function setMode(mode) {
    var next = mode === 'full' ? 'full' : 'simple';
    document.body.dataset.kasaMode = next;
    try { localStorage.setItem(KEY, next); } catch (_) {}
    var btn = document.getElementById('k-mode-toggle');
    if (btn) {
      var isFull = next === 'full';
      btn.setAttribute('aria-pressed', String(isFull));
      btn.textContent = isFull ? 'Simple view' : 'More data';
      btn.title = isFull
        ? 'Hide Civic Stack and boundary switcher for a cleaner map'
        : 'Show Civic Stack, MPLADS, boundaries, and full data overlays';
    }
    if (next === 'simple') {
      var csCard = document.getElementById('cs-card');
      if (csCard) csCard.hidden = true;
    }
  }

  function mount() {
    if (!document.body) return;
    if (document.getElementById('k-mode-toggle')) {
      setMode(getMode());
      return;
    }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'k-mode-toggle';
    btn.className = 'k-mode-toggle';
    btn.addEventListener('click', function () {
      setMode(document.body.dataset.kasaMode === 'full' ? 'simple' : 'full');
    });
    document.body.appendChild(btn);
    setMode(getMode());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  window.ParishkarMode = { get: getMode, set: setMode };
})();
