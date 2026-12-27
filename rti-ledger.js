/* Local-first RTI Act, 2005 SLA & Overdue Ledger (rti-ledger.html).
   All records stay in browser localStorage; zero fabricated entries. */
(async function () {
  const KEY = 'parishkar_rti_ledger_v1';
  const DAY = 86400000;
  const OUTCOMES = [
    { id: 'pending', label: 'Pending' },
    { id: 'full', label: 'Full reply' },
    { id: 'partial', label: 'Partial / evasive' },
    { id: 'transferred', label: 'Transferred s.6(3)' },
    { id: 'no_reply', label: 'No reply' },
    { id: 'appeal_won', label: 'Appeal won' }
  ];
  const RESOLVED_OUTCOMES = { full: true, partial: true, appeal_won: true };
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  $('rlg-date').value = todayIso();

  // Populate state/UT dropdown from places/in_executives.json
  try {
    const r = await fetch('places/in_executives.json');
    if (r.ok) {
      const ex = await r.json();
      const names = [].concat(ex.states || [], ex.union_territories || [])
        .map(x => x.name).filter(Boolean).sort((a, b) => a.localeCompare(b));
      $('rlg-state').innerHTML = '<option value="Central Government">Central Government</option>' +
        names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    }
  } catch (_) {}

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }
  function save(arr) {
    try { localStorage.setItem(KEY, JSON.stringify(arr)); } catch (_) {}
  }
  function getOutcome(x) {
    if (x && x.outcome) return x.outcome;
    return x && x.answered ? 'full' : 'pending';
  }
  function outcomeLabel(id) {
    const hit = OUTCOMES.find(o => o.id === id);
    return hit ? hit.label : 'Pending';
  }
  function addDays(iso, n) {
    const dt = new Date(iso + 'T00:00:00+05:30');
    dt.setTime(dt.getTime() + n * DAY);
    return dt.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  }
  function daysFromNow(iso) {
    const now = new Date(todayIso() + 'T00:00:00+05:30').getTime();
    const tgt = new Date(iso + 'T00:00:00+05:30').getTime();
    return Math.round((tgt - now) / DAY);
  }

  let items = load();

  function render() {
    let over = 0, soon = 0, ans = 0;
    const rowsHtml = items.map((x, idx) => {
      const sla = Number(x.slaDays) || 30;
      const due = addDays(x.filed, sla);
      const firstAppealEnd = addDays(due, 30);
      const left = daysFromNow(due);
      const outcome = getOutcome(x);
      const isClosed = !!RESOLVED_OUTCOMES[outcome];

      let badge = '';
      if (isClosed) {
        ans++;
        const pillCls = outcome === 'partial' ? 'is-soon' : 'is-ok';
        badge = `<span class="rlg-pill ${pillCls}">${esc(outcomeLabel(outcome))}</span>`;
      } else if (outcome === 'no_reply' || left < 0) {
        over++;
        badge = outcome === 'no_reply'
          ? '<span class="rlg-pill is-over">No reply</span>'
          : `<span class="rlg-pill is-over">Overdue ${Math.abs(left)}d</span>`;
      } else if (outcome === 'transferred') {
        badge = '<span class="rlg-pill is-soon">Transferred s.6(3)</span>';
      } else if (left <= 7) {
        soon++;
        badge = `<span class="rlg-pill is-soon">Due in ${left}d</span>`;
      } else {
        badge = `<span class="rlg-pill">On track (${left}d)</span>`;
      }

      const optsHtml = OUTCOMES.map(o =>
        `<option value="${o.id}"${o.id === outcome ? ' selected' : ''}>${esc(o.label)}</option>`
      ).join('');

      const appealHref = `rti-letter.html?state=${encodeURIComponent(x.state)}&subject=${encodeURIComponent('First Appeal s.19(1): ' + x.subject)}`;
      return `<tr>
        <td>${badge}</td>
        <td><div style="font-weight:700;">${esc(x.dept)}</div><div style="font-size:.82rem;color:var(--text-md);margin-top:.12rem;">${esc(x.subject)}</div></td>
        <td><div>${esc(x.state)}</div>${x.ref ? `<div class="rlg-meta" style="margin:.1rem 0 0;">${esc(x.ref)}</div>` : ''}</td>
        <td style="white-space:nowrap;">${esc(x.filed)}</td>
        <td style="white-space:nowrap;">${esc(due)}</td>
        <td style="white-space:nowrap;">${esc(firstAppealEnd)}${(!isClosed && left < 0) ? `<div class="rlg-meta" style="margin:.15rem 0 0;color:#b91c1c;font-weight:700;">s.20 max: ₹${Math.min(25000, Math.abs(left) * 250).toLocaleString('en-IN')}</div>` : ''}</td>
        <td style="white-space:nowrap;font-size:.8rem;">
          <select data-act="outcome" data-idx="${idx}" aria-label="RTI outcome" style="padding:2px 6px;border-radius:8px;border:1px solid var(--pk-border,var(--border));background:var(--pk-surface-2,var(--pk-surface));color:inherit;font:inherit;font-size:.76rem;margin-right:.3rem;">${optsHtml}</select>
          <a href="${esc(appealHref)}">Appeal →</a> ·
          <a href="#" data-act="del" data-idx="${idx}" style="color:var(--text-lo);">Delete</a>
        </td>
      </tr>`;
    }).join('');

    $('rlg-t-tot').textContent = String(items.length);
    $('rlg-t-over').textContent = String(over);
    $('rlg-t-soon').textContent = String(soon);
    $('rlg-t-ans').textContent = String(ans);
    $('rlg-count').textContent = `${items.length} ${items.length === 1 ? 'entry' : 'entries'}`;
    $('rlg-body').innerHTML = items.length
      ? rowsHtml
      : '<tr><td colspan="7" style="color:var(--text-lo);">No RTIs logged yet. Log a filed Section 6(1) application above to start the SLA clock.</td></tr>';
  }

  $('rlg-form').addEventListener('submit', e => {
    e.preventDefault();
    const state = $('rlg-state').value;
    const dept = $('rlg-dept').value.trim();
    const subject = $('rlg-subj').value.trim();
    const filed = $('rlg-date').value || todayIso();
    const ref = $('rlg-ref').value.trim();
    const slaDays = Number($('rlg-mode').value) || 30;
    if (!dept || !subject) return;
    items.unshift({ state, dept, subject, filed, ref, slaDays, answered: false, outcome: 'pending' });
    save(items);
    $('rlg-dept').value = '';
    $('rlg-subj').value = '';
    $('rlg-ref').value = '';
    render();
  });

  $('rlg-body').addEventListener('change', e => {
    const sel = e.target.closest('select[data-act="outcome"]');
    if (!sel) return;
    const idx = Number(sel.dataset.idx);
    if (isNaN(idx) || !items[idx]) return;
    const val = sel.value;
    items[idx].outcome = val;
    items[idx].answered = !!RESOLVED_OUTCOMES[val];
    save(items);
    render();
  });

  $('rlg-body').addEventListener('click', e => {
    const a = e.target.closest('a[data-act]');
    if (!a) return;
    e.preventDefault();
    const idx = Number(a.dataset.idx);
    if (isNaN(idx) || !items[idx]) return;
    if (a.dataset.act === 'del') items.splice(idx, 1);
    save(items);
    render();
  });

  $('rlg-csv').addEventListener('click', () => {
    const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const header = 'state,department_pio,subject,reference,filed_date,sla_days,due_date,first_appeal_window,status,outcome';
    const lines = items.map(x => {
      const sla = Number(x.slaDays) || 30;
      const due = addDays(x.filed, sla);
      const outcome = getOutcome(x);
      const status = RESOLVED_OUTCOMES[outcome] ? 'answered' : (outcome === 'no_reply' || daysFromNow(due) < 0 ? 'overdue' : 'pending');
      return [cell(x.state), cell(x.dept), cell(x.subject), cell(x.ref), cell(x.filed), sla, cell(due), cell(addDays(due, 30)), cell(status), cell(outcome)].join(',');
    });
    const blob = new Blob(['\ufeff' + [header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `parishkar-rti-ledger-${todayIso()}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  });

  render();
})();
