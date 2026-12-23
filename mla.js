/* Sourced West Bengal MLA directory & profile pages:
   mla.html (all 294 MLAs, searchable/filterable) · mla.html?ac=242 (single MLA dossier). */
(async function(){
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = n => n == null ? '—' : '₹' + Number(n).toLocaleString('en-IN');
  const shortInr = n => {
    if (n == null) return '—';
    const v = Number(n), abs = Math.abs(v), sign = v < 0 ? '−' : '';
    if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)} L`;
    return `${sign}₹${abs.toLocaleString('en-IN')}`;
  };
  const initials = name => String(name || 'ML').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const RANK = { cm: 'Chief Minister', cabinet: 'Cabinet Minister', mos_ic: 'MoS (Independent Charge)', mos: 'Minister of State' };

  let data;
  try {
    const r = await fetch('places/mla/west-bengal.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    data = await r.json();
  } catch (e) {
    $('mla-msg').textContent = 'Could not load places/mla/west-bengal.json.';
    return;
  }

  const seats = Object.values(data.seats || {}).sort((a, b) => a.ac - b.ac);
  const q = new URLSearchParams(location.search);
  const acParam = q.get('ac');
  const body = $('mla-body');
  const msg = $('mla-msg');
  msg.hidden = true;
  body.hidden = false;

  // Populate quick-jump dropdown
  const picker = $('mla-picker'), sel = $('mla-seat-select');
  sel.innerHTML = '<option value="">All 294 MLAs…</option>' + seats.map(s =>
    `<option value="${s.ac}">${s.ac}. ${esc(s.name)} — ${esc(s.person)}</option>`
  ).join('');
  sel.addEventListener('change', () => {
    location.href = sel.value ? `mla.html?ac=${encodeURIComponent(sel.value)}` : 'mla.html';
  });

  function renderProfile(s){
    picker.hidden = false;
    sel.value = String(s.ac);
    $('mla-back').href = 'mla.html';
    $('mla-back').textContent = '← All 294 MLAs';
    document.title = `${s.person} — MLA, ${s.name} (AC ${s.ac}) — Parishkar`;

    const av = s.photo && s.photo.url
      ? `<img class="mp-av" src="${esc(s.photo.url)}" alt="" loading="lazy">`
      : `<div class="mp-av" aria-hidden="true">${esc(initials(s.person))}</div>`;
    const creditParts = [];
    if (s.photo && s.photo.url){
      if (s.photo.author) creditParts.push(s.photo.author);
      if (s.photo.licence) creditParts.push(s.photo.licence);
      if (s.photo.page) creditParts.push('Wikimedia Commons');
    }
    const creditHtml = creditParts.length
      ? `<div class="mp-credit">${s.photo.page ? `<a href="${esc(s.photo.page)}" target="_blank" rel="noopener">Photo: ${esc(creditParts.join(' · '))}</a>` : `Photo: ${esc(creditParts.join(' · '))}`}</div>`
      : '';

    const chips = [
      `<span class="mp-chip">${esc(s.party)}</span>`,
      `<span class="mp-chip">AC ${s.ac}</span>`,
      s.district ? `<span class="mp-chip">${esc(s.district)} district</span>` : '',
      s.minister ? `<span class="mp-chip is-min">${esc(RANK[s.minister.rank] || 'Minister')}</span>` : '',
      s.affidavit && s.affidavit.serious ? `<span class="mp-chip is-warn">Serious case declared (ADR)</span>` : ''
    ].filter(Boolean).join('');

    const a = s.affidavit;
    const netWorth = a && a.assets != null && a.liab != null ? a.assets - a.liab : null;
    const growth = a && a.prevAssets != null && a.assets != null && a.prevAssets > 0
      ? Math.round((a.assets - a.prevAssets) / a.prevAssets * 100) : null;

    const minHtml = s.minister ? `
      <h2 class="mp-h">Ministerial portfolios</h2>
      <div class="mp-box">
        <div class="mp-row"><div><strong>${esc(RANK[s.minister.rank] || 'Minister')}</strong><small>Checked ${esc(data.sources.ministersChecked || data.checked)}</small></div><div class="mp-val">${(s.minister.portfolios || []).length} dept(s)</div></div>
        <div class="mp-chips">${(s.minister.portfolios || []).map(p => `<span class="mp-chip">${esc(p)}</span>`).join('')}</div>
        <p class="mp-src">Source: <a href="${esc(data.sources.ministers || '#')}" target="_blank" rel="noopener">Wikipedia — Suvendu Adhikari ministry</a></p>
      </div>` : '';

    const affHtml = a ? `
      <h2 class="mp-h">Sworn election affidavit (MyNeta / ADR)</h2>
      <div class="mp-stats">
        <div class="mp-stat"><b>${esc(shortInr(a.assets))}</b><span>Declared assets</span></div>
        <div class="mp-stat"><b>${esc(shortInr(a.liab))}</b><span>Liabilities</span></div>
        <div class="mp-stat"><b>${a.cases != null ? a.cases : '—'}</b><span>Criminal cases</span></div>
      </div>
      <div class="mp-box" style="margin-top:.75rem;">
        <div class="mp-row"><div>Net worth (assets − liabilities)</div><div class="mp-val">${esc(inr(netWorth))}</div></div>
        <div class="mp-row"><div>Education</div><div class="mp-val" style="white-space:normal;max-width:58%;">${esc(a.edu || '—')}</div></div>
        ${a.prevAssets != null ? `<div class="mp-row"><div>Previous election (${esc(a.prevElection || 'prior')})<small>${growth != null ? `${growth >= 0 ? '+' : ''}${growth}% asset change` : ''}</small></div><div class="mp-val">${esc(shortInr(a.prevAssets))}</div></div>` : ''}
        <p class="mp-src">Source: <a href="${esc(a.url)}" target="_blank" rel="noopener">MyNeta / ADR candidate affidavit</a>${a.cmp ? ` · <a href="${esc(a.cmp)}" target="_blank" rel="noopener">Asset comparison</a>` : ''} · Checked ${esc(data.sources.affidavitsChecked || data.checked)}.</p>
      </div>` : `
      <h2 class="mp-h">Sworn election affidavit</h2>
      <div class="mp-box"><p class="mp-src" style="margin:0;">No matching MyNeta affidavit on record yet for AC ${s.ac}.</p></div>`;

    const mpHtml = s.pcName ? `
      <h2 class="mp-h">Lok Sabha MP for this constituency</h2>
      <div class="mp-box">
        <div class="mp-row">
          <div><strong>${esc(s.mp || 'Vacant')}</strong><small>${esc(s.pcName)} (PC ${s.pc})${s.mpParty ? ' · ' + esc(s.mpParty) : ''}</small></div>
          <div class="mp-val"><a class="mp-btn mp-btn-sec" href="mp.html?state=west-bengal&amp;seat=${encodeURIComponent(s.pcSlug || '')}">View MP →</a></div>
        </div>
      </div>` : '';

    body.innerHTML = `
      <section class="mp-head">
        ${av}
        <div>
          <h1 class="mp-name">${esc(s.person)}</h1>
          <div class="mp-sub">MLA · ${esc(s.name)} (AC ${s.ac})${s.district ? ' · ' + esc(s.district) : ''}</div>
          <div class="mp-chips">${chips}</div>
          ${creditHtml}
        </div>
      </section>
      <div class="mp-actions">
        <button class="mp-btn" type="button" id="mla-share">Share profile</button>
        <button class="mp-btn mp-btn-sec" type="button" onclick="window.print()">Print dossier</button>
        <a class="mp-btn mp-btn-sec" href="rti-letter.html">Draft RTI (Section 6)</a>
        ${s.ac === 242 ? '<a class="mp-btn mp-btn-sec" href="ward.html">Purulia town wards →</a>' : ''}
      </div>
      ${minHtml}
      ${affHtml}
      ${mpHtml}
      <h2 class="mp-h">Contact &amp; official directory status</h2>
      <div class="mp-box">
        <p class="mp-src" style="margin:0;">Official MLA phone/email and committee details are not yet published on <a href="https://wbla.neva.gov.in/" target="_blank" rel="noopener">WBLA NeVA</a> (the member directory currently redirects back to the homepage). Use the <a href="offices.html#rti-pio-directory">Offices &amp; PIO Directory</a> or file a <a href="rti-letter.html">Section 6(1) RTI</a> for official constituency office details or MLALAD fund expenditure.</p>
      </div>`;

    $('mla-share').addEventListener('click', async () => {
      const url = location.href;
      const text = `${s.person} — MLA, ${s.name} (${s.party}), Parishkar Bengal`;
      if (navigator.share) { navigator.share({ title: text, text, url }).catch(() => {}); return; }
      try { await navigator.clipboard.writeText(url); $('mla-share').textContent = 'Copied ✓'; setTimeout(() => { $('mla-share').textContent = 'Share profile'; }, 1800); }
      catch (_) { prompt('Copy link:', url); }
    });
  }

  function renderDirectory(){
    picker.hidden = true;
    $('mla-back').href = 'kasa.html';
    $('mla-back').textContent = '← Report map';
    document.title = 'All 294 West Bengal MLAs — Parishkar';
    const parties = [...new Set(seats.map(s => s.party).filter(Boolean))].sort();
    const districts = [...new Set(seats.map(s => s.district).filter(Boolean))].sort();
    const c = data.counts || {};

    body.innerHTML = `
      <h1 class="mp-name" style="margin-bottom:.25rem;">West Bengal MLAs (2026 Assembly)</h1>
      <p class="mp-sub" style="margin-top:0;">${c.total || seats.length} seats · ${c.affidavit || 0} with sworn affidavits · ${c.minister || 0} ministers · ${c.photo || 0} with reusable portraits. Updated ${esc(data.checked)}.</p>
      <div class="mla-ctl">
        <input type="search" id="mla-q" placeholder="Search MLA, constituency, or district…" aria-label="Search MLAs">
        <select id="mla-party" aria-label="Filter by party"><option value="">All parties</option>${parties.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('')}</select>
        <select id="mla-dist" aria-label="Filter by district"><option value="">All districts</option>${districts.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}</select>
        <select id="mla-flag" aria-label="Filter by role"><option value="">All MLAs</option><option value="min">Ministers only</option><option value="photo">With photo</option><option value="serious">Serious case (ADR)</option></select>
      </div>
      <div class="mp-src" id="mla-count" style="margin:0 0 .7rem;"></div>
      <div class="mla-grid" id="mla-grid"></div>`;

    const draw = () => {
      const term = ($('mla-q').value || '').trim().toLowerCase();
      const pf = $('mla-party').value, df = $('mla-dist').value, ff = $('mla-flag').value;
      const list = seats.filter(s => {
        if (pf && s.party !== pf) return false;
        if (df && s.district !== df) return false;
        if (ff === 'min' && !s.minister) return false;
        if (ff === 'photo' && !(s.photo && s.photo.url)) return false;
        if (ff === 'serious' && !(s.affidavit && s.affidavit.serious)) return false;
        if (!term) return true;
        return `${s.ac} ${s.name} ${s.person} ${s.party} ${s.district}`.toLowerCase().includes(term);
      });
      $('mla-count').textContent = `Showing ${list.length} of ${seats.length} MLAs`;
      $('mla-grid').innerHTML = list.map(s => {
        const av = s.photo && s.photo.url
          ? `<img class="mla-card-av" src="${esc(s.photo.url)}" alt="" loading="lazy">`
          : `<div class="mla-card-av" aria-hidden="true">${esc(initials(s.person))}</div>`;
        const assets = s.affidavit && s.affidavit.assets != null ? ` · ${shortInr(s.affidavit.assets)}` : '';
        return `<a class="mla-card" href="mla.html?ac=${s.ac}">${av}<div>
          <div class="mla-card-n">${esc(s.person)}</div>
          <div class="mla-card-s">${s.ac}. ${esc(s.name)} · ${esc(s.party)}${esc(assets)}</div>
          ${s.minister ? `<span class="mla-badge">${esc(RANK[s.minister.rank] || 'Minister')}</span>` : ''}
        </div></a>`;
      }).join('');
    };
    ['mla-q', 'mla-party', 'mla-dist', 'mla-flag'].forEach(id => $(id).addEventListener('input', draw));
    draw();
  }

  const hit = acParam && seats.find(s => String(s.ac) === acParam.trim());
  if (hit) renderProfile(hit);
  else renderDirectory();
})();
