/* Parishkar Civic Stack: top-to-ground map inspector, layer toggle chips, live breadcrumb bar
   and clickable Lok Sabha MP + MPLADS cards. Zero dependencies, lazy-loads only on idle/interaction
   with bbox-accelerated point-in-polygon lookups. */
(function () {
  'use strict';

  const DATA = {
    leaders: null,
    mplads: null,
    openaq: null,
    districts: null,
    blocks: null,
    parliament: null,
    assembly: null,
  };
  let basePromise = null;
  let detailPromise = null;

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
    if (!isFinite(minX)) return null;
    return [minX, minY, maxX, maxY];
  }

  function indexBboxes(fc) {
    if (!fc || !Array.isArray(fc.features)) return fc;
    for (let i = 0; i < fc.features.length; i++) {
      const f = fc.features[i];
      if (!f._bbox) f._bbox = geomBounds(f.geometry);
    }
    return fc;
  }

  // Lightweight set for the idle breadcrumb bar (~1.0 MB cached by sw/browser).
  function loadBaseData() {
    if (basePromise) return basePromise;
    basePromise = Promise.all([
      getJson('places/wb_districts.geojson'),
      getJson('places/wb_blocks.geojson'),
      getJson('places/wb_parliament.geojson'),
    ]).then(([districts, blocks, parliament]) => {
      DATA.districts = indexBboxes(districts);
      DATA.blocks = indexBboxes(blocks);
      DATA.parliament = indexBboxes(parliament);
      return DATA;
    });
    return basePromise;
  }

  // Heavy details (including 837 KB assembly GeoJSON) load ONLY on click or AC chip toggle.
  function loadDetailData() {
    if (detailPromise) return detailPromise;
    detailPromise = Promise.all([
      getJson('places/wb_leaders.json'),
      getJson('places/wb_mplads.json'),
      getJson('places/air/openaq.json'),
      getJson('places/wb_assembly.geojson'),
    ]).then(([leaders, mplads, openaq, assembly]) => {
      DATA.leaders = leaders;
      DATA.mplads = mplads;
      DATA.openaq = openaq;
      DATA.assembly = indexBboxes(assembly);
      return DATA;
    });
    return detailPromise;
  }

  function loadAllData() {
    return Promise.all([loadBaseData(), loadDetailData()]).then(() => DATA);
  }

  function pointInRing(lng, lat, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const intersect = ((yi > lat) !== (yj > lat)) &&
        (lng < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function pointInPolygonCoords(lng, lat, coords) {
    if (!coords || !coords.length || !pointInRing(lng, lat, coords[0])) return false;
    for (let i = 1; i < coords.length; i++) {
      if (pointInRing(lng, lat, coords[i])) return false;
    }
    return true;
  }

  function pointInGeom(lng, lat, geom) {
    if (!geom) return false;
    if (geom.type === 'Polygon') return pointInPolygonCoords(lng, lat, geom.coordinates);
    if (geom.type === 'MultiPolygon') {
      for (let i = 0; i < geom.coordinates.length; i++) {
        if (pointInPolygonCoords(lng, lat, geom.coordinates[i])) return true;
      }
    }
    return false;
  }

  function findFeature(fc, lng, lat) {
    if (!fc || !Array.isArray(fc.features)) return null;
    for (let i = 0; i < fc.features.length; i++) {
      const f = fc.features[i];
      const b = f._bbox;
      if (b && (lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3])) continue;
      if (pointInGeom(lng, lat, f.geometry)) return f;
    }
    return null;
  }

  function fmtInrCrore(v) {
    const n = Number(v);
    if (!isFinite(n) || n <= 0) return '—';
    const cr = n / 1e7;
    if (cr >= 1) return `₹${cr.toFixed(2)} Cr`;
    const lk = n / 1e5;
    return `₹${lk.toFixed(1)} L`;
  }

  function findDistrictAq(slug) {
    const list = DATA.openaq && Array.isArray(DATA.openaq.districts) ? DATA.openaq.districts : [];
    return list.find((d) => d.slug === slug) || null;
  }

  function ensureAcLayer(map) {
    if (map.getSource('cs-ac') || !DATA.assembly) return;
    map.addSource('cs-ac', { type: 'geojson', data: DATA.assembly });
    map.addLayer({
      id: 'cs-ac-line',
      type: 'line',
      source: 'cs-ac',
      layout: { visibility: 'none' },
      paint: { 'line-color': '#7c3aed', 'line-width': 1.1, 'line-opacity': 0.72, 'line-dasharray': [2, 2] },
    });
  }

  function ensureHighlightLayer(map) {
    if (map.getSource('cs-pc-highlight')) return;
    map.addSource('cs-pc-highlight', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({
      id: 'cs-pc-highlight-fill',
      type: 'fill',
      source: 'cs-pc-highlight',
      paint: { 'fill-color': '#0f766e', 'fill-opacity': 0.14 },
    });
    map.addLayer({
      id: 'cs-pc-highlight-line',
      type: 'line',
      source: 'cs-pc-highlight',
      paint: { 'line-color': '#0f766e', 'line-width': 2.6, 'line-opacity': 0.9 },
    });
  }

  function highlightFeature(map, feature) {
    ensureHighlightLayer(map);
    const src = map.getSource('cs-pc-highlight');
    if (!src) return;
    src.setData({ type: 'FeatureCollection', features: feature ? [feature] : [] });
  }

  function setLayerVisible(map, ids, on, wideZoom) {
    ids.forEach((id) => {
      if (!map.getLayer(id)) return;
      map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
      if (on && wideZoom) {
        try { map.setLayerZoomRange(id, 4, 22); } catch (_) {}
      }
    });
  }

  function buildCard() {
    let el = document.getElementById('cs-card');
    if (el) return el;
    el = document.createElement('aside');
    el.id = 'cs-card';
    el.className = 'cs-card';
    el.hidden = true;
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-label', 'Civic stack details');
    document.body.appendChild(el);
    return el;
  }

  function buildBar(map) {
    const container = map.getContainer();
    if (!container || container.querySelector('.cs-bar')) return null;

    const bar = document.createElement('div');
    bar.className = 'cs-bar';
    bar.innerHTML = [
      '<nav class="cs-crumb" id="cs-crumb" aria-label="Administrative hierarchy">',
      '  <button type="button" class="cs-crumb-btn" data-zoom="india">India</button>',
      '  <span class="cs-crumb-sep" aria-hidden="true">›</span>',
      '  <button type="button" class="cs-crumb-btn" data-zoom="wb">West Bengal</button>',
      '</nav>',
      '<div class="cs-chips" role="group" aria-label="Boundary layers">',
      '  <button type="button" class="cs-chip" data-layer="ls" aria-pressed="false">LS</button>',
      '  <button type="button" class="cs-chip" data-layer="ac" aria-pressed="false">AC</button>',
      '  <button type="button" class="cs-chip" data-layer="dist" aria-pressed="false">District</button>',
      '  <button type="button" class="cs-chip" data-layer="block" aria-pressed="false">Block</button>',
      '  <button type="button" class="cs-chip" data-layer="vil" aria-pressed="false">Village</button>',
      '</div>',
    ].join('');
    container.appendChild(bar);
    return bar;
  }

  function renderBreadcrumb(bar, map) {
    if (!bar) return;
    const crumb = bar.querySelector('#cs-crumb');
    if (!crumb) return;
    const c = map.getCenter();
    const parts = [
      { label: 'India', action: 'india' },
      { label: 'West Bengal', action: 'wb' },
    ];

    const dist = findFeature(DATA.districts, c.lng, c.lat);
    const blk = findFeature(DATA.blocks, c.lng, c.lat);
    const pc = findFeature(DATA.parliament, c.lng, c.lat);

    if (dist && dist.properties) {
      parts.push({ label: dist.properties.district || dist.properties.slug, action: 'dist', feature: dist });
    } else if (pc && pc.properties) {
      parts.push({ label: `${pc.properties.pc_name} (LS)`, action: 'pc', feature: pc });
    }
    if (blk && blk.properties && blk.properties.block) {
      parts.push({ label: blk.properties.block, action: 'blk', feature: blk });
    }

    crumb.innerHTML = parts.map((p, i) => (
      (i ? '<span class="cs-crumb-sep" aria-hidden="true">›</span>' : '') +
      `<button type="button" class="cs-crumb-btn" data-idx="${i}">${esc(p.label)}</button>`
    )).join('');

    crumb.querySelectorAll('.cs-crumb-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const p = parts[Number(btn.dataset.idx)];
        if (!p) return;
        if (p.action === 'india') {
          map.easeTo({ center: [78.96, 22.59], zoom: 4.3 });
        } else if (p.action === 'wb') {
          map.easeTo({ center: [87.85, 24.3], zoom: 6.3 });
        } else if (p.feature) {
          const b = p.feature._bbox || geomBounds(p.feature.geometry);
          if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 48, maxZoom: p.action === 'blk' ? 12.6 : 10 });
          if (p.action === 'pc') {
            await loadAllData();
            showCivicCard(map, c.lng, c.lat, null, p.feature);
          }
        }
      });
    });
  }

  function showCivicCard(map, lng, lat, villageProps, forcedPcFeature) {
    const card = buildCard();
    const dist = findFeature(DATA.districts, lng, lat);
    const blk = findFeature(DATA.blocks, lng, lat);
    const pc = forcedPcFeature || findFeature(DATA.parliament, lng, lat);
    const ac = findFeature(DATA.assembly, lng, lat);

    const distName = dist?.properties?.district || 'Outside West Bengal';
    const distSlug = dist?.properties?.slug || '';
    const blkName = blk?.properties?.block || '';
    const pcNo = pc?.properties?.pc_no != null ? String(pc.properties.pc_no) : '';
    const pcName = pc?.properties?.pc_name || '';
    const acNo = ac?.properties?.ac != null ? String(ac.properties.ac) : (villageProps?.ac ? String(villageProps.ac) : '');

    const mp = pcNo && DATA.leaders?.pc ? DATA.leaders.pc[pcNo] : null;
    const mla = acNo && DATA.leaders?.ac ? DATA.leaders.ac[acNo] : null;
    const mplads = pcNo && DATA.mplads?.pc ? DATA.mplads.pc[pcNo] : null;
    const aq = distSlug ? findDistrictAq(distSlug) : null;

    highlightFeature(map, pc || null);

    const rows = [];

    if (villageProps && villageProps.n) {
      rows.push(
        `<div class="cs-row">` +
        `<div class="cs-row-label">Village / Mouza</div>` +
        `<div class="cs-row-val">${esc(villageProps.n)}</div>` +
        `<div class="cs-row-sub">${villageProps.gp ? `GP: ${esc(villageProps.gp)}` : ''}${villageProps.lgd ? `${villageProps.gp ? ' · ' : ''}LGD ${esc(villageProps.lgd)}` : ''}</div>` +
        `</div>`
      );
    }

    if (blkName) {
      rows.push(
        `<div class="cs-row">` +
        `<div class="cs-row-label">Block / Local Body</div>` +
        `<div class="cs-row-val">${esc(blkName)}</div>` +
        `</div>`
      );
    }

    if (dist) {
      let aqSub = 'PM2.5: No monitoring station';
      if (aq && aq.pm25 != null) {
        const who = DATA.openaq?.who_pm25_24h || 15;
        const ratio = (aq.pm25 / who).toFixed(1);
        const cls = aq.pm25 > who ? 'cs-pill cs-pill-warn' : 'cs-pill';
        aqSub = `PM2.5: ${esc(aq.pm25)} µg/m³ <span class="${cls}">${esc(ratio)}× WHO</span>${aq.station ? ` · ${esc(aq.station)}` : ''}`;
      }
      rows.push(
        `<div class="cs-row">` +
        `<div class="cs-row-label">District</div>` +
        `<div class="cs-row-val">${esc(distName)}</div>` +
        `<div class="cs-row-sub">${aqSub}</div>` +
        `</div>`
      );
    }

    if (acNo || mla) {
      rows.push(
        `<div class="cs-row">` +
        `<div class="cs-row-label">Assembly Constituency (MLA)</div>` +
        `<div class="cs-row-val">${esc(mla?.name || `AC #${acNo}`)}${acNo ? ` <span class="cs-pill">AC ${esc(acNo)}</span>` : ''}</div>` +
        `<div class="cs-row-sub">${mla ? `${esc(mla.person)}${mla.party ? ` (${esc(mla.party)})` : ''}` : 'Leader record unavailable'}</div>` +
        `</div>`
      );
    }

    if (pcNo || mp) {
      const mpStats = mplads
        ? `Allocated ${fmtInrCrore(mplads.allocated)} · Spent ${fmtInrCrore(mplads.spent)} · ${esc(mplads.worksCompleted ?? 0)}/${esc(mplads.worksRecommended ?? 0)} works`
        : 'MPLADS figures unavailable';
      const mpLink = mplads?.url
        ? ` · <a href="${esc(mplads.url)}" target="_blank" rel="noopener">MPLADS source</a>`
        : '';
      rows.push(
        `<div class="cs-row">` +
        `<div class="cs-row-label">Lok Sabha Constituency (MP)</div>` +
        `<div class="cs-row-val">${esc(mp?.name || pcName || `PC #${pcNo}`)}${pcNo ? ` <span class="cs-pill">PC ${esc(pcNo)}</span>` : ''}</div>` +
        `<div class="cs-row-sub">${mp ? `${esc(mp.person)}${mp.party ? ` (${esc(mp.party)})` : ''}` : 'Leader record unavailable'}</div>` +
        `<div class="cs-row-sub">${mpStats}${mpLink}</div>` +
        `</div>`
      );
    }

    if (!rows.length) {
      rows.push(
        `<div class="cs-row">` +
        `<div class="cs-row-label">Coverage</div>` +
        `<div class="cs-row-val">Outside West Bengal boundary polygons</div>` +
        `<div class="cs-row-sub">Tap <a href="city.html">3,289 City Ward Hubs</a> for All-India cities.</div>` +
        `</div>`
      );
    }

    const rtiParams = new URLSearchParams();
    if (distName && dist) rtiParams.set('district', distName);
    if (blkName) rtiParams.set('block', blkName);
    if (villageProps?.n) rtiParams.set('village', villageProps.n);
    if (pcNo) rtiParams.set('pc', pcNo);
    if (acNo) rtiParams.set('ac', acNo);
    rtiParams.set('lat', lat.toFixed(5));
    rtiParams.set('lng', lng.toFixed(5));

    const hubHref = distSlug === 'kolkata'
      ? 'kolkata.html'
      : (distSlug === 'purulia' ? 'ward.html' : (dist ? 'districts.html' : 'city.html'));

    card.innerHTML = [
      '<div class="cs-card-head">',
      '  <div>',
      `    <div class="cs-card-kicker">${forcedPcFeature ? 'Lok Sabha Profile' : 'Civic Stack'}</div>`,
      `    <h3 class="cs-card-title">${esc(forcedPcFeature ? (mp?.name || pcName) : (villageProps?.n || blkName || distName))}</h3>`,
      `    <div class="cs-card-coords">${lat.toFixed(5)}, ${lng.toFixed(5)}</div>`,
      '  </div>',
      '  <button type="button" class="cs-close" aria-label="Close civic stack">×</button>',
      '</div>',
      `<div class="cs-rows">${rows.join('')}</div>`,
      '<div class="cs-actions">',
      '  <button type="button" class="cs-btn cs-btn-primary" data-action="report">Report Here</button>',
      `  <a class="cs-btn" href="rti-letter.html?${esc(rtiParams.toString())}">Draft RTI Here</a>`,
      `  <a class="cs-btn" href="${esc(hubHref)}">Open Hub</a>`,
      '</div>',
      '<div class="cs-card-foot">Source: Survey of India / LGD boundaries, wb_leaders.json, wb_mplads.json &amp; OpenAQ.</div>',
    ].join('');

    card.hidden = false;
    card.querySelector('.cs-close').addEventListener('click', () => {
      card.hidden = true;
      highlightFeature(map, null);
    });
    const reportBtn = card.querySelector('[data-action="report"]');
    if (reportBtn) {
      reportBtn.addEventListener('click', () => {
        const trigger = document.getElementById('k-fab') || document.querySelector('[data-open-report], .k-fab, #open-report');
        if (trigger) {
          trigger.click();
          card.hidden = true;
        } else {
          window.location.hash = '#report';
        }
      });
    }
  }

  function wireChips(bar, map) {
    const state = { ls: false, ac: false, dist: false, block: false, vil: false };
    bar.querySelectorAll('.cs-chip').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const key = btn.dataset.layer;
        if (!key) return;
        state[key] = !state[key];
        btn.setAttribute('aria-pressed', state[key] ? 'true' : 'false');

        if (key === 'ls') {
          setLayerVisible(map, ['wb-parliament-line', 'wb-parliament-label'], state.ls, true);
        } else if (key === 'ac') {
          if (state.ac) await loadDetailData();
          ensureAcLayer(map);
          setLayerVisible(map, ['cs-ac-line'], state.ac, true);
        } else if (key === 'dist') {
          setLayerVisible(map, ['wb-districts-line', 'wb-districts-label'], state.dist, true);
        } else if (key === 'block') {
          setLayerVisible(map, ['wb-blocks-line', 'wb-blocks-label'], state.block, true);
        } else if (key === 'vil') {
          if (state.vil && map.getZoom() < 12.2) map.easeTo({ zoom: 12.4 });
          setLayerVisible(map, ['wb-villages-fill', 'wb-villages-line', 'wb-villages-label'], state.vil, false);
        }
      });
    });
  }

  function scheduleIdle(fn) {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(fn, { timeout: 2500 });
    } else {
      setTimeout(fn, 1500);
    }
  }

  function attach(map) {
    if (map.__civicStackAttached) return;
    map.__civicStackAttached = true;

    const bar = buildBar(map);
    if (bar) wireChips(bar, map);

    // Defer boundary fetch until idle so initial map paint stays fast.
    scheduleIdle(() => {
      loadBaseData().then(() => renderBreadcrumb(bar, map));
    });

    map.on('moveend', () => {
      if (DATA.districts || DATA.parliament) renderBreadcrumb(bar, map);
    });

    map.on('click', async (e) => {
      if (e.defaultPrevented) return;
      const skipLayers = ['clusters', 'cluster-count', 'report-points', 'report-halo', 'wb-towns-dot']
        .filter((id) => map.getLayer(id));
      if (skipLayers.length) {
        const hits = map.queryRenderedFeatures(e.point, { layers: skipLayers });
        if (hits && hits.length) return;
      }

      let villageProps = null;
      if (map.getLayer('wb-villages-fill')) {
        const vh = map.queryRenderedFeatures(e.point, { layers: ['wb-villages-fill'] });
        if (vh && vh[0] && vh[0].properties) villageProps = vh[0].properties;
      }

      await loadAllData();
      const lsHits = map.getLayer('wb-parliament-line')
        ? map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ['wb-parliament-line'] })
        : [];
      const forcedPc = (lsHits && lsHits[0] && lsHits[0].properties && lsHits[0].properties.pc_no != null)
        ? (DATA.parliament?.features || []).find((f) => String(f.properties?.pc_no) === String(lsHits[0].properties.pc_no))
        : null;

      showCivicCard(map, e.lngLat.lng, e.lngLat.lat, villageProps, forcedPc);
    });
  }

  function waitForMap(attempt) {
    const map = window.__kasaMap;
    if (map && typeof map.on === 'function') {
      if (map.isStyleLoaded && map.isStyleLoaded()) attach(map);
      else map.once('load', () => attach(map));
      return;
    }
    if (attempt < 120) setTimeout(() => waitForMap(attempt + 1), 150);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => waitForMap(0));
  } else {
    waitForMap(0);
  }
})();
