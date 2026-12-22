/* Unified Liquid Glass App Shell & Tabbed Hub System for Parishkar subpages.
 * Phase 3: Consolidates subpages into 7 cohesive tabbed hubs with active-parent
 * highlighting, contextual Case action bar, and streamlined More drawer.
 */
(function () {
  if (window.__PARISHKAR_SHELL__) return;
  var path = (location.pathname || '').split('/').pop() || 'index.html';
  if (path === 'kasa.html' || path === 'og-card.html') return;
  window.__PARISHKAR_SHELL__ = true;

  var PRIMARY = [
    { href: 'kasa.html', label: 'Map', hub: 'map' },
    { href: 'ward.html', label: 'Wards', hub: 'accountability' },
    { href: 'analytics.html', label: 'Analytics', hub: 'stats' },
    { href: 'communities.html', label: 'Communities', hub: 'community' },
    { href: 'case.html', label: 'Track', hub: 'action' }
  ];

  var HUBS = {
    accountability: {
      kicker: 'Accountability',
      tabs: [
        { href: 'ward.html', label: 'Wards' },
        { href: 'municipality.html', label: 'Municipality' },
        { href: 'mp.html', label: 'MP & MLA' },
        { href: 'offices.html', label: 'Offices' },
        { href: 'promises.html', label: 'Promises' },
        { href: 'works.html', label: 'Public Works' },
        { href: 'money.html', label: 'Tax & Spending' }
      ]
    },
    stats: {
      kicker: 'Data & Stats',
      tabs: [
        { href: 'analytics.html', label: 'Overview' },
        { href: 'districts.html', label: 'Districts' },
        { href: 'data.html', label: 'District Profile' },
        { href: 'record.html', label: 'Public Record' },
        { href: 'open-data.html', label: 'Open Data' }
      ]
    },
    action: {
      kicker: 'Track & Escalate',
      tabs: [
        { href: 'case.html', label: 'Track Case' },
        { href: 'escalate.html', label: 'Escalate' },
        { href: 'rti-letter.html', label: 'Draft RTI' },
        { href: 'rti.html', label: 'RTI Tracker' },
        { href: 'helplines.html', label: 'Helplines' }
      ]
    },
    community: {
      kicker: 'Community',
      tabs: [
        { href: 'communities.html', label: 'Groups' },
        { href: 'noticeboard.html', label: 'Public Demands' },
        { href: 'adopt.html', label: 'Adopt a Spot' },
        { href: 'digest.html', label: 'Weekly Digest' },
        { href: 'calendar.html', label: 'Civic Calendar' }
      ]
    },
    layers: {
      kicker: 'Civic Layers',
      tabs: [
        { href: 'toilets.html', label: 'Public Toilets' },
        { href: 'waste.html', label: 'Waste' },
        { href: 'schools.html', label: 'Schools' },
        { href: 'add-town.html', label: 'Add Your Town' }
      ]
    },
    admin: {
      kicker: 'Operations',
      tabs: [
        { href: 'admin.html', label: 'Moderation' },
        { href: 'partner.html', label: 'Partner Queue' }
      ]
    },
    about: {
      kicker: 'About',
      tabs: [
        { href: 'index.html', label: 'Overview' },
        { href: 'blueprint.html', label: 'Blueprint' },
        { href: 'methodology.html', label: 'How It Works' },
        { href: 'rules.html', label: 'Rules' },
        { href: 'grievance.html', label: 'Grievance' },
        { href: 'privacy.html', label: 'Privacy' },
        { href: 'terms.html', label: 'Terms' },
        { href: 'changelog.html', label: 'Changelog' }
      ]
    }
  };

  function findActiveHub(page) {
    var keys = Object.keys(HUBS);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var tabs = HUBS[k].tabs;
      for (var j = 0; j < tabs.length; j++) {
        if (tabs[j].href === page) return k;
      }
    }
    return null;
  }

  var activeHubKey = findActiveHub(path);

  var DRAWER_HUB_CARDS = [
    { href: 'ward.html', icon: '📊', title: 'Accountability', sub: 'Wards, MP, Works, Money' },
    { href: 'analytics.html', icon: '📈', title: 'Data & Stats', sub: 'Districts, Record, Open Data' },
    { href: 'escalate.html', icon: '⚖️', title: 'Take Action', sub: 'Escalate, RTI, Helplines' },
    { href: 'communities.html', icon: '🤝', title: 'Communities', sub: 'Groups, Demands, Digest' }
  ];

  var DRAWER_GROUPS = [
    {
      label: 'Civic Layers',
      items: [
        { href: 'toilets.html', title: 'Public Toilets', sub: 'Usability checks & RTI status' },
        { href: 'waste.html', title: 'Waste Management', sub: 'Where the town’s waste goes' },
        { href: 'schools.html', title: 'Schools', sub: 'Resident-verified school checks' },
        { href: 'add-town.html', title: 'Add Your Town', sub: 'Expand Parishkar to a new town' }
      ]
    },
    {
      label: 'About & Governance',
      items: [
        { href: 'index.html', title: 'Home & Overview', sub: 'About Parishkar' },
        { href: 'methodology.html', title: 'How It Works', sub: 'Verification & SLA rules' },
        { href: 'rules.html', title: 'Rules & Governance', sub: 'Community rules, Privacy & Terms' },
        { href: 'changelog.html', title: 'Changelog', sub: 'Release & feature history' }
      ]
    }
  ];

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(next) {
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('parishkar_theme', next);
      localStorage.setItem('kasa_theme', next);
    } catch (e) {}
    var btn = document.getElementById('psThemeBtn');
    if (btn) {
      btn.textContent = next === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-label', next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.title = next === 'dark' ? 'Light mode' : 'Dark mode';
    }
  }

  function mount() {
    if (!document.body) return;
    document.body.classList.add('ps-mounted');

    // 1. Top Liquid Glass Navigation Bar (keeps parent Hub highlighted!)
    var nav = document.createElement('nav');
    nav.className = 'ps-nav';
    nav.setAttribute('aria-label', 'Primary');

    var linksHtml = PRIMARY.map(function (item) {
      var isCurrent = item.href === path || (activeHubKey && item.hub === activeHubKey);
      var active = isCurrent ? ' aria-current="page"' : '';
      return '<a class="ps-link" href="' + item.href + '"' + active + '>' + item.label + '</a>';
    }).join('');

    var themeIcon = currentTheme() === 'dark' ? '☀️' : '🌙';
    nav.innerHTML =
      '<a class="ps-brand" href="kasa.html" aria-label="Parishkar Map">' +
        '<span class="ps-brand-dot" aria-hidden="true"></span>' +
        '<span>Parishkar</span>' +
      '</a>' +
      '<div class="ps-links">' + linksHtml + '</div>' +
      '<div class="ps-actions" id="psActions">' +
        '<button type="button" class="ps-icon-btn" id="psThemeBtn" aria-label="Toggle color theme" title="Toggle theme">' + themeIcon + '</button>' +
        '<a class="ps-cta" href="kasa.html#report">Report →</a>' +
        '<button type="button" class="ps-icon-btn" id="psMoreBtn" aria-label="Open menu" aria-expanded="false" aria-controls="psDrawer">☰ More</button>' +
      '</div>';

    // 2. Segmented Liquid Glass Hub Sub-Navigation Bar
    var hubBar = null;
    if (activeHubKey && HUBS[activeHubKey]) {
      var hub = HUBS[activeHubKey];
      hubBar = document.createElement('nav');
      hubBar.className = 'ps-hub-bar';
      hubBar.setAttribute('aria-label', hub.kicker + ' sections');
      var tabsHtml = hub.tabs.map(function (t) {
        var active = t.href === path ? ' aria-current="page"' : '';
        return '<a class="ps-hub-tab" href="' + t.href + '"' + active + '>' + t.label + '</a>';
      }).join('');
      hubBar.innerHTML =
        '<div class="ps-hub-inner">' +
          '<span class="ps-hub-kicker">' + hub.kicker + '</span>' +
          tabsHtml +
        '</div>';
    }

    if (hubBar) document.body.prepend(hubBar);
    document.body.prepend(nav);

    // Auto-scroll active hub tab into view on narrow mobile screens
    if (hubBar) {
      var activePill = hubBar.querySelector('.ps-hub-tab[aria-current="page"]');
      if (activePill && typeof activePill.scrollIntoView === 'function') {
        activePill.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
      }
    }

    // Move page-lang.js switcher into the unified top bar if present
    var existingLang = document.querySelector('.pl-lang');
    var actions = document.getElementById('psActions');
    if (existingLang && actions) {
      actions.prepend(existingLang);
      var langTop = document.querySelector('.pl-lang-top');
      if (langTop && !langTop.children.length) langTop.remove();
    }

    // 3. Contextual Action Strip on case.html (Escalate / Draft RTI / RTI Tracker / Helplines)
    if (path === 'case.html') {
      var strip = document.createElement('section');
      strip.className = 'ps-action-strip';
      strip.setAttribute('aria-label', 'Case next actions');
      strip.innerHTML =
        '<div>' +
          '<p class="ps-action-strip-title">Still unresolved past the fix date?</p>' +
          '<p class="ps-action-strip-sub">Take official next steps using this case record.</p>' +
        '</div>' +
        '<div class="ps-action-pills">' +
          '<a class="ps-action-pill" href="escalate.html">⚖️ Escalate</a>' +
          '<a class="ps-action-pill" href="rti-letter.html">📝 Draft RTI</a>' +
          '<a class="ps-action-pill" href="rti.html">📋 RTI Tracker</a>' +
          '<a class="ps-action-pill" href="helplines.html">📞 Helplines</a>' +
        '</div>';
      var anchor = document.querySelector('main') || document.body;
      anchor.appendChild(strip);
    }

    // 4. Streamlined Slide-Out Liquid Glass Drawer
    var backdrop = document.createElement('div');
    backdrop.className = 'ps-backdrop';
    backdrop.id = 'psBackdrop';

    var drawer = document.createElement('aside');
    drawer.className = 'ps-drawer';
    drawer.id = 'psDrawer';
    drawer.setAttribute('aria-label', 'All Parishkar hubs');
    drawer.setAttribute('aria-hidden', 'true');

    var cardsHtml = '<div class="ps-hub-cards">' + DRAWER_HUB_CARDS.map(function (c) {
      return '<a class="ps-hub-card" href="' + c.href + '">' +
        '<span class="ps-hub-card-icon" aria-hidden="true">' + c.icon + '</span>' +
        '<span class="ps-hub-card-title">' + c.title + '</span>' +
        '<span class="ps-hub-card-sub">' + c.sub + '</span>' +
      '</a>';
    }).join('') + '</div>';

    var groupsHtml = DRAWER_GROUPS.map(function (g) {
      var items = g.items.map(function (it) {
        var active = it.href === path ? ' aria-current="page"' : '';
        return '<a class="ps-drawer-link" href="' + it.href + '"' + active + '>' +
          '<span class="ps-drawer-link-main">' +
            '<span class="ps-drawer-link-title">' + it.title + '</span>' +
            '<span class="ps-drawer-link-sub">' + it.sub + '</span>' +
          '</span>' +
          '<span aria-hidden="true">›</span>' +
        '</a>';
      }).join('');
      return '<div><p class="ps-group-label">' + g.label + '</p><div class="ps-group-list">' + items + '</div></div>';
    }).join('');

    drawer.innerHTML =
      '<div class="ps-drawer-head">' +
        '<span class="ps-drawer-title">Parishkar Hubs</span>' +
        '<button type="button" class="ps-icon-btn" id="psDrawerClose" aria-label="Close menu">✕</button>' +
      '</div>' +
      '<div class="ps-drawer-body">' + cardsHtml + groupsHtml + '</div>';

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    // 5. Floating Mobile Bottom Tab Bar (keeps parent hub active)
    var tabs = document.createElement('nav');
    tabs.className = 'ps-tabs';
    tabs.setAttribute('aria-label', 'Mobile navigation');
    tabs.innerHTML =
      '<a class="ps-tab" href="kasa.html"' + (path === 'kasa.html' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">🗺️</span><span>Map</span></a>' +
      '<a class="ps-tab ps-tab-report" href="kasa.html#report"><span class="ps-tab-icon" aria-hidden="true">📷</span><span>Report</span></a>' +
      '<a class="ps-tab" href="ward.html"' + (activeHubKey === 'accountability' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">📊</span><span>Wards</span></a>' +
      '<a class="ps-tab" href="case.html"' + (activeHubKey === 'action' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">🔍</span><span>Track</span></a>' +
      '<button type="button" class="ps-tab" id="psTabMore" aria-controls="psDrawer" aria-expanded="false"><span class="ps-tab-icon" aria-hidden="true">⋯</span><span>More</span></button>';
    document.body.appendChild(tabs);

    // 6. Interactions
    function setDrawer(open) {
      drawer.classList.toggle('is-open', open);
      backdrop.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      var mb = document.getElementById('psMoreBtn');
      var tb = document.getElementById('psTabMore');
      if (mb) mb.setAttribute('aria-expanded', String(open));
      if (tb) tb.setAttribute('aria-expanded', String(open));
    }

    document.getElementById('psThemeBtn').addEventListener('click', function () {
      applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    });
    document.getElementById('psMoreBtn').addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('is-open'));
    });
    document.getElementById('psTabMore').addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('is-open'));
    });
    document.getElementById('psDrawerClose').addEventListener('click', function () {
      setDrawer(false);
    });
    backdrop.addEventListener('click', function () {
      setDrawer(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) setDrawer(false);
    });

    // Floating Back-to-Top button
    var topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'ps-top-btn';
    topBtn.setAttribute('aria-label', 'Back to top');
    topBtn.title = 'Back to top';
    topBtn.textContent = '↑';
    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.body.appendChild(topBtn);

    // Offline indicator pill
    var offPill = document.createElement('div');
    offPill.className = 'ps-offline-pill';
    offPill.setAttribute('role', 'status');
    offPill.textContent = 'Offline — showing cached page';
    document.body.appendChild(offPill);
    function syncOnline() {
      offPill.classList.toggle('is-visible', navigator.onLine === false);
    }
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    syncOnline();

    // Dynamic sticky scroll-padding-top for anchor jumps (#tl-rti, #ws-rti, #mu-rti)
    document.documentElement.classList.add('ps-has-shell');
    function syncStickyOffset() {
      var h = nav.offsetHeight + (hubBar ? hubBar.offsetHeight : 0) + 12;
      document.documentElement.style.setProperty('--ps-sticky-offset', h + 'px');
    }
    syncStickyOffset();
    window.addEventListener('resize', syncStickyOffset, { passive: true });

    // Wrap raw tables in responsive horizontal scroll containers
    var tables = document.querySelectorAll('table');
    for (var ti = 0; ti < tables.length; ti++) {
      var tbl = tables[ti];
      if (!tbl.closest('.ps-table-wrap, .table-wrap, .dt-wrap')) {
        var wrap = document.createElement('div');
        wrap.className = 'ps-table-wrap';
        tbl.parentNode.insertBefore(wrap, tbl);
        wrap.appendChild(tbl);
      }
    }

    // Scroll compression + Back-to-top visibility
    var compact = false;
    var showTop = false;
    window.addEventListener('scroll', function () {
      var y = window.scrollY;
      var shouldCompact = y > 24;
      if (shouldCompact !== compact) {
        compact = shouldCompact;
        nav.classList.toggle('ps-compact', compact);
      }
      var shouldShowTop = y > 480;
      if (shouldShowTop !== showTop) {
        showTop = shouldShowTop;
        topBtn.classList.toggle('is-visible', showTop);
      }
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
