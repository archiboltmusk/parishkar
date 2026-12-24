/* Per-office board: open reports grouped by owner, from kasa_office_board() (counts and dates only). */
(async function(){
  const cfg = window.KASA_CONFIG || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const CAT = { garbage: 'Garbage', dumpsite: 'Dumpsite', toilet: 'Toilet', drain: 'Drain', road: 'Road', streetlight: 'Streetlight', water: 'Water', missing: 'Missing', hand_pump: 'Hand pump', health_centre: 'Health centre', other: 'Other' };
  const status = document.getElementById('of-status'), list = document.getElementById('of-list');
  const kpi = document.getElementById('of-kpi'), bar = document.getElementById('of-bar');
  const searchEl = document.getElementById('of-search'), sortEl = document.getElementById('of-sort');
  if (!window.supabase || !cfg.SUPABASE_URL) { status.textContent = 'Not available right now.'; return; }
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: false } });

  const { data, error } = await sb.rpc('kasa_office_board');
  if (error) { status.textContent = 'The office board is not available right now.'; return; }
  status.textContent = '';
  const rows = Array.isArray(data) ? data : [];
  if (!rows.length) { status.textContent = 'No open reports on record.'; return; }

  const totalOpen = rows.reduce((s, o) => s + Number(o.open || 0), 0);
  const totalOverdue = rows.reduce((s, o) => s + Number(o.overdue || 0), 0);
  const maxDays = rows.reduce((m, o) => Math.max(m, Number(o.oldest_days || 0)), 0);
  if (kpi) {
    document.getElementById('of-kpi-offices').textContent = rows.length;
    document.getElementById('of-kpi-open').textContent = totalOpen;
    document.getElementById('of-kpi-overdue').textContent = totalOverdue;
    document.getElementById('of-kpi-oldest').textContent = maxDays;
    kpi.hidden = false;
  }
  if (bar) bar.hidden = false;

  let activeFilter = 'all';
  const pills = Array.from(document.querySelectorAll('.of-pill'));
  pills.forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter || 'all';
      pills.forEach(p => p.setAttribute('aria-pressed', String(p === btn)));
      render();
    });
  });
  if (searchEl) searchEl.addEventListener('input', render);
  if (sortEl) sortEl.addEventListener('change', render);

  function render() {
    const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
    const sortBy = sortEl ? sortEl.value : 'open';
    let filtered = rows.filter(o => {
      if (activeFilter === 'overdue' && !(Number(o.overdue || 0) > 0)) return false;
      if (!q) return true;
      const catNames = Object.keys(o.by_category || {}).map(k => (CAT[k] || k).toLowerCase()).join(' ');
      return String(o.title || '').toLowerCase().includes(q) || catNames.includes(q);
    });
    filtered.sort((a, b) => {
      if (sortBy === 'overdue') return (Number(b.overdue || 0) - Number(a.overdue || 0)) || (Number(b.open || 0) - Number(a.open || 0));
      if (sortBy === 'oldest') return (Number(b.oldest_days || 0) - Number(a.oldest_days || 0)) || (Number(b.open || 0) - Number(a.open || 0));
      return (Number(b.open || 0) - Number(a.open || 0)) || (Number(b.overdue || 0) - Number(a.overdue || 0));
    });

    if (!filtered.length) {
      status.textContent = 'No offices match your current filter.';
      list.innerHTML = '';
      return;
    }
    status.textContent = '';
    list.innerHTML = filtered.map(o => {
      const cats = Object.entries(o.by_category || {}).sort((a, b) => b[1] - a[1])
        .map(([k, n]) => `<span>${esc(CAT[k] || k)} · ${n}</span>`).join('');
      const contact = o.on_record
        ? `On record: ${esc(o.source)}`
        : 'Contact: not on record yet';
      const reports = (o.reports || []).map(r =>
        `<li><a href="case.html?id=${encodeURIComponent(r.id)}">${esc(CAT[r.category] || r.category)}, reported ${esc(day(r.created_at))} (${r.days_open} days open)</a></li>`).join('');
      const overdue = Number(o.overdue || 0);
      const badge = overdue > 0
        ? `<span class="of-badge is-overdue">${overdue} past deadline</span>`
        : `<span class="of-badge">Within SLA</span>`;
      return `<article class="of-card">
        <div class="of-card-head">
          <h2>${esc(o.title)}</h2>
          ${badge}
        </div>
        <div class="of-line">${contact}</div>
        <div class="of-nums">
          <span>Open: ${o.open}</span>
          <span>Past deadline: ${overdue}</span>
          <span>Oldest open: ${esc(day(o.oldest_open))} (${o.oldest_days} days)</span>
        </div>
        <div class="of-chips">${cats}</div>
        <div class="of-links">
          ${overdue > 0 ? '<a class="of-btn" href="escalate.html">Escalate overdue →</a>' : ''}
          <a class="of-btn of-btn-sec" href="rti-letter.html">Custom RTI →</a>
          <a class="of-btn of-btn-sec" href="rti.html">RTI tracker →</a>
          <span class="of-line">State grievance portal: not verified yet</span>
        </div>
        <details><summary>Reports (${o.open})</summary><ul>${reports}</ul></details>
      </article>`;
    }).join('');
  }

  render();
})();

