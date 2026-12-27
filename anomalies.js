/* Public Record Flags viewer (anomalies.html).
 * Displays the 4 objective discrepancy rules and verified primary-source records
 * loaded from data/public-anomalies.json (CC BY 4.0).
 */
(function () {
  'use strict';

  var payload = null;
  var rules = [];
  var records = [];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ruleById(id) {
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].id === id) return rules[i];
    }
    return null;
  }

  function renderRules() {
    var box = document.getElementById('anm-rules');
    var sel = document.getElementById('anm-rule-filter');
    if (box) {
      box.innerHTML = rules.map(function (r) {
        return '<article class="anm-rule">' +
          '<span class="anm-pill">' + esc(r.neutral_status) + '</span>' +
          '<h3>' + esc(r.label) + '</h3>' +
          '<p><strong>Scope:</strong> ' + esc(r.applies_to) + ' · <strong>Map pin:</strong> ' + esc(r.pin_geometry) + '</p>' +
          '<p><strong>Rule:</strong> <code>' + esc(r.formula) + '</code></p>' +
          '<p><strong>Source:</strong> ' + esc(r.primary_source) + '</p>' +
          '<p style="font-size:.78rem;color:var(--text-lo);"><strong>Caveat:</strong> ' + esc(r.caveat) + '</p>' +
          '<a href="' + esc(r.portal || 'audit.html') + '">Open related view →</a>' +
        '</article>';
      }).join('');
    }
    if (sel) {
      sel.innerHTML = '<option value="">All ' + rules.length + ' rules</option>' +
        rules.map(function (r) {
          return '<option value="' + esc(r.id) + '">' + esc(r.label) + '</option>';
        }).join('');
    }
  }

  function renderRecords() {
    var tb = document.getElementById('anm-body');
    var cnt = document.getElementById('anm-count');
    var q = ((document.getElementById('anm-q') || {}).value || '').trim().toLowerCase();
    var rf = ((document.getElementById('anm-rule-filter') || {}).value || '');
    var rows = records.filter(function (rec) {
      if (rf && rec.rule_id !== rf) return false;
      if (q) {
        var hay = [rec.subject_label, rec.district, rec.state, rec.rule_id, rec.metric_summary, rec.source_title].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    if (cnt) cnt.textContent = rows.length + ' of ' + records.length + ' verified records · CC BY 4.0';
    if (!tb) return;
    if (!rows.length) {
      tb.innerHTML = '<tr><td colspan="6" style="color:var(--text-lo);">' +
        (records.length
          ? 'No verified records match your filter.'
          : 'No individual discrepancy rows added to <code>data/public-anomalies.json</code> yet. Explore live sworn affidavit data in <a href="audit.html" style="color:var(--pk-accent);font-weight:600;">Asset-Jump Audit →</a> or add verified primary-source rows using the exported schema template.') +
        '</td></tr>';
      return;
    }
    tb.innerHTML = rows.map(function (rec) {
      var r = ruleById(rec.rule_id);
      var src = rec.source_url
        ? '<a href="' + esc(rec.source_url) + '" target="_blank" rel="noopener">' + esc(rec.source_title || 'Primary source') + ' ↗</a>'
        : esc(rec.source_title || '—');
      return '<tr>' +
        '<td><span class="anm-pill">' + esc(rec.neutral_status || (r && r.neutral_status) || 'Flag') + '</span></td>' +
        '<td><strong>' + esc(rec.subject_label) + '</strong><div style="font-size:.78rem;color:var(--text-md);">' + esc([rec.district, rec.state].filter(Boolean).join(', ')) + '</div></td>' +
        '<td><strong>' + esc((r && r.label) || rec.rule_id) + '</strong><div style="font-size:.78rem;color:var(--text-md);">' + esc(rec.metric_summary) + '</div></td>' +
        '<td>' + src + (rec.filing_date ? '<div style="font-size:.74rem;color:var(--text-lo);">' + esc(rec.filing_date) + '</div>' : '') + '</td>' +
        '<td style="font-size:.78rem;color:var(--text-lo);max-width:220px;">' + esc(rec.caveat || (r && r.caveat) || '') + '</td>' +
        '<td><a href="grievance.html" style="color:var(--pk-accent);font-weight:600;white-space:nowrap;">Clarify →</a></td>' +
      '</tr>';
    }).join('');
  }

  function exportGeoJSON() {
    var features = [];
    for (var i = 0; i < records.length; i++) {
      var rec = records[i];
      var lat = Number(rec.lat);
      var lng = Number(rec.lng);
      if (rec.lat == null || rec.lng == null || isNaN(lat) || isNaN(lng)) continue;
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [lng, lat] },
        properties: {
          rule_id: rec.rule_id || '',
          subject_label: rec.subject_label || '',
          district: rec.district || '',
          state: rec.state || '',
          leakage_stage: rec.leakage_stage || '',
          metric_summary: rec.metric_summary || '',
          source_url: rec.source_url || '',
          filing_date: rec.filing_date || '',
          caveat: rec.caveat || ''
        }
      });
    }
    var fc = { type: 'FeatureCollection', license: 'CC BY 4.0', features: features };
    var blob = new Blob([JSON.stringify(fc, null, 2)], { type: 'application/geo+json;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'public-anomalies.geojson';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 250);
  }

  function exportSchema() {
    var out = JSON.stringify(payload || { schema_version: 1, rules: rules, records: records }, null, 2);
    var blob = new Blob([out], { type: 'application/json;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'public-anomalies.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 250);
  }

  var LEAKAGE_STAGES = [
    {
      id: 'policy',
      label: '1. Policy & Rule-Making',
      bottleneck: 'Tailored tender criteria, first-come rules, or pre-project gazette shifts',
      record: 'Cabinet notes, gazette notifications, CAG compliance audits',
      href: 'audit.html',
      cta: 'Affidavit Audit →'
    },
    {
      id: 'state',
      label: '2. State & Department',
      bottleneck: 'Fund allocation delays, ghost beneficiaries, or unspent budget lapsing',
      record: 'State budget, e-procurement portals, scheme utilization certificates',
      href: 'mlalad.html',
      cta: 'MP & MLA Funds →'
    },
    {
      id: 'district',
      label: '3. District Administration',
      bottleneck: 'Beneficiary list gatekeeping, weak quality checks, or short posting tenures',
      record: 'District tender notices, DLP warranty clocks, IPR & transfer orders',
      href: 'cadre.html',
      cta: 'IAS & IPS →'
    },
    {
      id: 'block',
      label: '4. Block & Tehsil',
      bottleneck: 'Informal "speed money", repeated visits, and broker dependency',
      record: 'Official statutory fee schedules, RTI SLA deadlines',
      href: 'bribe-log.html',
      cta: 'Fee vs. Asked →'
    },
    {
      id: 'panchayat',
      label: '5. Gram Panchayat',
      bottleneck: 'Proxy wage withdrawals, commission cuts, or paperwork-only works',
      record: 'Social audits, geo-tagged outcome checks (monsoon / service check)',
      href: 'rti-letter.html',
      cta: 'Draft RTI →'
    }
  ];

  function renderStages() {
    var tb = document.getElementById('anm-stage-body');
    if (!tb) return;
    var counts = {};
    for (var i = 0; i < records.length; i++) {
      var st = (records[i].leakage_stage || '').toLowerCase();
      if (st) counts[st] = (counts[st] || 0) + 1;
    }
    tb.innerHTML = LEAKAGE_STAGES.map(function (s) {
      var n = counts[s.id] || 0;
      return '<tr>' +
        '<td><strong>' + esc(s.label) + '</strong></td>' +
        '<td>' + esc(s.bottleneck) + '</td>' +
        '<td style="font-size:.8rem;color:var(--text-md);">' + esc(s.record) + '</td>' +
        '<td><span class="anm-pill">' + n + ' flagged</span></td>' +
        '<td><a href="' + esc(s.href) + '" style="color:var(--pk-accent);font-weight:600;white-space:nowrap;">' + esc(s.cta) + '</a></td>' +
      '</tr>';
    }).join('');
  }

  function init() {
    renderStages();
    fetch('data/public-anomalies.json')
      .then(function (r) { return r.ok ? r.json() : { rules: [], records: [] }; })
      .then(function (d) {
        payload = d;
        rules = Array.isArray(d.rules) ? d.rules : [];
        records = Array.isArray(d.records) ? d.records : [];
        renderRules();
        renderStages();
        renderRecords();
      })
      .catch(function () {
        renderRecords();
      });
    var q = document.getElementById('anm-q');
    if (q) q.addEventListener('input', renderRecords);
    var rf = document.getElementById('anm-rule-filter');
    if (rf) rf.addEventListener('change', renderRecords);
    var ex = document.getElementById('anm-export-schema');
    if (ex) ex.addEventListener('click', exportSchema);
    var gj = document.getElementById('anm-export-geojson');
    if (gj) gj.addEventListener('click', exportGeoJSON);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
