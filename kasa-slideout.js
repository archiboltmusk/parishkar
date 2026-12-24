/* Reusable left slide-out drawer host for Parishkar map (kasa.html).
   Injects its own critical layout styles so stale CSS caches never collapse the drawer,
   and strips standalone site-shell chrome inside same-origin iframes. */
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
    "mla.html": { title: "MLA profile", mode: "wide" },
    "escalate.html": { title: "Escalate report", mode: "narrow" },
    "add-town.html": { title: "Add your town", mode: "narrow" },
    "digest.html": { title: "Weekly digest", mode: "narrow" },
    "purulia-digest.html": { title: "WhatsApp digest", mode: "narrow" },
    "rti.html": { title: "RTI tracker", mode: "narrow" },
    "rti-letter.html": { title: "RTI letter", mode: "narrow" },
    "rti-vault.html": { title: "RTI reply vault", mode: "narrow" },
    "grievance.html": { title: "Grievance Officer", mode: "narrow" },
    "about.html": { title: "About Parishkar", mode: "narrow" },
    "offices.html": { title: "Offices & open reports", mode: "wide" },
    "noticeboard.html": { title: "Public demands", mode: "wide" },
    "promises.html": { title: "Promises tracker", mode: "wide" },
    "works.html": { title: "Public works", mode: "wide" },
    "record.html": { title: "The record", mode: "wide" },
    "districts.html": { title: "Districts", mode: "wide" },
    "changelog.html": { title: "What's new", mode: "narrow" },
    "verify.html": { title: "Verify before you share", mode: "narrow" },
    "bengaluru.html": { title: "Namma Kasa — Bengaluru", mode: "wide" },
    "municipality.html": { title: "Who runs the municipality", mode: "wide" },
    "faq.html": { title: "FAQ", mode: "narrow" },
    "how-it-works.html": { title: "How it works", mode: "narrow" },
    "rules.html": { title: "Rules & policies", mode: "narrow" },
    "partner.html": { title: "Partner with us", mode: "narrow" },
    "mcc-timeline.html": { title: "MCC timeline", mode: "narrow" },
    "accountability.html": { title: "Accountability", mode: "wide" },
    "scams.html": { title: "Common scams", mode: "wide" },
    "ward-playbook.html": { title: "Ward playbook", mode: "wide" }
  };

  var drawer = null;
  var titleEl = null;
  var backBtn = null;
  var fullLink = null;
  var skelEl = null;
  var frame = null;
  var openUrl = "";
  var historyStack = [];
  var closeTimer = null;
  var prefetched = Object.create(null);

  function injectHostStyles() {
    if (document.getElementById("k-slideout-style")) return;
    var st = document.createElement("style");
    st.id = "k-slideout-style";
    st.textContent =
      "@keyframes kSlideoutPulse{0%,100%{opacity:.55;}50%{opacity:1;}}" +
      "#k-slideout.k-slideout{position:fixed!important;top:0!important;bottom:0!important;left:48px!important;z-index:950!important;width:min(400px,calc(100vw - 48px))!important;max-width:calc(100vw - 48px)!important;height:100dvh!important;margin:0!important;transform:translateX(calc(-100% - 48px))!important;opacity:0;visibility:hidden;pointer-events:none;transition:transform .28s cubic-bezier(.32,.72,0,1),opacity .2s ease,visibility .28s!important;background:#fff!important;border-right:1px solid rgba(17,24,39,.12)!important;box-shadow:10px 0 32px rgba(17,24,39,.14)!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;will-change:transform,opacity;}" +
      "#k-slideout.k-slideout.is-open{transform:translateX(0)!important;opacity:1;visibility:visible;pointer-events:auto;}" +
      "#k-slideout.k-slideout[hidden]{display:none!important;}" +
      "#k-slideout .k-slideout-head{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.7rem .95rem;background:#fff;border-bottom:1px solid #e5e7eb;}" +
      "#k-slideout .k-slideout-left{display:flex;align-items:center;gap:.45rem;min-width:0;}" +
      "#k-slideout .k-slideout-back{width:28px;height:28px;flex:0 0 28px;border:1px solid #e2e8f0;border-radius:50%;background:#fff;color:#334155;cursor:pointer;display:grid;place-items:center;padding:0;transition:background .15s ease,color .15s ease;}" +
      "#k-slideout .k-slideout-back[hidden]{display:none!important;}" +
      "#k-slideout .k-slideout-back:hover{background:#f1f5f9;color:#0f172a;}" +
      "#k-slideout .k-slideout-title{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:.95rem;font-weight:700;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      "#k-slideout .k-slideout-tools{display:flex;align-items:center;gap:.5rem;}" +
      "#k-slideout .k-slideout-full{display:inline-flex;align-items:center;gap:4px;padding:.32rem .65rem;border:1px solid #e2e8f0;border-radius:999px;background:#f8fafc;color:#334155;font-size:.74rem;font-weight:600;text-decoration:none;white-space:nowrap;transition:border-color .15s ease,color .15s ease;}" +
      "#k-slideout .k-slideout-full:hover{border-color:#dc2626;color:#dc2626;}" +
      "#k-slideout .k-slideout-close{width:30px;height:30px;border:1px solid #e2e8f0;border-radius:50%;background:#fff;color:#334155;font-size:14px;line-height:1;cursor:pointer;display:grid;place-items:center;transition:background .15s ease,color .15s ease;}" +
      "#k-slideout .k-slideout-close:hover{background:#f1f5f9;color:#0f172a;}" +
      "#k-slideout .k-slideout-body{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;background:#fff;}" +
      "#k-slideout .k-slideout-frame{display:block;width:100%!important;height:100%!important;min-height:0!important;border:0!important;background:#fff!important;overscroll-behavior:contain;opacity:0;transition:opacity .18s ease;}" +
      "#k-slideout .k-slideout-frame.is-ready{opacity:1;}" +
      "#k-slideout .k-slideout-skel{position:absolute;inset:0;padding:16px 14px;display:flex;flex-direction:column;gap:12px;background:#fff;pointer-events:none;transition:opacity .16s ease;}" +
      "#k-slideout .k-slideout-skel[hidden]{display:none!important;}" +
      "#k-slideout .k-slideout-skel-bar{border-radius:10px;background:#e5e7eb;animation:kSlideoutPulse 1.15s ease-in-out infinite;}" +
      "body.k-slideout-open .k-ward-card{display:none!important;}" +
      "@media(min-width:900px){.k-map-topbar,.k-map-pill{transition:left .28s cubic-bezier(.32,.72,0,1)!important;}body.k-slideout-open .k-map-topbar,body.k-slideout-open .k-map-pill{left:460px!important;}}" +
      "@media(max-width:640px){#k-slideout.k-slideout{left:0!important;width:100vw!important;max-width:100vw!important;transform:translateX(-100%)!important;}#k-slideout.k-slideout.is-open{transform:translateX(0)!important;}}" +
      "@media(prefers-reduced-motion:reduce){#k-slideout.k-slideout,#k-slideout .k-slideout-frame,#k-slideout .k-slideout-skel,.k-map-topbar,.k-map-pill{transition:none!important;}#k-slideout .k-slideout-skel-bar{animation:none!important;}}";
    document.head.appendChild(st);
  }

  function stripIframeChrome() {
    try {
      var doc = frame && frame.contentDocument;
      if (!doc || !doc.head) return;
      if (!doc.getElementById("k-slideout-embed")) {
        doc.documentElement.classList.add("k-embed");
        var st = doc.createElement("style");
        st.id = "k-slideout-embed";
        st.textContent =
          "html{scroll-behavior:smooth;}" +
          ".k-nav,.k-footer,.an-footer,.ps-nav,.ps-hub-bar,.ps-breadcrumb,.ps-tabs,.ps-footer,.ps-top-btn,.ps-offline-pill,.ps-skip-link,.br-fab,.br-back,.mp-footer,.mp-topbar .mp-back{display:none!important;}" +
          "body{padding-top:0!important;padding-bottom:20px!important;margin-top:0!important;background:#fff!important;}" +
          "main{padding:.75rem 14px 2rem!important;}";
        doc.head.appendChild(st);
      }
      if (!doc.documentElement.dataset.kSlideoutEsc) {
        doc.documentElement.dataset.kSlideoutEsc = "1";
        doc.addEventListener("keydown", function (ev) {
          if (ev.key === "Escape" && drawer && !drawer.hidden) {
            close();
          }
        });
      }
    } catch (_) {}
  }

  function setLoading(loading) {
    if (skelEl) skelEl.hidden = !loading;
    if (frame) frame.classList.toggle("is-ready", !loading);
  }

  function syncUrl(panelUrl, replace) {
    try {
      var u = new URL(location.href);
      if (panelUrl) u.searchParams.set("panel", panelUrl);
      else u.searchParams.delete("panel");
      var next = u.pathname + u.search + u.hash;
      if (u.href === location.href) return;
      if (replace) history.replaceState({ kSlideoutPanel: panelUrl || "" }, "", next);
      else history.pushState({ kSlideoutPanel: panelUrl || "" }, "", next);
    } catch (_) {}
  }

  function prefetchRoute(url) {
    if (!url || prefetched[url]) return;
    prefetched[url] = true;
    try {
      var link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "document";
      link.href = url;
      document.head.appendChild(link);
    } catch (_) {}
  }

  function ensureDrawer() {
    injectHostStyles();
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
        '<div class="k-slideout-left">' +
          '<button type="button" class="k-slideout-back" id="k-slideout-back" aria-label="Go back" hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button>' +
          '<strong class="k-slideout-title" id="k-slideout-title">Details</strong>' +
        '</div>' +
        '<div class="k-slideout-tools">' +
          '<a class="k-slideout-full" id="k-slideout-full" href="#" target="_blank" rel="noopener" title="Open full page">' +
            'Open full page ' +
            '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>' +
          '</a>' +
          '<button type="button" class="k-slideout-close" id="k-slideout-close" aria-label="Close panel"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
        '</div>' +
      '</div>' +
      '<div class="k-slideout-body">' +
        '<div class="k-slideout-skel" id="k-slideout-skel" aria-hidden="true">' +
          '<div class="k-slideout-skel-bar" style="height:26px;width:62%;"></div>' +
          '<div class="k-slideout-skel-bar" style="height:14px;width:88%;"></div>' +
          '<div class="k-slideout-skel-bar" style="height:86px;width:100%;"></div>' +
          '<div class="k-slideout-skel-bar" style="height:120px;width:100%;"></div>' +
          '<div class="k-slideout-skel-bar" style="height:56px;width:100%;"></div>' +
        '</div>' +
        '<iframe class="k-slideout-frame" id="k-slideout-frame" title="Panel content" loading="eager"></iframe>' +
      '</div>';
    document.body.appendChild(drawer);
    titleEl = drawer.querySelector("#k-slideout-title");
    backBtn = drawer.querySelector("#k-slideout-back");
    fullLink = drawer.querySelector("#k-slideout-full");
    skelEl = drawer.querySelector("#k-slideout-skel");
    frame = drawer.querySelector("#k-slideout-frame");
    frame.addEventListener("load", function () {
      stripIframeChrome();
      setLoading(false);
      try {
        var loc = frame.contentWindow && frame.contentWindow.location;
        if (loc && loc.origin === location.origin) {
          var next = loc.pathname + loc.search + loc.hash;
          var lowPath = (loc.pathname || "").toLowerCase();
          if (lowPath.endsWith("/kasa.html") || lowPath.endsWith("/index.html") || lowPath === "/kasa.html" || lowPath === "/index.html") {
            close({ replaceUrl: true });
            if (location.href !== loc.href) location.href = next;
            return;
          }
          if (next && next !== "about:blank") {
            var r = matchRoute(next);
            var resolvedTitle = (r && r.title) || (frame.contentDocument && frame.contentDocument.title ? frame.contentDocument.title.split("—")[0].trim() : "") || "Details";
            var resolvedMode = (r && r.mode) || drawer.dataset.mode || "wide";
            titleEl.textContent = resolvedTitle;
            drawer.dataset.mode = resolvedMode;
            document.body.dataset.slideoutMode = resolvedMode;
            if (next !== openUrl) {
              openUrl = next;
              fullLink.href = next;
              if (!historyStack.length || historyStack[historyStack.length - 1].url !== next) {
                historyStack.push({ url: next, title: resolvedTitle, mode: resolvedMode });
                if (backBtn) backBtn.hidden = historyStack.length < 2;
              }
              if (r && !drawer.hidden) syncUrl(r.url, true);
            }
          }
        }
      } catch (_) {}
    });
    backBtn.addEventListener("click", function () {
      if (historyStack.length < 2) return;
      historyStack.pop();
      var prev = historyStack[historyStack.length - 1];
      drawer.dataset.mode = prev.mode || "wide";
      document.body.dataset.slideoutMode = drawer.dataset.mode;
      titleEl.textContent = prev.title || "Details";
      fullLink.href = prev.url;
      openUrl = prev.url;
      setLoading(true);
      frame.src = prev.url;
      backBtn.hidden = historyStack.length < 2;
      syncUrl(prev.url, true);
    });
    drawer.querySelector("#k-slideout-close").addEventListener("click", function () {
      close();
    });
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
    var drawerEl = document.getElementById("k-drawer");
    if (drawerEl && drawerEl.classList.contains("open")) {
      var dClose = document.getElementById("k-drawer-close");
      if (dClose) dClose.click();
    }
    ["k-sheet", "k-rep"].forEach(function (mid) {
      var m = document.getElementById(mid);
      if (m && m.getAttribute("aria-hidden") === "false") {
        var closeBtn = m.querySelector("[data-close]");
        if (closeBtn) closeBtn.click();
      }
    });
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
    var fromPopstate = !!(opts && opts.fromPopstate);
    ensureDrawer();
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    closeReportSheetIfOpen();
    drawer.dataset.mode = mode;
    titleEl.textContent = title;
    fullLink.href = url;
    if (openUrl !== url) {
      openUrl = url;
      setLoading(true);
      frame.src = url;
      if (!historyStack.length || historyStack[historyStack.length - 1].url !== url) {
        historyStack.push({ url: url, title: title, mode: mode });
      }
    } else {
      setLoading(false);
    }
    if (backBtn) backBtn.hidden = historyStack.length < 2;
    drawer.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("k-slideout-open");
    document.body.dataset.slideoutMode = mode;
    if (!fromPopstate && route) syncUrl(route.url, false);
    requestAnimationFrame(function () {
      if (drawer && !drawer.hidden) drawer.classList.add("is-open");
    });
  }

  function close(opts) {
    if (!drawer) return;
    var fromPopstate = !!(opts && opts.fromPopstate);
    var replaceUrl = !!(opts && opts.replaceUrl);
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("k-slideout-open");
    delete document.body.dataset.slideoutMode;
    historyStack = [];
    if (backBtn) backBtn.hidden = true;
    if (!fromPopstate) syncUrl("", replaceUrl);
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      if (drawer && !drawer.classList.contains("is-open")) {
        drawer.hidden = true;
      }
      closeTimer = null;
    }, 280);
  }

  function syncFromLocation() {
    try {
      var panel = new URL(location.href).searchParams.get("panel");
      if (panel) {
        var route = matchRoute(panel);
        if (route) {
          open(route.url, { title: route.title, mode: route.mode, fromPopstate: true });
          return;
        }
      }
      if (drawer && !drawer.hidden) {
        close({ fromPopstate: true });
      }
    } catch (_) {}
  }

  document.addEventListener("pointerenter", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a || a.hasAttribute("data-no-slideout")) return;
    var target = (a.getAttribute("target") || "").toLowerCase();
    if (target && target !== "_self") return;
    var route = matchRoute(a.getAttribute("href"));
    if (route) prefetchRoute(route.url);
  }, true);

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

  window.addEventListener("popstate", syncFromLocation);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncFromLocation, { once: true });
  } else {
    syncFromLocation();
  }

  window.KasaSlideout = { open: open, close: close, routes: ROUTES };
})();