/* ── All-India Union Ministers, Chief Ministers & Governors directory ── */
(function () {
  var bodyEl = document.getElementById('of-in-body');
  var metaEl = document.getElementById('of-in-meta');
  var searchEl = document.getElementById('of-in-search');
  var stateEl = document.getElementById('of-in-state');
  var linksEl = document.getElementById('of-in-state-links');
  var noteEl = document.getElementById('of-in-note');
  var tabs = document.querySelectorAll('.of-in-tab');
  if (!bodyEl || !metaEl) return;

  var activeTab = 'ministers';
  var selectedSlug = '';
  var ministersData = null;
  var execData = null;
  var allPlaces = [];

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function findPlaceBySlug(slug) {
    if (!slug) return null;
    for (var i = 0; i < allPlaces.length; i++) {
      if (allPlaces[i].slug === slug) return allPlaces[i];
    }
    return null;
  }

  function syncUrlState(slug) {
    try {
      var u = new URL(window.location.href);
      if (slug) u.searchParams.set('state', slug);
      else u.searchParams.delete('state');
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (_) {}
  }

  function renderStateLinks() {
    if (!linksEl) return;
    var place = findPlaceBySlug(selectedSlug);
    if (place) {
      var slugQ = encodeURIComponent(place.slug);
      var nameQ = encodeURIComponent(place.name);
      linksEl.innerHTML =
        '<span class="of-line" style="font-weight:600;color:var(--text-hi);margin:0 .25rem 0 0;">' + escHtml(place.name) + ':</span>' +
        '<a class="of-btn" href="mp.html?state=' + slugQ + '">MPs →</a>' +
        '<a class="of-btn of-btn-sec" href="mla.html?state=' + slugQ + '">MLAs →</a>' +
        '<a class="of-btn of-btn-sec" href="mlalad.html?state=' + slugQ + '">MPLADS →</a>' +
        '<a class="of-btn of-btn-sec" href="promises.html?state=' + nameQ + '">Promises →</a>';
    } else {
      linksEl.innerHTML =
        '<a class="of-btn" href="promises.html">All Officials (4,737) →</a>' +
        '<a class="of-btn of-btn-sec" href="mlalad.html">MPLADS Explorer →</a>' +
        '<a class="of-btn of-btn-sec" href="rti-letter.html">Draft RTI →</a>' +
        '<a class="of-btn of-btn-sec" href="https://rtionline.gov.in/" target="_blank" rel="noopener noreferrer">RTI Online ↗</a>' +
        '<a class="of-btn of-btn-sec" href="https://pgportal.gov.in/" target="_blank" rel="noopener noreferrer">CPGRAMS ↗</a>';
    }
  }

  function styleTabs() {
    tabs.forEach(function (btn) {
      var on = btn.getAttribute('data-in-tab') === activeTab;
      btn.classList.toggle('is-active', on);
      btn.style.background = on ? 'var(--pk-accent,#dc2626)' : 'transparent';
      btn.style.color = on ? '#fff' : 'var(--pk-text,inherit)';
    });
  }

  function render() {
    var q = (searchEl && searchEl.value || '').trim().toLowerCase();
    var place = findPlaceBySlug(selectedSlug);
    var stateNameLower = place ? place.name.toLowerCase() : '';
    renderStateLinks();

    if (activeTab === 'ministers') {
      var rows = (ministersData && ministersData.ministers) || [];
      if (stateNameLower) {
        rows = rows.filter(function (m) {
          return String(m.state || '').toLowerCase() === stateNameLower;
        });
      }
      if (q) {
        rows = rows.filter(function (m) {
          return (m.name + ' ' + m.rank + ' ' + m.portfolio + ' ' + m.party + ' ' + m.state).toLowerCase().indexOf(q) !== -1;
        });
      }
      var c = (ministersData && ministersData.counts) || {};
      metaEl.textContent = (c.total || rows.length) + ' incumbent Union Ministers (' + (c.cabinet || 0) + ' Cabinet, ' + (c.mos_ic || 0) + ' MoS I/C, ' + (c.mos || 0) + ' MoS) · Updated ' + ((ministersData && ministersData.updated) || '—') + ' · Showing ' + rows.length + (place ? ' from ' + place.name : '');
      if (noteEl) {
        var former = (ministersData && ministersData.former_ministers_2026) || [];
        if (former.length) {
          noteEl.textContent = 'Recently departed ministers (2026): ' + former.map(function (f) {
            return f.name + ' (' + f.portfolio + (f.left_office ? ', until ' + f.left_office : '') + ')';
          }).join(' · ');
          noteEl.hidden = false;
        } else {
          noteEl.hidden = true;
        }
      }
      if (!rows.length) { bodyEl.innerHTML = '<p style="font-size:.86rem;opacity:.75;">No matching Union Ministers' + (place ? ' from ' + escHtml(place.name) : '') + '.</p>'; return; }
      bodyEl.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:.83rem;">'
        + '<thead><tr style="border-bottom:1px solid var(--pk-border,var(--border));text-align:left;opacity:.75;">'
        + '<th style="padding:.5rem;">Minister</th><th style="padding:.5rem;">Rank</th><th style="padding:.5rem;">Portfolio</th><th style="padding:.5rem;">Party</th><th style="padding:.5rem;">State</th></tr></thead><tbody>'
        + rows.map(function (m) {
          return '<tr style="border-bottom:1px solid var(--pk-border,var(--border));">'
            + '<td style="padding:.5rem;font-weight:600;">' + escHtml(m.name) + '</td>'
            + '<td style="padding:.5rem;white-space:nowrap;">' + escHtml(m.rank) + '</td>'
            + '<td style="padding:.5rem;">' + escHtml(m.portfolio) + '</td>'
            + '<td style="padding:.5rem;white-space:nowrap;">' + escHtml(m.party) + '</td>'
            + '<td style="padding:.5rem;white-space:nowrap;">' + escHtml(m.state) + '</td></tr>';
        }).join('') + '</tbody></table>';
    } else {
      var list = allPlaces.slice();
      if (selectedSlug) {
        list = list.filter(function (x) { return x.slug === selectedSlug; });
      }
      if (q) {
        list = list.filter(function (x) {
          return (x.name + ' ' + (x.cm || '') + ' ' + (x.cm_party || '') + ' ' + (x.governor || '')).toLowerCase().indexOf(q) !== -1;
        });
      }
      var ec = (execData && execData.counts) || {};
      metaEl.textContent = (ec.chief_ministers || 0) + ' Chief Ministers & ' + (ec.governors_and_administrators || 0) + ' Governors / UT Heads · Updated ' + ((execData && execData.updated) || '—') + ' · Showing ' + list.length;
      if (noteEl) noteEl.hidden = true;
      if (!list.length) { bodyEl.innerHTML = '<p style="font-size:.86rem;opacity:.75;">No matching states or union territories.</p>'; return; }
      bodyEl.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:.83rem;">'
        + '<thead><tr style="border-bottom:1px solid var(--pk-border,var(--border));text-align:left;opacity:.75;">'
        + '<th style="padding:.5rem;">State / UT</th><th style="padding:.5rem;">Chief Minister</th><th style="padding:.5rem;">Party</th><th style="padding:.5rem;">Governor / Lt. Gov. / Admin</th><th style="padding:.5rem;">Records</th></tr></thead><tbody>'
        + list.map(function (x) {
          var sQ = encodeURIComponent(x.slug || '');
          var nQ = encodeURIComponent(x.name || '');
          var rowLinks = x.slug
            ? '<a href="mp.html?state=' + sQ + '" style="color:var(--pk-accent);font-weight:600;">MPs</a> · '
              + '<a href="mlalad.html?state=' + sQ + '" style="color:var(--pk-accent);">Funds</a> · '
              + '<a href="promises.html?state=' + nQ + '" style="color:var(--pk-accent);">Promises</a>'
            : '—';
          return '<tr style="border-bottom:1px solid var(--pk-border,var(--border));">'
            + '<td style="padding:.5rem;font-weight:600;white-space:nowrap;">' + escHtml(x.name) + '</td>'
            + '<td style="padding:.5rem;">' + (x.cm ? escHtml(x.cm) : '<span style="opacity:.6;">No legislature</span>') + '</td>'
            + '<td style="padding:.5rem;white-space:nowrap;">' + (x.cm_party ? escHtml(x.cm_party) : '—') + '</td>'
            + '<td style="padding:.5rem;">' + escHtml(x.governor) + (x.head_title ? ' <small style="opacity:.65;">(' + escHtml(x.head_title) + ')</small>' : '') + '</td>'
            + '<td style="padding:.5rem;white-space:nowrap;font-size:.78rem;">' + rowLinks + '</td></tr>';
        }).join('') + '</tbody></table>';
    }
  }

  tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeTab = btn.getAttribute('data-in-tab');
      styleTabs();
      render();
    });
  });
  if (stateEl) {
    stateEl.addEventListener('change', function () {
      selectedSlug = stateEl.value || '';
      syncUrlState(selectedSlug);
      render();
    });
  }
  if (searchEl) searchEl.addEventListener('input', render);

  Promise.all([
    fetch('places/union_ministers.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    fetch('places/in_executives.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
  ]).then(function (res) {
    ministersData = res[0];
    execData = res[1];
    allPlaces = ((execData && execData.states) || []).concat((execData && execData.union_territories) || []);

    if (stateEl && allPlaces.length) {
      var opts = '<option value="">All States &amp; UTs (' + allPlaces.length + ')</option>' +
        allPlaces.map(function (p) {
          return '<option value="' + escHtml(p.slug || '') + '">' + escHtml(p.name) + '</option>';
        }).join('');
      stateEl.innerHTML = opts;
      try {
        var param = (new URLSearchParams(window.location.search).get('state') || '').trim().toLowerCase();
        if (param) {
          var match = allPlaces.find(function (p) {
            return (p.slug || '').toLowerCase() === param || (p.name || '').toLowerCase() === param;
          });
          if (match && match.slug) {
            selectedSlug = match.slug;
            stateEl.value = selectedSlug;
            activeTab = 'executives';
          }
        }
      } catch (_) {}
    }

    styleTabs();
    render();
  });
})();
