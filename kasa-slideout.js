/* Reusable left slide-out drawer host for Parishkar map (kasa.html).
   Phase 1 intercepts case.html, helplines.html (narrow 390px) and ward.html (wide 720px).
   Standalone HTML pages remain intact for SEO, direct shares, and printing. */
(function () {
  "use strict";

  var ROUTES = {
    "case.html": { title: "Track case", mode: "narrow" },
    "helplines.html": { title: "Helplines", mode: "narrow" },
    "communities.html": { title: "Communities", mode: "narrow" },
    "demands.html": { title: "Demands", mode: "narrow" },
    "adopt.html": { title: "Adopt a spot", mode: "narrow" },
    "events.html": { title: "Events", mode: "narrow" },
    "calendar.html": { title: "Calendar", mode: "narrow" },
    "toilets.html": { title: "Public toilets", mode: "narrow" },
    "schools.html": { title: "Schools", mode: "narrow" },
    "waste.html": { title: "Waste & segregation", mode: "narrow" },
    "join.html": { title: "Join", mode: "narrow" },
    "suggest-feature.html": { title: "Suggest a feature", mode: "narrow" },
    "ward.html": { title: "Ward scorecard", mode: "wide" },
    "mp.html": { title: "MP profile", mode: "wide" },
    "mla.html": { title: "MLA profile", mode: "wide" }
  };

  var drawer = null;
  var titleEl = null;
  var fullLink = null;
  var frame = null;
  var openUrl = "";

  function ensureDrawer() {
    if (drawer) return drawer;
    drawer = document.createElement("aside");
    drawer.id = "k-slideout";
    drawer.className = "k-slideout";
    drawer.setAttribute("aria-hidden", "true");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-label", "Details panel");
    drawer.hidden = true;
    drawer.innerHTML =
      '<div class="k-slideout-head">' +
        '<strong class="k-slideout-title" id="k-slideout-title">Details</strong>' +
        '<div class="k-slideout-tools">' +
          '<a class="k-slideout-full" id="k-slideout-full" href="#" target="_blank" rel="noopener" title="Open full page">' +
            'Open full page ' +
            '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>' +
          '</a>' +
          '<button type="button" class="k-slideout-close" id="k-slideout-close" aria-label="Close panel">✕</button>' +
        '</div>' +
      '</div>' +
      '<iframe class="k-slideout-frame" id="k-slideout-frame" title="Panel content" loading="eager"></iframe>';
    document.body.appendChild(drawer);
    titleEl = drawer.querySelector("#k-slideout-title");
    fullLink = drawer.querySelector("#k-slideout-full");
    frame = drawer.querySelector("#k-slideout-frame");
    drawer.querySelector("#k-slideout-close").addEventListener("click", close);
    return drawer;
  }

  function matchRoute(href) {
    if (!href) return null;
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return null;
      var file = (u.pathname.split("/").pop() || "").toLowerCase();
      var cfg = ROUTES[file];
      if (!cfg) return null;
      return { url: u.pathname + u.search + u.hash, file: file, title: cfg.title, mode: cfg.mode };
    } catch (_) {
      return null;
    }
  }

  function closeReportSheetIfOpen() {
    var sheet = document.getElementById("k-sheet");
    if (sheet && sheet.getAttribute("aria-hidden") === "false") {
      var closeBtn = sheet.querySelector("[data-close]");
      if (closeBtn) closeBtn.click();
    }
    var wc = document.getElementById("k-ward-card");
    if (wc) {
      wc.hidden = true;
      wc.classList.remove("is-preview", "is-pinned");
    }
  }

  function open(href, opts) {
    var route = matchRoute(href);
    var url = route ? route.url : href;
    var title = (opts && opts.title) || (route && route.title) || "Details";
    var mode = (opts && opts.mode) || (route && route.mode) || "narrow";
    ensureDrawer();
    closeReportSheetIfOpen();
    drawer.dataset.mode = mode;
    titleEl.textContent = title;
    fullLink.href = url;
    if (openUrl !== url) {
      openUrl = url;
      frame.src = url;
    }
    drawer.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("k-slideout-open");
    document.body.dataset.slideoutMode = mode;
  }

  function close() {
    if (!drawer) return;
    drawer.hidden = true;
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("k-slideout-open");
    delete document.body.dataset.slideoutMode;
  }

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    if (a.closest("#k-slideout")) return;
    if (a.hasAttribute("data-no-slideout")) return;
    var target = (a.getAttribute("target") || "").toLowerCase();
    if (target && target !== "_self") return;
    var route = matchRoute(a.getAttribute("href"));
    if (!route) return;
    e.preventDefault();
    open(route.url, route);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && drawer && !drawer.hidden) {
      close();
    }
  });

  window.KasaSlideout = { open: open, close: close, routes: ROUTES };
})();
