/* Namma Kasa — Bengaluru Civic Hub client logic */
(function () {
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];
    });
  };
  var fmtCr = function (rs) {
    if (rs == null || isNaN(rs)) return '—';
    return '₹' + (rs / 1e7).toFixed(2) + ' Cr';
  };
  var fmtLk = function (rs) {
    if (rs == null || isNaN(rs)) return '—';
    if (Math.abs(rs) >= 1e7) return '₹' + (rs / 1e7).toFixed(2) + ' Cr';
    if (Math.abs(rs) >= 1e5) return '₹' + (rs / 1e5).toFixed(1) + ' L';
    return '₹' + Math.round(rs).toLocaleString('en-IN');
  };
  var partyKey = function (p) {
    var s = String(p || '').toUpperCase();
    if (s.indexOf('BJP') !== -1) return 'BJP';
    if (s.indexOf('INC') !== -1) return 'INC';
    if (s.indexOf('JD') !== -1) return 'JD';
    return 'IND';
  };
  var partyColor = function (p) {
    var k = partyKey(p);
    if (k === 'BJP') return '#ea580c';
    if (k === 'INC') return '#2563eb';
    if (k === 'JD') return '#16a34a';
    return '#7c3aed';
  };
  var pcSlug = function (name) {
    return String(name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  };
  var seatKeys = ['bangalore-central', 'bangalore-north', 'bangalore-south', 'bangalore-rural'];
  var seatShort = {
    'bangalore-central': 'Central',
    'bangalore-north': 'North',
    'bangalore-south': 'South',
    'bangalore-rural': 'Rural'
  };

  function geomBounds(geom) {
    var minX = 180, minY = 90, maxX = -180, maxY = -90;
    function walk(c) {
      if (typeof c[0] === 'number') {
        if (c[0] < minX) minX = c[0];
        if (c[0] > maxX) maxX = c[0];
        if (c[1] < minY) minY = c[1];
        if (c[1] > maxY) maxY = c[1];
      } else {
        for (var i = 0; i < c.length; i++) walk(c[i]);
      }
    }
    if (geom && geom.coordinates) walk(geom.coordinates);
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  var mapInstance = null;
  var acFeatures = [];
  var acByNum = {};
  var acPcFilter = '', acQ = '';

  function openAcPopup(feat, lngLat) {
    if (!mapInstance || !window.maplibregl) return;
    var p = feat.properties || {};
    var mpHref = 'mp.html?state=karnataka&seat=' + encodeURIComponent(pcSlug(p.pc));
    new window.maplibregl.Popup({ maxWidth: '290px' })
      .setLngLat(lngLat)
      .setHTML(
        '<div style="font-family:JetBrains Mono,monospace;font-size:10px;color:#6b7280;text-transform:uppercase;">AC ' + esc(p.ac) + ' · ' + esc(p.pc || '') + '</div>' +
        '<div style="font-weight:800;font-size:14.5px;margin:2px 0 5px;">' + esc(p.name) + '</div>' +
        '<div><strong>MLA:</strong> ' + esc(p.mla || '—') + ' (' + esc(p.mla_party || '—') + ')</div>' +
        '<div><strong>MP:</strong> ' + esc(p.mp || '—') + ' (' + esc(p.mp_party || '—') + ')</div>' +
        '<div style="margin-top:7px;display:flex;gap:10px;">' +
          '<a href="' + esc(mpHref) + '">MP scorecard →</a>' +
          '<a href="rti-letter.html">Draft RTI →</a>' +
        '</div>'
      )
      .addTo(mapInstance);
  }

  function renderAcList() {
    var q = acQ.trim().toLowerCase();
    var rows = acFeatures.filter(function (f) {
      var p = f.properties || {};
      if (acPcFilter && p.pc !== acPcFilter) return false;
      if (!q) return true;
      return (p.ac + ' ' + p.name + ' ' + (p.mla || '') + ' ' + (p.mla_party || '') + ' ' + (p.pc || '')).toLowerCase().indexOf(q) !== -1;
    }).sort(function (a, b) {
      return Number(a.properties.ac || 0) - Number(b.properties.ac || 0);
    });
    document.getElementById('bl-ac-count').textContent = 'Showing ' + rows.length + ' of ' + acFeatures.length + ' seats';
    var grid = document.getElementById('bl-ac-grid');
    if (!rows.length) { grid.innerHTML = '<p class="bl-note">No Assembly constituencies match your filter.</p>'; return; }
    grid.innerHTML = rows.map(function (f) {
      var p = f.properties || {};
      var pk = partyColor(p.mla_party);
      return '<div class="bl-ac-card">' +
        '<small>AC ' + esc(p.ac) + ' · ' + esc(p.pc || '') + '</small>' +
        '<b>' + esc(p.name) + '</b>' +
        '<div class="mla">' + esc(p.mla || '—') + ' <span style="color:' + pk + ';font-weight:700;">(' + esc(p.mla_party || '—') + ')</span></div>' +
        '<button type="button" class="act" data-zoom-ac="' + esc(p.ac) + '">Show on map →</button>' +
      '</div>';
    }).join('');
    grid.querySelectorAll('[data-zoom-ac]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var acId = btn.getAttribute('data-zoom-ac');
        var feat = acByNum[acId];
        if (!feat || !mapInstance) return;
        var b = feat.properties._bounds;
        document.getElementById('sec-map').scrollIntoView({ behavior: 'smooth', block: 'start' });
        mapInstance.fitBounds([[b.minX, b.minY], [b.maxX, b.maxY]], { padding: 70, maxZoom: 12.2, duration: 700 });
        setTimeout(function () { openAcPopup(feat, [b.cx, b.cy]); }, 350);
      });
    });
  }

  function bootMap() {
    if (!window.maplibregl) { setTimeout(bootMap, 120); return; }
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    var map = new window.maplibregl.Map({
      container: 'bl-map',
      style: {
        version: 8,
        sources: {},
        layers: [{ id: 'bg', type: 'background', paint: { 'background-color': isDark ? '#0f172a' : '#eef2f6' } }]
      },
      center: [77.58, 12.96],
      zoom: 9.75,
      maxBounds: [[76.5, 12.0], [78.4, 13.8]]
    });
    mapInstance = map;
    map.addControl(new window.maplibregl.NavigationControl(), 'top-right');

    map.on('load', function () {
      fetch('places/in/karnataka.geojson').then(function (r) { return r.json(); }).then(function (g) {
        var cityFeats = [], distFeats = [];
        (g.features || []).forEach(function (f) {
          var p = f.properties || {};
          if (p.kind === 'district' && (p.district === 'Bengaluru Urban' || p.district === 'Bengaluru Rural')) {
            distFeats.push(f);
          } else if (p.kind === 'town' && String(p.name || '').toLowerCase().indexOf('bengaluru') !== -1) {
            cityFeats.push(f);
          } else if (p.kind === 'ac' && /bangalore/i.test(String(p.pc || ''))) {
            var b = geomBounds(f.geometry);
            var copy = Object.assign({}, f, {
              properties: Object.assign({}, p, {
                _color: partyColor(p.mla_party),
                _partyKey: partyKey(p.mla_party),
                _bounds: b
              })
            });
            acFeatures.push(copy);
            acByNum[String(p.ac)] = copy;
          }
        });

        document.getElementById('st-ac').textContent = String(acFeatures.length);
        renderAcList();

        map.addSource('bl-dist', { type: 'geojson', data: { type: 'FeatureCollection', features: distFeats } });
        map.addSource('bl-ac', { type: 'geojson', data: { type: 'FeatureCollection', features: acFeatures } });
        map.addSource('bl-city', { type: 'geojson', data: { type: 'FeatureCollection', features: cityFeats } });

        map.addLayer({
          id: 'bl-dist-line',
          type: 'line',
          source: 'bl-dist',
          layout: { visibility: 'none' },
          paint: { 'line-color': isDark ? '#94a3b8' : '#475569', 'line-width': 2.2, 'line-dasharray': [4, 3] }
        });
        map.addLayer({
          id: 'bl-ac-fill',
          type: 'fill',
          source: 'bl-ac',
          paint: { 'fill-color': ['get', '_color'], 'fill-opacity': 0.28 }
        });
        map.addLayer({
          id: 'bl-ac-line',
          type: 'line',
          source: 'bl-ac',
          paint: { 'line-color': ['get', '_color'], 'line-width': 1.6, 'line-opacity': 0.94 }
        });
        map.addLayer({
          id: 'bl-city-line',
          type: 'line',
          source: 'bl-city',
          paint: { 'line-color': isDark ? '#f8fafc' : '#111827', 'line-width': 2.6 }
        });

        map.on('mouseenter', 'bl-ac-fill', function () { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'bl-ac-fill', function () { map.getCanvas().style.cursor = ''; });
        map.on('click', 'bl-ac-fill', function (e) {
          var f = e.features && e.features[0];
          if (f) openAcPopup(f, e.lngLat);
        });

        document.querySelectorAll('[data-layer]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var on = btn.getAttribute('aria-pressed') !== 'true';
            btn.setAttribute('aria-pressed', String(on));
            var vis = on ? 'visible' : 'none';
            var k = btn.getAttribute('data-layer');
            if (k === 'ac') {
              map.setLayoutProperty('bl-ac-fill', 'visibility', vis);
              map.setLayoutProperty('bl-ac-line', 'visibility', vis);
            } else if (k === 'city') {
              map.setLayoutProperty('bl-city-line', 'visibility', vis);
            } else if (k === 'district') {
              map.setLayoutProperty('bl-dist-line', 'visibility', vis);
            }
          });
        });

        document.querySelectorAll('#bl-map-party [data-party]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var pk = btn.getAttribute('data-party');
            document.querySelectorAll('#bl-map-party [data-party]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
            var filter = pk ? ['==', ['get', '_partyKey'], pk] : null;
            map.setFilter('bl-ac-fill', filter);
            map.setFilter('bl-ac-line', filter);
          });
        });
      }).catch(function () {});
    });
  }
  bootMap();

  document.querySelectorAll('#bl-ac-pc [data-pc]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      acPcFilter = btn.getAttribute('data-pc');
      document.querySelectorAll('#bl-ac-pc [data-pc]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
      renderAcList();
    });
  });
  document.getElementById('bl-ac-q').addEventListener('input', function (e) {
    acQ = e.target.value || '';
    renderAcList();
  });

  // Load 4 Bengaluru Lok Sabha MP scorecards + 521 MPLADS works
  var allWorks = [], worksStatus = 'all', worksSeat = '', worksQ = '', worksLimit = 30;
  function renderWorks() {
    var q = worksQ.trim().toLowerCase();
    var rows = allWorks.filter(function (w) {
      if (worksStatus !== 'all' && w.status !== worksStatus) return false;
      if (worksSeat && w.seat !== worksSeat) return false;
      if (!q) return true;
      return (w.w + ' ' + w.at + ' ' + w.seatName + ' ' + w.mpName).toLowerCase().indexOf(q) !== -1;
    });
    document.getElementById('bl-works-count').textContent = 'Showing ' + Math.min(worksLimit, rows.length) + ' of ' + rows.length + ' works';
    var list = document.getElementById('bl-works-list');
    var moreBtn = document.getElementById('bl-works-more');
    if (!rows.length) {
      list.innerHTML = '<p class="bl-note">No MPLADS works match your filter.</p>';
      moreBtn.hidden = true;
      return;
    }
    list.innerHTML = rows.slice(0, worksLimit).map(function (w) {
      var stClass = w.status === 'completed' ? 'done' : 'rec';
      var stLabel = w.status === 'completed' ? 'Completed' : 'Recommended';
      return '<div class="bl-work">' +
        '<div>' +
          '<div class="bl-work-desc">' + esc(w.w) + '</div>' +
          '<div class="bl-work-meta">' + esc(seatShort[w.seat] || w.seatName) + ' · ' + esc(w.mpName) + (w.at ? ' · ' + esc(w.at) : '') + (w.on ? ' · ' + esc(w.on) : '') + '</div>' +
        '</div>' +
        '<div class="bl-work-amt">' + esc(fmtLk(w.rs)) + '<span class="st ' + stClass + '">' + stLabel + '</span></div>' +
      '</div>';
    }).join('');
    moreBtn.hidden = rows.length <= worksLimit;
    moreBtn.textContent = 'Show ' + Math.min(30, rows.length - worksLimit) + ' more works';
  }

  fetch('places/mp/karnataka.json').then(function (r) { return r.json(); }).then(function (d) {
    if (d.checked) document.getElementById('bl-mp-checked').textContent = 'Data snapshot: ' + d.checked;
    var totalAlloc = 0, totalSpent = 0, totalDone = 0, totalRec = 0;

    var cards = seatKeys.map(function (k) {
      var s = d.seats && d.seats[k];
      if (!s) return '';
      var mp = s.mp || {}, m = s.mplads || {}, p = s.prs || {}, a = s.affidavit || {};
      var alloc = Number(m.allocated || 0);
      var spent = Number(m.spent || 0);
      totalAlloc += alloc; totalSpent += spent;
      var pct = alloc > 0 ? Math.min(100, Math.round(spent / alloc * 100)) : 0;

      var wObj = s.works || {};
      var doneList = Array.isArray(wObj.completed) ? wObj.completed : [];
      var recList = Array.isArray(wObj.recommended) ? wObj.recommended : [];
      totalDone += doneList.length; totalRec += recList.length;
      doneList.forEach(function (item) {
        allWorks.push({ seat: k, seatName: s.name, mpName: mp.name || '', status: 'completed', w: item.w || '', rs: item.rs, on: item.on || '', at: item.at || '' });
      });
      recList.forEach(function (item) {
        allWorks.push({ seat: k, seatName: s.name, mpName: mp.name || '', status: 'recommended', w: item.w || '', rs: item.rs, on: item.on || '', at: item.at || '' });
      });

      var nat = (p.avg && p.avg.national) || {};
      var growth = (a.assets && a.prevAssets > 0) ? Math.round((a.assets - a.prevAssets) / a.prevAssets * 100) : null;
      var casesBadge = a.cases > 0
        ? '<span class="bl-tag-warn">' + a.cases + ' case' + (a.cases === 1 ? '' : 's') + (a.serious ? ' · serious' : '') + '</span>'
        : '<span class="bl-tag-ok">0 cases</span>';

      return '<article class="bl-mp-card">' +
        '<div class="bl-mp-head">' +
          '<div><div class="bl-mp-name">' + esc(mp.name || '—') + '</div><div class="bl-mp-sub">' + esc(s.name) + '</div></div>' +
          '<span class="bl-party" style="background:' + partyColor(mp.party) + ';">' + esc(mp.party || '—') + '</span>' +
        '</div>' +
        '<div class="bl-bar-wrap">' +
          '<div class="bl-bar-lbl"><span>MPLADS spent</span><b>' + esc(fmtCr(spent)) + ' / ' + esc(fmtCr(alloc)) + ' (' + pct + '%)</b></div>' +
          '<div class="bl-bar"><i style="width:' + pct + '%;"></i></div>' +
          '<div class="bl-bar-lbl" style="margin-top:4px;margin-bottom:0;"><span>Works logged</span><b>' + doneList.length + ' done · ' + recList.length + ' rec</b></div>' +
        '</div>' +
        '<div class="bl-mp-metrics">' +
          '<div class="bl-metric"><b>' + (p.attendance != null ? Math.round(p.attendance) + '%' : '—') + '</b><span>Attendance</span><small>' + (nat.attendance != null ? 'Nat ' + Math.round(nat.attendance) + '%' : 'Not on PRS') + '</small></div>' +
          '<div class="bl-metric"><b>' + (p.debates != null ? Math.round(p.debates) : '—') + '</b><span>Debates</span><small>' + (nat.debates != null ? 'Nat ' + nat.debates : 'Minister / N/A') + '</small></div>' +
          '<div class="bl-metric"><b>' + (p.questions != null ? Math.round(p.questions) : '—') + '</b><span>Questions</span><small>' + (nat.questions != null ? 'Nat ' + Math.round(nat.questions) : 'Minister / N/A') + '</small></div>' +
        '</div>' +
        '<div class="bl-aff">' +
          '<strong>2024 Affidavit:</strong> <b>' + esc(fmtCr(a.assets)) + '</b> assets' +
          (growth != null ? ' (' + (growth >= 0 ? '+' : '') + growth + '% vs 2019)' : '') +
          ' · ' + esc(a.edu || '—') + casesBadge +
        '</div>' +
        '<div class="bl-mp-links">' +
          '<a href="mp.html?state=karnataka&amp;seat=' + encodeURIComponent(k) + '">Full scorecard →</a>' +
          (p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">PRS ↗</a>' : '') +
          (a.url ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">MyNeta ↗</a>' : '') +
        '</div>' +
      '</article>';
    }).join('');

    document.getElementById('bl-mps').innerHTML = cards;
    document.getElementById('st-alloc').textContent = fmtCr(totalAlloc);
    document.getElementById('st-spent').textContent = (totalAlloc > 0 ? Math.round(totalSpent / totalAlloc * 100) + '%' : '—');
    document.getElementById('st-works').textContent = (totalDone + totalRec) + ' (' + totalDone + ' done)';

    allWorks.sort(function (a, b) { return String(b.on || '').localeCompare(String(a.on || '')); });
    renderWorks();
  }).catch(function () {});

  document.querySelectorAll('#bl-works-status [data-st]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      worksStatus = btn.getAttribute('data-st'); worksLimit = 30;
      document.querySelectorAll('#bl-works-status [data-st]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
      renderWorks();
    });
  });
  document.querySelectorAll('#bl-works-seat [data-seat]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      worksSeat = btn.getAttribute('data-seat'); worksLimit = 30;
      document.querySelectorAll('#bl-works-seat [data-seat]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
      renderWorks();
    });
  });
  document.getElementById('bl-works-q').addEventListener('input', function (e) {
    worksQ = e.target.value || ''; worksLimit = 30;
    renderWorks();
  });
  document.getElementById('bl-works-more').addEventListener('click', function () {
    worksLimit += 30;
    renderWorks();
  });

  // Load GBA 2025 369-ward directory + CSV export
  var allWards = [], activeCorp = '', wardQ = '';
  function filteredWards() {
    var q = wardQ.trim().toLowerCase();
    return allWards.filter(function (w) {
      if (activeCorp && w[0] !== activeCorp) return false;
      if (!q) return true;
      return (w[0] + ' ' + w[1] + ' ' + w[2]).toLowerCase().indexOf(q) !== -1;
    });
  }
  function drawWards() {
    var rows = filteredWards();
    document.getElementById('bl-ward-count').textContent = 'Showing ' + rows.length + ' of ' + allWards.length + ' wards';
    var grid = document.getElementById('bl-ward-grid');
    if (!rows.length) { grid.innerHTML = '<p class="bl-note">No wards match your filter.</p>'; return; }
    grid.innerHTML = rows.map(function (w) {
      return '<div class="bl-ward-card"><small>' + esc(w[0]) + ' · Ward ' + esc(w[1]) + '</small><b>' + esc(w[2]) + '</b></div>';
    }).join('');
  }
  fetch('places/bengaluru_gba_2025.json').then(function (r) { return r.json(); }).then(function (d) {
    allWards = Array.isArray(d && d.wards) ? d.wards : [];
    drawWards();
  }).catch(function () {});
  document.querySelectorAll('#bl-corp-chips [data-corp]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeCorp = btn.getAttribute('data-corp');
      document.querySelectorAll('#bl-corp-chips [data-corp]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
      drawWards();
    });
  });
  document.getElementById('bl-ward-q').addEventListener('input', function (e) {
    wardQ = e.target.value || '';
    drawWards();
  });
  document.getElementById('bl-ward-csv').addEventListener('click', function () {
    var rows = filteredWards();
    var lines = ['corporation,ward_no,ward_name'].concat(rows.map(function (w) {
      return '"' + String(w[0]).replace(/"/g, '""') + '",' + w[1] + ',"' + String(w[2]).replace(/"/g, '""') + '"';
    }));
    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bengaluru_gba_2025_wards.csv';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
})();
