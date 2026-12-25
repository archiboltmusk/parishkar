/* Parishkar All-India dynamic City & Ward Hub (city.html?id=<town_id>)
   Backed by places/in/towns.json (3,289 towns/cities) and places/in/wards/<id>.geojson. */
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

  function renderWardDetail(id, town, geo, meta) {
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
    if (printBtn) {
      printBtn.hidden = false;
      printBtn.addEventListener('click', () => window.print());
    }
    document.title = `${town.name} — Ward Hub — Parishkar`;
    if (title) title.textContent = town.name;
    if (sub) sub.textContent = `${town.district ? `District: ${town.district} · ` : ''}${geo.features.length} ward polygons loaded from All-India open boundaries.`;
    if (rawLink) rawLink.href = `places/in/wards/${encodeURIComponent(id)}.geojson`;
    if (srcEl) {
      srcEl.textContent = meta?.attribution || meta?.source || 'Source: places/in/towns.json & places/in/wards/';
    }

    const bbox = Array.isArray(town.bbox) && town.bbox.length === 4 ? town.bbox : null;
    if (stats) {
      stats.innerHTML = [
        `<div class="ch-stat"><div class="ch-stat-label">Wards</div><div class="ch-stat-val">${esc(geo.features.length)}</div></div>`,
        `<div class="ch-stat"><div class="ch-stat-label">District</div><div class="ch-stat-val">${esc(town.district || '—')}</div></div>`,
        `<div class="ch-stat"><div class="ch-stat-label">ULB Code</div><div class="ch-stat-val">${esc(id)}</div></div>`,
        `<div class="ch-stat"><div class="ch-stat-label">Center</div><div class="ch-stat-val">${bbox ? `${((bbox[1] + bbox[3]) / 2).toFixed(3)}, ${((bbox[0] + bbox[2]) / 2).toFixed(3)}` : '—'}</div></div>`,
      ].join('');
    }

    const sorted = geo.features.slice().sort((a, b) => Number(a.properties?.ward || 0) - Number(b.properties?.ward || 0));
    let activeWard = null;
    let map = null;

    function selectWard(f, zoom) {
      activeWard = f;
      const p = f.properties || {};
      const wNo = p.ward != null ? String(p.ward) : '';
      const wName = p.name || '';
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
    const geo = await getJson(`places/in/wards/${encodeURIComponent(id)}.geojson`);
    if (!geo || !Array.isArray(geo.features)) {
      const sub = document.getElementById('ch-sub');
      if (sub) sub.textContent = `Ward boundary file missing for ${town.name} (${id}).`;
      return;
    }
    renderWardDetail(id, town, geo, meta);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
