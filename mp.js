// MP profile page: reads places/mp/<state>.json (tools/build-mp-profiles.py). Every figure is sourced;
// a missing source is shown as "not on record yet", never a placeholder number.
(function () {
  'use strict';
  var NR = 'Not on record yet';
  var q = new URLSearchParams(location.search);
  var fromReportId = q.get('from') || '';
  var msg = document.getElementById('mp-msg'), body = document.getElementById('mp-body');
  var picker = document.getElementById('mp-picker'), select = document.getElementById('mp-seat-select');
  var currentMpName = 'MP profile';

  var ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  var ICON_MAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
  var ICON_PRINT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';
  var ICON_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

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

  var IN_STATES = [["andaman-and-nicobar-islands", "Andaman and Nicobar Islands", 1], ["andhra-pradesh", "Andhra Pradesh", 25], ["arunachal-pradesh", "Arunachal Pradesh", 2], ["assam", "Assam", 14], ["bihar", "Bihar", 40], ["chandigarh", "Chandigarh", 1], ["chhattisgarh", "Chhattisgarh", 11], ["dadra-and-nagar-haveli-and-daman-and-diu", "Dadra and Nagar Haveli and Daman and Diu", 2], ["delhi", "Delhi", 7], ["goa", "Goa", 2], ["gujarat", "Gujarat", 26], ["haryana", "Haryana", 10], ["himachal-pradesh", "Himachal Pradesh", 4], ["jammu-and-kashmir", "Jammu and Kashmir", 5], ["jharkhand", "Jharkhand", 14], ["karnataka", "Karnataka", 28], ["kerala", "Kerala", 20], ["ladakh", "Ladakh", 1], ["lakshadweep", "Lakshadweep", 1], ["madhya-pradesh", "Madhya Pradesh", 29], ["maharashtra", "Maharashtra", 48], ["manipur", "Manipur", 2], ["meghalaya", "Meghalaya", 2], ["mizoram", "Mizoram", 1], ["nagaland", "Nagaland", 1], ["odisha", "Odisha", 21], ["puducherry", "Puducherry", 1], ["punjab", "Punjab", 13], ["rajasthan", "Rajasthan", 25], ["sikkim", "Sikkim", 1], ["tamil-nadu", "Tamil Nadu", 39], ["telangana", "Telangana", 17], ["tripura", "Tripura", 2], ["uttar-pradesh", "Uttar Pradesh", 80], ["uttarakhand", "Uttarakhand", 5], ["west-bengal", "West Bengal", 42]];
  var stateData = null;
  var activeSeatKey = seatKey;
  var initHash = (location.hash || '').replace(/^#/, '');
  var activeTab = (initHash === 'reports' || initHash === 'funds' || initHash === 'overview') ? initHash : 'overview';
  var currentMpBrief = '';
  var worksFilter = 'all';
  var worksQuery = '';
  var mlaAcByName = {};
  var cachedReports = null;
  var MP_PHOTOS = { 'west-bengal/alipurduars': 'reps/mp-alipurduars.webp', 'west-bengal/asansol': 'reps/mp-asansol.webp', 'west-bengal/baharampur': 'reps/mp-baharampur.webp', 'west-bengal/balurghat': 'reps/mp-balurghat.webp', 'west-bengal/barasat': 'reps/mp-barasat.webp', 'west-bengal/barrackpore': 'reps/mp-barrackpore.webp', 'west-bengal/birbhum': 'reps/mp-birbhum.webp', 'west-bengal/bishnupur': 'reps/mp-bishnupur.webp', 'west-bengal/bongaon': 'reps/mp-bongaon.webp', 'west-bengal/darjeeling': 'reps/mp-darjeeling.webp', 'west-bengal/diamond-harbour': 'reps/mp-diamond-harbour.webp', 'west-bengal/dum-dum': 'reps/mp-dum-dum.webp', 'west-bengal/ghatal': 'reps/mp-ghatal.webp', 'west-bengal/hooghly': 'reps/mp-hooghly.webp', 'west-bengal/jadavpur': 'reps/mp-jadavpur.webp', 'west-bengal/jhargram': 'reps/mp-kalipada-soren.webp', 'west-bengal/kolkata-dakshin': 'reps/mp-kolkata-dakshin.webp', 'west-bengal/kolkata-uttar': 'reps/mp-kolkata-uttar.webp', 'west-bengal/krishnanagar': 'reps/mp-krishnanagar.webp', 'west-bengal/maldaha-dakshin': 'reps/mp-maldaha-dakshin.webp', 'west-bengal/medinipur': 'reps/mp-medinipur.webp', 'west-bengal/purulia': 'reps/mp-jyotirmay-singh-mahato.webp', 'west-bengal/sreerampur': 'reps/mp-sreerampur.webp' };

  function setTab(tab) {
    activeTab = tab;
    body.querySelectorAll('[data-mp-tab]').forEach(function (btn) {
      var on = btn.getAttribute('data-mp-tab') === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['overview', 'reports', 'funds'].forEach(function (name) {
      var pane = document.getElementById('mp-pane-' + name);
      if (pane) pane.hidden = name !== tab;
    });
    try { history.replaceState(null, '', location.pathname + location.search + (tab === 'overview' ? '' : '#' + tab)); } catch (_) {}
  }

  function renderWorksList(s) {
    var listEl = document.getElementById('mp-works-results');
    var countEl = document.getElementById('mp-works-count');
    if (!listEl) return;
    var w = s && s.works;
    if (!w) { listEl.innerHTML = '<p class="mp-nr">' + NR + '</p>'; if (countEl) countEl.textContent = ''; return; }
    var combined = [];
    (w.completed || []).forEach(function (x) { combined.push({ kind: 'completed', item: x }); });
    (w.recommended || []).forEach(function (x) { combined.push({ kind: 'recommended', item: x }); });
    var term = worksQuery.trim().toLowerCase();
    var filtered = combined.filter(function (entry) {
      if (worksFilter !== 'all' && entry.kind !== worksFilter) return false;
      if (!term) return true;
      var it = entry.item;
      return (String(it.w || '') + ' ' + String(it.at || '') + ' ' + String(it.on || '')).toLowerCase().indexOf(term) !== -1;
    });
    if (countEl) countEl.textContent = 'Showing ' + filtered.length + ' of ' + combined.length + ' works';
    if (!filtered.length) {
      listEl.innerHTML = '<p class="mp-nr">No works match your search.</p>';
      return;
    }
    var shown = filtered.slice(0, 40);
    listEl.innerHTML = '<ul class="mp-list">' + shown.map(function (entry) {
      var it = entry.item;
      var tag = entry.kind === 'completed'
        ? '<span style="color:var(--ok);font-weight:700;">Finished</span>'
        : '<span style="color:var(--warn);font-weight:700;">Recommended</span>';
      return '<li>' + esc(it.w) + '<small>' + tag + ' · ' + inr(it.rs) + (it.paid != null ? ' · paid ' + inr(it.paid) : '') + ' · ' + esc(it.on || 'date ' + NR) + (it.at ? ' · ' + esc(it.at) : '') + '</small></li>';
    }).join('') + '</ul>' + (filtered.length > 40 ? '<p class="mp-text">Showing first 40 matches. Narrow your search to see specific works.</p>' : '');
  }

  body.addEventListener('click', function (e) {
    var tabBtn = e.target.closest('[data-mp-tab]');
    if (tabBtn) { setTab(tabBtn.getAttribute('data-mp-tab')); return; }
    var pill = e.target.closest('[data-works-filter]');
    if (pill) {
      worksFilter = pill.getAttribute('data-works-filter');
      body.querySelectorAll('[data-works-filter]').forEach(function (el) {
        el.classList.toggle('is-active', el.getAttribute('data-works-filter') === worksFilter);
      });
      if (stateData && stateData.seats[activeSeatKey]) renderWorksList(stateData.seats[activeSeatKey]);
      return;
    }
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
    var cmpOpen = e.target.closest('#mp-cmp-open');
    if (cmpOpen && stateData && stateData.seats) {
      e.preventDefault();
      var keys = Object.keys(stateData.seats).sort();
      var other = keys.filter(function (k) { return k !== activeSeatKey; })[0] || activeSeatKey;
      renderMpCompare(stateData, activeSeatKey, other);
      return;
    }
    var copyBrief = e.target.closest('#mp-copy-brief');
    if (copyBrief && currentMpBrief) {
      e.preventDefault();
      var done = function () {
        copyBrief.innerHTML = ICON_COPY + '<span>Brief copied</span>';
        setTimeout(function () { copyBrief.innerHTML = ICON_COPY + '<span>Copy brief</span>'; }, 1800);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(currentMpBrief).then(done).catch(function () { prompt('Copy brief:', currentMpBrief); });
      else prompt('Copy brief:', currentMpBrief);
    }
  });

  body.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'mp-works-q') {
      worksQuery = e.target.value || '';
      if (stateData && stateData.seats[activeSeatKey]) renderWorksList(stateData.seats[activeSeatKey]);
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
    var dirBtn = document.getElementById('mp-dir-toggle');
    if (dirBtn) {
      dirBtn.textContent = 'All ' + keys.length + ' MPs';
      dirBtn.hidden = false;
      dirBtn.onclick = function () {
        renderMpDirectory(d);
        try {
          var u = new URL(location.href);
          u.searchParams.set('dir', '1');
          history.replaceState(null, '', u.pathname + u.search);
        } catch (_) {}
      };
    }
    select.onchange = function () {
      var nextKey = select.value;
      if (!stateData || !stateData.seats[nextKey]) return;
      activeSeatKey = nextKey;
      worksQuery = '';
      worksFilter = 'all';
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

  function updateReportsTab(s) {
    if (!window.ParishkarRepReports) return;
    var el = document.getElementById('mp-reports-container');
    var badge = document.getElementById('mp-reports-badge');
    var center = (s && s.center) || [];
    var mapHref = center.length ? 'kasa.html?at=' + center[0] + ',' + center[1] + ',9' : 'kasa.html';
    var apply = function (rows) {
      var filtered = window.ParishkarRepReports.filterForMp(rows, state, activeSeatKey);
      if (badge) {
        badge.textContent = filtered.length ? String(filtered.length) : '';
        badge.hidden = !filtered.length;
      }
      window.ParishkarRepReports.renderPanel(el, filtered, {
        mapHref: mapHref,
        areaKey: 'pc:' + activeSeatKey,
        areaLabel: (s && s.seat ? s.seat : activeSeatKey) + ' Lok Sabha',
        dept: 'District Magistrate / DISHA Committee',
        emptyNote: 'Live civic reports are currently linked for Purulia Lok Sabha seat.'
      });
    };
    if (cachedReports) { apply(cachedReports); return; }
    window.ParishkarRepReports.load().then(function (rows) {
      cachedReports = rows;
      apply(rows);
    });
  }

  var unionMinistersByKey = {};
  var unionMinistersLoaded = false;
  function normPerson(name) {
    return String(name || '').toLowerCase()
      .replace(/\b(dr|shri|smt|prof|adv|mr|mrs|ms)\.?/g, '')
      .replace(/[^a-z]+/g, ' ')
      .trim()
      .replace(/majumder/g, 'majumdar');
  }
  function loadUnionMinisters() {
    if (unionMinistersLoaded) return;
    unionMinistersLoaded = true;
    fetch('places/union_ministers.json').then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (data) {
      if (!data) return;
      (data.former_ministers_2026 || []).forEach(function (m) {
        var k = normPerson(m.name);
        if (k) unionMinistersByKey[k] = { name: m.name, rank: m.rank, portfolio: m.portfolio, left_office: m.left_office, former: true };
      });
      (data.ministers || []).forEach(function (m) {
        var k = normPerson(m.name);
        if (k) unionMinistersByKey[k] = m;
      });
      if (stateData && stateData.seats[activeSeatKey]) {
        render(stateData, stateData.seats[activeSeatKey]);
      }
    }).catch(function () {});
  }
  loadUnionMinisters();

  function assemblyChipsHtml(s) {
    var list = (s.assembly || []).slice();
    list.sort(function (a, b) {
      var acA = Number(mlaAcByName[String(a.name || '').trim().toLowerCase()]);
      var acB = Number(mlaAcByName[String(b.name || '').trim().toLowerCase()]);
      if (!isNaN(acA) && !isNaN(acB) && acA !== acB) return acA - acB;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    return list.map(function (x) {
      var ac = mlaAcByName[String(x.name || '').trim().toLowerCase()];
      var inner = (ac ? '<span class="mp-chip-ac">AC ' + esc(ac) + '</span>' : '') +
        '<span>' + esc(x.name) + ' · ' + esc(x.mla || NR) + '</span>';
      if (ac) return '<a class="mp-chip" href="mla.html?ac=' + encodeURIComponent(ac) + (fromReportId ? '&amp;from=' + encodeURIComponent(fromReportId) : '') + '">' + inner + '</a>';
      return '<span class="mp-chip">' + inner + '</span>';
    }).join('');
  }

  function renderAssemblyChips(s) {
    var el = document.getElementById('mp-assembly-chips');
    if (el) el.innerHTML = assemblyChipsHtml(s);
  }

  function initStatePicker() {
    var sp = document.getElementById('mp-state-picker');
    var ss = document.getElementById('mp-state-select');
    if (!sp || !ss) return;
    ss.innerHTML = IN_STATES.map(function (it) {
      return '<option value="' + esc(it[0]) + '"' + (it[0] === state ? ' selected' : '') + '>' + esc(it[1]) + ' (' + it[2] + ')</option>';
    }).join('');
    sp.hidden = false;
    ss.onchange = function () {
      var nextState = ss.value;
      if (!nextState || !/^[a-z0-9-]+$/.test(nextState)) return;
      var inDir = new URLSearchParams(location.search).get('dir') === '1';
      state = nextState;
      seatKey = nextState === 'west-bengal' ? 'purulia' : '';
      worksQuery = '';
      worksFilter = 'all';
      loadState(nextState, inDir, seatKey);
    };
  }

  function loadState(slug, showDir, preferSeat) {
    msg.textContent = 'Loading…';
    msg.hidden = false;
    body.hidden = true;
    fetch('places/mp/' + slug + '.json').then(function (r) {
      if (!r.ok) throw new Error('no data');
      return r.json();
    }).then(function (d) {
      stateData = d;
      var keys = Object.keys(d.seats || {});
      activeSeatKey = (preferSeat && d.seats[preferSeat]) ? preferSeat : keys[0];
      var s = d.seats[activeSeatKey];
      if (!s) throw new Error('no seat');
      populatePicker(d, activeSeatKey);
      if (history.replaceState) {
        try {
          var u = new URL(location.href);
          u.searchParams.set('state', slug);
          if (showDir) { u.searchParams.set('dir', '1'); u.searchParams.delete('seat'); }
          else { u.searchParams.delete('dir'); u.searchParams.set('seat', activeSeatKey); }
          history.replaceState(null, '', u.pathname + u.search);
        } catch (_) {}
      }
      if (showDir) renderMpDirectory(d);
      else render(d, s);
      msg.hidden = true; body.hidden = false;
      loadMlaIndex();
    }).catch(function () {
      fail('No record for this seat yet.');
    });
  }

  initStatePicker();
  loadState(state, q.get('dir') === '1', seatKey);

  function row(label, value, sub) {
    return '<div class="mp-row"><div>' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div><div class="mp-val">' + value + '</div></div>';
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
    var worksTotal = w ? ((w.completed || []).length + (w.recommended || []).length) : 0;
    var rtiHref = 'rti-letter.html?state=' + encodeURIComponent(d.state || 'West Bengal') +
      '&district=' + encodeURIComponent(s.name || '') +
      '&ls=' + encodeURIComponent(s.name || '');

    var ministerInfo = !s.vacant ? unionMinistersByKey[normPerson(mp.name)] : null;
    var ministerBadge = ministerInfo
      ? (ministerInfo.former ? 'Former Union Minister' : 'Union Minister') + (ministerInfo.rank ? ' (' + ministerInfo.rank + ')' : '') +
        (ministerInfo.portfolio ? ' · ' + ministerInfo.portfolio : '') +
        (ministerInfo.left_office ? ' · until ' + ministerInfo.left_office : '')
      : '';
    h += '<div class="mp-head">' + avHtml + '<div>' +
      '<h1 class="mp-name">' + esc(s.vacant ? 'Seat vacant' : (mp.name || NR)) + '</h1>' +
      '<div class="mp-sub">' + (s.vacant
        ? 'Vacant since ' + esc(s.vacant)
        : 'MP · ' + esc(s.name) + ' (Lok Sabha) · <span class="' + partyClass(mp.party) + '">' + esc(mp.party || NR) + '</span>') +
      '</div>' +
      (ministerBadge ? '<div class="mp-meta" style="color:var(--accent);font-weight:600;">' + esc(ministerBadge) + '</div>' : '') +
      (assemblyCount ? '<div class="mp-meta">' + assemblyCount + ' Assembly constituencies</div>' : '') +
      '</div></div>';

    h += '<div id="mp-from-banner"></div>';

    var center = s.center || [];
    h += '<div class="mp-actions-primary">' +
      '<button type="button" class="mp-btn" id="mp-share">' + ICON_SHARE + '<span>Share profile</span></button>' +
      (center.length
        ? '<a class="mp-btn mp-btn-sec" href="kasa.html?at=' + center[0] + ',' + center[1] + ',9" target="_top">' + ICON_MAP + '<span>Show seat on map</span></a>'
        : '<a class="mp-btn mp-btn-sec" href="kasa.html" target="_top">' + ICON_MAP + '<span>Report map</span></a>') +
      '</div>' +
      '<div class="mp-actions">' +
      '<button type="button" class="mp-btn mp-btn-sec" id="mp-cmp-open"><span>Compare MP</span></button>' +
      '<button type="button" class="mp-btn mp-btn-sec" id="mp-copy-brief">' + ICON_COPY + '<span>Copy brief</span></button>' +
      '<button type="button" class="mp-btn mp-btn-sec" onclick="window.print()">' + ICON_PRINT + '<span>Print</span></button>' +
      '<a class="mp-btn mp-btn-sec" href="' + esc(rtiHref) + '">Draft RTI</a>' +
      '<a class="mp-btn mp-btn-sec" href="mlalad.html">MLA/MP Funds →</a>' +
      '<a class="mp-btn mp-btn-sec" href="promises.html?state=' + encodeURIComponent(d.state || state) + '">Promises →</a>' +
      '<a class="mp-btn mp-btn-sec" href="audit.html">Audit →</a>' +
      '<a class="mp-btn mp-btn-sec" href="mla.html?state=' + encodeURIComponent(state) + '">All MLAs →</a></div>';

    h += '<div class="rr-tabs" role="tablist" aria-label="MP profile views">' +
      '<button type="button" class="rr-tab' + (activeTab === 'overview' ? ' is-active' : '') + '" data-mp-tab="overview" role="tab" aria-selected="' + (activeTab === 'overview' ? 'true' : 'false') + '">Overview</button>' +
      '<button type="button" class="rr-tab' + (activeTab === 'reports' ? ' is-active' : '') + '" data-mp-tab="reports" role="tab" aria-selected="' + (activeTab === 'reports' ? 'true' : 'false') + '">Reports <span class="rr-tab-count" id="mp-reports-badge" hidden></span></button>' +
      '<button type="button" class="rr-tab' + (activeTab === 'funds' ? ' is-active' : '') + '" data-mp-tab="funds" role="tab" aria-selected="' + (activeTab === 'funds' ? 'true' : 'false') + '">Funds' + (worksTotal ? ' <span class="rr-tab-count">' + worksTotal + '</span>' : '') + '</button>' +
      '</div>';

    // OVERVIEW PANE
    h += '<div id="mp-pane-overview"' + (activeTab !== 'overview' ? ' hidden' : '') + '>';
    h += '<div class="mp-h">MP’s local area fund (this term)</div><div class="mp-box">';
    if (m) {
      var wc = m.worksCompleted != null ? Number(m.worksCompleted) : null;
      var wr = m.worksRecommended != null ? Number(m.worksRecommended) : null;
      var totalWorks = (wc != null && wr != null) ? (wc + wr) : null;
      var spentPct = (m.allocated && m.allocated > 0 && m.spent != null) ? Math.min(100, Math.round(m.spent / m.allocated * 100)) : null;
      var recPct = (m.allocated && m.allocated > 0 && m.recommended != null) ? Math.min(100, Math.round(m.recommended / m.allocated * 100)) : null;
      h += '<div class="mp-trio">' +
        '<div><b>' + inr(m.allocated) + '</b><span>Allocated</span></div>' +
        '<div><b style="color:var(--accent);">' + inr(m.spent) + '</b><span>Spent' + (spentPct != null ? ' (' + spentPct + '%)' : '') + '</span></div>' +
        '<div><b>' + (totalWorks != null ? wc + '/' + totalWorks : num(wc)) + '</b><span>Works done</span></div>' +
        '</div>' +
        (spentPct != null ? '<div class="mp-progress-wrap">' +
          '<div class="mp-progress-head"><span>' + spentPct + '% spent of allocation</span>' + (recPct != null ? '<span>' + recPct + '% recommended</span>' : '') + '</div>' +
          '<div class="mp-progress">' +
          (recPct != null ? '<div class="mp-progress-rec" style="width:' + recPct + '%"></div>' : '') +
          '<div class="mp-progress-spent" style="width:' + spentPct + '%"></div></div></div>' : '') +
        '<p class="mp-text">Works worth ' + inr(m.recommended) + ' recommended' +
        (worksTotal > 0 && totalWorks != null && worksTotal !== totalWorks ? ' (' + worksTotal + ' itemized works listed in the Funds tab)' : '') +
        '. Official MPLADS figures, via ' +
        '<a href="' + esc(d.sources.mplads) + '" target="_blank" rel="noopener">Empowered Indian</a>.</p>';
    } else {
      h += '<p class="mp-nr">' + NR + ' for this MP.</p>';
    }
    h += '</div>';

    h += '<div class="mp-h">Assembly seats in this constituency</div><div class="mp-chips" id="mp-assembly-chips">' + assemblyChipsHtml(s) + '</div>';

    h += '<div class="mp-h">Work in the Lok Sabha</div>';
    var stateShort = d.state === 'West Bengal' ? 'WB' : (d.state || 'State');
    var isMinisterPrsZero = !!(ministerInfo && p && (Number(p.attendance) || 0) === 0 && (Number(p.debates) || 0) === 0 && (Number(p.questions) || 0) === 0 && p.bills == null);
    var hasAnyPrs = p && (p.attendance != null || p.debates != null || p.questions != null || p.bills != null);
    if (p && hasAnyPrs && !isMinisterPrsZero) {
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
          (stAtt != null ? '<div class="mp-bar-row"><label>' + esc(stateShort) + ' avg</label><div class="mp-bar-track"><div class="mp-bar-fill is-state" style="width:' + stAtt + '%"></div></div><span class="mp-bar-val">' + stAtt + '%</span></div>' : '') +
          (natAtt != null ? '<div class="mp-bar-row"><label>India avg</label><div class="mp-bar-track"><div class="mp-bar-fill is-nat" style="width:' + natAtt + '%"></div></div><span class="mp-bar-val">' + natAtt + '%</span></div>' : '') +
          '</div>' : '') +
        (function () {
          var specs = [
            { label: 'Debates', val: p.debates, stV: st.debates, natV: nat.debates },
            { label: 'Questions', val: p.questions, stV: st.questions, natV: nat.questions },
            { label: 'Private bills', val: p.bills, stV: st.bills, natV: nat.bills }
          ].filter(function (x) { return x.val != null && (x.stV != null || x.natV != null); });
          if (!specs.length) return '';
          return '<div class="mp-prs-grid">' + specs.map(function (x) {
            var maxV = Math.max(Number(x.val) || 0, Number(x.stV) || 0, Number(x.natV) || 0, 1);
            var pct = Math.min(100, Math.round((Number(x.val) || 0) / maxV * 100));
            return '<div class="mp-prs-item">' +
              '<span>' + x.label + '</span>' +
              '<strong>' + num(x.val) + '</strong>' +
              '<div class="mp-prs-mini"><i style="width:' + pct + '%"></i></div>' +
              '<span>' + (x.stV != null ? esc(stateShort) + ' ' + x.stV : '') + (x.stV != null && x.natV != null ? ' · ' : '') + (x.natV != null ? 'India ' + x.natV : '') + '</span>' +
            '</div>';
          }).join('') + '</div>';
        })() +
        '</div>' +
        '<p class="mp-text">Period ' + esc(p.from || '?') + ' to ' + esc(p.to || '?') + '. Figures from <a href="' + esc(p.url) + '" target="_blank" rel="noopener">PRS Legislative Research</a>.</p>';
    } else if (ministerInfo) {
      h += '<div class="mp-prs-notice"><strong>' + (ministerInfo.former ? 'Former Union Minister' : 'Union Minister') + ' (' + esc(ministerInfo.rank || 'Minister') + ')</strong>' +
        (ministerInfo.portfolio ? ' · ' + esc(ministerInfo.portfolio) : '') +
        (ministerInfo.left_office ? ' (until ' + esc(ministerInfo.left_office) + ')' : '') +
        '. Union Ministers do not sign the Lok Sabha attendance register or ask parliamentary questions / introduce private member bills, so PRS records zeros during ministerial tenure rather than backbench participation.' +
        (p && p.url ? ' <a href="' + esc(p.url) + '" target="_blank" rel="noopener">PRS profile →</a>' : '') + '</div>';
    } else {
      h += '<div class="mp-prs-notice">Lok Sabha participation metrics (attendance, debates, questions, private bills) are not on record on PRS yet.' +
        (p && p.url ? ' <a href="' + esc(p.url) + '" target="_blank" rel="noopener">PRS profile →</a>' : '') + '</div>';
    }

    h += '<div id="mp-exec-slot"></div>';
    h += '<div class="mp-h">Donor &amp; conflict-of-interest disclosures</div>';
    h += '<div class="mp-box"><p class="mp-src" style="margin:0 0 .35rem;">No seat-level donor or conflict-of-interest disclosure is indexed here yet. We do not display unverified figures.</p>';
    h += '<p class="mp-src" style="margin:0;">Official portals: ' +
      '<a href="https://affidavit.eci.gov.in/" target="_blank" rel="noopener">ECI Affidavits ↗</a> · ' +
      '<a href="https://www.eci.gov.in/disclosure-of-electoral-bonds" target="_blank" rel="noopener">ECI Electoral Bonds Disclosure ↗</a>' +
      (a && a.url ? ' · <a href="' + esc(a.url) + '" target="_blank" rel="noopener">MyNeta Affidavit ↗</a>' : '') +
      '</p></div>';
    h += '<div class="mp-h">Sworn affidavit (ADR / MyNeta)</div>';
    if (a) {
      var assetDiff = (a.assets != null && a.prevAssets != null) ? (a.assets - a.prevAssets) : null;
      var assetPct = (a.assetChangePct != null) ? a.assetChangePct : ((assetDiff != null && a.prevAssets > 0) ? Math.round(assetDiff / a.prevAssets * 100) : null);
      var netAssets = (a.assets != null && a.liab != null) ? (a.assets - a.liab) : null;
      h += '<div class="mp-stats">' +
        '<div class="mp-stat"><b>' + inr(a.assets) + '</b><span>Gross assets</span></div>' +
        '<div class="mp-stat"><b>' + inr(a.liab) + '</b><span>Liabilities</span></div>' +
        '<div class="mp-stat' + (a.cases > 0 ? ' is-warn' : '') + '"><b>' + num(a.cases) + '</b><span>Criminal cases</span></div></div>' +
        '<p class="mp-text">' + (netAssets != null ? 'Net declared assets: ' + (netAssets < 0 ? '−' : '') + inr(Math.abs(netAssets)) + '. ' : '') +
        (a.serious ? 'Includes charges ADR classes as serious. ' : '') +
        (a.edu ? 'Education: ' + esc(a.edu) + '. ' : '') +
        (assetDiff != null ? 'Change in assets since ' + esc(a.prevElection || 'previous') + ': ' + (assetDiff > 0 ? '+' : assetDiff < 0 ? '−' : '') + inr(Math.abs(assetDiff)) + (assetPct != null ? ' (' + (assetPct > 0 ? '+' : '') + assetPct + '%)' : '') + (a.growthRemarks ? ' [' + esc(a.growthRemarks) + ']' : '') + '. ' : '') +
        'Self-declared in the 2024 Lok Sabha election affidavit. Cases are pending, not convictions. ' +
        '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">MyNeta</a>.</p>';
    } else h += '<p class="mp-nr">' + NR + ' on MyNeta for this MP.</p>';

    var briefLines = [
      (s.vacant ? 'Seat vacant' : (mp.name || 'MP')) + ' — ' + (s.name || '') + ' (Lok Sabha' + (mp.party ? ', ' + mp.party : '') + ')'
    ];
    if (m && m.allocated > 0 && m.spent != null) briefLines.push('MPLADS: ' + inr(m.spent) + ' spent of ' + inr(m.allocated) + ' (' + Math.min(100, Math.round(m.spent / m.allocated * 100)) + '%)');
    if (p && p.attendance != null) briefLines.push('Lok Sabha attendance: ' + Math.round(p.attendance) + '% (Debates: ' + (p.debates != null ? p.debates : '—') + ', Questions: ' + (p.questions != null ? p.questions : '—') + ')');
    if (a && a.assets != null) briefLines.push('Affidavit: Assets ' + inr(a.assets) + (a.cases != null ? ' · Cases: ' + a.cases : ''));
    briefLines.push(location.href.split('#')[0]);
    currentMpBrief = briefLines.join('\n');

    var termStart = new Date(((p && p.from) || '2024-06-24') + 'T00:00:00');
    var termEnd = new Date(termStart.getTime());
    termEnd.setFullYear(termEnd.getFullYear() + 5);
    var nowMs = Date.now();
    var termDaysTotal = Math.max(1, Math.round((termEnd.getTime() - termStart.getTime()) / 86400000));
    var termDaysElapsed = Math.max(0, Math.min(termDaysTotal, Math.round((nowMs - termStart.getTime()) / 86400000)));
    var termPct = Math.round(termDaysElapsed / termDaysTotal * 100);
    var termYearsElapsed = (termDaysElapsed / 365.25).toFixed(1);
    var termYearsLeft = Math.max(0, (termDaysTotal - termDaysElapsed) / 365.25).toFixed(1);
    var mtSpentPct = (m && m.allocated > 0 && m.spent != null) ? Math.min(100, Math.round(m.spent / m.allocated * 100)) : null;
    var mtRecPct = (m && m.allocated > 0 && m.recommended != null) ? Math.min(100, Math.round(m.recommended / m.allocated * 100)) : null;
    var mtNat = (p && p.avg && p.avg.national) || {};
    var mtState = (p && p.avg && p.avg.state) || {};
    var cmpLabel = function (val, ref, refName) {
      if (val == null || ref == null) return '';
      var diff = Number(val) - Number(ref);
      if (Math.abs(diff) < 0.05) return 'Matches ' + refName + ' avg (' + ref + ')';
      return (diff > 0 ? 'Above ' : 'Below ') + refName + ' avg (' + ref + ')';
    };
    var attCmp = p ? (cmpLabel(p.attendance, mtNat.attendance, 'India') || cmpLabel(p.attendance, mtState.attendance, 'state')) : '';
    var qCmp = p ? (cmpLabel(p.questions, mtNat.questions, 'India') || cmpLabel(p.questions, mtState.questions, 'state')) : '';
    var dCmp = p ? (cmpLabel(p.debates, mtNat.debates, 'India') || cmpLabel(p.debates, mtState.debates, 'state')) : '';
    var cards = [];
    cards.push('<div class="mp-midterm-card"><small>18th LS term elapsed</small><b>' + termPct + '%</b><span>' + termYearsElapsed + ' yrs in · ' + termYearsLeft + ' yrs left</span></div>');
    if (mtSpentPct != null) {
      var paceGap = mtSpentPct - termPct;
      cards.push('<div class="mp-midterm-card' + (paceGap < -15 ? ' is-warn' : paceGap >= 0 ? ' is-ok' : '') + '"><small>MPLADS vs. term</small><b>' + mtSpentPct + '% spent</b><span>' + (mtRecPct != null ? mtRecPct + '% recommended · ' : '') + (paceGap < 0 ? Math.abs(paceGap) + ' pts behind clock' : paceGap > 0 ? paceGap + ' pts ahead of clock' : 'On pace') + '</span></div>');
    } else {
      cards.push('<div class="mp-midterm-card"><small>MPLADS vs. term</small><b>No data</b><span>Fund figures not on record yet</span></div>');
    }
    if (isMinisterPrsZero) {
      cards.push('<div class="mp-midterm-card"><small>Attendance</small><b>Exempt</b><span>Ministerial tenure</span></div>');
      cards.push('<div class="mp-midterm-card"><small>House interventions</small><b>Exempt</b><span>Ministers do not ask Qs</span></div>');
    } else {
      if (p && p.attendance != null) {
        cards.push('<div class="mp-midterm-card' + (mtNat.attendance != null && p.attendance < mtNat.attendance ? ' is-warn' : mtNat.attendance != null ? ' is-ok' : '') + '"><small>Attendance</small><b>' + Math.round(p.attendance) + '%</b><span>' + esc(attCmp || 'PRS record') + '</span></div>');
      }
      if (p && (p.questions != null || p.debates != null)) {
        cards.push('<div class="mp-midterm-card"><small>House interventions</small><b>' + num(p.questions) + ' Q · ' + num(p.debates) + ' D</b><span>' + esc([qCmp, dCmp].filter(Boolean).join(' · ') || 'PRS record') + '</span></div>');
      }
    }

    h += '<div class="mp-h">Mid-term accountability scorecard</div><div class="mp-box">' +
      '<div class="mp-midterm-grid">' + cards.join('') + '</div>' +
      (mtSpentPct != null
        ? '<div class="mp-progress-head" style="margin:.45rem 0 .2rem;font-size:.76rem;color:var(--mute);"><span>' + mtSpentPct + '% MPLADS spent</span><span>' + termPct + '% term elapsed</span></div>' +
          '<div class="mp-term-track" aria-label="Term elapsed vs MPLADS spent"><div class="mp-term-fill" style="width:' + termPct + '%"></div><div class="mp-term-spent" style="width:' + mtSpentPct + '%"></div></div>' +
          '<p class="mp-term-note">Red bar: MPLADS spent (' + mtSpentPct + '%). Dark bar: 18th Lok Sabha term elapsed (' + termPct + '%). Figures from official MPLADS &amp; PRS records; missing items are shown as not on record.</p>'
        : '<p class="mp-term-note">Compares official MPLADS &amp; PRS outputs against elapsed 18th Lok Sabha term time (' + termPct + '%).</p>') +
      '<p class="mp-text" style="margin:.45rem 0 0;">Promises, resident questions, and official replies from this MP are not on record yet. India currently has no constitutional Right to Recall for MPs or MLAs, so mid-term accountability relies on public records, promise tracking, and RTI filings.</p>' +
      '<div class="mp-status-links">' +
        '<a href="' + esc(rtiHref) + '">Draft RTI →</a>' +
        '<a href="promises.html?who=' + encodeURIComponent(mp.name || '') + '">Promise tracker →</a>' +
        '<a href="escalate.html">Escalate / right to reply →</a>' +
      '</div></div>';
    h += '</div>';

    // REPORTS PANE
    h += '<div id="mp-pane-reports"' + (activeTab !== 'reports' ? ' hidden' : '') + '>' +
      '<div class="mp-h">Live civic reports</div>' +
      '<div id="mp-reports-container"><p class="mp-nr">Loading live reports…</p></div>' +
      '</div>';

    // FUNDS PANE
    h += '<div id="mp-pane-funds"' + (activeTab !== 'funds' ? ' hidden' : '') + '>' +
      '<div class="mp-h">MPLADS works explorer</div>' +
      '<div class="mp-box">' +
        '<div class="rr-works-ctl">' +
          '<input type="search" id="mp-works-q" value="' + esc(worksQuery) + '" placeholder="Search works (road, drain, water, school)…" aria-label="Search MPLADS works">' +
          '<button type="button" class="rr-pill' + (worksFilter === 'all' ? ' is-active' : '') + '" data-works-filter="all">All</button>' +
          '<button type="button" class="rr-pill' + (worksFilter === 'completed' ? ' is-active' : '') + '" data-works-filter="completed">Finished</button>' +
          '<button type="button" class="rr-pill' + (worksFilter === 'recommended' ? ' is-active' : '') + '" data-works-filter="recommended">Recommended</button>' +
        '</div>' +
        '<div class="mp-src" id="mp-works-count" style="margin:0 0 .5rem;"></div>' +
        '<div id="mp-works-results"></div>' +
      '</div></div>';

    h += '<div class="mp-src">Sources: <a href="' + esc(d.sources.seats) + '" target="_blank" rel="noopener">seat outline</a> · ' +
      '<a href="' + esc(d.sources.mplads) + '" target="_blank" rel="noopener">MPLADS</a> · <a href="' + esc(d.sources.prs) + '" target="_blank" rel="noopener">PRS</a> · ' +
      '<a href="' + esc(d.sources.affidavit) + '" target="_blank" rel="noopener">MyNeta</a> · checked ' + esc(d.checked) + '</div>';

    body.innerHTML = h;
    (function (stName, seatName) {
      var slot = document.getElementById('mp-exec-slot');
      if (!slot) return;
      (window.__parishkarCadrePromise || (window.__parishkarCadrePromise = fetch('places/in/ias_ips_officers.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }))).then(function (cd) {
        if (!slot.isConnected || !cd || !cd.officers) return;
        var norm = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
        var sn = norm(stName), dn = norm(seatName);
        var stRows = cd.officers.filter(function (o) { var os = norm(o.state); return os === sn || os.includes(sn) || sn.includes(os); });
        var isDm = function (o) { return /collector|district magistrate|deputy commissioner/i.test((o.designation || '') + ' ' + (o.placeOfPosting || '')); };
        var hits = dn ? stRows.filter(function (o) { return isDm(o) && norm((o.district || '') + ' ' + (o.placeOfPosting || '')).includes(dn); }) : [];
        if (!hits.length && dn) hits = stRows.filter(function (o) { return norm((o.district || '') + ' ' + (o.placeOfPosting || '')).includes(dn); });
        if (!hits.length) return;
        var top = hits.slice(0, 3);
        slot.innerHTML = '<div class="mp-h">Executive counterpart (IAS / IPS)</div><div class="mp-box">' +
          top.map(function (o) {
            return '<div class="mp-row" style="align-items:flex-start;"><div><b>' + esc(o.name) + '</b> <span class="mp-chip" style="font-size:11px;padding:1px 7px;">' + esc(o.service) + (o.batch ? ' ' + esc(o.batch) : '') + '</span>' +
              '<div class="mp-src" style="margin:2px 0 0;">' + esc(o.designation || '') + (o.placeOfPosting ? ' · Posted at: ' + esc(o.placeOfPosting) : '') + (o.verifiedDate ? ' · Since ' + esc(o.verifiedDate) : '') + '</div></div>' +
              '<div class="mp-val">' + (o.sourceUrl ? '<a href="' + esc(o.sourceUrl) + '" target="_blank" rel="noopener">Source ↗</a>' : '') + '</div></div>';
          }).join('') +
          '<p class="mp-src" style="margin:8px 0 0;"><a href="cadre.html">Browse all ' + (cd.summary && cd.summary.total ? cd.summary.total.toLocaleString() : cd.officers.length.toLocaleString()) + ' serving IAS &amp; IPS officers →</a></p></div>';
      });
    })(d.state || state, s.name || '');
    renderWorksList(s);
    if (fromReportId && window.ParishkarRepReports) {
      window.ParishkarRepReports.renderFromBanner(document.getElementById('mp-from-banner'), fromReportId, mp.name, '');
    }
    updateReportsTab(s);
  }

  function renderMpDirectory(d) {
    if (!d || !d.seats) return;
    msg.hidden = true;
    body.hidden = false;
    var entries = Object.keys(d.seats).map(function (k) { return { key: k, seat: d.seats[k] }; });
    var parties = [];
    entries.forEach(function (e) {
      var pt = e.seat && e.seat.mp && e.seat.mp.party;
      if (pt && parties.indexOf(pt) === -1) parties.push(pt);
    });
    parties.sort();
    document.title = 'All ' + entries.length + ' ' + (d.state || '') + ' MPs — Parishkar';
    var h = '<h1 class="mp-name" style="margin:.15rem 0 .25rem;">All ' + entries.length + ' ' + esc(d.state || '') + ' MPs</h1>' +
      '<p class="mp-sub" style="margin:0 0 .5rem;">Compare Lok Sabha MPs by MPLADS spending, PRS attendance, declared assets, and pending cases.</p>' +
      '<div class="mp-dir-ctl">' +
        '<input type="search" id="mp-dir-q" placeholder="Search MP, constituency, or party…" aria-label="Search MPs">' +
        '<select id="mp-dir-party" aria-label="Filter by party"><option value="">All parties</option>' +
          parties.map(function (pt) { return '<option value="' + esc(pt) + '">' + esc(pt) + '</option>'; }).join('') +
        '</select>' +
        '<select id="mp-dir-sort" aria-label="Sort MPs">' +
          '<option value="seat">Sort: Seat (A–Z)</option>' +
          '<option value="mplads">Sort: Highest MPLADS %</option>' +
          '<option value="att">Sort: Highest attendance</option>' +
          '<option value="assets">Sort: Highest assets</option>' +
          '<option value="cases">Sort: Most cases</option>' +
        '</select>' +
      '</div>' +
      '<div class="mp-src" id="mp-dir-count" style="margin:0 0 .5rem;"></div>' +
      '<div class="mp-dir-grid" id="mp-dir-grid"></div>';
    body.innerHTML = h;

    function drawDir() {
      var qv = (document.getElementById('mp-dir-q').value || '').trim().toLowerCase();
      var pf = document.getElementById('mp-dir-party').value;
      var sf = document.getElementById('mp-dir-sort').value;
      var list = entries.filter(function (e) {
        var s = e.seat || {}, m = s.mp || {};
        if (pf && m.party !== pf) return false;
        if (!qv) return true;
        return ((s.name || '') + ' ' + (m.name || '') + ' ' + (m.party || '')).toLowerCase().indexOf(qv) !== -1;
      });
      list.sort(function (a, b) {
        var sa = a.seat || {}, sb = b.seat || {};
        if (sf === 'mplads') {
          var pa = (sa.mplads && sa.mplads.allocated > 0 && sa.mplads.spent != null) ? sa.mplads.spent / sa.mplads.allocated : -1;
          var pb = (sb.mplads && sb.mplads.allocated > 0 && sb.mplads.spent != null) ? sb.mplads.spent / sb.mplads.allocated : -1;
          return pb - pa;
        }
        if (sf === 'att') return ((sb.prs && sb.prs.attendance) || -1) - ((sa.prs && sa.prs.attendance) || -1);
        if (sf === 'assets') return ((sb.affidavit && sb.affidavit.assets) || -1) - ((sa.affidavit && sa.affidavit.assets) || -1);
        if (sf === 'cases') return ((sb.affidavit && sb.affidavit.cases) || 0) - ((sa.affidavit && sa.affidavit.cases) || 0);
        return String(sa.name || a.key).localeCompare(String(sb.name || b.key));
      });
      document.getElementById('mp-dir-count').textContent = 'Showing ' + list.length + ' of ' + entries.length + ' MPs';
      var grid = document.getElementById('mp-dir-grid');
      if (!list.length) {
        grid.innerHTML = '<div style="grid-column:1/-1;padding:1.4rem;border:1px dashed var(--pk-border,var(--line));border-radius:14px;text-align:center;color:var(--mute);">No MPs match your filters. <button type="button" class="mp-dir-btn" id="mp-dir-reset" style="margin-left:.5rem;">Reset</button></div>';
        var rb = document.getElementById('mp-dir-reset');
        if (rb) rb.onclick = function () {
          document.getElementById('mp-dir-q').value = '';
          document.getElementById('mp-dir-party').value = '';
          document.getElementById('mp-dir-sort').value = 'seat';
          drawDir();
        };
        return;
      }
      grid.innerHTML = list.map(function (e) {
        var s = e.seat || {}, m = s.mp || {}, mpL = s.mplads, p = s.prs, a = s.affidavit;
        var pUrl = !s.vacant && MP_PHOTOS[state + '/' + e.key];
        var av = pUrl
          ? '<img class="mp-dir-av" src="' + esc(pUrl) + '" alt="" loading="lazy" onerror="var d=document.createElement(\'div\');d.className=\'mp-dir-av\';d.textContent=\'' + esc(initials(m.name)) + '\';this.replaceWith(d);">'
          : '<div class="mp-dir-av">' + esc(initials(s.vacant ? '?' : m.name)) + '</div>';
        var chips = [];
        if (mpL && mpL.allocated > 0 && mpL.spent != null) chips.push('<span class="mp-dir-chip">Fund ' + Math.min(100, Math.round(mpL.spent / mpL.allocated * 100)) + '%</span>');
        if (p && p.attendance != null) chips.push('<span class="mp-dir-chip">Att ' + Math.round(p.attendance) + '%</span>');
        if (a && a.cases > 0) chips.push('<span class="mp-dir-chip is-warn">' + a.cases + (a.cases === 1 ? ' case' : ' cases') + '</span>');
        return '<a class="mp-dir-card" href="mp.html?state=' + encodeURIComponent(state) + '&seat=' + encodeURIComponent(e.key) + '">' + av +
          '<div><div class="mp-dir-n">' + esc(s.vacant ? 'Seat vacant' : (m.name || NR)) + '</div>' +
          '<div class="mp-dir-s">' + esc(s.name || e.key) + (m.party ? ' · <span class="' + partyClass(m.party) + '">' + esc(m.party) + '</span>' : '') + '</div>' +
          (chips.length ? '<div class="mp-dir-meta">' + chips.join('') + '</div>' : '') +
          '</div></a>';
      }).join('');
    }
    ['mp-dir-q', 'mp-dir-party', 'mp-dir-sort'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', drawDir);
    });
    drawDir();
  }

  function renderMpCompare(d, keyA, keyB) {
    if (!d || !d.seats) return;
    msg.hidden = true;
    body.hidden = false;
    var keys = Object.keys(d.seats).sort(function (a, b) {
      return String((d.seats[a] && d.seats[a].name) || a).localeCompare(String((d.seats[b] && d.seats[b].name) || b));
    });
    if (!d.seats[keyA]) keyA = keys[0];
    if (!d.seats[keyB]) keyB = keys[1] || keys[0];
    var opts = function (sel) {
      return keys.map(function (k) {
        var s = d.seats[k] || {}, m = s.mp || {};
        return '<option value="' + esc(k) + '"' + (k === sel ? ' selected' : '') + '>' + esc(s.name || k) + ' — ' + esc(s.vacant ? 'Vacant' : (m.name || '')) + '</option>';
      }).join('');
    };
    body.innerHTML = '<h1 class="mp-name" style="margin:.15rem 0 .25rem;">Compare ' + esc(d.state || '') + ' MPs</h1>' +
      '<p class="mp-sub" style="margin:0 0 .5rem;">Side-by-side record from MPLADS, PRS Legislative Research, and MyNeta sworn affidavits.</p>' +
      '<div class="mp-cmp-ctl">' +
        '<select id="mp-cmp-a" aria-label="First MP">' + opts(keyA) + '</select>' +
        '<span style="color:var(--mute);font-weight:700;font-size:.82rem;">VS</span>' +
        '<select id="mp-cmp-b" aria-label="Second MP">' + opts(keyB) + '</select>' +
        '<button type="button" class="mp-dir-btn" id="mp-cmp-back">Back to profile</button>' +
      '</div>' +
      '<div class="mp-box" id="mp-cmp-wrap"></div>';

    function drawCmp() {
      var aKey = document.getElementById('mp-cmp-a').value;
      var bKey = document.getElementById('mp-cmp-b').value;
      var sa = d.seats[aKey] || {}, sb = d.seats[bKey] || {};
      var ma = sa.mp || {}, mb = sb.mp || {};
      var fa = sa.mplads, fb = sb.mplads, pa = sa.prs, pb = sb.prs, aa = sa.affidavit, ab = sb.affidavit;
      var pctA = (fa && fa.allocated > 0 && fa.spent != null) ? Math.round(fa.spent / fa.allocated * 100) : null;
      var pctB = (fb && fb.allocated > 0 && fb.spent != null) ? Math.round(fb.spent / fb.allocated * 100) : null;
      var cmpRow = function (label, va, vb, rawA, rawB, higherBetter, warnPos) {
        var cA = '', cB = '';
        if (warnPos) {
          if (rawA > 0) cA = ' class="is-warn"';
          if (rawB > 0) cB = ' class="is-warn"';
        } else if (rawA != null && rawB != null && rawA !== rawB) {
          if (higherBetter ? rawA > rawB : rawA < rawB) cA = ' class="is-win"';
          else cB = ' class="is-win"';
        }
        return '<tr><td>' + esc(label) + '</td><td' + cA + '>' + va + '</td><td' + cB + '>' + vb + '</td></tr>';
      };
      var rows = [
        cmpRow('Party', esc(ma.party || NR), esc(mb.party || NR), null, null, true, false),
        cmpRow('MPLADS allocated', fa ? inr(fa.allocated) : NR, fb ? inr(fb.allocated) : NR, null, null, true, false),
        cmpRow('MPLADS spent %', pctA != null ? pctA + '%' : NR, pctB != null ? pctB + '%' : NR, pctA, pctB, true, false),
        cmpRow('Works completed', fa && fa.worksCompleted != null ? fa.worksCompleted : NR, fb && fb.worksCompleted != null ? fb.worksCompleted : NR, fa && fa.worksCompleted, fb && fb.worksCompleted, true, false),
        cmpRow('LS attendance', pa && pa.attendance != null ? Math.round(pa.attendance) + '%' : NR, pb && pb.attendance != null ? Math.round(pb.attendance) + '%' : NR, pa && pa.attendance, pb && pb.attendance, true, false),
        cmpRow('Debates', pa ? num(pa.debates) : NR, pb ? num(pb.debates) : NR, pa && pa.debates, pb && pb.debates, true, false),
        cmpRow('Questions', pa ? num(pa.questions) : NR, pb ? num(pb.questions) : NR, pa && pa.questions, pb && pb.questions, true, false),
        cmpRow('Private bills', pa ? num(pa.bills) : NR, pb ? num(pb.bills) : NR, pa && pa.bills, pb && pb.bills, true, false),
        cmpRow('Declared assets', aa ? inr(aa.assets) : NR, ab ? inr(ab.assets) : NR, null, null, true, false),
        cmpRow('Liabilities', aa ? inr(aa.liab) : NR, ab ? inr(ab.liab) : NR, null, null, false, false),
        cmpRow('Pending cases', aa ? num(aa.cases) : NR, ab ? num(ab.cases) : NR, aa && aa.cases, ab && ab.cases, false, true)
      ].join('');
      document.getElementById('mp-cmp-wrap').innerHTML =
        '<table class="mp-cmp-tbl"><thead><tr><th>Metric</th><th>' + esc(sa.name || aKey) + '<br><span style="font-weight:500;color:var(--mute);">' + esc(sa.vacant ? 'Vacant' : (ma.name || '')) + '</span></th>' +
        '<th>' + esc(sb.name || bKey) + '<br><span style="font-weight:500;color:var(--mute);">' + esc(sb.vacant ? 'Vacant' : (mb.name || '')) + '</span></th></tr></thead><tbody>' + rows + '</tbody></table>';
    }
    document.getElementById('mp-cmp-a').onchange = drawCmp;
    document.getElementById('mp-cmp-b').onchange = drawCmp;
    document.getElementById('mp-cmp-back').onclick = function () {
      render(d, d.seats[activeSeatKey]);
    };
    drawCmp();
  }
})();
