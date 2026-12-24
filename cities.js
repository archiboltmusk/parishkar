/* Parishkar All-India City Hubs Directory — driven live by places/index.json */
(function(){
  'use strict';

  const H = window.ParishkarHub || {
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch])),
    fmtNum: n => (typeof n === 'number' && isFinite(n)) ? n.toLocaleString('en-IN') : '—'
  };

  async function getJson(url){
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.json();
  }

  async function boot(){
    const grid = document.getElementById('ct-hub-grid');
    if (!grid) return;
    try {
      const [idxRes, aqRes] = await Promise.allSettled([
        getJson('places/index.json'),
        getJson('places/air/openaq.json')
      ]);
      if (idxRes.status !== 'fulfilled') throw new Error('index missing');
      const idx = idxRes.value;
      const hubs = idx.hubs || [];
      const gate = idx.leaderboardGate || { minReports: 10, minWards: 3 };
      const aqBySlug = new Map();
      if (aqRes.status === 'fulfilled'){
        for (const d of (aqRes.value?.districts || [])){
          if (d?.slug && typeof d?.pm25?.value === 'number') aqBySlug.set(d.slug, d.pm25);
        }
      }

      const mappedTotal = hubs.reduce((n, h) => n + (Number(h.wardsMapped) || 0), 0);
      document.getElementById('ct-st-hubs').textContent = String(hubs.length);
      document.getElementById('ct-st-wards').textContent = H.fmtNum(mappedTotal);
      document.getElementById('ct-st-gate').textContent = `${gate.minReports} / ${gate.minWards}`;

      grid.innerHTML = hubs.map(h => {
        const mapped = Number(h.wardsMapped) || 0;
        const total = Number(h.wardsTotal) || mapped || 1;
        const pct = Math.min(100, Math.round((mapped / total) * 100));
        const pm = aqBySlug.get(h.slug);
        const aqNote = pm ? ` · PM2.5: ${pm.value.toFixed(1)} ${H.esc(pm.unit || 'µg/m³')}` : '';
        return `<div class="kl-card">
          <div class="kl-card-role">${H.esc(h.body || h.name)} <span class="kl-badge is-live" style="margin-left:.3rem">Live</span></div>
          <div class="kl-card-name">${H.esc(h.name)}</div>
          <div class="kl-card-meta">${H.fmtNum(mapped)} / ${H.fmtNum(total)} wards mapped (${pct}%)${aqNote}</div>
          <div class="kl-gate-bar" style="margin:.45rem 0"><span class="kl-gate-fill" style="width:${pct}%"></span></div>
          <div class="kl-card-links">
            <a href="${H.esc(h.page || 'kasa.html?place=' + encodeURIComponent(h.slug))}">Open Hub →</a>
            <a href="kasa.html?place=${encodeURIComponent(h.slug)}#report">Report</a>
          </div>
        </div>`;
      }).join('');
    } catch {
      grid.innerHTML = '<p class="kl-note">Could not load places/index.json right now.</p>';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
