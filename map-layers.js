/* Layers on the report map (kasa.html): the noticeboard's demands that have a pin, the tax and
 * spending figures from money.html (states, then West Bengal seats), and the schools list dots from
 * schools.html (coloured by the latest residents' check). Reports stay the default.
 * Saheb Bandh Nirmalya collection points (places/nirmalya.json; empty until each point has a source link).
 * Chosen in the filter bar (#k-layer-select) or by kasa.html?layer=reports|demands|schools|nirmalya|money-<key>.
 * Sources: places/money.json + places/in_states.geojson + places/wb_mplads.json (money-metrics.js
 * holds the definitions); places/wb_assembly.geojson (loaded on first use of the seat layer);
 * kasa_demands (public RPC, same as noticeboard.html); kasa_school_coverage(district) for schools.
 * Nothing here is sent or stored.
 */
(() => {
  const CFG = window.KASA_CONFIG || {};
  const MM = window.MoneyMetrics;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slug = s => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cr = v => v == null ? '—' : '₹' + Math.round(v).toLocaleString('en-IN') + ' cr';
  const pct = v => v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString('en-IN') + '%';
  const NONE = 'rgba(128,120,104,0.28)';
  const REPORT_LAYERS = ['clusters', 'cluster-count', 'report-halo', 'report-points'];
  const MONEY_KEYS = ['selfPaid', 'unspent', 'ucs', 'mplads', 'seats'];
  const FRESHNESS_COLORS = { Live: '#16a34a', Estimated: '#d97706', Snapshot: '#64748b', 'Public feed': '#2563eb' };
  const LAYER_MANIFEST = [
    { id: 'reports', label: 'Reports', freshness: 'Live', scope: 'reports' },
    { id: 'demands', label: 'Demands', freshness: 'Live', scope: 'demands' },
    { id: 'schools', label: 'Schools', freshness: 'Live', scope: 'schools' },
    { id: 'nirmalya', label: 'Nirmalya', freshness: 'Snapshot', scope: 'nirmalya' },
    { id: 'rail', label: 'Railways', freshness: 'Estimated', scope: 'rail' },
    { id: 'money-selfPaid', label: 'Self-paid share', freshness: 'Snapshot', scope: 'money' },
    { id: 'money-unspent', label: 'Unspent funds', freshness: 'Snapshot', scope: 'money' },
    { id: 'money-ucs', label: 'Utilisation cert.', freshness: 'Snapshot', scope: 'money' },
    { id: 'money-mplads', label: 'MPLADS spend', freshness: 'Snapshot', scope: 'money' },
    { id: 'money-seats', label: 'WB seats MPLADS', freshness: 'Snapshot', scope: 'money' },
    { id: 'quake', label: 'Earthquakes', freshness: 'Public feed', scope: 'quake' },
    { id: 'speed', label: 'Internet speed', freshness: 'Public feed', scope: 'speed' },
    { id: 'weather', label: 'Weather', freshness: 'Public feed', scope: 'weather' },
    { id: 'air', label: 'Air quality', freshness: 'Public feed', scope: 'air' },
  ];

  function countInBounds(fc, bounds) {
    const feats = (fc && fc.features) || [];
    if (!bounds || !feats.length) return { inView: 0, total: feats.length };
    let inView = 0;
    for (const f of feats) {
      const g = f && f.geometry;
      if (!g) continue;
      if (g.type === 'Point' && Array.isArray(g.coordinates)) {
        const [lng, lat] = g.coordinates;
        if (lng >= bounds.west && lng <= bounds.east && lat >= bounds.south && lat <= bounds.north) inView++;
      } else {
        inView++;
      }
    }
    return { inView, total: feats.length };
  }

  let map = null, current = 'reports', fetched = {}, money = null, mp = null, seats = null, demands = null, note = null, inspect = null, schoolDistrict = () => 'purulia', schools = {};

  function updateInspect() {
    if (!inspect) return;
    const meta = LAYER_MANIFEST.find(l => l.id === current) || { id: current, label: current, freshness: 'Live' };
    const lbl = inspect.querySelector('[data-ins-label]');
    const badge = inspect.querySelector('[data-ins-badge]');
    const cnt = inspect.querySelector('[data-ins-count]');
    if (lbl) lbl.textContent = meta.label;
    if (badge) {
      badge.textContent = meta.freshness;
      badge.style.background = FRESHNESS_COLORS[meta.freshness] || '#64748b';
    }
    if (!cnt) return;
    const fc = datasets.get(current);
    if (!fc || !fc.features) { cnt.textContent = ''; return; }
    const b = map?.getBounds?.();
    const { inView, total } = countInBounds(fc, b ? { west: b.getWest(), east: b.getEast(), south: b.getSouth(), north: b.getNorth() } : null);
    cnt.textContent = b ? `${inView} in view · ${total} total` : `${total} total`;
  }
  let railStationsMap = null, railTimer = null, railOrmOn = false, railTrainsCache = [], railStationsCache = [], trackedTrainNo = null, railTownsIndex = null;

  function bearingDeg(lng1, lat1, lng2, lat2) {
    const r = Math.PI / 180;
    const y = Math.sin((lng2 - lng1) * r) * Math.cos(lat2 * r);
    const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lng2 - lng1) * r);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  function parseScopedSearch(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/^(rail|train|station|town|city|schools|demands)\s*:\s*(.*)$/i);
    if (!m) return { scope: null, query: s };
    return { scope: m[1].toLowerCase(), query: m[2].trim() };
  }

  function haversineKm(lng1, lat1, lng2, lat2) {
    const r = Math.PI / 180;
    const dLat = (lat2 - lat1) * r;
    const dLng = (lng2 - lng1) * r;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function parseCoordQuery(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    const m = s.match(/^(?:geo:)?\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)(?:[;?].*)?$/i);
    if (!m) return null;
    const lat = Number(m[1]), lng = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { lat, lng };
  }

  function buildShareUrl(extra = {}) {
    const u = new URL(location.href);
    u.searchParams.set('layer', extra.layer || current || 'reports');
    if (map) {
      const c = map.getCenter();
      u.searchParams.set('lat', c.lat.toFixed(4));
      u.searchParams.set('lng', c.lng.toFixed(4));
      u.searchParams.set('z', map.getZoom().toFixed(1));
    }
    const tr = extra.train !== undefined ? extra.train : trackedTrainNo;
    if (tr) u.searchParams.set('train', tr); else u.searchParams.delete('train');
    return u.toString();
  }

  function syncUrlState() {
    try { history.replaceState(null, '', buildShareUrl()); } catch (_) {}
  }

  async function copyShareLink(msgEl, extra = {}) {
    const url = buildShareUrl(extra);
    try {
      await navigator.clipboard.writeText(url);
      if (msgEl) msgEl.textContent = 'Link copied to clipboard';
    } catch (_) {
      if (msgEl) msgEl.textContent = url;
    }
  }

  function updateTrackedTrainTrail(trainNo) {
    const src = map?.getSource('rail-track-trail');
    if (!src) return;
    const tr = trainNo ? railTrainsCache.find(t => String(t.n).toUpperCase() === String(trainNo).toUpperCase()) : null;
    if (!tr || !tr.s || !railStationsMap) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    const coords = [];
    for (const st of tr.s) {
      const p = railStationsMap.get(st[0]);
      if (p) coords.push([p[2], p[3]]);
    }
    src.setData({
      type: 'FeatureCollection',
      features: coords.length >= 2 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { n: tr.n } }] : [],
    });
  }

  function nearbyStationsList(lng, lat, radiusKm = 40, limit = 5) {
    const out = [];
    for (const s of railStationsCache) {
      const d = haversineKm(lng, lat, s[2], s[3]);
      if (d <= radiusKm) out.push({ s, d });
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, limit);
  }

  function nearbyStationsHtml(lng, lat, radiusKm = 40) {
    const list = nearbyStationsList(lng, lat, radiusKm, 5);
    if (!list.length) return '';
    return `<div style="margin-top:4px;font-size:11px;"><strong>Nearby (&le;${radiusKm} km):</strong> `
      + list.map(({ s, d }) => `${esc(s[0])} (${Math.round(d)} km)`).join(' · ')
      + `</div>`;
  }

  function openTrainPopup(p, lng, lat) {
    trackedTrainNo = String(p.n);
    updateTrackedTrainTrail(trackedTrainNo);
    syncUrlState();
    const wrap = document.createElement('div');
    wrap.innerHTML = `<strong>${esc(p.n)} · ${esc(p.name)}</strong><br>${esc(p.from)} → ${esc(p.to)}<br>${esc(p.status)}<br>Next: ${esc(p.next)}`
      + nearbyStationsHtml(lng, lat, 40)
      + `<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">`
      + `<button type="button" data-pop-copy style="padding:2px 6px;border-radius:4px;border:1px solid #888;background:transparent;color:inherit;font-size:11px;cursor:pointer;">Copy link</button>`
      + `<button type="button" data-pop-stop style="padding:2px 6px;border-radius:4px;border:1px solid #888;background:transparent;color:inherit;font-size:11px;cursor:pointer;">Stop tracking</button>`
      + `</div>`
      + `<small style="display:block;margin-top:4px;">Scheduled timetable estimate (not live GPS)</small>`
      + `<a href="https://enquiry.indianrail.gov.in/" target="_blank" rel="noopener">Check live status on NTES ↗</a>`;
    const popup = new maplibregl.Popup({ offset: 10 }).setLngLat([lng, lat]).setDOMContent(wrap).addTo(map);
    wrap.querySelector('[data-pop-copy]')?.addEventListener('click', () => copyShareLink(note?.querySelector('[data-rail-msg]'), { train: p.n }));
    wrap.querySelector('[data-pop-stop]')?.addEventListener('click', () => {
      trackedTrainNo = null;
      updateTrackedTrainTrail(null);
      syncUrlState();
      popup.remove();
    });
  }

  async function ensureTownsIndex() {
    if (railTownsIndex) return railTownsIndex;
    const doc = await get('in-towns', 'places/in/towns.json').catch(() => null);
    const list = [];
    const townsObj = (doc && doc.towns) || {};
    for (const [id, info] of Object.entries(townsObj)) {
      if (!info || !info.bbox || !info.name) continue;
      const [x0, y0, x1, y1] = info.bbox;
      list.push({ id, name: info.name, state: info.state || '', lng: (x0 + x1) / 2, lat: (y0 + y1) / 2, key: String(info.name).toLowerCase() });
    }
    return (railTownsIndex = list);
  }

  function setRailOrm(on) {
    railOrmOn = !!on;
    if (!map) return;
    if (railOrmOn && !map.getSource('rail-orm-tiles')) {
      map.addSource('rail-orm-tiles', {
        type: 'raster',
        tiles: ['https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 18,
        attribution: '© OpenRailwayMap',
      });
      const beforeId = map.getLayer('rail-lines') ? 'rail-lines' : undefined;
      map.addLayer({ id: 'rail-orm-tiles', type: 'raster', source: 'rail-orm-tiles', layout: { visibility: 'visible' }, paint: { 'raster-opacity': 0.72 } }, beforeId);
    }
    setVisible('rail-orm-tiles', railOrmOn && current === 'rail');
    const btn = note?.querySelector('[data-rail-orm]');
    if (btn) {
      btn.setAttribute('aria-pressed', railOrmOn ? 'true' : 'false');
      btn.style.background = railOrmOn ? '#2563eb' : 'transparent';
    }
  }

  async function runRailSearch(raw) {
    const { scope, query } = parseScopedSearch(raw);
    const qRaw = String(query || '').trim();
    const q = qRaw.toUpperCase();
    if (!map) return;
    const msg = note?.querySelector('[data-rail-msg]');
    if (scope === 'schools' || scope === 'demands') {
      choose(scope);
      if (msg) msg.textContent = `Switched to ${scope} layer`;
      return;
    }
    if (!q) {
      if (scope && msg) msg.textContent = `Type a query after "${scope}:"`;
      return;
    }
    const allowCoords = !scope;
    const allowTrains = !scope || scope === 'rail' || scope === 'train';
    const allowStations = !scope || scope === 'rail' || scope === 'station';
    const allowTowns = !scope || scope === 'town' || scope === 'city';
    // 0. Keyless decimal coordinates or geo: URI
    const coord = allowCoords ? parseCoordQuery(qRaw) : null;
    if (coord) {
      map.flyTo({ center: [coord.lng, coord.lat], zoom: Math.max(map.getZoom(), 11) });
      new maplibregl.Popup({ offset: 8 }).setLngLat([coord.lng, coord.lat]).setHTML(
        `<strong>${coord.lat.toFixed(4)}, ${coord.lng.toFixed(4)}</strong>`
        + nearbyStationsHtml(coord.lng, coord.lat, 50)
      ).addTo(map);
      syncUrlState();
      if (msg) msg.textContent = `Centered on ${coord.lat.toFixed(4)}, ${coord.lng.toFixed(4)}`;
      return;
    }
    // 1. Check currently en-route scheduled train markers first
    const live = allowTrains ? (datasets.get('rail')?.features || []).find(f =>
      String(f.properties.n).toUpperCase() === q || String(f.properties.name).toUpperCase().includes(q)
    ) : null;
    if (live) {
      const [lng, lat] = live.geometry.coordinates;
      const p = live.properties;
      map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 8) });
      openTrainPopup(p, lng, lat);
      if (msg) msg.textContent = `Tracking ${p.n} (en route)`;
      return;
    }
    // 2. Check all scheduled trains (not currently en route)
    const tr = allowTrains ? railTrainsCache.find(t => String(t.n).toUpperCase() === q || String(t.name).toUpperCase().includes(q)) : null;
    if (tr && tr.s?.length) {
      const st = railStationsMap?.get(tr.s[0][0]);
      if (st) {
        trackedTrainNo = String(tr.n);
        updateTrackedTrainTrail(trackedTrainNo);
        syncUrlState();
        map.flyTo({ center: [st[2], st[3]], zoom: Math.max(map.getZoom(), 8) });
        new maplibregl.Popup({ offset: 10 }).setLngLat([st[2], st[3]]).setHTML(
          `<strong>${esc(tr.n)} · ${esc(tr.name)}</strong><br>${esc(tr.f)} → ${esc(tr.to)}<br>Not en route right now · departs ${esc(tr.f)} at ${fmtMin(tr.s[0][2])} IST<br><small>Scheduled timetable estimate (not live GPS)</small><br><a href="https://enquiry.indianrail.gov.in/" target="_blank" rel="noopener">Check live status on NTES ↗</a>`
        ).addTo(map);
        if (msg) msg.textContent = `${tr.n} departs ${tr.f} at ${fmtMin(tr.s[0][2])} IST`;
        return;
      }
    }
    // 3. Check exact station code, then station name
    const st = allowStations ? (railStationsMap?.get(q) || railStationsCache.find(s => String(s[1]).toUpperCase().includes(q))) : null;
    if (st) {
      map.flyTo({ center: [st[2], st[3]], zoom: Math.max(map.getZoom(), 11) });
      const cityQ = encodeURIComponent(String(st[1] || '').replace(/\bJN\b/ig, '').trim());
      new maplibregl.Popup({ offset: 8 }).setLngLat([st[2], st[3]]).setHTML(
        `<strong>${esc(st[1])} (${esc(st[0])})</strong>` +
        ((st[4] || st[5]) ? `<br>${esc([st[4], st[5]].filter(Boolean).join(' · '))}` : '') +
        `<br><a href="demands.html?city=${cityQ}">Station civic demands</a> · <a href="rti-letter.html?issue=${encodeURIComponent('Station civic issue at ' + st[1] + ' (' + st[0] + ')')}">Draft RTI</a><br><a href="https://enquiry.indianrail.gov.in/" target="_blank" rel="noopener">Live trains on NTES ↗</a>`
      ).addTo(map);
      syncUrlState();
      if (msg) msg.textContent = `Centered on ${st[1]} (${st[0]})`;
      return;
    }
    // 4. Fallback to bundled 3,290 Indian ULB gazetteer (places/in/towns.json)
    if (allowTowns) {
      const towns = await ensureTownsIndex();
      const ql = qRaw.toLowerCase();
      const town = towns.find(t => t.key === ql) || towns.find(t => t.key.startsWith(ql)) || towns.find(t => t.key.includes(ql));
      if (town) {
        map.flyTo({ center: [town.lng, town.lat], zoom: Math.max(map.getZoom(), 11) });
        const cityQ = encodeURIComponent(town.name);
        new maplibregl.Popup({ offset: 8 }).setLngLat([town.lng, town.lat]).setHTML(
          `<strong>${esc(town.name)}</strong>` + (town.state ? `<br>${esc(town.state)}` : '')
          + nearbyStationsHtml(town.lng, town.lat, 35)
          + `<br><a href="city.html?city=${cityQ}">Open city hub →</a>`
        ).addTo(map);
        syncUrlState();
        if (msg) msg.textContent = `Centered on ${town.name}`;
        return;
      }
    }
    if (msg) msg.textContent = scope ? `No ${scope} match for "${qRaw}"` : `No match for "${raw}"`;
  }

  function istMinutesNow() {
    const d = new Date(Date.now() + 330 * 60000);
    return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  }

  function fmtMin(m) {
    const x = ((Math.round(m) % 1440) + 1440) % 1440;
    return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
  }

  function interpolateTrains(trains, stMap, nowMin) {
    const features = [];
    for (const tr of trains) {
      const stops = tr.s;
      if (!stops || stops.length < 2) continue;
      let hit = null;
      for (const k of [0, 1, 2]) {
        const t = nowMin + k * 1440;
        const start = stops[0][2];
        const end = stops[stops.length - 1][1];
        if (t < start || t > end) continue;
        for (let i = 0; i < stops.length; i++) {
          const [code, arr, dep] = stops[i];
          const pt = stMap.get(code);
          if (!pt) continue;
          if (t >= arr && t <= dep) {
            const nextPt = stops[i + 1] ? stMap.get(stops[i + 1][0]) : null;
            const prevPt = stops[i - 1] ? stMap.get(stops[i - 1][0]) : null;
            const bearing = nextPt ? bearingDeg(pt[2], pt[3], nextPt[2], nextPt[3]) : (prevPt ? bearingDeg(prevPt[2], prevPt[3], pt[2], pt[3]) : 0);
            hit = { lng: pt[2], lat: pt[3], bearing, status: `At ${pt[1]} (${code})`, next: stops[i + 1] ? `${stops[i + 1][0]} ${fmtMin(stops[i + 1][1])}` : 'Terminus' };
            break;
          }
          if (i < stops.length - 1) {
            const [ncode, narr] = stops[i + 1];
            const npt = stMap.get(ncode);
            if (!npt) continue;
            if (t > dep && t < narr) {
              const span = Math.max(1, narr - dep);
              const f = (t - dep) / span;
              hit = {
                lng: pt[2] + (npt[2] - pt[2]) * f,
                lat: pt[3] + (npt[3] - pt[3]) * f,
                bearing: bearingDeg(pt[2], pt[3], npt[2], npt[3]),
                status: `${pt[0]} (${fmtMin(dep)}) → ${ncode} (${fmtMin(narr)})`,
                next: `${npt[1]} (${ncode}) at ${fmtMin(narr)}`,
              };
              break;
            }
          }
        }
        if (hit) break;
      }
      if (!hit) continue;
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [hit.lng, hit.lat] },
        properties: {
          n: tr.n, name: tr.name, from: tr.f, to: tr.to,
          corridor: tr.c || 'national', status: hit.status, next: hit.next,
          bearing: Math.round(hit.bearing || 0),
        },
      });
    }
    return { type: 'FeatureCollection', features };
  }

  async function paintRail() {
    const [stDoc, trDoc] = await Promise.all([
      get('rail-stations', 'places/rail/stations.json'),
      get('rail-trains', 'places/rail/trains.json'),
    ]);
    const stations = stDoc.stations || [];
    const trains = trDoc.trains || [];
    railStationsCache = stations;
    railTrainsCache = trains;
    if (!railStationsMap) {
      railStationsMap = new Map();
      for (const s of stations) railStationsMap.set(s[0], s);
    }
    if (!datasets.has('rail-stations-painted')) {
      map?.getSource('rail-stations')?.setData({
        type: 'FeatureCollection',
        features: stations.map(s => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [s[2], s[3]] },
          properties: { code: s[0], name: s[1], zone: s[4] || '', state: s[5] || '' },
        })),
      });
      const lineFeats = [];
      for (const tr of trains) {
        if (tr.c !== 'purulia') continue;
        const coords = [];
        for (const st of tr.s) {
          const p = railStationsMap.get(st[0]);
          if (p) coords.push([p[2], p[3]]);
        }
        if (coords.length >= 2) {
          lineFeats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { n: tr.n } });
        }
      }
      map?.getSource('rail-lines')?.setData({ type: 'FeatureCollection', features: lineFeats });
      datasets.set('rail-stations-painted', true);
    }
    const trGeo = interpolateTrains(trains, railStationsMap, istMinutesNow());
    publish('rail', 'rail-trains', trGeo);
    if (note) {
      const built = (trDoc.meta && trDoc.meta.built) || 'snapshot';
      const summary = `${trGeo.features.length} scheduled trains en route now (IST · <strong>not live GPS</strong>) · ${stations.length.toLocaleString('en-IN')} stations · ${esc(built)}`;
      const countEl = note.querySelector('[data-rail-count]');
      if (countEl && note.querySelector('[data-rail-form]')) {
        countEl.innerHTML = summary;
      } else {
        note.innerHTML = `<div data-rail-count>${summary}</div>`
          + `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:5px;align-items:center;">`
          + `<button type="button" data-rail-zoom="prr" style="padding:2px 6px;border-radius:4px;border:1px solid #888;background:transparent;color:#f0e6d0;font-size:11px;cursor:pointer;">Purulia–Howrah</button>`
          + `<button type="button" data-rail-zoom="in" style="padding:2px 6px;border-radius:4px;border:1px solid #888;background:transparent;color:#f0e6d0;font-size:11px;cursor:pointer;">All India</button>`
          + `<button type="button" data-rail-orm aria-pressed="${railOrmOn ? 'true' : 'false'}" style="padding:2px 6px;border-radius:4px;border:1px solid #888;background:${railOrmOn ? '#2563eb' : 'transparent'};color:#f0e6d0;font-size:11px;cursor:pointer;">Track tiles</button>`
          + `<button type="button" data-rail-copy style="padding:2px 6px;border-radius:4px;border:1px solid #888;background:transparent;color:#f0e6d0;font-size:11px;cursor:pointer;">Copy link</button>`
          + `</div>`
          + `<form data-rail-form style="display:flex;gap:4px;margin-top:5px;">`
          + `<input type="search" data-rail-search placeholder="rail:12866, PRR, town or lat,lng" aria-label="Search trains, stations, towns, coordinates, or layer scopes" style="flex:1;min-width:140px;padding:3px 6px;border-radius:4px;border:1px solid #777;background:#1a1714;color:#f0e6d0;font-size:11px;">`
          + `<button type="submit" style="padding:3px 8px;border-radius:4px;border:1px solid #888;background:#333;color:#f0e6d0;font-size:11px;cursor:pointer;">Go</button>`
          + `</form>`
          + `<div data-rail-msg aria-live="polite" style="font-size:11px;opacity:.85;margin-top:2px;"></div>`;
        note.querySelector('[data-rail-zoom="prr"]')?.addEventListener('click', () => {
          map?.fitBounds([[85.9, 22.1], [88.6, 23.8]], { padding: 36, maxZoom: 10 });
        });
        note.querySelector('[data-rail-zoom="in"]')?.addEventListener('click', () => {
          map?.fitBounds([[68.0, 7.5], [97.0, 35.5]], { padding: 28, maxZoom: 6 });
        });
        note.querySelector('[data-rail-orm]')?.addEventListener('click', () => {
          setRailOrm(!railOrmOn);
        });
        note.querySelector('[data-rail-copy]')?.addEventListener('click', () => {
          copyShareLink(note?.querySelector('[data-rail-msg]'));
        });
        note.querySelector('[data-rail-form]')?.addEventListener('submit', e => {
          e.preventDefault();
          runRailSearch(note.querySelector('[data-rail-search]')?.value);
        });
      }
    }
  }

  const datasets = new Map();
  function publish(key, source, data) {
    if (current !== key) return;
    datasets.set(key, data);
    map?.getSource(source)?.setData(data);
    document.dispatchEvent(new Event('kasa-layer-data'));
  }
  const get = (key, url) => fetched[key] ||= fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });

  function setVisible(id, on) {
    if (map && map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  }

  function showReports(on) { REPORT_LAYERS.forEach(id => setVisible(id, on)); }

  // Schools for one district, 1,000 rows a request (same RPC and paging as schools.html).
  async function loadSchools(district) {
    if (schools[district]) return schools[district];
    const all = [];
    for (let from = 0; ; from += 1000) {
      const res = await fetch(`${CFG.SUPABASE_URL}/rest/v1/rpc/kasa_school_coverage`, { method: 'POST',
        headers: { apikey: CFG.SUPABASE_ANON_KEY, Authorization: `Bearer ${CFG.SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json',
          'Range-Unit': 'items', Range: `${from}-${from + 999}` }, body: JSON.stringify({ p_district: district }) });
      if (!res.ok) throw new Error('schools ' + res.status);
      const rows = await res.json();
      all.push(...rows);
      if (rows.length < 1000) break;
    }
    return (schools[district] = all);
  }

  async function paintSchools() {
    const district = schoolDistrict();
    const all = await loadSchools(district);
    const colour = s => !s.audits ? '#8a8272' : s.score / s.score_of >= 0.8 ? '#5fae6b' : s.score / s.score_of >= 0.5 ? '#DD3333' : '#d9594c';
    const placed = all.filter(s => s.lat != null && s.lng != null);
    publish('schools', 'schools', { type: 'FeatureCollection', features: placed.map(s => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
      properties: { code: s.udise_code, name: s.name, place: [s.village, s.block_name].filter(Boolean).join(', '),
        colour: colour(s), checked: s.audits ? 1 : 0, score: s.score, of: s.score_of } })) });
    note && (note.textContent = `${placed.length.toLocaleString('en-IN')} schools with a known location in this district. Coloured by the latest residents' check; grey = not checked yet.`);
  }

  // Shade states (or seats) by the chosen money figure. Same colours and rules as money.html used.
  async function paintMoney(key) {
    const k = key.slice('money-'.length);
    const [d, g, m] = await Promise.all([get('money', 'places/money.json'), get('states', 'places/in_states.geojson'), get('mp', 'places/wb_mplads.json')]);
    money = d; mp = m;
    if (k === 'seats') {
      if (!seats) seats = await get('seats', 'places/wb_assembly.geojson');
      const vals = Object.keys(mp.pc).map(pc => MM.seatPct(mp, pc));
      seats.features.forEach(f => { f.properties.c = MM.color(MM.seatPct(mp, String(f.properties.pc)), vals) || NONE; });
      publish(key, 'money-seats', seats);
      note && (note.textContent = MM.LAYERS.seats.note);
      return;
    }
    const states = g.features.map(f => f.properties.state);
    const vals = states.map(s => MM.metric(d, s, k));
    g.features.forEach(f => {
      const v = MM.metric(d, f.properties.state, k);
      f.properties.c = MM.color(v, vals) || NONE;
      f.properties.v = v == null ? 'not on file' : (MM.LAYERS[k].unit === 'cr' ? cr(v) : pct(v));
      f.properties.slug = slug(f.properties.state);
    });
    publish(key, 'money-states', g);
    note && (note.textContent = MM.LAYERS[k].note);
  }

  // Only points with a lat/lng and a source link are drawn. The file ships empty until one is sourced.
  async function paintNirmalya() {
    const d = await get('nirmalya', 'places/nirmalya.json');
    const pts = (d.points || []).filter(p => p.lat != null && p.lng != null && p.source_url);
    publish('nirmalya', 'nirmalya', { type: 'FeatureCollection', features: pts.map(p => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { name: p.name, place: p.place || '', source: p.source_url, sourced: p.source_note || '' } })) });
    note && (note.textContent = pts.length
      ? `${pts.length} Nirmalya collection point${pts.length === 1 ? '' : 's'} from a named source. Tap one to see where it comes from.`
      : d.note || 'No Nirmalya collection point is on record yet.');
  }

  async function paintDemands() {
    if (!demands) {
      const [legacyRes, sharedRes, townsDoc] = await Promise.all([
        fetch(`${CFG.SUPABASE_URL}/rest/v1/rpc/kasa_demands`, {
          method: 'POST',
          headers: { apikey: CFG.SUPABASE_ANON_KEY, Authorization: `Bearer ${CFG.SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
          body: '{}',
        }).catch(() => null),
        fetch(`${CFG.SUPABASE_URL}/rest/v1/citizen_demands?select=id,title,area,city,category,status,vote_count&order=created_at.desc&limit=100`, {
          headers: { apikey: CFG.SUPABASE_ANON_KEY, Authorization: `Bearer ${CFG.SUPABASE_ANON_KEY}` },
        }).catch(() => null),
        get('in-towns', 'places/in/towns.json').catch(() => null),
      ]);
      const legacy = legacyRes && legacyRes.ok ? await legacyRes.json() : [];
      const shared = sharedRes && sharedRes.ok ? await sharedRes.json() : [];
      const townLookup = new Map();
      const townsObj = (townsDoc && townsDoc.towns) || {};
      for (const info of Object.values(townsObj)) {
        if (!info || !info.bbox || !info.name) continue;
        const [x0, y0, x1, y1] = info.bbox;
        const center = [(x0 + x1) / 2, (y0 + y1) / 2];
        const clean = String(info.name).toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').replace(/\b(municipal corporation|municipal council|municipality|nagar palika|nagar panchayat|town council|m\.?b\.?|tc)\b/g, '').trim();
        if (clean && !townLookup.has(clean)) townLookup.set(clean, center);
        townLookup.set(String(info.name).toLowerCase().trim(), center);
      }
      const mappedShared = (Array.isArray(shared) ? shared : []).map(d => {
        const keyCity = String(d.city || '').toLowerCase().trim();
        const keyArea = String(d.area || '').toLowerCase().trim();
        const pt = townLookup.get(keyCity) || townLookup.get(keyArea) || null;
        if (!pt) return null;
        return {
          id: d.id,
          title: d.title,
          leader_name: d.city || d.area || 'Citizen demand',
          supports: Number(d.vote_count || 0),
          lat: pt[1],
          lng: pt[0],
          src: 'citizen_demands',
        };
      }).filter(Boolean);
      demands = [
        ...(Array.isArray(legacy) ? legacy : []).map(d => ({ ...d, src: 'noticeboard' })),
        ...mappedShared,
      ];
    }
    const pins = demands.filter(d => d.lat != null && d.lng != null);
    const sharedN = pins.filter(d => d.src === 'citizen_demands').length;
    const legacyN = pins.length - sharedN;
    publish('demands', 'demands', { type: 'FeatureCollection', features: pins.map(d => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
      properties: { id: d.id, title: d.title, leader: d.leader_name, supports: d.supports || 0, src: d.src || 'noticeboard' } })) });
    note && (note.textContent = pins.length
      ? `${pins.length} live demand pin${pins.length === 1 ? '' : 's'} (${legacyN} noticeboard · ${sharedN} citizen demands). Tap one to inspect.`
      : 'No demand has a pin yet.');
  }

  function choose(key) {
    const k = MONEY_KEYS.includes(key.replace(/^money-/, '')) && key.startsWith('money-') ? key : ['demands', 'schools', 'nirmalya', 'rail', 'quake', 'speed', 'weather', 'air'].includes(key) ? key : 'reports';
    current = k;
    const sel = document.getElementById('k-layer-select');
    if (sel && sel.value !== k) sel.value = k;
    if (note) note.hidden = ['reports','quake','speed','weather','air'].includes(k);
    showReports(k === 'reports');
    setVisible('demand-points', k === 'demands');
    if (k === 'demands') paintDemands().catch(() => {});
    setVisible('school-dots', k === 'schools');
    if (k === 'schools') paintSchools().catch(() => {});
    setVisible('nirmalya-points', k === 'nirmalya');
    if (k === 'nirmalya') paintNirmalya().catch(() => {});
    ['rail-lines', 'rail-stations', 'rail-track-trail', 'rail-trains-halo', 'rail-trains', 'rail-train-arrows', 'rail-train-labels'].forEach(id => setVisible(id, k === 'rail'));
    setVisible('rail-orm-tiles', k === 'rail' && railOrmOn);
    const railBtn = document.getElementById('k-rail-btn');
    if (railBtn) railBtn.setAttribute('aria-pressed', k === 'rail' ? 'true' : 'false');
    if (railTimer) { clearInterval(railTimer); railTimer = null; }
    if (k === 'rail') {
      if (map && map.getZoom() > 10.5) {
        map.fitBounds([[85.9, 22.1], [88.6, 23.8]], { padding: 36, maxZoom: 9.5, duration: 600 });
      }
      paintRail().catch(() => {});
      railTimer = setInterval(() => { if (current === 'rail') paintRail().catch(() => {}); }, 2000);
    } else {
      trackedTrainNo = null;
      map?.getSource('rail-track-trail')?.setData({ type: 'FeatureCollection', features: [] });
    }
    syncUrlState();
    updateInspect();
    if (k.startsWith('money-')) {
      paintMoney(k).catch(() => {});
      setVisible('money-states-fill', k !== 'money-seats'); setVisible('money-states-line', k !== 'money-seats');
      setVisible('money-seats-fill', k === 'money-seats');
    } else {
      ['money-states-fill', 'money-states-line', 'money-seats-fill'].forEach(id => setVisible(id, false));
    }
  }

  // Called once from kasa.js, after the base map loads and before the report layers are added.
  function mount(m, opts = {}) {
    map = m;
    if (opts.district) schoolDistrict = opts.district;
    map.addSource('schools', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'school-dots', type: 'circle', source: 'schools', layout: { visibility: 'none' }, paint: {
      'circle-color': ['get', 'colour'], 'circle-stroke-color': '#0a0805', 'circle-stroke-width': 1,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, ['+', 2.5, ['*', 2, ['get', 'checked']]], 13, ['+', 6, ['*', 2, ['get', 'checked']]]] } });
    map.addSource('nirmalya', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'nirmalya-points', type: 'circle', source: 'nirmalya', layout: { visibility: 'none' }, paint: {
      'circle-radius': 7, 'circle-color': '#f2c14e', 'circle-stroke-color': '#0a0805', 'circle-stroke-width': 1.5 } });
    map.addSource('demands', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'demand-points', type: 'circle', source: 'demands', layout: { visibility: 'none' }, paint: {
      'circle-radius': ['+', 6, ['min', 8, ['sqrt', ['get', 'supports']]]], 'circle-color': '#d4882a', 'circle-stroke-color': '#0a0805', 'circle-stroke-width': 1.5 } });
    map.addSource('rail-lines', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'rail-lines', type: 'line', source: 'rail-lines', layout: { visibility: 'none' }, paint: {
      'line-color': '#2563eb', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1, 10, 2], 'line-opacity': 0.35 } });
    map.addSource('rail-stations', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'rail-stations', type: 'circle', source: 'rail-stations', layout: { visibility: 'none' }, paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 1.4, 8, 3, 12, 5.5], 'circle-color': '#64748b', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 0.6, 'circle-opacity': 0.78 } });
    map.addSource('rail-track-trail', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'rail-track-trail', type: 'line', source: 'rail-track-trail', layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' }, paint: {
      'line-color': '#f59e0b', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.5, 9, 4.5], 'line-opacity': 0.9 } });
    map.addSource('rail-trains', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'rail-trains-halo', type: 'circle', source: 'rail-trains', layout: { visibility: 'none' }, paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 10, 9, 15], 'circle-color': ['match', ['get', 'corridor'], 'purulia', '#dc2626', '#2563eb'], 'circle-opacity': 0.28 } });
    map.addLayer({ id: 'rail-trains', type: 'circle', source: 'rail-trains', layout: { visibility: 'none' }, paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 6, 9, 9], 'circle-color': ['match', ['get', 'corridor'], 'purulia', '#dc2626', '#2563eb'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } });
    map.addLayer({ id: 'rail-train-arrows', type: 'symbol', source: 'rail-trains', layout: {
      visibility: 'none', 'text-field': '▲', 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 8, 9, 11], 'text-rotate': ['get', 'bearing'], 'text-rotation-alignment': 'map', 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: {
      'text-color': '#ffffff' } });
    map.addLayer({ id: 'rail-train-labels', type: 'symbol', source: 'rail-trains', minzoom: 5.5, layout: {
      visibility: 'none', 'text-field': ['get', 'n'], 'text-size': 10.5, 'text-offset': [0, 1.35], 'text-anchor': 'top', 'text-allow-overlap': false, 'text-optional': true }, paint: {
      'text-color': ['match', ['get', 'corridor'], 'purulia', '#991b1b', '#1e3a8a'], 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 } });
    map.addSource('money-states', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'money-states-fill', type: 'fill', source: 'money-states', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'c'], 'fill-opacity': 0.85 } });
    map.addLayer({ id: 'money-states-line', type: 'line', source: 'money-states', layout: { visibility: 'none' }, paint: { 'line-color': '#0a0805', 'line-width': 0.6 } });
    map.addSource('money-seats', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'money-seats-fill', type: 'fill', source: 'money-seats', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'c'], 'fill-opacity': 0.85, 'fill-outline-color': '#0a0805' } });
    if (window.ParishkarPMTiles && typeof window.ParishkarPMTiles.ensure === 'function') {
      window.ParishkarPMTiles.ensure().then(pm => {
        if (!pm || !map || map.getSource('parishkar-boundaries')) return;
        map.addSource('parishkar-boundaries', { type: 'vector', url: pm.url });
        document.dispatchEvent(new CustomEvent('kasa-pmtiles-ready', { detail: pm }));
      }).catch(() => {});
    }

    const el = document.getElementById('k-map');
    note = document.createElement('p');
    note.id = 'k-layer-note'; note.hidden = true;
    note.style.cssText = 'position:absolute;left:12px;bottom:12px;max-width:min(360px,70vw);margin:0;padding:6px 10px;border-radius:6px;font-size:12px;line-height:1.4;background:rgba(10,8,5,.85);color:#f0e6d0;z-index:5;';
    el.appendChild(note);

    inspect = document.createElement('div');
    inspect.id = 'k-layer-inspect';
    inspect.setAttribute('aria-live', 'polite');
    inspect.style.cssText = 'position:absolute;right:12px;bottom:34px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:min(340px,80vw);padding:5px 8px;border-radius:6px;font-size:11px;line-height:1.3;background:rgba(10,8,5,.86);color:#f0e6d0;border:1px solid rgba(255,255,255,.16);z-index:5;';
    inspect.innerHTML = `<span data-ins-label style="font-weight:600;">Reports</span>`
      + `<span data-ins-badge style="padding:1px 5px;border-radius:4px;font-size:10px;font-weight:600;color:#fff;background:#16a34a;">Live</span>`
      + `<span data-ins-count style="opacity:.85;"></span>`
      + `<button type="button" data-cam-tilt aria-pressed="false" title="Toggle 2D / 35° tilt" style="padding:1px 5px;border-radius:4px;border:1px solid #888;background:transparent;color:#f0e6d0;font-size:10px;cursor:pointer;">35°</button>`
      + `<button type="button" data-cam-north title="Reset North &amp; flat view" style="padding:1px 5px;border-radius:4px;border:1px solid #888;background:transparent;color:#f0e6d0;font-size:10px;cursor:pointer;">N↑</button>`;
    el.appendChild(inspect);
    inspect.querySelector('[data-cam-tilt]')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const is3D = btn.getAttribute('aria-pressed') === 'true';
      btn.setAttribute('aria-pressed', is3D ? 'false' : 'true');
      btn.style.background = is3D ? 'transparent' : '#2563eb';
      map?.easeTo({ pitch: is3D ? 0 : 35, duration: 350 });
    });
    inspect.querySelector('[data-cam-north]')?.addEventListener('click', () => {
      const tiltBtn = inspect?.querySelector('[data-cam-tilt]');
      if (tiltBtn) { tiltBtn.setAttribute('aria-pressed', 'false'); tiltBtn.style.background = 'transparent'; }
      map?.easeTo({ bearing: 0, pitch: 0, duration: 300 });
    });
    map.on('moveend', updateInspect);
    document.addEventListener('kasa-layer-data', updateInspect);
    updateInspect();

    map.on('click', 'demand-points', e => {
      const p = e.features[0].properties;
      new maplibregl.Popup({ offset: 12 }).setLngLat(e.lngLat).setHTML(`<strong>${esc(p.title)}</strong><br>To: ${esc(p.leader)}<br>${esc(p.supports)} supported<br><a href="noticeboard.html#d-${esc(p.id)}">Read it on the noticeboard →</a>`).addTo(map);
    });
    map.on('click', 'rail-trains', e => {
      const f = e.features[0];
      const [lng, lat] = f.geometry.coordinates;
      openTrainPopup(f.properties, lng, lat);
    });
    map.on('click', 'rail-stations', e => {
      const p = e.features[0].properties;
      const cityQ = encodeURIComponent(String(p.name || '').replace(/\bJN\b/ig, '').trim());
      new maplibregl.Popup({ offset: 8 }).setLngLat(e.lngLat).setHTML(
        `<strong>${esc(p.name)} (${esc(p.code)})</strong>` +
        ((p.zone || p.state) ? `<br>${esc([p.zone, p.state].filter(Boolean).join(' · '))}` : '') +
        `<br><a href="demands.html?city=${cityQ}">Station civic demands</a> · <a href="rti-letter.html?issue=${encodeURIComponent('Station civic issue at ' + p.name + ' (' + p.code + ')')}">Draft RTI</a><br><a href="https://enquiry.indianrail.gov.in/" target="_blank" rel="noopener">Live trains on NTES ↗</a>`
      ).addTo(map);
    });
    map.on('click', 'money-states-fill', e => {
      const p = e.features[0].properties;
      new maplibregl.Popup({ offset: 12 }).setLngLat(e.lngLat).setHTML(`<strong>${esc(p.state)}</strong><br>${esc(MM.LAYERS[current.slice(6)].label)}: ${esc(p.v)}<br><a href="money.html?s=${esc(p.slug)}">Open this state on Tax and spending →</a>`).addTo(map);
    });
    map.on('click', 'money-seats-fill', e => {
      const pc = String(e.features[0].properties.pc), r = mp.pc[pc];
      new maplibregl.Popup({ offset: 12 }).setLngLat(e.lngLat).setHTML(`<strong>Seat ${esc(pc)}</strong><br>` + (r ? `Spent ${cr(r.spent / 1e7)} of ${cr(r.allocated / 1e7)} (${pct(MM.seatPct(mp, pc))})` : 'Not on file (seat vacant or no MPLADS figures)') +
        `<br><a href="kasa.html?rep=pc:${esc(pc)}">MP's page</a>`).addTo(map);
    });
    map.on('click', 'nirmalya-points', e => {
      const p = e.features[0].properties;
      new maplibregl.Popup({ offset: 8 }).setLngLat(e.lngLat).setHTML(`<strong>${esc(p.name)}</strong><br>${esc(p.place)}` +
        `<br><a href="${esc(p.source)}" target="_blank" rel="noopener">Source →</a>${p.sourced ? `<br>${esc(p.sourced)}` : ''}`).addTo(map);
    });
    map.on('click', 'school-dots', e => {
      const p = e.features[0].properties;
      const code = encodeURIComponent(p.code);
      new maplibregl.Popup({ offset: 8 }).setLngLat(e.lngLat).setHTML(`<strong>${esc(p.name)}</strong><br>${esc(p.place)}<br>` +
        (p.checked ? `Score ${esc(p.score)}/${esc(p.of)}` : 'Not checked yet') +
        `<br><a href="kasa.html?school=${code}">${p.checked ? 'Check again' : 'Check this school'}</a> · <a href="kasa.html?fix=${code}">Wrong place? Fix it</a>`).addTo(map);
    });
    ['demand-points', 'rail-trains', 'rail-stations', 'school-dots', 'nirmalya-points', 'money-states-fill', 'money-seats-fill'].forEach(id => {
      map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
    });

    const sel = document.getElementById('k-layer-select');
    const qs = new URLSearchParams(location.search);
    const want = qs.get('layer') || '';
    const wantTrain = qs.get('train') || '';
    const wantLat = parseFloat(qs.get('lat'));
    const wantLng = parseFloat(qs.get('lng'));
    const wantZ = parseFloat(qs.get('z'));
    if (Number.isFinite(wantLat) && Number.isFinite(wantLng) && wantLat >= -90 && wantLat <= 90 && wantLng >= -180 && wantLng <= 180) {
      map.jumpTo({ center: [wantLng, wantLat], zoom: Number.isFinite(wantZ) ? Math.min(16, Math.max(4, wantZ)) : map.getZoom() });
    }
    if (wantTrain) {
      map.once('idle', () => {
        choose('rail');
        paintRail().then(() => runRailSearch(wantTrain)).catch(() => {});
      });
    } else if (want && want !== 'reports') {
      map.once('idle', () => choose(sel?.value || want));
    }
    map.on('moveend', () => { if (current === 'rail' || trackedTrainNo) syncUrlState(); });
  }

  document.getElementById('k-layer-select')?.addEventListener('change', e => choose(e.target.value));
  document.getElementById('k-rail-btn')?.addEventListener('click', () => choose(current === 'rail' ? 'reports' : 'rail'));
  window.KasaLayers = { mount, choose, datasets, parseCoordQuery, haversineKm, bearingDeg, parseScopedSearch, LAYER_MANIFEST, countInBounds };
})();
