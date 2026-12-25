/* Parishkar All-India dynamic City & Ward Hub (city.html?id=<town_id>)
   Backed by places/in/towns.json (3,290 towns/cities) and places/in/wards/<id>.geojson. */
(function () {
  'use strict';

  const QUICK_METROS = [
    { id: '802794', label: 'Mumbai' },
    { id: '800441', label: 'Delhi (MCD)' },
    { id: '803339', label: 'Chennai' },
    { id: '802918', label: 'Hyderabad' },
    { id: '803162', label: 'Bengaluru' },
    { id: '802814', label: 'Pune' },
    { id: '802483', label: 'Ahmedabad' },
    { id: '800522', label: 'Jaipur' },
    { id: '800951', label: 'Lucknow' },
    { id: '802629', label: 'Surat' },
    { id: '803288', label: 'Kochi' },
    { id: '802273', label: 'Indore' },
    { id: '801579', label: 'Bhopal' },
    { id: '801373', label: 'Patna' },
    { id: '800286', label: 'Chandigarh' },
  ];

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  function geomBounds(geom) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const walk = (arr) => {
      if (!Array.isArray(arr)) return;
      if (typeof arr[0] === 'number' && typeof arr[1] === 'number') {
        if (arr[0] < minX) minX = arr[0];
        if (arr[0] > maxX) maxX = arr[0];
        if (arr[1] < minY) minY = arr[1];
        if (arr[1] > maxY) maxY = arr[1];
        return;
      }
      for (let i = 0; i < arr.length; i++) walk(arr[i]);
    };
    if (geom && geom.coordinates) walk(geom.coordinates);
    return isFinite(minX) ? [[minX, minY], [maxX, maxY]] : null;
  }

  function renderQuickPills(activeId) {
    const box = document.getElementById('ch-quick-pills');
    if (!box) return;
    box.innerHTML = QUICK_METROS.map((m) =>
      `<a class="ch-pill" href="city.html?id=${encodeURIComponent(m.id)}"${String(activeId) === m.id ? ' aria-current="page"' : ''}>${esc(m.label)}</a>`
    ).join('') +
      `<a class="ch-pill" href="kolkata.html">Kolkata (Full Hub)</a>` +
      `<a class="ch-pill" href="ward.html">Purulia (Full Hub)</a>`;
  }

  function wireCitySearch(townsMap) {
    const input = document.getElementById('ch-city-search');
    const results = document.getElementById('ch-search-results');
    const count = document.getElementById('ch-count');
    const entries = Object.entries(townsMap || {});
    if (count) count.textContent = `${entries.length.toLocaleString('en-IN')} cities`;
    if (!input || !results) return;

    function run() {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        results.hidden = true;
        results.innerHTML = '';
        return;
      }
      const matches = [];
      for (let i = 0; i < entries.length && matches.length < 40; i++) {
        const [id, info] = entries[i];
        const hay = `${id} ${info.name || ''} ${info.district || ''}`.toLowerCase();
        if (hay.includes(q)) matches.push([id, info]);
      }
      if (!matches.length) {
        results.innerHTML = `<div class="ch-result-card"><div class="ch-result-name">No city found for "${esc(input.value.trim())}"</div><div class="ch-result-meta">West Bengal towns (Kolkata, Purulia, Siliguri, Howrah) are in the WB hubs.</div></div>`;
        results.hidden = false;
        return;
      }
      results.innerHTML = matches.map(([id, info]) =>
        `<a class="ch-result-card" href="city.html?id=${encodeURIComponent(id)}">` +
        `<div class="ch-result-name">${esc(info.name || id)}</div>` +
        `<div class="ch-result-meta">${esc(info.district || '—')} · ${esc(info.wards || 0)} wards · ID ${esc(id)}</div>` +
        `</a>`
      ).join('');
      results.hidden = false;
    }

    let t = null;
    input.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(run, 80);
    });
  }

  function rtiHref(town, wardNo, wardName) {
    const p = new URLSearchParams();
    if (town.name) p.set('city', town.name);
    if (town.district) p.set('district', town.district);
    if (wardNo != null) p.set('ward', String(wardNo));
    if (wardName) p.set('area', wardName);
    return `rti-letter.html?${p.toString()}`;
  }

  function waitForMapLibre(attempt) {
    if (window.maplibregl && typeof window.maplibregl.Map === 'function') {
      return Promise.resolve(window.maplibregl);
    }
    if (attempt > 80) return Promise.resolve(null);
    return new Promise((resolve) => setTimeout(() => resolve(waitForMapLibre(attempt + 1)), 100));
  }

  const slugKey = (s) => String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const fmtMoney = (n) => {
    const v = Number(n);
    if (!isFinite(v) || v < 0) return '—';
    if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
    if (v >= 1e5) return `₹${(v / 1e5).toFixed(1)} L`;
    return `₹${Math.round(v).toLocaleString('en-IN')}`;
  };

  function pipRing(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }

  function pipGeom(x, y, geom) {
    if (!geom || !geom.coordinates) return false;
    if (geom.type === 'Polygon') {
      if (!pipRing(x, y, geom.coordinates[0])) return false;
      for (let h = 1; h < geom.coordinates.length; h++) {
        if (pipRing(x, y, geom.coordinates[h])) return false;
      }
      return true;
    }
    if (geom.type === 'MultiPolygon') {
      for (let p = 0; p < geom.coordinates.length; p++) {
        const poly = geom.coordinates[p];
        if (pipRing(x, y, poly[0])) {
          let inHole = false;
          for (let h = 1; h < poly.length; h++) {
            if (pipRing(x, y, poly[h])) { inHole = true; break; }
          }
          if (!inHole) return true;
        }
      }
    }
    return false;
  }

  function findAcByPoint(acFeatures, x, y) {
    for (let i = 0; i < acFeatures.length; i++) {
      const f = acFeatures[i];
      const b = f._bbox;
      if (b && (x < b[0][0] || x > b[1][0] || y < b[0][1] || y > b[1][1])) continue;
      if (pipGeom(x, y, f.geometry)) return f;
    }
    return null;
  }

  function findSeat(seats, name, acNo) {
    if (!seats || typeof seats !== 'object') return null;
    const rawKey = slugKey(name);
    if (rawKey && seats[rawKey]) return seats[rawKey];
    const entries = Object.values(seats);
    for (let i = 0; i < entries.length; i++) {
      const s = entries[i];
      if (!s) continue;
      if (acNo != null && s.ac != null && Number(s.ac) === Number(acNo)) return s;
      if (rawKey && slugKey(s.name) === rawKey) return s;
    }
    return null;
  }

  function renderReps(opts) {
    const el = document.getElementById('ch-reps');
    if (!el) return;
    const { acProps, mlaSeat, mpSeat, stateSlug, scopeLabel, multiAcCount } = opts;
    if (!acProps) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }

    const acName = acProps.name || 'Assembly Constituency';
    const acNum = acProps.ac != null ? `AC #${esc(acProps.ac)} · ` : '';
    const mlaName = (mlaSeat && mlaSeat.person) || acProps.mla || '—';
    const mlaParty = (mlaSeat && mlaSeat.party) || acProps.mla_party || '';
    const mlaAff = mlaSeat && mlaSeat.affidavit;
    const mlaPhoto = mlaSeat && mlaSeat.photo && mlaSeat.photo.url;

    const pcName = (mpSeat && mpSeat.name) || acProps.pc || (mlaSeat && mlaSeat.pcName) || 'Lok Sabha';
    const mpName = (mpSeat && mpSeat.mp && mpSeat.mp.name) || acProps.mp || (mlaSeat && mlaSeat.mp) || '—';
    const mpParty = (mpSeat && mpSeat.mp && mpSeat.mp.party) || acProps.mp_party || (mlaSeat && mlaSeat.mpParty) || '';
    const mplads = mpSeat && mpSeat.mplads;
    const prs = mpSeat && mpSeat.prs;
    const mpAff = mpSeat && mpSeat.affidavit;

    const spentPct = mplads && Number(mplads.allocated) > 0
      ? Math.min(100, Math.round((Number(mplads.spent || 0) / Number(mplads.allocated)) * 1000) / 10)
      : null;

    const mlaMeta = [];
    if (mlaAff) {
      if (mlaAff.edu) mlaMeta.push(esc(mlaAff.edu));
      if (mlaAff.assets != null) mlaMeta.push(`Assets ${esc(fmtMoney(mlaAff.assets))}`);
      if (mlaAff.liab != null) mlaMeta.push(`Liab ${esc(fmtMoney(mlaAff.liab))}`);
      if (mlaAff.cases != null) mlaMeta.push(`${esc(mlaAff.cases)} case${Number(mlaAff.cases) === 1 ? '' : 's'}`);
    }

    const mpMeta = [];
    if (mpAff) {
      if (mpAff.edu) mpMeta.push(esc(mpAff.edu));
      if (mpAff.assets != null) mpMeta.push(`Assets ${esc(fmtMoney(mpAff.assets))}`);
      if (mpAff.liab != null) mpMeta.push(`Liab ${esc(fmtMoney(mpAff.liab))}`);
      if (mpAff.cases != null) {
        mpMeta.push(`${esc(mpAff.cases)} case${Number(mpAff.cases) === 1 ? '' : 's'}${mpAff.serious ? ' (serious)' : ''}`);
      }
    }

    const mlaCard = [
      '<article class="ch-rep-card">',
      '  <div class="ch-rep-head">',
      '    <div>',
      `      <div class="ch-rep-role">MLA · ${acNum}${esc(acName)}</div>`,
      `      <div class="ch-rep-name">${esc(mlaName)}${mlaParty ? ` <span class="ch-party">${esc(mlaParty)}</span>` : ''}</div>`,
      '    </div>',
      mlaPhoto ? `    <img class="ch-rep-photo" src="${esc(mlaPhoto)}" alt="${esc(mlaName)}" loading="lazy">` : '',
      '  </div>',
      mlaMeta.length ? `  <div class="ch-rep-meta">${mlaMeta.join(' · ')}</div>` : '  <div class="ch-rep-meta">Loading affidavit details…</div>',
      '  <div class="ch-rep-links">',
      mlaAff && mlaAff.url ? `    <a class="ch-act-link" href="${esc(mlaAff.url)}" target="_blank" rel="noopener">MyNeta Affidavit</a>` : '',
      mlaSeat && mlaSeat.photo && mlaSeat.photo.page ? `    <a class="ch-act-link" href="${esc(mlaSeat.photo.page)}" target="_blank" rel="noopener">Official Assembly Profile</a>` : '',
      `    <a class="ch-act-link" href="mla.html?state=${encodeURIComponent(stateSlug || '')}">All MLAs</a>`,
      '  </div>',
      '</article>',
    ].join('');

    const mpladsHtml = mplads ? [
      '<div class="ch-mplads">',
      `  <div class="ch-mplads-row"><span>MPLADS Spent</span><strong>${esc(fmtMoney(mplads.spent))} / ${esc(fmtMoney(mplads.allocated))}${spentPct != null ? ` (${spentPct}%)` : ''}</strong></div>`,
      `  <div class="ch-bar"><span style="width:${spentPct != null ? spentPct : 0}%"></span></div>`,
      `  <div class="ch-mplads-sub">Recommended ${esc(fmtMoney(mplads.recommended))} · ${esc(mplads.worksCompleted ?? 0)} / ${esc(mplads.worksRecommended ?? 0)} works completed</div>`,
      '</div>',
    ].join('') : '';

    const prsHtml = prs ? [
      '<div class="ch-prs">',
      `  <div><span class="ch-prs-k">Attendance</span><span class="ch-prs-v">${esc(prs.attendance ?? '—')}%</span><span class="ch-prs-avg">Nat ${esc(prs.avg?.national?.attendance ?? '—')}% · State ${esc(prs.avg?.state?.attendance ?? '—')}%</span></div>`,
      `  <div><span class="ch-prs-k">Debates</span><span class="ch-prs-v">${esc(prs.debates ?? '—')}</span><span class="ch-prs-avg">Nat ${esc(prs.avg?.national?.debates ?? '—')} · State ${esc(prs.avg?.state?.debates ?? '—')}</span></div>`,
      `  <div><span class="ch-prs-k">Questions</span><span class="ch-prs-v">${esc(prs.questions ?? '—')}</span><span class="ch-prs-avg">Nat ${esc(prs.avg?.national?.questions ?? '—')} · State ${esc(prs.avg?.state?.questions ?? '—')}</span></div>`,
      '</div>',
    ].join('') : '';

    const mpCard = [
      '<article class="ch-rep-card">',
      '  <div class="ch-rep-head">',
      '    <div>',
      `      <div class="ch-rep-role">Lok Sabha MP · ${esc(pcName)} PC</div>`,
      `      <div class="ch-rep-name">${esc(mpName)}${mpParty ? ` <span class="ch-party">${esc(mpParty)}</span>` : ''}</div>`,
      '    </div>',
      '  </div>',
      mpladsHtml,
      prsHtml,
      mpMeta.length ? `  <div class="ch-rep-meta">${mpMeta.join(' · ')}</div>` : '',
      '  <div class="ch-rep-links">',
      prs && prs.url ? `    <a class="ch-act-link" href="${esc(prs.url)}" target="_blank" rel="noopener">PRS Track</a>` : '',
      mpAff && mpAff.url ? `    <a class="ch-act-link" href="${esc(mpAff.url)}" target="_blank" rel="noopener">MyNeta Affidavit</a>` : '',
      `    <a class="ch-act-link" href="mps.html?state=${encodeURIComponent(stateSlug || '')}">All MPs</a>`,
      '  </div>',
      '</article>',
    ].join('');

    const headNote = multiAcCount > 1
      ? ` · showing ${esc(scopeLabel)} (city spans ${esc(multiAcCount)} constituencies — click any ward to switch)`
      : ` · ${esc(scopeLabel)}`;

    el.innerHTML = [
      `<div class="ch-reps-kicker">Elected Representatives${headNote}</div>`,
      `<div class="ch-reps-grid">${mlaCard}${mpCard}</div>`,
    ].join('');
    el.hidden = false;

    el.querySelectorAll('.ch-rep-photo').forEach((img) => {
      img.addEventListener('error', () => { img.hidden = true; });
    });
  }

  function setFlowStep(step) {
    document.querySelectorAll('#ch-flow [data-step]').forEach((li) => {
      const n = Number(li.dataset.step);
      li.classList.toggle('is-active', n === step);
      li.classList.toggle('is-done', n < step);
    });
  }

  function renderWardDetail(id, town, geo, meta, stateSlug) {
    const detail = document.getElementById('ch-detail');
    const title = document.getElementById('ch-title');
    const sub = document.getElementById('ch-sub');
    const printBtn = document.getElementById('ch-print');
    const stats = document.getElementById('ch-stats');
    const rawLink = document.getElementById('ch-raw-link');
    const srcEl = document.getElementById('ch-source');
    const tbody = document.getElementById('ch-ward-tbody');
    const wardSearch = document.getElementById('ch-ward-search');
    const wardCard = document.getElementById('ch-ward-card');

    if (detail) detail.hidden = false;
    setFlowStep(2);
    if (printBtn) {
      printBtn.hidden = false;
      printBtn.addEventListener('click', () => window.print());
    }
    document.title = `${town.name} — Ward Hub — Parishkar`;
    if (title) title.textContent = town.name;
    if (sub) sub.textContent = `${town.district ? `District: ${town.district} · ` : ''}${geo.features.length} ward polygons loaded from All-India open boundaries.`;
    if (rawLink) rawLink.href = `places/in/wards/${encodeURIComponent(id)}.geojson`;
    const demBtn = document.getElementById('ch-demands');
    if (demBtn) { demBtn.href = `demands.html?city=${encodeURIComponent(town.name || '')}`; demBtn.hidden = false; }
    if (srcEl) {
      srcEl.textContent = meta?.attribution || meta?.source || 'Source: places/in/towns.json & places/in/wards/';
    }

    const bbox = Array.isArray(town.bbox) && town.bbox.length === 4 ? town.bbox : null;
    if (stats) {
      stats.innerHTML = [
        `<div class="ch-stat"><div class="ch-stat-label">Wards</div><div class="ch-stat-val">${esc(geo.features.length)}</div></div>`,
        `<div class="ch-stat"><div class="ch-stat-label">District</div><div class="ch-stat-val">${esc(town.district || '—')}</div></div>`,
        `<div class="ch-stat"><div class="ch-stat-label">City Code</div><div class="ch-stat-val">${esc(id)}</div></div>`,
        `<div class="ch-stat"><div class="ch-stat-label">Map Center</div><div class="ch-stat-val">${bbox ? `${((bbox[1] + bbox[3]) / 2).toFixed(3)}, ${((bbox[0] + bbox[2]) / 2).toFixed(3)}` : '—'}</div></div>`,
      ].join('');
    }

    const repState = { acFeatures: [], mlaSeats: null, mpSeats: null, multiAcCount: 0 };
    let lastRepPoint = bbox ? [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2] : null;
    let lastRepLabel = town.name;

    function updateRepsForPoint(pt, label) {
      if (!pt || !repState.acFeatures.length) return;
      lastRepPoint = pt;
      lastRepLabel = label;
      const acFeat = findAcByPoint(repState.acFeatures, pt[0], pt[1]);
      if (!acFeat) return;
      const p = acFeat.properties || {};
      const mlaSeat = findSeat(repState.mlaSeats, p.name, p.ac);
      const mpSeat = findSeat(repState.mpSeats, p.pc || (mlaSeat && mlaSeat.pcName), null);
      renderReps({
        acProps: p,
        mlaSeat,
        mpSeat,
        stateSlug,
        scopeLabel: label,
        multiAcCount: repState.multiAcCount,
      });
    }

    if (stateSlug && bbox) {
      getJson(`places/in/${encodeURIComponent(stateSlug)}.geojson`).then((stGeo) => {
        if (!stGeo || !Array.isArray(stGeo.features)) return;
        const acs = [];
        let overlapCount = 0;
        for (let i = 0; i < stGeo.features.length; i++) {
          const f = stGeo.features[i];
          if (!f || !f.properties || f.properties.kind !== 'ac') continue;
          const b = geomBounds(f.geometry);
          f._bbox = b;
          acs.push(f);
          if (b && !(b[1][0] < bbox[0] || b[0][0] > bbox[2] || b[1][1] < bbox[1] || b[0][1] > bbox[3])) {
            overlapCount++;
          }
        }
        repState.acFeatures = acs;
        repState.multiAcCount = overlapCount;
        updateRepsForPoint(lastRepPoint, lastRepLabel);

        Promise.all([
          getJson(`places/mla/${encodeURIComponent(stateSlug)}.json`),
          getJson(`places/mp/${encodeURIComponent(stateSlug)}.json`),
        ]).then(([mlaData, mpData]) => {
          if (mlaData && mlaData.seats) repState.mlaSeats = mlaData.seats;
          if (mpData && mpData.seats) repState.mpSeats = mpData.seats;
          updateRepsForPoint(lastRepPoint, lastRepLabel);
        });
      });
    }

    const sorted = geo.features.slice().sort((a, b) => Number(a.properties?.ward || 0) - Number(b.properties?.ward || 0));
    let activeWard = null;
    let map = null;

    function selectWard(f, zoom) {
      activeWard = f;
      const p = f.properties || {};
      const wNo = p.ward != null ? String(p.ward) : '';
      const wName = p.name || '';
      const wb = geomBounds(f.geometry);
      if (wb) {
        updateRepsForPoint([(wb[0][0] + wb[1][0]) / 2, (wb[0][1] + wb[1][1]) / 2], `Ward #${wNo}${wName ? ` ${wName}` : ''}`);
      }
      setFlowStep(3);
      if (wardCard) {
        wardCard.hidden = false;
        wardCard.innerHTML = [
          '<div>',
          `  <div class="ch-ward-title">Ward ${esc(wNo)}${wName ? ` — ${esc(wName)}` : ''}</div>`,
          `  <div class="ch-ward-sub">${esc(town.name)}${town.district ? ` · ${esc(town.district)}` : ''}</div>`,
          '</div>',
          '<div class="ch-ward-actions">',
          `  <a class="kl-btn" href="kasa.html#report">Report Here</a>`,
          `  <a class="kl-btn" href="${esc(rtiHref(town, wNo, wName))}">Draft RTI</a>`,
          '</div>',
        ].join('');
      }
      if (tbody) {
        tbody.querySelectorAll('tr').forEach((tr) => {
          tr.classList.toggle('is-active', tr.dataset.ward === wNo);
        });
      }
      if (map && map.getSource('ch-sel')) {
        map.getSource('ch-sel').setData({ type: 'FeatureCollection', features: [f] });
        if (zoom) {
          const b = geomBounds(f.geometry);
          if (b) map.fitBounds(b, { padding: 48, maxZoom: 15 });
        }
      }
    }

    function renderRows(filter) {
      if (!tbody) return;
      const q = (filter || '').trim().toLowerCase();
      const rows = sorted.filter((f) => {
        if (!q) return true;
        const p = f.properties || {};
        return `${p.ward || ''} ${p.name || ''}`.toLowerCase().includes(q);
      });
      tbody.innerHTML = rows.map((f, idx) => {
        const p = f.properties || {};
        const wNo = p.ward != null ? String(p.ward) : String(idx + 1);
        const wName = p.name || `Ward ${wNo}`;
        const activeCls = activeWard && String(activeWard.properties?.ward) === wNo ? ' class="is-active"' : '';
        return `<tr data-ward="${esc(wNo)}" data-idx="${idx}"${activeCls}>` +
          `<td><button type="button" class="ch-link-btn" data-select="${esc(wNo)}">#${esc(wNo)}</button></td>` +
          `<td>${esc(wName)}</td>` +
          `<td><a class="ch-act-link" href="${esc(rtiHref(town, wNo, p.name || ''))}">RTI</a><a class="ch-act-link" href="kasa.html#report">Report</a></td>` +
          `</tr>`;
      }).join('');

      tbody.querySelectorAll('[data-select]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = sorted.find((f) => String(f.properties?.ward) === btn.dataset.select);
          if (target) selectWard(target, true);
        });
      });
    }

    renderRows('');
    if (wardSearch) {
      let wt = null;
      wardSearch.addEventListener('input', () => {
        clearTimeout(wt);
        wt = setTimeout(() => renderRows(wardSearch.value), 80);
      });
    }

    waitForMapLibre(0).then((ml) => {
      if (!ml) return;
      const mapEl = document.getElementById('ch-map');
      if (!mapEl) return;
      const initCenter = bbox ? [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2] : [78.96, 22.59];
      map = new ml.Map({
        container: mapEl,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '&copy; OpenStreetMap contributors',
            },
          },
          layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
        },
        center: initCenter,
        zoom: 11,
      });
      map.addControl(new ml.NavigationControl(), 'top-right');
      map.on('load', () => {
        map.addSource('ch-wards', { type: 'geojson', data: geo });
        map.addSource('ch-sel', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({
          id: 'ch-wards-fill',
          type: 'fill',
          source: 'ch-wards',
          paint: { 'fill-color': '#dc2626', 'fill-opacity': 0.14 },
        });
        map.addLayer({
          id: 'ch-wards-line',
          type: 'line',
          source: 'ch-wards',
          paint: { 'line-color': '#dc2626', 'line-width': 1.2, 'line-opacity': 0.72 },
        });
        map.addLayer({
          id: 'ch-sel-fill',
          type: 'fill',
          source: 'ch-sel',
          paint: { 'fill-color': '#0f766e', 'fill-opacity': 0.34 },
        });
        const lblPts = geo.features.map((f) => {
          const b = geomBounds(f.geometry);
          if (!b || f.properties?.ward == null) return null;
          return {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2] },
            properties: { lbl: '#' + String(f.properties.ward) },
          };
        }).filter(Boolean);
        map.addSource('ch-ward-labels', { type: 'geojson', data: { type: 'FeatureCollection', features: lblPts } });
        map.addLayer({
          id: 'ch-ward-labels-txt',
          type: 'symbol',
          source: 'ch-ward-labels',
          minzoom: 11.5,
          layout: { 'text-field': ['get', 'lbl'], 'text-size': 11, 'text-allow-overlap': false },
          paint: { 'text-color': '#7f1d1d', 'text-halo-color': '#ffffff', 'text-halo-width': 1.2 },
        });
        map.addLayer({
          id: 'ch-sel-line',
          type: 'line',
          source: 'ch-sel',
          paint: { 'line-color': '#0f766e', 'line-width': 2.6 },
        });
        if (bbox) {
          map.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { padding: 24, maxZoom: 13 });
        }
        map.on('click', 'ch-wards-fill', (e) => {
          const f = e.features && e.features[0];
          if (f) selectWard(f, false);
        });
        map.on('mouseenter', 'ch-wards-fill', () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'ch-wards-fill', () => { map.getCanvas().style.cursor = ''; });
      });
    });
  }

  async function init() {
    const params = new URLSearchParams(window.location.search);
    const id = (params.get('id') || '').trim();
    renderQuickPills(id);

    const meta = await getJson('places/in/towns.json');
    const towns = (meta && meta.towns) || {};
    wireCitySearch(towns);

    if (!id) return;
    const town = towns[id];
    if (!town) {
      const sub = document.getElementById('ch-sub');
      if (sub) sub.textContent = `City ID "${id}" not found in All-India towns index. Pick or search another city below.`;
      return;
    }
    const [geo, townStateMap] = await Promise.all([
      getJson(`places/in/wards/${encodeURIComponent(id)}.geojson`),
      getJson('places/in/town_state.json'),
    ]);
    if (!geo || !Array.isArray(geo.features)) {
      const sub = document.getElementById('ch-sub');
      if (sub) sub.textContent = `Ward boundary file missing for ${town.name} (${id}).`;
      return;
    }
    const stateSlug = townStateMap && townStateMap[id] ? townStateMap[id] : null;
    renderWardDetail(id, town, geo, meta, stateSlug);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
