(function () {
  'use strict';

  const state = {
    blocks: [],
    blocksDoc: null,
    wardsDoc: null,
    facDoc: null,
    utilDoc: null,
  };

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtNum(n) {
    if (n == null || n === '') return '—';
    const num = Number(n);
    return Number.isFinite(num) ? num.toLocaleString('en-IN') : String(n);
  }

  function setupTabs() {
    const tabs = document.querySelectorAll('.prl-tab');
    const panels = document.querySelectorAll('.prl-panel');
    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        tabs.forEach((t) => {
          const active = t === btn;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        panels.forEach((p) => {
          p.classList.toggle('is-active', p.id === `panel-${target}`);
        });
      });
    });
  }

  function renderKpis() {
    const t = state.blocksDoc && state.blocksDoc.totals ? state.blocksDoc.totals : {};
    const c = state.blocksDoc && state.blocksDoc.census2011 ? state.blocksDoc.census2011 : {};
    const jjm = state.utilDoc && state.utilDoc.jjm_district_baseline ? state.utilDoc.jjm_district_baseline : {};
    document.getElementById('kpiBlocks').textContent = t.blocks != null ? t.blocks : '—';
    document.getElementById('kpiSubdivs').textContent = t.subdivisions != null ? t.subdivisions : '—';
    document.getElementById('kpiGps').textContent = t.gram_panchayats != null ? t.gram_panchayats : '—';
    document.getElementById('kpiWards').textContent = state.wardsDoc && state.wardsDoc.total_wards ? state.wardsDoc.total_wards : '—';
    document.getElementById('kpiJjm').textContent = jjm.pct != null ? `${jjm.pct}%` : '—';
    document.getElementById('kpiPop').textContent = c.population != null ? fmtNum(c.population) : '—';
  }

  function renderBlocks() {
    const q = (document.getElementById('blockSearch').value || '').trim().toLowerCase();
    const sd = document.getElementById('subdivFilter').value;
    const em = document.getElementById('emailFilter').value;

    const filtered = state.blocks.filter((b) => {
      if (sd && b.subdivision !== sd) return false;
      const hasEmail = Boolean(b.bdo && b.bdo.email);
      if (em === 'missing' && hasEmail) return false;
      if (em === 'present' && !hasEmail) return false;
      if (q) {
        const hay = [
          b.name,
          b.subdivision,
          b.bdo && b.bdo.name,
          b.bdo && b.bdo.phone,
          b.bdo && b.bdo.email,
          ...(b.gram_panchayats || []),
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const meta = document.getElementById('blocksMeta');
    const dm = state.blocksDoc && state.blocksDoc.dm;
    meta.textContent = `Showing ${filtered.length} of ${state.blocks.length} blocks · DM: ${dm ? `${dm.name} (${dm.phone || ''})` : '—'} · Updated ${state.blocksDoc ? state.blocksDoc.updated : ''}`;

    const tbody = document.getElementById('blocksTbody');
    tbody.innerHTML = filtered.map((b) => {
      const bdo = b.bdo || {};
      const emailTag = bdo.email
        ? `<span class="prl-pill ok">${esc(bdo.email)}</span>`
        : `<span class="prl-pill">Email missing</span>`;
      const gps = (b.gram_panchayats || []).map(esc).join(', ');
      return `<tr>
        <td><strong>${esc(b.name)}</strong></td>
        <td>${esc(b.subdivision || '—')}</td>
        <td>${esc(bdo.name || '—')}<div class="prl-gps">${esc(bdo.phone || '—')}</div>${emailTag}</td>
        <td>${b.gp_count != null ? b.gp_count : '—'}</td>
        <td><div class="prl-gps">${gps || '—'}</div></td>
      </tr>`;
    }).join('');
  }

  function renderWards() {
    const doc = state.wardsDoc;
    if (!doc) return;
    document.getElementById('wardsMeta').textContent = `${doc.address || ''} · ULB ${doc.ulb_code || '—'} · GIS Area: ${doc.gis_area_sq_km_total || doc.area_sq_km || '—'} sq. km across ${doc.total_wards || '—'} wards · Census 2011 Pop: ${fmtNum(doc.census2011_population)} · ${doc.boundary_source || ''}`;
    document.getElementById('wardsTbody').innerHTML = (doc.wards || []).map((w) => {
      const popMF = (w.census2011_male != null || w.census2011_female != null)
        ? `${fmtNum(w.census2011_male)} / ${fmtNum(w.census2011_female)}`
        : '—';
      const centroid = (w.centroid_lat != null && w.centroid_lng != null)
        ? `${Number(w.centroid_lat).toFixed(4)}, ${Number(w.centroid_lng).toFixed(4)}`
        : '—';
      return `<tr>
        <td><strong>Ward ${esc(w.ward)}</strong></td>
        <td>${w.area_sq_km != null ? Number(w.area_sq_km).toFixed(3) : '—'}</td>
        <td>${fmtNum(w.census2011_pop)}</td>
        <td>${popMF}</td>
        <td><span class="prl-gps">${centroid}</span></td>
        <td>${esc(w.councillor || 'Pending official source')}${w.phone ? `<div class="prl-gps">${esc(w.phone)}</div>` : ''}</td>
        <td>${w.annual_budget_inr != null ? `₹${fmtNum(w.annual_budget_inr)}` : '—'}${w.water_schedule ? `<div class="prl-gps">${esc(w.water_schedule)}</div>` : ''}</td>
      </tr>`;
    }).join('');
  }

  function renderFacilities() {
    const doc = state.facDoc;
    if (!doc) return;
    const cat = document.getElementById('facCatFilter').value;
    const items = (doc.facilities || []).filter((f) => !cat || f.category === cat);
    document.getElementById('facMeta').textContent = `${items.length} verified anchor record(s) · Updated ${doc.updated || ''}`;
    document.getElementById('facGrid').innerHTML = items.map((f) => {
      const svcs = (f.services || []).map(esc).join(' · ');
      return `<article class="prl-card">
        <span class="prl-pill ok">${esc(f.category)}</span>
        <h3>${esc(f.name)}</h3>
        <p>${esc(f.address || '—')}</p>
        <p>Phone: ${esc(f.phone || '—')}${f.email ? ` · ${esc(f.email)}` : ''}</p>
        ${f.beds != null ? `<p>Beds: <strong>${fmtNum(f.beds)}</strong></p>` : ''}
        ${svcs ? `<p>${svcs}</p>` : ''}
        <p class="prl-meta">${esc(f.source_note || '')}</p>
      </article>`;
    }).join('');
  }

  function renderUtilities() {
    const doc = state.utilDoc;
    if (!doc) return;
    const jjm = doc.jjm_district_baseline || {};
    document.getElementById('utilMeta').textContent = `District JJM baseline: ${fmtNum(jjm.tap)} / ${fmtNum(jjm.homes)} homes (${jjm.pct != null ? jjm.pct + '%' : '—'}), WB rank ${jjm.rank_wb || '—'}/${jjm.of_wb || '—'}. Block-level cells remain blank until verified.`;
    document.getElementById('utilTbody').innerHTML = (doc.blocks || []).map((b) => {
      return `<tr>
        <td><strong>${esc(b.name)}</strong></td>
        <td>${esc(b.subdivision || '—')}</td>
        <td>${b.jjm_tap_pct != null ? `${esc(b.jjm_tap_pct)}%` : '—'}</td>
        <td>${esc(b.dry_season_water_stress || '—')}</td>
        <td>${esc(b.nearest_reservoir_or_scheme || '—')}</td>
        <td>${esc(b.wbsedcl_substation_name || '—')}${b.wbsedcl_fault_phone ? `<div class="prl-gps">${esc(b.wbsedcl_fault_phone)}</div>` : ''}</td>
      </tr>`;
    }).join('');
  }

  function exportCsv() {
    const header = ['Block', 'Subdivision', 'BDO Name', 'BDO Phone', 'BDO Email', 'GP Count', 'Gram Panchayats'];
    const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const rows = state.blocks.map((b) => [
      b.name,
      b.subdivision || '',
      (b.bdo && b.bdo.name) || '',
      (b.bdo && b.bdo.phone) || '',
      (b.bdo && b.bdo.email) || '',
      b.gp_count != null ? b.gp_count : 0,
      (b.gram_panchayats || []).join('; '),
    ].map(csvEsc).join(','));
    const csv = [header.map(csvEsc).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'purulia-blocks-170-gps.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function init() {
    setupTabs();
    function renderMplads() {
      const doc = state.mpladsDoc;
      if (!doc) return;
      const q = (document.getElementById('mpladsSearch').value || '').trim().toLowerCase();
      const band = document.getElementById('mpladsBand').value;
      const items = (doc.works || []).filter((w) => {
        if (band === '5l' && !(w.amount_inr >= 420000 && w.amount_inr <= 500000)) return false;
        if (band === '10l' && !(w.amount_inr >= 880000 && w.amount_inr <= 1000000)) return false;
        if (q) {
          const hay = `${w.work || ''} ${w.description || ''} ${w.category || ''} ${w.recommended_date || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const sum = items.reduce((acc, w) => acc + (Number(w.amount_inr) || 0), 0);
      const t = doc.totals || {};
      document.getElementById('mpladsMeta').textContent = `${items.length} of ${t.works || 0} works · ₹${(sum / 1e7).toFixed(2)} Cr shown (Total: ₹${t.total_amount_crore || 0} Cr) · MP: ${doc.mp || '—'} · Near ₹5L: ${t.near_5l_band || 0}, Near ₹10L: ${t.near_10l_band || 0}`;
      document.getElementById('mpladsTbody').innerHTML = items.map((w) => `<tr>
        <td>${esc(w.sr)}</td>
        <td><strong>${esc(w.description || w.work || '—')}</strong><div class="prl-gps">${esc(w.work || '')}</div></td>
        <td>${esc(w.category || '—')}</td>
        <td>${esc(w.recommended_date || '—')}</td>
        <td>₹${fmtNum(w.amount_inr)}</td>
      </tr>`).join('');
    }

    const [bRes, wRes, fRes, uRes, mRes] = await Promise.all([
      fetch('places/purulia_blocks.json'),
      fetch('places/purulia_wards.json'),
      fetch('places/purulia_facilities.json'),
      fetch('places/purulia_utilities.json'),
      fetch('places/purulia_mplads_works.json'),
    ]);
    state.blocksDoc = await bRes.json();
    state.wardsDoc = await wRes.json();
    state.facDoc = await fRes.json();
    state.utilDoc = await uRes.json();
    state.mpladsDoc = await mRes.json();
    state.blocks = state.blocksDoc.blocks || [];

    const subdivs = [...new Set(state.blocks.map((b) => b.subdivision).filter(Boolean))].sort();
    const sdSel = document.getElementById('subdivFilter');
    subdivs.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      sdSel.appendChild(opt);
    });

    const cats = [...new Set((state.facDoc.facilities || []).map((f) => f.category).filter(Boolean))].sort();
    const catSel = document.getElementById('facCatFilter');
    cats.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      catSel.appendChild(opt);
    });

    document.getElementById('blockSearch').addEventListener('input', renderBlocks);
    sdSel.addEventListener('change', renderBlocks);
    document.getElementById('emailFilter').addEventListener('change', renderBlocks);
    catSel.addEventListener('change', renderFacilities);
    document.getElementById('mpladsSearch').addEventListener('input', renderMplads);
    document.getElementById('mpladsBand').addEventListener('change', renderMplads);
    document.getElementById('exportBlocksCsv').addEventListener('click', exportCsv);

    renderKpis();
    renderBlocks();
    renderWards();
    renderFacilities();
    renderUtilities();
    renderMplads();
  }

  init().catch((err) => {
    const meta = document.getElementById('blocksMeta');
    if (meta) meta.textContent = `Could not load Purulia data: ${err.message}`;
  });
})();
