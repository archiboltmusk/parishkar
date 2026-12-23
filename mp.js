// MP profile page: reads places/mp/<state>.json (tools/build-mp-profiles.py). Every figure is sourced;
// a missing source is shown as "not on record yet", never a placeholder number.
(function () {
  'use strict';
  var NR = 'Not on record yet';
  var q = new URLSearchParams(location.search);
  var msg = document.getElementById('mp-msg'), body = document.getElementById('mp-body');
  var picker = document.getElementById('mp-picker'), select = document.getElementById('mp-seat-select');
  var currentMpName = 'MP profile';

  var ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  var ICON_MAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
  var ICON_CHEVRON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]; }); }
  function inr(n) {
    if (n == null || isNaN(n)) return NR;
    var sign = n < 0 ? '−' : '';
    var abs = Math.abs(n);
    if (abs >= 1e7) return sign + '₹' + (abs / 1e7).toFixed(2) + ' cr';
    if (abs >= 1e5) return sign + '₹' + (abs / 1e5).toFixed(1) + ' lakh';
    return sign + '₹' + Math.round(abs).toLocaleString('en-IN');
  }
  function num(n, suffix) { return n == null || isNaN(n) ? NR : n + (suffix || ''); }
  function initials(name) { return (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
  function partyClass(party) {
    var p = String(party || '').toLowerCase().replace(/[^a-z]/g, '');
    if (p.indexOf('bjp') !== -1) return 'mp-party mp-party-bjp';
    if (p.indexOf('aitc') !== -1 || p.indexOf('tmc') !== -1 || p.indexOf('trinamool') !== -1) return 'mp-party mp-party-aitc';
    if (p.indexOf('inc') !== -1 || p.indexOf('congress') !== -1) return 'mp-party mp-party-inc';
    if (p.indexOf('cpi') !== -1) return 'mp-party mp-party-cpim';
    return 'mp-party';
  }
  function fail(text) { msg.textContent = text; msg.hidden = false; body.hidden = true; }

  var state = q.get('state') || 'west-bengal';
  var seatKey = q.get('seat') || (state === 'west-bengal' ? 'purulia' : '');
  if (!/^[a-z0-9-]+$/.test(state) || !/^[a-z0-9-]+$/.test(seatKey)) { fail('Pick an MP from the map to see their record.'); return; }

  var stateData = null;
  var activeSeatKey = seatKey;
  var mlaAcByName = {};
  var MP_PHOTOS = { 'west-bengal/purulia': 'reps/mp-jyotirmay-singh-mahato.webp', 'west-bengal/jhargram': 'reps/mp-kalipada-soren.webp' };

  body.addEventListener('click', function (e) {
    var b = e.target.closest('[data-more]');
    if (b) { var el = document.getElementById(b.getAttribute('data-more')); if (el) { el.hidden = false; b.remove(); } return; }
    var share = e.target.closest('#mp-share');
    if (share) {
      e.preventDefault();
      var url = location.href;
      if (navigator.share) navigator.share({ title: currentMpName, url: url }).catch(function () {});
      else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () {
          share.innerHTML = ICON_SHARE + '<span>Link copied</span>';
          setTimeout(function () { share.innerHTML = ICON_SHARE + '<span>Share profile</span>'; }, 1800);
        }).catch(function () {});
      }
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
      activeSeatKey = nextKey;
      render(stateData, stateData.seats[nextKey]);
      if (history.replaceState) {
        var u = new URL(location.href);
        u.searchParams.set('state', state);
        u.searchParams.set('seat', nextKey);
        history.replaceState(null, '', u.toString());
      }
    };
  }

  function loadMlaIndex() {
    if (state !== 'west-bengal') return;
    fetch('places/mla/west-bengal.json').then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (mlaData) {
      if (!mlaData || !mlaData.seats) return;
      Object.keys(mlaData.seats).forEach(function (ac) {
        var s = mlaData.seats[ac];
        if (s && s.name) mlaAcByName[s.name.trim().toLowerCase()] = s.ac;
      });
      if (stateData && stateData.seats[activeSeatKey]) {
        renderAssemblyChips(stateData.seats[activeSeatKey]);
      }
    }).catch(function () {});
  }

  function assemblyChipsHtml(s) {
    return (s.assembly || []).map(function (x) {
      var ac = mlaAcByName[String(x.name || '').trim().toLowerCase()];
      var inner = (ac ? '<span class="mp-chip-ac">AC ' + esc(ac) + '</span>' : '') +
        '<span>' + esc(x.name) + ' · ' + esc(x.mla || NR) + '</span>';
      if (ac) return '<a class="mp-chip" href="mla.html?ac=' + encodeURIComponent(ac) + '">' + inner + '</a>';
      return '<span class="mp-chip">' + inner + '</span>';
    }).join('');
  }

  function renderAssemblyChips(s) {
    var el = document.getElementById('mp-assembly-chips');
    if (el) el.innerHTML = assemblyChipsHtml(s);
  }

  fetch('places/mp/' + state + '.json').then(function (r) {
    if (!r.ok) throw new Error('no data');
    return r.json();
  }).then(function (d) {
    stateData = d;
    activeSeatKey = d.seats[seatKey] ? seatKey : Object.keys(d.seats)[0];
    var s = d.seats[activeSeatKey];
    if (!s) throw new Error('no seat');
    populatePicker(d, activeSeatKey);
    render(d, s);
    msg.hidden = true; body.hidden = false;
    loadMlaIndex();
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
      (arr.length > limit ? '<button class="mp-more" data-more="' + id + '">' + ICON_CHEVRON + '<span>Show all ' + arr.length + '</span></button>' : '') + '</div>';
  }

  function render(d, s) {
    var mp = s.mp || {}, m = s.mplads, w = s.works, p = s.prs, a = s.affidavit;
    currentMpName = mp.name || 'MP profile';
    document.title = (mp.name ? mp.name + ' — ' : '') + 'MP profile — Parishkar';
    var h = '';
    var photoUrl = !s.vacant && MP_PHOTOS[state + '/' + activeSeatKey];
    var avHtml = photoUrl
      ? '<div class="mp-av has-photo"><img src="' + esc(photoUrl) + '" alt="' + esc(mp.name || '') + '" onerror="this.parentNode.className=\'mp-av\';this.parentNode.textContent=\'' + esc(initials(mp.name)) + '\';"></div>'
      : '<div class="mp-av">' + esc(initials(mp.name)) + '</div>';
    var assemblyCount = (s.assembly || []).length;
    h += '<div class="mp-head">' + avHtml + '<div>' +
      '<h1 class="mp-name">' + esc(s.vacant ? 'Seat vacant' : (mp.name || NR)) + '</h1>' +
      '<div class="mp-sub">' + (s.vacant
        ? 'Vacant since ' + esc(s.vacant)
        : 'MP · ' + esc(s.name) + ' (Lok Sabha) · <span class="' + partyClass(mp.party) + '">' + esc(mp.party || NR) + '</span>') +
      '</div>' +
      (assemblyCount ? '<div class="mp-meta">' + assemblyCount + ' Assembly constituencies</div>' : '') +
      '</div></div>';

    var center = s.center || [];
    h += '<div class="mp-actions-primary">' +
      '<button type="button" class="mp-btn" id="mp-share">' + ICON_SHARE + '<span>Share profile</span></button>' +
      (center.length
        ? '<a class="mp-btn mp-btn-sec" href="kasa.html?at=' + center[0] + ',' + center[1] + ',9">' + ICON_MAP + '<span>Show seat on map</span></a>'
        : '<a class="mp-btn mp-btn-sec" href="kasa.html">' + ICON_MAP + '<span>Report map</span></a>') +
      '</div>' +
      '<div class="mp-actions">' +
      '<a class="mp-btn mp-btn-sec" href="mlalad.html">MLA/MP Funds →</a>' +
      '<a class="mp-btn mp-btn-sec" href="promises.html">Promises →</a>' +
      '<a class="mp-btn mp-btn-sec" href="mla.html">All 294 MLAs →</a></div>';

    if (m) {
      var wc = m.worksCompleted != null ? Number(m.worksCompleted) : null;
      var wr = m.worksRecommended != null ? Number(m.worksRecommended) : null;
      var totalWorks = (wc != null && wr != null) ? (wc + wr) : null;
      var spentPct = (m.allocated && m.allocated > 0 && m.spent != null) ? Math.min(100, Math.round(m.spent / m.allocated * 100)) : null;
      var recPct = (m.allocated && m.allocated > 0 && m.recommended != null) ? Math.min(100, Math.round(m.recommended / m.allocated * 100)) : null;
      h += '<div class="mp-h">MP’s local area fund (this term)</div><div class="mp-box">' +
        '<div class="mp-trio">' +
        '<div><b>' + inr(m.allocated) + '</b><span>Allocated</span></div>' +
        '<div><b style="color:var(--accent);">' + inr(m.spent) + '</b><span>Spent' + (spentPct != null ? ' (' + spentPct + '%)' : '') + '</span></div>' +
        '<div><b>' + (totalWorks != null ? wc + '/' + totalWorks : num(wc)) + '</b><span>Works done</span></div>' +
        '</div>' +
        (spentPct != null ? '<div class="mp-progress-wrap">' +
          '<div class="mp-progress-head"><span>' + spentPct + '% spent of allocation</span>' + (recPct != null ? '<span>' + recPct + '% recommended</span>' : '') + '</div>' +
          '<div class="mp-progress">' +
          (recPct != null ? '<div class="mp-progress-rec" style="width:' + recPct + '%"></div>' : '') +
          '<div class="mp-progress-spent" style="width:' + spentPct + '%"></div></div></div>' : '') +
        '<p class="mp-text">Works worth ' + inr(m.recommended) + ' recommended. Official MPLADS figures, via ' +
        '<a href="' + esc(d.sources.mplads) + '" target="_blank" rel="noopener">Empowered Indian</a>.</p></div>';
    } else {
      h += '<div class="mp-h">MP’s local area fund (this term)</div><div class="mp-box"><p class="mp-nr">' + NR + ' for this MP.</p></div>';
    }

    h += '<div class="mp-h">Assembly seats in this constituency</div><div class="mp-chips" id="mp-assembly-chips">' + assemblyChipsHtml(s) + '</div>';

    h += '<div class="mp-h">Work in the Lok Sabha</div>';
    if (p) {
      var avg = p.avg || {}, nat = avg.national || {}, st = avg.state || {};
      var mpAtt = p.attendance != null ? Math.min(100, Math.round(p.attendance)) : null;
      var stAtt = st.attendance != null ? Math.min(100, Math.round(st.attendance)) : null;
      var natAtt = nat.attendance != null ? Math.min(100, Math.round(nat.attendance)) : null;
      h += '<div class="mp-box"><div class="mp-quad">' +
        '<div><b>' + num(p.attendance, '%') + '</b><span>Attendance</span></div>' +
        '<div><b>' + num(p.debates) + '</b><span>Debates</span></div>' +
        '<div><b>' + num(p.questions) + '</b><span>Questions</span></div>' +
        '<div><b>' + num(p.bills) + '</b><span>Private bills</span></div></div>' +
        (mpAtt != null ? '<div class="mp-bars">' +
          '<div class="mp-bar-row"><label>This MP</label><div class="mp-bar-track"><div class="mp-bar-fill" style="width:' + mpAtt + '%"></div></div><span class="mp-bar-val">' + mpAtt + '%</span></div>' +
          (stAtt != null ? '<div class="mp-bar-row"><label>WB avg</label><div class="mp-bar-track"><div class="mp-bar-fill is-state" style="width:' + stAtt + '%"></div></div><span class="mp-bar-val">' + stAtt + '%</span></div>' : '') +
          (natAtt != null ? '<div class="mp-bar-row"><label>India avg</label><div class="mp-bar-track"><div class="mp-bar-fill is-nat" style="width:' + natAtt + '%"></div></div><span class="mp-bar-val">' + natAtt + '%</span></div>' : '') +
          '</div>' : '') +
        '</div>' +
        '<p class="mp-text">Period ' + esc(p.from || '?') + ' to ' + esc(p.to || '?') + '. Figures from <a href="' + esc(p.url) + '" target="_blank" rel="noopener">PRS Legislative Research</a>.</p>';
    } else h += '<p class="mp-nr">' + NR + ' on PRS for this MP.</p>';

    h += '<div class="mp-h">Sworn affidavit (ADR / MyNeta)</div>';
    if (a) {
      var assetDiff = (a.assets != null && a.prevAssets != null) ? (a.assets - a.prevAssets) : null;
      h += '<div class="mp-stats">' +
        '<div class="mp-stat"><b>' + inr(a.assets) + '</b><span>Assets</span></div>' +
        '<div class="mp-stat"><b>' + inr(a.liab) + '</b><span>Liabilities</span></div>' +
        '<div class="mp-stat' + (a.cases > 0 ? ' is-warn' : '') + '"><b>' + num(a.cases) + '</b><span>Criminal cases</span></div></div>' +
        '<p class="mp-text">' + (a.serious ? 'Includes charges ADR classes as serious. ' : '') +
        (a.edu ? 'Education: ' + esc(a.edu) + '. ' : '') +
        (assetDiff != null ? 'Change in assets since ' + esc(a.prevElection || 'previous') + ': ' + inr(assetDiff) + '. ' : '') +
        'Self-declared in the 2024 Lok Sabha election affidavit. Cases are pending, not convictions. ' +
        '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">MyNeta</a>.</p>';
    } else h += '<p class="mp-nr">' + NR + ' on MyNeta for this MP.</p>';

    if (w) {
      h += '<div class="mp-h">Works finished (' + w.completed.length + ')</div>' + worksList(w.completed, 4, 'mp-done');
      h += '<div class="mp-h">Works recommended (' + w.recommended.length + ')</div>' + worksList(w.recommended, 3, 'mp-rec');
    }

    h += '<div class="mp-h">Reports in this seat</div><div class="mp-box">' +
      '<p class="mp-text" style="margin:0;">Live civic report counts are not linked to Lok Sabha seats yet. ' +
      (center.length ? '<a href="kasa.html?at=' + center[0] + ',' + center[1] + ',9">Open this area on the map →</a>' : '<a href="kasa.html">Open the report map →</a>') +
      '</p></div>';

    h += '<div class="mp-h">Updates</div><div class="mp-box">' +
      row('Promises', '<span class="mp-nr">' + NR + '</span>') +
      row('Asked by residents', '<span class="mp-nr">' + NR + '</span>') + '</div>';
    h += '<div class="mp-h">Reply from this leader</div><p class="mp-nr">' + NR + '.</p>';
    h += '<div class="mp-src">Sources: <a href="' + esc(d.sources.seats) + '" target="_blank" rel="noopener">seat outline</a> · ' +
      '<a href="' + esc(d.sources.mplads) + '" target="_blank" rel="noopener">MPLADS</a> · <a href="' + esc(d.sources.prs) + '" target="_blank" rel="noopener">PRS</a> · ' +
      '<a href="' + esc(d.sources.affidavit) + '" target="_blank" rel="noopener">MyNeta</a> · checked ' + esc(d.checked) + '</div>';
    body.innerHTML = h;
  }
})();
