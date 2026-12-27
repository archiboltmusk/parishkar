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

  function init() {
    fetch('data/public-anomalies.json')
      .then(function (r) { return r.ok ? r.json() : { rules: [], records: [] }; })
      .then(function (d) {
        payload = d;
        rules = Array.isArray(d.rules) ? d.rules : [];
        records = Array.isArray(d.records) ? d.records : [];
        renderRules();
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
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
