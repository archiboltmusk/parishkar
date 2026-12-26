/* Live civic report panel + 12-week trend sparkline + photo grid + ?from=<report_id> context bar
   for Parishkar MP (mp.html) and MLA (mla.html) profile pages. Reads kasa_public_reports (read-only). */
(function () {
  'use strict';

  var COLS = 'id,created_at,ward_no,category,severity,status,landmark,photo_url,resolved_at,area_kind,block_name';
  var cachedPromise = null;
  var lastError = null;
  var contractorsPromise = null;

  // Exact block mapping from city.js for Purulia district assembly constituencies (AC 238-246)
  var AC_BLOCKS = {
    238: ['bundwan', 'bandwan', 'barabazar', 'manbazar ii'],
    239: ['balarampur'],
    240: ['bagmundi', 'baghmundi', 'jhalda i'],
    241: ['jaipur', 'joypur', 'jhalda ii'],
    242: ['purulia ii'],
    243: ['manbazar i', 'puncha'],
    244: ['kashipur'],
    245: ['para', 'raghunathpur ii'],
    246: ['raghunathpur i', 'neturia', 'santuri']
  };
  var PURULIA_BLOCKS = {};
  Object.keys(AC_BLOCKS).forEach(function (ac) {
    AC_BLOCKS[ac].forEach(function (b) { PURULIA_BLOCKS[b] = true; });
  });
  PURULIA_BLOCKS['arsha'] = true;
  PURULIA_BLOCKS['purulia i'] = true;
  PURULIA_BLOCKS['hura'] = true;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function safeUrl(u) {
    if (!u) return '';
    try {
      var p = new URL(u, location.href);
      return (p.protocol === 'https:' || p.protocol === 'http:') ? p.href : '';
    } catch (_) { return ''; }
  }

  function injectStyles() {
    if (document.getElementById('rr-styles')) return;
    var st = document.createElement('style');
    st.id = 'rr-styles';
    st.textContent =
      '.rr-from{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.65rem;padding:.72rem 1rem;margin-top:.85rem;border-radius:14px;border:1px solid rgba(220,38,38,.28);background:rgba(220,38,38,.05);font-size:.84rem;color:var(--text-main,#111827);}' +
      '.rr-from-btns{display:flex;flex-wrap:wrap;gap:.4rem;}' +
      '.rr-tabs{display:inline-flex;gap:.25rem;padding:4px;border-radius:999px;background:var(--soft,#f1f5f9);border:1px solid var(--line,#e5e7eb);margin:1.25rem 0 .25rem;}' +
      '.rr-tab{border:0;background:transparent;color:var(--mute,#6b7280);font:inherit;font-size:.82rem;font-weight:700;padding:.42rem .95rem;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:.38rem;transition:background .15s,color .15s;}' +
      '.rr-tab.is-active{background:var(--panel,#ffffff);color:var(--text-main,#111827);box-shadow:0 1px 3px rgba(17,24,39,.08);}' +
      '.rr-tab-count{font-family:"JetBrains Mono",monospace;font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(220,38,38,.12);color:var(--accent,#dc2626);}' +
      '.rr-kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:.6rem;background:var(--panel,#ffffff);border:1px solid var(--line,#e5e7eb);border-radius:16px;padding:1.05rem .7rem;text-align:center;}' +
      '.rr-kpi b{display:block;font-size:1.7rem;font-weight:800;line-height:1.02;letter-spacing:-.025em;color:var(--text-main,#111827);}' +
      '.rr-kpi .rr-open b{color:var(--accent,#dc2626);}' +
      '.rr-kpi span{display:block;margin-top:.32rem;font-family:"JetBrains Mono",monospace;font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute,#6b7280);}' +
      '.rr-spark-wrap{margin-top:.8rem;padding:.9rem 1rem .75rem;background:var(--panel,#ffffff);border:1px solid var(--line,#e5e7eb);border-radius:16px;}' +
      '.rr-spark{display:grid;grid-template-columns:repeat(12,1fr);align-items:end;gap:4px;height:46px;}' +
      '.rr-spark-bar{border-radius:4px 4px 2px 2px;background:rgba(220,38,38,.22);min-height:4px;transition:background .15s;}' +
      '.rr-spark-bar.is-now{background:var(--accent,#dc2626);}' +
      '.rr-spark-bar.is-zero{background:var(--soft,#f1f5f9);}' +
      '.rr-spark-meta{display:flex;justify-content:space-between;margin-top:.45rem;font-family:"JetBrains Mono",monospace;font-size:10px;color:var(--mute,#6b7280);}' +
      '.rr-age-wrap{margin-top:.75rem;padding:.85rem 1rem .78rem;background:var(--panel,#ffffff);border:1px solid var(--line,#e5e7eb);border-radius:16px;}' +
      '.rr-age-ttl{font-family:"JetBrains Mono",monospace;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute,#6b7280);margin-bottom:.5rem;}' +
      '.rr-age-bar{display:flex;height:8px;border-radius:999px;overflow:hidden;background:var(--soft,#f1f5f9);gap:2px;}' +
      '.rr-age-leg{display:grid;grid-template-columns:repeat(4,1fr);gap:.4rem;margin-top:.55rem;font-size:.74rem;color:var(--mute,#6b7280);}' +
      '.rr-age-leg b{display:flex;align-items:center;gap:4px;font-family:"JetBrains Mono",monospace;font-size:.82rem;color:var(--text-main,#111827);}' +
      '.rr-age-dot{width:7px;height:7px;border-radius:999px;display:inline-block;}' +
      '.rr-ctl-row{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.45rem;margin-top:.85rem;}' +
      '.rr-ctl-grp{display:flex;flex-wrap:wrap;gap:.35rem;}' +
      '.rr-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:.85rem;}' +
      '.rr-tile{position:relative;display:block;aspect-ratio:1/1;border-radius:10px;overflow:hidden;background:var(--soft,#f1f5f9);border:1px solid var(--line,#e5e7eb);text-decoration:none;color:#fff;}' +
      '.rr-tile img{width:100%;height:100%;object-fit:cover;display:block;}' +
      '.rr-tile-ph{width:100%;height:100%;display:grid;place-items:center;padding:.5rem;text-align:center;font-size:.74rem;font-weight:600;color:var(--mute,#6b7280);}' +
      '.rr-age{position:absolute;left:6px;bottom:6px;padding:2px 6px;border-radius:999px;background:rgba(17,24,39,.72);color:#fff;font-family:"JetBrains Mono",monospace;font-size:10px;font-weight:700;}' +
      '.rr-age.is-fixed{background:rgba(22,163,74,.88);}' +
      '.rr-vbadge{position:absolute;right:6px;top:6px;padding:2px 6px;border-radius:999px;font-family:"JetBrains Mono",monospace;font-size:9px;font-weight:700;color:#fff;background:rgba(15,23,42,.75);}' +
      '.rr-vbadge.is-verified{background:rgba(22,163,74,.92);}' +
      '.rr-vbadge.is-reopened{background:rgba(185,28,28,.92);}' +
      '.rr-works-ctl{display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:.75rem;align-items:center;}' +
      '.rr-works-ctl input{flex:1 1 200px;min-width:160px;background:var(--panel,#ffffff);color:var(--text-main,#111827);border:1px solid var(--line,#e5e7eb);border-radius:999px;padding:.42rem .9rem;font:inherit;font-size:.84rem;}' +
      '.rr-works-ctl input:focus-visible{outline:3px solid var(--accent,#dc2626);outline-offset:2px;}' +
      '.rr-pill{border:1px solid var(--line,#e5e7eb);background:var(--panel,#ffffff);color:var(--mute,#6b7280);border-radius:999px;padding:.34rem .75rem;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer;}' +
      '.rr-pill.is-active{background:var(--text-main,#111827);border-color:var(--text-main,#111827);color:#fff;}' +
      ':root[data-theme="dark"] .rr-pill.is-active{background:var(--accent,#ef4444);border-color:var(--accent,#ef4444);color:#fff;}' +
      '@media(max-width:480px){.rr-grid{grid-template-columns:repeat(2,1fr);}}';
    document.head.appendChild(st);
  }

  function loadContractors() {
    if (contractorsPromise) return contractorsPromise;
    contractorsPromise = fetch('data/ward-contractors.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
    return contractorsPromise;
  }

  function load(force) {
    injectStyles();
    if (force) cachedPromise = null;
    if (cachedPromise) return cachedPromise;
    lastError = null;
    var cfg = window.PARISHKAR_CONFIG || window.KASA_CONFIG;
    if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      cachedPromise = Promise.resolve([]);
      return cachedPromise;
    }
    var url = cfg.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/kasa_public_reports?select=' + COLS + '&order=created_at.desc&limit=500';
    cachedPromise = fetch(url, {
      headers: {
        apikey: cfg.SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + cfg.SUPABASE_ANON_KEY
      }
    }).then(function (r) {
      if (!r.ok) {
        lastError = 'HTTP ' + r.status;
        return [];
      }
      return r.json();
    }).catch(function () {
      lastError = 'network';
      return [];
    });
    return cachedPromise;
  }

  function isResolved(r) {
    return r && (r.status === 'resolved' || r.status === 'closed' || r.status === 'verified_fixed' || !!r.resolved_at);
  }

  function twoPartyLabel(r) {
    if (!r) return { label: 'Reported', cls: '' };
    var st = String(r.status || '').toLowerCase();
    var rc = Number(r.reopen_count || 0);
    if (st === 'disputed' || (!isResolved(r) && rc > 0)) return { label: 'Disputed', cls: 'is-reopened' };
    if (st === 'verified_fixed' || (isResolved(r) && r.closure_distance_m != null && Number(r.closure_distance_m) <= 50)) {
      return { label: 'Verified Fixed', cls: 'is-verified' };
    }
    if (st === 'claimed_fixed' || isResolved(r)) return { label: 'Claimed Fixed', cls: '' };
    if (st === 'acknowledged' || st === 'in_progress') return { label: 'Acknowledged', cls: '' };
    return { label: 'Reported', cls: '' };
  }

  function ageDays(r) {
    var start = new Date(r.created_at).getTime();
    if (!start || isNaN(start)) return 0;
    var end = isResolved(r) && r.resolved_at ? new Date(r.resolved_at).getTime() : Date.now();
    return Math.max(0, Math.floor((end - start) / 86400000));
  }

  function filterForMp(rows, state, seatSlug) {
    if (state !== 'west-bengal' || seatSlug !== 'purulia') return [];
    return (rows || []).filter(function (r) {
      if (r.area_kind === 'place') return false;
      var blk = String(r.block_name || '').trim().toLowerCase();
      return !r.area_kind || r.area_kind === 'town' || r.ward_no != null || (blk && PURULIA_BLOCKS[blk]);
    });
  }

  function filterForMla(rows, ac) {
    var acNum = Number(ac);
    var blocks = AC_BLOCKS[acNum];
    if (!blocks) return [];
    return (rows || []).filter(function (r) {
      if (r.area_kind === 'place') return false;
      var blk = String(r.block_name || '').trim().toLowerCase();
      if (acNum === 242 && (!r.area_kind || r.area_kind === 'town' || r.ward_no != null)) return true;
      return blk && blocks.indexOf(blk) !== -1;
    });
  }

  function renderPanel(container, rows, opts) {
    if (!container) return;
    injectStyles();
    if (lastError && (!rows || !rows.length)) {
      container.innerHTML =
        '<div class="mp-box" style="border-color:rgba(220,38,38,.35);background:rgba(220,38,38,.04);">' +
          '<p class="mp-text" style="margin:0 0 .5rem;font-weight:700;color:var(--text-main,#111827);">Reports could not load right now.</p>' +
          '<p class="mp-text" style="margin:0 0 .7rem;">You appear online, so a VPN, ad blocker, Private DNS, or office Wi-Fi may be blocking the API request.</p>' +
          '<button type="button" class="rr-pill is-active" id="rr-retry-btn">Retry loading</button>' +
        '</div>';
      var rBtn = container.querySelector('#rr-retry-btn');
      if (rBtn) rBtn.addEventListener('click', function () {
        rBtn.textContent = 'Retrying…';
        rBtn.disabled = true;
        load(true).then(function (fresh) { renderPanel(container, fresh, opts); });
      });
      return;
    }
    if (!rows || !rows.length) {
      var note = opts && opts.emptyNote ? opts.emptyNote : 'No reports here yet — be the first to log a spot in 15 seconds.';
      var baseMap = (opts && opts.mapHref) || 'kasa.html';
      var sep = baseMap.indexOf('?') === -1 ? '?' : '&';
      container.innerHTML =
        '<div class="mp-box">' +
          '<p class="mp-text" style="margin:0 0 .65rem;font-weight:700;">' + esc(note) + '</p>' +
          '<div class="rr-from-btns">' +
            '<a class="rr-pill is-active" style="text-decoration:none;" href="' + esc(baseMap + sep + 'report=new&cat=garbage') + '" target="_top">Garbage</a>' +
            '<a class="rr-pill" style="text-decoration:none;" href="' + esc(baseMap + sep + 'report=new&cat=drain') + '" target="_top">Drain</a>' +
            '<a class="rr-pill" style="text-decoration:none;" href="' + esc(baseMap + sep + 'report=new&cat=road') + '" target="_top">Road</a>' +
            '<a class="rr-pill" style="text-decoration:none;" href="' + esc(baseMap) + '" target="_top">Open map →</a>' +
          '</div>' +
        '</div>';
      return;
    }

    var openRows = rows.filter(function (r) { return !isResolved(r); });
    var fixedRows = rows.filter(isResolved);
    var ages = openRows.map(ageDays).sort(function (a, b) { return a - b; });
    var medianWait = ages.length ? ages[Math.floor(ages.length / 2)] : 0;
    var oldestWait = ages.length ? ages[ages.length - 1] : 0;

    // 12-week histogram
    var now = Date.now();
    var weekMs = 7 * 86400000;
    var bins = new Array(12).fill(0);
    rows.forEach(function (r) {
      var t = new Date(r.created_at).getTime();
      if (!t || isNaN(t)) return;
      var wk = Math.floor((now - t) / weekMs);
      if (wk >= 0 && wk < 12) bins[11 - wk] += 1;
    });
    var maxBin = Math.max.apply(null, bins.concat([1]));

    var bars = bins.map(function (v, idx) {
      var h = v ? Math.max(12, Math.round(v / maxBin * 100)) : 8;
      var cls = 'rr-spark-bar' + (idx === 11 ? ' is-now' : '') + (v === 0 ? ' is-zero' : '');
      return '<div class="' + cls + '" style="height:' + h + '%" title="' + v + ' report(s)"></div>';
    }).join('');

    // Stacked horizontal wait-time aging bar for open reports (<1w, 1-4w, 1-3m, 3m+)
    var waitBins = [0, 0, 0, 0];
    ages.forEach(function (d) {
      if (d < 7) waitBins[0]++;
      else if (d < 28) waitBins[1]++;
      else if (d < 90) waitBins[2]++;
      else waitBins[3]++;
    });
    var waitMeta = [
      { label: 'Under 1 wk', color: '#fca5a5' },
      { label: '1–4 wks', color: '#ef4444' },
      { label: '1–3 mos', color: '#b91c1c' },
      { label: 'Over 3 mos', color: '#7f1d1d' }
    ];
    var waitSegs = waitBins.map(function (c, i) {
      if (!c) return '';
      return '<div style="flex:' + c + ';background:' + waitMeta[i].color + ';" title="' + waitMeta[i].label + ': ' + c + '"></div>';
    }).join('');
    var waitLeg = waitBins.map(function (c, i) {
      return '<div><b><span class="rr-age-dot" style="background:' + waitMeta[i].color + ';"></span>' + c + '</b><span>' + waitMeta[i].label + '</span></div>';
    }).join('');
    var agingHtml = ages.length
      ? '<div class="rr-age-wrap"><div class="rr-age-ttl">How long open reports have waited</div><div class="rr-age-bar" role="img" aria-label="Open report wait time breakdown">' + waitSegs + '</div><div class="rr-age-leg">' + waitLeg + '</div></div>'
      : '';

    // 4-tier severity breakdown for open reports (Minor, Moderate, Severe, Critical)
    var sevBins = [0, 0, 0, 0];
    openRows.forEach(function (r) {
      var sv = String(r.severity || '').trim().toLowerCase();
      if (sv === 'critical' || sv === 'urgent' || sv === '4') sevBins[3]++;
      else if (sv === 'severe' || sv === 'high' || sv === '3') sevBins[2]++;
      else if (sv === 'moderate' || sv === 'medium' || sv === '2') sevBins[1]++;
      else if (sv === 'minor' || sv === 'low' || sv === '1') sevBins[0]++;
    });
    var sevTotal = sevBins[0] + sevBins[1] + sevBins[2] + sevBins[3];
    var sevMeta = [
      { label: 'Minor', color: '#94a3b8' },
      { label: 'Moderate', color: '#f59e0b' },
      { label: 'Severe', color: '#ea580c' },
      { label: 'Critical', color: '#991b1b' }
    ];
    var sevSegs = sevBins.map(function (c, i) {
      if (!c) return '';
      return '<div style="flex:' + c + ';background:' + sevMeta[i].color + ';" title="' + sevMeta[i].label + ': ' + c + '"></div>';
    }).join('');
    var sevLeg = sevBins.map(function (c, i) {
      return '<div><b><span class="rr-age-dot" style="background:' + sevMeta[i].color + ';"></span>' + c + '</b><span>' + sevMeta[i].label + '</span></div>';
    }).join('');
    var severityHtml = sevTotal > 0
      ? '<div class="rr-age-wrap"><div class="rr-age-ttl">By severity</div><div class="rr-age-bar" role="img" aria-label="Open report severity breakdown">' + sevSegs + '</div><div class="rr-age-leg">' + sevLeg + '</div></div>'
      : '';

    // 1-tap escalation letter CTA pre-filled with open count and oldest wait
    var rtiParams = new URLSearchParams();
    rtiParams.set('topic', 'Civic sanitation and unresolved public complaints');
    rtiParams.set('open_count', String(openRows.length));
    if (oldestWait) rtiParams.set('days_overdue', String(oldestWait));
    if (opts && opts.areaLabel) rtiParams.set('area', opts.areaLabel);
    if (opts && opts.dept) rtiParams.set('dept', opts.dept);
    var phoneHtml = (opts && opts.phone)
      ? '<a class="mp-btn mp-btn-sec" style="padding:.4rem .85rem;font-size:.78rem;text-decoration:none;" href="tel:' + esc(String(opts.phone).replace(/[^+\d]/g, '')) + '">Call ' + esc(opts.phoneLabel || opts.phone) + '</a>'
      : '';
    var escalateHtml = openRows.length
      ? '<div class="rr-from" style="margin-top:.75rem;border-color:rgba(15,23,42,.15);background:var(--pk-surface-2,#f8fafc);">' +
          '<span><strong>Not cleared yet?</strong> Ready letter with ' + openRows.length.toLocaleString('en-IN') + ' open report' + (openRows.length === 1 ? '' : 's') + (oldestWait ? ' (oldest ' + oldestWait + 'd)' : '') + '.</span>' +
          '<div class="rr-from-btns">' +
            phoneHtml +
            '<a class="mp-btn" style="padding:.4rem .85rem;font-size:.78rem;text-decoration:none;" href="rti-letter.html?' + esc(rtiParams.toString()) + '" target="_top">Write to the Officer →</a>' +
          '</div>' +
        '</div>'
      : '';

    var state = {
      status: openRows.length ? 'open' : 'all',
      sort: 'oldest'
    };

    // Slim 1-row live-report summary on Overview tab (links straight to Reports tab)
    var ovPane = document.getElementById('mp-pane-overview') || document.getElementById('mla-pane-overview');
    if (ovPane && !document.getElementById('rr-ov-strip')) {
      var strip = document.createElement('button');
      strip.type = 'button';
      strip.id = 'rr-ov-strip';
      strip.className = 'rr-ov-strip';
      strip.style.cssText = 'display:block;width:100%;margin:0 0 14px;padding:12px 14px;border:1px solid var(--border,var(--pk-border,#e5e7eb));border-radius:14px;background:var(--pk-surface-2,#f8fafc);color:var(--text-hi,#0f172a);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;cursor:pointer;text-align:left;';
      strip.innerHTML =
        '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px;">' +
          '<div><div style="font-size:20px;font-weight:800;line-height:1.1;color:#dc2626;">' + openRows.length.toLocaleString('en-IN') + '</div><div style="font-size:11px;color:var(--text-md,#475569);margin-top:2px;">open</div></div>' +
          '<div style="border-left:1px solid var(--border,var(--pk-border,#e5e7eb));padding-left:10px;"><div style="font-size:20px;font-weight:800;line-height:1.1;">' + fixedRows.length.toLocaleString('en-IN') + '</div><div style="font-size:11px;color:var(--text-md,#475569);margin-top:2px;">cleared</div></div>' +
          '<div style="border-left:1px solid var(--border,var(--pk-border,#e5e7eb));padding-left:10px;"><div style="font-size:20px;font-weight:800;line-height:1.1;">' + medianWait + '</div><div style="font-size:11px;color:var(--text-md,#475569);margin-top:2px;">days wait</div></div>' +
        '</div>' +
        '<div class="rr-spark" role="img" aria-label="12-week report volume trend" style="margin-bottom:6px;">' + bars + '</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--text-md,#475569);"><span>12 weeks ago</span><span style="font-weight:700;color:var(--text-hi,#0f172a);">View reports →</span></div>';
      strip.addEventListener('click', function () {
        var rTab = document.querySelector('[data-mp-tab="reports"],[data-mla-tab="reports"]');
        if (rTab) rTab.click();
      });
      ovPane.insertBefore(strip, ovPane.firstChild);
    }

    container.innerHTML =
      '<div class="rr-kpi">' +
        '<div class="rr-open"><b>' + openRows.length.toLocaleString('en-IN') + '</b><span>Open</span></div>' +
        '<div><b>' + fixedRows.length.toLocaleString('en-IN') + '</b><span>Cleared</span></div>' +
        '<div><b>' + medianWait + '</b><span>Median days wait</span></div>' +
      '</div>' +
      escalateHtml +
      severityHtml +
      agingHtml +
      '<div class="rr-spark-wrap">' +
        '<div class="rr-spark" role="img" aria-label="12-week report volume trend">' + bars + '</div>' +
        '<div class="rr-spark-meta"><span>12 weeks ago</span><span>This week (' + bins[11] + ')</span></div>' +
      '</div>' +
      '<div id="rr-contractors-slot"></div>' +
      '<div class="rr-ctl-row">' +
        '<div class="rr-ctl-grp" role="group" aria-label="Filter reports by status">' +
          '<button type="button" class="rr-pill" data-rr-status="all">All (' + rows.length + ')</button>' +
          '<button type="button" class="rr-pill" data-rr-status="open">Unresolved (' + openRows.length + ')</button>' +
          '<button type="button" class="rr-pill" data-rr-status="fixed">Resolved (' + fixedRows.length + ')</button>' +
        '</div>' +
        '<div class="rr-ctl-grp" role="group" aria-label="Sort reports">' +
          '<button type="button" class="rr-pill" data-rr-sort="oldest">Oldest</button>' +
          '<button type="button" class="rr-pill" data-rr-sort="newest">Newest</button>' +
        '</div>' +
      '</div>' +
      '<div class="rr-grid" id="rr-grid-live"></div>' +
      '<p class="mp-text" id="rr-grid-note" style="margin-top:.75rem;"></p>';

    function paintGrid() {
      var list = rows.filter(function (r) {
        if (state.status === 'open') return !isResolved(r);
        if (state.status === 'fixed') return isResolved(r);
        return true;
      }).slice();
      list.sort(function (a, b) {
        var ta = new Date(a.created_at).getTime() || 0;
        var tb = new Date(b.created_at).getTime() || 0;
        return state.sort === 'oldest' ? ta - tb : tb - ta;
      });
      var shown = list.slice(0, 12);
      var gridEl = container.querySelector('#rr-grid-live');
      var noteEl = container.querySelector('#rr-grid-note');
      if (gridEl) {
        gridEl.innerHTML = shown.length ? shown.map(function (r) {
          var p = safeUrl(r.photo_url);
          var d = ageDays(r);
          var fx = isResolved(r);
          var inner = p
            ? '<img src="' + esc(p) + '" alt="' + esc(r.landmark || r.category || 'Civic report') + '" loading="lazy">'
            : '<div class="rr-tile-ph">' + esc(r.landmark || r.category || 'Report') + '</div>';
          var tp = twoPartyLabel(r);
          var vbadge = '';
          if (tp.label === 'Verified Fixed') {
            vbadge = '<span class="rr-vbadge is-verified">Verified Fixed</span>';
          } else if (tp.label === 'Disputed') {
            var rc = Number(r.reopen_count || 0);
            vbadge = '<span class="rr-vbadge is-reopened">Disputed' + (rc > 0 ? ' &times;' + rc : '') + '</span>';
          } else if (tp.label === 'Claimed Fixed' || tp.label === 'Acknowledged') {
            vbadge = '<span class="rr-vbadge">' + esc(tp.label) + '</span>';
          }
          var reopenBtn = fx
            ? '<button type="button" class="rr-reopen-btn" data-rr-reopen="' + esc(r.id) + '" title="Mark still not fixed" style="position:absolute;right:6px;bottom:6px;border:0;border-radius:999px;padding:2px 6px;font-family:\'JetBrains Mono\',monospace;font-size:9px;font-weight:700;background:rgba(185,28,28,.92);color:#fff;cursor:pointer;">Not fixed?</button>'
            : '';
          return '<div class="rr-tile-wrap" style="position:relative;">' +
            '<a class="rr-tile" href="kasa.html?report=' + encodeURIComponent(r.id) + '" target="_top">' +
            inner + vbadge + '<span class="rr-age' + (fx ? ' is-fixed' : '') + '">' + (fx ? 'Fixed · ' : '') + d + 'd</span></a>' +
            reopenBtn + '</div>';
        }).join('') : '<p class="mp-text" style="grid-column:1/-1;margin:.35rem 0;">No reports match this filter.</p>';
        gridEl.querySelectorAll('[data-rr-reopen]').forEach(function (btn) {
          btn.addEventListener('click', function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var rid = btn.getAttribute('data-rr-reopen');
            var reason = window.prompt('Briefly describe why this spot is still not fixed (optional):', '');
            if (reason === null) return;
            var cfg = window.PARISHKAR_CONFIG || window.KASA_CONFIG;
            if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return;
            btn.disabled = true;
            btn.textContent = 'Saving…';
            fetch(cfg.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/kasa_reopen_report', {
              method: 'POST',
              headers: {
                apikey: cfg.SUPABASE_ANON_KEY,
                Authorization: 'Bearer ' + cfg.SUPABASE_ANON_KEY,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ p_report_id: rid, p_reason: reason })
            }).then(function (res) { return res.ok ? res.json() : null; }).then(function (out) {
              if (!out || !out.ok) {
                btn.disabled = false;
                btn.textContent = 'Try again';
                return;
              }
              var match = rows.find(function (x) { return String(x.id) === String(rid); });
              if (match) {
                match.status = 'open';
                match.resolved_at = null;
                match.reopen_count = out.reopen_count || ((Number(match.reopen_count) || 0) + 1);
              }
              renderPanel(container, rows, opts);
            }).catch(function () {
              btn.disabled = false;
              btn.textContent = 'Try again';
            });
          });
        });
      }
      if (noteEl) {
        noteEl.innerHTML = 'Showing ' + shown.length + ' of ' + list.length + ' live reports (sorted ' + state.sort + ' first). ' +
          '<a href="' + esc((opts && opts.mapHref) || 'kasa.html') + '" target="_top">View all on map →</a>';
      }
      container.querySelectorAll('[data-rr-status]').forEach(function (b) {
        var on = b.getAttribute('data-rr-status') === state.status;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      container.querySelectorAll('[data-rr-sort]').forEach(function (b) {
        var on = b.getAttribute('data-rr-sort') === state.sort;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    container.querySelectorAll('[data-rr-status]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.status = b.getAttribute('data-rr-status');
        paintGrid();
      });
    });
    container.querySelectorAll('[data-rr-sort]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.sort = b.getAttribute('data-rr-sort');
        paintGrid();
      });
    });
    paintGrid();

    var cKey = opts && opts.areaKey;
    if (cKey) {
      loadContractors().then(function (reg) {
        var items = reg && reg.areas && reg.areas[cKey];
        if (!Array.isArray(items) || !items.length) return;
        var slot = container.querySelector('#rr-contractors-slot');
        if (!slot) return;
        slot.innerHTML =
          '<div class="rr-age-wrap"><div class="rr-age-ttl">Sanitation Contractors</div>' +
          items.map(function (c) {
            var src = safeUrl(c.source_url);
            return '<div style="display:flex;justify-content:space-between;gap:.5rem;padding:.3rem 0;border-top:1px solid var(--line,#e5e7eb);font-size:.82rem;">' +
              '<span><strong>' + esc(c.name) + '</strong>' + (c.scope ? ' · ' + esc(c.scope) : '') + '</span>' +
              (src ? '<a href="' + esc(src) + '" target="_blank" rel="noopener">Source ↗</a>' : '') +
            '</div>';
          }).join('') +
          '</div>';
      });
    }
  }

  function renderFromBanner(container, reportId, repName, xHandle) {
    if (!container || !reportId) return;
    injectStyles();
    var link = new URL('kasa.html?report=' + encodeURIComponent(reportId), location.href).href;
    var tweetText = (xHandle ? '@' + xHandle + ' ' : '') +
      'Civic report in ' + (repName || 'your constituency') + '\'s area on Parishkar: ' + link;
    var tweetUrl = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(tweetText);
    var waUrl = 'https://wa.me/?text=' + encodeURIComponent(tweetText);
    container.innerHTML =
      '<div class="rr-from">' +
        '<span>Opened from a civic report</span>' +
        '<div class="rr-from-btns">' +
          '<a class="mp-btn mp-btn-sec" style="padding:.35rem .75rem;font-size:.78rem;" href="' + esc(waUrl) + '" target="_blank" rel="noopener">WhatsApp</a>' +
          '<a class="mp-btn mp-btn-sec" style="padding:.35rem .75rem;font-size:.78rem;" href="' + esc(tweetUrl) + '" target="_blank" rel="noopener">' +
            (xHandle ? 'Tag @' + esc(xHandle) : 'Post on X') + '</a>' +
          '<button type="button" class="mp-btn mp-btn-sec" style="padding:.35rem .75rem;font-size:.78rem;" id="rr-copy-rep">Copy report link</button>' +
          '<a class="mp-btn mp-btn-sec" style="padding:.35rem .75rem;font-size:.78rem;" href="kasa.html?report=' + encodeURIComponent(reportId) + '" target="_top">Open report</a>' +
        '</div>' +
      '</div>';
    var cb = container.querySelector('#rr-copy-rep');
    if (cb) cb.addEventListener('click', function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(link).then(function () {
          cb.textContent = 'Copied';
          setTimeout(function () { cb.textContent = 'Copy report link'; }, 1600);
        }).catch(function () {});
      }
    });
  }

  window.ParishkarRepReports = {
    load: load,
    filterForMp: filterForMp,
    filterForMla: filterForMla,
    renderPanel: renderPanel,
    renderFromBanner: renderFromBanner
  };
})();
