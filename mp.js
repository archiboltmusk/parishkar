// MP profile page: reads places/mp/<state>.json (tools/build-mp-profiles.py). Every figure is sourced;
// a missing source is shown as "not on record yet", never a placeholder number.
(function () {
  'use strict';
  var NR = 'Not on record yet';
  var q = new URLSearchParams(location.search);
  var msg = document.getElementById('mp-msg'), body = document.getElementById('mp-body');
  var picker = document.getElementById('mp-picker'), select = document.getElementById('mp-seat-select');
  var currentMpName = 'MP profile';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]; }); }
  function inr(n) {
    if (n == null) return NR;
    if (Math.abs(n) >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' cr';
    if (Math.abs(n) >= 1e5) return '₹' + (n / 1e5).toFixed(1) + ' lakh';
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }
  function num(n, suffix) { return n == null ? NR : n + (suffix || ''); }
  function initials(name) { return (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
  function fail(text) { msg.textContent = text; msg.hidden = false; body.hidden = true; }

  var state = q.get('state') || 'west-bengal';
  var seatKey = q.get('seat') || (state === 'west-bengal' ? 'purulia' : '');
  if (!/^[a-z0-9-]+$/.test(state) || !/^[a-z0-9-]+$/.test(seatKey)) { fail('Pick an MP from the map to see their record.'); return; }

  var stateData = null;
  var MP_PHOTOS = { 'west-bengal/purulia': 'reps/mp-jyotirmay-singh-mahato.webp', 'west-bengal/jhargram': 'reps/mp-kalipada-soren.webp' };

  body.addEventListener('click', function (e) {
    var b = e.target.closest('[data-more]');
    if (b) { var el = document.getElementById(b.getAttribute('data-more')); if (el) { el.hidden = false; b.remove(); } return; }
    var share = e.target.closest('#mp-share');
    if (share) {
      e.preventDefault();
      var url = location.href;
      if (navigator.share) navigator.share({ title: currentMpName, url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { share.textContent = 'Link copied'; }).catch(function () {});
    }
  });

  function populatePicker(d, activeKey) {
    if (!picker || !select || !d.seats) return;
    var keys = Object.keys(d.seats).sort(function (a, b) {
      return String((d.seats[a] && d.seats[a].name) || a).localeCompare(String((d.seats[b] && d.seats[b].name) || b));
    });
    select.innerHTML = keys.map(function (k) {
      var label = (d.seats[k] && d.seats[k].name) || k;
      return '<option value="' + esc(k) + '"' + (k === activeKey ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('');
    picker.hidden = false;
    select.onchange = function () {
      var nextKey = select.value;
      if (!stateData || !stateData.seats[nextKey]) return;
      render(stateData, stateData.seats[nextKey]);
      if (history.replaceState) {
        var u = new URL(location.href);
        u.searchParams.set('state', state);
        u.searchParams.set('seat', nextKey);
        history.replaceState(null, '', u.toString());
      }
    };
  }

  fetch('places/mp/' + state + '.json').then(function (r) {
    if (!r.ok) throw new Error('no data');
    return r.json();
  }).then(function (d) {
    stateData = d;
    var s = d.seats[seatKey] || d.seats[Object.keys(d.seats)[0]];
    if (!s) throw new Error('no seat');
    populatePicker(d, d.seats[seatKey] ? seatKey : Object.keys(d.seats)[0]);
    render(d, s);
    msg.hidden = true; body.hidden = false;
  }).catch(function () {
    fail('No record for this seat yet.');
  });

  function row(label, value, sub) {
    return '<div class="mp-row"><div>' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div><div class="mp-val">' + value + '</div></div>';
  }
  function worksList(arr, limit, id) {
    if (!arr || !arr.length) return '<p class="mp-nr">' + NR + '</p>';
    var li = function (w) {
      return '<li>' + esc(w.w) + '<small>' + inr(w.rs) + (w.paid != null ? ' · paid ' + inr(w.paid) : '') + ' · ' + esc(w.on || 'date ' + NR) + (w.at ? ' · ' + esc(w.at) : '') + '</small></li>';
    };
    return '<div class="mp-box"><ul class="mp-list">' + arr.slice(0, limit).map(li).join('') + '</ul>' +
      '<ul class="mp-list" id="' + id + '" hidden>' + arr.slice(limit).map(li).join('') + '</ul>' +
      (arr.length > limit ? '<button class="mp-more" data-more="' + id + '">▶ All ' + arr.length + '</button>' : '') + '</div>';
  }

  function render(d, s) {
    var mp = s.mp || {}, m = s.mplads, w = s.works, p = s.prs, a = s.affidavit;
    currentMpName = mp.name || 'MP profile';
    document.title = (mp.name ? mp.name + ' — ' : '') + 'MP profile — Parishkar';
    var h = '';
    var activeKey = (select && select.value) || seatKey;
    var photoUrl = !s.vacant && MP_PHOTOS[state + '/' + activeKey];
    var avHtml = photoUrl ? '<div class="mp-av has-photo"><img src="' + esc(photoUrl) + '" alt="' + esc(mp.name || '') + '" onerror="this.parentNode.className=\'mp-av\';this.parentNode.textContent=\'' + esc(initials(mp.name)) + '\';"></div>' : '<div class="mp-av">' + esc(initials(mp.name)) + '</div>';
    h += '<div class="mp-head">' + avHtml + '<div>' +
      '<h1 class="mp-name">' + esc(s.vacant ? 'Seat vacant' : (mp.name || NR)) + '</h1>' +
      '<div class="mp-sub">' + (s.vacant ? 'Vacant since ' + esc(s.vacant) : 'MP · ' + esc(s.name) + ' (Lok Sabha) · ' + esc(mp.party || NR)) + '</div></div></div>';
    var center = s.center || [];
    h += '<div class="mp-actions">' +
      (center.length ? '<a class="mp-btn" href="kasa.html?at=' + center[0] + ',' + center[1] + ',9">Show seat on map →</a>' : '') +
      '<a class="mp-btn mp-btn-sec" href="mlalad.html">MLA/MP Funds →</a>' +
      '<a class="mp-btn mp-btn-sec" href="promises.html">Promises →</a>' +
      '<button type="button" class="mp-btn mp-btn-sec" id="mp-share">Share profile</button></div>';
    h += '<div class="mp-h">Assembly seats in this constituency</div><div class="mp-chips">' +
      (s.assembly || []).map(function (x) { return '<span class="mp-chip">' + esc(x.name) + ' · ' + esc(x.mla || NR) + '</span>'; }).join('') + '</div>';
    h += '<div class="mp-h">Reports in this seat</div><div class="mp-box">' +
      '<p class="mp-text" style="margin:0;">Live civic report counts are not linked to Lok Sabha seats yet. ' +
      (center.length ? '<a href="kasa.html?at=' + center[0] + ',' + center[1] + ',9">Open this area on the map →</a>' : '<a href="kasa.html">Open the report map →</a>') +
      '</p></div>';
    h += '<div class="mp-h">MP’s local area fund (this term)</div><div class="mp-box">' +
      (m ? '<div class="mp-trio"><div><b>' + inr(m.allocated) + '</b><span>Allocated</span></div>' +
        '<div><b>' + inr(m.spent) + '</b><span>Spent</span></div>' +
        '<div><b>' + num(m.worksCompleted) + '/' + num(m.worksCompleted + m.worksRecommended) + '</b><span>Works done</span></div></div>' +
        '<p class="mp-text">Works worth ' + inr(m.recommended) + ' recommended. Official MPLADS figures, via ' +
        '<a href="' + d.sources.mplads + '">Empowered Indian</a>.</p>'
        : '<p class="mp-nr">' + NR + ' for this MP.</p>') + '</div>';
    if (w) {
      h += '<div class="mp-h">Works finished (' + w.completed.length + ')</div>' + worksList(w.completed, 4, 'mp-done');
      h += '<div class="mp-h">Works recommended (' + w.recommended.length + ')</div>' + worksList(w.recommended, 3, 'mp-rec');
    }
    h += '<div class="mp-h">Work in the Lok Sabha</div>';
    if (p) {
      var avg = p.avg || {}, nat = avg.national || {}, st = avg.state || {};
      h += '<div class="mp-box"><div class="mp-trio">' +
        '<div><b>' + num(p.attendance, '%') + '</b><span>Attendance</span></div>' +
        '<div><b>' + num(p.debates) + '</b><span>Debates</span></div>' +
        '<div><b>' + num(p.questions) + '</b><span>Questions</span></div></div>' +
        '<div class="mp-trio" style="margin-top:.8rem"><div><b>' + num(p.bills) + '</b><span>Private bills</span></div></div></div>' +
        '<p class="mp-text">Attendance: MPs from this state average ' + num(st.attendance, '%') + ', India ' + num(nat.attendance, '%') +
        '. Period ' + esc(p.from || '?') + ' to ' + esc(p.to || '?') + '. Figures from <a href="' + esc(p.url) + '">PRS Legislative Research</a>.</p>';
    } else h += '<p class="mp-nr">' + NR + ' on PRS for this MP.</p>';
    h += '<div class="mp-h">Sworn affidavit (ADR / MyNeta)</div>';
    if (a) {
      h += '<div class="mp-box"><div class="mp-trio">' +
        '<div><b>' + inr(a.assets) + '</b><span>Assets</span></div>' +
        '<div><b>' + inr(a.liab) + '</b><span>Liabilities</span></div>' +
        '<div><b>' + num(a.cases) + '</b><span>Criminal cases</span></div></div></div>' +
        '<p class="mp-text">' + (a.serious ? 'Includes charges ADR classes as serious. ' : '') +
        (a.edu ? 'Education: ' + esc(a.edu) + '. ' : '') +
        (a.prevAssets != null ? 'Change in assets since the ' + esc(a.prevElection || 'previous') + ' affidavit: ' + inr(a.assets - a.prevAssets) + '. ' : '') +
        'Self-declared in the 2024 Lok Sabha election affidavit. Cases are pending, not convictions. ' +
        '<a href="' + esc(a.url) + '">MyNeta</a>.</p>';
    } else h += '<p class="mp-nr">' + NR + ' on MyNeta for this MP.</p>';
    h += '<div class="mp-h">Updates</div><div class="mp-box">' +
      row('Promises', '<span class="mp-nr">' + NR + '</span>') +
      row('Asked by residents', '<span class="mp-nr">' + NR + '</span>') + '</div>';
    h += '<div class="mp-h">Reply from this leader</div><p class="mp-nr">' + NR + '.</p>';
    h += '<div class="mp-src">Sources: <a href="' + esc(d.sources.seats) + '">seat outline</a> · ' +
      '<a href="' + esc(d.sources.mplads) + '">MPLADS</a> · <a href="' + esc(d.sources.prs) + '">PRS</a> · ' +
      '<a href="' + esc(d.sources.affidavit) + '">MyNeta</a> · checked ' + esc(d.checked) + '</div>';
    body.innerHTML = h;
  }
})();
