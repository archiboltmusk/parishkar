/* Zero-PII Official Fee vs. Asked pattern tracker (bribe-log.html).
 * - Stores entries locally in localStorage (no account, no IP, no personal names).
 * - Auto-masks phone numbers, emails, Aadhaar-like 12-digit IDs, and PAN-like codes.
 * - Reads approved public rows from Supabase kasa_fee_demand_public_v when online,
 *   and submits new entries as pending via kasa_submit_fee_demand RPC.
 * - Exports clean CC BY 4.0 CSV & JSON snapshots so records survive any outage.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'parishkar_bribe_log_v1';
  var STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
    'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
    'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
    'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
    'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Andaman & Nicobar Islands', 'Chandigarh', 'Dadra & Nagar Haveli and Daman & Diu',
    'Delhi (NCT)', 'Jammu & Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
  ];
  var OUTCOME_LABEL = {
    refused_done: { text: 'Refused · Done', cls: 'is-ok' },
    refused_blocked: { text: 'Refused · Blocked', cls: 'is-soon' },
    paid_done: { text: 'Paid · Done', cls: 'is-over' },
    paid_blocked: { text: 'Paid · No help', cls: 'is-over' },
    pending: { text: 'Pending', cls: '' }
  };
  var services = [];
  var entries = load();

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function save() {
    try {
      var localOnly = entries.filter(function (e) { return e.source !== 'supabase'; });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localOnly));
    } catch (_) {}
  }

  function maskPII(input) {
    var s = String(input || '');
    var masked = false;
    var next = s
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, function () { masked = true; return '[email masked]'; })
      .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, function () { masked = true; return '[phone masked]'; })
      .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, function () { masked = true; return '[ID masked]'; })
      .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, function () { masked = true; return '[PAN masked]'; });
    return { text: next.trim(), masked: masked };
  }

  function fmtINR(n) {
    if (n == null || isNaN(n)) return '—';
    return '₹' + Math.round(Number(n)).toLocaleString('en-IN');
  }

  function uid() {
    return 'bl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function findService(id) {
    for (var i = 0; i < services.length; i++) {
      if (services[i].id === id) return services[i];
    }
    return null;
  }

  function sbCfg() {
    var c = window.KASA_CONFIG || {};
    return (c.SUPABASE_URL && c.SUPABASE_ANON_KEY) ? { url: c.SUPABASE_URL.replace(/\/$/, ''), key: c.SUPABASE_ANON_KEY } : null;
  }

  function sbHeaders(cfg, extra) {
    var h = { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key };
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }

  function fetchPublicRows() {
    var cfg = sbCfg();
    if (!cfg) return;
    fetch(cfg.url + '/rest/v1/kasa_fee_demand_public_v?select=*&limit=200', { headers: sbHeaders(cfg) })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) return;
        var seen = {};
        entries.forEach(function (e) { seen[e.id] = true; });
        var added = false;
        rows.forEach(function (r) {
          if (!r || !r.id || seen[r.id]) return;
          entries.push({
            id: r.id,
            reported_on: r.reported_on,
            state: r.state,
            city: r.city,
            department: r.department,
            service_id: r.service_id || 'other',
            service_name: r.service_name,
            official_fee: r.official_fee_inr,
            asked: r.asked_inr,
            paid: r.paid_inr,
            mode: r.mode,
            outcome: r.outcome,
            note: r.note_masked || '',
            helpful: r.helpful_count || 0,
            flags: r.flag_count || 0,
            source: 'supabase'
          });
          added = true;
        });
        if (added) renderTable();
      })
      .catch(function () {});
  }

  function submitToSupabase(entry) {
    var cfg = sbCfg();
    if (!cfg) return;
    fetch(cfg.url + '/rest/v1/rpc/kasa_submit_fee_demand', {
      method: 'POST',
      headers: sbHeaders(cfg, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        p_state: entry.state,
        p_city: entry.city,
        p_department: entry.department,
        p_service_id: entry.service_id,
        p_service_name: entry.service_name,
        p_official_fee_inr: entry.official_fee,
        p_asked_inr: entry.asked,
        p_paid_inr: entry.paid,
        p_mode: entry.mode,
        p_outcome: entry.outcome,
        p_note: entry.note,
        p_reported_on: entry.reported_on
      })
    }).catch(function () {});
  }

  function voteInSupabase(id, vote) {
    var cfg = sbCfg();
    if (!cfg || !id || String(id).indexOf('bl_') === 0) return;
    fetch(cfg.url + '/rest/v1/rpc/kasa_vote_fee_demand', {
      method: 'POST',
      headers: sbHeaders(cfg, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ p_id: id, p_vote: vote })
    }).catch(function () {});
  }

  function updateServiceHint() {
    var sel = document.getElementById('bl-service');
    var hint = document.getElementById('bl-service-hint');
    var offInp = document.getElementById('bl-official');
    var deptInp = document.getElementById('bl-dept');
    if (!sel || !hint) return;
    var svc = findService(sel.value);
    if (!svc) { hint.hidden = true; return; }
    if (svc.official_fee != null && offInp && !offInp.value) {
      offInp.value = String(svc.official_fee);
    } else if (svc.official_fee != null && offInp && offInp.dataset.autofilled === '1') {
      offInp.value = String(svc.official_fee);
    }
    if (offInp) offInp.dataset.autofilled = svc.official_fee != null ? '1' : '';
    if (deptInp && (!deptInp.value || deptInp.dataset.autofilled === '1')) {
      deptInp.value = svc.department || '';
      deptInp.dataset.autofilled = '1';
    }
    var parts = [];
    parts.push('<strong>Official fee:</strong> ' + (svc.official_fee != null ? fmtINR(svc.official_fee) : 'Varies by state') + (svc.fee_note ? ' (' + esc(svc.fee_note) + ')' : ''));
    if (svc.sla) parts.push('<strong>SLA:</strong> ' + esc(svc.sla));
    if (svc.portal) parts.push('<a href="' + esc(svc.portal) + '" target="_blank" rel="noopener">Official portal ↗</a>');
    hint.innerHTML = parts.join(' · ');
    hint.hidden = false;
  }

  function renderReferenceTable() {
    var tb = document.getElementById('bl-ref-body');
    if (!tb) return;
    if (!services.length) {
      tb.innerHTML = '<tr><td colspan="5" style="color:var(--text-lo);">Official fee schedule unavailable offline.</td></tr>';
      return;
    }
    tb.innerHTML = services.map(function (s) {
      var fee = s.official_fee != null ? '<strong>' + fmtINR(s.official_fee) + '</strong>' : 'Varies';
      var note = s.fee_note ? '<div style="font-size:.76rem;color:var(--text-lo);margin-top:2px;">' + esc(s.fee_note) + '</div>' : '';
      var portal = s.portal ? '<a href="' + esc(s.portal) + '" target="_blank" rel="noopener">Open portal ↗</a>' : '<span style="color:var(--text-lo);">Check state portal</span>';
      return '<tr>' +
        '<td><strong>' + esc(s.service) + '</strong></td>' +
        '<td>' + esc(s.department) + '</td>' +
        '<td>' + fee + note + '</td>' +
        '<td>' + esc(s.sla || '—') + '</td>' +
        '<td>' + portal + '</td>' +
      '</tr>';
    }).join('');
  }

  function renderTiles() {
    var tot = entries.length;
    var refused = 0;
    var refusedDone = 0;
    var gapSum = 0;
    var gapCount = 0;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var isRef = e.paid === 0 || e.outcome === 'refused_done' || e.outcome === 'refused_blocked';
      if (isRef) refused++;
      if (e.outcome === 'refused_done') refusedDone++;
      if (e.official_fee != null && !isNaN(e.official_fee) && e.asked != null && !isNaN(e.asked)) {
        gapSum += (Number(e.asked) - Number(e.official_fee));
        gapCount++;
      }
    }
    var set = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
    set('bl-t-tot', String(tot));
    set('bl-t-gap', gapCount ? fmtINR(gapSum / gapCount) : '—');
    set('bl-t-ref', tot ? Math.round((refused / tot) * 100) + '%' : '0%');
    set('bl-t-won', tot ? Math.round((refusedDone / tot) * 100) + '%' : '0%');
  }

  function renderDeptSummary() {
    var tb = document.getElementById('bl-dept-body');
    if (!tb) return;
    if (!entries.length) {
      tb.innerHTML = '<tr><td colspan="4" style="color:var(--text-lo);">Log or load patterns to see department-level demand rollups.</td></tr>';
      return;
    }
    var map = {};
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var dept = (e.department || 'Unspecified').trim() || 'Unspecified';
      if (!map[dept]) map[dept] = { dept: dept, count: 0, gapSum: 0, gapCount: 0, refusedDone: 0 };
      var g = map[dept];
      g.count++;
      if (e.official_fee != null && !isNaN(e.official_fee) && e.asked != null && !isNaN(e.asked)) {
        g.gapSum += (Number(e.asked) - Number(e.official_fee));
        g.gapCount++;
      }
      if (e.outcome === 'refused_done') g.refusedDone++;
    }
    var groups = Object.keys(map).map(function (k) { return map[k]; });
    groups.sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return a.dept.localeCompare(b.dept);
    });
    tb.innerHTML = groups.map(function (g) {
      var avgExtra = g.gapCount ? fmtINR(g.gapSum / g.gapCount) : '—';
      var refPct = Math.round((g.refusedDone / g.count) * 100) + '%';
      return '<tr>' +
        '<td><strong>' + esc(g.dept) + '</strong></td>' +
        '<td>' + g.count + '</td>' +
        '<td>' + avgExtra + '</td>' +
        '<td>' + refPct + '</td>' +
      '</tr>';
    }).join('');
  }

  function filteredEntries() {
    var q = (document.getElementById('bl-search') && document.getElementById('bl-search').value || '').trim().toLowerCase();
    var oc = (document.getElementById('bl-filter-outcome') && document.getElementById('bl-filter-outcome').value || '');
    return entries.filter(function (e) {
      if (oc && e.outcome !== oc) return false;
      if (q) {
        var hay = [e.city, e.state, e.department, e.service_name, e.note, e.mode].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function mondayOf(dateStr) {
    var d = dateStr ? new Date(dateStr + 'T00:00:00Z') : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var day = d.getUTCDay();
    var diff = day === 0 ? -6 : 1 - day;
    d.setUTCDate(d.getUTCDate() + diff);
    return d.toISOString().slice(0, 10);
  }

  function renderWeeklyCadence() {
    var tb = document.getElementById('bl-week-body');
    if (!tb) return;
    var weeks = [];
    var nowMon = new Date(mondayOf(new Date().toISOString().slice(0, 10)) + 'T00:00:00Z');
    var buckets = {};
    for (var w = 0; w < 4; w++) {
      var d = new Date(nowMon.getTime());
      d.setUTCDate(d.getUTCDate() - (w * 7));
      var key = d.toISOString().slice(0, 10);
      weeks.push(key);
      buckets[key] = { week: key, count: 0, pub: 0, refusedDone: 0, gapSum: 0, gapCount: 0 };
    }
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var wk = mondayOf(e.reported_on);
      if (!buckets[wk]) continue;
      var b = buckets[wk];
      b.count++;
      if (e.source === 'supabase') b.pub++;
      if (e.outcome === 'refused_done') b.refusedDone++;
      if (e.official_fee != null && !isNaN(e.official_fee) && e.asked != null && !isNaN(e.asked)) {
        b.gapSum += (Number(e.asked) - Number(e.official_fee));
        b.gapCount++;
      }
    }
    tb.innerHTML = weeks.map(function (key) {
      var b = buckets[key];
      var refPct = b.count ? Math.round((b.refusedDone / b.count) * 100) + '%' : '—';
      var avgExtra = b.gapCount ? fmtINR(b.gapSum / b.gapCount) : '—';
      return '<tr>' +
        '<td><strong>' + esc(key) + '</strong></td>' +
        '<td>' + b.count + '</td>' +
        '<td>' + b.pub + '</td>' +
        '<td>' + refPct + '</td>' +
        '<td>' + avgExtra + '</td>' +
      '</tr>';
    }).join('');
  }

  function renderTable() {
    renderTiles();
    renderDeptSummary();
    renderWeeklyCadence();
    var tb = document.getElementById('bl-body');
    var cnt = document.getElementById('bl-count');
    var rows = filteredEntries();
    if (cnt) cnt.textContent = rows.length + ' of ' + entries.length + ' entries · CC BY 4.0 exportable';
    if (!tb) return;
    if (!rows.length) {
      tb.innerHTML = '<tr><td colspan="9" style="color:var(--text-lo);">' +
        (entries.length ? 'No entries match your filter.' : 'No patterns logged yet. Use the form above to record an unofficial fee demand without naming individuals.') +
        '</td></tr>';
      return;
    }
    tb.innerHTML = rows.map(function (e) {
      var oc = OUTCOME_LABEL[e.outcome] || { text: e.outcome, cls: '' };
      var extra = (e.official_fee != null && !isNaN(e.official_fee))
        ? (e.asked - e.official_fee > 0 ? '+' + fmtINR(e.asked - e.official_fee) : fmtINR(e.asked - e.official_fee))
        : '—';
      var noteHtml = e.note ? '<div style="font-size:.76rem;color:var(--text-lo);margin-top:3px;max-width:260px;">' + esc(e.note) + '</div>' : '';
      var srcTag = e.source === 'supabase' ? ' <span class="bl-pill" style="font-size:.66rem;">Public</span>' : '';
      var delBtn = e.source === 'supabase' ? '—' : '<button type="button" class="bl-btn is-sec is-sm" data-del="' + esc(e.id) + '">Delete</button>';
      return '<tr>' +
        '<td><span class="bl-pill ' + oc.cls + '">' + esc(oc.text) + '</span>' + srcTag + '</td>' +
        '<td><strong>' + esc(e.service_name) + '</strong><div style="font-size:.78rem;color:var(--text-md);">' + esc(e.department) + ' · ' + esc(e.city) + ', ' + esc(e.state) + '</div>' + noteHtml + '</td>' +
        '<td>' + (e.official_fee != null ? fmtINR(e.official_fee) : 'Varies') + '</td>' +
        '<td><strong>' + fmtINR(e.asked) + '</strong></td>' +
        '<td>' + fmtINR(e.paid) + '</td>' +
        '<td>' + extra + '</td>' +
        '<td><span style="text-transform:uppercase;font-size:.72rem;font-weight:700;">' + esc(e.mode) + '</span><div style="font-size:.75rem;color:var(--text-lo);">' + esc(e.reported_on) + '</div></td>' +
        '<td style="white-space:nowrap;">' +
          '<button type="button" class="bl-btn is-sec is-sm" data-vote="helpful" data-id="' + esc(e.id) + '">Helpful (' + (e.helpful || 0) + ')</button> ' +
          '<button type="button" class="bl-btn is-sec is-sm" data-vote="flag" data-id="' + esc(e.id) + '">Flag (' + (e.flags || 0) + ')</button>' +
        '</td>' +
        '<td>' + delBtn + '</td>' +
      '</tr>';
    }).join('');
  }

  function exportCSV() {
    var headers = ['id', 'reported_on', 'state', 'city', 'department', 'service_id', 'service_name', 'official_fee_inr', 'asked_inr', 'paid_inr', 'mode', 'outcome', 'note_masked', 'helpful', 'flags', 'license'];
    var csvEsc = function (v) {
      var s = String(v == null ? '' : v);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    var lines = [headers.join(',')];
    entries.forEach(function (e) {
      lines.push([
        e.id, e.reported_on, e.state, e.city, e.department, e.service_id, e.service_name,
        e.official_fee != null ? e.official_fee : '', e.asked, e.paid, e.mode, e.outcome,
        e.note, e.helpful || 0, e.flags || 0, 'CC BY 4.0'
      ].map(csvEsc).join(','));
    });
    downloadBlob(lines.join('\n'), 'text/csv;charset=utf-8;', 'parishkar-official-fee-vs-asked.csv');
  }

  function exportJSON() {
    var payload = {
      schema_version: 1,
      license: 'CC BY 4.0',
      exported_at: new Date().toISOString(),
      privacy_note: 'Zero-PII export: no IP addresses, reporter identities, or named accused individuals.',
      count: entries.length,
      records: entries
    };
    downloadBlob(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;', 'parishkar-official-fee-vs-asked.json');
  }

  function downloadBlob(text, mime, filename) {
    var blob = new Blob([text], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 250);
  }

  function populateStates() {
    var dl = document.getElementById('bl-state-list');
    if (!dl) return;
    dl.innerHTML = STATES.map(function (st) { return '<option value="' + esc(st) + '"></option>'; }).join('');
  }

  function populateServices() {
    var sel = document.getElementById('bl-service');
    if (!sel) return;
    sel.innerHTML = services.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.service) + '</option>';
    }).join('');
    updateServiceHint();
  }

  function init() {
    populateStates();
    var dateInp = document.getElementById('bl-date');
    if (dateInp && !dateInp.value) dateInp.value = new Date().toISOString().slice(0, 10);

    fetch('data/official-fees.json')
      .then(function (r) { return r.ok ? r.json() : { services: [] }; })
      .then(function (d) {
        services = Array.isArray(d.services) ? d.services : [];
        populateServices();
        renderReferenceTable();
      })
      .catch(function () {
        services = [{ id: 'other', department: 'Other Government Department', service: 'Other public service', official_fee: null, fee_note: '', sla: '', portal: '' }];
        populateServices();
        renderReferenceTable();
      });

    var sel = document.getElementById('bl-service');
    if (sel) sel.addEventListener('change', updateServiceHint);
    var offInp = document.getElementById('bl-official');
    if (offInp) offInp.addEventListener('input', function () { offInp.dataset.autofilled = ''; });
    var deptInp = document.getElementById('bl-dept');
    if (deptInp) deptInp.addEventListener('input', function () { deptInp.dataset.autofilled = ''; });

    var form = document.getElementById('bl-form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var svc = findService((document.getElementById('bl-service') || {}).value) || { id: 'other', service: 'Other public service' };
        var stateRes = maskPII((document.getElementById('bl-state') || {}).value);
        var cityRes = maskPII((document.getElementById('bl-city') || {}).value);
        var deptRes = maskPII((document.getElementById('bl-dept') || {}).value);
        var noteRes = maskPII((document.getElementById('bl-note') || {}).value);
        var offVal = (document.getElementById('bl-official') || {}).value;
        var askedVal = Number((document.getElementById('bl-asked') || {}).value || 0);
        var paidVal = Number((document.getElementById('bl-paid') || {}).value || 0);
        var entry = {
          id: uid(),
          reported_on: (document.getElementById('bl-date') || {}).value || new Date().toISOString().slice(0, 10),
          state: stateRes.text,
          city: cityRes.text,
          department: deptRes.text,
          service_id: svc.id,
          service_name: svc.service,
          official_fee: offVal !== '' ? Number(offVal) : null,
          asked: askedVal,
          paid: paidVal,
          mode: (document.getElementById('bl-mode') || {}).value || 'cash',
          outcome: (document.getElementById('bl-outcome') || {}).value || 'pending',
          note: noteRes.text,
          helpful: 0,
          flags: 0,
          source: 'local'
        };
        entries.unshift(entry);
        save();
        renderTable();
        submitToSupabase(entry);
        var warn = document.getElementById('bl-mask-warn');
        if (warn) {
          if (stateRes.masked || cityRes.masked || deptRes.masked || noteRes.masked) {
            warn.textContent = 'Personal details (phone, email, or ID pattern) were automatically masked before saving.';
            warn.hidden = false;
          } else {
            warn.hidden = true;
          }
        }
        var noteEl = document.getElementById('bl-note');
        if (noteEl) noteEl.value = '';
        var askedEl = document.getElementById('bl-asked');
        if (askedEl) askedEl.value = '';
        var paidEl = document.getElementById('bl-paid');
        if (paidEl) paidEl.value = '0';
      });
    }

    var tb = document.getElementById('bl-body');
    if (tb) {
      tb.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;
        var delId = btn.getAttribute('data-del');
        if (delId) {
          entries = entries.filter(function (e) { return e.id !== delId; });
          save();
          renderTable();
          return;
        }
        var vote = btn.getAttribute('data-vote');
        var id = btn.getAttribute('data-id');
        if (vote && id) {
          for (var i = 0; i < entries.length; i++) {
            if (entries[i].id === id) {
              if (vote === 'helpful') entries[i].helpful = (entries[i].helpful || 0) + 1;
              if (vote === 'flag') entries[i].flags = (entries[i].flags || 0) + 1;
              break;
            }
          }
          save();
          renderTable();
          voteInSupabase(id, vote);
        }
      });
    }

    var search = document.getElementById('bl-search');
    if (search) search.addEventListener('input', renderTable);
    var filterOc = document.getElementById('bl-filter-outcome');
    if (filterOc) filterOc.addEventListener('change', renderTable);
    var csvBtn = document.getElementById('bl-csv');
    if (csvBtn) csvBtn.addEventListener('click', exportCSV);
    var jsonBtn = document.getElementById('bl-json');
    if (jsonBtn) jsonBtn.addEventListener('click', exportJSON);

    renderTable();
    fetchPublicRows();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* WB Right to Public Services (RTPS) SLA Timer & First Appeal Draft */
