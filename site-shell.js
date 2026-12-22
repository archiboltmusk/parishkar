/* Unified Liquid Glass App Shell for Parishkar subpages.
 * Replaces 15 inconsistent per-page menus with one shared header,
 * persistent mobile bottom tab bar, synced Light/Dark toggle, and
 * 4-group More drawer. Skips kasa.html (which runs its own map shell).
 */
(function () {
  if (window.__PARISHKAR_SHELL__) return;
  var path = (location.pathname || '').split('/').pop() || 'index.html';
  if (path === 'kasa.html' || path === 'og-card.html') return;
  window.__PARISHKAR_SHELL__ = true;

  var PRIMARY = [
    { href: 'kasa.html', label: 'Map' },
    { href: 'ward.html', label: 'Wards' },
    { href: 'analytics.html', label: 'Analytics' },
    { href: 'communities.html', label: 'Communities' },
    { href: 'case.html', label: 'Track' }
  ];

  var GROUPS = [
    {
      label: 'Accountability',
      items: [
        { href: 'ward.html', title: 'Ward Accountability', sub: 'Ward rankings & response times' },
        { href: 'municipality.html', title: 'Municipality', sub: 'Who runs the municipality & budget' },
        { href: 'mp.html', title: 'MP & MLA', sub: 'Elected representatives & MPLAD' },
        { href: 'offices.html', title: 'Responsible Offices', sub: 'Open reports grouped by office' },
        { href: 'promises.html', title: 'Promises Tracker', sub: 'Who promised what & delivery' },
        { href: 'works.html', title: 'Public Works Warranty', sub: 'Contractors & defect-liability checks' },
        { href: 'money.html', title: 'Tax & Spending', sub: 'Where local public money goes' }
      ]
    },
    {
      label: 'Data & Civic Layers',
      items: [
        { href: 'analytics.html', title: 'Analytics', sub: 'Live district numbers & trends' },
        { href: 'districts.html', title: 'Districts Side by Side', sub: 'West Bengal district comparison' },
        { href: 'toilets.html', title: 'Public Toilets', sub: 'Usability checks & RTI status' },
        { href: 'waste.html', title: 'Waste Management', sub: 'Where the town’s waste goes' },
        { href: 'schools.html', title: 'Schools', sub: 'Resident-verified school checks' },
        { href: 'record.html', title: 'The Public Record', sub: 'Harms, evidence & remedies' },
        { href: 'open-data.html', title: 'Open Data', sub: 'Download raw datasets & sources' }
      ]
    },
    {
      label: 'Take Action',
      items: [
        { href: 'escalate.html', title: 'Escalate a Report', sub: 'Official steps when fixes stall' },
        { href: 'rti-letter.html', title: 'Draft an RTI Letter', sub: 'Generate a ready-to-file RTI' },
        { href: 'rti.html', title: 'RTI Tracker', sub: 'Track your filed RTI timelines' },
        { href: 'helplines.html', title: 'Helplines & Rights', sub: 'Verified government helplines' },
        { href: 'communities.html', title: 'Volunteer Communities', sub: 'Find or register a local group' },
        { href: 'noticeboard.html', title: 'Public Demands', sub: 'Ask leaders & track demands' },
        { href: 'adopt.html', title: 'Adopt a Spot', sub: '50 m local clean-spot stewards' },
        { href: 'digest.html', title: 'Weekly Ward Digest', sub: 'Weekly summary for your ward' },
        { href: 'calendar.html', title: 'Civic Calendar', sub: 'Upcoming civic dates & hearings' },
        { href: 'add-town.html', title: 'Add Your Town', sub: 'Expand Parishkar to a new town' }
      ]
    },
    {
      label: 'About & Governance',
      items: [
        { href: 'index.html', title: 'Home', sub: 'Project overview' },
        { href: 'blueprint.html', title: 'Blueprint', sub: 'Long-term civic reform pillars' },
        { href: 'methodology.html', title: 'How It Works', sub: 'Verification & SLA methodology' },
        { href: 'rules.html', title: 'Community Rules', sub: 'Reporting & moderation standards' },
        { href: 'grievance.html', title: 'Grievance Officer', sub: 'Formal takedown & dispute contact' },
        { href: 'privacy.html', title: 'Privacy Policy', sub: 'How data is handled' },
        { href: 'terms.html', title: 'Terms of Use', sub: 'Usage terms' },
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

    // 1. Top Liquid Glass Navigation Bar
    var nav = document.createElement('nav');
    nav.className = 'ps-nav';
    nav.setAttribute('aria-label', 'Primary');

    var linksHtml = PRIMARY.map(function (item) {
      var active = item.href === path ? ' aria-current="page"' : '';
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

    document.body.prepend(nav);

    // Move page-lang.js switcher into the unified top bar if present
    var existingLang = document.querySelector('.pl-lang');
    var actions = document.getElementById('psActions');
    if (existingLang && actions) {
      actions.prepend(existingLang);
      var langTop = document.querySelector('.pl-lang-top');
      if (langTop && !langTop.children.length) langTop.remove();
    }

    // 2. Grouped Slide-Out Drawer
    var backdrop = document.createElement('div');
    backdrop.className = 'ps-backdrop';
    backdrop.id = 'psBackdrop';

    var drawer = document.createElement('aside');
    drawer.className = 'ps-drawer';
    drawer.id = 'psDrawer';
    drawer.setAttribute('aria-label', 'All Parishkar sections');
    drawer.setAttribute('aria-hidden', 'true');

    var groupsHtml = GROUPS.map(function (g) {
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
        '<span class="ps-drawer-title">Parishkar Menu</span>' +
        '<button type="button" class="ps-icon-btn" id="psDrawerClose" aria-label="Close menu">✕</button>' +
      '</div>' +
      '<div class="ps-drawer-body">' + groupsHtml + '</div>';

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    // 3. Floating Mobile Bottom Tab Bar
    var tabs = document.createElement('nav');
    tabs.className = 'ps-tabs';
    tabs.setAttribute('aria-label', 'Mobile navigation');
    tabs.innerHTML =
      '<a class="ps-tab" href="kasa.html"' + (path === 'kasa.html' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">🗺️</span><span>Map</span></a>' +
      '<a class="ps-tab ps-tab-report" href="kasa.html#report"><span class="ps-tab-icon" aria-hidden="true">📷</span><span>Report</span></a>' +
      '<a class="ps-tab" href="ward.html"' + (path === 'ward.html' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">📊</span><span>Wards</span></a>' +
      '<a class="ps-tab" href="case.html"' + (path === 'case.html' ? ' aria-current="page"' : '') + '><span class="ps-tab-icon" aria-hidden="true">🔍</span><span>Track</span></a>' +
      '<button type="button" class="ps-tab" id="psTabMore" aria-controls="psDrawer" aria-expanded="false"><span class="ps-tab-icon" aria-hidden="true">⋯</span><span>More</span></button>';
    document.body.appendChild(tabs);

    // 4. Interactions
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

    // Scroll compression
    var compact = false;
    window.addEventListener('scroll', function () {
      var shouldCompact = window.scrollY > 24;
      if (shouldCompact !== compact) {
        compact = shouldCompact;
        nav.classList.toggle('ps-compact', compact);
      }
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
