/* All-India Government Officials directory for promises.html.
 * Reads places/in/all_officials.json (built by tools/build_all_officials.py).
 * Zero fabricated promises: officials with no verified entries show an honest
 * "No promises on record yet" state with one-click actions to log a promise
 * (prefilling #pr-suggest), view their profile, or draft an RTI.
 */
(function () {
  'use strict';

  var host = document.getElementById('pr-all-officials');
  if (!host) return;

  var CATS = [
    ['', 'All officials'],
    ['union_minister', 'Union Ministers'],
    ['cm', 'Chief Ministers'],
    ['governor', 'Governors & UT Heads'],
    ['mp', 'MPs (Lok Sabha)'],
    ['state_minister', 'State Ministers'],
    ['mla', 'MLAs'],
    ['district_officer', 'District Officers'],
    ['municipal', 'Municipal / Councillors']
  ];

  var PAGE_SIZE = 60;
  var all = [];
  var counts = {};
  var activeCat = '';
  var activeState = '';
  var query = '';
  var shown = PAGE_SIZE;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function norm(s) {
    return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function getExistingPromiseCounts() {
    var map = Object.create(null);
    document.querySelectorAll('#pr-list .pr-who').forEach(function (el) {
      var k = norm((el.textContent || '').replace(/[↗]/g, ''));
      if (k) map[k] = (map[k] || 0) + 1;
    });
    return map;
  }

  function renderShell() {
    host.innerHTML =
      '<div class="pr-off-head">' +
        '<div>' +
          '<h2>Every government official <span class="pr-off-total" id="pr-off-total"></span></h2>' +
          '<p class="an-card-sub">Search Union Ministers, Chief Ministers, Governors, MPs, State Ministers, MLAs, district officers, and municipal representatives across India. Select any official to log a sourced promise, open their profile, or draft an RTI.</p>' +
        '</div>' +
      '</div>' +
      '<div class="pr-tools" id="pr-off-cats" role="group" aria-label="Filter by office type"></div>' +
      '<div class="pr-tools">' +
        '<input type="search" id="pr-off-q" placeholder="Search name, role, constituency, state, or party…" aria-label="Search government officials">' +
        '<select id="pr-off-state" aria-label="Filter by State or UT"><option value="">All States &amp; UTs</option></select>' +
      '</div>' +
      '<div class="pr-off-acts" id="pr-off-state-links" style="margin:.6rem 0 0;"></div>' +
      '<div class="pr-meta" id="pr-off-count" style="margin:.6rem 0 0;">Loading officials…</div>' +
      '<ul class="pr-reps pr-off-grid" id="pr-off-grid"></ul>' +
      '<div style="margin-top:1rem;text-align:center;">' +
        '<button type="button" class="pr-chip" id="pr-off-more" hidden>Show more</button>' +
      '</div>';

    var qEl = document.getElementById('pr-off-q');
    var stEl = document.getElementById('pr-off-state');
    var moreEl = document.getElementById('pr-off-more');
    var catsEl = document.getElementById('pr-off-cats');

    qEl.addEventListener('input', function () {
      query = qEl.value || '';
      shown = PAGE_SIZE;
      draw();
    });
    stEl.addEventListener('change', function () {
      activeState = stEl.value || '';
      try {
        var u = new URL(window.location.href);
        if (activeState) u.searchParams.set('state', activeState);
        else u.searchParams.delete('state');
        window.history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (_) {}
      shown = PAGE_SIZE;
      draw();
    });
    moreEl.addEventListener('click', function () {
      shown += PAGE_SIZE;
      draw();
    });
    catsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat]');
      if (!btn) return;
      activeCat = btn.getAttribute('data-cat') || '';
      shown = PAGE_SIZE;
      catsEl.querySelectorAll('[data-cat]').forEach(function (b) {
        b.setAttribute('aria-pressed', (b.getAttribute('data-cat') || '') === activeCat ? 'true' : 'false');
      });
      draw();
    });

    host.addEventListener('click', function (e) {
      var logBtn = e.target.closest('[data-log-who]');
      if (!logBtn) return;
      var form = document.getElementById('pr-form');
      if (!form) return;
      var whoIn = form.querySelector('input[name="who"]');
      var roleIn = form.querySelector('input[name="role"]');
      if (whoIn) whoIn.value = logBtn.getAttribute('data-log-who') || '';
      if (roleIn) roleIn.value = logBtn.getAttribute('data-log-role') || '';
      var suggest = document.getElementById('pr-suggest');
      if (suggest && suggest.scrollIntoView) {
        suggest.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setTimeout(function () {
        var ta = form.querySelector('textarea[name="promise"]');
        if (ta) ta.focus();
      }, 350);
    });
  }

  function renderCats() {
    var catsEl = document.getElementById('pr-off-cats');
    if (!catsEl) return;
    catsEl.innerHTML = CATS.map(function (c) {
      var key = c[0];
      var lbl = c[1];
      var n = key ? (counts[key] || 0) : all.length;
      if (key && !n) return '';
      return '<button type="button" class="pr-chip" data-cat="' + esc(key) + '" aria-pressed="' + (activeCat === key ? 'true' : 'false') + '">' +
        esc(lbl) + ' (' + n.toLocaleString('en-IN') + ')</button>';
    }).join('');
  }

  function renderStates() {
    var stEl = document.getElementById('pr-off-state');
    if (!stEl) return;
    var set = Object.create(null);
    all.forEach(function (o) {
      if (o.s) set[o.s] = true;
    });
    var list = Object.keys(set).sort();
    stEl.innerHTML = '<option value="">All States &amp; UTs (' + list.length + ')</option>' +
      list.map(function (s) {
        return '<option value="' + esc(s) + '"' + (s === activeState ? ' selected' : '') + '>' + esc(s) + '</option>';
      }).join('');
  }

  function draw() {
    var grid = document.getElementById('pr-off-grid');
    var countEl = document.getElementById('pr-off-count');
    var moreEl = document.getElementById('pr-off-more');
    if (!grid || !countEl || !moreEl) return;

    var q = query.trim().toLowerCase();
    var filtered = all.filter(function (o) {
      if (activeCat && o.c !== activeCat) return false;
      if (activeState && o.s !== activeState) return false;
      if (!q) return true;
      var hay = (o.n + ' ' + o.r + ' ' + o.s + ' ' + (o.p || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    function stateSlug(name) {
      return String(name || '').trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }

    var stateLinksEl = document.getElementById('pr-off-state-links');
    if (stateLinksEl) {
      if (activeState && activeState !== 'India') {
        var slugQ = encodeURIComponent(stateSlug(activeState));
        var nameQ = encodeURIComponent(activeState);
        stateLinksEl.innerHTML =
          '<a class="pr-rti" href="offices.html?state=' + slugQ + '">' + esc(activeState) + ' Offices →</a>' +
          '<a class="pr-rti" href="mp.html?state=' + slugQ + '">MPs →</a>' +
          '<a class="pr-rti" href="mlalad.html?state=' + slugQ + '">MPLADS →</a>' +
          '<a class="pr-rti" href="rti-letter.html?state=' + nameQ + '">Draft RTI →</a>';
      } else {
        stateLinksEl.innerHTML =
          '<a class="pr-rti" href="offices.html">Offices &amp; Executives →</a>' +
          '<a class="pr-rti" href="mlalad.html">MPLADS Explorer →</a>' +
          '<a class="pr-rti" href="rti-letter.html">Draft RTI →</a>' +
          '<a class="pr-rti" href="https://rtionline.gov.in/" target="_blank" rel="noopener noreferrer">RTI Online ↗</a>';
      }
    }

    countEl.textContent = 'Showing ' + Math.min(shown, filtered.length).toLocaleString('en-IN') + ' of ' + filtered.length.toLocaleString('en-IN') + ' officials';
    moreEl.hidden = filtered.length <= shown;
    if (!filtered.length) {
      grid.innerHTML = '<li class="an-empty" style="grid-column:1/-1;">No officials match your filters.</li>';
      return;
    }

    var pCounts = getExistingPromiseCounts();
    var slice = filtered.slice(0, shown);
    grid.innerHTML = slice.map(function (o) {
      var n = pCounts[norm(o.n)] || 0;
      var statusText = n
        ? '<span class="pr-off-has">' + n + (n === 1 ? ' promise' : ' promises') + ' on record</span>'
        : '<span class="pr-none">No promises on record yet</span>';
      var rtiHref = 'rti-letter.html?state=' + encodeURIComponent(o.s || 'India') +
        '&district=' + encodeURIComponent(o.n || '');
      return '<li class="pr-off-card">' +
        '<div class="pr-who">' + esc(o.n) + '</div>' +
        '<div class="pr-role">' + esc(o.r) + (o.p ? ' · ' + esc(o.p) : '') + '</div>' +
        statusText +
        '<div class="pr-off-acts">' +
          '<button type="button" class="pr-rti" data-log-who="' + esc(o.n) + '" data-log-role="' + esc(o.r) + '">+ Log promise</button>' +
          (o.u ? '<a class="pr-rti" href="' + esc(o.u) + '">Profile →</a>' : '') +
          '<a class="pr-rti" href="' + esc(rtiHref) + '">RTI →</a>' +
        '</div>' +
      '</li>';
    }).join('');
  }

  function applyUrlParams() {
    var params = new URLSearchParams(location.search);
    var who = (params.get('who') || '').trim();
    var st = (params.get('state') || '').trim();
    var cat = (params.get('office') || params.get('cat') || '').trim();
    if (cat) {
      activeCat = cat;
      renderCats();
    }
    if (st) {
      activeState = st;
      var stEl = document.getElementById('pr-off-state');
      if (stEl) stEl.value = st;
    }
    if (who) {
      query = who;
      var qEl = document.getElementById('pr-off-q');
      if (qEl) qEl.value = who;
      var form = document.getElementById('pr-form');
      if (form) {
        var whoIn = form.querySelector('input[name="who"]');
        if (whoIn && !whoIn.value) whoIn.value = who;
      }
    }
  }

  renderShell();
  fetch('places/in/all_officials.json')
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (data) {
      all = (data && Array.isArray(data.officials)) ? data.officials : [];
      counts = (data && data.counts) || {};
      var totEl = document.getElementById('pr-off-total');
      if (totEl) totEl.textContent = '(' + all.length.toLocaleString('en-IN') + ')';
      renderCats();
      renderStates();
      applyUrlParams();
      draw();
    })
    .catch(function () {
      var countEl = document.getElementById('pr-off-count');
      if (countEl) countEl.textContent = 'Could not load the officials directory right now.';
    });
})();