(function () {
  var svcEl = document.getElementById('rtps-service');
  var dateEl = document.getElementById('rtps-date');
  var refEl = document.getElementById('rtps-ref');
  var officeEl = document.getElementById('rtps-office');
  var statusEl = document.getElementById('rtps-status');
  var draftEl = document.getElementById('rtps-draft');
  var copyBtn = document.getElementById('rtps-copy');
  var copyMsg = document.getElementById('rtps-copy-msg');
  var rtiLink = document.getElementById('rtps-rti-link');
  if (!svcEl || !dateEl || !statusEl || !draftEl) return;

  function update() {
    var parts = (svcEl.value || '30|Public Service').split('|');
    var slaDays = parseInt(parts[0], 10) || 30;
    var svcName = parts[1] || 'Public Service';
    var office = (officeEl && officeEl.value.trim()) || '[Concerned Office / Block / Ward]';
    var ref = (refEl && refEl.value.trim()) || '[Application / Acknowledgement Number]';
    var dateVal = dateEl.value;

    if (!dateVal) {
      statusEl.textContent = 'Indicative SLA: ' + slaDays + ' days. Pick your application date to check elapsed/overdue days.';
      draftEl.value = '';
      return;
    }
    var appDate = new Date(dateVal + 'T00:00:00');
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var elapsed = Math.floor((today - appDate) / 86400000);
    var overdue = elapsed - slaDays;

    if (overdue > 0) {
      statusEl.innerHTML = '<strong style="color:#b91c1c;">Overdue by ' + overdue + ' day(s)</strong> (' + elapsed + ' elapsed vs. ' + slaDays + '-day indicative SLA). You can file a First Appeal or RTI.';
    } else if (elapsed >= 0) {
      statusEl.innerHTML = '<strong style="color:#15803d;">Within indicative SLA</strong> — ' + elapsed + ' of ' + slaDays + ' day(s) elapsed (' + (slaDays - elapsed) + ' day(s) remaining).';
    } else {
      statusEl.textContent = 'Application date is in the future.';
      draftEl.value = '';
      return;
    }

    var text = 'To,\nThe Appellate Authority,\n' + office + '\n\n'
      + 'Subject: First Appeal / Grievance regarding delayed delivery of ' + svcName + ' (Ref: ' + ref + ')\n\n'
      + 'Respected Sir/Madam,\n'
      + 'I submitted an application for ' + svcName + ' on ' + dateVal + ' (Ref/Ack: ' + ref + '). '
      + 'As of today, ' + elapsed + ' day(s) have elapsed against the indicative statutory timeline of ' + slaDays + ' day(s)'
      + (overdue > 0 ? ' (overdue by ' + overdue + ' day(s)).' : '.') + '\n\n'
      + 'Please direct the Designated Officer to dispose of my application immediately, provide a written status update, and record the reason for delay.\n\n'
      + 'Note: Verify exact notified timeline under the West Bengal Right to Public Services Act, 2013 before submitting.';
    draftEl.value = text;

    if (rtiLink) {
      var u = new URLSearchParams({
        dept: office,
        topic: svcName + ' SLA delay',
        days_overdue: overdue > 0 ? String(overdue) : '0',
        case: ref
      });
      rtiLink.href = 'rti-letter.html?' + u.toString();
    }
  }

  [svcEl, dateEl, refEl, officeEl].forEach(function (el) {
    if (el) el.addEventListener('input', update);
    if (el) el.addEventListener('change', update);
  });
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      if (!draftEl.value) return;
      navigator.clipboard.writeText(draftEl.value).then(function () {
        if (copyMsg) copyMsg.textContent = 'Copied.';
        setTimeout(function () { if (copyMsg) copyMsg.textContent = ''; }, 2500);
      }).catch(function () {
        draftEl.select();
        if (copyMsg) copyMsg.textContent = 'Select & copy manually.';
      });
    });
  }
  update();
})();
