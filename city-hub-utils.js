/* Shared helpers for Parishkar dedicated city hubs (Kolkata, future Mumbai/Delhi/Chennai/Hyderabad). */
(function(global){
  'use strict';

  const ESC_MAP = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ESC_MAP[ch]);
  const fmtNum = n => (typeof n === 'number' && isFinite(n)) ? n.toLocaleString('en-IN') : '—';
  const cleanTel = s => String(s || '').replace(/[^\d+]/g, '');

  function geomBounds(geom){
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const walk = c => {
      if (!Array.isArray(c)) return;
      if (typeof c[0] === 'number' && typeof c[1] === 'number'){
        if (c[0] < minX) minX = c[0]; if (c[0] > maxX) maxX = c[0];
        if (c[1] < minY) minY = c[1]; if (c[1] > maxY) maxY = c[1];
      } else c.forEach(walk);
    };
    walk(geom?.coordinates);
    return isFinite(minX) ? [[minX, minY], [maxX, maxY]] : null;
  }

  function pointInRing(pt, ring){
    const x = pt[0], y = pt[1];
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++){
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function pointInGeom(pt, geom){
    if (!geom) return false;
    if (geom.type === 'Polygon') return pointInRing(pt, geom.coordinates[0] || []);
    if (geom.type === 'MultiPolygon') return (geom.coordinates || []).some(p => pointInRing(pt, p[0] || []));
    return false;
  }

  function csvCell(v){
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function buildRtiUrl(opts){
    const params = new URLSearchParams();
    if (opts?.state) params.set('state', opts.state);
    if (opts?.district) params.set('district', opts.district);
    if (opts?.place) params.set('place', opts.place);
    if (opts?.ls) params.set('ls', opts.ls);
    if (opts?.ac) params.set('ac', opts.ac);
    return 'rti-letter.html?' + params.toString();
  }

  function downloadCsv(filename, header, rows){
    const lines = [header.map(csvCell).join(',')];
    for (const r of rows) lines.push(r.map(csvCell).join(','));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  global.ParishkarHub = { esc, fmtNum, cleanTel, geomBounds, pointInRing, pointInGeom, csvCell, buildRtiUrl, downloadCsv };
})(typeof window !== 'undefined' ? window : globalThis);
