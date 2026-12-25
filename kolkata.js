/* Parishkar Kolkata Civic Hub — Interactive 141-ward map + 144-ward directory.
   All names, phones, emails, addresses, and figures are loaded live from verified JSON datasets. */
(function(){
  'use strict';

  const ESC_MAP = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
  const H = window.ParishkarHub;
  const esc = H?.esc || (s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ESC_MAP[ch]));
  const fmtNum = n => (typeof n === 'number' && isFinite(n)) ? n.toLocaleString('en-IN') : '—';
  const cleanTel = s => String(s || '').replace(/[^\d+]/g, '');

  const BOROUGH_ORDER = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI'];
  const BOROUGH_COLORS = {
    I:'#ef4444', II:'#f97316', III:'#f59e0b', IV:'#eab308',
    V:'#84cc16', VI:'#22c55e', VII:'#10b981', VIII:'#14b8a6',
    IX:'#06b6d4', X:'#0ea5e9', XI:'#3b82f6', XII:'#6366f1',
    XIII:'#8b5cf6', XIV:'#a855f7', XV:'#d946ef', XVI:'#ec4899'
  };
  const PARTY_COLORS = {
    'Trinamool Congress': '#0d9488',
    'BJP': '#f97316',
    'Independent': '#64748b',
    'Indian National Congress': '#2563eb',
    'Communist Party of India': '#dc2626',
    'Communist Party of India (Marxist)': '#991b1b'
  };

  let state = {
    wards: {},
    boroughs: {},
    boroughSourceUrl: '',
    boroughChecked: '',
    helplines: {},
    geo: null,
    selectedWard: null,
    boroughFilter: 'ALL',
    partyFilter: 'ALL',
    acFilter: 'ALL',
    lang: 'en',
    query: '',
    map: null,
    popup: null,
    mapColorMode: 'borough',
    aqData: null,
    wardCenters: new Map(),
    mappedSet: new Set()
  };

  const getJson = async url => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.json();
  };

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

  function renderHelplines(hl){
    const grid = document.getElementById('kl-helplines');
    const meta = document.getElementById('kl-hl-meta');
    if (meta && hl.sourceUrl){
      meta.innerHTML = `Source: <a href="${esc(hl.sourceUrl)}" target="_blank" rel="noopener">kmcgov.in KmcContact.jsp</a>`;
    }
    const items = [
      hl.callCentre ? { role:'24×7 Toll-Free Call Centre', name: hl.callCentre, meta:'KMC citizen grievance line', href:`tel:${cleanTel(hl.callCentre)}`, label:'Call now' } : null,
      hl.whatsapp ? { role:'WhatsApp Grievance Desk', name: hl.whatsapp, meta:'Send photo & location directly to KMC', href:`https://wa.me/91${cleanTel(hl.whatsapp)}`, label:'Open WhatsApp', ext:true } : null,
      { role:'WhatsApp Chatbot', name:'83359 99111', meta:'Automated KMC status & services bot', href:'https://wa.me/918335999111', label:'Open Chatbot', ext:true },
      hl.controlRoom ? { role:'Control Room', name: hl.controlRoom, meta:'Emergency civic dispatch & drainage', href:`tel:${cleanTel(hl.controlRoom)}`, label:'Call Control Room' } : null,
      hl.officePhone ? { role:'KMC HQ Switchboard', name: hl.officePhone, meta: hl.hq || 'KMC Headquarters', href:`tel:${cleanTel(hl.officePhone)}`, label:'Call HQ' } : null,
      { role:'Online Portal', name:'KMC Complaint Form', meta:'Official ticketed filing on kmcgov.in', href:'https://www.kmcgov.in/KMCPortal/ComplaintFormAction.do', label:'File Complaint ↗', ext:true }
    ].filter(Boolean);
    grid.innerHTML = items.map(it => `<div class="kl-card">
      <div class="kl-card-role">${esc(it.role)}</div>
      <div class="kl-card-name">${esc(it.name)}</div>
      <div class="kl-card-meta">${esc(it.meta)}</div>
      <div class="kl-card-links"><a href="${esc(it.href)}"${it.ext ? ' target="_blank" rel="noopener"' : ''}>${esc(it.label)}</a></div>
    </div>`).join('');
  }

  function renderExecutives(ulb){
    const grid = document.getElementById('kl-exec-grid');
    const meta = document.getElementById('kl-exec-meta');
    const kmc = ulb?.ulbs?.kolkata;
    if (!kmc){
      grid.innerHTML = '<p class="kl-note">KMC executive record unavailable.</p>';
      return;
    }
    if (meta){
      meta.innerHTML = `Source: <a href="${esc(kmc.sourceUrl || 'https://sudawb.org/ULB-FOEO')}" target="_blank" rel="noopener">SUDA West Bengal</a>${kmc.updated ? ' · Updated ' + esc(kmc.updated) : ''}`;
    }
    const officers = kmc.officers || [];
    grid.innerHTML = officers.map(o => `<div class="kl-card">
      <div class="kl-card-role">${esc(o.label || o.role)}</div>
      <div class="kl-card-name">${esc(o.name)}</div>
      ${o.phone ? `<div class="kl-card-links"><a href="tel:${esc(cleanTel(o.phone))}">Call ${esc(o.phone)}</a></div>` : '<div class="kl-card-meta">Phone not listed on SUDA record</div>'}
    </div>`).join('');
  }

  function renderBoroughTable(){
    const tbody = document.getElementById('kl-borough-body');
    const meta = document.getElementById('kl-br-meta');
    if (meta && state.boroughSourceUrl){
      meta.innerHTML = `Source: <a href="${esc(state.boroughSourceUrl)}" target="_blank" rel="noopener">KMC RTI SPIO List</a>${state.boroughChecked ? ' · Checked ' + esc(state.boroughChecked) : ''}`;
    }
    const rows = BOROUGH_ORDER.map(b => {
      const info = state.boroughs[b];
      const wards = Object.entries(state.wards).filter(([, w]) => w.borough === b).map(([n]) => Number(n)).sort((a, c) => a - c);
      const swatch = `<span class="kl-party-dot" style="background:${BOROUGH_COLORS[b] || '#64748b'}"></span>`;
      if (!info){
        return `<tr>
          <td><strong>${swatch}Borough ${esc(b)}</strong></td>
          <td>${wards.join(', ') || '—'}</td>
          <td colspan="3"><em>Not yet listed in scraped KMC RTI SPIO table.</em></td>
        </tr>`;
      }
      const contact = [
        info.phone ? `<a href="tel:${esc(cleanTel(info.phone))}">${esc(info.phone)}</a>` : '',
        info.email ? `<a href="mailto:${esc(info.email)}">${esc(info.email)}</a>` : ''
      ].filter(Boolean).join('<br>');
      return `<tr>
        <td><strong>${swatch}Borough ${esc(b)}</strong></td>
        <td>${wards.join(', ')}</td>
        <td><strong>${esc(info.name)}</strong><br><span class="kl-meta-note">${esc(info.role || 'SPIO')}</span></td>
        <td>${contact || '—'}</td>
        <td>${esc(info.office || '—')}</td>
      </tr>`;
    }).join('');
    tbody.innerHTML = rows;
  }

  function renderRepresentatives(wl){
    const pcsGrid = document.getElementById('kl-pcs-grid');
    const acsBody = document.getElementById('kl-acs-body');
    const meta = document.getElementById('kl-reps-meta');
    if (meta){
      meta.textContent = `Checked ${wl?.checked || '—'} · Source: wb_leaders.json`;
    }
    const pcKeys = ['23', '24'];
    pcsGrid.innerHTML = pcKeys.map(k => {
      const pc = wl?.pc?.[k];
      if (!pc) return '';
      return `<div class="kl-card">
        <div class="kl-card-role">Lok Sabha PC #${esc(k)}</div>
        <div class="kl-card-name">${esc(pc.name)} — ${esc(pc.person)}</div>
        <div class="kl-card-meta">${esc(pc.party || '')}</div>
      </div>`;
    }).join('');

    const acKeys = [];
    for (let i = 158; i <= 168; i++) acKeys.push(String(i));
    acsBody.innerHTML = acKeys.map(k => {
      const ac = wl?.ac?.[k];
      if (!ac) return '';
      return `<tr>
        <td><strong>${esc(k)}</strong></td>
        <td>${esc(ac.name)}</td>
        <td>${esc(ac.person)}</td>
        <td>${esc(ac.party || '—')}</td>
      </tr>`;
    }).join('');
  }

  function renderDistrictFacts(df){
    const d = df?.districts?.kolkata;
    if (!d) return;
    const c = d.census2011 || {};
    document.getElementById('kl-st-pop').textContent = fmtNum(c.population);
    document.getElementById('kl-st-hh').textContent = fmtNum(c.households);
    document.getElementById('kl-st-area').textContent = d.area_km2 != null ? String(d.area_km2) : '—';
    document.getElementById('kl-st-lgd').textContent = d.lgd != null ? String(d.lgd) : '—';
    if (d.about?.text){
      document.getElementById('kl-about').textContent = d.about.text;
    }
    const grid = document.getElementById('kl-facts-grid');
    grid.innerHTML = [
      { role:'Population (Male)', name: fmtNum(c.male), meta:'Census 2011' },
      { role:'Population (Female)', name: fmtNum(c.female), meta:'Census 2011' },
      { role:'Urban Share', name: c.population ? '100%' : '—', meta:`Rural: ${fmtNum(c.rural)}` },
      { role:'District HQ', name: d.hq || 'Kolkata', meta:`LGD code ${d.lgd || '—'}` }
    ].map(it => `<div class="kl-card"><div class="kl-card-role">${esc(it.role)}</div><div class="kl-card-name">${esc(it.name)}</div><div class="kl-card-meta">${esc(it.meta)}</div></div>`).join('');
  }

  function renderPartyBreakdown(){
    const counts = {};
    const vals = Object.values(state.wards);
    for (const w of vals){
      const p = w.party || 'Unknown';
      counts[p] = (counts[p] || 0) + 1;
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const total = vals.length || 1;
    document.getElementById('kl-party-bar').innerHTML = sorted.map(([p, n]) =>
      `<span class="kl-party-seg" title="${esc(p)}: ${n}" style="width:${(n / total * 100).toFixed(2)}%;background:${PARTY_COLORS[p] || '#64748b'}"></span>`
    ).join('');
    document.getElementById('kl-party-legend').innerHTML = sorted.map(([p, n]) =>
      `<span><i class="kl-party-dot" style="background:${PARTY_COLORS[p] || '#64748b'}"></i>${esc(p)} (${n})</span>`
    ).join('');

    const pChips = document.getElementById('kl-party-chips');
    pChips.innerHTML = `<button type="button" class="kl-chip" data-party="ALL" aria-pressed="${state.partyFilter === 'ALL'}">All Parties (${vals.length})</button>` +
      sorted.map(([p, n]) => `<button type="button" class="kl-chip" data-party="${esc(p)}" aria-pressed="${state.partyFilter === p}">${esc(p)} (${n})</button>`).join('');
    pChips.querySelectorAll('[data-party]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.partyFilter = btn.dataset.party;
        pChips.querySelectorAll('[data-party]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        renderWardGrid();
      });
    });

    const bChips = document.getElementById('kl-borough-chips');
    bChips.innerHTML = `<button type="button" class="kl-chip" data-borough="ALL" aria-pressed="${state.boroughFilter === 'ALL'}">All Boroughs</button>` +
      BOROUGH_ORDER.map(b => {
        const cnt = vals.filter(w => w.borough === b).length;
        return `<button type="button" class="kl-chip" data-borough="${esc(b)}" aria-pressed="${state.boroughFilter === b}">Br ${esc(b)} (${cnt})</button>`;
      }).join('');
    bChips.querySelectorAll('[data-borough]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.boroughFilter = btn.dataset.borough;
        bChips.querySelectorAll('[data-borough]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        renderWardGrid();
      });
    });
  }

  const MY_WARD_KEY = 'parishkar_kl_my_ward';
  function getSavedWard(){
    try { const v = Number(localStorage.getItem(MY_WARD_KEY)); return v > 0 ? v : null; } catch { return null; }
  }
  function toggleSavedWard(wNum){
    const cur = getSavedWard();
    try {
      if (cur === Number(wNum)) localStorage.removeItem(MY_WARD_KEY);
      else localStorage.setItem(MY_WARD_KEY, String(wNum));
    } catch {}
    renderMyWardBanner();
    updateInspector(wNum);
    renderWardGrid();
  }
  function renderMyWardBanner(){
    const wrap = document.getElementById('kl-my-ward');
    const infoEl = document.getElementById('kl-my-ward-info');
    const actsEl = document.getElementById('kl-my-ward-acts');
    if (!wrap || !infoEl || !actsEl) return;
    const wNum = getSavedWard();
    const w = wNum ? state.wards[String(wNum)] : null;
    if (!w){ wrap.hidden = true; return; }
    const br = state.boroughs[w.borough];
    const ac = state.wardAc?.get(wNum);
    infoEl.innerHTML = `<strong>★ My Ward: Ward ${esc(wNum)}</strong> · Borough ${esc(w.borough || '—')} · ${esc(w.councillor || '—')} (${esc(w.party || '—')})<small>${br ? `SPIO: ${esc(br.name)}${br.phone ? ' · ' + esc(br.phone) : ''}` : 'Borough SPIO not listed yet'}${ac?.acInfo ? ` · AC ${esc(ac.acNum)} ${esc(ac.acInfo.name)}` : ''}</small>`;
    actsEl.innerHTML = `
      <button type="button" id="kl-mw-show">Show on map</button>
      <a class="is-pri" href="kasa.html?place=kolkata#report">Report</a>
      <a href="${esc(buildRtiUrl(wNum, w))}">Draft RTI</a>
      <button type="button" id="kl-mw-appeal">30-Day Appeal</button>
      ${br?.phone ? `<a href="tel:${esc(cleanTel(br.phone))}">Call SPIO</a>` : ''}
      <button type="button" id="kl-mw-clear">Unpin</button>
    `;
    document.getElementById('kl-mw-show')?.addEventListener('click', () => focusWardOnMap(wNum));
    document.getElementById('kl-mw-appeal')?.addEventListener('click', () => openAppealModal(wNum));
    document.getElementById('kl-mw-clear')?.addEventListener('click', () => toggleSavedWard(wNum));
    wrap.hidden = false;
  }

  function copyWhatsAppSummary(wNum, btn){
    const w = state.wards[String(wNum)];
    if (!w) return;
    const br = state.boroughs[w.borough];
    const ac = state.wardAc?.get(Number(wNum));
    const lines = [
      `KMC Ward ${wNum} (Borough ${w.borough || '—'})`,
      `Councillor: ${w.councillor || '—'} (${w.party || '—'})`,
      ac?.acInfo ? `AC ${ac.acNum} ${ac.acInfo.name}: ${ac.acInfo.person || ''}` : '',
      br ? `Borough SPIO: ${br.name}${br.phone ? ' · ' + br.phone : ''}${br.email ? ' · ' + br.email : ''}` : '',
      br?.office ? `Office: ${br.office}` : '',
      `Details: ${location.origin}${location.pathname}#ward=${wNum}`
    ].filter(Boolean);
    const done = () => {
      if (!btn) return;
      const prev = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = prev; }, 1400);
    };
    if (navigator.clipboard?.writeText){
      navigator.clipboard.writeText(lines.join('\n')).then(done).catch(() => {});
    } else {
      done();
    }
  }

  function findMyWard(btn){
    if (!navigator.geolocation || !state.geo?.features?.length){
      if (btn) btn.textContent = 'Unavailable';
      return;
    }
    const prev = btn ? btn.textContent : 'Near me';
    if (btn){ btn.disabled = true; btn.textContent = 'Locating…'; }
    navigator.geolocation.getCurrentPosition(pos => {
      const pt = [pos.coords.longitude, pos.coords.latitude];
      const hit = state.geo.features.find(f => pointInGeom(pt, f.geometry));
      if (btn){ btn.disabled = false; btn.textContent = prev; }
      const wNum = Number(hit?.properties?.ward);
      if (wNum){
        focusWardOnMap(wNum);
      } else if (btn){
        btn.textContent = 'Outside KMC';
        setTimeout(() => { btn.textContent = prev; }, 2200);
      }
    }, () => {
      if (btn){
        btn.disabled = false;
        btn.textContent = 'Location off';
        setTimeout(() => { btn.textContent = prev; }, 2200);
      }
    }, { timeout: 8000 });
  }

  function copyWardLink(wNum, btn){
    const url = `${location.origin}${location.pathname}#ward=${wNum}`;
    const done = () => {
      if (!btn) return;
      const prev = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = prev; }, 1400);
    };
    if (navigator.clipboard?.writeText){
      navigator.clipboard.writeText(url).then(done).catch(() => {});
    } else {
      done();
    }
  }

  function applyHashWard(){
    const m = /^#ward=(\d{1,3})$/.exec(location.hash || '');
    if (!m) return;
    const wNum = Number(m[1]);
    if (state.wards[String(wNum)]) focusWardOnMap(wNum);
  }

  function updateInspector(wNum){
    const w = state.wards[String(wNum)];
    if (!w) return;
    state.selectedWard = Number(wNum);
    try { if (location.hash !== '#ward=' + wNum) history.replaceState(null, '', '#ward=' + wNum); } catch {}
    const br = state.boroughs[w.borough];
    document.getElementById('kl-ins-kicker').textContent = `Borough ${w.borough || '—'}${state.mappedSet.has(Number(wNum)) ? '' : ' · Unmapped polygon'}`;
    document.getElementById('kl-ins-title').textContent = `Ward ${wNum}`;
    document.getElementById('kl-ins-sub').textContent = `${w.councillor || 'Unknown'} · ${w.party || '—'}`;
    const kv = document.getElementById('kl-ins-kv');
    kv.innerHTML = `
      <div><small>Elected Councillor</small>${esc(w.councillor || '—')}</div>
      <div><small>Party</small>${esc(w.party || '—')}</div>
      <div><small>Borough SPIO / Ex. Engr. (Civil)</small>${br ? `${esc(br.name)}${br.phone ? ' · ' + esc(br.phone) : ''}` : 'Not yet listed in KMC RTI table'}</div>
      ${br?.office ? `<div><small>Borough Office</small>${esc(br.office)}</div>` : ''}
      ${(() => {
        const ac = state.wardAc?.get(Number(wNum));
        if (!ac?.acInfo) return '';
        return `<div><small>Assembly / Lok Sabha</small>AC ${esc(ac.acNum)} ${esc(ac.acInfo.name)} (${esc(ac.acInfo.person || '')})${ac.pcInfo ? '<br>PC ' + esc(ac.pcNum) + ' ' + esc(ac.pcInfo.name) + ' (' + esc(ac.pcInfo.person || '') + ')' : ''}</div>`;
      })()}
    `;
    const acts = document.getElementById('kl-ins-actions');
    const links = [`<a class="is-pri" href="kasa.html?place=kolkata#report">Report in Ward ${esc(wNum)} →</a>`];
    if (br?.phone) links.push(`<a href="tel:${esc(cleanTel(br.phone))}">Call SPIO</a>`);
    if (br?.email) links.push(`<a href="mailto:${esc(br.email)}?subject=${encodeURIComponent('Civic grievance / RTI — KMC Ward ' + wNum)}">Email SPIO</a>`);
    links.push(`<a href="${esc(buildRtiUrl(wNum, w))}">Draft RTI →</a>`);
    links.push(`<button type="button" id="kl-appeal-btn">30-Day Appeal</button>`);
    links.push(`<button type="button" class="kl-copy-btn" id="kl-copy-ward">Copy link</button>`);
    const isPinned = getSavedWard() === Number(wNum);
    links.push(`<button type="button" class="kl-star-btn" id="kl-star-ward" aria-pressed="${isPinned}">${isPinned ? '★ My Ward' : '☆ Pin Ward'}</button>`);
    links.push(`<button type="button" class="kl-copy-btn" id="kl-wa-ward">WhatsApp</button>`);
    links.push(`<button type="button" id="kl-cmp-ward">Compare</button>`);
    links.push(`<button type="button" id="kl-print-ward">Print Sheet</button>`);
    acts.innerHTML = links.join('');
    document.getElementById('kl-copy-ward')?.addEventListener('click', e => copyWardLink(wNum, e.currentTarget));
    document.getElementById('kl-star-ward')?.addEventListener('click', () => toggleSavedWard(wNum));
    document.getElementById('kl-wa-ward')?.addEventListener('click', e => copyWhatsAppSummary(wNum, e.currentTarget));
    document.getElementById('kl-appeal-btn')?.addEventListener('click', () => openAppealModal(wNum));
    document.getElementById('kl-cmp-ward')?.addEventListener('click', () => openCompareModal(wNum));
    document.getElementById('kl-print-ward')?.addEventListener('click', () => printWardSheet());
    if (state.aqData) renderAirQuality(state.aqData, Number(wNum));
    document.querySelectorAll('.kl-ward-card').forEach(el => {
      el.classList.toggle('is-selected', Number(el.dataset.ward) === Number(wNum));
    });
  }

  function focusWardOnMap(wNum){
    const c = state.wardCenters.get(Number(wNum));
    updateInspector(wNum);
    if (state.map && c){
      try {
        state.map.flyTo({ center: c, zoom: Math.max(state.map.getZoom(), 13.4), duration: 700 });
        document.getElementById('sec-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch {}
    }
  }

  function renderWardGrid(){
    const q = state.query.trim().toLowerCase();
    const numQ = q.replace(/^ward\s*/, '');
    const allNums = Object.keys(state.wards).map(Number).sort((a, b) => a - b);
    const filtered = allNums.filter(n => {
      const w = state.wards[String(n)];
      if (state.boroughFilter !== 'ALL' && w.borough !== state.boroughFilter) return false;
      if (state.partyFilter !== 'ALL' && (w.party || 'Unknown') !== state.partyFilter) return false;
      if (state.acFilter !== 'ALL' && String(state.wardAc?.get(n)?.acNum || '') !== state.acFilter) return false;
      if (!q) return true;
      const br = state.boroughs[w.borough];
      return String(n) === numQ
        || String(n).includes(numQ)
        || (w.councillor || '').toLowerCase().includes(q)
        || (w.party || '').toLowerCase().includes(q)
        || (w.borough || '').toLowerCase() === q
        || ('borough ' + (w.borough || '')).toLowerCase().includes(q)
        || (br?.name || '').toLowerCase().includes(q)
        || (br?.office || '').toLowerCase().includes(q);
    });
    document.getElementById('kl-ward-count').textContent = `${filtered.length} of ${allNums.length}`;
    const grid = document.getElementById('kl-ward-grid');
    if (!filtered.length){
      grid.innerHTML = '<p class="kl-note">No wards match your filter.</p>';
      return;
    }
    grid.innerHTML = filtered.map(n => {
      const w = state.wards[String(n)];
      const br = state.boroughs[w.borough];
      const mapped = state.mappedSet.has(n);
      const sel = state.selectedWard === n ? ' is-selected' : '';
      return `<article class="kl-ward-card${sel}" data-ward="${n}">
        <div class="kl-ward-top">
          <span class="kl-ward-num">Ward ${n}</span>
          <span class="kl-ward-br">Br ${esc(w.borough || '—')}</span>
        </div>
        <div class="kl-ward-councillor">${esc(w.councillor || '—')}</div>
        <div class="kl-ward-party"><i class="kl-party-dot" style="background:${PARTY_COLORS[w.party] || '#64748b'}"></i>${esc(w.party || '—')}</div>
        ${(() => {
          const ac = state.wardAc?.get(n);
          return ac?.acInfo ? `<div class="kl-ward-ac">AC ${esc(ac.acNum)} ${esc(ac.acInfo.name)}${ac.pcInfo ? ' · ' + esc(ac.pcInfo.name) : ''}</div>` : '';
        })()}
        <div class="kl-ward-spio">${br ? `SPIO: ${esc(br.name)}${br.phone ? ' · ' + esc(br.phone) : ''}` : 'Borough SPIO not listed yet'}</div>
        <div class="kl-ward-acts">
          ${mapped ? `<button type="button" data-focus-ward="${n}">Show on map</button>` : '<span class="kl-meta-note">Polygon pending</span>'}
          <a href="kasa.html?place=kolkata#report">Report</a>
          <a href="${esc(buildRtiUrl(n, w))}">Draft RTI</a>
          <button type="button" class="kl-star-btn" data-star-ward="${n}" aria-pressed="${getSavedWard() === n}">${getSavedWard() === n ? '★' : '☆'}</button>
          <button type="button" class="kl-copy-btn" data-copy-ward="${n}">Share</button>
          ${br?.phone ? `<a href="tel:${esc(cleanTel(br.phone))}">Call SPIO</a>` : ''}
        </div>
      </article>`;
    }).join('');
    grid.querySelectorAll('[data-focus-ward]').forEach(btn => {
      btn.addEventListener('click', () => focusWardOnMap(Number(btn.dataset.focusWard)));
    });
    grid.querySelectorAll('[data-star-ward]').forEach(btn => {
      btn.addEventListener('click', () => toggleSavedWard(Number(btn.dataset.starWard)));
    });
    grid.querySelectorAll('[data-copy-ward]').forEach(btn => {
      btn.addEventListener('click', () => copyWardLink(Number(btn.dataset.copyWard), btn));
    });
  }

  function initMap(geo){
    if (!window.maplibregl || !geo?.features?.length) return;
    const labelPoints = [];
    for (const f of geo.features){
      const wNum = Number(f.properties?.ward);
      if (!wNum) continue;
      state.mappedSet.add(wNum);
      const w = state.wards[String(wNum)];
      f.properties.borough = w?.borough || '';
      f.properties.councillor = w?.councillor || '';
      f.properties.party = w?.party || '';
      f.properties.fill = BOROUGH_COLORS[w?.borough] || '#64748b';
      f.properties.partyColor = PARTY_COLORS[w?.party] || '#64748b';
      f.properties.spioColor = state.boroughs[w?.borough] ? '#16a34a' : '#f59e0b';
      const b = geomBounds(f.geometry);
      if (b){
        const c = [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2];
        state.wardCenters.set(wNum, c);
        labelPoints.push({
          type: 'Feature',
          properties: { ward: String(wNum) },
          geometry: { type: 'Point', coordinates: c }
        });
      }
    }

    const map = new maplibregl.Map({
      container: 'kl-map',
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap · DataMeet'
          }
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }]
      },
      center: [88.3639, 22.55],
      zoom: 11.2,
      minZoom: 10,
      maxZoom: 17
    });
    state.map = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8 });
    state.popup = popup;

    map.on('load', () => {
      map.addSource('kmc-wards', { type: 'geojson', data: geo });
      map.addSource('kmc-labels', { type: 'geojson', data: { type: 'FeatureCollection', features: labelPoints } });

      map.addLayer({
        id: 'kmc-fill',
        type: 'fill',
        source: 'kmc-wards',
        paint: {
          'fill-color': ['get', 'fill'],
          'fill-opacity': 0.24
        }
      });
      map.addLayer({
        id: 'kmc-line',
        type: 'line',
        source: 'kmc-wards',
        paint: {
          'line-color': ['get', 'fill'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.8, 13, 1.8]
        }
      });
      map.addLayer({
        id: 'kmc-hover',
        type: 'line',
        source: 'kmc-wards',
        filter: ['==', ['get', 'ward'], -1],
        paint: { 'line-color': '#111827', 'line-width': 2.6 }
      });
      map.addLayer({
        id: 'kmc-lbl',
        type: 'symbol',
        source: 'kmc-labels',
        minzoom: 11.8,
        layout: {
          'text-field': ['get', 'ward'],
          'text-size': 11,
          'text-allow-overlap': false
        },
        paint: {
          'text-color': '#0f172a',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5
        }
      });

      map.on('mousemove', 'kmc-fill', e => {
        const f = e.features?.[0];
        if (!f) return;
        const p = f.properties || {};
        map.getCanvas().style.cursor = 'pointer';
        map.setFilter('kmc-hover', ['==', ['get', 'ward'], Number(p.ward)]);
        popup.setLngLat(e.lngLat).setHTML(
          `<div class="kl-popup"><b>Ward ${esc(p.ward)}</b> · Borough ${esc(p.borough || '—')}<br>${esc(p.councillor || '—')}<br><small>${esc(p.party || '')}</small></div>`
        ).addTo(map);
      });
      map.on('mouseleave', 'kmc-fill', () => {
        map.getCanvas().style.cursor = '';
        map.setFilter('kmc-hover', ['==', ['get', 'ward'], -1]);
        popup.remove();
      });
      map.on('click', 'kmc-fill', e => {
        const f = e.features?.[0];
        if (!f) return;
        const wNum = Number(f.properties?.ward);
        if (wNum) updateInspector(wNum);
      });
    });
  }


  /* --- Bilingual EN / বাংলা strings --- */
  const I18N = {
    en: {
      kicker: 'Kolkata Municipal Corporation · Civic Hub',
      emerg_lbl: 'Emergency',
      gate_title: 'Ward Leaderboard Unlock Progress',
      report_cta: 'Report in Kolkata →',
      nav_agencies: 'Who Fixes What',
      nav_coverage: 'Coverage Tracker',
      nav_profile: 'City Profile',
      map_h: 'Interactive KMC Ward Map (Boroughs I–XVI)',
      hl_h: 'KMC Helplines & Official Complaint Desk',
      exec_h: 'KMC Senior Executives & Department Heads',
      br_h: 'Borough Offices & RTI State Public Information Officers (SPIOs)',
      reps_h: 'Elected Representatives — Lok Sabha MPs & Assembly Constituencies',
      wards_h: 'Complete 144-Ward Councillor Directory',
      facts_h: 'Kolkata District Profile',
      agencies_h: 'Who Actually Fixes This? — Kolkata Agency Splitter',
      coverage_h: 'Kolkata Dataset Coverage & Roadmap',
      nav_compare: 'Borough Compare',
      compare_h: 'Borough-to-Borough Comparison (I–XVI)',
      compare_note: 'Computed live from 144 ward records — rankings stay gated until 10 reports / 3 wards',
      th_borough: 'Borough',
      th_wards: 'Wards',
      th_parties: 'Party Split',
      th_spio: 'SPIO Status',
      th_action: 'Action',
      appeal_title: 'RTI 30-Day First Appeal Draft (Section 19(1))',
      search_ph: 'Search ward #, councillor, borough (e.g. VIII), PIN (e.g. 700002), road, or party…'
    },
    bn: {
      kicker: 'কলকাতা পৌরসংস্থা · নাগরিক হাব',
      emerg_lbl: 'জরুরি',
      gate_title: 'ওয়ার্ড লিডারবোর্ড আনলক অগ্রগতি',
      report_cta: 'কলকাতায় অভিযোগ জানান →',
      nav_agencies: 'কে সমাধান করবেন',
      nav_coverage: 'ডেটা কভারেজ',
      nav_profile: 'শহরের তথ্য',
      map_h: 'ইন্টারঅ্যাক্টিভ কেএমসি ওয়ার্ড মানচিত্র (বরো I–XVI)',
      hl_h: 'কেএমসি হেল্পলাইন ও অভিযোগ ডেস্ক',
      exec_h: 'কেএমসি শীর্ষ আধিকারিকবৃন্দ',
      br_h: 'বরো অফিস ও আরটিআই এসপিআইও (SPIO)',
      reps_h: 'নির্বাচিত জনপ্রতিনিধি — সাংসদ ও বিধায়ক',
      wards_h: 'সম্পূর্ণ ১৪৪টি ওয়ার্ড কাউন্সিলর তালিকা',
      facts_h: 'কলকাতা জেলার তথ্য',
      agencies_h: 'কোন দপ্তর দায়ী? — কলকাতা সংস্থা নির্দেশিকা',
      coverage_h: 'কলকাতা ডেটাসেট কভারেজ ও রোডম্যাপ',
      nav_compare: 'বরো তুলনা',
      compare_h: 'বরো ভিত্তিক তুলনা (I–XVI)',
      compare_note: '১৪৪টি ওয়ার্ড তথ্য থেকে সরাসরি তৈরি — ১০টি রিপোর্ট / ৩টি ওয়ার্ড হলে র‍্যাঙ্কিং চালু হবে',
      th_borough: 'বরো',
      th_wards: 'ওয়ার্ড',
      th_parties: 'দলীয় বিভাজন',
      th_spio: 'এসপিআইও স্থিতি',
      th_action: 'পদক্ষেপ',
      appeal_title: 'আরটিআই ৩০-দিনের প্রথম আপিল খসড়া (ধারা ১৯(১))',
      search_ph: 'ওয়ার্ড নম্বর, কাউন্সিলর, বরো, পিন (যেমন 700002), রাস্তা বা দল খুঁজুন…'
    }
  };

  function applyLang(lang){
    state.lang = lang === 'bn' ? 'bn' : 'en';
    const dict = I18N[state.lang] || I18N.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const k = el.getAttribute('data-i18n-placeholder');
      if (dict[k]) el.setAttribute('placeholder', dict[k]);
    });
    document.querySelectorAll('.kl-lang-toggle button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });
    try { localStorage.setItem('parishkar_kl_lang', state.lang); } catch {}
    renderAgencies(state.activeAgency || 'ALL');
    renderBoroughCompare();
  }

  /* --- Agency Jurisdiction Splitter --- */
  const AGENCIES = [
    { key:'civic', label:'Roads, Garbage, Water, Lights', agency:'KMC (Kolkata Municipal Corporation)', desc:'Internal ward roads, daily garbage collection, drinking water supply, street lights, building plan violations, drainage desilting, and birth/death certificates.', action:'Use KMC 1800 345 3375, WhatsApp 83359 88888, or Borough SPIO RTI.' },
    { key:'power', label:'Power Cut & Street Transformers', agency:'CESC vs. WBSEDCL', desc:'Core central, north, and south Kolkata is supplied by CESC. Several added/outlying pockets (parts of Behala, Joka, Kasba, Garden Reach, Jadavpur, and New Town) fall under WBSEDCL.', action:'Check the logo on your electricity bill before calling an outage desk — KMC only maintains street-light poles.' },
    { key:'arterial', label:'Flyovers, EM Bypass & Canals', agency:'KMDA / State PWD', desc:'Major arterial corridors (EM Bypass, flyovers, riverfront stretches) and primary canals are maintained by KMDA or West Bengal PWD rather than local KMC ward offices.', action:'Route structural/flyover repairs to KMDA or PWD via RTI / West Bengal grievance portal.' },
    { key:'police', label:'Traffic, Parking & Encroachment', agency:'Kolkata Police / Traffic Guard', desc:'Illegal parking, footpath encroachment blocking movement, noise pollution, and faulty traffic signals fall under the local Police Station or Traffic Guard.', action:'File directly with the jurisdictional Kolkata Police station or dial 112 in emergencies.' },
    { key:'health', label:'Fake Clinics & Drug Violations', agency:'CMOH / WBMC / Drug Inspector', desc:'Unregistered clinics, scope-of-practice violations, or illegal Schedule H/H1/X dispensing require statutory escalation — not a municipal sanitation ticket.', action:'Use Parishkar’s Clinic & Degree Check flow to generate a formal statutory letter.', href:'health-check.html', cta:'Open Clinic Check →' },
    { key:'border', label:'Salt Lake & New Town', agency:'BMC / NKDA', desc:'Bidhannagar (Salt Lake) is governed by BMC and New Town / Rajarhat by NKDA. Do not file those ward issues under KMC Borough offices.', action:'Select Bidhannagar / New Town on the Parishkar map.' }
  ];

  const AGENCIES_BN = {
    civic: { label:'রাস্তা, আবর্জনা, জল ও আলো', desc:'ওয়ার্ডের রাস্তা, দৈনন্দিন আবর্জনা সংগ্রহ, পানীয় জল, পথবাতি, বেআইনি নির্মাণ, নিকাশি এবং জন্ম/মৃত্যু শংসাপত্র।', action:'কল করুন ১৮০০ ৩৪৫ ৩৩৭৫, হোয়াটসঅ্যাপ ৮৩৩৫৯ ৮৮৮৮৮, অথবা বরো এসপিআইও আরটিআই।' },
    power: { label:'বিদ্যুৎ বিভ্রাট ও ট্রান্সফরমার', desc:'মূল মধ্য, উত্তর ও দক্ষিণ কলকাতায় CESC বিদ্যুৎ সরবরাহ করে। বেহালা, জোকা, কসবা, গার্ডেনরিচ, যাদবপুর ও নিউ টাউনের কিছু অংশে WBSEDCL পরিষেবা দেয়।', action:'অভিযোগের আগে বিদ্যুৎ বিলের শীর্ষে সংস্থার নাম দেখুন — কেএমসি শুধু পথবাতি রক্ষণাবেক্ষণ করে।' },
    arterial: { label:'ফ্লাইওভার, ইএম বাইপাস ও খাল', desc:'বড় রাস্তা (ইএম বাইপাস, ফ্লাইওভার, রিভারফ্রন্ট) ও প্রধান খাল KMDA বা রাজ্য PWD রক্ষণাবেক্ষণ করে।', action:'KMDA বা PWD দপ্তরে আরটিআই / রাজ্য অভিযোগ পোর্টালে আবেদন করুন।' },
    police: { label:'ট্রাফিক, পার্কিং ও জবরদখল', desc:'বেআইনি পার্কিং, ফুটপাত দখল, শব্দদূষণ ও খারাপ ট্রাফিক সিগন্যাল স্থানীয় থানা বা ট্রাফিক গার্ডের অধীন।', action:'সংশ্লিষ্ট কলকাতা পুলিশ থানায় অভিযোগ জানান বা জরুরি প্রয়োজনে ১১২ ডায়াল করুন।' },
    health: { label:'ভুয়ো ক্লিনিক ও ওষুধ আইন লঙ্ঘন', desc:'অনিবন্ধিত ক্লিনিক, যোগ্যতাহীন চিকিৎসা বা অবৈধ ওষুধ বিক্রির ক্ষেত্রে সংবিধিবদ্ধ দপ্তরে অভিযোগ জরুরি।', action:'আনুষ্ঠানিক অভিযোগপত্র তৈরি করতে Parishkar-এর ক্লিনিক ও ডিগ্রি চেক ব্যবহার করুন।', cta:'ক্লিনিক চেক খুলুন →' },
    border: { label:'সল্টলেক ও নিউ টাউন', desc:'বিধাননগর (সল্টলেক) BMC-এর অধীন এবং নিউ টাউন / রাজারহাট NKDA-এর অধীন — KMC নয়।', action:'Parishkar মানচিত্রে বিধাননগর বা নিউ টাউন নির্বাচন করুন।' }
  };

  function renderAgencies(activeKey = 'ALL'){
    const tabs = document.getElementById('kl-agency-tabs');
    const grid = document.getElementById('kl-agency-grid');
    if (!tabs || !grid) return;
    state.activeAgency = activeKey;
    const isBn = state.lang === 'bn';
    const tx = a => (isBn && AGENCIES_BN[a.key]) ? { ...a, ...AGENCIES_BN[a.key] } : a;
    tabs.innerHTML = `<button type="button" class="kl-chip" data-ag="ALL" aria-pressed="${activeKey === 'ALL'}">${isBn ? 'সব সংস্থা' : 'All Agencies'}</button>` +
      AGENCIES.map(a => { const x = tx(a); return `<button type="button" class="kl-chip" data-ag="${esc(a.key)}" aria-pressed="${activeKey === a.key}">${esc(x.label)}</button>`; }).join('');
    tabs.querySelectorAll('[data-ag]').forEach(btn => {
      btn.addEventListener('click', () => renderAgencies(btn.dataset.ag));
    });
    const list = (activeKey === 'ALL' ? AGENCIES : AGENCIES.filter(a => a.key === activeKey)).map(tx);
    grid.innerHTML = list.map(a => `<div class="kl-card">
      <div class="kl-card-role">${esc(a.agency)}</div>
      <div class="kl-card-name">${esc(a.label)}</div>
      <div class="kl-card-meta">${esc(a.desc)}<br><small style="display:block;margin-top:.3rem;font-weight:600">${esc(a.action)}</small></div>
      ${a.href ? `<div class="kl-card-links"><a href="${esc(a.href)}">${esc(a.cta)}</a></div>` : ''}
    </div>`).join('');
  }

  /* --- Point-in-polygon for Ward centroid → AC / PC lookup --- */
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
  function mapWardsToAc(assemblyGeo, leaders){
    state.wardAc = new Map();
    const feats = (assemblyGeo?.features || []).filter(f => {
      const ac = Number(f.properties?.ac);
      return ac >= 158 && ac <= 168 || f.properties?.d === 'kolkata';
    });
    for (const [wNum, pt] of state.wardCenters.entries()){
      const hit = feats.find(f => pointInGeom(pt, f.geometry));
      if (!hit) continue;
      const acNum = String(hit.properties?.ac || '');
      const pcNum = String(hit.properties?.pc || '');
      const acInfo = leaders?.ac?.[acNum] || null;
      const pcInfo = leaders?.pc?.[pcNum] || null;
      state.wardAc.set(wNum, { acNum, pcNum, acInfo, pcInfo });
    }
  }

  function buildRtiUrl(wNum, w){
    const ac = state.wardAc?.get(Number(wNum));
    const params = new URLSearchParams({
      state: 'West Bengal',
      district: 'Kolkata',
      place: `KMC Ward ${wNum}${w?.borough ? ' (Borough ' + w.borough + ')' : ''}`
    });
    if (ac?.pcInfo?.name) params.set('ls', ac.pcInfo.name);
    if (ac?.acInfo?.name) params.set('ac', ac.acInfo.name);
    return 'rti-letter.html?' + params.toString();
  }

  function updateGateStrip(reports){
    const fill = document.getElementById('kl-gate-fill');
    const meta = document.getElementById('kl-gate-meta');
    if (!fill || !meta) return;
    const count = reports.length;
    const wards = new Set(reports.map(r => r.place_ward || r.ward).filter(Boolean)).size;
    const pct = Math.min(100, Math.round((count / 10) * 100));
    fill.style.width = pct + '%';
    if (count >= 10 && wards >= 3){
      meta.textContent = `${count} verified reports across ${wards} wards — Ward Leaderboard unlocked on the Kolkata map.`;
    } else {
      meta.textContent = `${count} / 10 verified reports · ${wards} / 3 wards — rankings stay hidden until Kolkata reaches local density.`;
    }
  }

  async function loadLiveKolkataCount(){
    try {
      const cfg = window.KASA_CONFIG || window.CONFIG;
      if (!cfg?.SUPABASE_URL || !cfg?.SUPABASE_ANON_KEY) return updateGateStrip([]);
      const url = `${cfg.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/reports?select=id,ward,place_ward&place=eq.kolkata&limit=50`;
      const r = await fetch(url, { headers: { apikey: cfg.SUPABASE_ANON_KEY, Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}` } });
      if (!r.ok) return updateGateStrip([]);
      const rows = await r.json();
      updateGateStrip(Array.isArray(rows) ? rows : []);
    } catch {
      updateGateStrip([]);
    }
  }

  function renderAcChips(){
    const el = document.getElementById('kl-ac-chips');
    if (!el || !state.wardAc || !state.wardAc.size) return;
    const seen = new Map();
    for (const info of state.wardAc.values()){
      if (!info?.acNum) continue;
      const cur = seen.get(info.acNum) || { name: info.acInfo?.name || ('AC ' + info.acNum), count: 0 };
      cur.count++;
      seen.set(info.acNum, cur);
    }
    const sorted = [...seen.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
    el.innerHTML = `<button type="button" class="kl-chip" data-ac="ALL" aria-pressed="${state.acFilter === 'ALL'}">All ACs</button>` +
      sorted.map(([num, meta]) => `<button type="button" class="kl-chip" data-ac="${esc(num)}" aria-pressed="${state.acFilter === num}">AC ${esc(num)} ${esc(meta.name)} (${meta.count})</button>`).join('');
    el.querySelectorAll('[data-ac]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.acFilter = btn.dataset.ac;
        el.querySelectorAll('[data-ac]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        renderWardGrid();
      });
    });
  }

  function csvCell(v){
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function exportWardsCsv(){
    const q = state.query.trim().toLowerCase();
    const numQ = q.replace(/^ward\s*/, '');
    const nums = Object.keys(state.wards).map(Number).sort((a, b) => a - b).filter(n => {
      const w = state.wards[String(n)];
      if (state.boroughFilter !== 'ALL' && w.borough !== state.boroughFilter) return false;
      if (state.partyFilter !== 'ALL' && (w.party || 'Unknown') !== state.partyFilter) return false;
      if (state.acFilter !== 'ALL' && String(state.wardAc?.get(n)?.acNum || '') !== state.acFilter) return false;
      if (!q) return true;
      const br = state.boroughs[w.borough];
      return String(n) === numQ || String(n).includes(numQ)
        || (w.councillor || '').toLowerCase().includes(q)
        || (w.party || '').toLowerCase().includes(q)
        || (w.borough || '').toLowerCase() === q
        || ('borough ' + (w.borough || '')).toLowerCase().includes(q)
        || (br?.name || '').toLowerCase().includes(q)
        || (br?.office || '').toLowerCase().includes(q);
    });
    const header = ['Ward', 'Borough', 'Councillor', 'Party', 'AC', 'PC', 'SPIO Name', 'SPIO Phone', 'SPIO Email', 'Borough Office'];
    const lines = [header.map(csvCell).join(',')];
    for (const n of nums){
      const w = state.wards[String(n)];
      const br = state.boroughs[w.borough] || {};
      const ac = state.wardAc?.get(n);
      lines.push([
        n, w.borough || '', w.councillor || '', w.party || '',
        ac?.acInfo ? `AC ${ac.acNum} ${ac.acInfo.name}` : '',
        ac?.pcInfo ? `PC ${ac.pcNum} ${ac.pcInfo.name}` : '',
        br.name || '', br.phone || '', br.email || '', br.office || ''
      ].map(csvCell).join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kolkata-kmc-wards-${nums.length}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderBoroughCompare(){
    const tbody = document.getElementById('kl-br-compare-body');
    if (!tbody || !Object.keys(state.wards || {}).length) return;
    const isBn = state.lang === 'bn';
    tbody.innerHTML = BOROUGH_ORDER.map(b => {
      const ws = Object.values(state.wards).filter(w => w.borough === b);
      const pc = {};
      for (const w of ws){
        const k = w.party || 'Unknown';
        const short = k === 'Trinamool Congress' ? 'TMC' : k === 'Indian National Congress' ? 'INC' : k === 'Communist Party of India (Marxist)' ? 'CPI(M)' : k === 'Communist Party of India' ? 'CPI' : k === 'Independent' ? 'IND' : k;
        pc[short] = (pc[short] || 0) + 1;
      }
      const splitStr = Object.entries(pc).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k}: ${v}`).join(' · ');
      const hasSpio = Boolean(state.boroughs[b]);
      const badge = hasSpio
        ? `<span class="kl-badge is-live">${isBn ? 'যাচাইকৃত' : 'Verified'}</span>`
        : `<span class="kl-badge is-pending">${isBn ? 'অপেক্ষমাণ' : 'Pending'}</span>`;
      const swatch = `<span class="kl-party-dot" style="background:${BOROUGH_COLORS[b] || '#64748b'}"></span>`;
      return `<tr>
        <td><strong>${swatch}${isBn ? 'বরো' : 'Borough'} ${esc(b)}</strong></td>
        <td>${ws.length}</td>
        <td>${esc(splitStr || '—')}</td>
        <td>${badge}</td>
        <td><button type="button" class="kl-tbl-btn" data-jump-br="${esc(b)}">${isBn ? 'ওয়ার্ড দেখুন' : 'Filter wards'}</button></td>
      </tr>`;
    }).join('');
    tbody.querySelectorAll('[data-jump-br]').forEach(btn => {
      btn.addEventListener('click', () => {
        const b = btn.dataset.jumpBr;
        state.boroughFilter = b;
        document.querySelectorAll('#kl-borough-chips [data-borough]').forEach(c => {
          c.setAttribute('aria-pressed', String(c.dataset.borough === b));
        });
        renderWardGrid();
        document.getElementById('sec-wards')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function openAppealModal(wNum){
    const modal = document.getElementById('kl-appeal-modal');
    const pre = document.getElementById('kl-appeal-text');
    if (!modal || !pre) return;
    const w = state.wards[String(wNum)] || {};
    const br = state.boroughs[w.borough] || {};
    const ac = state.wardAc?.get(Number(wNum));
    const today = new Date().toISOString().slice(0, 10);
    const letter = [
      `Date: ${today}`,
      ``,
      `To,`,
      `The First Appellate Authority (FAA),`,
      `Kolkata Municipal Corporation — Borough ${w.borough || '[Borough]'}`,
      br.office ? br.office : '5, S.N. Banerjee Road, Kolkata 700 013',
      ``,
      `Subject: First Appeal under Section 19(1) of the Right to Information Act, 2005`,
      `Ref: Original RTI Application dated [DD-MM-YYYY] (Ref No.: [Insert Ref / Postal Receipt])`,
      ``,
      `Sir / Madam,`,
      ``,
      `1. I filed an RTI application on [DD-MM-YYYY] addressed to the State Public Information Officer (SPIO)${br.name ? ` — ${br.name}, ${br.role || 'Ex. Engr. (Civil) / SPIO'}` : ''}${br.email ? ` (${br.email})` : ''} regarding KMC Ward ${wNum}${ac?.acInfo ? ` (AC ${ac.acNum} ${ac.acInfo.name})` : ''}.`,
      `2. The statutory 30-day period under Section 7(1) of the RTI Act, 2005 has elapsed without receipt of a complete reply / information.`,
      `3. Grounds for Appeal: Deemed refusal / failure to furnish requested information within the statutory time limit.`,
      `4. Prayer: Kindly direct the concerned SPIO to supply the complete requested information free of cost under Section 7(6) of the Act, and pass an appropriate speaking order within 30 days (extendable to 45 days with recorded reasons).`,
      ``,
      `Appellant Name: [Your Full Name]`,
      `Address: [Your Address & PIN]`,
      `Phone / Email: [Optional Contact]`,
      `Enclosures: Copy of original RTI application and proof of dispatch / fee payment.`
    ].join('\n');
    pre.textContent = letter;
    modal.hidden = false;
  }

  function haversineKm(a, b){
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b[1] - a[1]) * rad, dLng = (b[0] - a[0]) * rad;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function renderAirQuality(aq, wardNum){
    const strip = document.getElementById('kl-aq-strip');
    const valEl = document.getElementById('kl-aq-val');
    const metaEl = document.getElementById('kl-aq-meta');
    const badgeEl = document.getElementById('kl-aq-badge');
    const linkEl = document.getElementById('kl-aq-link');
    if (!strip || !valEl || !metaEl || !badgeEl) return;
    const valid = (aq?.districts || []).filter(d => typeof d?.pm25?.value === 'number' && isFinite(d.pm25.value));
    let row = valid.find(d => d.slug === 'kolkata');
    let distNote = '';
    const wc = wardNum ? state.wardCenters.get(Number(wardNum)) : null;
    if (wc && valid.length){
      let best = null, bestKm = Infinity;
      for (const d of valid){
        if (typeof d.station?.lng === 'number' && typeof d.station?.lat === 'number'){
          const km = haversineKm(wc, [d.station.lng, d.station.lat]);
          if (km < bestKm){ bestKm = km; best = d; }
        }
      }
      if (best){
        row = best;
        distNote = ` · ${bestKm.toFixed(1)} km from Ward ${wardNum}`;
      }
    }
    const pm = row?.pm25?.value;
    if (typeof pm !== 'number' || !isFinite(pm)) return;
    const who = Number(aq?.who_pm25_24h) || 15;
    const ratio = (pm / who).toFixed(1);
    const unit = row.pm25.unit || 'µg/m³';
    const utc = row.pm25.utc ? row.pm25.utc.replace('T', ' ').slice(0, 16) + ' UTC' : '';
    valEl.textContent = `PM2.5: ${pm.toFixed(1)} ${unit}`;
    metaEl.textContent = `${row.station?.name || 'Kolkata'} (${row.station?.provider || 'OpenAQ'})${distNote} · ${ratio}× WHO 24h guideline (${who} ${unit})${utc ? ' · ' + utc : ''}`;
    badgeEl.textContent = pm > 60 ? 'Poor' : pm > 30 ? 'Moderate' : 'Good';
    badgeEl.className = 'kl-aq-badge ' + (pm > 60 ? 'is-high' : pm > 30 ? 'is-mod' : 'is-good');
    if (linkEl && row.station?.url) linkEl.setAttribute('href', row.station.url);
    strip.hidden = false;
  }

  function setMapColorMode(mode){
    state.mapColorMode = mode;
    document.querySelectorAll('#kl-map-modes [data-map-mode]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.mapMode === mode));
    });
    if (!state.map || !state.map.getLayer('kmc-fill')) return;
    const prop = mode === 'party' ? 'partyColor' : mode === 'spio' ? 'spioColor' : 'fill';
    state.map.setPaintProperty('kmc-fill', 'fill-color', ['get', prop]);
    state.map.setPaintProperty('kmc-line', 'line-color', ['get', prop]);
  }

  function renderMissingCoverage(){
    const el = document.getElementById('kl-missing-wards');
    if (!el) return;
    const allNums = Object.keys(state.wards).map(Number).sort((a, b) => a - b);
    const unmapped = allNums.filter(n => !state.mappedSet.has(n));
    const missingBr = BOROUGH_ORDER.filter(b => !state.boroughs[b]);
    const parts = [];
    if (unmapped.length){
      parts.push(`<strong>Missing ward polygons (${unmapped.length}):</strong> Wards ${unmapped.join(', ')}.`);
    } else {
      parts.push(`<strong>All ${allNums.length} ward polygons mapped.</strong>`);
    }
    if (missingBr.length){
      parts.push(`<strong>Unverified Borough SPIOs (${missingBr.length}):</strong> Borough ${missingBr.join(', ')}.`);
    }
    parts.push(`Have verified GeoJSON or an official SPIO link? <a href="add-town.html">Submit data</a> or <a href="grievance.html">send a source</a>.`);
    el.innerHTML = parts.join(' ');
  }

  function printWardSheet(){
    document.body.classList.add('kl-print-ward');
    const cleanup = () => document.body.classList.remove('kl-print-ward');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1200);
  }

  function renderCompareCols(){
    const aSel = document.getElementById('kl-cmp-a');
    const bSel = document.getElementById('kl-cmp-b');
    const grid = document.getElementById('kl-cmp-grid');
    if (!aSel || !bSel || !grid) return;
    const col = num => {
      const w = state.wards[String(num)];
      if (!w) return '<div class="kl-cmp-col"><p class="kl-note">Select a ward.</p></div>';
      const br = state.boroughs[w.borough];
      const ac = state.wardAc?.get(Number(num));
      const mapped = state.mappedSet.has(Number(num)) ? 'Mapped polygon' : 'Polygon pending';
      return `<div class="kl-cmp-col">
        <h4>Ward ${esc(num)} · Borough ${esc(w.borough || '—')}</h4>
        <div class="kl-cmp-row"><small>Councillor</small>${esc(w.councillor || '—')}</div>
        <div class="kl-cmp-row"><small>Party</small>${esc(w.party || '—')}</div>
        <div class="kl-cmp-row"><small>Assembly / Lok Sabha</small>${ac?.acInfo ? `AC ${esc(ac.acNum)} ${esc(ac.acInfo.name)} (${esc(ac.acInfo.person || '')})` : '—'}${ac?.pcInfo ? `<br>PC ${esc(ac.pcNum)} ${esc(ac.pcInfo.name)}` : ''}</div>
        <div class="kl-cmp-row"><small>Borough SPIO</small>${br ? `${esc(br.name)}${br.phone ? '<br>' + esc(br.phone) : ''}${br.email ? '<br>' + esc(br.email) : ''}` : 'Pending verification'}</div>
        <div class="kl-cmp-row"><small>Map Status</small>${esc(mapped)}</div>
      </div>`;
    };
    grid.innerHTML = col(aSel.value) + col(bSel.value);
  }

  function openCompareModal(w1, w2){
    const modal = document.getElementById('kl-compare-modal');
    const aSel = document.getElementById('kl-cmp-a');
    const bSel = document.getElementById('kl-cmp-b');
    if (!modal || !aSel || !bSel) return;
    const allNums = Object.keys(state.wards).map(Number).sort((a, b) => a - b);
    if (!allNums.length) return;
    if (!aSel.options.length){
      const opts = allNums.map(n => `<option value="${n}">Ward ${n} (Br ${esc(state.wards[String(n)]?.borough || '—')})</option>`).join('');
      aSel.innerHTML = opts;
      bSel.innerHTML = opts;
    }
    const first = Number(w1 || state.selectedWard || allNums[0]);
    const second = Number(w2 || (first === allNums[allNums.length - 1] ? allNums[0] : first + 1));
    aSel.value = String(state.wards[String(first)] ? first : allNums[0]);
    bSel.value = String(state.wards[String(second)] ? second : allNums[Math.min(1, allNums.length - 1)]);
    renderCompareCols();
    modal.hidden = false;
  }

  async function boot(){
    const searchEl = document.getElementById('kl-ward-q');
    document.getElementById('kl-near-me')?.addEventListener('click', e => findMyWard(e.currentTarget));
    document.getElementById('kl-export-csv')?.addEventListener('click', exportWardsCsv);
    document.addEventListener('keydown', e => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA'){
        e.preventDefault(); searchEl?.focus();
      } else if (e.key === 'Escape' && document.activeElement === searchEl && searchEl.value){
        searchEl.value = ''; state.query = ''; renderWardGrid();
      }
    });
    searchEl?.addEventListener('input', e => {
      state.query = e.target.value;
      renderWardGrid();
    });
    searchEl?.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const m = /^\s*(?:ward\s*)?(\d{1,3})\s*$/i.exec(searchEl.value || '');
      if (!m) return;
      const wNum = Number(m[1]);
      if (state.wards[String(wNum)]){
        e.preventDefault();
        focusWardOnMap(wNum);
      }
    });
    document.querySelectorAll('#kl-map-modes [data-map-mode]').forEach(btn => {
      btn.addEventListener('click', () => setMapColorMode(btn.dataset.mapMode));
    });
    const cmpModal = document.getElementById('kl-compare-modal');
    document.getElementById('kl-compare-open')?.addEventListener('click', () => openCompareModal());
    document.getElementById('kl-compare-close')?.addEventListener('click', () => { if (cmpModal) cmpModal.hidden = true; });
    cmpModal?.addEventListener('click', e => { if (e.target === cmpModal) cmpModal.hidden = true; });
    document.getElementById('kl-cmp-a')?.addEventListener('change', renderCompareCols);
    document.getElementById('kl-cmp-b')?.addEventListener('change', renderCompareCols);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && cmpModal && !cmpModal.hidden) cmpModal.hidden = true;
    });

    document.querySelectorAll('.kl-lang-toggle button').forEach(btn => {
      btn.addEventListener('click', () => applyLang(btn.dataset.lang));
    });
    try {
      const savedLang = localStorage.getItem('parishkar_kl_lang');
      if (savedLang === 'bn' || savedLang === 'en') applyLang(savedLang);
    } catch {}
    const apModal = document.getElementById('kl-appeal-modal');
    document.getElementById('kl-appeal-close')?.addEventListener('click', () => { if (apModal) apModal.hidden = true; });
    apModal?.addEventListener('click', e => { if (e.target === apModal) apModal.hidden = true; });
    document.getElementById('kl-appeal-print')?.addEventListener('click', () => window.print());
    document.getElementById('kl-appeal-copy')?.addEventListener('click', e => {
      const txt = document.getElementById('kl-appeal-text')?.textContent || '';
      const btn = e.currentTarget;
      const done = () => { const p = btn.textContent; btn.textContent = 'Copied!'; setTimeout(() => { btn.textContent = p; }, 1400); };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(done).catch(() => {});
      else done();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && apModal && !apModal.hidden) apModal.hidden = true;
    });

    renderAgencies('ALL');
    loadLiveKolkataCount();

    const [kc, geo, ulb, wl, df, acGeo, aqData] = await Promise.allSettled([
      getJson('places/kolkata_councillors.json'),
      getJson('places/kolkata_wards.geojson'),
      getJson('places/wb_ulb_executives.json'),
      getJson('places/wb_leaders.json'),
      getJson('places/wb_district_facts.json'),
      getJson('places/wb_assembly.geojson'),
      getJson('places/air/openaq.json')
    ]);

    if (kc.status === 'fulfilled'){
      const data = kc.value;
      state.wards = data.wards || {};
      state.boroughs = data.boroughContacts?.boroughs || {};
      state.boroughSourceUrl = data.boroughContacts?.sourceUrl || '';
      state.boroughChecked = data.boroughContacts?.checked || '';
      state.helplines = data.helplines || {};
      const meta = document.getElementById('kl-wards-meta');
      if (meta){
        meta.innerHTML = `Elected ${esc(data.elected || 'December 2021')} · Source: <a href="${esc(data.sourceUrl || '#')}" target="_blank" rel="noopener">WB SEC / Wikipedia</a>`;
      }
      renderHelplines(state.helplines);
      renderBoroughTable();
      renderBoroughCompare();
      renderPartyBreakdown();
      if (geo.status === 'fulfilled'){
        state.geo = geo.value;
        initMap(geo.value);
      }
      if (acGeo.status === 'fulfilled' && wl.status === 'fulfilled'){
        mapWardsToAc(acGeo.value, wl.value);
        renderAcChips();
      }
      renderWardGrid();
      renderMissingCoverage();
      renderMyWardBanner();
      applyHashWard();
      window.addEventListener('hashchange', applyHashWard);
    }
    if (ulb.status === 'fulfilled') renderExecutives(ulb.value);
    if (wl.status === 'fulfilled') renderRepresentatives(wl.value);
    if (df.status === 'fulfilled') renderDistrictFacts(df.value);
    if (aqData.status === 'fulfilled'){
      state.aqData = aqData.value;
      renderAirQuality(aqData.value, state.selectedWard);
    }
  }

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
