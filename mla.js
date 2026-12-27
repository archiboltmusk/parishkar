/* Sourced West Bengal MLA directory & profile pages:
   mla.html (all 294 MLAs, searchable/filterable/sortable) · mla.html?ac=242 (single MLA dossier). */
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
  const partyClass = party => {
    const p = String(party || '').toLowerCase().replace(/[^a-z]/g, '');
    if (p.includes('bjp')) return 'mp-party mp-party-bjp';
    if (p.includes('aitc') || p.includes('tmc') || p.includes('trinamool')) return 'mp-party mp-party-aitc';
    if (p.includes('inc') || p.includes('congress')) return 'mp-party mp-party-inc';
    if (p.includes('cpi')) return 'mp-party mp-party-cpim';
    return 'mp-party';
  };
  const RANK = { cm: 'Chief Minister', cabinet: 'Cabinet Minister', mos_ic: 'MoS (Independent Charge)', mos: 'Minister of State' };
  const MP_PHOTOS = { 'alipurduars': 'reps/mp-alipurduars.webp', 'asansol': 'reps/mp-asansol.webp', 'baharampur': 'reps/mp-baharampur.webp', 'balurghat': 'reps/mp-balurghat.webp', 'barasat': 'reps/mp-barasat.webp', 'barrackpore': 'reps/mp-barrackpore.webp', 'birbhum': 'reps/mp-birbhum.webp', 'bishnupur': 'reps/mp-bishnupur.webp', 'bongaon': 'reps/mp-bongaon.webp', 'darjeeling': 'reps/mp-darjeeling.webp', 'diamond-harbour': 'reps/mp-diamond-harbour.webp', 'dum-dum': 'reps/mp-dum-dum.webp', 'ghatal': 'reps/mp-ghatal.webp', 'hooghly': 'reps/mp-hooghly.webp', 'jadavpur': 'reps/mp-jadavpur.webp', 'jhargram': 'reps/mp-kalipada-soren.webp', 'kolkata-dakshin': 'reps/mp-kolkata-dakshin.webp', 'kolkata-uttar': 'reps/mp-kolkata-uttar.webp', 'krishnanagar': 'reps/mp-krishnanagar.webp', 'maldaha-dakshin': 'reps/mp-maldaha-dakshin.webp', 'medinipur': 'reps/mp-medinipur.webp', 'purulia': 'reps/mp-jyotirmay-singh-mahato.webp', 'sreerampur': 'reps/mp-sreerampur.webp' };
  const X_HANDLES = { 242: 'SudipKMukherjee' };

  const ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  const ICON_PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
  const ICON_MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>';
  const ICON_PRINT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';
  const ICON_MAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';

  function acCenterZoom(feature){
    if (!feature) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    if (Array.isArray(feature.bbox) && feature.bbox.length === 4){
      [x0, y0, x1, y1] = feature.bbox;
    } else if (feature.geometry){
      const walk = c => {
        if (!Array.isArray(c) || !c.length) return;
        if (typeof c[0] === 'number' && typeof c[1] === 'number'){
          if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0];
          if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1];
        } else c.forEach(walk);
      };
      walk(feature.geometry.coordinates);
    }
    if (![x0, y0, x1, y1].every(Number.isFinite)) return null;
    const lat = Number(((y0 + y1) / 2).toFixed(4));
    const lng = Number(((x0 + x1) / 2).toFixed(4));
    const span = Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0));
    const zoom = span > 1.2 ? 9 : span > 0.6 ? 10 : span > 0.25 ? 11 : 12;
    return { lat, lng, zoom, bounds: [x0, y0, x1, y1] };
  }
  function wireMapBtn(btn, info){
    if (!btn || !info) return;
    const q = new URLSearchParams({ at: `${info.lat},${info.lng},${info.zoom}` });
    if (info.ac != null && info.ac !== '') q.set('ac', String(info.ac));
    btn.href = `kasa.html?${q.toString()}`;
    if (btn.dataset.mapWired === '1') return;
    btn.dataset.mapWired = '1';
    btn.addEventListener('click', e => {
      if (window.parent && window.parent !== window){
        e.preventDefault();
        window.parent.postMessage({ type: 'parishkar:focus-map', lat: info.lat, lng: info.lng, zoom: info.zoom, bounds: info.bounds || null, ac: info.ac, state: info.state || '' }, location.origin);
      }
    });
  }

  function tokens(s){
    const stop = new Set(['dr','smt','shri','sri','sk','md','mr','mrs','ms','adv','prof','chandra','kumar','kumari','ram','roy','ray','das','dey','mondal','mandal','singh','singha']);
    return String(s || '').toLowerCase().replace(/[.-]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !stop.has(w));
  }
  function differsFromNeva(leaderName, nevaEn){
    if (!leaderName || !nevaEn) return false;
    const a = new Set(tokens(leaderName));
    const b = tokens(nevaEn);
    if (!a.size || !b.length) return false;
    if (b.some(w => a.has(w))) return false;
    const norm = s => s.toLowerCase().replace(/[^a-z]/g, '');
    const na = norm(leaderName), nb = norm(nevaEn);
    return na.slice(0, 4) !== nb.slice(0, 4) && na.slice(-4) !== nb.slice(-4);
  }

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
  const fromReportId = q.get('from') || '';
  const body = $('mla-body');
  const msg = $('mla-msg');
  msg.hidden = true;
  body.hidden = false;
  let cachedReports = null;

  const picker = $('mla-picker'), sel = $('mla-seat-select');
  sel.innerHTML = '<option value="">All 294 MLAs…</option>' + seats.map(s =>
    `<option value="${s.ac}">${s.ac}. ${esc(s.name)} — ${esc(s.person)}</option>`
  ).join('');
  sel.addEventListener('change', () => {
    const nextAc = sel.value;
    if (!nextAc) {
      renderDirectory();
      if (history.replaceState) history.replaceState(null, '', 'mla.html');
      return;
    }
    const nextHit = seats.find(s => String(s.ac) === nextAc);
    if (nextHit) {
      renderProfile(nextHit);
      const nextUrl = `mla.html?ac=${encodeURIComponent(nextAc)}${fromReportId ? '&from=' + encodeURIComponent(fromReportId) : ''}`;
      if (history.replaceState) history.replaceState(null, '', nextUrl);
      if (window.parent && window.parent !== window) {
        try { window.parent.postMessage({ type: 'parishkar:panel-url', url: nextUrl, rep: `ac:${nextAc}` }, location.origin); } catch (_) {}
      }
      window.scrollTo(0, 0);
    }
  });

  function mountExecCounterpart(slotId, stName, distName){
    const slot = $(slotId);
    if (!slot || !stName) return;
    const stSlug = String(stName || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const cacheKey = '__parishkarCadre_' + (stSlug || 'all');
    const loadShard = stSlug
      ? fetch(`places/in/cadre/${stSlug}.json`).then(r => r.ok ? r.json() : null).catch(() => null)
      : Promise.resolve(null);
    (window[cacheKey] ||= loadShard.then(sh => sh || (window.__parishkarCadrePromise ||= fetch('places/in/ias_ips_officers.json').then(r => r.ok ? r.json() : null).catch(() => null)))).then(cd => {
      if (!slot.isConnected || !cd?.officers) return;
      const norm = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const sn = norm(stName), dn = norm(distName);
      const stRows = cd.officers.filter(o => { const os = norm(o.state); return os === sn || os.includes(sn) || sn.includes(os); });
      const isDm = o => /collector|district magistrate|deputy commissioner/i.test(`${o.designation || ''} ${o.placeOfPosting || ''}`);
      const strictDist = o => {
        const op = norm(o.placeOfPosting);
        if (op) return op.includes(dn);
        return norm(o.district).includes(dn);
      };
      const dnRows = dn ? stRows.filter(strictDist) : [];
      let hits = dnRows.filter(isDm);
      if (!hits.length) hits = dnRows;
      if (!hits.length) return;
      const nameKey = s => String(s || '').toLowerCase().replace(/\b(shri|sri|smt|dr|mr|mrs|ms|prof|adv)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).sort().join(' ');
      const byName = new Map();
      const score = o => (o.batch ? 2 : 0) + (o.verifiedDate ? 2 : 0) + (o.sourceUrl ? 1 : 0);
      hits.forEach(o => {
        const k = nameKey(o.name) || norm(o.name);
        const prev = byName.get(k);
        if (!prev || score(o) > score(prev)) byName.set(k, o);
      });
      hits = Array.from(byName.values());
      slot.innerHTML = `<h2 class="mp-h">Executive counterpart (IAS / IPS)</h2><div class="mp-box">${hits.slice(0, 3).map(o => `<div class="mp-row" style="align-items:flex-start;"><div><b>${esc(o.name)}</b> <span class="mp-chip" style="font-size:11px;padding:1px 7px;">${esc(o.service)}${o.batch ? ' ' + esc(o.batch) : ''}</span><div class="mp-src" style="margin:2px 0 0;">${esc(o.designation || '')}${o.placeOfPosting ? ' · Posted at: ' + esc(o.placeOfPosting) : ''}${o.verifiedDate ? ' · Since ' + esc(o.verifiedDate) : ''}</div></div><div class="mp-val">${o.sourceUrl ? `<a href="${esc(o.sourceUrl)}" target="_blank" rel="noopener">Source ↗</a>` : ''}</div></div>`).join('')}<p class="mp-src" style="margin:8px 0 0;"><a href="cadre.html">Browse all ${(cd.summary?.total || cd.officers.length).toLocaleString()} serving IAS &amp; IPS officers →</a></p></div>`;
    });
  }

  function renderProfile(s){
    picker.hidden = false;
    sel.value = String(s.ac);
    $('mla-back').href = 'mla.html';
    $('mla-back').textContent = '← All 294 MLAs';
    document.title = `${s.person} — MLA, ${s.name} (AC ${s.ac}) — Parishkar`;

    const nv = s.neva || {};
    const ini = esc(initials(s.person));
    const av = s.photo && s.photo.url
      ? `<img class="mp-av" src="${esc(s.photo.url)}" alt="${esc(s.person)}" loading="lazy" referrerpolicy="no-referrer" onerror="var d=document.createElement('div');d.className='mp-av is-initials';d.setAttribute('aria-hidden','true');d.textContent='${ini}';this.replaceWith(d);">`
      : `<div class="mp-av is-initials" aria-hidden="true">${ini}</div>`;
    const creditParts = [];
    if (s.photo && s.photo.url){
      if (s.photo.source === 'neva'){
        creditParts.push('Official portrait · WBLA / NeVA');
      } else {
        if (s.photo.author) creditParts.push(s.photo.author);
        if (s.photo.licence) creditParts.push(s.photo.licence);
        if (s.photo.page) creditParts.push('Wikimedia Commons');
      }
    }
    const creditHtml = creditParts.length
      ? `<div class="mp-credit">${s.photo.page ? `<a href="${esc(s.photo.page)}" target="_blank" rel="noopener">Photo: ${esc(creditParts.join(' · '))}</a>` : `Photo: ${esc(creditParts.join(' · '))}`}</div>`
      : '';

    const chips = [
      `<span class="mp-chip">AC ${s.ac}</span>`,
      s.district ? `<span class="mp-chip">${esc(s.district)} district</span>` : '',
      s.minister ? `<span class="mp-chip is-min">${esc(RANK[s.minister.rank] || 'Minister')}</span>` : '',
      s.affidavit && s.affidavit.serious ? `<span class="mp-chip is-warn">Serious case declared (ADR)</span>` : ''
    ].filter(Boolean).join('');

    const rtiHref = `rti-letter.html?state=West%20Bengal&district=${encodeURIComponent(s.district || '')}&ls=${encodeURIComponent(s.pcName || '')}&ac=${encodeURIComponent(s.ac + ' - ' + s.name)}`;
    const hasPuruliaReports = s.ac >= 238 && s.ac <= 246;

    const diffWarn = differsFromNeva(s.person, nv.nameEn)
      ? `<div class="mp-box" style="margin-top:.85rem;border-color:rgba(180,83,9,.45);"><p class="mp-src" style="margin:0;color:var(--warn);"><strong>Note:</strong> Official WBLA NeVA currently lists <strong>${esc(nv.nameEn)}</strong> for AC ${s.ac} (checked ${esc(data.sources.nevaChecked || data.checked)}), while our May 2026 election winner list has <strong>${esc(s.person)}</strong>.</p></div>`
      : '';

    const contactRows = [];
    if (nv.mobile) contactRows.push(`<div class="mp-row"><div>Mobile number</div><div class="mp-val"><a href="tel:+91${esc(nv.mobile)}" style="color:var(--accent);text-decoration:none;">+91 ${esc(nv.mobile)}</a></div></div>`);
    if (nv.officePhone) contactRows.push(`<div class="mp-row"><div>Office telephone</div><div class="mp-val"><a href="tel:${esc(nv.officePhone)}" style="color:var(--accent);text-decoration:none;">${esc(nv.officePhone)}</a></div></div>`);
    if (nv.email) contactRows.push(`<div class="mp-row"><div>Email</div><div class="mp-val" style="white-space:normal;word-break:break-all;font-size:.88rem;"><a href="mailto:${esc(nv.email)}" style="color:var(--accent);text-decoration:none;">${esc(nv.email)}</a></div></div>`);
    const fmtAddr = s => String(s || '').replace(/\s*Dist\.\s*-\s*/gi, ', Dist. ').replace(/\s*PIN\s*-\s*/gi, 'PIN ').replace(/,{2,}/g, ',').replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim();
    if (nv.permanentAddress) contactRows.push(`<div class="mp-row" style="align-items:flex-start;"><div>Permanent address</div><div class="mp-val" style="white-space:normal;max-width:64%;font-size:.84rem;font-weight:500;line-height:1.4;text-align:right;">${esc(fmtAddr(nv.permanentAddress))}</div></div>`);
    if (nv.localAddress) contactRows.push(`<div class="mp-row" style="align-items:flex-start;"><div>Local address</div><div class="mp-val" style="white-space:normal;max-width:64%;font-size:.84rem;font-weight:500;line-height:1.4;text-align:right;">${esc(fmtAddr(nv.localAddress))}</div></div>`);
    const contactHtml = contactRows.length ? `
      <h2 class="mp-h">Official contact details (WBLA / NeVA)</h2>
      <div class="mp-box">
        ${contactRows.join('')}
        <p class="mp-src">Source: ${nv.profileUrl ? `<a href="${esc(nv.profileUrl)}" target="_blank" rel="noopener">Official WBLA NeVA member profile ↗</a>` : `<a href="https://wbla.neva.gov.in/" target="_blank" rel="noopener">West Bengal Legislative Assembly (NeVA)</a>`} · Checked ${esc(data.sources.nevaChecked || data.checked)}.</p>
      </div>` : `
      <h2 class="mp-h">Contact &amp; official directory</h2>
      <div class="mp-box">
        <p class="mp-src" style="margin:0;">No active WBLA NeVA directory entry found for AC ${s.ac}. Use the <a href="offices.html#rti-pio-directory">Offices &amp; PIO Directory</a> or file a <a href="${esc(rtiHref)}">Section 6(1) RTI</a>.</p>
      </div>`;

    const bioRows = [];
    if (nv.nameBn) bioRows.push(`<div class="mp-row"><div>Name (Bengali)</div><div class="mp-val" style="white-space:normal;">${esc(nv.nameBn)}</div></div>`);
    if (nv.dob) bioRows.push(`<div class="mp-row"><div>Date of birth</div><div class="mp-val">${esc(nv.dob)}</div></div>`);
    if (nv.fatherName) bioRows.push(`<div class="mp-row"><div>Father's name</div><div class="mp-val" style="white-space:normal;">${esc(nv.fatherName)}</div></div>`);
    if (nv.maritalStatus) bioRows.push(`<div class="mp-row"><div>Marital status</div><div class="mp-val">${esc(nv.maritalStatus)}</div></div>`);
    if (nv.spouse) bioRows.push(`<div class="mp-row"><div>Spouse</div><div class="mp-val" style="white-space:normal;">${esc(nv.spouse)}</div></div>`);
    const fmtChildren = s => {
      const raw = String(s || '').trim();
      const sm = raw.match(/son\(s\)\s*:\s*(\d+)/i);
      const dm = raw.match(/daughter\(s\)\s*:\s*(\d+)/i);
      if (!sm && !dm) return raw.replace(/\s*:\s*/g, ': ');
      const parts = [];
      const sn = sm ? Number(sm[1]) : 0, dn = dm ? Number(dm[1]) : 0;
      if (sn > 0) parts.push(`${sn} son${sn === 1 ? '' : 's'}`);
      if (dn > 0) parts.push(`${dn} daughter${dn === 1 ? '' : 's'}`);
      return parts.length ? parts.join(', ') : 'None declared';
    };
    if (nv.children) bioRows.push(`<div class="mp-row"><div>Children</div><div class="mp-val" style="white-space:normal;">${esc(fmtChildren(nv.children))}</div></div>`);
    if (nv.qualification) bioRows.push(`<div class="mp-row"><div>Highest qualification</div><div class="mp-val" style="white-space:normal;">${esc(nv.qualification)}</div></div>`);
    if (nv.category) bioRows.push(`<div class="mp-row"><div>Category</div><div class="mp-val">${esc(nv.category)}</div></div>`);
    const qn = nv.questions, cn = nv.committees, nn = nv.notices;
    if ((qn != null || cn != null || nn != null) && !Number(qn || 0) && !Number(cn || 0) && !Number(nn || 0)){
      bioRows.push('<div class="mp-row"><div>Legislative activity</div><div class="mp-val" style="color:var(--muted,#64748b);font-weight:500;">0 recorded on NeVA</div></div>');
    } else {
      if (qn != null) bioRows.push(`<div class="mp-row"><div>Assembly questions</div><div class="mp-val">${esc(qn)}</div></div>`);
      if (cn != null) bioRows.push(`<div class="mp-row"><div>Committees</div><div class="mp-val">${esc(cn)}</div></div>`);
      if (nn != null) bioRows.push(`<div class="mp-row"><div>Notices</div><div class="mp-val">${esc(nn)}</div></div>`);
    }
    const bioHtml = bioRows.length ? `
      <h2 class="mp-h">Assembly profile (WBLA / NeVA)</h2>
      <div class="mp-box">
        ${bioRows.join('')}
        ${nv.profileUrl ? `<p class="mp-src"><a href="${esc(nv.profileUrl)}" target="_blank" rel="noopener">View full legislative tabs (Questions, Notice, Assurances, Committee, Debates, Bills) on NeVA ↗</a></p>` : ''}
      </div>` : '';

    const a = s.affidavit;
    const hasMoney = a && (a.assets != null || a.liab != null);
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
      <h2 class="mp-h">Donor &amp; conflict-of-interest disclosures</h2>
      <div class="mp-box"><p class="mp-src" style="margin:0 0 .35rem;">No seat-level donor or conflict-of-interest disclosure is indexed here yet. We do not display unverified figures.</p>
      <p class="mp-src" style="margin:0;">Official portals: <a href="https://affidavit.eci.gov.in/" target="_blank" rel="noopener">ECI Affidavits ↗</a> · <a href="https://www.eci.gov.in/disclosure-of-electoral-bonds" target="_blank" rel="noopener">ECI Electoral Bonds Disclosure ↗</a></p></div>
      <h2 class="mp-h">Sworn election affidavit (MyNeta / ADR)</h2>
      <div class="mp-stats">
        <div class="mp-stat"><b>${a.assets != null ? esc(shortInr(a.assets)) : '—'}</b><span>Declared assets</span></div>
        <div class="mp-stat"><b>${a.liab != null ? esc(shortInr(a.liab)) : '—'}</b><span>Liabilities</span></div>
        <div class="mp-stat${a.cases > 0 ? ' is-warn' : ''}"><b>${a.cases != null ? a.cases : '—'}</b><span>Criminal cases</span></div>
      </div>
      <div class="mp-box" style="margin-top:.75rem;">
        ${hasMoney ? `<div class="mp-row"><div>Net worth (assets − liabilities)</div><div class="mp-val">${esc(inr(netWorth))}</div></div>` : `<div class="mp-row"><div>Declared assets &amp; liabilities</div><div class="mp-val" style="color:var(--mute);font-weight:500;font-size:.9rem;">Not parsed yet — see MyNeta</div></div>`}
        <div class="mp-row"><div>Education</div><div class="mp-val" style="white-space:normal;max-width:58%;">${esc(a.edu || '—')}</div></div>
        ${a.prevAssets != null ? `<div class="mp-row"><div>Previous election (${esc(a.prevElection || 'prior')})<small>${growth != null ? `${growth >= 0 ? '+' : ''}${growth}% asset change` : ''}${a.growthRemarks ? ` · ${esc(a.growthRemarks)}` : ''}</small></div><div class="mp-val">${esc(shortInr(a.prevAssets))}</div></div>` : ''}
        <p class="mp-src">Source: <a href="${esc(a.url)}" target="_blank" rel="noopener">MyNeta / ADR candidate affidavit ↗</a>${a.cmp ? ` · <a href="${esc(a.cmp)}" target="_blank" rel="noopener">Asset comparison</a>` : ''} · Checked ${esc(data.sources.affidavitsChecked || data.checked)}.</p>
      </div>` : `
      <h2 class="mp-h">Sworn election affidavit</h2>
      <div class="mp-box"><p class="mp-src" style="margin:0;">No matching MyNeta affidavit on record yet for AC ${s.ac}.</p></div>`;

    const mpPhoto = s.pcSlug && MP_PHOTOS[s.pcSlug];
    const mpIni = esc(initials(s.mp || 'MP'));
    const mpAv = mpPhoto
      ? `<img class="mp-link-av" src="${esc(mpPhoto)}" alt="${esc(s.mp || '')}" onerror="var d=document.createElement('div');d.className='mp-link-av';d.textContent='${mpIni}';this.replaceWith(d);">`
      : `<div class="mp-link-av" aria-hidden="true">${mpIni}</div>`;

    const mpHtml = s.pcName ? `
      <h2 class="mp-h">Lok Sabha MP for this constituency</h2>
      <div class="mp-box">
        <div class="mp-link-card">
          <div class="mp-link-who">
            ${mpAv}
            <div>
              <div style="font-weight:700;font-size:.98rem;">${esc(s.mp || 'Vacant')}</div>
              <div style="font-size:.82rem;color:var(--mute);margin-top:.12rem;">${esc(s.pcName)} (PC ${s.pc})${s.mpParty ? ' · <span class="' + partyClass(s.mpParty) + '">' + esc(s.mpParty) + '</span>' : ''}</div>
            </div>
          </div>
          <a class="mp-btn mp-btn-sec" href="mp.html?state=west-bengal&amp;seat=${encodeURIComponent(s.pcSlug || '')}${fromReportId ? '&amp;from=' + encodeURIComponent(fromReportId) : ''}">View MP →</a>
        </div>
      </div>` : '';

    body.innerHTML = `
      <section class="mp-head">
        ${av}
        <div>
          <h1 class="mp-name">${esc(s.person)}</h1>
          <div class="mp-sub">MLA · ${esc(s.name)} (AC ${s.ac}) · <span class="${partyClass(s.party)}">${esc(s.party)}</span></div>
          <div class="mp-chips">${chips}</div>
          ${creditHtml}
        </div>
      </section>
      <div id="mla-from-banner"></div>
      <div class="mp-actions-primary">
        <button class="mp-btn" type="button" id="mla-share">${ICON_SHARE}<span>Share profile</span></button>
        ${nv.mobile
          ? `<a class="mp-btn mp-btn-sec" href="tel:+91${esc(nv.mobile)}">${ICON_PHONE}<span>Call MLA</span></a>`
          : (nv.email ? `<a class="mp-btn mp-btn-sec" href="mailto:${esc(nv.email)}">${ICON_MAIL}<span>Email MLA</span></a>` : `<a class="mp-btn mp-btn-sec" href="${esc(rtiHref)}">Draft RTI →</a>`)}
      </div>
      <div class="mp-actions" style="align-items:center;gap:6px;">
        <a class="mp-btn mp-btn-sec" id="mla-show-map" href="kasa.html" target="_top">${ICON_MAP}<span>Show on map</span></a>
        <details class="mp-more-tools" style="display:inline-block;">
          <summary class="mp-btn mp-btn-sec" style="list-style:none;cursor:pointer;">${((document.documentElement.lang||"").startsWith("bn")?"আরও টুল ▾":(document.documentElement.lang||"").startsWith("hi")?"और टूल ▾":"More tools ▾")}</summary>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
            ${nv.mobile && nv.email ? `<a class="mp-btn mp-btn-sec" href="mailto:${esc(nv.email)}">${ICON_MAIL}<span>Email</span></a>` : ''}
            ${nv.profileUrl ? `<a class="mp-btn mp-btn-sec" href="${esc(nv.profileUrl)}" target="_blank" rel="noopener">NeVA profile ↗</a>` : ''}
            <button class="mp-btn mp-btn-sec" type="button" id="mla-copy-brief">Copy brief</button>
            <button class="mp-btn mp-btn-sec" type="button" onclick="window.print()">${ICON_PRINT}<span>Print</span></button>
            ${nv.mobile || nv.email ? `<a class="mp-btn mp-btn-sec" href="${esc(rtiHref)}">Draft RTI</a>` : ''}
            <a class="mp-btn mp-btn-sec" href="mlalad.html">MLA/MP Funds →</a>
            <a class="mp-btn mp-btn-sec" href="audit.html">Audit →</a>
            ${s.ac === 242 ? '<a class="mp-btn mp-btn-sec" href="ward.html">Purulia town wards →</a>' : ''}
          </div>
        </details>
      </div>
      ${hasPuruliaReports ? `
        <div class="rr-tabs" role="tablist" aria-label="MLA profile views">
          <button type="button" class="rr-tab is-active" data-mla-tab="overview" role="tab" aria-selected="true">Overview</button>
          <button type="button" class="rr-tab" data-mla-tab="reports" role="tab" aria-selected="false">Reports <span class="rr-tab-count" id="mla-reports-badge" hidden></span></button>
        </div>` : ''}
      <div id="mla-pane-overview">
        ${diffWarn}
        <div id="mla-exec-slot"></div>
        ${contactHtml}
        ${bioHtml}
        ${minHtml}
        ${affHtml}
        ${mpHtml}
      </div>
      ${hasPuruliaReports ? `<div id="mla-pane-reports" hidden><h2 class="mp-h">Live civic reports</h2><div id="mla-reports-container"><p class="mp-nr">Loading live reports…</p></div></div>` : ''}`;

    if (fromReportId && window.ParishkarRepReports) {
      window.ParishkarRepReports.renderFromBanner($('mla-from-banner'), fromReportId, s.person, X_HANDLES[s.ac] || '');
    }

    if (hasPuruliaReports) {
      const setMlaTab = tab => {
        body.querySelectorAll('[data-mla-tab]').forEach(b => {
          const on = b.getAttribute('data-mla-tab') === tab;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        $('mla-pane-overview').hidden = tab !== 'overview';
        $('mla-pane-reports').hidden = tab !== 'reports';
        try { history.replaceState(null, '', location.pathname + location.search + (tab === 'overview' ? '' : '#' + tab)); } catch (_) {}
      };
      body.querySelectorAll('[data-mla-tab]').forEach(btn => {
        btn.addEventListener('click', () => setMlaTab(btn.getAttribute('data-mla-tab')));
      });
      if ((location.hash || '').replace(/^#/, '') === 'reports') setMlaTab('reports');
      if (window.ParishkarRepReports) {
        const apply = rows => {
          const filtered = window.ParishkarRepReports.filterForMla(rows, s.ac);
          const badge = $('mla-reports-badge');
          if (badge) { badge.textContent = filtered.length ? String(filtered.length) : ''; badge.hidden = !filtered.length; }
          window.ParishkarRepReports.renderPanel($('mla-reports-container'), filtered, {
            mapHref: 'kasa.html',
            areaKey: 'ac:' + s.ac,
            areaLabel: `${s.name} (AC ${s.ac})`,
            dept: 'District Magistrate / BDO / Municipality',
            emptyNote: `No live civic reports mapped to ${s.name} (AC ${s.ac}) yet.`
          });
        };
        if (cachedReports) apply(cachedReports);
        else window.ParishkarRepReports.load().then(rows => { cachedReports = rows; apply(rows); });
      }
    }

    mountExecCounterpart('mla-exec-slot', 'West Bengal', s.district || s.name || '');
    const mapBtn = $('mla-show-map');
    if (mapBtn){
      (window.__parishkarWbAcPromise ||= fetch('places/wb_assembly.geojson').then(r => r.ok ? r.json() : null).catch(() => null)).then(geo => {
        if (!mapBtn.isConnected || !geo?.features) return;
        const feat = geo.features.find(f => Number(f.properties?.ac) === Number(s.ac));
        const cz = acCenterZoom(feat);
        if (cz) wireMapBtn(mapBtn, { ...cz, ac: s.ac, state: 'West Bengal' });
      });
    }

    const copyBriefBtn = $('mla-copy-brief');
    if (copyBriefBtn) {
      copyBriefBtn.addEventListener('click', async () => {
        const aff = s.affidavit || {};
        const lines = [
          `${s.person} — MLA, ${s.name} (AC ${s.ac}, ${s.party})`,
          s.district ? `District: ${s.district}` : '',
          aff.assets != null ? `Affidavit: Assets ${shortInr(aff.assets)}${aff.cases != null ? ` · Cases: ${aff.cases}` : ''}` : '',
          nv.mobile ? `Office phone: +91 ${nv.mobile}` : '',
          nv.email ? `Email: ${nv.email}` : '',
          location.href.split('#')[0]
        ].filter(Boolean).join('\n');
        try {
          await navigator.clipboard.writeText(lines);
          copyBriefBtn.textContent = 'Brief copied';
          setTimeout(() => { copyBriefBtn.textContent = 'Copy brief'; }, 1800);
        } catch (_) { prompt('Copy brief:', lines); }
      });
    }
    $('mla-share').addEventListener('click', async () => {
      const btn = $('mla-share');
      const url = location.href;
      const text = `${s.person} — MLA, ${s.name} (${s.party}), Parishkar Bengal`;
      if (navigator.share) { navigator.share({ title: text, text, url }).catch(() => {}); return; }
      try {
        await navigator.clipboard.writeText(url);
        btn.innerHTML = `${ICON_SHARE}<span>Link copied</span>`;
        setTimeout(() => { btn.innerHTML = `${ICON_SHARE}<span>Share profile</span>`; }, 1800);
      } catch (_) { prompt('Copy link:', url); }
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
    const curQ = q.get('q') || '', curParty = q.get('party') || '', curDist = q.get('dist') || '', curFlag = q.get('flag') || '', curSort = q.get('sort') || 'ac';

    body.innerHTML = `
      <h1 class="mp-name" style="margin-bottom:.25rem;">West Bengal MLAs (2026 Assembly)</h1>
      <p class="mp-sub" style="margin-top:0;">Searchable, sourced directory for every assembly constituency. Updated ${esc(data.checked)}.</p>
      <div class="mp-stats-4">
        <div class="mp-stat is-accent"><b>${c.total || seats.length}</b><span>Seats</span></div>
        <div class="mp-stat"><b>${c.photo || 0}</b><span>Photos</span></div>
        <div class="mp-stat"><b>${c.contact || 0}</b><span>With contact</span></div>
        <div class="mp-stat"><b>${c.minister || 0}</b><span>Ministers</span></div>
      </div>
      <div class="mla-ctl">
        <input type="search" id="mla-q" value="${esc(curQ)}" placeholder="Search MLA, constituency, or district…" aria-label="Search MLAs">
        <select id="mla-party" aria-label="Filter by party"><option value="">All parties</option>${parties.map(p => `<option value="${esc(p)}"${p === curParty ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>
        <select id="mla-dist" aria-label="Filter by district"><option value="">All districts</option>${districts.map(d => `<option value="${esc(d)}"${d === curDist ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select>
        <select id="mla-flag" aria-label="Filter by role"><option value="">All MLAs</option><option value="min"${curFlag === 'min' ? ' selected' : ''}>Ministers only</option><option value="serious"${curFlag === 'serious' ? ' selected' : ''}>Serious case (ADR)</option></select>
        <select id="mla-sort" aria-label="Sort MLAs">
          <option value="ac"${curSort === 'ac' ? ' selected' : ''}>Sort: AC #</option>
          <option value="assets"${curSort === 'assets' ? ' selected' : ''}>Sort: Highest assets</option>
          <option value="cases"${curSort === 'cases' ? ' selected' : ''}>Sort: Most cases</option>
          <option value="name"${curSort === 'name' ? ' selected' : ''}>Sort: Name (A–Z)</option>
        </select>
      </div>
      <div class="mp-src" id="mla-count" style="margin:0 0 .7rem;"></div>
      <div class="mla-grid" id="mla-grid"></div>`;

    const syncUrl = (term, pf, df, ff, sf) => {
      if (!history.replaceState) return;
      const u = new URL(location.href);
      u.searchParams.delete('ac');
      term ? u.searchParams.set('q', term) : u.searchParams.delete('q');
      pf ? u.searchParams.set('party', pf) : u.searchParams.delete('party');
      df ? u.searchParams.set('dist', df) : u.searchParams.delete('dist');
      ff ? u.searchParams.set('flag', ff) : u.searchParams.delete('flag');
      sf && sf !== 'ac' ? u.searchParams.set('sort', sf) : u.searchParams.delete('sort');
      history.replaceState(null, '', u.pathname + u.search);
    };

    const draw = () => {
      const term = ($('mla-q').value || '').trim().toLowerCase();
      const pf = $('mla-party').value, df = $('mla-dist').value, ff = $('mla-flag').value, sf = $('mla-sort').value;
      syncUrl(term, pf, df, ff, sf);
      const list = seats.filter(s => {
        if (pf && s.party !== pf) return false;
        if (df && s.district !== df) return false;
        if (ff === 'min' && !s.minister) return false;
        if (ff === 'serious' && !(s.affidavit && s.affidavit.serious)) return false;
        if (!term) return true;
        return `${s.ac} ${s.name} ${s.person} ${s.party} ${s.district} ${(s.neva && s.neva.nameBn) || ''}`.toLowerCase().includes(term);
      });
      if (sf === 'assets') list.sort((a, b) => ((b.affidavit && b.affidavit.assets) || -1) - ((a.affidavit && a.affidavit.assets) || -1));
      else if (sf === 'cases') list.sort((a, b) => ((b.affidavit && b.affidavit.cases) || 0) - ((a.affidavit && a.affidavit.cases) || 0));
      else if (sf === 'name') list.sort((a, b) => String(a.person || '').localeCompare(String(b.person || '')));
      else list.sort((a, b) => a.ac - b.ac);

      $('mla-count').textContent = `Showing ${list.length} of ${seats.length} MLAs`;
      if (!list.length) {
        $('mla-grid').innerHTML = `<div class="mla-empty"><div>No MLAs match your current search or filters.</div><button type="button" class="mp-btn mp-btn-sec" id="mla-reset-filters">Reset filters</button></div>`;
        const rb = $('mla-reset-filters');
        if (rb) rb.addEventListener('click', () => {
          $('mla-q').value = ''; $('mla-party').value = ''; $('mla-dist').value = ''; $('mla-flag').value = ''; $('mla-sort').value = 'ac';
          draw();
        });
        return;
      }
      $('mla-grid').innerHTML = list.map(s => {
        const ini = esc(initials(s.person));
        const av = s.photo && s.photo.url
          ? `<img class="mla-card-av" src="${esc(s.photo.url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="var d=document.createElement('div');d.className='mla-card-av';d.setAttribute('aria-hidden','true');d.textContent='${ini}';this.replaceWith(d);">`
          : `<div class="mla-card-av" aria-hidden="true">${ini}</div>`;
        const assets = s.affidavit && s.affidavit.assets != null ? ` · ${shortInr(s.affidavit.assets)}` : '';
        const cases = s.affidavit && s.affidavit.cases > 0 ? s.affidavit.cases : 0;
        const badges = [];
        if (s.minister) badges.push(`<span class="mla-badge">${esc(RANK[s.minister.rank] || 'Minister')}</span>`);
        if (cases) badges.push(`<span class="mla-badge mla-badge-cases">${cases} ${cases === 1 ? 'case' : 'cases'}</span>`);
        return `<a class="mla-card" href="mla.html?ac=${s.ac}">${av}<div>
          <div class="mla-card-n">${esc(s.person)}</div>
          <div class="mla-card-s">${s.ac}. ${esc(s.name)} · <span class="${partyClass(s.party)}">${esc(s.party)}</span>${esc(assets)}</div>
          ${badges.length ? `<div class="mla-badges">${badges.join('')}</div>` : ''}
        </div></a>`;
      }).join('');
    };
    ['mla-q', 'mla-party', 'mla-dist', 'mla-flag', 'mla-sort'].forEach(id => $(id).addEventListener('input', draw));
    draw();
  }

  const stateParam = (q.get('state') || 'west-bengal').trim().toLowerCase();
  const seatParam = (q.get('seat') || '').trim().toLowerCase();
  const slugify = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  async function renderAllIndiaMlaProfile(slug, seatSlug){
    picker.hidden = true;
    msg.hidden = false;
    msg.textContent = 'Loading MLA profile…';
    body.hidden = true;

    const [idxData, execData, stateGeo, mpData, mlaDossier] = await Promise.all([
      fetch('places/in/index.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/in_executives.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/in/' + encodeURIComponent(slug) + '.geojson').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/mp/' + encodeURIComponent(slug) + '.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/mla/' + encodeURIComponent(slug) + '.json').then(r => r.ok ? r.json() : null).catch(() => null)
    ]);

    msg.hidden = true;
    body.hidden = false;

    const stateList = buildStateList(idxData, execData);
    const curStateObj = stateList.find(s => s.slug === slug);
    const stateName = curStateObj ? curStateObj.name : slug.replace(/-/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
    const stMeta = (idxData && idxData.states && idxData.states[slug]) || {};
    const execRow = execData ? [].concat(execData.states || [], execData.union_territories || []).find(x => x.slug === slug) : null;

    if (!stateGeo || !Array.isArray(stateGeo.features)){
      $('mla-back').href = 'mla.html?state=' + encodeURIComponent(slug);
      $('mla-back').textContent = `← ${stateName} MLAs`;
      body.innerHTML = `<div class="mla-empty">Could not load assembly data for ${esc(stateName)}.</div>`;
      return;
    }

    const acs = stateGeo.features
      .filter(f => f && f.properties && f.properties.kind === 'ac')
      .map(f => {
        const p = f.properties;
        return {
          ac: p.ac != null ? p.ac : '',
          name: p.name || p.ac || 'Unknown',
          mla: p.mla || '',
          party: p.mla_party || p.party || '',
          pc: p.pc || '',
          mp: p.mp || '',
          mpParty: p.mp_party || '',
          vacant: !!p.mla_vacant || !p.mla,
          feature: f
        };
      })
      .sort((a, b) => (Number(a.ac) || 9999) - (Number(b.ac) || 9999) || a.name.localeCompare(b.name));

    const hit = acs.find(a => slugify(a.name) === seatSlug || (a.ac !== '' && String(a.ac) === seatSlug));
    if (!hit){
      renderAllIndiaState(slug);
      return;
    }

    const renderOne = (a) => {
      const display = a.mla || 'Vacant';
      const ini = esc(a.mla ? initials(a.mla) : '—');
      const acLabel = a.ac !== '' ? `AC ${a.ac}` : 'Assembly constituency';
      const acRti = a.ac !== '' ? `${a.ac} - ${a.name}` : a.name;
      const pcSlug = a.pc ? slugify(a.pc) : '';
      const rtiHref = `rti-letter.html?state=${encodeURIComponent(stateName)}&ls=${encodeURIComponent(a.pc || '')}&ac=${encodeURIComponent(acRti)}`;
      const promisesHref = `promises.html?${a.mla ? 'who=' + encodeURIComponent(a.mla) + '&' : ''}state=${encodeURIComponent(stateName)}`;

      picker.hidden = false;
      sel.innerHTML = `<option value="">All ${esc(stateName)} MLAs…</option>` + acs.map(x => {
        const sVal = slugify(x.name);
        return `<option value="${esc(sVal)}"${sVal === slugify(a.name) ? ' selected' : ''}>${x.ac !== '' ? esc(x.ac) + '. ' : ''}${esc(x.name)} — ${esc(x.mla || 'Vacant')}</option>`;
      }).join('');
      sel.onchange = () => {
        const nextSlug = sel.value;
        if (!nextSlug){
          location.href = `mla.html?state=${encodeURIComponent(slug)}`;
          return;
        }
        const nextHit = acs.find(x => slugify(x.name) === nextSlug);
        if (nextHit){
          renderOne(nextHit);
          if (history.replaceState) history.replaceState(null, '', `mla.html?state=${encodeURIComponent(slug)}&seat=${encodeURIComponent(nextSlug)}`);
          window.scrollTo(0, 0);
        }
      };

      $('mla-back').href = `mla.html?state=${encodeURIComponent(slug)}`;
      $('mla-back').textContent = `← ${stateName} MLAs`;
      document.title = `${display} — MLA, ${a.name} (${stateName}) — Parishkar`;

      const dRec = (mlaDossier && mlaDossier.seats) ? (mlaDossier.seats[slugify(a.name)] || null) : null;
      const dPhoto = dRec && dRec.photo && dRec.photo.url ? dRec.photo : null;
      const av = dPhoto
        ? `<img class="mp-av" src="${esc(dPhoto.url)}" alt="${esc(display)}" loading="lazy" referrerpolicy="no-referrer" onerror="var d=document.createElement('div');d.className='mp-av is-initials';d.setAttribute('aria-hidden','true');d.textContent='${ini}';this.replaceWith(d);">`
        : `<div class="mp-av is-initials" aria-hidden="true">${ini}</div>`;
      const creditParts = [];
      if (dPhoto){
        if (dPhoto.source === 'neva'){
          creditParts.push(dPhoto.licence || `Official portrait · ${stateName} Assembly / NeVA`);
        } else {
          if (dPhoto.author) creditParts.push(dPhoto.author);
          if (dPhoto.licence) creditParts.push(dPhoto.licence);
          if (dPhoto.page) creditParts.push('Wikimedia Commons');
        }
      }
      const creditHtml = creditParts.length
        ? `<div class="mp-credit">${dPhoto.page ? `<a href="${esc(dPhoto.page)}" target="_blank" rel="noopener">Photo: ${esc(creditParts.join(' · '))}</a>` : `Photo: ${esc(creditParts.join(' · '))}`}</div>`
        : '';
      const aff = dRec && dRec.affidavit ? dRec.affidavit : null;
      const hasMoney = aff && (aff.assets != null || aff.liab != null);
      const netWorth = aff && aff.assets != null && aff.liab != null ? aff.assets - aff.liab : null;
      const growth = aff && aff.prevAssets != null && aff.assets != null && aff.prevAssets > 0
        ? Math.round((aff.assets - aff.prevAssets) / aff.prevAssets * 100) : null;

      const chips = [
        a.ac !== '' ? `<span class="mp-chip">${esc(acLabel)}</span>` : '',
        `<span class="mp-chip">${esc(stateName)}</span>`,
        a.vacant ? `<span class="mp-chip is-warn">Seat vacant</span>` : `<span class="mp-chip">Sitting MLA</span>`,
        aff && aff.serious ? `<span class="mp-chip is-warn">Serious case declared (ADR)</span>` : ''
      ].filter(Boolean).join('');

      let mpPhoto = '';
      if (mpData && mpData.seats){
        const mpArr = Array.isArray(mpData.seats) ? mpData.seats : Object.values(mpData.seats);
        const mpRec = mpArr.find(m => slugify(m.name || m.pc || m.constituency || '') === pcSlug);
        if (mpRec && mpRec.photo && mpRec.photo.url) mpPhoto = mpRec.photo.url;
      }
      if (!mpPhoto && slug === 'west-bengal' && pcSlug && MP_PHOTOS[pcSlug]) mpPhoto = MP_PHOTOS[pcSlug];
      const mpIni = esc(initials(a.mp || 'MP'));
      const mpAv = mpPhoto
        ? `<img class="mp-link-av" src="${esc(mpPhoto)}" alt="${esc(a.mp || '')}" onerror="var d=document.createElement('div');d.className='mp-link-av';d.textContent='${mpIni}';this.replaceWith(d);">`
        : `<div class="mp-link-av" aria-hidden="true">${mpIni}</div>`;

      const mpHtml = a.pc ? `
        <h2 class="mp-h">Lok Sabha MP for this constituency</h2>
        <div class="mp-box">
          <div class="mp-link-card">
            <div class="mp-link-who">
              ${mpAv}
              <div>
                <div style="font-weight:700;font-size:.98rem;">${esc(a.mp || 'Vacant')}</div>
                <div style="font-size:.82rem;color:var(--mute);margin-top:.12rem;">${esc(a.pc)}${a.mpParty ? ' · <span class="' + partyClass(a.mpParty) + '">' + esc(a.mpParty) + '</span>' : ''}</div>
              </div>
            </div>
            <a class="mp-btn mp-btn-sec" href="mp.html?state=${encodeURIComponent(slug)}&amp;seat=${encodeURIComponent(pcSlug)}">View MP →</a>
          </div>
        </div>` : '';

      const execHtml = execRow ? `
        <h2 class="mp-h">State executive context (${esc(stateName)})</h2>
        <div class="mp-box">
          ${execRow.cm ? `<div class="mp-row"><div>Chief Minister</div><div class="mp-val" style="white-space:normal;">${esc(execRow.cm)}${execRow.cm_party ? ` <span class="${partyClass(execRow.cm_party)}">${esc(execRow.cm_party)}</span>` : ''}</div></div>` : ''}
          ${execRow.governor ? `<div class="mp-row"><div>${esc(execRow.head_title || 'Governor')}</div><div class="mp-val" style="white-space:normal;">${esc(execRow.governor)}</div></div>` : ''}
          <p class="mp-src"><a href="offices.html?state=${encodeURIComponent(slug)}">View full ${esc(stateName)} offices &amp; executive directory →</a></p>
        </div>` : '';

      const contactHtml = `
        <h2 class="mp-h">Assembly contact &amp; official directory</h2>
        <div class="mp-box">
          <div class="mp-row"><div>Full assembly dossier</div><div class="mp-val" style="color:var(--mute);font-weight:500;font-size:.9rem;">Not indexed yet</div></div>
          <p class="mp-src" style="margin-top:.5rem;">Detailed phone, email, and legislative-question tabs for ${esc(stateName)} are not yet indexed in Parishkar. Use the verified public sources below:</p>
          <div class="mp-actions" style="margin-top:.65rem;">
            ${stMeta.mla_list ? `<a class="mp-btn mp-btn-sec" href="${esc(stMeta.mla_list)}" target="_blank" rel="noopener">Official MLA list ↗</a>` : ''}
            <a class="mp-btn mp-btn-sec" href="offices.html?state=${encodeURIComponent(slug)}">Offices &amp; PIO Directory →</a>
            <a class="mp-btn mp-btn-sec" href="${esc(rtiHref)}">Draft Section 6(1) RTI →</a>
          </div>
        </div>`;

      const affHtml = aff ? `
        <h2 class="mp-h">Sworn election affidavit (MyNeta / ADR)</h2>
        <div class="mp-stats">
          <div class="mp-stat"><b>${aff.assets != null ? esc(shortInr(aff.assets)) : '—'}</b><span>Declared assets</span></div>
          <div class="mp-stat"><b>${aff.liab != null ? esc(shortInr(aff.liab)) : '—'}</b><span>Liabilities</span></div>
          <div class="mp-stat${aff.cases > 0 ? ' is-warn' : ''}"><b>${aff.cases != null ? aff.cases : '—'}</b><span>Criminal cases</span></div>
        </div>
        <div class="mp-box" style="margin-top:.75rem;">
          ${hasMoney ? `<div class="mp-row"><div>Net worth (assets − liabilities)</div><div class="mp-val">${esc(inr(netWorth))}</div></div>` : ''}
          <div class="mp-row"><div>Education</div><div class="mp-val" style="white-space:normal;max-width:58%;">${esc(aff.edu || '—')}</div></div>
          ${aff.prevAssets != null ? `<div class="mp-row"><div>Previous election (${esc(aff.prevElection || 'prior')})<small>${growth != null ? `${growth >= 0 ? '+' : ''}${growth}% asset change` : ''}</small></div><div class="mp-val">${esc(shortInr(aff.prevAssets))}</div></div>` : ''}
          <p class="mp-src">Source: <a href="${esc(aff.url)}" target="_blank" rel="noopener">MyNeta / ADR candidate affidavit ↗</a> · Checked ${esc((mlaDossier.sources && mlaDossier.sources.affidavitsChecked) || mlaDossier.checked || '')}.</p>
        </div>` : `
        <h2 class="mp-h">Sworn election affidavit (MyNeta / ADR)</h2>
        <div class="mp-box">
          <div class="mp-row"><div>Assets, liabilities &amp; cases</div><div class="mp-val" style="color:var(--mute);font-weight:500;font-size:.9rem;">Not indexed yet</div></div>
          <p class="mp-src" style="margin-top:.5rem;">Sworn Election Commission affidavits for ${esc(stateName)} assembly seats are not yet indexed here. We do not display unverified figures.</p>
          <div class="mp-actions" style="margin-top:.65rem;">
            ${stMeta.mla_list ? `<a class="mp-btn mp-btn-sec" href="${esc(stMeta.mla_list)}" target="_blank" rel="noopener">Official MLA list ↗</a>` : ''}
            <a class="mp-btn mp-btn-sec" href="https://rtionline.gov.in/" target="_blank" rel="noopener">Central RTI Online ↗</a>
          </div>
        </div>`;

      body.innerHTML = `
        <section class="mp-head">
          ${av}
          <div>
            <h1 class="mp-name">${esc(display)}</h1>
            <div class="mp-sub">MLA · ${esc(a.name)}${a.ac !== '' ? ` (AC ${esc(a.ac)})` : ''} · ${esc(stateName)}${a.party ? ` · <span class="${partyClass(a.party)}">${esc(a.party)}</span>` : ''}</div>
            <div class="mp-chips">${chips}</div>
            ${creditHtml}
          </div>
        </section>
        <div class="mp-actions-primary">
          <button class="mp-btn" type="button" id="mla-share">${ICON_SHARE}<span>Share profile</span></button>
          <a class="mp-btn mp-btn-sec" href="${esc(rtiHref)}">Draft RTI →</a>
        </div>
        <div class="mp-actions">
          <button class="mp-btn mp-btn-sec" type="button" id="mla-copy-brief">Copy brief</button>
          <button class="mp-btn mp-btn-sec" type="button" onclick="window.print()">${ICON_PRINT}<span>Print</span></button>
          <a class="mp-btn mp-btn-sec" id="mla-show-map" href="kasa.html" target="_top">${ICON_MAP}<span>Show on map</span></a>
          <a class="mp-btn mp-btn-sec" href="mlalad.html">MLA/MP Funds →</a>
          <a class="mp-btn mp-btn-sec" href="audit.html">Audit →</a>
          <a class="mp-btn mp-btn-sec" href="${esc(promisesHref)}">Promises →</a>
          <a class="mp-btn mp-btn-sec" href="offices.html?state=${encodeURIComponent(slug)}">Offices →</a>
          ${stMeta.mla_list ? `<a class="mp-btn mp-btn-sec" href="${esc(stMeta.mla_list)}" target="_blank" rel="noopener">Official list ↗</a>` : ''}
        </div>
        ${contactHtml}
        ${affHtml}
        <div id="mla-exec-slot"></div>
        ${mpHtml}
        ${execHtml}`;

      mountExecCounterpart('mla-exec-slot', stateName, a.district || a.name || '');
      const cz = acCenterZoom(a.feature);
      if (cz) wireMapBtn($('mla-show-map'), { ...cz, ac: a.ac, state: stateName });

      const copyBriefBtn = $('mla-copy-brief');
      if (copyBriefBtn){
        copyBriefBtn.addEventListener('click', async () => {
          const lines = [
            `${display} — MLA, ${a.name}${a.ac !== '' ? ` (AC ${a.ac})` : ''}, ${stateName}${a.party ? ` (${a.party})` : ''}`,
            aff && aff.assets != null ? `Affidavit: Assets ${shortInr(aff.assets)}${aff.cases != null ? ` · Cases: ${aff.cases}` : ''}` : '',
            a.pc ? `Lok Sabha MP: ${a.mp || 'Vacant'} (${a.pc}${a.mpParty ? ', ' + a.mpParty : ''})` : '',
            execRow && execRow.cm ? `CM: ${execRow.cm} (${execRow.cm_party || ''})` : '',
            location.href.split('#')[0]
          ].filter(Boolean).join('\n');
          try {
            await navigator.clipboard.writeText(lines);
            copyBriefBtn.textContent = 'Brief copied';
            setTimeout(() => { copyBriefBtn.textContent = 'Copy brief'; }, 1800);
          } catch (_) { prompt('Copy brief:', lines); }
        });
      }
      const shareBtn = $('mla-share');
      if (shareBtn){
        shareBtn.addEventListener('click', async () => {
          const url = location.href;
          const text = `${display} — MLA, ${a.name} (${stateName}), Parishkar`;
          if (navigator.share) { navigator.share({ title: text, text, url }).catch(() => {}); return; }
          try {
            await navigator.clipboard.writeText(url);
            shareBtn.innerHTML = `${ICON_SHARE}<span>Link copied</span>`;
            setTimeout(() => { shareBtn.innerHTML = `${ICON_SHARE}<span>Share profile</span>`; }, 1800);
          } catch (_) { prompt('Copy link:', url); }
        });
      }
    };

    renderOne(hit);
  }

  async function renderAllIndiaState(slug){
    picker.hidden = true;
    $('mla-back').href = 'kasa.html';
    $('mla-back').textContent = '← Report map';
    msg.hidden = false;
    msg.textContent = 'Loading state MLAs…';
    body.hidden = true;

    const [idxData, execData, stateGeo, stateDossier] = await Promise.all([
      fetch('places/in/index.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/in_executives.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/in/' + encodeURIComponent(slug) + '.geojson').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/mla/' + encodeURIComponent(slug) + '.json').then(r => r.ok ? r.json() : null).catch(() => null)
    ]);

    msg.hidden = true;
    body.hidden = false;

    const stateList = buildStateList(idxData, execData);
    const curStateObj = stateList.find(s => s.slug === slug);
    const stateName = curStateObj ? curStateObj.name : slug.replace(/-/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
    document.title = `${stateName} MLAs — Parishkar`;

    if (!stateGeo || !Array.isArray(stateGeo.features)){
      body.innerHTML = `<div class="mla-ctl">${stateSelectHtml(stateList, slug)}</div><div class="mla-empty">Could not load assembly data for ${esc(stateName)}.</div>`;
      bindStateSwitch();
      return;
    }

    const acs = stateGeo.features
      .map(f => f.properties || {})
      .filter(p => p.kind === 'ac')
      .map(p => ({
        ac: p.ac != null ? p.ac : '',
        name: p.name || p.ac || 'Unknown',
        mla: p.mla || '',
        party: p.mla_party || p.party || '',
        pc: p.pc || '',
        mp: p.mp || '',
        mpParty: p.mp_party || ''
      }));

    if (!acs.length){
      const stMeta = (idxData && idxData.states && idxData.states[slug]) || {};
      const execRow = execData ? [].concat(execData.states || [], execData.union_territories || []).find(x => x.slug === slug) : null;
      const note = stMeta.note || 'Assembly constituency boundaries for this state/UT are being updated following delimitation.';
      body.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.35rem;">
          <h1 class="mp-name" style="margin:0;">${esc(stateName)} MLAs</h1>
          ${stateSelectHtml(stateList, slug)}
        </div>
        <p class="mp-sub" style="margin-top:0;">
          ${execRow && execRow.cm ? `CM: <b>${esc(execRow.cm)}</b> (${esc(execRow.cm_party || '')}) · ` : ''}${execRow && execRow.governor ? `${esc(execRow.head_title || 'Governor')}: <b>${esc(execRow.governor)}</b>` : ''}
        </p>
        <div class="mla-empty" style="text-align:left;margin-top:.8rem;">
          <div style="font-weight:700;color:var(--text-main);margin-bottom:.35rem;">Constituency list pending delimitation update</div>
          <div style="margin-bottom:.85rem;">${esc(note)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:.55rem;">
            <a class="mp-btn" href="mp.html?state=${encodeURIComponent(slug)}">View ${esc(stateName)} Lok Sabha MPs →</a>
            ${stMeta.mla_list ? `<a class="mp-btn mp-btn-sec" href="${esc(stMeta.mla_list)}" target="_blank" rel="noopener">Official MLA list ↗</a>` : ''}
          </div>
        </div>`;
      bindStateSwitch();
      return;
    }

    const sitting = acs.filter(a => a.mla).length;
    const vacant = acs.length - sitting;
    const parties = [...new Set(acs.map(a => a.party).filter(Boolean))].sort();
    const execRow = execData ? [].concat(execData.states || [], execData.union_territories || []).find(x => x.slug === slug) : null;
    const curQ = q.get('q') || '', curParty = q.get('party') || '', curSort = q.get('sort') || 'name';

    body.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.35rem;">
        <h1 class="mp-name" style="margin:0;">${esc(stateName)} MLAs</h1>
        ${stateSelectHtml(stateList, slug)}
      </div>
      <p class="mp-sub" style="margin-top:0;">
        ${execRow && execRow.cm ? `CM: <b>${esc(execRow.cm)}</b> (${esc(execRow.cm_party || '')}) · ` : ''}${execRow && execRow.governor ? `${esc(execRow.head_title || 'Governor')}: <b>${esc(execRow.governor)}</b>` : 'Sourced assembly constituency list.'}
      </p>
      <div class="mp-actions" style="margin:.45rem 0 .25rem;">
        <a class="mp-btn mp-btn-sec" href="mp.html?state=${encodeURIComponent(slug)}">MPs →</a>
        <a class="mp-btn mp-btn-sec" href="mlalad.html?state=${encodeURIComponent(slug)}">MPLADS →</a>
        <a class="mp-btn mp-btn-sec" href="offices.html?state=${encodeURIComponent(slug)}">Offices →</a>
        <a class="mp-btn mp-btn-sec" href="promises.html?state=${encodeURIComponent(stateName)}">Promises →</a>
      </div>
      <div class="mp-stats-4">
        <div class="mp-stat is-accent"><b>${acs.length}</b><span>Seats</span></div>
        <div class="mp-stat"><b>${sitting}</b><span>Sitting MLAs</span></div>
        <div class="mp-stat is-warn"><b>${vacant}</b><span>Vacant</span></div>
        <div class="mp-stat"><b>${parties.length}</b><span>Parties</span></div>
      </div>
      <div class="mla-ctl">
        <input type="search" id="mla-in-q" value="${esc(curQ)}" placeholder="Search MLA, constituency, or MP…" aria-label="Search MLAs">
        <select id="mla-in-party" aria-label="Filter by party"><option value="">All parties</option>${parties.map(p => `<option value="${esc(p)}"${p === curParty ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>
        <select id="mla-in-sort" aria-label="Sort MLAs">
          <option value="name"${curSort === 'name' ? ' selected' : ''}>Sort: Constituency (A–Z)</option>
          <option value="mla"${curSort === 'mla' ? ' selected' : ''}>Sort: MLA (A–Z)</option>
          <option value="party"${curSort === 'party' ? ' selected' : ''}>Sort: Party</option>
        </select>
      </div>
      <div class="mp-src" id="mla-in-count" style="margin:0 0 .7rem;"></div>
      <div class="mla-grid" id="mla-in-grid"></div>`;

    bindStateSwitch();

    const drawIn = () => {
      const term = $('mla-in-q').value.trim().toLowerCase();
      const pf = $('mla-in-party').value;
      const sf = $('mla-in-sort').value;
      let list = acs.filter(a => {
        if (pf && a.party !== pf) return false;
        if (term && !(a.name + ' ' + a.mla + ' ' + a.party + ' ' + a.pc + ' ' + a.mp).toLowerCase().includes(term)) return false;
        return true;
      });
      if (sf === 'mla') list.sort((a, b) => (a.mla || 'zzz').localeCompare(b.mla || 'zzz'));
      else if (sf === 'party') list.sort((a, b) => (a.party || 'zzz').localeCompare(b.party || 'zzz') || a.name.localeCompare(b.name));
      else list.sort((a, b) => a.name.localeCompare(b.name));

      $('mla-in-count').textContent = `Showing ${list.length} of ${acs.length} constituencies`;
      if (!list.length){
        $('mla-in-grid').innerHTML = `<div class="mla-empty"><div>No constituencies match your filters.</div></div>`;
        return;
      }
      $('mla-in-grid').innerHTML = list.map(a => {
        const display = a.mla || 'Vacant';
        const ini = esc(a.mla ? initials(a.mla) : '—');
        const acSlug = slugify(a.name);
        const acHref = `mla.html?state=${encodeURIComponent(slug)}&amp;seat=${encodeURIComponent(acSlug)}`;
        const dRec = (stateDossier && stateDossier.seats) ? stateDossier.seats[acSlug] : null;
        const dPhoto = dRec && dRec.photo && dRec.photo.url ? dRec.photo : null;
        const av = dPhoto
          ? `<img class="mla-card-av" src="${esc(dPhoto.url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="var d=document.createElement('div');d.className='mla-card-av';d.setAttribute('aria-hidden','true');d.textContent='${ini}';this.replaceWith(d);">`
          : `<div class="mla-card-av" aria-hidden="true">${ini}</div>`;
        const aff = dRec && dRec.affidavit ? dRec.affidavit : null;
        const assetsStr = aff && aff.assets != null ? ` · ${shortInr(aff.assets)}` : '';
        const cases = aff && aff.cases > 0 ? aff.cases : 0;
        const badges = [];
        if (cases) badges.push(`<span class="mla-badge mla-badge-cases">${cases} ${cases === 1 ? 'case' : 'cases'}</span>`);
        const mpText = a.mp
          ? `MP: ${esc(a.mp)}${a.pc ? ` (${esc(a.pc)})` : ''}`
          : (a.pc ? `PC: ${esc(a.pc)}` : '');
        return `<a class="mla-card" href="${acHref}">
          ${av}
          <div style="min-width:0;">
            <div class="mla-card-n">${esc(display)}</div>
            <div class="mla-card-s">${a.ac !== '' ? esc(a.ac) + '. ' : ''}${esc(a.name)}${a.party ? ` · <span class="${partyClass(a.party)}">${esc(a.party)}</span>` : ''}${esc(assetsStr)}</div>
            ${mpText ? `<div class="mla-card-s" style="margin-top:.12rem;">${mpText}</div>` : ''}
            ${badges.length ? `<div class="mla-badges">${badges.join('')}</div>` : ''}
          </div>
        </a>`;
      }).join('');
    };

    ['mla-in-q', 'mla-in-party', 'mla-in-sort'].forEach(id => $(id).addEventListener('input', drawIn));
    drawIn();
  }

  async function renderAllIndiaAll(){
    picker.hidden = true;
    $('mla-back').href = 'kasa.html';
    $('mla-back').textContent = '← Report map';
    msg.hidden = false;
    msg.textContent = 'Loading all-India MLA index…';
    body.hidden = true;

    const [idxData, execData, allData] = await Promise.all([
      fetch('places/in/index.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/in_executives.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('places/in/all_mlas.json').then(r => r.ok ? r.json() : null).catch(() => null)
    ]);

    msg.hidden = true;
    body.hidden = false;
    document.title = 'All India MLAs — Parishkar';
    const stateList = buildStateList(idxData, execData);
    if (!allData || !Array.isArray(allData.mlas)){
      body.innerHTML = `<div class="mla-ctl">${stateSelectHtml(stateList, 'all')}</div><div class="mla-empty">Could not load places/in/all_mlas.json.</div>`;
      bindStateSwitch();
      return;
    }

    const rows = allData.mlas;
    const c = allData.counts || {};
    const parties = [...new Set(rows.map(r => r.p).filter(Boolean))].sort();
    const stateOpts = [...new Set(rows.map(r => r.s))].map(slug => {
      const match = rows.find(r => r.s === slug);
      return [slug, match ? match.sn : slug];
    }).sort((a, b) => a[1].localeCompare(b[1]));
    const curQ = q.get('q') || '', curParty = q.get('party') || '', curSort = q.get('sort') || 'sn';

    body.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.35rem;">
        <h1 class="mp-name" style="margin:0;">All India MLAs</h1>
        ${stateSelectHtml(stateList, 'all')}
      </div>
      <p class="mp-sub" style="margin-top:0;">Searchable nationwide index across ${c.states || stateOpts.length} states &amp; UTs. Updated ${esc(allData.updated || '—')}.</p>
      <div class="mp-actions" style="margin:.45rem 0 .25rem;">
        <a class="mp-btn mp-btn-sec" href="offices.html">Offices &amp; Executives →</a>
        <a class="mp-btn mp-btn-sec" href="mlalad.html">MPLADS Explorer →</a>
        <a class="mp-btn mp-btn-sec" href="promises.html">All Officials (4,737) →</a>
        <a class="mp-btn mp-btn-sec" href="rti-letter.html">Draft RTI →</a>
      </div>
      <div class="mp-stats-4">
        <div class="mp-stat is-accent"><b>${(c.total || rows.length).toLocaleString('en-IN')}</b><span>Seats</span></div>
        <div class="mp-stat"><b>${(c.sitting || 0).toLocaleString('en-IN')}</b><span>Sitting MLAs</span></div>
        <div class="mp-stat is-warn"><b>${c.vacant || 0}</b><span>Vacant</span></div>
        <div class="mp-stat"><b>${c.states || stateOpts.length}</b><span>States / UTs</span></div>
      </div>
      <div class="mla-ctl">
        <input type="search" id="mla-all-q" value="${esc(curQ)}" placeholder="Search any MLA, constituency, state, or MP…" aria-label="Search all India MLAs">
        <select id="mla-all-st" aria-label="Filter by state"><option value="">All states &amp; UTs</option>${stateOpts.map(([sl, nm]) => `<option value="${esc(sl)}">${esc(nm)}</option>`).join('')}</select>
        <select id="mla-all-party" aria-label="Filter by party"><option value="">All parties</option>${parties.map(p => `<option value="${esc(p)}"${p === curParty ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>
        <select id="mla-all-sort" aria-label="Sort MLAs">
          <option value="sn"${curSort === 'sn' ? ' selected' : ''}>Sort: State</option>
          <option value="m"${curSort === 'm' ? ' selected' : ''}>Sort: MLA (A–Z)</option>
          <option value="n"${curSort === 'n' ? ' selected' : ''}>Sort: Constituency (A–Z)</option>
          <option value="p"${curSort === 'p' ? ' selected' : ''}>Sort: Party</option>
        </select>
      </div>
      <div class="mp-src" id="mla-all-count" style="margin:0 0 .7rem;"></div>
      <div class="mla-grid" id="mla-all-grid"></div>
      <div id="mla-all-more" style="text-align:center;margin-top:1.1rem;"></div>`;

    bindStateSwitch();
    let limit = 120;

    const drawAll = (resetLimit) => {
      if (resetLimit) limit = 120;
      const term = $('mla-all-q').value.trim().toLowerCase();
      const sfState = $('mla-all-st').value;
      const pf = $('mla-all-party').value;
      const sf = $('mla-all-sort').value;
      let list = rows.filter(r => {
        if (sfState && r.s !== sfState) return false;
        if (pf && r.p !== pf) return false;
        if (term && !(r.m + ' ' + r.n + ' ' + r.sn + ' ' + r.p + ' ' + r.pc + ' ' + r.mp).toLowerCase().includes(term)) return false;
        return true;
      });
      if (sf === 'm') list.sort((a, b) => (a.m || 'zzz').localeCompare(b.m || 'zzz'));
      else if (sf === 'n') list.sort((a, b) => a.n.localeCompare(b.n));
      else if (sf === 'p') list.sort((a, b) => (a.p || 'zzz').localeCompare(b.p || 'zzz') || a.sn.localeCompare(b.sn));
      else list.sort((a, b) => a.sn.localeCompare(b.sn) || a.n.localeCompare(b.n));

      const shown = list.slice(0, limit);
      $('mla-all-count').textContent = `Showing ${shown.length.toLocaleString('en-IN')} of ${list.length.toLocaleString('en-IN')} matching constituencies`;
      if (!shown.length){
        $('mla-all-grid').innerHTML = `<div class="mla-empty"><div>No MLAs match your search or filters.</div></div>`;
        $('mla-all-more').innerHTML = '';
        return;
      }
      $('mla-all-grid').innerHTML = shown.map(r => {
        const display = r.m || 'Vacant';
        const ini = esc(r.m ? initials(r.m) : '—');
        const mpText = r.mp
          ? `MP: ${esc(r.mp)}${r.pc ? ` (${esc(r.pc)})` : ''}`
          : (r.pc ? `PC: ${esc(r.pc)}` : '');
        const inner = `<div class="mla-card-av" aria-hidden="true">${ini}</div>
          <div style="min-width:0;">
            <div class="mla-card-n">${esc(display)}</div>
            <div class="mla-card-s">${esc(r.n)}, ${esc(r.sn)}${r.p ? ` · <span class="${partyClass(r.p)}">${esc(r.p)}</span>` : ''}</div>
            ${mpText ? `<div class="mla-card-s" style="margin-top:.12rem;">${mpText}</div>` : ''}
          </div>`;
        return r.wb && r.ac
          ? `<a class="mla-card" href="mla.html?ac=${r.ac}">${inner}</a>`
          : `<a class="mla-card" href="mla.html?state=${encodeURIComponent(r.s)}&amp;seat=${encodeURIComponent(slugify(r.n))}">${inner}</a>`;
      }).join('');

      $('mla-all-more').innerHTML = list.length > shown.length
        ? `<button type="button" class="mp-btn mp-btn-sec" id="mla-all-more-btn">Show more (${(list.length - shown.length).toLocaleString('en-IN')} left)</button>`
        : '';
      const mb = $('mla-all-more-btn');
      if (mb) mb.addEventListener('click', () => { limit += 120; drawAll(false); });
    };

    ['mla-all-q', 'mla-all-st', 'mla-all-party', 'mla-all-sort'].forEach(id => $(id).addEventListener('input', () => drawAll(true)));
    drawAll(true);
  }

  function buildStateList(idxData, execData){
    const out = [
      { slug: 'all', name: 'All India (3,866 seats)' },
      { slug: 'west-bengal', name: 'West Bengal (294 full dossiers)' }
    ];
    const seen = new Set(['west-bengal']);
    const states = (idxData && idxData.states) || {};
    Object.keys(states).sort((a, b) => (states[a].name || a).localeCompare(states[b].name || b)).forEach(slug => {
      if (seen.has(slug)) return;
      const ex = execData ? [].concat(execData.states || [], execData.union_territories || []).find(x => x.slug === slug) : null;
      if (ex && ex.type === 'ut' && !ex.cm) return; // skip UTs without legislative assemblies
      seen.add(slug);
      out.push({ slug, name: states[slug].name || slug });
    });
    return out;
  }

  function stateSelectHtml(list, cur){
    return `<div class="mp-picker"><label for="mla-state-select">State / UT</label><select id="mla-state-select" aria-label="Select state or union territory">${list.map(s => `<option value="${esc(s.slug)}"${s.slug === cur ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>`;
  }

  function bindStateSwitch(){
    const stSel = $('mla-state-select');
    if (!stSel) return;
    stSel.addEventListener('change', () => {
      const next = stSel.value;
      const u = new URL(location.href);
      u.searchParams.delete('ac'); u.searchParams.delete('seat'); u.searchParams.delete('q'); u.searchParams.delete('party'); u.searchParams.delete('dist'); u.searchParams.delete('flag'); u.searchParams.delete('sort');
      if (next === 'west-bengal') u.searchParams.delete('state');
      else u.searchParams.set('state', next);
      location.href = u.toString();
    });
  }

  // Also inject the State / UT switcher into the default West Bengal directory view
  const origRenderDir = renderDirectory;
  renderDirectory = async function(){
    origRenderDir();
    const h1 = body.querySelector('h1.mp-name');
    if (!h1 || $('mla-state-select')) return;
    const idxData = await fetch('places/in/index.json').then(r => r.ok ? r.json() : null).catch(() => null);
    const execData = await fetch('places/in_executives.json').then(r => r.ok ? r.json() : null).catch(() => null);
    const list = buildStateList(idxData, execData);
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.35rem;';
    h1.parentNode.insertBefore(wrap, h1);
    h1.style.margin = '0';
    wrap.appendChild(h1);
    const pickerWrap = document.createElement('div');
    pickerWrap.innerHTML = stateSelectHtml(list, 'west-bengal');
    wrap.appendChild(pickerWrap.firstElementChild);
    bindStateSwitch();
  };

  if (acParam){
    const hit = seats.find(s => String(s.ac) === acParam.trim());
    if (hit) renderProfile(hit);
    else renderDirectory();
  } else if (stateParam === 'all'){
    renderAllIndiaAll();
  } else if (stateParam && stateParam !== 'west-bengal' && seatParam){
    renderAllIndiaMlaProfile(stateParam, seatParam);
  } else if (stateParam && stateParam !== 'west-bengal'){
    renderAllIndiaState(stateParam);
  } else {
    renderDirectory();
  }
})();
