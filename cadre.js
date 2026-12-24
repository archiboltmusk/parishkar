(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const $ = id => document.getElementById(id);

  let allRows = [];
  let filtered = [];

  function render(){
    const q = ($('cd-q')?.value || '').trim().toLowerCase();
    const svc = $('cd-service')?.value || 'all';
    const st = $('cd-state')?.value || 'all';

    filtered = allRows.filter(o => {
      if (svc !== 'all' && o.service !== svc) return false;
      if (st !== 'all' && o.state !== st) return false;
      if (q){
        const hay = `${o.name||''} ${o.service||''} ${o.cadre||''} ${o.designation||''} ${o.placeOfPosting||''} ${o.office||''} ${o.district||''} ${o.state||''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('cd-meta').textContent = `Showing ${filtered.length} of ${allRows.length} indexed IAS & IPS officers`;
    const body = $('cd-body');
    if (!filtered.length){
      body.innerHTML = '<tr><td colspan="6" style="color:var(--text-lo);">No matching officers found.</td></tr>';
      return;
    }
    const cap = filtered.slice(0, 500);
    body.innerHTML = cap.map(o => {
      const badgeCls = o.service === 'IPS' ? 'is-ips' : 'is-ias';
      const loc = o.district ? `${esc(o.district)}, ${esc(o.state)}` : esc(o.state || '');
      const posting = o.placeOfPosting
        ? `<div>${esc(o.placeOfPosting)}</div>${o.office && o.office !== o.placeOfPosting ? `<div style="font-size:.76rem;color:var(--text-lo);margin-top:.15rem;">${esc(o.office)}</div>` : ''}`
        : '<span style="color:var(--text-lo);">Not published yet</span>';
      const src = o.sourceUrl
        ? `<a href="${esc(o.sourceUrl)}" target="_blank" rel="noopener">Official ↗</a>`
        : '<span style="color:var(--text-lo);">—</span>';
      const contact = [o.phone ? esc(o.phone) : '', o.email ? esc(o.email) : ''].filter(Boolean).join(' · ');
      return `<tr>
        <td><b>${esc(o.name)}</b>${o.batch ? `<div style="font-size:.76rem;color:var(--text-lo);">Batch ${esc(o.batch)}</div>` : ''}${contact ? `<div style="font-size:.75rem;color:var(--text-lo);">${contact}</div>` : ''}</td>
        <td><span class="au-badge ${badgeCls}">${esc(o.service)}${o.cadre ? ' · ' + esc(o.cadre) : ''}</span></td>
        <td>${esc(o.designation || '')}</td>
        <td>${posting}</td>
        <td>${loc}</td>
        <td>${src}</td>
      </tr>`;
    }).join('') + (filtered.length > 500 ? `<tr><td colspan="6" style="color:var(--text-lo);">Showing first 500 matches — narrow search or export CSV for all ${filtered.length}.</td></tr>` : '');
  }

  function exportCsv(){
    const cols = ['name', 'service', 'cadre', 'batch', 'state', 'district', 'designation', 'placeOfPosting', 'office', 'phone', 'email', 'verifiedDate', 'sourceUrl'];
    const csvEsc = v => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [cols.join(','), ...filtered.map(o => cols.map(c => csvEsc(o[c])).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'parishkar-ias-ips-postings.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  fetch('places/in/ias_ips_officers.json')
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (!data?.officers){
        $('cd-meta').textContent = 'Could not load officer dataset.';
        return;
      }
      allRows = data.officers;
      const sm = data.summary || {};
      $('cd-t-total').textContent = (sm.total ?? allRows.length).toLocaleString();
      $('cd-t-gen').textContent = `Updated ${data.generated || ''}`;
      $('cd-t-ias').textContent = (sm.ias ?? 0).toLocaleString();
      $('cd-t-ips').textContent = (sm.ips ?? 0).toLocaleString();
      $('cd-t-post').textContent = (sm.withPosting ?? 0).toLocaleString();
      $('cd-t-states').textContent = (sm.statesCovered ?? 0).toLocaleString();

      const states = [...new Set(allRows.map(o => o.state).filter(Boolean))].sort();
      const stSel = $('cd-state');
      for (const s of states){
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = `${s} (${allRows.filter(o => o.state === s).length})`;
        stSel.appendChild(opt);
      }

      ['cd-q', 'cd-service', 'cd-state'].forEach(id => $(id)?.addEventListener('input', render));
      $('cd-service')?.addEventListener('change', render);
      $('cd-state')?.addEventListener('change', render);
      $('cd-csv')?.addEventListener('click', exportCsv);
      render();
    })
    .catch(() => {
      $('cd-meta').textContent = 'Failed to load places/in/ias_ips_officers.json.';
    });
})();
