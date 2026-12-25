/* One page per ward: ward.html?ward=7 (Purulia town) · ward.html?block=Arsha (villages in a block).
   Only that area's reports, who answers for them, and numbers counted from the public record. */
(async function(){
  const COLUMNS = 'id,created_at,lat,lng,seen_on_site,ward_no,category,severity,status,landmark,resolved_at,resolution_method,sla_days,is_duplicate,area_kind,block_name';
  const DAY = 86400000;
  const cfg = window.KASA_CONFIG || {}, city = window.KASA_CITY || {};
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const L = (window.KASA_I18N && window.KASA_I18N.en) || {};
  const cat = k => L['cat_' + k] || k;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  const fmt = d => new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
  const link = r => `kasa.html?report=${encodeURIComponent(r.id)}`;
  const days = n => n < 1 ? 'under a day' : n === 1 ? '1 day' : n + ' days';

  const q = new URLSearchParams(location.search);
  const blocks = [...new Set([...(city.constituencies || []).flatMap(c => c.blocks || []), ...Object.keys(city.splitBlocks || {})])].sort();
  let area = q.get('block') ? { kind: 'block', id: q.get('block') } : { kind: 'ward', id: Number(q.get('ward')) || 1 };

  const [rep, wardRes, replyRes] = await Promise.all([
    sb.from('kasa_public_reports').select(COLUMNS).order('created_at', { ascending: false }).limit(5000),
    sb.from('wards').select('ward_no,councillor_name,party').order('ward_no'),
    sb.from('kasa_public_replies').select('report_id,created_at').limit(5000)
  ]);
  if (rep.error){ set('an-updated', 'Could not load the data. Please try again later.'); return; }
  const all = (rep.data || []).filter(r => !r.is_duplicate);
  const wards = wardRes.data || [];
  // First public reply per report (right of reply: an official answering on the record).
  const firstReply = new Map();
  for (const x of replyRes.data || []){
    const k = String(x.report_id), t = Date.parse(x.created_at);
    if (!firstReply.has(k) || t < firstReply.get(k)) firstReply.set(k, t);
  }
  if (area.kind === 'ward' && wards.length && !wards.some(w => w.ward_no === area.id)) area.id = wards[0].ward_no;
  if (area.kind === 'block'){
    const b = blocks.find(x => x.toLowerCase() === area.id.toLowerCase());
    area = b ? { kind: 'block', id: b } : { kind: 'ward', id: 1 };
  }

  // Outlines for the endpaper map: the same boundary files the report map draws.
  const shapes = {};
  await Promise.all([['ward', city.wardsGeojson], ['block', city.blocksGeojson]].map(async ([k, f]) => {
    try { const r = f && await fetch(f); shapes[k] = r && r.ok ? (await r.json()).features || [] : []; } catch (e) { shapes[k] = []; }
  }));
  // Border fixes approved by a moderator replace the shipped outline; the change is noted under the links.
  let borderHistory = [];
  if (area.kind === 'ward') {
    BoundaryLive.apply({ features: shapes.ward }, await BoundaryLive.rows('purulia', sb));
    borderHistory = await BoundaryLive.history('purulia', sb);
  }
  const borderLine = () => BoundaryLive.note(borderHistory, area.kind === 'ward' ? area.id : null);

  /* Endpaper: the area drawn ligne claire (flat paper, one ink line) with every report as a dot,
     like the map pages inside an album cover. Projection: plain lng/lat scaled by cos(latitude). */
  function endpaper(place, rows){
    const f = (shapes[area.kind] || []).find(x => area.kind === 'ward'
      ? Number(x.properties.ward) === area.id
      : String(x.properties.block || '').toLowerCase() === area.id.toLowerCase());
    if (!f) return `<p>No outline on file for ${esc(place)}.</p>`;
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    const pts = polys.flat(2);
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const k = Math.cos((y0 + y1) / 2 * Math.PI / 180), W = 400, H = 300, pad = 28;
    const s = Math.min((W - 2 * pad) / ((x1 - x0) * k || 1), (H - 2 * pad - 24) / ((y1 - y0) || 1));
    const ox = (W - (x1 - x0) * k * s) / 2, oy = 24 + (H - 24 - (y1 - y0) * s) / 2;
    const P = ([x, y]) => [(ox + (x - x0) * k * s).toFixed(1), (oy + (y1 - y) * s).toFixed(1)];
    const d = polys.map(poly => poly.map(ring => 'M' + ring.map(c => P(c).join(' ')).join('L') + 'Z').join('')).join('');
    const colour = r => r.status === 'resolved' ? '#5a9e5a' : overdue(r) ? '#d9534f' : '#e0a14a';
    const dots = rows.filter(r => r.lat != null && r.lng != null && r.lng >= x0 && r.lng <= x1 && r.lat >= y0 && r.lat <= y1)
      .sort((a, b) => (a.status === 'resolved') - (b.status === 'resolved'))
      .map(r => { const [cx, cy] = P([r.lng, r.lat]); return `<a href="case.html?id=${encodeURIComponent(r.id)}"><title>${esc(cat(r.category))}${r.landmark ? ', ' + esc(r.landmark) : ''}</title><circle cx="${cx}" cy="${cy}" r="5.5" fill="${colour(r)}"/></a>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of ${esc(place)} with ${rows.length} reports"><g stroke="#1a1410" stroke-width="2" stroke-linejoin="round">
      <rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="#f3ead6"/><rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="none" stroke-width="1" stroke-dasharray="4 3"/>
      <path d="${d}" fill="#fbf7ee" fill-rule="evenodd"/>
      <rect x="16" y="16" width="${Math.min(220, 18 + place.length * 9)}" height="26" fill="#fbf7ee"/>
      <g transform="translate(${W - 30} 34)"><path d="M0 -14L6 6L0 2L-6 6Z" fill="#1a1410"/></g>${dots}</g>
      <text x="26" y="34" font-family="Georgia,serif" font-size="15" font-weight="700" fill="#1a1410">${esc(place)}</text>
      <text x="${W - 30}" y="${58}" text-anchor="middle" font-family="Georgia,serif" font-size="11" font-weight="700" fill="#1a1410">N</text></svg>
      <div class="wd-key"><span><i style="background:#e0a14a"></i>waiting</span><span><i style="background:#d9534f"></i>overdue</span><span><i style="background:#5a9e5a"></i>fixed</span></div>
      <p>Outline: ${esc(area.kind === 'ward' ? city.wardsGeojson : city.blocksGeojson)}, the boundary the report map uses. <a href="add-town.html?fix=purulia${area.kind === 'ward' ? '&amp;ward=' + encodeURIComponent(area.id) : ''}">Border wrong?</a></p>`;
  }

  const sel = $('wd-area');
  sel.innerHTML = '<optgroup label="Purulia town">' + wards.map(x => `<option value="ward:${x.ward_no}">Ward ${x.ward_no}${x.councillor_name ? ' · ' + esc(x.councillor_name) : ''}</option>`).join('')
    + '</optgroup><optgroup label="Villages, by block">' + blocks.map(b => `<option value="block:${esc(b)}">${esc(b)} block</option>`).join('') + '</optgroup>';

  const inArea = r => area.kind === 'ward'
    ? r.area_kind !== 'rural' && Number(r.ward_no) === area.id
    : r.area_kind === 'rural' && (r.block_name || '').toLowerCase() === area.id.toLowerCase();
  const age = r => (Date.now() - Date.parse(r.created_at)) / DAY;
  const overdue = r => r.status !== 'resolved' && age(r) > (r.sla_days || 7);

  function render(){
    const mine = all.filter(inArea);
    const open = mine.filter(r => r.status !== 'resolved');
    const fixed = mine.filter(r => r.status === 'resolved');
    const late = open.filter(overdue);
    const timed = fixed.filter(r => r.resolved_at);
    const avgFix = timed.length ? Math.round(timed.reduce((n, r) => n + (Date.parse(r.resolved_at) - Date.parse(r.created_at)) / DAY, 0) / timed.length) : null;
    const replied = mine.filter(r => firstReply.has(String(r.id)));
    const place = area.kind === 'ward' ? `Ward ${area.id}` : `${area.id} block`;

    document.title = `${place}, on the record — Parishkar Bengal`;
    const pct = mine.length ? Math.round((fixed.length / mine.length) * 100) : null;
    set('wd-place', place);
    const placeEl = $('wd-place');
    if (placeEl && pct !== null){
      let pill = document.getElementById('wd-pct-pill');
      if (!pill){
        pill = document.createElement('span');
        pill.id = 'wd-pct-pill';
        pill.style.cssText = 'display:inline-block;margin-left:.6rem;padding:.18rem .58rem;border-radius:999px;font-size:.78rem;font-weight:700;vertical-align:middle;';
        placeEl.insertAdjacentElement('afterend', pill);
      }
      pill.textContent = `${pct}% resolved`;
      pill.style.background = pct >= 50 ? 'rgba(22,163,74,.14)' : 'rgba(220,38,38,.12)';
      pill.style.color = pct >= 50 ? '#15803d' : '#dc2626';
    }
    set('an-updated', 'Updated ' + new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }));

    if (area.kind === 'ward'){
      const w = wards.find(x => x.ward_no === area.id) || {};
      set('wd-rep-l', 'Councillor, ' + place);
      set('wd-rep-n', w.councillor_name || 'No councillor on record');
      $('wd-rep-s').innerHTML = (w.party ? esc(w.party) + ' · ' : '') + 'Purulia Municipality · <a href="municipality.html">Who runs the municipality</a>';
    } else {
      const c = (city.constituencies || []).find(x => (x.blocks || []).includes(area.id));
      set('wd-rep-l', 'Who answers here');
      set('wd-rep-n', 'The gram panchayat, then the block office');
      $('wd-rep-s').innerHTML = c ? `MLA: ${esc(c.mla.name)} (${esc(c.mla.party)}), ${esc(c.name)}` : '';
    }
    set('wd-replied', mine.length ? `${replied.length} of ${mine.length}` : '—');
    const replyDays = replied.map(r => Math.max(0, (firstReply.get(String(r.id)) - Date.parse(r.created_at)) / DAY));
    set('wd-replied-s', replied.length
      ? `reports answered on the record, first reply after ${days(Math.round(replyDays.reduce((a, b) => a + b, 0) / replyDays.length))} on average`
      : 'reports answered on the record');

    set('t-total', mine.length); set('t-open', open.length); set('t-overdue', late.length);
    set('t-rate', mine.length ? Math.round(fixed.length / mine.length * 100) + '%' : '—');
    set('t-rate-s', `${fixed.length} of ${mine.length} reports`);
    const avgWait = open.length ? Math.round(open.reduce((n, r) => n + age(r), 0) / open.length) : null;
    set('t-wait', avgWait == null ? '—' : avgWait);
    set('t-days', avgFix == null ? '—' : avgFix);

    const list = (id, rows, line, empty) => { $(id).innerHTML = rows.length
      ? rows.map(r => `<li><a href="${link(r)}">${esc(cat(r.category))}${r.landmark ? ' · ' + esc(r.landmark) : ''}</a>${line(r)}</li>`).join('')
      : `<li><small>${esc(empty)}</small></li>`; };
    list('wd-waiting', [...open].sort((a, b) => overdue(b) - overdue(a) || Date.parse(a.created_at) - Date.parse(b.created_at)),
      r => `<small class="wd-badge ${overdue(r) ? 'is-late' : 'is-wait'}">${days(Math.floor(age(r)))} waiting${overdue(r) ? ' · overdue' : ''}</small>`,
      `Nothing waiting in ${place}.`);
    list('wd-fixed', [...fixed].sort((a, b) => Date.parse(b.resolved_at || 0) - Date.parse(a.resolved_at || 0)).slice(0, 20),
      r => `<small class="wd-badge is-ok">${r.resolved_at ? 'fixed in ' + days(Math.round((Date.parse(r.resolved_at) - Date.parse(r.created_at)) / DAY)) + ' · ' + fmt(r.resolved_at) : 'fixed'}</small>`,
      'Nothing fixed here yet.');

    // Four chapters every report goes through; each count is from the public record.
    const seen = mine.filter(r => Number(r.seen_on_site) > 0);
    $('wd-chapters').innerHTML = [
      ['I', 'Spotted', mine.length, 'reported with a live photo and GPS'],
      ['II', 'Seen again', seen.length, 'confirmed by someone standing at the spot'],
      ['III', 'Answered', replied.length, 'answered on the record by an office or leader'],
      ['IV', 'Fixed', fixed.length, 'passed the fix checks']
    ].map(([n, t, c, s]) => `<li><span class="wd-chap-n">${n}</span><div><b>${t}</b><small>${s}</small></div><span class="wd-chap-c">${c} of ${mine.length}</span>
      <span class="wd-chap-bar" aria-hidden="true"><i style="width:${mine.length ? Math.round(c / mine.length * 100) : 0}%"></i></span></li>`).join('');
    $('wd-endpaper').innerHTML = endpaper(place, mine);

    // No reports yet: actionable zero-state card instead of a page of zeros.
    $('wd-empty').hidden = !!mine.length;
    $('wd-tiles').hidden = $('wd-grid').hidden = !mine.length;
    if (!mine.length){
      const mapHref = area.kind === 'ward' ? `kasa.html?ward=${area.id}` : 'kasa.html?report=new';
      $('wd-empty').innerHTML = `<div class="pk-zero-card">
        <div class="pk-zero-title">No reports filed in ${esc(place)} yet</div>
        <p class="pk-zero-sub">Start the public record for your neighbourhood with a live GPS photo — no login required, takes about 30 seconds.</p>
        <div class="pk-zero-actions">
          <a class="pk-zero-btn is-primary" href="${esc(mapHref)}">📷 File first photo report</a>
          <a class="pk-zero-btn" href="rti-letter.html">Request tender info (RTI)</a>
          <a class="pk-zero-btn" href="analytics.html">View active Purulia wards →</a>
        </div>
      </div>`;
    }

    const p = new URLSearchParams({ [area.kind]: area.id });
    $('wd-links').innerHTML = [
      [`kasa.html?${area.kind === 'ward' ? 'ward=' + area.id : ''}`, 'See it on the map'],
      [`digest.html?${p}`, 'This week in ' + place],
      area.kind === 'ward' && [`communities.html?ward=${area.id}`, 'Volunteer groups here'],
      area.kind === 'ward' && ['municipality.html', 'Where the money goes'],
      area.kind === 'ward' && [`add-town.html?fix=purulia&ward=${area.id}`, 'Border wrong? Suggest a fix'],
      [`poster.html?${p}`, 'Print a poster for ' + place]
    ].filter(Boolean).map(([h, l]) => `<a href="${esc(h)}">${esc(l)} →</a>`).join('');
    $('wd-border').innerHTML = borderLine();
    sel.value = `${area.kind}:${area.id}`;
    history.replaceState(null, '', '?' + p);
    loadPriorities();
    renderContractors(place);
    renderRepCards(place);
    renderAgingBuckets(open, mine);
    buildLetter(place, open, late);
    render.summary = `${place}, Purulia: ${open.length} unresolved (${late.length} overdue), ${fixed.length} of ${mine.length} fixed. See every report, or report one:`;
  }

  // Representative avatar cards (alt="" avoids duplicated screen-reader names) +
  // verified municipal escalation actions strictly from city.js.
  function renderRepCards(place){
    const box = $('wd-rep-cards');
    if (!box) return;
    const reps = city.reps || {};
    const cards = [];
    if (area.kind === 'ward' && reps.chairman){
      cards.push({ name: reps.chairman.name, role: 'Chairperson · Purulia Municipality', party: reps.chairman.party, photo: reps.chairman.photo, initials: reps.chairman.initials || 'CM', link: 'municipality.html', linkText: 'Municipality profile →' });
    }
    if (area.kind === 'ward' && reps.mla){
      cards.push({ name: reps.mla.name, role: 'MLA · Purulia', party: reps.mla.party, photo: reps.mla.photo, initials: reps.mla.initials || 'ML', link: 'mla.html?ac=242', linkText: 'Full MLA profile →' });
    }
    const blockSeat = area.kind === 'block' ? (city.constituencies || []).find(x => (x.blocks || []).includes(area.id)) : null;
    if (area.kind === 'block' && blockSeat && blockSeat.mla){
      cards.push({ name: blockSeat.mla.name, role: `MLA · ${blockSeat.name}`, party: blockSeat.mla.party, initials: (blockSeat.mla.name || 'ML').split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase(), link: `mla.html?ac=${encodeURIComponent(blockSeat.no)}`, linkText: 'Full MLA profile →' });
    }
    const lsName = area.kind === 'block'
      ? ((blockSeat && blockSeat.lokSabha) || (city.splitBlocks && city.splitBlocks[area.id] && city.splitBlocks[area.id].lokSabha) || 'Purulia')
      : 'Purulia';
    const lsEntry = city.lokSabha && city.lokSabha[lsName];
    const mpObj = lsEntry && typeof lsEntry.mp === 'string' ? reps[lsEntry.mp] : (lsEntry && lsEntry.mp) || reps.mp;
    if (mpObj){
      const mpInit = mpObj.initials || (mpObj.name || 'MP').split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase();
      cards.push({ name: mpObj.name, role: `MP · ${lsName} (Lok Sabha)`, party: mpObj.party, photo: mpObj.photo, photoCredit: mpObj.photoCredit, photoUrl: mpObj.photoUrl, initials: mpInit, link: 'promises.html', linkText: 'MP record →' });
    }
    const repHtml = cards.map(c => {
      const av = c.photo
        ? `<img class="wd-avatar" src="${esc(c.photo)}" alt="" loading="lazy">`
        : `<div class="wd-avatar wd-avatar-fallback" aria-hidden="true">${esc(c.initials)}</div>`;
      const target = c.ext ? ' target="_blank" rel="noopener"' : '';
      const credit = c.photo && c.photoCredit
        ? (c.photoUrl
          ? `<div class="wd-rcard-meta" style="font-size:11px;opacity:0.8"><a href="${esc(c.photoUrl)}" target="_blank" rel="noopener">Photo: ${esc(c.photoCredit)}</a></div>`
          : `<div class="wd-rcard-meta" style="font-size:11px;opacity:0.8">Photo: ${esc(c.photoCredit)}</div>`)
        : '';
      return `<article class="wd-rcard">${av}<div class="wd-rcard-body"><div class="wd-rcard-name">${esc(c.name)}</div><div class="wd-rcard-meta">${esc(c.party || '')}${c.party ? ' · ' : ''}${esc(c.role)}</div>${credit}<a class="wd-rcard-link" href="${esc(c.link)}"${target}>${esc(c.linkText)}</a></div></article>`;
    }).join('');
    const phone = city.municipalityPhone;
    const email = city.municipalityEmail;
    const xHandle = city.mlaTwitterHandle;
    const escChips = [];
    if (area.kind === 'ward' && phone){
      escChips.push(`<a class="wd-esc-chip is-primary" href="tel:+${esc(phone)}">📞 Call Municipality</a>`);
      escChips.push(`<a class="wd-esc-chip" href="https://wa.me/${esc(phone)}" target="_blank" rel="noopener">💬 WhatsApp</a>`);
    }
    if (area.kind === 'ward' && email){
      escChips.push(`<a class="wd-esc-chip" href="mailto:${esc(email)}">✉ Email Municipality</a>`);
    }
    if (area.kind === 'ward' && xHandle){
      const msg = encodeURIComponent(`Hi @${xHandle}, tracking open civic reports in ${place}, Purulia on Parishkar: ${location.href}`);
      escChips.push(`<a class="wd-esc-chip" href="https://x.com/intent/tweet?text=${msg}" target="_blank" rel="noopener">↗ Post on X</a>`);
    }
    escChips.push(`<a class="wd-esc-chip" href="offices.html#rti-pio-directory">PIO Directory</a>`);
    const note = area.kind === 'ward'
      ? `Ward engineer / sanitary inspector phone not published yet — <a href="rti-letter.html">request via RTI</a>.`
      : `Direct BDO phone &amp; email are listed in the <a href="offices.html#rti-pio-directory">Offices &amp; PIO Directory</a>.`;
    box.innerHTML = repHtml + `<article class="wd-rcard" style="display:block;"><div class="wd-rcard-meta" style="text-transform:uppercase;">Officer Escalation Desk</div><div class="wd-esc-bar">${escChips.join('')}</div><div class="wd-esc-note">${note}</div></article>`;
  }

  // Wait-time buckets + severity counts for open backlog + 12-week "Reported per week" chart.
  function renderAgingBuckets(open, allArea){
    const card = $('wd-aging-card'), bBox = $('wd-buckets'), sBox = $('wd-sev-row'), wBox = $('wd-weekly');
    if (!card || !bBox || !sBox) return;
    const rows = Array.isArray(allArea) ? allArea : open;
    card.hidden = !open.length && !rows.length;
    if (!open.length && !rows.length) return;
    const stackBar = (title, items) => {
      const sum = Math.max(1, items.reduce((a, x) => a + x.n, 0));
      const any = items.some(x => x.n > 0);
      const segs = any
        ? items.filter(x => x.n > 0).map(x => `<i style="width:${(100 * x.n / sum).toFixed(2)}%;background:${x.c}"></i>`).join('')
        : '<i style="width:100%;background:#e2e8f0"></i>';
      const leg = items.map(x => `<div class="nk-seg-item"><span class="nk-seg-top"><b class="nk-seg-dot" style="background:${x.c}"></b>${x.n}</span><span class="nk-seg-lbl">${x.l}</span></div>`).join('');
      return `<div class="nk-seg-block"><div class="nk-seg-title">${title}</div><div class="nk-seg-bar">${segs}</div><div class="nk-seg-leg">${leg}</div></div>`;
    };
    const sevCounts = { minor: 0, moderate: 0, severe: 0, critical: 0 };
    open.forEach(r => {
      const s = String(r.severity || 'minor').toLowerCase();
      sevCounts[s] = (sevCounts[s] || 0) + 1;
    });
    sBox.innerHTML = stackBar('By size', [
      { l: 'Minor', n: sevCounts.minor || 0, c: '#f59e0b' },
      { l: 'Moderate', n: sevCounts.moderate || 0, c: '#f97316' },
      { l: 'Severe', n: sevCounts.severe || 0, c: '#ef4444' },
      { l: 'Critical', n: sevCounts.critical || 0, c: '#7f1d1d' }
    ]);
    bBox.innerHTML = stackBar('How long open reports have waited', [
      { l: 'Under a week', n: open.filter(r => age(r) < 7).length, c: '#cbd5e1' },
      { l: '1–4 weeks', n: open.filter(r => age(r) >= 7 && age(r) < 30).length, c: '#f87171' },
      { l: '1–3 months', n: open.filter(r => age(r) >= 30 && age(r) < 90).length, c: '#dc2626' },
      { l: 'Over 3 months', n: open.filter(r => age(r) >= 90).length, c: '#7f1d1d' }
    ]);
    if (wBox){
      const weeks = Array(12).fill(0);
      const now = Date.now();
      for (const r of rows){
        const ts = Date.parse(r.created_at);
        if (!Number.isFinite(ts)) continue;
        const w = Math.floor((now - ts) / (7 * DAY));
        if (w >= 0 && w < 12) weeks[11 - w]++;
      }
      const max = Math.max(1, ...weeks);
      const total12 = weeks.reduce((a, b) => a + b, 0);
      const thisWeek = weeks[11];
      wBox.hidden = false;
      wBox.innerHTML = `
        <div class="wd-weekly-head">
          <span>Reported per week</span>
          <span class="wd-weekly-sub">${total12} in last 12 weeks</span>
        </div>
        <div class="wd-weekly-bars" role="img" aria-label="Reports filed per week over the last 12 weeks: ${weeks.join(', ')}">
          ${weeks.map((n, i) => {
            const h = n ? Math.max(12, Math.round((n / max) * 100)) : 6;
            const ago = 11 - i;
            const lbl = ago === 0 ? 'This week' : ago === 1 ? '1 week ago' : `${ago} weeks ago`;
            return `<div class="wd-weekly-col" title="${lbl}: ${n} report${n === 1 ? '' : 's'}"><span class="wd-weekly-bar${n ? '' : ' is-zero'}" style="height:${h}%"></span></div>`;
          }).join('')}
        </div>
        <div class="wd-weekly-axis"><span>12 weeks ago</span><span>This week · ${thisWeek}</span></div>`;
    }
  }

  // NammaKasa-inspired contractor attribution: strictly verified records from radar-latest-report.json,
  // never invented firms.
  let radarCache = null;
  async function loadRadarData(){
    if (radarCache !== null) return radarCache;
    try {
      const r = await fetch('data/radar-latest-report.json');
      radarCache = r.ok ? await r.json() : {};
    } catch (e) { radarCache = {}; }
    return radarCache;
  }
  async function renderContractors(place){
    const box = $('wd-contract-body');
    if (!box) return;
    const data = await loadRadarData();
    const items = (data && Array.isArray(data.tenders) ? data.tenders : [])
      .filter(t => !t.is_demo && t.id && !String(t.id).startsWith('DEMO-'));
    const needle = area.kind === 'ward' ? `ward ${area.id}` : area.id.toLowerCase();
    const matches = items.filter(t => {
      const hay = `${t.title || ''} ${t.department || ''} ${t.location || ''}`.toLowerCase();
      return hay.includes(needle);
    });
    if (!matches.length){
      box.innerHTML = `<div class="pk-zero-card"><div class="pk-zero-title">No verified contractor or tender record for ${esc(place)} yet</div><p class="pk-zero-sub">Request the active waste, road, or drain work order under Section 6(1) of the RTI Act, or monitor automated tender alerts.</p><div class="pk-zero-actions"><a class="pk-zero-btn is-primary" href="rti-letter.html">Draft Section 6(1) RTI</a><a class="pk-zero-btn" href="radar.html">Public-Audit Radar →</a></div></div>`;
      return;
    }
    box.innerHTML = '<ul class="wd-contract-list">' + matches.slice(0, 8).map(t =>
      `<li><strong>${esc(t.title || t.id)}</strong> · ${esc(t.winner || 'Award pending')} · Risk score: ${esc(t.risk_score != null ? t.risk_score + '/100' : '—')} · <a href="radar.html">Inspect →</a></li>`
    ).join('') + '</ul>';
  }

  // NammaKasa-inspired 1-click escalation letter listing every open report in this ward/block.
  function buildLetter(place, open, late){
    const pre = $('wd-letter-pre'), btn = $('wd-letter-btn'), title = $('wd-letter-title');
    if (!pre || !btn) return;
    const recipient = area.kind === 'ward'
      ? 'The Executive Officer / Chairperson,\nPurulia Municipality,\nPurulia, West Bengal'
      : `The Block Development Officer (BDO),\n${place},\nPurulia, West Bengal`;
    if (title) title.textContent = `Escalation letter — ${place} (${open.length} open)`;
    btn.textContent = area.kind === 'ward' ? `✉ Write to EO / DM (${open.length})` : `✉ Write to BDO / DM (${open.length})`;
    const today = new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' });
    const sorted = [...open].sort((a, b) => overdue(b) - overdue(a) || Date.parse(a.created_at) - Date.parse(b.created_at));
    const lines = sorted.map((r, i) => {
      const wait = days(Math.floor(age(r)));
      const tag = overdue(r) ? ' [OVERDUE]' : '';
      const spot = r.landmark ? ` — ${r.landmark}` : '';
      return `${i + 1}. ${cat(r.category)}${spot} (${wait} waiting${tag}) · ${location.origin}${location.pathname.replace(/[^/]*$/, '')}case.html?id=${encodeURIComponent(r.id)}`;
    });
    pre.textContent = open.length
      ? `To,\n${recipient}\nCC: The District Magistrate, Purulia\n\nDate: ${today}\nSubject: Urgent status & resolution request for ${open.length} open civic report(s) in ${place} (${late.length} overdue)\n\nSir/Madam,\n\nThe following ${open.length} GPS-tagged civic issue(s) reported by residents in ${place} remain unresolved on the public record (listed overdue first):\n\n${lines.join('\n')}\n\nKindly share the current action status, assigned contractor/junior engineer, and expected completion date for each item. If work is already complete, please update the record with an on-site verification photo.\n\nSincerely,\nResident, ${place}\n(Public record via Parishkar Bengal)`
      : `No open reports in ${place} right now — nothing to escalate.`;
  }
  const letterBtn = $('wd-letter-btn'), letterBox = $('wd-letter-box'), letterClose = $('wd-letter-close'), letterCopy = $('wd-letter-copy');
  if (letterBtn && letterBox) letterBtn.addEventListener('click', () => { letterBox.hidden = !letterBox.hidden; });
  if (letterClose && letterBox) letterClose.addEventListener('click', () => { letterBox.hidden = true; });
  if (letterCopy) letterCopy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('wd-letter-pre').textContent || '');
      set('wd-letter-msg', 'Copied to clipboard.');
      setTimeout(() => set('wd-letter-msg', ''), 2500);
    } catch (e) { set('wd-letter-msg', 'Select and copy the text above.'); }
  });

  // What should be fixed first (idea from Decidim's participatory budgets): up to three problems,
  // one vote per signed-in phone (the report map's anonymous session), counts public.
  const PRIO = ['garbage', 'dumpsite', 'toilet', 'drain', 'road', 'streetlight', 'water', 'missing',
                'encroachment', 'illegal_construction', 'illegal_mining', 'illegal_other'];
  let authed = null;
  const authClient = () => authed || (authed = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }));
  function captcha(){
    if (!cfg.TURNSTILE_SITE_KEY) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const go = () => {
        const box = $('wd-prio-captcha'); box.hidden = false; box.innerHTML = '';
        window.turnstile.render(box, { sitekey: cfg.TURNSTILE_SITE_KEY, action: 'kasa', appearance: 'interaction-only',
          callback: tok => { box.hidden = true; resolve(tok); }, 'error-callback': () => { box.hidden = true; reject(new Error('check failed')); } });
      };
      if (window.turnstile) return go();
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.onload = go; sc.onerror = () => reject(new Error('check failed'));
      document.head.appendChild(sc);
    });
  }
  const areaKey = () => `${area.kind}:${area.id}`;
  function drawPriorities(d){
    const max = Math.max(1, ...Object.values(d.counts || {})), mine = new Set(d.mine || []);
    $('wd-prio-list').innerHTML = PRIO.map(k => { const n = (d.counts || {})[k] || 0; return `<label>
      <i style="width:${Math.round(n / max * 100)}%"></i><input type="checkbox" value="${k}"${mine.has(k) ? ' checked' : ''}>
      <span>${esc(cat(k))}</span><small>${n}</small></label>`; }).join('');
    set('wd-prio-msg', d.voters ? `${d.voters} ${d.voters === 1 ? 'person has' : 'people have'} voted` : 'No votes yet');
  }
  async function loadPriorities(){
    const key = areaKey();
    let c = sb;
    try { const a = authClient(); const { data: { session } } = await a.auth.getSession(); if (session) c = a; } catch (e) {}
    const { data, error } = await c.rpc('kasa_ward_priorities', { p_area: key });
    if (key === areaKey()) drawPriorities(error ? { voters: 0, counts: {} } : data);
  }
  $('wd-prio-list').addEventListener('change', e => {
    const boxes = [...$('wd-prio-list').querySelectorAll('input:checked')];
    if (boxes.length > 3){ e.target.checked = false; set('wd-prio-msg', 'Three at most.'); }
  });
  $('wd-prio-form').addEventListener('submit', async e => {
    e.preventDefault();
    const picks = [...$('wd-prio-list').querySelectorAll('input:checked')].map(b => b.value);
    if (!picks.length){ set('wd-prio-msg', 'Pick at least one.'); return; }
    $('wd-prio-save').disabled = true;
    try {
      const a = authClient();
      const { data: { session } } = await a.auth.getSession();
      if (!session){
        const tok = await captcha();
        const { error } = await a.auth.signInAnonymously(tok ? { options: { captchaToken: tok } } : undefined);
        if (error) throw error;
      }
      const { data, error } = await a.rpc('kasa_ward_priority_vote', { p_area: areaKey(), p_picks: picks });
      if (error) throw error;
      drawPriorities(data);
      set('wd-prio-msg', 'Saved. Thank you.');
    } catch (err){ set('wd-prio-msg', 'Could not save: ' + (err.details || err.message || err)); }
    $('wd-prio-save').disabled = false;
  });

  sel.addEventListener('change', () => { const [k, ...v] = sel.value.split(':'); area = { kind: k, id: k === 'ward' ? Number(v[0]) : v.join(':') }; render(); });
  $('wd-share').addEventListener('click', async () => {
    const url = location.href;
    if (navigator.share){ navigator.share({ title: 'Parishkar Bengal', text: render.summary, url }).catch(() => {}); return; }
    try { await navigator.clipboard.writeText(`${render.summary} ${url}`); set('wd-share', 'Copied ✓'); setTimeout(() => set('wd-share', 'Share this page'), 2000); }
    catch (e) { prompt('Copy this link:', url); }
  });


  // --- Purulia Upgrades: Print Ward Sheet, Compare 2 Wards, Nearest OpenAQ PM2.5 ---
  const printBtn = $('wd-print-btn');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  const cmpBtn = $('wd-compare-btn');
  const cmpModal = $('wd-compare-modal');
  const cmpClose = $('wd-compare-close');
  const cmpA = $('wd-cmp-a');
  const cmpB = $('wd-cmp-b');
  const cmpBody = $('wd-cmp-body');
  if (cmpBtn && cmpModal && cmpA && cmpB && cmpBody){
    const fillCmp = () => {
      const opts = Array.from({ length: 22 }, (_, i) => `<option value="${i + 1}">Ward ${i + 1}</option>`).join('');
      cmpA.innerHTML = opts;
      cmpB.innerHTML = opts;
      cmpA.value = String((area && area.kind === 'ward' && area.id) ? area.id : 1);
      cmpB.value = String(cmpA.value === '1' ? 2 : 1);
    };
    const renderCmp = () => {
      const wa = Number(cmpA.value), wb = Number(cmpB.value);
      const statsFor = n => {
        const list = all.filter(r => r.area_kind !== 'rural' && Number(r.ward_no) === n);
        const open = list.filter(r => r.status !== 'resolved').length;
        const late = list.filter(overdue).length;
        const fixed = list.length - open;
        const wMeta = wards.find(x => Number(x.ward_no) === n) || {};
        return { name: wMeta.councillor_name || '—', total: list.length, open, late, fixed, pct: list.length ? Math.round((fixed / list.length) * 100) + '%' : '—' };
      };
      const a = statsFor(wa), b = statsFor(wb);
      const row = (lbl, va, vb) => `<tr><td style="padding:.45rem .5rem;border-bottom:1px solid var(--border);color:var(--text-md);font-size:.82rem;">${lbl}</td><td style="padding:.45rem .5rem;border-bottom:1px solid var(--border);font-weight:700;text-align:right;">${esc(va)}</td><td style="padding:.45rem .5rem;border-bottom:1px solid var(--border);font-weight:700;text-align:right;">${esc(vb)}</td></tr>`;
      cmpBody.innerHTML = `<table style="width:100%;border-collapse:collapse;">
        <thead><tr><th style="text-align:left;padding:.4rem .5rem;border-bottom:1px solid var(--border);font-size:.78rem;">Metric</th><th style="text-align:right;padding:.4rem .5rem;border-bottom:1px solid var(--border);font-size:.78rem;">Ward ${wa}</th><th style="text-align:right;padding:.4rem .5rem;border-bottom:1px solid var(--border);font-size:.78rem;">Ward ${wb}</th></tr></thead>
        <tbody>
          ${row('Councillor', a.name, b.name)}
          ${row('Total reports', a.total, b.total)}
          ${row('Unresolved', a.open, b.open)}
          ${row('Overdue SLA', a.late, b.late)}
          ${row('Fixed', a.fixed, b.fixed)}
          ${row('Fix rate', a.pct, b.pct)}
        </tbody>
      </table>`;
    };
    cmpBtn.addEventListener('click', () => { fillCmp(); renderCmp(); cmpModal.hidden = false; });
    cmpClose?.addEventListener('click', () => { cmpModal.hidden = true; });
    cmpModal.addEventListener('click', e => { if (e.target === cmpModal) cmpModal.hidden = true; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cmpModal.hidden) cmpModal.hidden = true; });
    cmpA.addEventListener('change', renderCmp);
    cmpB.addEventListener('change', renderCmp);
  }

  const aqStrip = $('wd-aq-strip');
  if (aqStrip){
    const hav = (lat1, lng1, lat2, lng2) => {
      const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLng = (lng2 - lng1) * Math.PI / 180;
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };
    fetch('places/air/openaq.json').then(r => r.ok ? r.json() : null).then(aq => {
      const valid = (aq?.districts || []).filter(d => typeof d?.pm25?.value === 'number' && isFinite(d.pm25.value) && d?.station?.lat != null && d?.station?.lng != null);
      if (!valid.length) return;
      let best = null, bestKm = Infinity;
      for (const d of valid){
        const km = hav(23.3321, 86.3655, d.station.lat, d.station.lng);
        if (km < bestKm){ bestKm = km; best = d; }
      }
      if (!best) return;
      const pm = best.pm25.value;
      const unit = best.pm25.unit || 'µg/m³';
      const who = Number(aq?.who_pm25_24h) || 15;
      const ratio = (pm / who).toFixed(1);
      set('wd-aq-val', `PM2.5: ${pm.toFixed(1)} ${unit}`);
      set('wd-aq-meta', `· ${best.station.name || best.district} (${Math.round(bestKm)} km from Purulia) · ${ratio}× WHO 24h guideline`);
      aqStrip.hidden = false;
    }).catch(() => {});
  }

  render();
})();
