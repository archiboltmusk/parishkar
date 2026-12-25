/* Parishkar Live Public Demands & Fix-Fast Queue (Phase 1 on demands.html)
   Read-only direct REST fetch from kasa_public_reports + local draft suggestions/votes
   + SLA countdown + Fix-Fast priority sorting + public CSV/JSON export. */
(function () {
  'use strict';

  const DAY_MS = 86400000;
  const DEFAULT_SLA = {
    garbage: 2,
    dead_animal: 2,
    drain: 5,
    drains: 5,
    streetlight: 7,
    streetlights: 7,
    water: 7,
    road: 15,
    roads: 15,
  };
  const SEV_WEIGHT = { critical: 3, high: 2.5, safety: 3, essential: 2, medium: 1.5, low: 1 };
  const STORE_VOTES = 'parishkar_demand_votes_v1';
  const STORE_LOCAL = 'parishkar_local_demands_v1';

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const readJson = (k, fallback) => {
    try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fallback; }
    catch (_) { return fallback; }
  };
  const writeJson = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
  };

  const urlParams = new URLSearchParams(window.location.search);
  const CITY_FILTER = (urlParams.get('city') || '').trim();
  const IS_NON_PURULIA_CITY = !!CITY_FILTER && !CITY_FILTER.toLowerCase().includes('purulia');

  const state = {
    items: [],
    filter: 'all',
    sort: 'priority',
    query: CITY_FILTER,
    votes: readJson(STORE_VOTES, {}),
    loading: true,
    error: '',
  };

  function voteCount(id) {
    return state.votes[id] === 1 ? 1 : 0;
  }

  function isResolved(status) {
    return /fix|resolv|clos|done/i.test(String(status || ''));
  }

  function computeMeta(item) {
    const created = Date.parse(item.created_at || '') || Date.now();
    const ageDays = Math.max(0, (Date.now() - created) / DAY_MS);
    const catKey = String(item.category || '').toLowerCase();
    const slaDays = Number(item.sla_days) > 0 ? Number(item.sla_days) : (DEFAULT_SLA[catKey] || 7);
    const fixed = isResolved(item.status);
    const overdueDays = (!fixed && item.kind !== 'suggestion') ? (ageDays - slaDays) : 0;
    const isOverdue = !fixed && item.kind !== 'suggestion' && overdueDays > 0;
    const sevKey = String(item.severity || 'medium').toLowerCase();
    const sevW = SEV_WEIGHT[sevKey] || 1.5;
    const votes = Number(item.baseVotes || 0) + voteCount(item.id);
    const priority = fixed ? 0 : Math.round((1 + votes * 2) * sevW * (1 + ageDays / 5) * 10) / 10;
    return { ageDays, slaDays, fixed, overdueDays, isOverdue, votes, priority };
  }

  function rtiUrl(item, meta) {
    const p = new URLSearchParams();
    if (item.area) p.set('district', item.area);
    if (item.category) p.set('topic', item.category);
    if (meta.isOverdue) p.set('days_overdue', String(Math.ceil(meta.overdueDays)));
    if (item.id && !item.local) p.set('case', String(item.id));
    return `rti-letter.html?${p.toString()}`;
  }

  function normalizeReport(r) {
    const area = r.area_kind === 'block' && r.block_name
      ? `Block: ${r.block_name}`
      : (r.ward_no ? `Ward ${r.ward_no}` : (r.landmark || 'Purulia'));
    return {
      id: r.id,
      kind: 'report',
      local: false,
      title: r.landmark || `${r.category || 'Civic issue'} — ${area}`,
      category: r.category || 'general',
      area,
      status: r.status || 'open',
      severity: r.severity || 'medium',
      sla_days: r.sla_days,
      created_at: r.created_at,
      baseVotes: 0,
    };
  }

  function buildShell() {
    const main = document.querySelector('main');
    if (!main || document.getElementById('dl-panel')) return null;

    const section = document.createElement('section');
    section.id = 'dl-panel';
    section.className = 'dl-panel';
    section.setAttribute('aria-label', 'Live public demands and fix-fast queue');
    section.innerHTML = [
      '<div class="dl-head">',
      '  <div>',
      `    <div class="dl-eyebrow">${CITY_FILTER ? `Filtered to ${esc(CITY_FILTER)} · ` : ''}Open to All · Live Accountability Queue</div>`,
      `    <h2 class="dl-title">${CITY_FILTER ? `${esc(CITY_FILTER)} — ` : ''}Public Demands, Complaints &amp; Suggestions</h2>`,
      CITY_FILTER
        ? `    <p class="dl-sub">Showing demands, complaints &amp; suggestions matching <strong>${esc(CITY_FILTER)}</strong>. <a href="demands.html">Clear city filter</a> or browse <a href="city.html">3,289 City Ward Hubs</a>.</p>`
        : '    <p class="dl-sub">Live citizen reports ranked by Fix-Fast Priority (severity × days open × support), clear deadlines, and one-click RTI or escalation. Need another city? Browse <a href="city.html">3,289 City Ward Hubs</a>.</p>',
      '  </div>',
      '  <div class="dl-head-actions">',
      '    <button type="button" class="dl-btn dl-btn-primary" id="dl-toggle-form">+ Post Demand / Suggestion</button>',
      '    <button type="button" class="dl-btn" id="dl-export-csv">Export CSV</button>',
      '    <button type="button" class="dl-btn" id="dl-export-json">Export JSON</button>',
      '  </div>',
      '</div>',
      '<ol class="dl-flow" aria-label="How this queue works"><li><strong>1</strong> Check overdue issues</li><li><strong>2</strong> Support (+1) or add yours</li><li><strong>3</strong> Write RTI or escalate</li></ol>',
      '<div class="dl-kpis" id="dl-kpis"></div>',
      '<form class="dl-form" id="dl-form" hidden>',
      '  <div class="dl-form-grid">',
      '    <label class="dl-field">Type',
      '      <select name="kind">',
      '        <option value="complaint">Broken / Not Working</option>',
      '        <option value="suggestion">New Suggestion for Govt</option>',
      '        <option value="policy">Policy / Budget Request</option>',
      '      </select>',
      '    </label>',
      '    <label class="dl-field">Area (Ward / Village / Block / City)',
      `      <input name="area" type="text" required value="${esc(CITY_FILTER)}" placeholder="e.g. Ward 7, Purulia or Arsha Block">`, 
      '    </label>',
      '    <label class="dl-field">Category',
      '      <select name="category">',
      '        <option value="roads">Roads / Potholes</option>',
      '        <option value="water">Water / Hand Pump</option>',
      '        <option value="drains">Drains / Waterlogging</option>',
      '        <option value="garbage">Garbage / Waste</option>',
      '        <option value="streetlights">Streetlights</option>',
      '        <option value="health">Health / Sanitation</option>',
      '        <option value="other">Other</option>',
      '      </select>',
      '    </label>',
      '    <label class="dl-field">Severity',
      '      <select name="severity">',
      '        <option value="essential">Essential Service</option>',
      '        <option value="safety">Safety Risk</option>',
      '        <option value="medium">Quality of Life</option>',
      '      </select>',
      '    </label>',
      '  </div>',
      '  <label class="dl-field">What needs fixing or your suggestion',
      '    <div style="display:flex;gap:8px;align-items:center;">',
      '      <input name="title" id="dl-title-input" type="text" required maxlength="180" style="flex:1;" placeholder="Short, specific description of the problem or idea…">',
      '      <button type="button" class="dl-btn" id="dl-voice-btn" hidden title="Speak in Bengali, Hindi or English">Speak</button>',
      '    </div>',
      '  </label>',
      '  <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">',
      '    <button type="submit" class="dl-btn dl-btn-primary">Add to Queue</button>',
      '    <button type="button" class="dl-btn" id="dl-cancel-form">Cancel</button>',
      '  </div>',
      '  <p class="dl-form-note">Posted anonymously — no name or phone number required. Syncs to the shared public queue when online (saves locally on this device if offline). For a GPS-pinned photo report, use the <a href="kasa.html#report">Report Map</a>.</p>',
      '</form>',
      '<div class="dl-controls">',
      '  <div class="dl-chips" role="group" aria-label="Filter queue">',
      '    <button type="button" class="dl-chip" data-filter="all" aria-pressed="true">All</button>',
      '    <button type="button" class="dl-chip" data-filter="overdue" aria-pressed="false">Overdue</button>',
      '    <button type="button" class="dl-chip" data-filter="open" aria-pressed="false">Open</button>',
      '    <button type="button" class="dl-chip" data-filter="fixed" aria-pressed="false">Fixed</button>',
      '    <button type="button" class="dl-chip" data-filter="suggestion" aria-pressed="false">Suggestions</button>',
      '  </div>',
      `  <input type="search" id="dl-search" class="dl-search" value="${esc(CITY_FILTER)}" placeholder="Filter area or issue…" autocomplete="off">`, 
      '  <select id="dl-sort" class="dl-sort" aria-label="Sort queue">',
      '    <option value="priority">Sort: Most Urgent</option>',
      '    <option value="overdue">Sort: Most Overdue</option>',
      '    <option value="votes">Sort: Most Supported</option>',
      '    <option value="newest">Sort: Newest</option>',
      '  </select>',
      '</div>',
      '<div class="dl-list" id="dl-list" aria-live="polite"></div>',
    ].join('');

    const kpiStrip = document.getElementById('kpiStrip');
    if (kpiStrip && kpiStrip.parentNode === main) {
      main.insertBefore(section, kpiStrip);
    } else {
      main.insertBefore(section, main.firstChild);
    }
    return section;
  }

  function filteredItems() {
    const q = state.query.trim().toLowerCase();
    const enriched = state.items.map((item) => ({ item, meta: computeMeta(item) }));
    const kept = enriched.filter(({ item, meta }) => {
      if (state.filter === 'overdue' && !meta.isOverdue) return false;
      if (state.filter === 'open' && meta.fixed) return false;
      if (state.filter === 'fixed' && !meta.fixed) return false;
      if (state.filter === 'suggestion' && item.kind !== 'suggestion' && item.kind !== 'policy') return false;
      if (q) {
        const hay = `${item.title} ${item.area} ${item.category} ${item.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    kept.sort((a, b) => {
      if (state.sort === 'overdue') return b.meta.overdueDays - a.meta.overdueDays;
      if (state.sort === 'votes') return b.meta.votes - a.meta.votes;
      if (state.sort === 'newest') return (Date.parse(b.item.created_at) || 0) - (Date.parse(a.item.created_at) || 0);
      return b.meta.priority - a.meta.priority;
    });
    return kept;
  }

  function render() {
    const kpis = document.getElementById('dl-kpis');
    const list = document.getElementById('dl-list');
    if (!kpis || !list) return;

    const cityNeedle = CITY_FILTER.toLowerCase();
    const scopedItems = IS_NON_PURULIA_CITY
      ? state.items.filter((item) => `${item.title} ${item.area} ${item.category} ${item.status}`.toLowerCase().includes(cityNeedle))
      : state.items;
    const allMeta = scopedItems.map((item) => ({ item, meta: computeMeta(item) }));
    const openN = allMeta.filter((x) => !x.meta.fixed).length;
    const overdueN = allMeta.filter((x) => x.meta.isOverdue).length;
    const fixedN = allMeta.filter((x) => x.meta.fixed).length;
    const sugN = allMeta.filter((x) => x.item.kind === 'suggestion' || x.item.kind === 'policy').length;

    kpis.innerHTML = [
      `<div class="dl-kpi"><div class="dl-kpi-val">${openN}</div><div class="dl-kpi-lbl">Open Now</div></div>`,
      `<div class="dl-kpi"><div class="dl-kpi-val is-bad">${overdueN}</div><div class="dl-kpi-lbl">Overdue Now</div></div>`,
      `<div class="dl-kpi"><div class="dl-kpi-val is-good">${fixedN}</div><div class="dl-kpi-lbl">Fixed</div></div>`,
      `<div class="dl-kpi"><div class="dl-kpi-val">${sugN}</div><div class="dl-kpi-lbl">Suggestions</div></div>`,
    ].join('');

    if (state.loading) {
      list.innerHTML = '<div class="dl-status-msg">Loading live public reports…</div>';
      return;
    }

    const rows = filteredItems();
    if (!rows.length) {
      list.innerHTML = `<div class="dl-status-msg">${state.error ? esc(state.error) : (CITY_FILTER ? `No live demands logged for ${esc(CITY_FILTER)} yet. Post the first one using "+ Post Demand / Suggestion" above.` : 'No items match this filter.')}</div>`;
      return;
    }

    list.innerHTML = rows.slice(0, 60).map(({ item, meta }) => {
      const cls = meta.fixed ? 'dl-card is-fixed' : (meta.isOverdue ? 'dl-card is-overdue' : (item.kind === 'suggestion' || item.kind === 'policy' ? 'dl-card is-suggestion' : 'dl-card'));
      const slaBadge = meta.fixed
        ? '<span class="dl-badge dl-badge-good">Fixed</span>'
        : (item.kind === 'suggestion' || item.kind === 'policy'
          ? `<span class="dl-badge dl-badge-blue">${esc(item.kind === 'policy' ? 'Policy' : 'Suggestion')}</span>`
          : (meta.isOverdue
            ? `<span class="dl-badge dl-badge-bad">Overdue ${Math.ceil(meta.overdueDays)}d</span>`
            : `<span class="dl-badge dl-badge-amber">Due in ${Math.max(1, Math.ceil(meta.slaDays - meta.ageDays))}d</span>`));
      const voted = !!state.votes[item.id];
      const mapLink = !item.local ? `<a href="kasa.html?report=${encodeURIComponent(item.id)}">View on Map</a>` : '';
      const qTarget = meta.votes < 25 ? 25 : (meta.votes < 100 ? 100 : 500);
      const qPct = Math.min(100, Math.round((meta.votes / qTarget) * 100));
      const waText = encodeURIComponent(`${item.title} (${item.area}) — ${meta.votes}/${qTarget} local backers on Parishkar. Back this demand: https://archiboltmusk.github.io/parishkar/demands.html`);
      return [
        `<article class="${cls}">`,
        '  <div>',
        '    <div class="dl-badges">',
        `      ${slaBadge}`,
        `      <span class="dl-badge">${esc(item.category)}</span>`,
        `      ${item.local ? '<span class="dl-badge">Local draft</span>' : ''}`,
        `      <span class="dl-badge">Priority ${meta.priority}</span>`,
        '    </div>',
        `    <h3 class="dl-card-title">${esc(item.title)}</h3>`,
        `    <div class="dl-card-meta">${esc(item.area)} · ${Math.floor(meta.ageDays)}d old · Status: ${esc(item.status)}</div>`,
        `    <div class="dl-quorum" aria-label="Quorum progress: ${meta.votes} of ${qTarget} backers">`,
        `      <div class="dl-quorum-bar"><span style="width:${qPct}%"></span></div>`,
        `      <span class="dl-quorum-label">${meta.votes}/${qTarget} backers for formal sheet</span>`,
        '    </div>',
        '    <div class="dl-card-actions">',
        `      ${mapLink}`,
        `      <a href="${esc(rtiUrl(item, meta))}">Draft RTI</a>`,
        '      <a href="escalate.html">Escalate</a>',
        `      <a href="https://wa.me/?text=${waText}" target="_blank" rel="noopener">WhatsApp</a>`,
        `      <button type="button" class="dl-print-btn" data-print-demand="${esc(item.id)}">Print Sheet</button>`,
        '    </div>',
        '  </div>',
        `  <button type="button" class="dl-vote" data-vote="${esc(item.id)}" aria-pressed="${voted ? 'true' : 'false'}">`,
        `    <strong>+${meta.votes}</strong><span>${voted ? 'Supported' : 'Support'}</span>`,
        '  </button>',
        '</article>',
      ].join('');
    }).join('');

    list.querySelectorAll('[data-vote]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.vote;
        const found = rows.find((x) => x.item.id === id);
        if (found && found.item.shared) {
          if (state.votes[id]) return;
          btn.disabled = true;
          const serverCount = await supportSharedDemand(id);
          btn.disabled = false;
          if (typeof serverCount === 'number') {
            found.item.baseVotes = serverCount;
            state.votes[id] = 'server';
          } else {
            state.votes[id] = 1;
          }
          writeJson(STORE_VOTES, state.votes);
          render();
          return;
        }
        if (state.votes[id]) delete state.votes[id];
        else state.votes[id] = 1;
        writeJson(STORE_VOTES, state.votes);
        render();
      });
    });

    list.querySelectorAll('[data-print-demand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.printDemand;
        const found = rows.find((x) => x.item.id === id);
        if (!found) return;
        const { item, meta } = found;
        const html = [
          '<!doctype html><html><head><meta charset="utf-8"><title>Demand Sheet</title>',
          '<style>body{font-family:system-ui,sans-serif;max-width:680px;margin:32px auto;padding:0 20px;color:#0F172A;line-height:1.5;}h1{font-size:20px;margin:0 0 8px;}p{margin:6px 0;}.box{border:1px solid #CBD5E1;border-radius:8px;padding:14px;margin:14px 0;}.sig{margin-top:28px;border-top:1px dashed #94A3B8;padding-top:12px;font-size:13px;}@media print{.tip{display:none;}}</style></head><body>',
          '<h1>Parishkar — Public Civic Demand Sheet</h1>',
          `<div class="box"><p><strong>Issue:</strong> ${esc(item.title)}</p><p><strong>Area:</strong> ${esc(item.area)}</p><p><strong>Category:</strong> ${esc(item.category)} · <strong>Status:</strong> ${esc(item.status)}</p><p><strong>Days Open:</strong> ${Math.floor(meta.ageDays)} · <strong>Public Backers:</strong> ${meta.votes}</p></div>`,
          '<p><strong>Requested Action:</strong> Please inspect the location, publish the responsible department/officer and sanction timeline, and confirm completion with dated on-spot photo proof.</p>',
          `<p><strong>Date Printed:</strong> ${new Date().toISOString().slice(0, 10)}</p>`,
          '<div class="sig">Submitted to: Office of Councillor / Pradhan / BDO / Municipal Commissioner / MLA<br>Copy retained for RTI / CPGRAMS escalation if unanswered.</div>',
          '<p class="tip" style="margin-top:20px;font-size:13px;color:#475569;">Use Ctrl+P / Cmd+P (or browser menu → Print) to print or save as PDF.</p>',
          '</body></html>',
        ].join('');
        const blobUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
        window.open(blobUrl, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      });
    });
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportData(fmt) {
    const rows = filteredItems().map(({ item, meta }) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      area: item.area,
      category: item.category,
      severity: item.severity,
      status: item.status,
      overdue_days: meta.isOverdue ? Math.ceil(meta.overdueDays) : 0,
      priority: meta.priority,
      votes: meta.votes,
      created_at: item.created_at,
      source: item.local ? 'local_device' : 'supabase_public_reports',
    }));
    if (fmt === 'json') {
      downloadFile('parishkar-demands-queue.json', JSON.stringify(rows, null, 2), 'application/json');
      return;
    }
    const cols = ['id', 'kind', 'title', 'area', 'category', 'severity', 'status', 'overdue_days', 'priority', 'votes', 'created_at', 'source'];
    const csv = [cols.join(',')].concat(
      rows.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))
    ).join('\n');
    downloadFile('parishkar-demands-queue.csv', csv, 'text/csv;charset=utf-8');
  }

  function getVoterHash() {
    const k = 'parishkar_voter_id_v1';
    try {
      let id = localStorage.getItem(k);
      if (!id) { id = 'v_' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(k, id); }
      return id;
    } catch (_) { return 'anon_fallback_id'; }
  }

  async function fetchSharedDemands() {
    const cfg = window.KASA_CONFIG;
    if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return [];
    const url = `${cfg.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/citizen_demands?select=id,kind,title,area,city,category,severity,status,vote_count,created_at&order=created_at.desc&limit=100`;
    try {
      const res = await fetch(url, { headers: { apikey: cfg.SUPABASE_ANON_KEY, Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}` } });
      if (!res.ok) return [];
      const rows = await res.json();
      if (!Array.isArray(rows)) return [];
      return rows.map((r) => ({
        id: r.id, kind: r.kind || 'complaint', local: false, shared: true,
        title: r.title, area: r.city && !r.area.toLowerCase().includes(r.city.toLowerCase()) ? `${r.area}, ${r.city}` : r.area,
        category: r.category || 'other', severity: r.severity || 'essential',
        status: r.status || 'open', sla_days: null, created_at: r.created_at, baseVotes: Number(r.vote_count || 0),
      }));
    } catch (_) { return []; }
  }

  async function postSharedDemand(item) {
    const cfg = window.KASA_CONFIG;
    if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return null;
    try {
      const res = await fetch(`${cfg.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/citizen_demands`, {
        method: 'POST',
        headers: {
          apikey: cfg.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          kind: item.kind, title: item.title, area: item.area,
          city: CITY_FILTER || null, category: item.category, severity: item.severity,
        }),
      });
      if (!res.ok) return null;
      const rows = await res.json();
      return Array.isArray(rows) && rows[0] ? rows[0] : null;
    } catch (_) { return null; }
  }

  async function supportSharedDemand(demandId) {
    const cfg = window.KASA_CONFIG;
    if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return null;
    try {
      const res = await fetch(`${cfg.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/support_citizen_demand`, {
        method: 'POST',
        headers: {
          apikey: cfg.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_demand_id: demandId,
          p_voter_hash: getVoterHash(),
        }),
      });
      if (!res.ok) return null;
      const count = await res.json();
      return typeof count === 'number' ? count : null;
    } catch (_) { return null; }
  }

  async function fetchLiveReports() {
    const cfg = window.KASA_CONFIG;
    if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return [];
    const cols = 'id,created_at,ward_no,category,severity,status,landmark,sla_days,area_kind,block_name';
    const url = `${cfg.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/kasa_public_reports?select=${cols}&order=created_at.desc&limit=100`;
    const res = await fetch(url, {
      headers: {
        apikey: cfg.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}`,
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(normalizeReport) : [];
  }

  function wireControls() {
    const form = document.getElementById('dl-form');
    const toggle = document.getElementById('dl-toggle-form');
    const cancel = document.getElementById('dl-cancel-form');
    if (toggle && form) {
      toggle.addEventListener('click', () => { form.hidden = !form.hidden; });
    }
    if (cancel && form) {
      cancel.addEventListener('click', () => { form.hidden = true; });
    }
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const item = {
          id: `local-${Date.now()}`,
          kind: String(fd.get('kind') || 'complaint'),
          local: true,
          title: String(fd.get('title') || '').trim(),
          area: String(fd.get('area') || '').trim(),
          category: String(fd.get('category') || 'other'),
          severity: String(fd.get('severity') || 'essential'),
          status: 'open',
          sla_days: null,
          created_at: new Date().toISOString(),
          baseVotes: 0,
        };
        if (!item.title || !item.area) return;
        const tempId = item.id;
        postSharedDemand(item).then(async (saved) => {
          if (saved && saved.id) {
            item.id = saved.id;
            item.local = false;
            item.shared = true;
            delete state.votes[tempId];
            const serverCount = await supportSharedDemand(saved.id);
            if (typeof serverCount === 'number') {
              item.baseVotes = serverCount;
              state.votes[saved.id] = 'server';
            } else {
              state.votes[saved.id] = 1;
            }
            writeJson(STORE_VOTES, state.votes);
            render();
          } else {
            const locals = readJson(STORE_LOCAL, []);
            locals.unshift(item);
            writeJson(STORE_LOCAL, locals);
          }
        });
        state.items.unshift(item);
        state.votes[tempId] = 1;
        writeJson(STORE_VOTES, state.votes);
        form.reset();
        if (CITY_FILTER && form.elements.area) form.elements.area.value = CITY_FILTER;
        form.hidden = true;
        render();
      });
    }

    const voiceBtn = document.getElementById('dl-voice-btn');
    const titleInput = document.getElementById('dl-title-input');
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (voiceBtn && titleInput && SpeechRec) {
      voiceBtn.hidden = false;
      let rec = null;
      voiceBtn.addEventListener('click', () => {
        if (rec) { try { rec.stop(); } catch (_) {} return; }
        rec = new SpeechRec();
        let lang = 'en-IN';
        try {
          const saved = localStorage.getItem('kasa_lang') || 'en';
          lang = saved === 'bn' ? 'bn-IN' : (saved === 'hi' ? 'hi-IN' : 'en-IN');
        } catch (_) {}
        rec.lang = lang;
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        voiceBtn.textContent = 'Listening…';
        rec.onresult = (ev) => {
          const txt = ev && ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
          if (txt) titleInput.value = (titleInput.value ? titleInput.value + ' ' : '') + txt;
        };
        rec.onerror = () => {};
        rec.onend = () => { voiceBtn.textContent = 'Speak'; rec = null; };
        try { rec.start(); } catch (_) { voiceBtn.textContent = 'Speak'; rec = null; }
      });
    }

    document.querySelectorAll('.dl-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filter = btn.dataset.filter || 'all';
        document.querySelectorAll('.dl-chip').forEach((b) => {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        render();
      });
    });

    const sort = document.getElementById('dl-sort');
    if (sort) sort.addEventListener('change', () => { state.sort = sort.value; render(); });

    const search = document.getElementById('dl-search');
    if (search) {
      let t = null;
      search.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => { state.query = search.value; render(); }, 80);
      });
    }

    const csvBtn = document.getElementById('dl-export-csv');
    if (csvBtn) csvBtn.addEventListener('click', () => exportData('csv'));
    const jsonBtn = document.getElementById('dl-export-json');
    if (jsonBtn) jsonBtn.addEventListener('click', () => exportData('json'));
  }

  async function init() {
    if (!buildShell()) return;
    if (IS_NON_PURULIA_CITY) {
      document.title = `${CITY_FILTER} — Public Demands & Queue — Parishkar`;
      document.querySelectorAll('main .memo-head, main #kpiStrip, main .filter-section, main #demandsList, main .signoff').forEach((el) => {
        el.hidden = true;
        el.style.display = 'none';
      });
    }
    wireControls();
    const locals = readJson(STORE_LOCAL, []);
    state.items = Array.isArray(locals) ? locals.slice() : [];
    render();

    try {
      const [live, shared] = await Promise.all([
        IS_NON_PURULIA_CITY ? Promise.resolve([]) : fetchLiveReports(),
        fetchSharedDemands(),
      ]);
      state.items = state.items.concat(shared, live);
    } catch (_) {
      if (!state.items.length) state.error = 'Live reports could not be loaded right now. You can still add a local demand or suggestion above.';
    }
    state.loading = false;
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
