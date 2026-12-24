/* All-India Asset-Jump & Serious-Case Anomaly Audit (audit.html).
   Powered by places/in/anomaly_audit.json — verified MyNeta/ADR sworn affidavits only. */
(async function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeHttpUrl = u => /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
  const safeHref = h => { const s = String(h || '').trim(); return (/^(?:https?:\/\/|\/|[a-z0-9._-]+\.html)/i.test(s) && !/^javascript:/i.test(s)) ? s : '#'; };
  const shortInr = n => {
    if (n == null || isNaN(n)) return '—';
    const v = Number(n), abs = Math.abs(v), sign = v < 0 ? '−' : '';
    if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)} L`;
    return `${sign}₹${abs.toLocaleString('en-IN')}`;
  };
  const fmtPct = p => {
    if (p == null || isNaN(p)) return '—';
    const sign = p >= 0 ? '+' : '';
    return `${sign}${p >= 1000 ? Math.round(p).toLocaleString('en-IN') : p.toFixed(1)}%`;
  };

  let data;
  try {
    const r = await fetch('places/in/anomaly_audit.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    data = await r.json();
  } catch (e) {
    $('au-meta').textContent = 'Could not load places/in/anomaly_audit.json';
    $('au-body').innerHTML = '<tr><td colspan="7" style="color:var(--text-lo);">Audit data unavailable.</td></tr>';
    return;
  }

  const t = data.totals || {};
  $('au-t-aff').textContent = Number(t.affidavits || 0).toLocaleString('en-IN');
  $('au-t-aff-s').textContent = `${t.mp || 0} MPs · ${Number(t.mla || 0).toLocaleString('en-IN')} MLAs`;
  $('au-t-rec').textContent = Number(t.recontests || 0).toLocaleString('en-IN');
  $('au-t-100').textContent = Number(t.jump100 || 0).toLocaleString('en-IN');
  $('au-t-300').textContent = Number(t.jump300 || 0).toLocaleString('en-IN');
  $('au-t-ser').textContent = Number(t.serious || 0).toLocaleString('en-IN');
  $('au-t-ser-s').textContent = `${t.withCases || 0} with any declared case`;
  $('au-meta').textContent = `${t.states || 0} states/UTs · generated ${data.generated || ''}`;

  const rows = Array.isArray(data.rows) ? data.rows : [];
  const states = Array.isArray(data.states) ? data.states : [];
  const parties = [...new Set(rows.map(r => r.p).filter(Boolean))].sort();

  const stSel = $('au-state');
  stSel.innerHTML = '<option value="">All states &amp; UTs</option>' +
    states.map(s => `<option value="${esc(s.slug)}">${esc(s.name)} (${s.affidavits})</option>`).join('');
  const ptSel = $('au-party');
  ptSel.innerHTML = '<option value="">All parties</option>' +
    parties.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('');

  const qParams = new URLSearchParams(location.search);
  if (qParams.get('view')) $('au-view').value = qParams.get('view');
  if (qParams.get('role')) $('au-role').value = qParams.get('role');
  if (qParams.get('state')) $('au-state').value = qParams.get('state');
  if (qParams.get('party')) $('au-party').value = qParams.get('party');
  if (qParams.get('q')) $('au-q').value = qParams.get('q');

  let limit = 100;
  let lastFiltered = [];

  function getFiltered() {
    const view = $('au-view').value;
    const role = $('au-role').value;
    const st = $('au-state').value;
    const party = $('au-party').value;
    const term = ($('au-q').value || '').trim().toLowerCase();

    const list = rows.filter(r => {
      if (role && r.r !== role) return false;
      if (st && r.s !== st) return false;
      if (party && r.p !== party) return false;
      if (view === 'pct' || view === 'delta' || view === 'recontest') {
        if (r.pct == null) return false;
      } else if (view === 'serious') {
        if (!r.sr) return false;
      } else if (view === 'cases') {
        if (!r.cs || r.cs <= 0) return false;
      }
      if (term && !(`${r.n} ${r.c} ${r.sn} ${r.p} ${r.r}`).toLowerCase().includes(term)) return false;
      return true;
    });

    if (view === 'delta') list.sort((a, b) => (b.d ?? -1e18) - (a.d ?? -1e18));
    else if (view === 'assets') list.sort((a, b) => (b.a ?? -1) - (a.a ?? -1));
    else if (view === 'cases' || view === 'serious') list.sort((a, b) => (b.cs - a.cs) || (b.sr - a.sr) || ((b.a ?? -1) - (a.a ?? -1)));
    else list.sort((a, b) => (b.pct ?? -1e9) - (a.pct ?? -1e9));
    return list;
  }

  function render(resetLimit) {
    if (resetLimit) limit = 100;
    lastFiltered = getFiltered();
    const shown = lastFiltered.slice(0, limit);
    $('au-count').textContent = `Showing ${shown.length.toLocaleString('en-IN')} of ${lastFiltered.length.toLocaleString('en-IN')} matching sworn affidavits`;

    if (!shown.length) {
      $('au-body').innerHTML = '<tr><td colspan="7" style="color:var(--text-lo);">No matching affidavits for these filters.</td></tr>';
      $('au-more').innerHTML = '';
      return;
    }

    $('au-body').innerHTML = shown.map(r => {
      const pctCls = r.pct != null && r.pct >= 100 ? ' is-warn' : '';
      const serBadge = r.sr ? ' <span class="au-badge is-warn">Serious (ADR)</span>' : '';
      return `<tr>
        <td><div style="font-weight:700;">${esc(r.n)}</div><div style="font-size:.78rem;color:var(--text-md);margin-top:.1rem;">${esc(r.p || '—')}</div></td>
        <td><span class="au-badge${r.r === 'MP' ? ' is-mp' : ''}">${esc(r.r)}</span> ${esc(r.c)}<div style="font-size:.78rem;color:var(--text-lo);margin-top:.12rem;">${esc(r.sn)}</div></td>
        <td class="au-num">${esc(shortInr(r.a))}</td>
        <td class="au-num">${r.pa != null ? `${esc(shortInr(r.pa))}${r.pe ? `<div style="font-size:.72rem;color:var(--text-lo);">${esc(r.pe)}</div>` : ''}` : '—'}</td>
        <td class="au-num">${r.pct != null ? `<span class="au-badge${pctCls}">${esc(fmtPct(r.pct))}</span><div style="font-size:.72rem;color:var(--text-lo);margin-top:.12rem;">${esc(shortInr(r.d))}</div>` : '—'}</td>
        <td class="au-num"><b>${r.cs}</b>${serBadge}</td>
        <td style="white-space:nowrap;font-size:.82rem;"><a href="${esc(safeHref(r.h))}">Dossier →</a>${safeHttpUrl(r.u) ? ` · <a href="${esc(safeHttpUrl(r.u))}" target="_blank" rel="noopener noreferrer">MyNeta ↗</a>` : ''}</td>
      </tr>`;
    }).join('');

    $('au-more').innerHTML = lastFiltered.length > shown.length
      ? `<button type="button" class="au-btn is-sec" id="au-more-btn">Show more (${(lastFiltered.length - shown.length).toLocaleString('en-IN')} left)</button>`
      : '';
    const mb = $('au-more-btn');
    if (mb) mb.addEventListener('click', () => { limit += 100; render(false); });
  }

  // State-by-state summary
  const stBody = $('au-state-body');
  const sortedStates = [...states].sort((a, b) => (b.jump100 - a.jump100) || (b.serious - a.serious));
  stBody.innerHTML = sortedStates.map(s => {
    const pctSer = s.affidavits ? Math.round(s.serious / s.affidavits * 100) : 0;
    return `<tr>
      <td><a href="#au-screener" data-st="${esc(s.slug)}">${esc(s.name)}</a></td>
      <td class="au-num">${s.affidavits}</td>
      <td class="au-num">${s.recontests}</td>
      <td class="au-num">${s.jump100}</td>
      <td class="au-num">${s.serious}</td>
      <td class="au-num">${pctSer}%</td>
    </tr>`;
  }).join('');
  stBody.addEventListener('click', e => {
    const a = e.target.closest('a[data-st]');
    if (!a) return;
    $('au-state').value = a.dataset.st;
    render(true);
  });

  // CSV export
  const csvBtn = $('au-csv');
  if (csvBtn) {
    csvBtn.addEventListener('click', () => {
      const cell = v => {
        let s = String(v == null ? '' : v);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      const header = 'role,name,party,state,constituency,assets_inr,liabilities_inr,prev_assets_inr,prev_election,pct_change,abs_delta_inr,criminal_cases,serious_adr,myneta_url';
      const lines = lastFiltered.map(r => [
        cell(r.r), cell(r.n), cell(r.p), cell(r.sn), cell(r.c),
        r.a ?? '', r.l ?? '', r.pa ?? '', cell(r.pe), r.pct ?? '', r.d ?? '',
        r.cs, r.sr ? 'true' : 'false', cell(r.u)
      ].join(','));
      const blob = new Blob(['\ufeff' + [header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `parishkar-affidavit-audit-${data.generated || 'latest'}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    });
  }

  ['au-q', 'au-view', 'au-role', 'au-state', 'au-party'].forEach(id => {
    $(id).addEventListener('input', () => render(true));
  });
  render(true);

  // National Pattern & Disclosure Gap Index (evidence-only, SHA-verified snapshot)
  fetch('data/national-risk-index.json')
    .then(r => r.ok ? r.json() : null)
    .then(idx => {
      if (!idx || !Array.isArray(idx.states) || !idx.states.length) return;
      const sec = $('au-risk-index');
      const body = $('au-risk-body');
      const meta = $('au-risk-meta');
      const note = $('au-risk-note');
      if (!sec || !body) return;

      const day = String(idx.generated_at || '').slice(0, 10);
      const rs = idx.radar_snapshot || {};
      if (meta) {
        meta.textContent = `${idx.state_count} states/UTs · radar screened ${rs.total_screened || 0} (${rs.high_risk_count || 0} high-risk) · ${day}`;
      }
      if (note) {
        const w = (idx.formula && idx.formula.weights) || {};
        note.textContent = `${idx.safety_note || ''} Formula: ${Math.round((w.asset_jump_100pct || 0) * 100)}% asset jump ≥100% + ${Math.round((w.serious_criminal_cases || 0) * 100)}% serious cases + ${Math.round((w.disclosure_gap_ratio || 0) * 100)}% disclosure gap ratio.`;
      }

      body.innerHTML = idx.states.slice(0, 8).map(s => {
        const gaps = Array.isArray(s.missing_disclosure_fields) && s.missing_disclosure_fields.length
          ? s.missing_disclosure_fields.map(g => g.replace(/_covered$/, '').replace(/_/g, ' ')).join(', ')
          : 'Complete';
        const scoreColor = s.risk_score >= 30 ? 'color:var(--pk-accent,#dc2626);font-weight:700;' : 'font-weight:600;';
        return `<tr style="border-bottom:1px solid rgba(128,128,128,0.16);">
          <td style="padding:6px 8px;"><a href="#au-screener" data-risk-st="${esc(s.slug)}" style="font-weight:600;text-decoration:underline;color:inherit;">${esc(s.name)}</a></td>
          <td style="padding:6px 8px;text-align:right;font-variant-numeric:tabular-nums;${scoreColor}">${s.risk_score.toFixed(1)}</td>
          <td style="padding:6px 8px;text-align:right;font-variant-numeric:tabular-nums;">${s.jump100_rate_pct}%</td>
          <td style="padding:6px 8px;text-align:right;font-variant-numeric:tabular-nums;">${s.serious_cases_rate_pct}%</td>
          <td style="padding:6px 8px;font-size:0.78rem;opacity:0.85;">${esc(gaps)}</td>
        </tr>`;
      }).join('');

      body.addEventListener('click', e => {
        const a = e.target.closest('a[data-risk-st]');
        if (!a || !$('au-state')) return;
        $('au-state').value = a.dataset.riskSt;
        render(true);
      });

      sec.hidden = false;
    })
    .catch(() => {});
})();
